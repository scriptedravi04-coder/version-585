// Session 24 security pass (login).
//
// Before:
//  - Session tokens were `token_` + Math.random() in base 36 (~11 chars, not cryptographic).
//  - Every password a user typed at sign-up / login / admin reset was saved in PLAIN TEXT
//    (db_mock.json `user_plain_passwords`) and shown to admins as `plain_password`.
//  - Login looked the email up with ILIKE, so `%` / `_` in the input were wildcards.
//  - No limit on wrong-password attempts (a weak admin password could be guessed).
import crypto from "crypto";
import fs from "fs";

export function newSessionToken(prefix = "token_"): string {
  return prefix + crypto.randomBytes(32).toString("hex");
}

/** An email for an exact, case-insensitive ILIKE match (wildcards escaped). */
export function escapeLike(s: string): string {
  return String(s || "").replace(/[\\%_]/g, (c) => "\\" + c);
}

/** Pick the one account for this email from several rows (duplicates exist in old data). */
export function pickLoginUser(rows: any[], email: string): any | null {
  const target = String(email || "").trim().toLowerCase();
  const exact = (rows || []).filter((u) => String(u?.email || "").trim().toLowerCase() === target);
  if (!exact.length) return null;
  const alive = exact.filter((u) => !u.is_deleted);
  const pool = alive.length ? alive : exact;
  // Prefer a row that can actually log in with a password, then the admin row, then newest.
  return pool.slice().sort((a, b) =>
    (Number(Boolean(b.password_hash)) - Number(Boolean(a.password_hash))) ||
    (Number(String(b.role).toLowerCase() === "admin") - Number(String(a.role).toLowerCase() === "admin")) ||
    (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0)
  )[0];
}

/** True when the stored value is a real bcrypt hash. Anything else is legacy and gets upgraded. */
export function isBcryptHash(v: any): boolean {
  return typeof v === "string" && /^\$2[aby]\$\d{2}\$/.test(v);
}

type Bucket = { count: number; first: number; lockedUntil: number };
const buckets = new Map<string, Bucket>();
export const LOGIN_MAX_FAILS = 8;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

/** ms left in a lockout for this key (0 = allowed). */
export function loginLockedFor(key: string, now = Date.now()): number {
  const b = buckets.get(key);
  if (!b) return 0;
  if (b.lockedUntil > now) return b.lockedUntil - now;
  if (now - b.first > LOGIN_WINDOW_MS) buckets.delete(key);
  return 0;
}
export function recordLoginFailure(key: string, now = Date.now()): void {
  const b = buckets.get(key);
  if (!b || now - b.first > LOGIN_WINDOW_MS) { buckets.set(key, { count: 1, first: now, lockedUntil: 0 }); return; }
  b.count += 1;
  if (b.count >= LOGIN_MAX_FAILS) b.lockedUntil = now + LOGIN_LOCK_MS;
}
export function clearLoginFailures(key: string): void { buckets.delete(key); }

// v378 (QA H3: a flood of /auth/login with any password made bcrypt eat the whole server — 3,900 → 345 req/s):
// 1. per-IP limit on login tries, whatever the email (30 a minute);
// 2. at most 4 password checks (bcrypt) run at once on a server copy; the rest wait their turn.
const ipHits = new Map<string, number[]>();
export const LOGIN_IP_PER_MIN = 30;
export function loginIpAllowed(ip: string, now = Date.now()): boolean {
  const arr = (ipHits.get(ip) || []).filter((t) => now - t < 60_000);
  if (arr.length >= LOGIN_IP_PER_MIN) { ipHits.set(ip, arr); return false; }
  arr.push(now); ipHits.set(ip, arr);
  if (ipHits.size > 20000) for (const [k, v] of ipHits) if (!v.length || now - v[v.length - 1] > 60_000) ipHits.delete(k);
  return true;
}
export function _resetLoginIpHits(): void { ipHits.clear(); otpHits.clear(); }

