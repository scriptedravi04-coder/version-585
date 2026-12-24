// v376 (Ravi: "Instagram username + phone number, sirf phone OTP"): sends the 6-digit sign-in code by SMS.
//
// Providers (set ONE in the server secrets / YBEX_ENV — until then the phone option is hidden in the app):
//   FAST2SMS_API_KEY                         Fast2SMS "OTP" route (no DLT template needed; website verification
//                                            in the Fast2SMS dashboard is required once). fast2sms.com → Dev API.
//   MSG91_AUTH_KEY + MSG91_OTP_TEMPLATE_ID   MSG91 OTP API (needs a DLT-approved OTP template with ##OTP##).
// v378 (Ravi: Fast2SMS "Smart OTP" — WhatsApp or DLT SMS template, no ₹7 Quick SMS):
//   FAST2SMS_API_KEY + FAST2SMS_OTP_ID        Fast2SMS Smart OTP API (POST /dev/otp/send, our own 6-digit code).
//   FAST2SMS_OTP_CHANNEL = whatsapp | sms     what the app tells the user ("on WhatsApp" / "by SMS"); default whatsapp.
//   With FAST2SMS_OTP_ID set, the old "otp" route is not used (Fast2SMS removed it from new accounts).
// 21 Dec (Ravi: "is API se Ybex mein OTP login on karna hai"): msgcherry DLT SMS (same account as Gutargoo).
//   MSGCHERRY_USERNAME + MSGCHERRY_API_KEY + MSGCHERRY_SENDER   e.g. GUTARGOO / <key> / GUTRGO
//   MSGCHERRY_TEXT (optional)   the DLT-approved template, word for word, with {#var#} where the code goes.
//                               Default = a plain OTP text with no brand name (needs DLT approval, see below).
//   msgcherry is used first when it is set up.
// Only Indian mobiles (+91, 10 digits starting 6–9). The code itself is made and checked by backend/loginOtp.ts.
import axios from "axios";

/** "98765 43210", "+91-9876543210", "919876543210" → "9876543210", or "" when not a valid Indian mobile. Pure. */
export function indianMobile(v: any): string {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : "";
}

// v576 (Ravi 21 Dec, SMS screenshot): the DLT-approved template is the Gutargoo+ one, and DLT blocks any other wording,
// so it stays the default. A plain no-brand text ("{#var#} is your OTP…") works only after it is approved on DLT —
// then put it in MSGCHERRY_TEXT (no code change needed).
export const MSGCHERRY_DEFAULT_TEXT = "Your One Time Password(OTP) is {#var#} for Gutargoo+ app login. Do not share it with any one. Valid till 5 minutes.www.gutargooplus.com";

/** The GET link msgcherry wants (key, sender, number and text all URL-encoded). Pure. */
export function msgcherryUrl(mobile10: string, code: string, env: Record<string, string | undefined> = process.env): string {
  const text = String(env.MSGCHERRY_TEXT || "").trim() || MSGCHERRY_DEFAULT_TEXT;
  const q = new URLSearchParams({
    username: String(env.MSGCHERRY_USERNAME || "").trim(),
    apiKey: String(env.MSGCHERRY_API_KEY || "").trim(),
    from: String(env.MSGCHERRY_SENDER || "").trim(),
    to: `91${mobile10}`,
    text: text.split("{#var#}").join(code),
    unicode: "false",
  });
  return `https://api1.msgcherry.com/fe/api/v1/send?${q.toString().replace(/\+/g, "%20")}`;
}

/** msgcherry answers 200 even for some refusals — only a reply without an error/fail word counts as sent. Pure. */
export function msgcherryOk(status: number, data: any): boolean {
  if (status < 200 || status >= 300) return false;
  const t = (typeof data === "string" ? data : JSON.stringify(data ?? "")).toLowerCase();
  if (/\b(error|fail(ed|ure)?|invalid|unauthori[sz]ed|insufficient|reject(ed)?|blocked|denied)\b/.test(t)) return false;
  if (data && typeof data === "object" && (data.status === false || data.success === false)) return false;
  return true;
}

