// v590 (Ravi, 24 Dec: "kuch bhi upload ho to file pill mein jaati hui dikhe"): one upload animation for the whole app.
// The file drops into a pill, travels through it (the pill bulges around it, letters lift, % above) and it ends in "Uploaded".
// watchUpload(file) → { progress(0..1), done(), fail() }. api.js calls it for every file that goes to our server.
// With [data-upload-anchor] on a visible button the pill plays exactly on that button; otherwise it floats above the bottom bar.
const W = 268, H = 52, R = H / 2, PAD = 18, NS = "http://www.w3.org/2000/svg";
const list = []; let raf = 0, box = null, doneT = 0;

export const quietUpload = (f) => /^voice\./i.test(f?.name || ""); // the voice note has its own animation
export function outline(w, c, b) { // capsule with a soft bump of height b around x = c
  const top = [], n = 72;
  for (let i = 0; i <= n; i++) {
    const x = (w / 2) * (1 - Math.cos((Math.PI * i) / n)), e = Math.min(x, w - x);
    const h = (e < R ? Math.sqrt(Math.max(0, R * R - (R - e) ** 2)) : R) + b * Math.exp(-(((x - c) / 30) ** 2)) * Math.min(1, e / 14);
    top.push([x, h]);
  }
  const p = ([x, h], s) => `${(x + PAD).toFixed(1)} ${(R + PAD + s * h).toFixed(1)}`;
  return `M${top.map((t) => p(t, -1)).join("L")}L${[...top].reverse().map((t) => p(t, 1)).join("L")}Z`;
}
const kind = (f) => { const n = String(f?.name || ""), t = String(f?.type || ""); return t.startsWith("image/") || /\.(png|jpe?g|webp|heic|gif)$/i.test(n) ? "img" : t.startsWith("video/") || /\.(mp4|mov|m4v|webm|3gp)$/i.test(n) ? "vid" : "doc"; };
const shortName = (n) => { const s = String(n || "File").replace(/[\r\n]/g, " "); return s.length > 19 ? `${s.slice(0, 11)}…${s.slice(-7)}` : s; };

function css() {
  if (document.getElementById("yb-up-css")) return;
  const s = document.createElement("style"); s.id = "yb-up-css";
  s.textContent = `.yb-up{position:fixed;z-index:2147482000;width:${W + PAD * 2}px;height:${H + PAD * 2}px;pointer-events:none;font-family:'DM Sans',system-ui,sans-serif;opacity:0;transition:opacity .18s}
.yb-up.in{opacity:1}.yb-up svg.o{position:absolute;inset:0;overflow:visible;filter:drop-shadow(0 10px 18px rgba(40,14,100,.24))}
.yb-up .f{position:absolute;left:0;top:0;width:38px;height:48px;border-radius:7px;background:#fff center/cover;box-shadow:0 5px 12px -3px rgba(40,14,100,.45);will-change:transform}
.yb-up .f i{position:absolute;left:6px;height:3px;border-radius:2px;background:#D8D3E6}.yb-up .f b{position:absolute;left:5px;bottom:6px;font:800 8px/1 'DM Sans',sans-serif;color:#fff;background:#DC2626;border-radius:3px;padding:3px 4px}
.yb-up .f u{position:absolute;inset:0;display:grid;place-items:center;background:rgba(20,8,50,.35);border-radius:7px}
.yb-up .t{position:absolute;left:0;right:0;top:${PAD}px;height:${H}px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#1E1235;white-space:pre}.yb-up .t span{display:inline-block;will-change:transform}
.yb-up .p{position:absolute;left:0;top:-8px;width:60px;margin-left:-30px;text-align:center;font-weight:800;font-size:13px;color:#6D28D9;background:#fff;border-radius:9px;line-height:22px;box-shadow:0 4px 10px -4px rgba(40,14,100,.35);font-variant-numeric:tabular-nums}
.yb-up .d{position:absolute;left:50%;top:${PAD}px;height:${H}px;width:${W}px;margin-left:-${W / 2}px;border-radius:${R}px;background:#059669;color:#fff;display:none;align-items:center;justify-content:center;gap:8px;font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;box-shadow:0 0 0 3px #fff,0 10px 18px rgba(4,96,63,.28)}
.yb-up.ok .d{display:flex;animation:ybupd .5s cubic-bezier(.3,1.35,.5,1) both}.yb-up.ok .o,.yb-up.ok .t,.yb-up.ok .f,.yb-up.ok .p{visibility:hidden}.yb-up.ok .d path{stroke-dasharray:24;animation:ybupc .35s .12s ease-out both}.yb-up.ok .d span{animation:ybupt .3s .2s both}
.yb-up .z{position:absolute;right:${PAD + 50}px;top:${PAD}px;width:9px;height:9px;border-radius:50%;background:#A7F3D0;opacity:0}.yb-up.ok .z{animation:ybupz .7s .25s ease-out both}.yb-up.ok .z+.z{width:6px;height:6px;margin-right:-14px;animation-delay:.34s}
@keyframes ybupd{from{width:${W}px;margin-left:-${W / 2}px}to{width:142px;margin-left:-71px}}@keyframes ybupc{from{stroke-dashoffset:24}}@keyframes ybupt{from{opacity:0}}@keyframes ybupz{0%{opacity:0;transform:none}30%{opacity:1}100%{opacity:0;transform:translateY(-30px)}}
@media(prefers-reduced-motion:reduce){.yb-up *{animation-duration:.01ms!important}}`;
  document.head.appendChild(s);
}
const el = (c, h = "") => { const d = document.createElement("div"); d.className = c; d.innerHTML = h; return d; };

