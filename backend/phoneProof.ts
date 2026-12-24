// v577 (Ravi, 22 Dec: "mail se login kare to mobile number bas aise hi maango, OTP nahi"): a number typed without a code is a
// CONTACT number. It must not open the account in "log in with mobile": the code only proves who holds the SIM, and a typed
// number can be wrong or somebody else's. Kept in ybex_ephemeral (no new column).
import { ephemeralGet, ephemeralSet } from "./ephemeralStore";

/** Accounts made before this keep working as they did (many brands already log in with their contact number). */
export const TYPED_FROM_ISO = "2026-12-22T18:30:00.000Z";
const KEY = (uid: string) => `phone_typed:${uid}`;
const YEARS_10 = 10 * 365 * 86400e3;
const ten = (v: any) => String(v || "").replace(/\D/g, "").slice(-10);

/** Call when a number is saved without an SMS code. The number the account already had is left as it is. */
export async function noteTypedPhone(userId: string, phone: any, before: any = ""): Promise<void> {
  if (!userId || !ten(phone) || ten(phone) === ten(before)) return;
  await ephemeralSet(KEY(userId), ten(phone), YEARS_10);
}

/** Pure: may this account be opened with an SMS code sent to m10? typed = the number saved without a code, if any. */
export function phoneOpensAccount(user: any, m10: string, typed: any): boolean {
  if (ten(typed) && ten(typed) === ten(m10)) return false;
  if (String(user?.auth_method || "") === "phone" || String(user?.auth_method || "") === "unclaimed") return true;
  return !(String(user?.created_at || "") >= TYPED_FROM_ISO);
}
export async function splitByPhoneProof(users: any[], m10: string): Promise<{ open: any[]; contactOnly: any[] }> {
  const open: any[] = [], contactOnly: any[] = [];
  for (const u of users || []) (phoneOpensAccount(u, m10, await ephemeralGet(KEY(u.user_id)).catch(() => null)) ? open : contactOnly).push(u);
  return { open, contactOnly };
}

/** "riya.k@gmail.com" → "ri•••@gmail.com". Pure. */
export function maskEmail(email: any): string {
  const [a, b] = String(email || "").split("@");
  return a && b ? `${a.slice(0, 2)}•••@${b}` : "your email";
}
