// v583 (Ravi's iPhone, 23 Dec: a dark band under the bottom tabs). iPhone browser folds its own bars while the keyboard
// is open (login) but keeps the old, shorter page height on the next screen, because the app shell itself never scrolls:
// everything pinned to the bottom then stops ~90px above the real bottom.
//  1. after the keyboard closes and on every page change the page is nudged so Safari measures it again;
//  2. if a taller visible area is reported than where "bottom: 0" really is, the shell and the tabs grow by the difference.
let probe = null, timers = [];

/** How far "bottom: 0" is above the visible bottom. Pure. Small wobbles and odd numbers are ignored. */
export function bottomGap({ visible, fixedBottom, typing = false, scale = 1 }) {
  if (typing || (scale && Math.abs(scale - 1) > 0.05)) return 0;
  const gap = Math.round(visible - fixedBottom);
  return gap >= 20 && gap <= 180 ? gap : 0;
}

function measure() {
  const root = document.documentElement;
  if (!document.body) return;
  if (!probe || !probe.isConnected) {
    probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:0;pointer-events:none;visibility:hidden";
    document.body.appendChild(probe);
  }
  const vv = window.visualViewport;
  const visible = Math.max(window.innerHeight || 0, vv ? vv.height + vv.offsetTop : 0);
  const gap = bottomGap({ visible, fixedBottom: probe.getBoundingClientRect().bottom, typing: root.classList.contains("kb-open"), scale: vv ? vv.scale : 1 });
  if (gap) root.style.setProperty("--yb-short", `${gap}px`);
  root.classList.toggle("yb-short", gap > 0);
}

function nudge() {
  const root = document.documentElement;
  if (root.classList.contains("kb-open") || !document.querySelector(".app-shell")) return;
  root.classList.add("yb-nudge"); // 1px taller and scrollable for one frame
  void root.offsetHeight;
  try { window.scrollTo(0, 1); window.scrollTo(0, 0); } catch { /* old browser */ }
  requestAnimationFrame(() => { root.classList.remove("yb-nudge"); try { window.scrollTo(0, 0); } catch { /* */ } measure(); });
}

const isIPhone = () => { try { return /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); } catch { return false; } };

/** Call after a page change or when the keyboard closes. iPhone only: other phones resize the page correctly. */
export function refitViewport() {
  if (typeof window === "undefined" || !isIPhone()) return;
  timers.forEach(clearTimeout);
  timers = [60, 420, 1100].map((ms) => setTimeout(nudge, ms));
}

export function installViewportFit() {
  if (typeof window === "undefined" || !isIPhone() || window.__ybFit) return;
  window.__ybFit = true;
  document.documentElement.classList.add("yb-iphone");
  let t = 0;
  const soon = () => { clearTimeout(t); t = setTimeout(measure, 180); };
  window.addEventListener("resize", soon);
  window.visualViewport?.addEventListener("resize", soon);
  window.addEventListener("pageshow", refitViewport);
}
