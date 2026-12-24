// v579 (QA): one action at a time per deal. Every deal step is "read the state, check it, write it", so two taps landing together
// both passed the check: two draft cards, two offers, three "approved" cards, a 1-creator campaign that hired two, and two payments
// kept as two deposits on one deal. The lock is a row in the shared `ybex_ephemeral` table, so it also holds across server copies;
// inside one copy a queue avoids asking the database again and again. A lock left behind by a crash expires on its own.
import crypto from "crypto";
import { logIgnored } from "./logIgnored";
import { dealActionId } from "./freshDeal";

const TABLE = "ybex_ephemeral";
const HOLD_MS = 25_000;   // longer than any action; only matters after a crash
const WAIT_MS = 9_000;
const STEP_MS = 120;
const queues = new Map<string, Promise<void>>();
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Waits for the lock. Returns the release function, or null when it is still busy after WAIT_MS. */
export async function takeDealLock(client: any, id: string, waitMs = WAIT_MS): Promise<null | (() => Promise<void>)> {
  const key = `lock:${id}`;
  const until = Date.now() + waitMs;
  const prev = queues.get(key) || Promise.resolve();
  let open!: () => void;
  const mine = prev.then(() => new Promise<void>((r) => { open = r; }));
  queues.set(key, mine);
  const leaveQueue = () => { if (open) open(); else void prev.then(() => open()); if (queues.get(key) === mine) queues.delete(key); };
  const first = await Promise.race([prev.then(() => true), sleep(waitMs).then(() => false)]);
  if (!first) { leaveQueue(); return null; }
  await Promise.resolve();

  const owner = crypto.randomUUID();
  let held = false;
  while (client) {
    try {
      const now = Date.now();
      const { error } = await client.from(TABLE).insert({ key, value: { owner }, expires_at: new Date(now + HOLD_MS).toISOString() });
      if (!error) { held = true; break; }
      if (String(error.code) !== "23505") break; // no table / no access: the queue above still protects this copy
      await client.from(TABLE).delete().eq("key", key).lt("expires_at", new Date(now).toISOString());
    } catch (e) { logIgnored("dealLock:take", e); break; }
    if (Date.now() >= until) { leaveQueue(); return null; }
    await sleep(STEP_MS);
  }
  let done = false;
  return async () => {
    if (done) return;
    done = true;
    if (held) { try { await client.from(TABLE).delete().eq("key", key).eq("value->>owner", owner); } catch (e) { logIgnored("dealLock:free", e); } }
    leaveQueue();
  };
}

/** Runs `fn` alone for this deal. Never refuses: after the wait it runs anyway (used where money has already moved). */
export async function withDealLock<T>(client: any, id: string, fn: () => Promise<T>): Promise<T> {
  const free = id ? await takeDealLock(client, id, 15_000) : null;
  try { return await fn(); } finally { if (free) await free(); }
}

const bare = (id: string) => id.replace(/^thread_camp_/, "");
const who = (req: any) => crypto.createHash("sha256").update(String(req.headers?.authorization || req.headers?.cookie || req.ip || "")).digest("hex").slice(0, 24);

/** What a write must be alone on: the deal, the campaign, or this person's own "create" / "apply". Null = no lock. Pure. */
export function lockKeyFor(req: { method: string; path: string; body?: any; headers?: any; ip?: string }): string | null {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(String(req.method || "").toUpperCase())) return null;
  const path = String(req.path || "");
  const deal = dealActionId(path);
  if (deal) return bare(deal);
  if (path === "/campaigns") return `new-campaign:${who(req)}`;
  if (path === "/campaigns/apply") return `apply:${String(req.body?.campaign_id || "").slice(0, 60)}:${who(req)}`;
  const c = /^\/campaigns\/([A-Za-z0-9_-]{1,90})(?:\/(?:applications\/[^/]+\/action|update|submit-draft|close|applications-paused))?$/.exec(path);
  return c && !["matching-creators"].includes(c[1]) ? `campaign:${c[1]}` : null;
}

// The last finished action per deal: a second copy of the SAME tap that was already waiting while the first one ran gets the first
// one's answer. A tap made after that answer is a new tap and is checked against the deal as it is now.
const recent = new Map<string, { at: number; sig: string; body: any }>();

export function dealLockMiddleware(deps: { client: () => any }) {
  return async (req: any, res: any, next: any) => {
    const key = lockKeyFor(req);
    if (!key) return next();
    const arrived = Date.now();
    const free = await takeDealLock(deps.client(), key);
    if (!free) return res.status(409).json({ error: "This is still being saved. Please wait a moment and try again.", detail: "This is still being saved. Please wait a moment and try again.", code: "BUSY", retry: true });
    if (res.destroyed || req.aborted) { await free(); return; }
    const sig = crypto.createHash("sha256").update([who(req), req.method, req.path, JSON.stringify(req.body ?? null)].join("|")).digest("hex");
    const old = recent.get(key);
    if (old && old.sig === sig && arrived <= old.at) { await free(); return res.json(old.body); }
    const json = res.json.bind(res);
    res.json = (body: any) => {
      recent.delete(key);
      if (res.statusCode < 300 && body && typeof body === "object") {
        const now = Date.now();
        recent.set(key, { at: now, sig, body });
        if (recent.size > 500) for (const [k, v] of recent) if (now - v.at > 30_000) recent.delete(k);
      }
      return json(body);
    };
    res.on("close", () => { void free(); });
    next();
  };
}
