// Ravi, 20 Dec 2026: "creator free product leke cancel kare toh admin ko payout ke time pata lag jaye ki iske
// paise katne hain, aur payout jaate waqt apne aap kat ke jaye, creator ko message ke saath ki kyu kate".
//
// How it works (no wallet):
//  1. A creator cancels (or lets expire) a free-product order AFTER tapping "I got the product" → one PENDING row in
//     creator_payout_deductions for the product's price (the price the brand typed in the brief).
//  2. Admin opens that creator's next payout → the screen shows "₹X will be cut · why", and the amount to send
//     (UPI link, copy, confirm button) is already reduced.
//  3. When the payout is recorded the server cuts it (never more than the payout itself; anything left stays for the
//     next payout), marks the rows APPLIED and tells the creator why in the payout notification.
// The table has RLS on and no policies: only the server (service role) reads or writes it.

type Row = { id: string; amount: number; reason: string; applied_amount?: number; created_at?: string };
export type DeductionPlan = { cut: number; uses: { id: string; use: number; left: number }[]; lines: string[] };

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const money = (v: any) => { const m = String(v ?? "").replace(/,/g, "").match(/\d+(\.\d+)?/); const n = m ? Math.round(Number(m[0])) : 0; return n >= 1 && n <= 50000 ? n : 0; }; // QA 20 Dec: "Rs. 999" = 999, capped

/** Pure: how much of the pending rows comes off a payout of `payable`, oldest first. */
export function planDeductions(rows: Row[], payable: number): DeductionPlan {
  let room = Math.max(0, Math.floor(Number(payable) || 0)); // never more than was actually payable
  const uses: DeductionPlan["uses"] = [];
  const lines: string[] = [];
  const sorted = [...(rows || [])].sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")));
  for (const r of sorted) {
    const owed = Math.max(0, Math.round((Number(r.amount) || 0) - (Number(r.applied_amount) || 0)));
    if (!owed || !room) continue;
    const use = Math.min(owed, room);
    room -= use;
    uses.push({ id: r.id, use, left: owed - use });
    lines.push(`${rupees(use)} — ${r.reason}${owed - use > 0 ? ` (${rupees(owed - use)} more on your next payout)` : ""}`);
  }
  return { cut: uses.reduce((n, u) => n + u.use, 0), uses, lines };
}

/** Pure: the line added to the creator's payout notification. */
export function deductionMessage(plan: DeductionPlan): string {
  if (!plan.cut) return "";
  return `\n${rupees(plan.cut)} was cut from this payout:\n${plan.lines.map((l) => `• ${l}`).join("\n")}`;
}

/** Pure: product price from a brief (UGC v2 spec, either the column or the block in detailed_requirements). */
export function productValueOf(brief: any): { value: number; name: string } {
  let spec: any = brief?.spec && typeof brief.spec === "object" ? brief.spec : null;
  if (!spec) {
    const t = String(brief?.detailed_requirements || "");
    const a = t.indexOf("[[ybex-brief-v2]]"), b = t.indexOf("[[/ybex-brief-v2]]");
    if (a >= 0 && b > a) { try { spec = JSON.parse(t.slice(a + 17, b)); } catch { spec = null; } }
  }
  if (String(spec?.product?.get || "") !== "ship") return { value: 0, name: "" };
  return { value: money(spec?.product?.price), name: String(spec?.product?.name || brief?.title || "the product").slice(0, 80) };
}

export async function pendingDeductions(client: any, creatorId: string, opts: { strict?: boolean } = {}): Promise<Row[]> {
  if (!client || !creatorId) return [];
  try {
    const { data, error } = await client.from("creator_payout_deductions").select("id, amount, reason, applied_amount, created_at")
      .eq("creator_id", String(creatorId)).eq("status", "PENDING").order("created_at", { ascending: true }).limit(50);
    if (error) { if (opts.strict) throw new Error("DEDUCTIONS_UNREADABLE"); return []; }
    return data || [];
  } catch (e) { if (opts.strict) throw e; return []; }
}

/** Pure: does the cut the admin's screen showed still match what the server would cut now? (QA 20 Dec)
 *  expected = what the screen sent; undefined = an old screen that sent nothing (only OK when there is no cut). */
export function cutMismatch(plan: DeductionPlan, expected: any): boolean {
  const want = expected == null || expected === "" ? null : Math.round(Number(expected));
  if (want == null || !Number.isFinite(want)) return plan.cut > 0;
  return want !== plan.cut;
}

export const CUT_CHANGED_MSG = "What this creator owes changed since you opened this payout. Close it, open it again and check the amount before sending.";

/** Claim the rows BEFORE the payout is recorded. A row only changes while it is still PENDING with the same applied
 *  amount we read, so two payouts at once can't both use the same rupees. Returns how much was claimed and an undo
 *  for when the payout itself can't be saved. */
