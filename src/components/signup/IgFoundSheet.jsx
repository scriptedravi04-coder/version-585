// v576 (Ravi, approved prototype): the Instagram profile card rises in a sheet (Apple-card style), the ring spins
// while we check, the numbers count up, then "Your account is eligible for Ybex" and Continue.
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import SocialLogo from "../common/SocialLogo";
import { shortCount } from "../../lib/signupPrecheck";

const font = "'DM Sans', system-ui, sans-serif";
const reduced = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

function useCountUp(on) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!on) { setK(0); return undefined; }
    if (reduced() || import.meta.env.MODE === "test") { setK(1); return undefined; }
    let n = 0;
    const iv = setInterval(() => { n += 1; setK(Math.min(1, n / 22)); if (n >= 22) clearInterval(iv); }, 40);
    return () => clearInterval(iv);
  }, [on]);
  return k;
}

/** r = checkInstagram result. title / okLine / btnLabel / notMeLabel are the words for creator or brand. */
export default function IgFoundSheet({ r, open, title = "Is this you?", okLine = "Your account is eligible for Ybex", btnLabel = "Continue", notMeLabel = "Not me, change username", onContinue, onNotMe, notMeTestId = "ig-found-not-me", continueTestId = "ig-found-continue" }) {
  const [phase, setPhase] = useState("card"); // card → ok
  useEffect(() => {
    if (!open) { setPhase("card"); return undefined; }
    if (reduced() || import.meta.env.MODE === "test") { setPhase("ok"); return undefined; }
    setPhase("card");
    const t = setTimeout(() => setPhase("ok"), 2300);
    return () => clearTimeout(t);
  }, [open, r?.username]);
  const counting = open && (phase === "ok" || phase === "card");
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!open) { setStarted(false); return undefined; }
    const t = setTimeout(() => setStarted(true), import.meta.env.MODE === "test" ? 0 : 900);
    return () => clearTimeout(t);
  }, [open]);
  const k = useCountUp(counting && started);
  const n = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : shortCount(Math.round(Number(v) * k)));
  const stats = [["Posts", r?.posts], ["Followers", r?.followers], ["Avg views", r?.avg_views]];
  const ok = phase === "ok";
  const ini = String(r?.name || r?.username || "?").slice(0, 1).toUpperCase();
  return (
    <AnimatePresence>
      {open && r && (
        <motion.div key="ig-found" data-testid="ig-found-sheet" role="dialog" aria-modal="true" aria-label={title}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) onNotMe?.(); }}
          style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(10,0,30,.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 8, paddingBottom: "max(8px, env(safe-area-inset-bottom))", fontFamily: font }}>
          <motion.div initial={{ y: "105%" }} animate={{ y: 0 }} exit={{ y: "105%" }} transition={{ type: "spring", stiffness: 260, damping: 26 }}
            style={{ position: "relative", width: "100%", maxWidth: 440, borderRadius: 40, background: "#fff", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", color: "#0A0A0A" }}>
            <span style={{ marginTop: 10, width: 40, height: 5, borderRadius: 3, background: "#E5E2EE" }} />
            <button type="button" onClick={onNotMe} aria-label="Close" data-testid="ig-found-close"
              style={{ position: "absolute", top: 16, right: 16, width: 32, height: 32, border: 0, borderRadius: 16, background: "#F2F2F7", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5F6672" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: "#3B3648" }}>
              <SocialLogo platform="instagram" size={20} variant="color" />{title}
            </div>
            <div style={{ position: "relative", marginTop: 16, width: "calc(100% - 28px)", maxWidth: 340, overflow: "hidden", borderRadius: 22, paddingTop: 4 }}>
              <motion.div initial={{ opacity: 0, y: 200, scale: 0.94 }} animate={{ opacity: 1, y: [200, -8, 0], scale: [0.94, 1.01, 1] }} transition={{ delay: 0.25, duration: 0.9, ease: [0.2, 0.9, 0.3, 1.15] }}
                style={{ margin: "0 6px 6px", borderRadius: 20, background: "#fff", border: "1px solid #EEEAF6", boxShadow: "0 14px 30px rgba(30,10,60,.12)", padding: 16 }} data-testid="ig-found-card">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ position: "relative", width: 58, height: 58, flex: "none" }}>
                    <motion.span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "conic-gradient(#FEDA75, #FA7E1E, #D62976, #962FBF, #4F5BD5, #FEDA75)" }}
                      animate={ok ? { rotate: 0 } : { rotate: 360 }} transition={ok ? { duration: 0 } : { duration: 1.1, repeat: Infinity, ease: "linear" }} />
                    <span style={{ position: "absolute", inset: 3, borderRadius: "50%", background: "#fff" }} />
                    {r.photo_url
                      ? <img src={r.photo_url} alt="" style={{ position: "absolute", inset: 6, width: 46, height: 46, borderRadius: "50%", objectFit: "cover" }} />
                      : <span style={{ position: "absolute", inset: 6, borderRadius: "50%", background: "linear-gradient(135deg,#FDBA74,#F472B6)", color: "#fff", fontSize: 19, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{ini}</span>}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 17, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name || `@${r.username}`}</div>
                    <div style={{ fontSize: 13.5, color: "#5F6672" }}>@{r.username}</div>
                  </div>
                  <SocialLogo platform="instagram" size={22} variant="color" />
                </div>
                <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, textAlign: "center" }}>
                  {stats.map(([lbl, v]) => (
                    <div key={lbl} style={{ borderRadius: 14, background: "#F7F5FB", padding: "9px 0" }}>
                      <div style={{ fontSize: 17, fontWeight: 800, fontVariantNumeric: "tabular-nums" }} data-testid={`ig-found-${lbl.toLowerCase().replace(/\s/g, "-")}`}>{n(v)}</div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: "#5F6672" }}>{lbl}</div>
                    </div>
                  ))}
                </div>
                {r.bio && <div style={{ marginTop: 12, fontSize: 13, color: "#5F6672", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.bio}</div>}
              </motion.div>
            </div>
            <div style={{ margin: "4px 0 14px", minHeight: 24, display: "flex", alignItems: "center", justifyContent: "center" }} aria-live="polite">
              {ok ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: "flex", alignItems: "center", gap: 6, color: "#3B3648", fontSize: 13.5, fontWeight: 500 }} data-testid="ig-found-ok">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#16A34A" /><path d="M4.6 8.2l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>{okLine}
                </motion.div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600, color: "#5F6672" }}>
                  <span style={{ width: 16, height: 16, boxSizing: "border-box", borderRadius: "50%", border: "2.5px solid #E4D9FF", borderTopColor: "#7C3AED" }} className="animate-spin" />Checking your account…
                </div>
              )}
            </div>
            <button type="button" onClick={ok ? onContinue : undefined} disabled={!ok} data-testid={continueTestId}
              style={{ width: "calc(100% - 44px)", height: 56, border: 0, borderRadius: 18, background: ok ? "#7C3AED" : "#14111C", color: "#fff", fontSize: 16.5, fontWeight: 700, opacity: ok ? 1 : 0.35, transition: "all 300ms", fontFamily: font }}>
              {ok ? btnLabel : "Checking…"}
            </button>
            <button type="button" onClick={onNotMe} data-testid={notMeTestId}
              style={{ margin: "6px 0 14px", minHeight: 40, border: 0, background: "transparent", fontSize: 14, fontWeight: 600, color: "#5F6672", fontFamily: font }}>{notMeLabel}</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
