// v589 (Ravi, 24 Dec: "app bhot lag sa lag raha hai"). Measured on his line: every ybexmedia.in answer took ~0.53 s and one in four
// ~1.5 s, because Cloudflare sent his internet through Marseille; the same server asked directly answered in ~0.17 s. The phone
// apps already ask it directly. This lets the WEBSITE / Home Screen app do the same for reads, only where it is really faster.
//  - only GET /api/… of a signed-in person (Bearer token). Logins, saves, payments, uploads and files stay on ybexmedia.in.
//  - decided by timing both roads after the page has settled; kept for 6 h, then timed again.
//  - any failure on the direct road: that request is asked again on ybexmedia.in and the direct road is off for 30 min.
import { isNative } from "./native";

export const DIRECT = "https://ybexapp.ai.studio";
const KEY = "yb_road_v1", KEEP = 6 * 3600e3, OFF = 30 * 60e3;
const hostOk = () => { try { return !isNative() && /^(www\.)?ybexmedia\.in$/.test(window.location.hostname); } catch { return false; } };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const save = (direct, ms) => { try { localStorage.setItem(KEY, JSON.stringify({ direct, until: Date.now() + ms })); } catch { /* private mode: stays on the normal road */ } };

/** The direct road costs one extra trip the first time an address is asked (the browser's permission check). Pure. */
export function directIsFaster(main = [], direct = []) {
  const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  if (main.length < 3 || direct.length < 3 || [...main, ...direct].some((x) => !(x > 0))) return false;
  return mid(direct) * 1.6 < mid(main) && mid(main) - mid(direct) > 80;
}
/** May this request go direct? Pure except for the stored decision. */
export function takesFastRoad(config, token) {
  if (!token || config?._noRoad || !hostOk()) return false;
  if (String(config.method || "get").toLowerCase() !== "get" || (config.responseType && config.responseType !== "json")) return false;
  const u = String(config.url || "");
  if (!u.startsWith("/api/") || (/^\/api\/auth\//.test(u) && !/^\/api\/auth\/me(\?|$)/.test(u)) || /^\/api\/(media|uploads|internal|system-status|app-version)/.test(u)) return false;
  const r = read();
  return Boolean(r && r.direct && r.until > Date.now());
}
export const closeFastRoad = () => save(false, OFF);

let timing = null;
export function timeRoads(now = Date.now()) {
  if (timing || !hostOk()) return timing;
  const r = read();
  if (r && r.until > now) return null;
  timing = (async () => {
    const ask = async (origin) => {
      const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 5000), t = performance.now();
      try { const a = await fetch(`${origin}/api/health?r=${Math.random().toString(36).slice(2, 8)}`, { cache: "no-store", credentials: "omit", signal: ctl.signal }); const j = await a.json(); return a.ok && j?.status === "ok" ? performance.now() - t : 0; }
      catch { return 0; } finally { clearTimeout(stop); }
    };
    const main = [], direct = [];
    await ask(DIRECT); // opens the connection
    for (let i = 0; i < 5; i += 1) { main.push(await ask("")); direct.push(await ask(DIRECT)); }
    save(directIsFaster(main, direct), KEEP);
  })().catch(() => {}).finally(() => { timing = null; });
  return timing;
}
/** After start-up, and when the person comes back to the app. */
export function installFastRoad() {
  if (typeof window === "undefined" || !hostOk()) return;
  const r = read();
  if (r?.direct && r.until > Date.now()) { try { const l = document.createElement("link"); l.rel = "preconnect"; l.href = DIRECT; l.crossOrigin = "anonymous"; document.head.appendChild(l); } catch { /* ignore */ } }
  setTimeout(timeRoads, 3500);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(timeRoads, 2500); });
}