// v388 (QA: /auth/login-otp and /auth/forgot-password had no per-IP limit — a script could mail a code to every registered
// address and burn the daily Resend quota): 20 code requests per 5 minutes per IP, separate from the password-login budget.
const otpHits = new Map<string, number[]>();
export const OTP_IP_PER_WINDOW = 20;
export const OTP_IP_WINDOW_MS = 5 * 60_000;
export function otpIpAllowed(ip: string, now = Date.now()): boolean {
  const arr = (otpHits.get(ip) || []).filter((t) => now - t < OTP_IP_WINDOW_MS);
  if (arr.length >= OTP_IP_PER_WINDOW) { otpHits.set(ip, arr); return false; }
  arr.push(now); otpHits.set(ip, arr);
  if (otpHits.size > 20000) for (const [k, v] of otpHits) if (!v.length || now - v[v.length - 1] > OTP_IP_WINDOW_MS) otpHits.delete(k);
  return true;
}
let hashSlotsBusy = 0;
const hashQueue: Array<() => void> = [];
export const HASH_SLOTS = 4;
/** Runs fn when one of the HASH_SLOTS password-check slots is free. */
export async function withHashSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (hashSlotsBusy >= HASH_SLOTS) await new Promise<void>((r) => hashQueue.push(r));
  hashSlotsBusy += 1;
  try { return await fn(); } finally {
    hashSlotsBusy -= 1;
    const next = hashQueue.shift(); if (next) next();
  }
}
export function _resetLoginBuckets(): void { buckets.clear(); }

export function sessionCookieOptions() {
  const prod = process.env.NODE_ENV === "production";
  return { maxAge: SESSION_MS, httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/" };
}

const SECRET_KEYS = new Set(["password_hash", "password", "plain_password", "user_plain_passwords", "plain_passwords", "session_token_hash"]);

/**
 * Backstop for every API response: returns a copy without password fields, however deep.
 * (Many handlers spread whole user rows into their answer — the admin user list sent every
 * user's password hash.) Never mutates the input: local-db rows are returned by reference.
 */
export function scrubSecrets(value: any, depth = 0): any {
  if (value === null || typeof value !== "object" || depth > 8) return value;
  if (Array.isArray(value)) return value.map((v) => scrubSecrets(v, depth + 1));
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  let out: any = null;
  for (const k of Object.keys(value)) {
    const v = value[k];
    if (SECRET_KEYS.has(k)) { if (!out) out = { ...value }; delete out[k]; continue; }
    if (v && typeof v === "object") {
      const c = scrubSecrets(v, depth + 1);
      if (c !== v) { if (!out) out = { ...value }; out[k] = c; }
    }
  }
  return out || value;
}


// ---------------------------------------------------------------------------------------------
// Session 25 — admin accounts.
// ---------------------------------------------------------------------------------------------

/** Roles that are admin staff. `team_role` is only meaningful on these. */
export const ADMIN_STAFF_ROLES = ["admin", "sub_admin"];

/** Team roles that grant admin staff powers; nobody outside ADMIN_STAFF_ROLES may carry them. */
export const STAFF_TEAM_ROLES = ["sub_admin", "super_admin", "owner"];

export function neutralizeStaffTeamRole<T extends any>(user: T): T {
  const u: any = user;
  if (!u || typeof u !== "object") return user;
  const role = String(u.role || "").toLowerCase();
  const team = String(u.team_role || "").toLowerCase();
  if (!ADMIN_STAFF_ROLES.includes(role) && STAFF_TEAM_ROLES.includes(team)) {
    return { ...u, team_role: null };
  }
  return user;
}

/** Full admin = role admin and not a sub-admin. Only they create or promote admins. */
export function isFullAdmin(user: any): boolean {
  return Boolean(user) && String(user.role || "").toLowerCase() === "admin" && String(user.team_role || "").toLowerCase() !== "sub_admin";
}

export function isAdminStaff(user: any): boolean {
  return Boolean(user) && ADMIN_STAFF_ROLES.includes(String(user.role || "").toLowerCase());
}

const WEAK = new Set(["123456789", "1234567890", "12345678", "password", "password1", "qwerty123", "admin123", "11111111", "iloveyou", "ybex1234"]);

/** Error text for a password an admin sets for someone else, or null when it is fine. */
export function newPasswordProblem(pw: any): string | null {
  const p = String(pw || "");
  if (p.length < 10) return "Use at least 10 characters.";
  if (WEAK.has(p.toLowerCase()) || /^(\d)\1+$/.test(p) || /^\d+$/.test(p)) return "This password is too easy to guess. Mix letters, numbers and a symbol.";
  if (!/[a-zA-Z]/.test(p) || !/\d/.test(p)) return "Use both letters and numbers.";
  return null;
}

/** True when a Supabase error is a row-level-security refusal (the server lacks the service key). */
export function isRlsError(err: any): boolean {
  const msg = String(err?.message || "");
  return err?.code === "42501" || /row-level security/i.test(msg);
}

export const SERVICE_KEY_HELP =
  "The server is not using the Supabase service key, so the database refused the write. Set SUPABASE_SERVICE_ROLE_KEY (the service_role / secret key, not the anon or publishable key) on this server and restart it.";

/**
 * Session 33: is this "service key" really the anon / publishable key? (Common mistake when the
 * Cloud Run variable is filled in.) Returns a message only when we are sure; null = looks fine.
 */
export function serviceKeyProblem(key: string | undefined | null): string | null {
  const k = String(key || "").trim();
  if (!k) return "SUPABASE_SERVICE_ROLE_KEY is empty.";
  if (k.startsWith("sb_publishable_")) return "SUPABASE_SERVICE_ROLE_KEY holds the publishable key (sb_publishable_…). Use the secret key (sb_secret_…) or the legacy service_role key.";
  const parts = k.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
      if (payload && payload.role && payload.role !== "service_role") {
        return `SUPABASE_SERVICE_ROLE_KEY is a '${payload.role}' key, not the service_role key.`;
      }
    } catch { return null; }
  }
  return null;
}

