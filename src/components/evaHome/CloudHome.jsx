import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ybHaptic } from "../../lib/haptics";
import { CLOUD_CSS, SKY, HILL, BAND, PERSON_CREATOR, PERSON_BRAND } from "./cloudScene";
import { startGrass } from "./grassWind";
import { preloadTelephone } from "./telephoneAssets";

// v577 (Ravi, approved prototype "Home A", 22 Dec 2026): the first screen of the app — sky, a grass hill moving in the
// wind, creators and brand owners walking on it, "Hello Creators / Brands", and the two cards standing in the grass.
// A tap on a card is felt: a haptic, the card sinks into the grass, then the next screen opens.
const DW = 402, DH = 876; // the design's size
export const PRESS_MS = 300;

const CSS = `${CLOUD_CSS}
@keyframes ch-in{from{opacity:0;transform:translateY(10px) scale(1.02)}}
@keyframes ch-word{0%{opacity:0;transform:translateY(10px)}7%,44%{opacity:1;transform:none}50%,100%{opacity:0;transform:translateY(-8px)}}
.ch-root img{max-width:none}/* v588: the page's own rule held pictures to the screen width, so the still grass ended before the right edge */
.ch-pill:active{transform:scale(.96)}
@media (prefers-reduced-motion:reduce){.ch-root *{animation:none!important;transition:none!important}.ch-root .ch-w2{opacity:0}}
`;

/** Where the scene's parts sit for this phone. Everything is in design units (÷ scale). Pure. */
export function sceneLayout(w, h, topPad = 0) {
  const scale = (w || DW) / DW;
  const H = (h || DH) / scale, top = topPad / scale;
  const cards = H - DH; // cards + front grass stay on the bottom edge
  const hill = cards < 0 ? cards * 0.5 : cards * 0.6;
  // room for the words: from under the clock to the clouds over the people
  const roof = 268 + hill, room = roof - top - 24;
  const k = Math.max(0.62, Math.min(1, room / 176));
  return { scale, H, cards, hill, textTop: Math.max(top + 10, Math.min(98, top + 10 + (room - 166 * k) * 0.55)), textScale: k };
}

function Card({ to, testId, label, sub, x, top, face, edge, ink, subInk, arrow, person }) {
  const navigate = useNavigate();
  // one tap = one dip: down when the finger lands, held for a moment, up once, then the next screen
  const [down, setDown] = useState(false);
  const busy = useRef(false), timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const hold = (on) => () => { if (!busy.current) setDown(on); };
  const tap = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    if (busy.current) return;
    busy.current = true;
    ybHaptic("tap");
    setDown(true);
    timers.current.push(setTimeout(() => setDown(false), 150), setTimeout(() => navigate(to), PRESS_MS));
  };
  return (
    <Link to={to} onClick={tap} onPointerDown={hold(true)} onPointerLeave={hold(false)} onPointerCancel={hold(false)} data-testid={testId} aria-label={`${label}. ${sub}`} className={`cw-card${down ? " dn" : ""}`} draggable={false}
      style={{ position: "absolute", left: x, top, width: 178, height: 176, borderRadius: 26, overflow: "hidden", background: face, boxShadow: `inset 0 2px 0 rgba(255,255,255,.95), 0 7px 0 ${edge}, 0 26px 26px -8px rgba(14,36,2,.62)`, textDecoration: "none" }}>
      <span style={{ position: "absolute", left: 17, top: 17, fontSize: 19, lineHeight: 1.1, fontWeight: 800, letterSpacing: "-.02em", color: ink, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ position: "absolute", left: 17, top: 41, fontSize: 13, fontWeight: 600, color: subInk, whiteSpace: "nowrap" }}>{sub}</span>
      <span aria-hidden="true" className="cw-ar" style={{ position: "absolute", right: 13, top: 18, width: 28, height: 28, borderRadius: 14, background: arrow, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </span>
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: person }} />
    </Link>
  );
}

