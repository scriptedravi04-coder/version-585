import { isFinishLater } from "../../lib/onboardingLater";

// v577 (Ravi: "purani screens hatao"): the old /login form is gone — /login and /signup open the app's own sign-in
// (App.jsx WebAuthToApp → /app/continue). Only the "where to go after login" rules live here now.

// Session 24: admins go straight to the admin panel. They used to be sent to /onboarding (an admin
// account is never "onboarded"), which looked like "admin login doesn't work".
export function postLoginPath(u) {
  const role = String(u?.role || "").toLowerCase();
  const team = String(u?.team_role || "").toLowerCase();
  if (role === "admin" || team === "admin" || team === "sub_admin" || team === "owner") return "/admin";
  if (u?.onboarded || u?.onboarding_completed || u?.onboarding_complete) return "/dashboard";
  // Session 58: a creator who chose "Finish later" uses the app (they were sent to onboarding on every launch).
  if ((role || "creator") === "creator" && isFinishLater(u?.user_id || u?.id)) return "/dashboard";
  return "/onboarding";
}

/** Session 58: where to go after login — the page they were sent away from (in-app paths only), else the default. */
export function afterLoginPath(u, nextParam) {
  const def = postLoginPath(u);
  const next = String(nextParam || "");
  if (def !== "/dashboard" || !next.startsWith("/") || next.startsWith("//") || /^\/(login|signup|app|onboarding)\b/.test(next)) return def;
  return next;
}