function build(u) {
  css(); box?.remove(); box = el("yb-up"); box.setAttribute("role", "status"); box.setAttribute("aria-label", "Uploading");
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "o"); svg.setAttribute("width", W + PAD * 2); svg.setAttribute("height", H + PAD * 2);
  const path = document.createElementNS(NS, "path"); path.setAttribute("fill", "#EEE6FF"); path.setAttribute("stroke", "#fff"); path.setAttribute("stroke-width", "5"); path.setAttribute("stroke-linejoin", "round"); svg.appendChild(path);
  const f = el("f"); const ext = (String(u.file?.name || "").split(".").pop() || "file").slice(0, 4).toUpperCase();
  if (u.kind === "img") { try { u.url = URL.createObjectURL(u.file); f.style.backgroundImage = `url("${u.url}")`; } catch { /* no preview */ } }
  else if (u.kind === "vid") { f.style.background = "linear-gradient(160deg,#8B5CF6,#4C1D95)"; f.innerHTML = '<u><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M7 4v16l13-8z"/></svg></u>'; }
  else { f.innerHTML = '<i style="top:9px;width:18px"></i><i style="top:15px;width:25px"></i><i style="top:21px;width:14px"></i><b></b>'; f.querySelector("b").textContent = ext; if (!/^PDF$/.test(ext)) f.querySelector("b").style.background = "#0369A1"; }
  const t = el("t"); [...shortName(u.file?.name)].forEach((c) => { const s = document.createElement("span"); s.textContent = c; t.appendChild(s); });
  const p = el("p"), d = el("d", '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg><span>Uploaded</span>');
  box.append(svg, f, t, p, el("z"), el("z"), d); document.body.appendChild(box); place();
  Object.assign(u, { path, f, t: [...t.children], p, at: performance.now() }); requestAnimationFrame(() => box?.classList.add("in"));
}
function place() {
  const a = [...document.querySelectorAll("[data-upload-anchor]")].pop(), r = a?.getBoundingClientRect();
  const on = r && r.width > 120 && r.top > 0 && r.bottom < window.innerHeight + 4;
  const cx = on ? r.left + r.width / 2 : window.innerWidth / 2, cy = on ? r.top + r.height / 2 : window.innerHeight - 148;
  box.style.left = `${cx - W / 2 - PAD}px`; box.style.top = `${cy - H / 2 - PAD}px`;
}
const ease = (x) => 1 - (1 - x) ** 3;
function frame(now) {
  raf = 0; const u = list[0]; if (!u) return;
  if (!u.path) build(u);
  place(); const t = now - u.at, dt = Math.min(50, now - (u.last || now)); u.last = now;
  if (u.end === "fail") { close(u); return next(); }
  const drop = Math.min(1, t / 380), goal = u.end === "ok" ? 1 : Math.min(0.92, Math.max(u.real, 0.9 * (1 - Math.exp(-t / 9000))));
  if (drop === 1) u.shown = Math.min(goal, u.shown + dt / 1000); // at least a second to cross, never ahead of the real upload
  const x = R * 0.9 + u.shown * (W - R * 1.8), k = ease(drop), b = 7 * k * (u.shown > 0.985 ? 0.7 : 1);
  u.path.setAttribute("d", outline(W, x, b));
  u.f.style.transform = `translate(${PAD + x - 19}px,${PAD + H / 2 - 24 - (1 - k) * 74}px) rotate(${(1 - k) * -14 + Math.sin(now / 260) * 1.6}deg)`; u.f.style.opacity = String(1 - k * 0.18);
  if (!u.mid) { const o = box.getBoundingClientRect().left + PAD; u.mid = u.t.map((s) => { const r = s.getBoundingClientRect(); return r.left - o + r.width / 2; }); }
  u.t.forEach((s, i) => { const g = Math.exp(-(((u.mid[i] - x) / 24) ** 2)) * k; s.style.transform = `translateY(${(-5 * g).toFixed(1)}px)`; s.style.opacity = String(Math.max(0.12, 1 - g * 0.75)); });
  u.p.style.left = `${PAD + x}px`; u.p.style.opacity = String(drop < 1 ? 0 : 1); const pc = `${Math.round(u.shown * 100)}%`; if (u.p.textContent !== pc) u.p.textContent = pc;
  if (u.end === "ok" && u.shown >= 1) { box.classList.add("ok"); box.setAttribute("aria-label", "Uploaded"); list.shift(); free(u); if (!list.length) setTimeout(settle, 820); clearTimeout(doneT); doneT = setTimeout(() => { if (list.length) next(); else { const b0 = box; b0?.classList.remove("in"); setTimeout(() => { if (box === b0) { b0?.remove(); box = null; } }, 200); } }, list.length ? 450 : 1000); return; }
  raf = requestAnimationFrame(frame);
}
const free = (u) => { if (u.url) { try { URL.revokeObjectURL(u.url); } catch { /* done */ } } };
function close(u) { const i = list.indexOf(u); if (i >= 0) list.splice(i, 1); if (!list.length) settle(); free(u); box?.remove(); box = null; }
function next() { if (!raf && list.length) raf = requestAnimationFrame(frame); }

let waiting = [];
const settle = () => { const w = waiting; waiting = []; w.forEach((f) => f()); };
/** Resolves when the pill has shown "Uploaded", so a screen can put the file in its place right after (never longer than 4 s). */
export const uploadShown = () => (list.length ? new Promise((res) => { waiting.push(res); setTimeout(res, 4000); }) : Promise.resolve());

export function watchUpload(file) {
  const none = { progress() {}, done() {}, fail() {} };
  if (typeof document === "undefined" || typeof requestAnimationFrame !== "function" || !file || quietUpload(file) || document.hidden) return none;
  const u = { file, kind: kind(file), real: 0, shown: 0, end: "" };
  list.push(u); if (list.length === 1) { clearTimeout(doneT); next(); }
  const end = (v) => () => { if (!u.end) u.end = v; };
  return { progress(v) { if (v > u.real) u.real = Math.min(1, v); }, done: end("ok"), fail: end("fail") };
}
/** The file inside a request body, if there is one. */
export function fileIn(body) {
  if (typeof FormData === "undefined" || typeof File === "undefined" || !(body instanceof FormData)) return null;
  for (const v of body.values()) if (v instanceof File && v.size > 0) return v;
  return null;
}
