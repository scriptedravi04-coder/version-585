// Ravi 21 Dec: one admin page for UGC problems — creators' shipping reports (damaged / not received / wrong / empty box)
// and brands asking Ybex to cancel a claimed order. Each new item also comes to admin email.
// Laptop: table + popup. Phone: cards + the same popup.
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, PackageX, Phone, RefreshCw, X } from "lucide-react";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { mediaHref } from "../../lib/mediaUrl";

const calmError = (err, fallback) => {
  const m = err?.response?.data?.error;
  return typeof m === "string" && m && m.length < 160 ? m : fallback;
};
const ago = (iso) => {
  const t = Date.parse(iso || ""); if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} hr${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24); return d === 1 ? "Yesterday" : `${d} days ago`;
};
const KIND = {
  "Damaged product": ["bg-red-50 text-red-700", "Damaged"],
  "Box was empty": ["bg-red-50 text-red-700", "Empty box"],
  "Not received yet": ["bg-amber-50 text-amber-700", "Not received"],
  "Wrong product": ["bg-blue-50 text-blue-700", "Wrong product"],
};
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const photoSrc = (p) => { try { return mediaHref(p) || p; } catch { return p; } };

export default function AdminUgcProblems() {
  const [view, setView] = useState("ship");
  const [solved, setSolved] = useState(false);
  const [items, setItems] = useState(null);
  const [asks, setAsks] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState("");
  const [keep, setKeep] = useState("");

  const load = useCallback(async () => {
    setErr("");
    try {
      const [a, b] = await Promise.all([
        api.get("admin/ugc/ship-issues", { params: { status: solved ? "solved" : "open" }, bypassCache: true }),
        api.get("admin/ugc/cancel-asks", { bypassCache: true }),
      ]);
      setItems(a.data?.items || []); setAsks(b.data?.items || []);
    } catch (e) { setErr(calmError(e, "Couldn't load. Check your internet and try again.")); }
  }, [solved]);
  useEffect(() => { load(); }, [load]);

  const resolveShip = async (it, action) => {
    if (busy) return; setBusy(action);
    try { await api.post(`admin/ugc/ship-issues/${encodeURIComponent(it.order_id)}/resolve`, { action }); toast.success("Done · brand and creator told"); setOpen(null); load(); }
    catch (e) { toast.error(calmError(e, "Couldn't save. Try again.")); }
    finally { setBusy(""); }
  };
  const resolveAsk = async (it, action) => {
    if (busy) return;
    const kept = Math.max(0, Math.min(it.amount, Math.round(Number(keep) || 0)));
    setBusy(action);
    try { await api.post(`admin/ugc/cancel-asks/${encodeURIComponent(it.order_id)}/resolve`, { action, amount: it.amount - kept }); toast.success(action === "no" ? "Brand told the order continues" : "Order cancelled · refund added to UGC refunds"); setOpen(null); setKeep(""); load(); }
    catch (e) { toast.error(calmError(e, "Couldn't save. Try again.")); }
    finally { setBusy(""); }
  };

  const list = view === "ship" ? items : asks;
  const Btn = ({ children, onClick, primary, id }) => (
    <button type="button" onClick={onClick} disabled={!!busy}
      className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-semibold transition ${primary ? "border-[#7C3AED] bg-[#7C3AED] text-white" : "border-[var(--border-default)] bg-[var(--bg-card)] hover:bg-[#FBFAFF]"} disabled:opacity-60`}>
      {busy === id ? "Saving…" : children}
    </button>
  );

  return (
    <div className="space-y-4" data-testid="admin-ugc-problems">
      <div className="flex flex-wrap items-center gap-2">
        {[["ship", `Shipping problems${items ? ` · ${items.length}` : ""}`], ["ask", `Cancel requests${asks ? ` · ${asks.length}` : ""}`]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setView(k)} className={`px-4 py-2 rounded-full text-xs font-bold ${view === k ? "bg-[#7C3AED] text-white" : "bg-[var(--bg-card)] border border-[var(--border-default)] text-[var(--text-secondary)]"}`}>{l}</button>
        ))}
        {view === "ship" && <label className="ml-2 flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]"><input type="checkbox" checked={solved} onChange={(e) => setSolved(e.target.checked)} className="accent-[#7C3AED]" /> Show solved</label>}
        <button type="button" onClick={load} className="ml-auto p-2 rounded-lg border border-[var(--border-default)]" aria-label="Refresh"><RefreshCw size={14} /></button>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">Every new report also comes to the admin email. The creator's timer stays paused until you solve it.</p>

      {err && <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm flex items-center justify-between">{err}<button type="button" className="font-bold underline" onClick={load}>Try again</button></div>}
      {!err && list === null && <div className="p-6 text-sm text-[var(--text-secondary)]">Loading…</div>}
      {!err && list && list.length === 0 && <div className="p-8 rounded-2xl border border-dashed border-[var(--border-default)] text-center text-sm text-[var(--text-secondary)]">Nothing here right now.</div>}

      {/* laptop: table */}
      {!err && list && list.length > 0 && (
        <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)]">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFAFC] text-[11px] uppercase tracking-wide text-[var(--text-secondary)]">
              {view === "ship"
                ? <tr><th className="p-3 text-left">Problem</th><th className="p-3 text-left">Creator</th><th className="p-3 text-left">Brand · product</th><th className="p-3 text-left">Order · courier</th><th className="p-3 text-left">Reported</th><th className="p-3" /></tr>
                : <tr><th className="p-3 text-left">Brand</th><th className="p-3 text-left">Creator</th><th className="p-3 text-left">Product</th><th className="p-3 text-left">Reason</th><th className="p-3 text-left">Asked</th><th className="p-3" /></tr>}
            </thead>
            <tbody>
              {list.map((it) => view === "ship" ? (
                <tr key={it.order_id} className="border-t border-[var(--border-default)] hover:bg-[#FBFAFF] cursor-pointer" onClick={() => setOpen(it)}>
                  <td className="p-3"><span className={`px-2 py-1 rounded-full text-[11px] font-bold ${(KIND[it.issue] || KIND["Damaged product"])[0]}`}>{(KIND[it.issue] || [0, it.issue])[1]}</span>{it.photos?.length > 0 && <div className="text-[11px] text-[#6D28D9] mt-1">{it.photos.length} photo{it.photos.length > 1 ? "s" : ""}</div>}</td>
                  <td className="p-3 font-semibold">{it.creator}</td>
                  <td className="p-3">{it.brand}<div className="text-xs text-[var(--text-secondary)]">{it.product}</div></td>
                  <td className="p-3 text-xs">{it.order_id}<div className="text-[var(--text-secondary)]">{[it.courier, it.awb].filter(Boolean).join(" · ") || "—"}</div></td>
                  <td className="p-3 text-xs text-[var(--text-secondary)]">{ago(it.issue_at)}</td>
                  <td className="p-3 text-right">{it.resolved_at ? <span className="text-xs text-green-700 font-semibold">✓ {it.resolution}</span> : <span className="px-3 py-1.5 rounded-lg border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold">Resolve</span>}</td>
                </tr>
              ) : (
                <tr key={it.order_id} className="border-t border-[var(--border-default)] hover:bg-[#FBFAFF] cursor-pointer" onClick={() => setOpen(it)}>
                  <td className="p-3 font-semibold">{it.brand}</td><td className="p-3">{it.creator}</td>
                  <td className="p-3">{it.product}<div className="text-xs text-[var(--text-secondary)]">{inr(it.amount)}</div></td>
                  <td className="p-3 text-xs max-w-[260px]">“{it.reason}”</td>
                  <td className="p-3 text-xs text-[var(--text-secondary)]">{ago(it.asked_at)}</td>
                  <td className="p-3 text-right"><span className="px-3 py-1.5 rounded-lg border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold">Decide</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* phone: cards */}
      {!err && list && list.length > 0 && (
        <div className="md:hidden space-y-3">
          {list.map((it) => (
            <button key={it.order_id} type="button" onClick={() => setOpen(it)} className="w-full text-left p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-default)]">
              <div className="flex items-center justify-between">
                {view === "ship" ? <span className={`px-2 py-1 rounded-full text-[11px] font-bold ${(KIND[it.issue] || KIND["Damaged product"])[0]}`}>{(KIND[it.issue] || [0, it.issue])[1]}</span> : <span className="px-2 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700">Cancel request</span>}
                <span className="text-xs text-[var(--text-secondary)]">{ago(it.issue_at || it.asked_at)}</span>
              </div>
              <div className="font-extrabold mt-2">{it.creator} · {it.product}</div>
              <div className="text-xs text-[var(--text-secondary)]">{it.brand} · {it.order_id}</div>
              {view === "ask" && <div className="text-xs mt-2">“{it.reason}”</div>}
              {it.resolved_at && <div className="text-xs text-green-700 font-semibold mt-2">✓ {it.resolution}</div>}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/30" onClick={() => !busy && setOpen(null)}>
          <div className="w-full md:max-w-[560px] max-h-[88vh] overflow-y-auto bg-[var(--bg-card)] rounded-t-3xl md:rounded-3xl p-5 md:p-6" onClick={(e) => e.stopPropagation()} role="dialog">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold flex items-center gap-2">{view === "ship" ? <PackageX size={18} className="text-red-600" /> : <AlertTriangle size={18} className="text-amber-600" />}{view === "ship" ? `${(KIND[open.issue] || [0, open.issue])[1]} · ${open.order_id}` : `Cancel request · ${open.order_id}`}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">{open.creator} ↔ {open.brand} · {open.product}</p>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="p-1"><X size={18} /></button>
            </div>
            {view === "ship" && open.photos?.length > 0 && <div className="flex gap-2 mt-4 overflow-x-auto">{open.photos.map((p) => <a key={p} href={photoSrc(p)} target="_blank" rel="noreferrer"><img src={photoSrc(p)} alt="Product photo" className="w-32 h-32 object-cover rounded-xl" /></a>)}</div>}
            <div className="mt-4 p-3 rounded-xl bg-[#FAFAFC] text-sm space-y-1">
              {view === "ask" ? <div>“{open.reason}”</div> : <div>{open.issue}</div>}
              {view === "ship" && <div className="text-xs text-[var(--text-secondary)]">{[open.courier, open.awb].filter(Boolean).join(" · ") || "No tracking"}{open.track_url && <> · <a className="underline" href={open.track_url} target="_blank" rel="noreferrer">Track</a></>}</div>}
              <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-3 pt-1">
                {open.creator_phone && <a href={`tel:${open.creator_phone}`} className="inline-flex items-center gap-1 font-semibold text-[#6D28D9]"><Phone size={12} /> Creator {open.creator_phone}</a>}
                {open.brand_phone && <a href={`tel:${open.brand_phone}`} className="inline-flex items-center gap-1 font-semibold text-[#6D28D9]"><Phone size={12} /> Brand {open.brand_phone}</a>}
              </div>
            </div>
            {open.resolved_at ? <div className="mt-4 text-sm text-green-700 font-semibold">✓ {open.resolution}</div> : view === "ship" ? (
              <div className="mt-4 space-y-2">
                <Btn id="reship" onClick={() => resolveShip(open, "reship")}><b>Brand ships a new one</b><div className="text-xs font-normal opacity-70">Timer stays paused for the creator</div></Btn>
                <Btn id="refund" onClick={() => resolveShip(open, "refund")}><b>Cancel & refund the brand</b><div className="text-xs font-normal opacity-70">No cut for the creator · refund goes to UGC refunds</div></Btn>
                <Btn id="close" onClick={() => resolveShip(open, "close")}><b>Close — not a real problem</b><div className="text-xs font-normal opacity-70">Creator's timer starts again</div></Btn>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">Keep for the creator's work (optional)
                  <input inputMode="numeric" value={keep} onChange={(e) => setKeep(e.target.value.replace(/[^0-9]/g, ""))} placeholder="₹0" className="mt-1 w-full px-3 py-2 rounded-lg border border-[var(--border-default)] bg-transparent" />
                </label>
                <p className="text-[11px] text-[var(--text-secondary)]">Brand gets {inr(open.amount - Math.min(open.amount, Number(keep) || 0))} back. The kept part goes to the creator by itself — it shows in Payouts, ready to release.</p>
                <Btn id="refund" primary onClick={() => resolveAsk(open, "refund")}><b>Cancel & refund the brand</b></Btn>
                <Btn id="no" onClick={() => resolveAsk(open, "no")}><b>Say no — the order continues</b></Btn>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
