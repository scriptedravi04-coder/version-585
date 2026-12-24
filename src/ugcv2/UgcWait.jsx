// v588 (Ravi: "jitter"): while a UGC page is loading the screen used to be empty. This shows the page's shape at once.
import React from "react";

const box = (w, h, r = 8, c = "#E6E5EC") => ({ width: w, height: h, borderRadius: r, background: c });
export default function UgcWait({ embedded = false }) {
  return (
    <div data-testid="ugc-wait" aria-busy="true" className={embedded ? "md:!static md:!pt-4" : ""} style={{ position: "fixed", inset: 0, zIndex: embedded ? 39 : 69, background: "#F2F2F7", padding: "calc(var(--yb-sat, env(safe-area-inset-top, 0px)) + 14px) 16px 0" }}>
      <div style={{ maxWidth: 448, margin: "0 auto" }}>
        <div style={{ ...box(150, 22), marginLeft: 4 }} /><div style={{ ...box(170, 11), margin: "8px 0 0 4px" }} />
        <div style={{ ...box("100%", 44, 14), margin: "16px 0 18px" }} />
        {[0, 1, 2].map((k) => (
          <div key={k} style={{ display: "flex", gap: 14, background: "#fff", borderRadius: 20, padding: 16, marginBottom: 12 }}>
            <div style={{ ...box(70, 70, 14, "#ECECF1"), flexShrink: 0 }} />
            <div style={{ flex: 1, paddingTop: 10 }}><div style={box("82%", 13, 7, "#ECECF1")} /><div style={{ ...box("52%", 13, 7, "#ECECF1"), marginTop: 10 }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