export default function CloudHome({ creatorTo, brandTo, loginTo, go = true, footer = null }) {
  const root = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0, top: 0 });
  useLayoutEffect(() => {
    const el = root.current; if (!el) return undefined;
    const read = () => {
      const pad = parseFloat(window.getComputedStyle(el).paddingTop) || 0;
      setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight && b.top === pad ? b : { w: el.clientWidth, h: el.clientHeight, top: pad }));
    };
    read();
    if (typeof ResizeObserver === "undefined") { window.addEventListener("resize", read); return () => window.removeEventListener("resize", read); }
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => (go ? startGrass(root.current) : undefined), [go]);
  // v588 (Ravi: "voh mobile late aa raha hai"): the next screen's telephone is fetched while this one is on
  useEffect(() => { if (!go || import.meta.env.MODE === "test") return undefined; const t = setTimeout(preloadTelephone, 1500); return () => clearTimeout(t); }, [go]);
  const L = sceneLayout(box.w, box.h, box.top);
  const abs = { position: "absolute", left: 0, top: 0, width: DW };
  const legal = { color: "rgba(255,255,255,.92)", fontSize: 11, fontWeight: 500, textDecoration: "none", textShadow: "0 1px 4px rgba(10,30,0,.9)", padding: "6px 8px 10px", display: "inline-block" };
  return (
    <div ref={root} className="ch-root yb-bleed-top" data-testid="landing-mobile-hero" data-statusbar="#105EE2" data-navbar="#2C4102"
      style={{ position: "relative", height: "100dvh", minHeight: 520, paddingTop: "max(var(--yb-sat, env(safe-area-inset-top, 0px)), 10px)", boxSizing: "border-box", overflow: "hidden", fontFamily: "'DM Sans', system-ui, sans-serif", WebkitFontSmoothing: "antialiased", userSelect: "none", WebkitUserSelect: "none",
        background: "linear-gradient(180deg, #105EE2 0%, #2A80F3 24%, #68B0FC 44%, #B6DBFF 58%, #7E9B2B 76%, #3F5A10 100%)", opacity: go ? 1 : 0, transition: "opacity 420ms ease-out" }}>
      <style>{CSS}</style>
      <div style={{ position: "absolute", left: 0, top: 0, width: DW, height: L.H, transform: `scale(${L.scale})`, transformOrigin: "0 0" }}>
        <div aria-hidden="true" style={{ ...abs, height: 0, transform: `translateY(${L.hill}px)` }} dangerouslySetInnerHTML={{ __html: SKY }} />
        <div aria-hidden="true" style={{ ...abs, height: 0, transform: `translateY(${L.hill}px)` }} dangerouslySetInnerHTML={{ __html: HILL }} />
        {/* v587: on the Home Screen web app iPhone paints the clock strip one flat colour, so the sky starts in that colour */}
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 84, background: "linear-gradient(180deg, #105EE2 0%, rgba(16,94,226,.75) 30%, rgba(16,94,226,0) 100%)" }} />
        <div style={{ position: "absolute", left: 20, right: 20, top: L.textTop, textAlign: "center", transform: `scale(${L.textScale})`, transformOrigin: "50% 0" }}>
          <div style={{ animation: go ? "ch-in 1s .2s both" : "none" }}>
            <h1 style={{ margin: 0, fontSize: 54, lineHeight: 1.02, fontWeight: 800, letterSpacing: "-.045em", color: "#FFFFFF", textShadow: "0 3px 22px rgba(10,50,140,.38)" }} aria-label="Hello creators and brands">Hello
              <span aria-hidden="true" style={{ position: "relative", display: "block", height: 56 }}>
                <span style={{ position: "absolute", left: 0, right: 0, animation: "ch-word 7s linear infinite both" }}>Creators</span>
                <span className="ch-w2" style={{ position: "absolute", left: 0, right: 0, animation: "ch-word 7s 3.5s linear infinite both" }}>Brands</span>
              </span>
            </h1>
            <p style={{ margin: "12px 0 0", fontSize: 17, lineHeight: 1.3, fontWeight: 500, color: "#FFFFFF", textShadow: "0 1px 2px rgba(10,50,140,.35), 0 1px 14px rgba(10,50,140,.55)" }}>Welcome to the world of influence</p>
          </div>
        </div>
        <Card to={creatorTo} testId="app-role-creator" label="I'm a creator" sub="Get paid for reels" x={15} top={644 + L.cards} face="linear-gradient(170deg, #FFFFFF 0%, #EFE6FF 70%)" edge="#B9A0EE" ink="#1A1033" subInk="#5B4A7A" arrow="#7C3AED" person={PERSON_CREATOR} />
        <Card to={brandTo} testId="app-role-brand" label="I'm a brand" sub="Hire creators" x={207} top={644 + L.cards} face="linear-gradient(170deg, #FFFFFF 0%, #FFEBD3 70%)" edge="#E9B27A" ink="#3B1D08" subInk="#8A5A36" arrow="#F0761C" person={PERSON_BRAND} />
        <div aria-hidden="true" style={{ ...abs, height: 0, transform: `translateY(${L.cards}px)`, pointerEvents: "none" }} dangerouslySetInnerHTML={{ __html: BAND }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: "max(env(safe-area-inset-bottom, 0px), 6px)", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {/* v583 (Ravi: "already on Ybex wali cheez chhoti karo"): a small line in the grass; the tap area stays 40px */}
        <Link to={loginTo} data-haptic="tick" data-testid="app-welcome-login-2" className="ch-pill" style={{ minHeight: 40, padding: "0 10px", display: "flex", alignItems: "center", textDecoration: "none", transition: "transform .12s" }}>
          <span style={{ height: 28, padding: "0 12px", borderRadius: 14, background: "rgba(16,34,2,.55)", color: "#FFFFFF", fontSize: 12.5, fontWeight: 500, display: "flex", alignItems: "center", gap: 4 }}>Already on Ybex? <b style={{ fontWeight: 700 }}>Log in</b></span>
        </Link>
        <div data-testid="app-login-legal" style={{ display: "flex", justifyContent: "center", gap: 2 }}>
          <Link to="/privacy-policy" style={legal}>Privacy</Link>
          <Link to="/info/terms" style={legal}>Terms</Link>
          <Link to="/help" style={legal}>Help</Link>
        </div>
        {footer}
      </div>
    </div>
  );
}