/** v581: the SMS ends with the Android app's own 11-character code → the app reads it with nothing to tap. Pure. */
export function smsReadsItself(env: Record<string, string | undefined> = process.env): boolean {
  return smsProvider(env) === "msgcherry" && /\{#var#\}[\s\S]*\s[A-Za-z0-9+/]{11}$/.test(String(env.MSGCHERRY_TEXT || "").trim());
}

export type SmsProvider = "msgcherry" | "fast2sms_smart" | "fast2sms" | "msg91" | null;
export function smsProvider(env: Record<string, string | undefined> = process.env): SmsProvider {
  if (["MSGCHERRY_USERNAME", "MSGCHERRY_API_KEY", "MSGCHERRY_SENDER"].every((k) => String(env[k] || "").trim())) return "msgcherry";
  if (String(env.FAST2SMS_API_KEY || "").trim() && String(env.FAST2SMS_OTP_ID || "").trim()) return "fast2sms_smart";
  if (String(env.FAST2SMS_API_KEY || "").trim()) return "fast2sms";
  if (String(env.MSG91_AUTH_KEY || "").trim() && String(env.MSG91_OTP_TEMPLATE_ID || "").trim()) return "msg91";
  return null;
}

/** Where the code arrives, for the app's wording. Pure. */
export function otpChannel(env: Record<string, string | undefined> = process.env): "whatsapp" | "sms" {
  if (smsProvider(env) !== "fast2sms_smart") return "sms";
  return String(env.FAST2SMS_OTP_CHANNEL || "whatsapp").trim().toLowerCase() === "sms" ? "sms" : "whatsapp";
}

/** Sends the code. Resolves { ok } — never throws, never logs the code. */
export async function sendSmsOtp(mobile10: string, code: string, env: Record<string, string | undefined> = process.env): Promise<{ ok: boolean; error?: string }> {
  const provider = smsProvider(env);
  if (!provider) return { ok: false, error: "SMS is not set up on the server." };
  try {
    if (provider === "msgcherry") {
      const r = await axios.get(msgcherryUrl(mobile10, code, env), { timeout: 10000, validateStatus: () => true, responseType: "text", transformResponse: (x: any) => x });
      if (msgcherryOk(r.status, r.data)) return { ok: true };
      return { ok: false, error: `msgcherry refused (HTTP ${r.status}): ${String(r.data || "").replace(/apiKey=[^&\s]+/gi, "apiKey=***").slice(0, 160)}` };
    }
    if (provider === "fast2sms_smart") {
      const { data } = await axios.post("https://www.fast2sms.com/dev/otp/send",
        { mobile: mobile10, otp_id: String(env.FAST2SMS_OTP_ID).trim(), otp: code, otp_length: code.length, otp_expiry: 10 },
        { headers: { authorization: String(env.FAST2SMS_API_KEY).trim(), "Content-Type": "application/json" }, timeout: 10000 });
      if (data && (data.return === true || data.status === true || data.success === true || String(data.status || "").toLowerCase() === "success")) return { ok: true };
      return { ok: false, error: String((data && (Array.isArray(data.message) ? data.message.join(" ") : data.message)) || "Fast2SMS refused the OTP.") };
    }
    if (provider === "fast2sms") {
      const { data } = await axios.post("https://www.fast2sms.com/dev/bulkV2",
        { route: "otp", variables_values: code, numbers: mobile10, flash: 0 },
        { headers: { authorization: String(env.FAST2SMS_API_KEY).trim(), "Content-Type": "application/json" }, timeout: 10000 });
      if (data && data.return === true) return { ok: true };
      return { ok: false, error: String((data && (Array.isArray(data.message) ? data.message.join(" ") : data.message)) || "Fast2SMS refused the message.") };
    }
    const { data } = await axios.post(
      `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(String(env.MSG91_OTP_TEMPLATE_ID).trim())}&mobile=91${mobile10}&otp=${code}`,
      {}, { headers: { authkey: String(env.MSG91_AUTH_KEY).trim(), "Content-Type": "application/json" }, timeout: 10000 });
    if (data && String(data.type || "").toLowerCase() === "success") return { ok: true };
    return { ok: false, error: String((data && data.message) || "MSG91 refused the message.") };
  } catch (e: any) {
    const msg = String(e?.response?.data?.message || e?.message || "SMS send failed").replace(/apiKey=[^&\s]+/gi, "apiKey=***"); // axios errors can carry the URL
    return { ok: false, error: String(Array.isArray(msg) ? msg.join(" ") : msg).slice(0, 200) };
  }
}
