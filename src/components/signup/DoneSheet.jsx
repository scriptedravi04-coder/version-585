// v576 (Ravi, approved prototype): "Setting up your profile…" (paper plane) → green badge "You're in!" → Nice one!
// Used after the creator photo + name step and after a brand publishes.
import React from "react";
import { AnimatePresence, motion } from "framer-motion";

const font = "'DM Sans', system-ui, sans-serif";

function Plane() {
  return (
    <div style={{ position: "relative", marginTop: 56, width: 120, height: 90 }} aria-hidden="true">
      <motion.svg width="96" height="80" viewBox="0 0 96 80" style={{ position: "absolute", left: 14, top: 4 }}
        animate={{ x: [-30, 8, -30], y: [18, -6, 18], rotate: [-8, 4, -8] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
        <path d="M4 40 L92 6 L60 74 L46 48 Z" fill="#7C3AED" /><path d="M46 48 L92 6 L36 44 Z" fill="#5B21B6" /><path d="M36 44 L46 48 L40 62 Z" fill="#2E0066" />
      </motion.svg>
      {[[-4, 52, 26, "#C4B5FD", 0], [4, 64, 18, "#14111C", 0.3], [10, 76, 22, "#C4B5FD", 0.55]].map(([l, t, w, c, d]) => (
        <motion.span key={t} style={{ position: "absolute", left: l, top: t, width: w, height: 3, borderRadius: 2, background: c }}
          animate={{ opacity: [0, 1, 0], x: [0, -10, -26] }} transition={{ duration: 0.9, delay: d, repeat: Infinity, ease: "easeOut" }} />
      ))}
    </div>
  );
}

function Badge() {
  return (
    <motion.div style={{ marginTop: 48, width: 96, height: 96 }} aria-hidden="true"
      initial={{ opacity: 0, scale: 0.3, rotate: -60 }} animate={{ opacity: 1, scale: [0.3, 1.12, 1], rotate: [-60, 6, 0] }} transition={{ duration: 0.6 }}>
      <svg width="96" height="96" viewBox="0 0 96 96">
        <path d="M48 4l9 7 11-2 4 10 10 5-2 11 7 9-7 9 2 11-10 5-4 10-11-2-9 7-9-7-11 2-4-10-10-5 2-11-7-9 7-9-2-11 10-5 4-10 11 2z" fill="#0E9F6E" />
        <path d="M48 9l8 6 10-2 4 9 9 5-2 10 6 8-6 8 2 10-9 5-4 9-10-2-8 6-8-6-10 2-4-9-9-5 2-10-6-8 6-8-2-10 9-5 4-9 10 2z" fill="#22C55E" />
        <motion.path d="M32 49l11 11 22-24" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.5 }} />
      </svg>
    </motion.div>
  );
}

/** phase: null (closed) | "proc" | "ok". */
export default function DoneSheet({ phase, procTitle = "Setting up your profile…", procSub = "", okTitle, okSub, okLabel = "Nice one!", onDone }) {
  const up = (d) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 0.4 } });
  return (
    <AnimatePresence>
      {phase && (
        <motion.div key="done-dim" data-testid="done-sheet" data-phase={phase} role="dialog" aria-modal="true" aria-live="polite"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(10,10,20,.42)", display: "flex", alignItems: "flex-end", fontFamily: font }}>
          <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
            style={{ width: "100%", maxWidth: 480, margin: "0 auto", minHeight: 380, borderRadius: "32px 32px 0 0", background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", paddingBottom: "max(28px, env(safe-area-inset-bottom))", color: "#0A0A0A" }}>
            <span style={{ marginTop: 10, width: 40, height: 5, borderRadius: 3, background: "#E5E2EE" }} />
            {phase === "proc" ? (
              <>
                <Plane />
                <div style={{ marginTop: 26, fontSize: 22, fontWeight: 800 }}>{procTitle}</div>
                {procSub && <div style={{ marginTop: 6, fontSize: 14, color: "#6B6578" }}>{procSub}</div>}
              </>
            ) : (
              <>
                <Badge />
                <motion.div {...up(0.3)} style={{ marginTop: 22, fontSize: 22, fontWeight: 800, textAlign: "center", padding: "0 24px" }}>{okTitle}</motion.div>
                {okSub && <motion.div {...up(0.4)} style={{ marginTop: 6, fontSize: 14, color: "#6B6578", textAlign: "center", padding: "0 30px" }}>{okSub}</motion.div>}
                <motion.button {...up(0.5)} type="button" onClick={onDone} data-testid="done-sheet-ok"
                  style={{ marginTop: 22, height: 46, padding: "0 26px", border: 0, borderRadius: 23, background: "#14111C", color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: font }}>
                  {okLabel}
                </motion.button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
