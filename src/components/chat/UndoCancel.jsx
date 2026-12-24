// v579 (Ravi, 22 Dec): cancelled by mistake? The side that cancelled takes it back itself (server: backend/dealRescue.ts).
// One small bar in place of the message box: 6 hours on a cancelled deal; on a paid deal, until Ybex decides on the request.
import React, { useCallback, useEffect, useState } from "react";
import { Clock, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../lib/api";

const font = "'DM Sans',sans-serif";
export const timeLeft = (iso, now = Date.now()) => {
  const m = Math.max(0, Math.ceil((Date.parse(iso || "") - now) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};

export default function UndoCancel({ dealId, asked = false, closedLabel = "Cancelled", onDone, children }) {
  const [u, setU] = useState(null);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const load = useCallback(() => {
    if (!dealId) return;
    api.get(`deals/${encodeURIComponent(dealId)}/undo-cancel`, { bypassCache: true }).then((r) => setU(r.data)).catch(() => setU(null));
  }, [dealId]);
  useEffect(() => { load(); }, [load, asked]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const can = Boolean(u?.can_undo) && (!u.until || Date.parse(u.until) > Date.now());

  const undo = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await api.post(`deals/${encodeURIComponent(dealId)}/undo-cancel`, {});
      toast.success(data?.message || "The deal is on again.");
      onDone?.();
    } catch (e) {
      const m = e?.response?.data?.error;
      toast.error(typeof m === "string" && m.length < 160 ? m : "Couldn't undo it. Please try again.");
      load();
    } finally { setBusy(false); }
  };

  if (!can) {
    if (asked) return null;
    if (children) return children; // laptop chat: its own closed note
    return (
      <div data-testid="chat-closed-note" style={{ minHeight: 42, borderRadius: 14, background: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "0 14px", font: `600 12px ${font}`, color: "#4B5563", textAlign: "center" }}>
        <Lock size={14} color="#5F6672" /><span>{closedLabel} · Chat Closed</span>
      </div>
    );
  }
  return (
    <div data-testid="undo-cancel" style={{ borderRadius: 16, background: asked ? "#FFFBEB" : "#F5F0FF", padding: "11px 11px 11px 14px", marginBottom: asked ? 8 : 0, display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ font: `700 14px/1.3 ${font}`, color: "#17161D" }}>{asked ? "Changed your mind?" : "Cancelled by mistake?"}</div>
        <div style={{ font: `500 12.5px/1.35 ${font}`, color: asked ? "#92400E" : "#5B4B8A", marginTop: 2, display: "flex", alignItems: "center", gap: 5 }}>
          {asked ? "Ybex hasn't decided yet" : <><Clock size={13} />{timeLeft(u.until)} left to undo</>}
        </div>
      </div>
      <button type="button" onClick={undo} disabled={busy} style={{ height: 44, padding: "0 16px", borderRadius: 13, border: 0, background: "#7C3AED", color: "#fff", font: `700 14px ${font}`, display: "inline-flex", alignItems: "center", gap: 7, flex: "none", opacity: busy ? 0.7 : 1 }}>
        <RotateCcw size={16} />{busy ? "Restarting…" : asked ? "Keep the deal" : "Undo cancel"}
      </button>
    </div>
  );
}
