import React, { useEffect, useState } from "react";
import { safetyLines } from "../../lib/safetyLines";

/** One safety line at a time under the box: it blurs out, the next one comes in. All of them share one cell, so nothing jumps. */
export default function SafetyLines({ where = "login", role = "creator", className = "" }) {
  const lines = safetyLines(where, role), n = lines.length;
  const [k, setK] = useState(0);
  useEffect(() => { if (import.meta.env.MODE === "test") return undefined; const t = setInterval(() => setK((x) => (x + 1) % n), 3600); return () => clearInterval(t); }, [n]);
  const cur = k % n;
  return (
    <div data-testid="safety-lines" className={`grid justify-items-center ${className}`}>
      {lines.map(([h, t], j) => (
        <div key={h} aria-hidden={j !== cur} className="flex items-start gap-2 text-left" style={{ gridArea: "1 / 1", opacity: j === cur ? 1 : 0, filter: j === cur ? "blur(0)" : "blur(9px)", transform: j === cur ? "none" : "translateY(4px)", transition: ["opacity", "filter", "transform"].map((p) => `${p} .55s ${j === cur ? ".3s" : "0s"}`).join(",") }}>
          <svg width="15" height="17" viewBox="0 0 15 17" aria-hidden="true" className="shrink-0 mt-px"><path d="M7.5.6l6.4 2.3v5.2c0 4-2.7 7-6.4 8.3C3.8 15.1 1.1 12.1 1.1 8.1V2.9z" fill="#7C3AED" /><path d="M4.6 8.5l2.1 2.1 3.8-4" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {/* the second line starts under the first word, not under the shield */}
          <span>
            <span className="block text-[14.5px] leading-5 font-bold text-[#3B2A63]">{h}</span>
            <span className="block mt-[2px] text-[13.5px] leading-[19px] font-medium text-[#5F5478]">{t}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
