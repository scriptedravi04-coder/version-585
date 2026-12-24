// v579 (Ravi, 22 Dec): cancelled deals in one place — revive the deal, or close it for good and see where its money went.
// Laptop: table + popup. Phone: cards + the same popup. Server: backend/dealRescue.ts. Splitting held money: SettleDealModal.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Lock, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { api } from "../../lib/api";
import { toast } from "sonner";
import useBackToClose from "../../lib/popupRules";
import SettleDealModal from "./SettleDealModal";

const inr = (n) => `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const calmError = (e, fallback) => { const m = e?.response?.data?.error; return typeof m === "string" && m && m.length < 200 ? m : fallback; };
const when = (iso) => {
  const t = Date.parse(iso || ""); if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} hr${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24); return d === 1 ? "Yesterday" : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};
const KIND = { campaign: ["bg-violet-50 text-violet-700", "Campaign"], invite: ["bg-blue-50 text-blue-700", "Direct invite"], ugc: ["bg-emerald-50 text-emerald-700", "UGC"] };
const TABS = [["asked", "Cancel requests"], ["cancelled", "Cancelled"], ["closed", "Closed for good"]];
const EMPTY = { asked: "No one is waiting for a cancel decision.", cancelled: "No cancelled deals to decide on.", closed: "Nothing closed for good yet." };

/** One short line: where the brand's money is. */
function moneyLine(m) {
  if (m.held > 0) return [`${inr(m.held)} held by Ybex`, "text-amber-700"];
  if (m.refund_pending > 0) return [`${inr(m.refund_pending)} refund to send`, "text-amber-700"];
  const parts = [m.brand_refunded > 0 && `${inr(m.brand_refunded)} back to brand`, (m.creator_paid > 0 || m.creator_due > 0) && `${inr(m.creator_paid + m.creator_due)} to creator`].filter(Boolean);
  if (parts.length) return [parts.join(" · "), "text-emerald-700"];
  if (m.ybex_kept > 0) return [`${inr(m.ybex_kept)} kept by Ybex`, "text-emerald-700"];
  return ["Brand never paid", "text-[var(--text-secondary)]"];
}

const Row = ({ label, value, sub, tone = "" }) => (
  <div className="flex items-start justify-between gap-4 py-2.5 border-b border-[var(--border-default)] last:border-0">
    <div className="text-sm text-[var(--text-secondary)]">{label}</div>
    <div className="text-right"><div className={`text-sm font-bold ${tone}`}>{value}</div>{sub && <div className="text-xs text-[var(--text-secondary)]">{sub}</div>}</div>
  </div>
);

export default function AdminCancelledDeals() {
  const [tab, setTab] = useState("asked");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [step, setStep] = useState("");        // "" | "revive" | "close"
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [settleTx, setSettleTx] = useState(null);

  const load = useCallback(async () => {
    setErr("");
    try {
      const { data: d } = await api.get("admin/deals/stopped", { bypassCache: true });
      setData(d);
      return d;
    } catch (e) { setErr(calmError(e, "Couldn't load. Check your internet and try again.")); return null; }
  }, []);
  useEffect(() => { load().then((d) => { if (d && !d.counts?.asked) setTab("cancelled"); }); }, [load]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.items || []).filter((x) => x.state === tab && (!s || [x.title, x.brand?.name, x.creator?.name, x.id].some((v) => String(v || "").toLowerCase().includes(s))));
  }, [data, tab, q]);

  const shut = () => { if (busy) return; setOpen(null); setStep(""); setText(""); };
  useBackToClose(Boolean(open) && !settleTx, shut);
  const act = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { data: r } = await api.post(`admin/deals/${encodeURIComponent(open.id)}/${step}`, step === "revive" ? { note: text.trim() } : { reason: text.trim() });
      toast.success(r?.message || "Done");
      setOpen(null); setStep(""); setText("");
    } catch (e) { toast.error(calmError(e, "Couldn't save. Refresh and check before trying again.")); }
    finally { setBusy(false); load(); }
  };

  const asked = open?.state === "asked";
  const chip = (x) => <span className={`px-2 py-1 rounded-full text-[11px] font-bold ${KIND[x.kind][0]}`}>{KIND[x.kind][1]}</span>;
  const money = (x) => { const [l, c] = moneyLine(x.money); return <span className={`text-xs font-semibold ${c}`}>{l}</span>; };
  const byLine = (x) => (x.by === "admin" ? "Closed by Ybex" : x.by ? `${x.state === "asked" ? "Asked" : "Cancelled"} by ${x.by}` : "Cancelled");

  return (
    <div className="space-y-4" data-testid="admin-cancelled-deals">
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={`shrink-0 h-10 px-4 rounded-full text-[13px] font-bold ${tab === k ? "bg-[#7C3AED] text-white" : "bg-[var(--bg-card)] border border-[var(--border-default)]"}`}>
            {l}{data ? ` · ${data.counts?.[k] || 0}` : ""}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex-1 md:max-w-sm flex items-center gap-2 h-11 px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)]">
          <Search size={16} className="text-[var(--text-secondary)] shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search deals" aria-label="Search deals" className="w-full bg-transparent outline-none text-[16px] md:text-sm" />
        </label>
        <button type="button" onClick={load} aria-label="Refresh" className="h-11 w-11 shrink-0 grid place-items-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)]"><RefreshCw size={16} /></button>
      </div>

      {err && <div className="p-4 rounded-xl bg-red-50 text-red-700 text-sm flex items-center justify-between gap-3">{err}<button type="button" className="font-bold underline shrink-0" onClick={load}>Try again</button></div>}
      {!err && !data && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-2xl bg-gray-100 animate-pulse" />)}</div>}
      {!err && data && list.length === 0 && <div className="p-8 rounded-2xl border border-dashed border-[var(--border-default)] text-center text-sm text-[var(--text-secondary)]">{q.trim() ? "No deal matches this search." : EMPTY[tab]}</div>}

      {!err && list.length > 0 && (
        <>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)]">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFAFC] text-xs text-[var(--text-secondary)]"><tr>{["Deal", "Brand and creator", "Reason", "Money", "When", ""].map((h) => <th key={h} className="p-3 text-left font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id} className="border-t border-[var(--border-default)] hover:bg-[#FBFAFF] cursor-pointer" onClick={() => setOpen(x)}>
                    <td className="p-3 max-w-[220px]"><div className="font-bold truncate">{x.title}</div><div className="mt-1 flex items-center gap-2">{chip(x)}<span className="text-xs text-[var(--text-secondary)]">{inr(x.amount)}</span></div></td>
                    <td className="p-3"><div className="font-semibold">{x.brand.name || "Brand"}</div><div className="text-xs text-[var(--text-secondary)]">{x.creator.name || "Creator"}</div></td>
                    <td className="p-3 max-w-[260px]"><div className="line-clamp-2">{x.reason || "No reason given"}</div><div className="text-xs text-[var(--text-secondary)]">{byLine(x)}</div></td>
                    <td className="p-3">{money(x)}</td>
                    <td className="p-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">{when(x.at)}</td>
                    <td className="p-3 text-right"><span className="px-3 py-1.5 rounded-lg border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold whitespace-nowrap">{x.state === "closed" ? "See money" : "Decide"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden space-y-3">
            {list.map((x) => (
              <button key={x.id} type="button" onClick={() => setOpen(x)} className="w-full text-left p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-default)]">
                <div className="flex items-center justify-between gap-2">{chip(x)}<span className="text-xs text-[var(--text-secondary)]">{when(x.at)}</span></div>
                <div className="mt-2 font-bold leading-snug">{x.title}</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{x.brand.name || "Brand"} and {x.creator.name || "Creator"}</div>
                <div className="text-sm mt-2">{x.reason || "No reason given"}</div>
                <div className="mt-2 flex items-center justify-between gap-2">{money(x)}<span className="text-xs text-[var(--text-secondary)]">{byLine(x)}</span></div>
              </button>
            ))}
          </div>
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/40 yb-fade" onClick={shut}>
          <div className="yb-pop w-full md:max-w-[560px] max-h-[90dvh] overflow-y-auto bg-[var(--bg-card)] rounded-t-3xl md:rounded-3xl p-5 md:p-6" style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={open.title}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h3 className="text-lg font-extrabold leading-snug">{open.title}</h3><p className="text-sm text-[var(--text-secondary)] mt-0.5">{open.brand.name || "Brand"} and {open.creator.name || "Creator"}</p></div>
              <button type="button" onClick={shut} aria-label="Close" className="h-10 w-10 shrink-0 grid place-items-center rounded-xl bg-gray-100"><X size={18} /></button>
            </div>

            {step ? (
              <div className="mt-5">
                <p className="text-[15px] font-bold">{step === "close" ? "Close this deal for good?" : asked ? "Turn down the cancel request?" : "Restart this deal?"}</p>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{step === "close"
                  ? "It can't be revived after this. The chat stays closed. Brand and creator are both told."
                  : asked ? "The deal goes on from where it is. Brand and creator are both told."
                    : `It starts again at: ${open.revive_step}. The chat opens and both sides are told.${open.needs_payment ? " The brand has to pay again." : ""}`}</p>
                <label className="block mt-4 text-sm font-semibold">{step === "close" ? "Reason" : "Note"} <span className="font-normal text-[var(--text-secondary)]">(optional, both sides see it)</span>
                  <textarea rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className="mt-1.5 w-full p-3 rounded-xl border border-[var(--border-default)] text-[16px] md:text-sm font-normal resize-none outline-none focus:border-[#7C3AED]" />
                </label>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" disabled={busy} onClick={() => { setStep(""); setText(""); }} className="h-12 rounded-xl border border-[var(--border-default)] text-sm font-bold">Back</button>
                  <button type="button" disabled={busy} onClick={act} className={`h-12 rounded-xl text-white text-sm font-bold disabled:opacity-60 ${step === "close" ? "bg-red-600" : "bg-[#7C3AED]"}`}>{busy ? "Saving…" : step === "close" ? "Close for good" : asked ? "Continue the deal" : "Restart the deal"}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-4 p-3.5 rounded-xl bg-[#FAFAFC]"><div className="text-sm">{open.reason || "No reason given"}</div><div className="text-xs text-[var(--text-secondary)] mt-1">{byLine(open)} · {when(open.at)}</div></div>
                <div className="mt-3">
                  <Row label="Brand paid" value={open.money.paid > 0 ? inr(open.money.paid) : "Not paid"} />
                  {open.money.held > 0 && <Row label="Held by Ybex now" value={inr(open.money.held)} tone="text-amber-700" />}
                  {open.money.refund_pending > 0 && <Row label="Refund to brand" value={inr(open.money.refund_pending)} sub="Still to be sent" tone="text-amber-700" />}
                  {open.money.brand_refunded > 0 && <Row label="Refund to brand" value={inr(open.money.brand_refunded)} sub={open.money.refund_utr ? `UTR ${open.money.refund_utr}` : "Sent"} />}
                  {open.money.creator_paid > 0 && <Row label="Paid to creator" value={inr(open.money.creator_paid)} sub={open.money.payout_utr ? `UTR ${open.money.payout_utr}` : "Sent"} />}
                  {open.money.creator_due > 0 && <Row label="Creator's share" value={inr(open.money.creator_due)} sub="In the payout queue" tone="text-amber-700" />}
                  {open.money.ybex_kept > 0 && <Row label="Ybex kept" value={inr(open.money.ybex_kept)} />}
                </div>
                {open.state !== "closed" && (
                  <div className="mt-4 space-y-3">
                    <button type="button" disabled={!open.can_revive} onClick={() => setStep("revive")} className="w-full min-h-[56px] px-4 py-3 rounded-xl bg-[#7C3AED] text-white text-left flex items-center gap-3 disabled:bg-gray-100 disabled:text-[var(--text-secondary)]">
                      <RotateCcw size={18} className="shrink-0" /><span className="flex-1"><b className="block text-sm">{asked ? "Continue the deal" : "Revive the deal"}</b><span className="block text-xs opacity-90">{open.can_revive ? (asked ? "Say no to the cancel request" : `Starts again at: ${open.revive_step}`) : open.revive_blocked}</span></span>
                    </button>
                    <button type="button" onClick={() => (open.close_needs_settlement ? setSettleTx(open.money.tx_id) : setStep("close"))} className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-[var(--border-default)] text-left flex items-center gap-3">
                      <Lock size={18} className="shrink-0 text-red-600" /><span className="flex-1"><b className="block text-sm">Close for good</b><span className="block text-xs text-[var(--text-secondary)]">{open.close_needs_settlement ? `First decide who gets the ${inr(open.money.held)}` : "It can't be revived after this"}</span></span>
                      {open.close_needs_settlement && <ArrowRight size={16} className="shrink-0 text-[var(--text-secondary)]" />}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {settleTx && <SettleDealModal transactionId={settleTx} onClose={() => setSettleTx(null)} onSuccess={() => { setSettleTx(null); setOpen(null); load(); }} />}
    </div>
  );
}