export async function claimDeductions(client: any, plan: DeductionPlan, txId: string, nowIso: string): Promise<{ done: number; undo: () => Promise<void> }> {
  const taken: { id: string; before: number }[] = [];
  const undo = async () => {
    for (const t of taken) {
      try { await client.from("creator_payout_deductions").update({ applied_amount: t.before, status: "PENDING", applied_tx_id: null, applied_at: null }).eq("id", t.id); } catch { /* logged by caller */ }
    }
  };
  if (!client || !plan.cut) return { done: 0, undo };
  let done = 0;
  const { data: cur } = await client.from("creator_payout_deductions").select("id, applied_amount").in("id", plan.uses.map((u) => u.id));
  for (const u of plan.uses) {
    const before = Math.round(Number((cur || []).find((r: any) => r.id === u.id)?.applied_amount) || 0);
    const { data } = await client.from("creator_payout_deductions")
      .update(u.left > 0 ? { applied_amount: before + u.use, applied_tx_id: String(txId) } : { applied_amount: before + u.use, status: "APPLIED", applied_tx_id: String(txId), applied_at: nowIso })
      .eq("id", u.id).eq("status", "PENDING").eq("applied_amount", before).select("id");
    if (data && data.length) { done += u.use; taken.push({ id: u.id, before }); }
  }
  return { done, undo };
}

/** After the payout row is saved: keep a copy of the cut on the transaction for the admin lists and earnings. */
export async function noteCutOnTx(client: any, txId: string, plan: DeductionPlan): Promise<void> {
  if (!client || !plan.cut) return;
  try { await client.from("transactions").update({ payout_deduction_amount: plan.cut, payout_deduction_note: plan.lines.join(" | ").slice(0, 500) }).eq("id", txId); }
  catch { /* the cut is on the deduction rows; this is a copy */ }
}

/** Old name kept for callers that apply after saving (claim + note in one go). */
export async function applyDeductions(client: any, plan: DeductionPlan, txId: string, nowIso: string): Promise<number> {
  const r = await claimDeductions(client, plan, txId, nowIso);
  if (r.done) await noteCutOnTx(client, txId, { ...plan, cut: r.done });
  return r.done;
}

/** A creator cancelled / let expire a free-product order after getting the product → they owe its price. One row
 *  per order (unique index), so a retry never doubles it. Returns the amount recorded (0 when nothing is owed). */
export async function recordProductKept(client: any, order: any, brief: any, how: "cancelled" | "expired"): Promise<number> {
  if (!client || !order?.id || !order?.creator_id) return 0;
  const { value, name } = productValueOf(brief);
  if (!value) return 0;
  try {
    const { data: sh } = await client.from("ugc_shipments").select("delivered_at, issue_at").eq("order_id", order.id).maybeSingle();
    if (!sh?.delivered_at) return 0; // never reached them → nothing owed
    if (sh?.issue_at) return 0; // they reported a problem with the product → Ybex decides, no automatic cut
  } catch { return 0; }
  const brand = String(brief?.brand_name || brief?.company_name || "").slice(0, 80);
  const reason = `${name}${brand ? ` from ${brand}` : ""} — you kept the free product and the order was ${how} without a video`;
  try {
    const { error } = await client.from("creator_payout_deductions").insert({
      creator_id: String(order.creator_id), amount: value, reason: reason.slice(0, 300), kind: "free_product_kept",
      order_id: String(order.id), brief_id: order.brief_id ? String(order.brief_id) : null, brand_name: brand || null,
    });
    if (error && !/duplicate|unique/i.test(String(error.message || ""))) return 0;
    return value;
  } catch { return 0; }
}

/** Ravi, 21 Dec: the admin can waive what a creator owes ("Don't cut this time" on the payout screen) — e.g. the
 *  product problem wasn't the creator's fault. Waived rows never come back. Returns how many were waived. */
export async function waiveDeductions(client: any, creatorId: string, adminId: string, nowIso = new Date().toISOString()): Promise<number> {
  if (!client || !creatorId) return 0;
  const { data, error } = await client.from("creator_payout_deductions")
    .update({ status: "WAIVED", waived_by: String(adminId || "admin"), waived_at: nowIso })
    .eq("creator_id", String(creatorId)).eq("status", "PENDING").select("id");
  if (error) throw error;
  return Array.isArray(data) ? data.length : 0;
}

/** Ravi, 21 Dec: "Creator buys it, brand pays now" — the brand pays the product price per video with the brief;
 *  it reaches the creator in full with their pay (no Ybex fee on it). 0 for other briefs. */
export function productMoneyOf(brief: any): number {
  const stored = Number(brief?.product_money);
  if (Number.isFinite(stored) && stored > 0) return Math.round(stored);
  let spec: any = brief?.spec && typeof brief.spec === "object" ? brief.spec : (brief?.v === 2 ? brief : null);
  if (!spec) {
    const t = String(brief?.detailed_requirements || "");
    const a = t.indexOf("[[ybex-brief-v2]]"), b = t.indexOf("[[/ybex-brief-v2]]");
    if (a >= 0 && b > a) { try { spec = JSON.parse(t.slice(a + 17, b)); } catch { spec = null; } }
  }
  if (String(spec?.product?.get || "") !== "buy" || String(spec?.product?.type || "physical") !== "physical") return 0;
  return money(spec?.product?.price);
}
/** What one slot of a brief is worth to refund: the video price + any product money. */
export function slotMoney(brief: any, fallback = 0): number {
  return (Number(brief?.budget) || Number(fallback) || 0) + productMoneyOf(brief);
}
