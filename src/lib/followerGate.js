// v397 (Ravi, 2 Nov 2026): new creators need 500+ Instagram followers (server: backend/followerGate.ts).
// The number can be changed in Admin → Platform Settings → Creator sign-up (0 = no limit); pages load it once.
import { api } from "./api";

export const MIN_FOLLOWERS = 500; // default until the server answers
let liveMin = MIN_FOLLOWERS;
let loading = null;
/** The live minimum (last value the server gave). */
export const currentMin = () => liveMin;
/** Asks the server once per page load; never throws. */
export function loadFollowerMin() {
  if (!loading) {
    loading = api.get("public/follower-gate").then((r) => {
      const n = Number(r?.data?.min);
      if (Number.isFinite(n) && n >= 0) liveMin = Math.round(n);
      return liveMin;
    }).catch(() => liveMin);
  }
  return loading;
}
export function _setMinForTests(n) { liveMin = n; loading = null; }

export const subLine = (min = liveMin) => `You need ${Number(min).toLocaleString("en-IN")} followers to join, but good work can still get you in.`;

// v577 (approved prototype): one page, one link
export const GATE_COPY = {
  title: "Show us your best reel",
  workSub: "Our team watches every link.",
  placeholder: "Paste your reel link",
  button: "Send my reel",
  doneTitle: "We've got your reel",
  doneSub: "If your work fits, someone from the Ybex team will message you.",
  doneMail: "If your work fits, someone from the Ybex team will email you.",
};

/** A known follower number under the minimum. Empty / not-a-number = unknown = not blocked. Pure. */
export function belowMinFollowers(n, min = liveMin) {
  if (!(min > 0)) return false; // 0 = no limit
  if (n === null || n === undefined || n === "") return false;
  const v = Number(n);
  return Number.isFinite(v) && v >= 0 && v < min;
}

/** The follower number came from Instagram itself (fetch or Instagram login), not typed. Pure. */
export const igVerified = (s) => ["instagram_fetch", "oauth"].includes(String(s?.instagramConnectedVia || "")) && s?.followerCount !== "" && s?.followerCount != null;

/**
 * Why a creator can't go on (null = fine). Pure.
 *  "unverified" — v397 (Ravi, 3 Nov): Instagram couldn't be read (private / personal account / wrong username). No access
 *                 without a fetched public Professional account — family members with 10 followers were getting in.
 *  "low"        — fetched, but under the minimum followers.
 */
export function gateReason(s, min = liveMin) {
  if (!s || s.followerGateExempt || !String(s.instagramHandle || "").trim()) return null;
  if (!igVerified(s)) return "unverified";
  return belowMinFollowers(s.followerCount, min) ? "low" : null;
}
export function onboardingGated(s, min = liveMin) { return Boolean(gateReason(s, min)); }

export const UNVERIFIED_COPY = {
  title: "We can't open your Instagram",
  sub: (handle) => `@${String(handle || "").replace(/^@+/, "")} must be public, and a Creator or Business account. Ybex reads your followers from Instagram.`,
  retry: "Check again",
  workSub: "We couldn't open your Instagram. Our team will watch your reel and open your account for you if it fits.",
  doneSub: "Our team will watch your reel and open your account for you if it fits.",
};

/** "reel.com/x" → "https://reel.com/x"; null when it can't be a link. Pure. */
export function cleanWorkLink(raw) {
  let s = String(raw || "").trim();
  if (!s || s.length > 500) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s.replace(/^\/+/, "");
  try {
    const u = new URL(s);
    return ["http:", "https:"].includes(u.protocol) && u.hostname.includes(".") ? u.toString() : null;
  } catch { return null; }
}
