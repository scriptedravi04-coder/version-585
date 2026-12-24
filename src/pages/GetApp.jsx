// v449 (Ravi: "Android Chrome walon ko Play Store pe laa"): /get-app — one link for push, mail, bio and ads.
// Android browser (incl. the Chrome-installed web app) → Play Store listing with the tags as the install referrer.
// Already in the app, iPhone or laptop → Home (nothing to install there).
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isNative } from "../lib/native";
import { isAndroidBrowser, playStoreUrl } from "../components/common/PlayStoreBanner";
import { trackFunnel } from "../lib/metaPixel";
import { useAuth } from "../contexts/AuthContext";

/** Pure: where /get-app should send this visitor. */
export function getAppTarget({ ua = "", native = false, search = "" } = {}) {
  if (native || !isAndroidBrowser(ua)) return { kind: "home" };
  const q = new URLSearchParams(search || "");
  const src = {
    utm_source: q.get("utm_source") || "get_app",
    utm_medium: q.get("utm_medium") || "link",
    utm_campaign: q.get("utm_campaign") || "get_app",
  };
  return { kind: "play", url: playStoreUrl(src, "get_app", "creator") };
}

/** Pure: where a "home" visitor lands — v549 (QA YBX-02): a signed-out laptop / iPhone visitor gets the public
 *  landing page, not the log-in wall that /dashboard puts up. Signed in (or inside the app) → their dashboard. */
export function getAppHome({ signedIn = false, native = false } = {}) {
  return signedIn || native ? "/dashboard" : "/";
}

export default function GetApp() {
  const navigate = useNavigate();
  const { user, loading } = useAuth() || {};
  useEffect(() => {
    if (loading) return;
    const t = getAppTarget({ ua: navigator.userAgent, native: isNative(), search: window.location.search });
    if (t.kind === "play") {
      try { trackFunnel("PlayStoreClick", { page: "get_app" }); } catch { /* still go */ }
      window.location.replace(t.url);
    } else navigate(getAppHome({ signedIn: !!user, native: isNative() }), { replace: true });
  }, [navigate, user, loading]);
  return <div className="min-h-[100dvh] flex items-center justify-center text-sm text-[#5F6672]">Opening Google Play…</div>;
}
