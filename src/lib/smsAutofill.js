// v581 (Ravi, 23 Dec: "pura automatic karo"): in the Android app the login code fills itself from the SMS
// (android-overrides/…/YbexOtpPlugin.java). auto = the SMS ends with the app's own 11-character code, so nothing to tap;
// otherwise the phone asks once "Allow". Everywhere else (website, iPhone, older Android builds) this does nothing: the
// iPhone keyboard offers the code by itself, and typing always works.
import { nativePlatform } from "./native";

const plugin = () => { try { return nativePlatform() === "android" ? window.Capacitor?.Plugins?.YbexOtp || null : null; } catch { return null; } };

/** Start listening BEFORE the SMS is asked for. onCode("123456") is called at most once. Returns stop(). */
export async function listenForSmsCode(onCode, { auto = false } = {}) {
  const P = plugin();
  if (!P?.listen || !P?.addListener) return () => {};
  let done = false, handle = null;
  const off = () => { if (done) return; done = true; try { handle?.remove?.(); } catch { /* gone */ } };
  try {
    handle = await P.addListener("smsCode", (e) => {
      const code = String(e?.code || "").replace(/\D/g, "");
      if (done || code.length !== 6) return;
      off(); onCode(code);
    });
    const r = await Promise.race([P.listen({ auto: Boolean(auto) }), new Promise((res) => setTimeout(() => res({ on: true }), 1500))]); // never hold the SMS back
    if (r?.on === false) { off(); return () => {}; }
  } catch { off(); return () => {}; }
  return () => { if (done) return; off(); try { Promise.resolve(P.stop?.()).catch(() => {}); } catch { /* gone */ } };
}
