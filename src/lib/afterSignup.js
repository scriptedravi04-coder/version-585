// v376 (Ravi: "111 log signup page pe aaye, sirf 3 ne account banaya"): what happens right after someone signs
// up or logs in from the app's sign-in screens (email code, mobile + SMS code, Google, Apple).
//   - Creators never get stuck in onboarding: city, niche, rate card, KYC are filled later (Home shows
//     "Complete your profile"). Same per-device switch as "Finish later" (lib/onboardingLater.js).
//   - A NEW creator who came from the offer page (/offer, /challenge) lands straight on "Add your Diwali reel"
//     (v377: the portfolio add-reel screen with "Submit to Diwali Challenge" ON — not the dashboard).
//   - Meta Pixel CompleteRegistration fires once per new account (also from AuthContext as a fallback).
import { markFinishLater } from "./onboardingLater";
import { afterLoginPath } from "../pages/auth/Login";
import { isNewAccount, trackRegistration } from "./signupSource";
export { isNewAccount, trackRegistration };
export { rememberSignupIg, signupIg } from "./signupIg";

const OFFER_KEY = "ybex_from_offer";
/** v377: the "Add your Diwali reel" screen (portfolio add flow, challenge toggle ON). */
export const DIWALI_ADD_PATH = "/creator/settings?section=portfolio&add=1&diwali=1";
const OFFER_FOR_MS = 3 * 24 * 60 * 60 * 1000;

const ls = () => { try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; } };

/** The offer page was opened on this device (logged out). */
export function noteOfferVisit(now = Date.now()) {
  try { ls()?.setItem(OFFER_KEY, String(now)); } catch { /* private mode */ }
}
export function cameFromOffer(now = Date.now()) {
  try { const t = Number(ls()?.getItem(OFFER_KEY) || 0); return t > 0 && now - t < OFFER_FOR_MS; } catch { return false; }
}
export function clearOfferVisit() {
  try { ls()?.removeItem(OFFER_KEY); } catch { /* ignore */ }
}

/** Where to go after sign-in / sign-up. Pure apart from the two device switches above. */
export function afterSignupPath(user, nextParam = "", { justCreated = false } = {}) {
  const role = String(user?.role || "").toLowerCase();
  if (role === "creator") {
    markFinishLater(user.user_id || user.id);
    const isNew = justCreated || isNewAccount(user);
    let target = afterLoginPath(user, nextParam);
    if (isNew && cameFromOffer()) { clearOfferVisit(); target = DIWALI_ADD_PATH; }
    // v402 (Ravi): a NEW creator first adds a photo + name (one screen), then goes on to the same place as before.
    // v577: Eva first (city, niche, rate → real campaigns); she opens the photo screen only when Instagram gave no photo / name.
    if (justCreated) return target === DIWALI_ADD_PATH ? `${PHOTO_STEP}?then=${encodeURIComponent(target)}` : `${EVA_STEP}?then=${encodeURIComponent(target)}`;
    return target;
  }
  // v577: a new brand on a phone finishes with Eva instead of the 3-screen form (a computer keeps the form).
  if (role === "brand" && justCreated && !(user?.onboarded || user?.onboarding_completed) && smallScreen()) return EVA_STEP;
  return afterLoginPath(user, nextParam);
}
/** v402: the photo + name screen (src/pages/app/AppPhotoStep.jsx). */
export const PHOTO_STEP = "/app/photo";
/** v577: Eva's three questions (src/pages/app/AppEvaSetup.jsx). */
export const EVA_STEP = "/app/eva";
function smallScreen() { try { return window.innerWidth < 768; } catch { return false; } }
/** v577: the mobile-number page (src/pages/app/AppQuickDetails.jsx) — for an account just made with Google, Apple or email that has
 *  no number yet. A brand on a computer gives it in the company form instead. Pure apart from the screen width. */
export const NUMBER_STEP = "/app/details";
export function needsNumberPage(user, { isNew = false } = {}) {
  const role = String(user?.role || "").toLowerCase();
  if (!isNew || String(user?.phone || "").replace(/\D/g, "").length >= 10) return false;
  return role === "creator" || (role === "brand" && !(user?.onboarded || user?.onboarding_completed) && smallScreen());
}