/** Session 58 (Ravi): a login lasts 30 days from the LAST time the app was used (it used to never expire). */
export const SESSION_MS = 30 * 24 * 3600 * 1000;

/** Session 58: the caller's real IP for rate limits. Cloud Run / Google's front end APPENDS the real client IP to
 *  X-Forwarded-For, so the LAST entry is trustworthy; the first one is whatever the caller typed (a fake value let
 *  anyone dodge the "too many wrong passwords" lock). */
export function clientIp(req: any): string {
  const xff = String(req?.headers?.["x-forwarded-for"] || "");
  const last = xff.split(",").map((x) => x.trim()).filter(Boolean).pop();
  return last || String(req?.ip || req?.socket?.remoteAddress || "unknown");
}

// ── v429 Support mode (Ravi: "koi call kare to uske account mein changes kaise karein") ───────────────────────
// An admin opens a user's account with a short login of its own: token "sup_<admin id>_<random>", 30 minutes,
// never renewed. The user is told (notification) and every change is written to the admin activity log.
// The admin can fix things the user asked for (profile, campaign / UGC brief drafts, resend a verification OTP),
// but NEVER money, bank / payout details, KYC, signing, approving work, chat messages, password / email / phone.
export const SUPPORT_MINUTES = 30;
const SUP = "sup_";
export function newSupportToken(adminId: string): string {
  return SUP + Buffer.from(String(adminId)).toString("base64url") + "_" + crypto.randomBytes(24).toString("hex");
}
export const isSupportToken = (t: any) => typeof t === "string" && t.startsWith(SUP);
export function supportAdminOf(t: any): string | null {
  if (!isSupportToken(t)) return null;
  const mid = String(t).slice(SUP.length).split("_")[0];
  try { return Buffer.from(mid, "base64url").toString("utf8") || null; } catch { return null; }
}
/** The bearer / cookie token of a request. */
export function requestToken(req: any): string {
  const h = String(req?.headers?.authorization || "");
  if (h.startsWith("Bearer ")) return h.slice(7);
  const m = String(req?.headers?.cookie || "").match(/session_token=([^;]+)/);
  return m ? m[1] : "";
}
const SUPPORT_BLOCKED: RegExp[] = [
  /\/(payments?|razorpay|payout[\w-]*|payment-methods|refund[\w-]*|withdraw|wallet|escrow|invoices?)(\/|$)/i, // money
  /\/(kyc|bank[\w-]*|upi|gst|pan)(\/|$)/i,                                     // KYC / bank / tax details
  /\/(sign|agreement|agreements|contract|contracts)(\/|$)/i,                   // signing
  /\/(approve|release[\w-]*|settle[\w-]*)(\/|$)/i,                             // approving work moves money
  /^\/(chat|deals|collabs|ugc-orders|ugc\/orders|content-submissions)(\/|$)/i, // never speak / act in a deal as the user
  /^\/account(\/|$)/i, /^\/sessions(\/|$)/i, /^\/referrals(\/|$)/i,            // password, email, phone, delete, logins
  /^\/auth\/(signup|reset-password|forgot-password|login[\w-]*|session)(\/|$)/i,
  /^\/admin(\/|$)/i,
];
/** true → support mode may not do this. Reading (GET / HEAD) is always allowed. */
export function supportBlocked(method: string, path: string, body?: any): boolean {
  const m = String(method || "").toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return false;
  const p = String(path || "").split("?")[0].replace(/^\/api(?=\/)/, "").replace(/\/+$/, "") || "/";
  if (p === "/auth/logout" || p === "/admin/support/end") return false;
  // campaigns: only a DRAFT may be saved (the brand reviews, pays and posts it); applying, closing, submitting are the user's
  if (/^\/campaigns(\/|$)/i.test(p)) {
    if (/^\/campaigns\/[^/]+\/track-view$/i.test(p)) return false;
    return !((p === "/campaigns" || /^\/campaigns\/[^/]+\/update$/i.test(p)) && String(body?.status || "").toLowerCase() === "draft");
  }
  if (/^\/ugc\/(briefs|orders)(\/|$)/i.test(p)) return true; // a UGC brief is created only with its payment
  return SUPPORT_BLOCKED.some((r) => r.test(p));
}

// ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// v552 (Ravi 18 Dec: "security — login cookies + strict browser rules, shuru karo"), step 1 of 2.
//
// 1. A Content-Security-Policy in REPORT-ONLY mode on every page: the browser blocks nothing yet, it only reports what
//    WOULD be blocked (scripts from unknown sites, injected inline code…). After a week of clean reports the same policy
//    is switched to enforce (one setting) — that is what stops a stolen-login script from ever running.
//    The app's own inline <script> blocks are allowed by their exact SHA-256 hash, read from the built index.html.
// 2. A few more safe headers (Permissions-Policy, Cross-Origin-Opener-Policy).
// 3. Cross-site guard: a write request (POST/PUT/PATCH/DELETE) that logs in by COOKIE only and comes from another
//    website is refused. The phone apps send a Bearer token, so they are never affected.
// 4. A small collector for the CSP reports (kept in memory, saved at most every 10 min — low database use), readable by
//    admins at GET /api/admin/csp-reports.

export const CSP_HOSTS = {
  script: [
    "https://checkout.razorpay.com", "https://*.razorpay.com",
    "https://connect.facebook.net",
    "https://www.googletagmanager.com", "https://www.google-analytics.com",
    "https://accounts.google.com", "https://apis.google.com",
    "https://static.cloudflareinsights.com",
  ],
  frame: [
    "https://api.razorpay.com", "https://checkout.razorpay.com", "https://*.razorpay.com",
    "https://accounts.google.com", "https://www.youtube.com", "https://www.youtube-nocookie.com", "https://www.instagram.com",
  ],
};

/** SHA-256 hashes ('sha256-…') of every inline <script> in an HTML page. Pure. */
export function inlineScriptHashes(html: string): string[] {
  const out = new Set<string>();
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(html || "")))) {
    const body = m[1];
    if (!body || !body.trim()) continue;
    out.add(`'sha256-${crypto.createHash("sha256").update(body, "utf8").digest("base64")}'`);
  }
  return [...out];
}

/** The policy text. Pure. */
export function buildCsp(hashes: string[] = [], reportUri = "/api/csp-report"): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(" ")} ${CSP_HOSTS.script.join(" ")}`.replace(/\s+/g, " ").trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self' https: wss:",
    `frame-src 'self' ${CSP_HOSTS.frame.join(" ")}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://api.razorpay.com https://*.razorpay.com",
    `report-uri ${reportUri}`,
  ].join("; ");
}

/** Is this a cross-site write that relies on the login cookie alone? Pure. */
export function isCrossSiteCookieWrite(req: { method?: string; headers?: any; path?: string }, originAllowed: (o: string) => boolean): boolean {
  const method = String(req.method || "GET").toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return false;
  // sign-in returns (Apple posts back from its own site) and payment / Instagram webhooks are cross-site by design
  if (/^\/api\/(auth\/oauth\/|payments\/.*(callback|webhook)|webhooks\/)/.test(String(req.path || ""))) return false;
  const h = req.headers || {};
  if (String(h.authorization || "").startsWith("Bearer ")) return false; // apps + web send the token header
  if (!/(?:^|;\s*)session_token=/.test(String(h.cookie || ""))) return false; // no cookie → nothing to ride on
  const site = String(h["sec-fetch-site"] || "");
  if (site === "cross-site") return true;
  const origin = String(h.origin || "");
  if (origin && origin !== "null" && !originAllowed(origin)) return true;
  return false;
}

