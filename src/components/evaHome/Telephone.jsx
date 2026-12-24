import React, { useEffect, useRef } from "react";
import { startTelephone } from "./telephoneMotion";
import { reducedMotion } from "./grassWind";
import { preloadTelephone, TEL, COIL } from "./telephoneAssets";

// v588: the cord comes out softly under the clock (it looked cut with scissors there)
const CORD_FADE = "linear-gradient(180deg, transparent 0, #000 44px)";

/** The telephone. digits = how many numbers are typed, ring = a word that changes when the code arrives / is right. */
export default function Telephone({ digits = 0, ring = "", height = 380 }) {
  const root = useRef(null);
  const st = useRef({ digits, ring });
  st.current = { digits, ring };
  useEffect(() => {
    const el = root.current;
    if (!el || import.meta.env.MODE === "test") return undefined;
    // v588: it falls in only when its picture is ready (it used to drop unseen and pop up later)
    let stop = null, gone = false;
    Promise.race([preloadTelephone(), new Promise((ok) => setTimeout(ok, 6000))]).then(() => { if (!gone) stop = startTelephone(el, {
      drop: () => 76,
      X: () => (el.clientWidth < 372 ? 78 : 96),
      state: () => st.current,
      still: reducedMotion(),
    }); });
    return () => { gone = true; if (stop) stop(); };
  }, []);
  return (
    <div ref={root} aria-hidden="true" data-testid="eva-telephone" className="yb-phone-scene" style={{ position: "absolute", left: 0, right: 0, top: 0, height, pointerEvents: "none", zIndex: 0 }}>
      <canvas width="1206" height="1860" style={{ position: "absolute", left: 0, top: 0, width: 402, height: 620, WebkitMaskImage: CORD_FADE, maskImage: CORD_FADE }} />
      <img data-k="coil" src={COIL} alt="" style={{ display: "none" }} />
      <div data-k="tel" style={{ position: "absolute", left: 0, top: 0, width: 270, height: 270, overflow: "hidden", transform: "translateY(-400px)", transformOrigin: "48.6% 7.6%", willChange: "transform", filter: "drop-shadow(0 24px 20px rgba(50,16,110,.26))" }}>
        <img src={TEL} alt="" style={{ display: "block", width: 1890, maxWidth: "none", height: 1890 }} />
      </div>
    </div>
  );
}
