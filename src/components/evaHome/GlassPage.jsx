import React, { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";

// v577: the soft glass look of the new sign-up (Instagram → mobile → code → Eva). Colours only — no logic.
export const GLASS_BG = "#F7F5FB";
export const glassField = { background: "rgba(255,255,255,.86)", border: "1px solid #FFFFFF", boxShadow: "0 22px 40px -24px rgba(60,20,120,.55)" };

export function GlassAura({ top = 220 }) {
  const b = (l, t, s, c, a) => <span style={{ position: "absolute", left: l, top: t, width: s, height: s, borderRadius: "50%", background: `radial-gradient(circle closest-side, ${c}, rgba(255,255,255,0))`, animation: a }} />;
  return (
    <div aria-hidden="true" className="yb-aura" style={{ position: "absolute", left: 0, right: 0, top, height: 480, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
      {/* on a computer the page is a white card, so white boxes need an edge */}
      <style>{"@media (min-width:1024px){[data-gp] [style*='rgba(255, 255, 255, 0.86)']{border-color:#DDD3F0!important}}@keyframes gp-a{0%,100%{transform:translate(0,0)}33%{transform:translate(26px,-18px) scale(1.06)}66%{transform:translate(-22px,14px) scale(.96)}}@keyframes gp-in{from{opacity:0;filter:blur(12px);transform:translateY(10px)}}@keyframes gp-word{from{opacity:0;filter:blur(10px)}}@media (prefers-reduced-motion:reduce){[data-gp] *{animation:none!important}}"}</style>
      {b("-6%", 20, 330, "rgba(196,161,255,.62)", "gp-a 11s ease-in-out infinite")}
      {b("38%", 70, 310, "rgba(253,186,116,.46)", "gp-a 13s -4s ease-in-out infinite")}
      {b("12%", 150, 310, "rgba(244,114,182,.36)", "gp-a 9s -2s ease-in-out infinite")}
    </div>
  );
}

/** Words that come into focus one after another. The full line is always there for screen readers. */
export function FocusWords({ text, delay = 0.05, gap = 0.06 }) {
  const parts = String(text || "").split(" ");
  return (
    <span key={text} aria-label={text} role="text">
      {parts.map((w, i) => <span key={i} aria-hidden="true" style={{ display: "inline-block", animation: `gp-word .6s ${(delay + i * gap).toFixed(2)}s both` }}>{w}{i < parts.length - 1 ? "\u00a0" : ""}</span>)}
    </span>
  );
}

/** Real approved creators from the database, moving along an arch over the Instagram question. Every time a face leaves on
 *  the right, the next creator from the list comes in on the left; the server sends a new random set on every open. */
const ARCH = 7, LAP = 21; // faces on the arch, seconds for one trip
export function TrustArch() {
  const [faces, setFaces] = useState([]);
  const [ids, setIds] = useState([]);
  const next = useRef(0);
  const ready = useRef(new Map()); // photo → loaded picture (kept, so the phone doesn't throw it away)
  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => api.get("public/join-proof", { bypassCache: true })).then((r) => {
      const seen = new Set();
      const list = (Array.isArray(r?.data?.faces) ? r.data.faces : []).filter((f) => f?.photo && !seen.has(f.photo) && seen.add(f.photo));
      if (!alive || !list.length) return;
      const n = Math.min(ARCH, list.length);
      next.current = n % list.length;
      setFaces(list); setIds(Array.from({ length: n }, (_, k) => k));
      // v583 (Ravi: "creator blink hoke aata hai"): the next picture was only fetched when it was already on the arch, so it
      // popped in half-way. All pictures are now loaded beforehand, one after another; only a loaded one may come in.
      (async () => {
        for (const f of [...list.slice(n), ...list.slice(0, n)]) {
          if (!alive) return;
          const im = new Image(); im.src = f.photo;
          try { await im.decode(); ready.current.set(f.photo, im); } catch { /* this one never comes in */ }
        }
      })();
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  // the slot is invisible at this moment (between two trips) → swap in a creator who isn't on the arch now
  const swap = (slot) => {
    if (faces.length <= ids.length) return;
    const from = next.current % faces.length;
    let k = -1;
    for (let i = 0; i < faces.length && k < 0; i++) { const c = (from + i) % faces.length; if (!ids.includes(c) && ready.current.has(faces[c].photo)) k = c; }
    if (k < 0) return; // nothing loaded yet → the same creator goes round once more
    next.current = (k + 1) % faces.length;
    setIds((cur) => cur.map((x, i) => (i === slot ? k : x)));
  };
  const n = ids.length;
  const drop = (f) => setFaces((list) => { const left = list.filter((x) => x !== f); if (left.length < 1) { setIds([]); return []; } setIds((cur) => cur.map((k) => Math.min(k, left.length - 1)).filter((k, i, a) => a.indexOf(k) === i)); return left; });
  return (
    <div data-testid="ig-first-trust" style={{ position: "relative", height: n ? 142 : 58, maxWidth: 340, width: "100%", margin: "0 auto", overflow: "hidden", transition: "height .3s" }}>
      <style>{"@keyframes ga-go{0%{transform:rotate(-80deg);opacity:0}9%{opacity:1}91%{opacity:1}100%{transform:rotate(80deg);opacity:0}}@keyframes ga-up{from{transform:rotate(80deg)}to{transform:rotate(-80deg)}}"}</style>
      {ids.map((k, slot) => {
        const f = faces[k]; if (!f) return null;
        const t = { animationDuration: `${LAP}s`, animationDelay: `${(-(slot + 0.5) * LAP / n).toFixed(2)}s`, animationTimingFunction: "linear", animationIterationCount: "infinite" };
        return (
          <div key={slot} aria-hidden="true" onAnimationIteration={(e) => { if (e.animationName === "ga-go") swap(slot); }}
            style={{ position: "absolute", left: "50%", top: 4, width: 0, height: 144, transformOrigin: "0 100%", animationName: "ga-go", ...t, willChange: "transform, opacity" }}>
            <img src={f.photo} alt="" decoding="sync" draggable={false} onError={() => drop(f)}
              style={{ position: "absolute", left: -23, top: 0, width: 46, maxWidth: "none", height: 46, borderRadius: "50%", objectFit: "cover", border: "2.5px solid #FFFFFF", boxSizing: "border-box", background: "#E9E2F8", boxShadow: "0 10px 18px -10px rgba(60,20,120,.6)", animationName: "ga-up", ...t }} />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 4, textAlign: "center" }}>
        <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: "-.02em", color: "#140B24", lineHeight: 1.1 }}>3.2 lakh+</div>
        <div style={{ marginTop: 3, fontSize: 13, fontWeight: 600, color: "#4E4560" }}>creators trust Ybex</div>
      </div>
    </div>
  );
}