type Report = { directive: string; blocked: string; page: string; count: number; last: string };

export function setupWebSecurity(app: any, opts: {
  distIndexPath?: () => string | null;
  originAllowed: (origin: string, host: string) => boolean;
  enforce?: () => boolean;
  isAdmin?: (req: any) => Promise<boolean>;
  save?: (rows: Report[]) => Promise<void>;
  load?: () => Promise<Report[] | null>;
}) {
  let cspText = "";
  let builtAt = 0;
  const policy = () => {
    if (cspText && Date.now() - builtAt < 10 * 60 * 1000) return cspText;
    let hashes: string[] = [];
    try { const p = opts.distIndexPath?.(); if (p && fs.existsSync(p)) hashes = inlineScriptHashes(fs.readFileSync(p, "utf8")); } catch { /* no build here */ }
    cspText = buildCsp(hashes);
    builtAt = Date.now();
    return cspText;
  };

  // headers + cross-site guard
  app.use((req: any, res: any, next: any) => {
    const p = String(req.path || "");
    if (!p.startsWith("/api/")) {
      const name = opts.enforce?.() ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
      // the live server already sends "frame-ancestors" as an enforced CSP — this one is separate (report-only)
      res.setHeader(name, policy());
      res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")");
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    } else if (isCrossSiteCookieWrite(req, (o) => opts.originAllowed(o, String(req.headers?.host || "")))) {
      return res.status(403).json({ error: "This request came from another website and was blocked.", code: "CROSS_SITE_BLOCKED" });
    }
    next();
  });

  // report collector
  const reports = new Map<string, Report>();
  let dirty = false;
  let loaded = false;
  const ensureLoaded = async () => {
    if (loaded) return; loaded = true;
    try { for (const r of (await opts.load?.()) || []) reports.set(`${r.directive}|${r.blocked}`, r); } catch { /* none yet */ }
  };
  setInterval(async () => {
    if (!dirty) return; dirty = false;
    try { await opts.save?.([...reports.values()].sort((a, b) => b.count - a.count).slice(0, 200)); } catch { dirty = true; }
  }, 10 * 60 * 1000).unref?.();
  let lastMinute = 0, inMinute = 0;
  const rawText = (req: any, res: any, next: any) => {
    if (req.body && typeof req.body === "object" && Object.keys(req.body).length) return next();
    let buf = "";
    req.setEncoding?.("utf8");
    req.on("data", (c: string) => { if (buf.length < 16000) buf += c; });
    req.on("end", () => { try { req.body = JSON.parse(buf || "{}"); } catch { req.body = {}; } next(); });
  };
  app.post("/api/csp-report", rawText, async (req: any, res: any) => {
    res.status(204).end();
    const now = Date.now();
    if (now - lastMinute > 60000) { lastMinute = now; inMinute = 0; }
    if (++inMinute > 120) return; // a flood of reports is dropped
    await ensureLoaded();
    const body = req.body || {};
    const list = Array.isArray(body) ? body.map((x: any) => x?.body || x) : [body["csp-report"] || body];
    for (const r of list.slice(0, 10)) {
      const directive = String(r?.["effective-directive"] || r?.effectiveDirective || r?.["violated-directive"] || "").split(" ")[0].slice(0, 40);
      let blocked = String(r?.["blocked-uri"] || r?.blockedURL || "").slice(0, 200);
      try { if (/^https?:/.test(blocked)) blocked = new URL(blocked).origin; } catch { /* keep */ }
      if (!directive) continue;
      let page = String(r?.["document-uri"] || r?.documentURL || "");
      try { page = new URL(page).pathname.slice(0, 80); } catch { page = page.slice(0, 80); }
      const key = `${directive}|${blocked}`;
      const cur = reports.get(key);
      reports.set(key, { directive, blocked, page: cur?.page || page, count: (cur?.count || 0) + 1, last: new Date().toISOString() });
      dirty = true;
    }
  });
  app.get("/api/admin/csp-reports", async (req: any, res: any) => {
    if (!(await opts.isAdmin?.(req).catch(() => false))) return res.status(403).json({ error: "Admins only" });
    await ensureLoaded();
    res.set("Cache-Control", "no-store").json({ enforced: Boolean(opts.enforce?.()), policy: policy(), reports: [...reports.values()].sort((a, b) => b.count - a.count) });
  });
}
