// Session 42 (Ravi): the app login — "Continue with OTP", password only as the second choice.
//
// A 6-digit code is mailed to the account's email. It lives in the shared ephemeral store
// (backend/ephemeralStore.ts → table ybex_ephemeral, already in Supabase), hashed, for 10 minutes.
// No new table. Limits: 3 codes per email per 15 minutes, 5 wrong tries kill the code.
// The code is checked inside POST /auth/login, so every account check that route makes
// (deleted / banned / suspended, team seats, session cookie) runs for OTP logins too.
import crypto from "crypto";
import { ephemeralGet, ephemeralSet, ephemeralDelete, ephemeralTake, hashCode } from "./ephemeralStore";

export const LOGIN_OTP_TTL_MS = 10 * 60 * 1000;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MAX_SENDS = 3;
const MAX_TRIES = 5;

const codeKey = (email: string) => `login_otp:${email}`;
const sendKey = (email: string) => `login_otp_sends:${email}`;
const clean = (email: string) => String(email || "").trim().toLowerCase();

export type IssueResult = { ok: true; code: string } | { ok: false; reason: "too_many" };

// v576 (QA OTP-002/003): sends and wrong tries for one key are counted one at a time on this server, so two requests
// at the same moment can't both slip under the limit.
const locks = new Map<string, Promise<any>>();
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((r) => { release = r; });
  const chain = prev.then(() => next);
  locks.set(key, chain);
  try { await prev; return await fn(); } finally { release(); if (locks.get(key) === chain) locks.delete(key); }
}

/** New code for this email (an older unused one stops working). Use prepare + commit when the code is sent by a
 *  provider that can fail (SMS / WhatsApp), so a failed send neither uses up the limit nor kills the code already sent. */
export async function issueLoginOtp(emailIn: string): Promise<IssueResult> {
  const email = clean(emailIn);
  return withLock(email, async () => {
    const now = Date.now();
    const sends: number[] = ((await ephemeralGet(sendKey(email))) || []).filter((t: number) => now - t < SEND_WINDOW_MS);
    if (sends.length >= MAX_SENDS) return { ok: false, reason: "too_many" } as IssueResult;
    const code = crypto.randomInt(100000, 1000000).toString();
    await ephemeralSet(codeKey(email), { hash: hashCode("login_otp", code), tries: 0, exp: now + LOGIN_OTP_TTL_MS }, LOGIN_OTP_TTL_MS);
    await ephemeralSet(sendKey(email), [...sends, now], SEND_WINDOW_MS);
    return { ok: true, code } as IssueResult;
  });
}

/** v576 (QA MOB-001/002): step 1 — a fresh code, nothing stored yet; the limit is checked but not used. */
export async function prepareLoginOtp(keyIn: string): Promise<IssueResult> {
  const key = clean(keyIn);
  const now = Date.now();
  const sends: number[] = ((await ephemeralGet(sendKey(key))) || []).filter((t: number) => now - t < SEND_WINDOW_MS);
  if (sends.length >= MAX_SENDS) return { ok: false, reason: "too_many" };
  return { ok: true, code: crypto.randomInt(100000, 1000000).toString() };
}

/** Step 2 — only after the provider accepted the message: this code replaces the old one and counts as a send. */
export async function commitLoginOtp(keyIn: string, code: string): Promise<IssueResult> {
  const key = clean(keyIn);
  return withLock(key, async () => {
    const now = Date.now();
    const sends: number[] = ((await ephemeralGet(sendKey(key))) || []).filter((t: number) => now - t < SEND_WINDOW_MS);
    if (sends.length >= MAX_SENDS) return { ok: false, reason: "too_many" } as IssueResult;
    await ephemeralSet(codeKey(key), { hash: hashCode("login_otp", code), tries: 0, exp: now + LOGIN_OTP_TTL_MS }, LOGIN_OTP_TTL_MS);
    await ephemeralSet(sendKey(key), [...sends, now], SEND_WINDOW_MS);
    return { ok: true, code } as IssueResult;
  });
}

/** Provider failures are limited on their own (abuse control) without touching the send allowance. */
const failKey = (k: string) => `login_otp_fails:${k}`;
export async function noteSendFailure(keyIn: string): Promise<boolean> {
  const key = clean(keyIn);
  const now = Date.now();
  const fails: number[] = ((await ephemeralGet(failKey(key))) || []).filter((t: number) => now - t < SEND_WINDOW_MS);
  fails.push(now);
  await ephemeralSet(failKey(key), fails, SEND_WINDOW_MS);
  return fails.length <= 6;
}
export async function sendFailuresAllowed(keyIn: string): Promise<boolean> {
  const key = clean(keyIn);
  const now = Date.now();
  const fails: number[] = ((await ephemeralGet(failKey(key))) || []).filter((t: number) => now - t < SEND_WINDOW_MS);
  return fails.length < 6;
}

export type CheckResult = "ok" | "expired" | "wrong" | "locked";

/** One try at the code. "ok" uses it up — exactly one caller wins, even when two arrive together (QA OTP-001).
 *  A wrong try keeps the ORIGINAL deadline (QA OTP-004). */
export async function checkLoginOtp(emailIn: string, codeIn: string): Promise<CheckResult> {
  const email = clean(emailIn);
  return withLock(`check:${email}`, async () => {
    const entry = await ephemeralGet(codeKey(email));
    if (!entry || !entry.hash) return "expired" as CheckResult;
    const now = Date.now();
    const exp = Number(entry.exp) || 0;
    if (exp && now >= exp) { await ephemeralDelete(codeKey(email)); return "expired" as CheckResult; }
    const given = hashCode("login_otp", String(codeIn || "").replace(/\D/g, ""));
    const a = Buffer.from(String(entry.hash));
    const b = Buffer.from(given);
    const match = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (match) {
      // atomic read-and-delete: only the request that removes the row gets "ok"
      const taken = await ephemeralTake(codeKey(email));
      return (taken && taken.hash === entry.hash ? "ok" : "expired") as CheckResult;
    }
    const tries = Number(entry.tries || 0) + 1;
    if (tries >= MAX_TRIES) {
      await ephemeralDelete(codeKey(email));
      return "locked" as CheckResult;
    }
    const left = exp ? Math.max(1, exp - now) : LOGIN_OTP_TTL_MS;
    await ephemeralSet(codeKey(email), { ...entry, tries }, left);
    return "wrong" as CheckResult;
  });
}

export const LOGIN_OTP_MESSAGES: Record<Exclude<CheckResult, "ok">, string> = {
  expired: "This code has expired. Tap \"Resend code\" to get a new one.",
  wrong: "That code is not right. Please check the email and try again.",
  locked: "Too many wrong tries. Tap \"Resend code\" to get a new one.",
};

// "Does this email have an account?" — asked by the app's single email box. Limited per IP so the
// box cannot be used to test thousands of emails.
const checks = new Map<string, number[]>();
export function emailCheckAllowed(ip: string, now = Date.now()): boolean {
  const key = ip || "unknown";
  const recent = (checks.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 30) { checks.set(key, recent); return false; }
  recent.push(now);
  checks.set(key, recent);
  if (checks.size > 5000) checks.delete(checks.keys().next().value as string);
  return true;
}
