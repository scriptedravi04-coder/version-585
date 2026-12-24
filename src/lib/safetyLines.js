// v577 (Ravi, approved prototype): short safety lines that take turns on the sign-in pages — [heading, one short line].
// Only what is true: Ybex's own brands can see a creator's number inside Eva, so nothing here says "no brand can ever see it".
const OTP = ["We never ask for your OTP", "Not on a call, not in a message."];
const KEEP = ["Keep this code to yourself", "Don't share it with anyone, not even us."];
const money = (role) => (role === "brand"
  ? ["Your money is safe", "It goes out only after you approve the work."]
  : ["Your hard-earned money matters", "Brands pay before you start the work."]);

/** where: "login" (choose a way), "code" (OTP boxes), "number" (mobile number without a code). Pure. */
export function safetyLines(where, role = "creator") {
  if (where === "code") return [OTP, KEEP, ["Your privacy matters", "Your number stays private."], money(role)];
  if (where === "mailcode") return [OTP, KEEP, ["Your privacy matters", "Your email stays private."], money(role)];
  if (where === "number") return [["Your privacy matters", "Your number never shows on your profile."], OTP, money(role)];
  return [OTP, ["We never ask for your password", "Not for Instagram, not for Google."], ["Your privacy matters", "Your number and email stay private."], money(role)];
}
