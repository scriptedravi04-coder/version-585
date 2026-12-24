// v579 (Ravi, 22 Dec: "deal cancel ho jati hai to admin usko wapas revive kar sakta hai, ya completely band karke uska payout
// wahin se dekh sakta hai"). Admin → Cancelled deals: every cancelled deal and every waiting cancel request, with where its money
// stands, and two decisions:
//   Revive — the deal goes back to the step it stopped at (or, for a waiting request, the request is turned down and work goes on).
//   Close  — the deal is closed for good. When the brand's money is still held it has to be split first (manualSettlement.ts).
// Undo (Ravi, 22 Dec: "mujhse galti se cancel ho gayi to main khud wapas on kar sakun, jab tak refund process na hua ho"): the side that
// cancelled takes it back itself for 6 hours, twice per deal at most; a waiting cancel request until Ybex decides on it.
// Campaign / invite deals and UGC orders. No new table or column: the decision is a system message on the chat.
import crypto from "crypto";
import express from "express";
import { emitThreadEvent } from "./socketAccess";
import { isEscrowDepositRow } from "./campaignGuards";
import { hasRefund } from "./refundFlags";
import { isPaidOut } from "./adminMoney";
import { ephemeralDelete } from "./ephemeralStore";
import { logIgnored } from "./logIgnored";

const up = (v: any) => String(v ?? "").trim().toUpperCase();
const num = (v: any) => Number(v) || 0;
const inr = (n: any) => `₹${num(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE = /^[A-Za-z0-9_-]{1,90}$/;
const DEAD = ["CANCELLED", "REFUNDED"];
export const ACT = { cancelled: "deal_cancelled", asked: "cancel_requested", declined: "cancel_request_declined", refunded: "deal_refunded", settled: "deal_settled", closed: "deal_closed_by_ybex", revived: "deal_revived" };

export type DealMoney = {
  paid: number; held: number; brand_refunded: number; refund_pending: number; creator_paid: number; creator_due: number; ybex_kept: number;
  tx_id: string | null; refund_utr: string | null; payout_utr: string | null;
};

/** Where a campaign deal's money is. Pure. */
export function dealMoney(rows: any[]): DealMoney {
  const out: DealMoney = { paid: 0, held: 0, brand_refunded: 0, refund_pending: 0, creator_paid: 0, creator_due: 0, ybex_kept: 0, tx_id: null, refund_utr: null, payout_utr: null };
  for (const t of rows || []) {
    const st = up(t.status);
    if (["FAILED", "INITIATED", "PENDING", "CREATED"].includes(st) || up(t.payout_type) === "REFUND") continue;
    const gross = num(t.brand_paid_amount) || num(t.gross_amount);
    out.paid += gross;
    out.tx_id = out.tx_id || t.id;
    const refunded = hasRefund(t) ? num(t.refund_amount) : 0;
    if (refunded && up(t.refund_status) === "PENDING") out.refund_pending += refunded; else out.brand_refunded += refunded;
    if (refunded && t.refund_reference) out.refund_utr = t.refund_reference;
    if (isPaidOut(t)) { out.creator_paid += num(t.creator_net_amount); out.payout_utr = t.payout_reference || out.payout_utr; out.ybex_kept += Math.max(0, gross - refunded - num(t.creator_net_amount)); }
    else if (up(t.payout_status) === "RELEASED") out.creator_due += num(t.creator_net_amount);
    else if (up(t.payout_status) === "CANCELLED") out.ybex_kept += Math.max(0, gross - refunded);
    else if (isEscrowDepositRow(t)) { out.held += Math.max(0, gross - refunded); out.tx_id = t.id; }
  }
  return out;
}

const WORK_STEP: Record<string, [string, string]> = { // last card in the chat → [chat step, deal status]
  payment_secured: ["ACTIVE", "ACTIVE"], payment_funded: ["ACTIVE", "ACTIVE"],
  content_proof_submitted: ["SUBMITTED", "CONTENT_SUBMITTED"],
  revision_requested: ["CHANGES_REQUESTED", "ACTIVE"], revision_declined: ["REVISION_DECLINED", "CONTENT_SUBMITTED"],
  content_approved: ["CONTENT_APPROVED", "CONTENT_APPROVED"],
  live_links_submitted: ["PROOF_SUBMITTED", "ACTIVE"], live_links_resubmit_request: ["REVISION_REQUESTED_LINKS", "ACTIVE"], live_links_resubmit_declined: ["REVISION_DECLINED_LINKS", "ACTIVE"],
};
export type Step = { flow: string; thread: string; deal: string; label: string };

/** The step a cancelled deal stopped at, read from its signatures, money and chat cards. Pure. */
export function stepBeforeCancel(thread: any, money: DealMoney, msgs: any[]): Step {
  const list = [...(msgs || [])].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  if (money.held > 0) {
    const last = list.filter((m) => WORK_STEP[m.message_type]).pop();
    const [flow, deal] = WORK_STEP[last?.message_type] || WORK_STEP.payment_secured;
    const label = ({ ACTIVE: "Creator makes the video", SUBMITTED: "Brand checks the video", CHANGES_REQUESTED: "Creator makes changes", REVISION_DECLINED: "Brand checks the video", CONTENT_APPROVED: "Creator posts the video", PROOF_SUBMITTED: "Brand checks the live post" } as any)[flow] || "Creator fixes the live post";
    return { flow, thread: "ACTIVE", deal, label };
  }
  if (thread?.agreement_signed_brand && thread?.agreement_signed_creator) return { flow: "ACTIVE", thread: "ACTIVE", deal: "ACTIVE", label: "Brand pays" };
  if (thread?.agreement_signed_brand || thread?.agreement_signed_creator) return { flow: "AGREEMENT_SIGNED", thread: "NEGOTIATING", deal: "NEGOTIATING", label: "Other side signs" };
  const price = list.filter((m) => m.message_type === "negotiation_offer" || ["counter_offer_accepted", "counter_offer_declined", "sponsorship_agreement_prepared"].includes(m.metadata?.action)).pop();
  if (price?.message_type === "negotiation_offer") return { flow: "NEGOTIATING_COUNTER", thread: "NEGOTIATING", deal: "NEGOTIATING", label: "Offer waiting for a reply" };
  if (["counter_offer_accepted", "sponsorship_agreement_prepared"].includes(price?.metadata?.action)) return { flow: "AI_AGREEMENT_READY", thread: "NEGOTIATING", deal: "NEGOTIATING", label: "Both sides sign" };
  return { flow: "NEGOTIATING", thread: "NEGOTIATING", deal: "NEGOTIATING", label: "Price talk" };
}

/** Why a deal can't be revived, or null. Pure. */
export function reviveBlock(x: { state: string; money: DealMoney; otherOpenDeal?: boolean; campaignFull?: boolean; accountGone?: string | null }): string | null {
  if (x.state === "closed") return "This deal was closed for good.";
  if (x.accountGone) return `The ${x.accountGone}'s account is deleted or banned.`;
  if (x.state === "asked") return null;
  if (x.money.creator_paid > 0 || x.money.creator_due > 0) return "The creator was already paid from this deal. Start a new deal instead.";
  if (x.money.refund_pending > 0) return "A refund to the brand is waiting. Finish or remove the refund first.";
  if (x.money.held <= 0 && x.money.ybex_kept > 0) return "This deal's payment was already settled. Start a new deal instead.";
  if (x.otherOpenDeal) return "The same creator already has another open deal on this campaign.";
  if (x.campaignFull) return "All the places in this campaign are taken now.";
  return null;
}

export const UNDO_MS = 6 * 3600_000;
export const UNDO_TIMES = 2;
/** May this side take its own cancel back? `until` = when the chance ends (null: no clock on a waiting request). Pure. */
export function undoState(x: any, role: string | null, now = Date.now()): { can_undo: boolean; until: string | null; reason: string | null; code: string | null } {
  const no = (code: string, reason: string) => ({ can_undo: false, until: null, reason, code });
  if (role !== "brand" && role !== "creator") return no("NOT_A_PARTY", "Only the brand or the creator on this deal can do this.");
  if (!["asked", "cancelled"].includes(x.state)) return no("NOT_CANCELLED", x.state === "closed" ? "Ybex closed this deal for good." : "This deal isn't cancelled.");
  if (x.by !== role) return no("OTHER_SIDE", "Only the side that cancelled can undo it.");
  if (num(x._undone?.[role]) >= UNDO_TIMES) return no("UNDO_LIMIT", "You've already undone a cancel on this deal twice. Please contact Ybex support.");
  if (x.state === "asked") return { can_undo: true, until: null, reason: null, code: null };
  if (num(x.money?.brand_refunded) > 0) return no("REFUNDED", "The refund has already been sent, so this can't be undone. Please contact Ybex support.");
  const at = Date.parse(x._cancelled_at || x.at || "");
  if (!Number.isFinite(at) || now - at > UNDO_MS) return no("TOO_LATE", "A cancel can be undone within 6 hours only. Please contact Ybex support.");
  if (!x.can_revive) return no("CANT_REVIVE", x.revive_blocked);
  return { can_undo: true, until: new Date(at + UNDO_MS).toISOString(), reason: null, code: null };
}

type Deps = {
  supabase: any; privilegedSupabase: any; getDb: () => any; saveDb: (db: any) => void;
  parseAuthUser: (req: any) => Promise<any>;
  sendNotification: (db: any, userId: any, type: any, message: any) => Promise<any>;
  logAdminAction?: (user: any, action: string, targetType: string, targetId: string, detail: any) => Promise<any>;
  insertChatMessageToSupabase: (payload: any) => Promise<any>;
};
const isStaff = (u: any) => u && (u.role === "admin" || u.role === "sub_admin" || u.team_role === "sub_admin");

/** A line from Ybex in the deal's chat (saved, kept in memory, sent live). */
export async function postDealLine(deps: Pick<Deps, "insertChatMessageToSupabase" | "getDb">, io: any, thread: any, text: string, metadata: any) {
  const id = crypto.randomUUID();
  const msg: any = { message_id: id, id, thread_id: thread.id, sender_user_id: thread.brand_id || null, sender_role: "system", text, content: text, message_type: "system", metadata, read: false, created_at: new Date().toISOString() };
  await deps.insertChatMessageToSupabase(msg);
  const db = deps.getDb();
  (db.chat_messages = db.chat_messages || []).push(msg);
  if (io) io.to(thread.id).emit("new_message", msg);
}

async function closeTickets(client: any, db: any, threadId: string, nowIso: string) {
  await client.from("support_tickets").update({ status: "RESOLVED", updated_at: nowIso }).eq("thread_id", threadId).ilike("subject", "Cancel & refund request%");
  for (const t of db.support_tickets || []) if (t.thread_id === threadId && /^Cancel & refund request/i.test(String(t.subject || ""))) t.status = "RESOLVED";
}
/** The old "cancel requested" line stops counting, so either side can ask again later. */
async function retireAsk(client: any, db: any, threadId: string, action: string) {
  const { data } = await client.from("chat_messages").select("message_id, metadata").eq("thread_id", threadId).eq("message_type", "system").limit(500);
  for (const m of data || []) if (m?.metadata?.action === ACT.asked) await client.from("chat_messages").update({ metadata: { ...m.metadata, action } }).eq("message_id", m.message_id);
  for (const m of db.chat_messages || []) if (m.thread_id === threadId && m?.metadata?.action === ACT.asked) m.metadata = { ...m.metadata, action };
}
function mirror(db: any, threadId: string, dealId: string, t: any, d: any) {
  const lt = (db.chat_threads || []).find((x: any) => x.id === threadId); if (lt) Object.assign(lt, t);
  const ld = (db.deals || []).find((x: any) => x.id === dealId); if (ld) Object.assign(ld, d, t.flow_state ? { flow_state: t.flow_state } : {});
}

/** The deal, its chat and its campaign place are closed. Used by "close" and after a manual settlement. A finished deal stays finished. */
export async function closeDealForGood(deps: Pick<Deps, "supabase" | "privilegedSupabase" | "getDb" | "saveDb" | "insertChatMessageToSupabase">, io: any, dealId: string, line: string, action: string, extra: any = {}): Promise<{ thread: any; deal: any } | null> {
  const client = deps.privilegedSupabase || deps.supabase;
  if (!client || !UUID.test(dealId)) return null;
  const db = deps.getDb(), nowIso = new Date().toISOString();
  const { data: deal } = await client.from("deals").select("*").eq("id", dealId).maybeSingle();
  if (!deal) return null;
  const { data: rows } = await client.from("chat_threads").select("*").eq("deal_id", dealId).limit(1);
  const thread = rows?.[0] || null;
  if (up(deal.status) !== "COMPLETED") {
    const { error } = await client.from("deals").update({ status: "CANCELLED", escrow_hold: false, escrow_hold_at: null, updated_at: nowIso }).eq("id", dealId);
    if (error) throw new Error(error.message || "deal not closed");
    if (thread) await client.from("chat_threads").update({ status: "CANCELLED", flow_state: "CANCELLED", updated_at: nowIso }).eq("id", thread.id);
    if (deal.application_id) await client.from("campaign_applications").update({ status: "CANCELLED" }).eq("application_id", deal.application_id);
    mirror(db, thread?.id, dealId, { status: "CANCELLED", flow_state: "CANCELLED", payment_funded: false, updated_at: nowIso }, { status: "CANCELLED", escrow_hold: false, escrow_hold_at: null, updated_at: nowIso });
  }
  if (thread) {
    await closeTickets(client, db, thread.id, nowIso);
    await retireAsk(client, db, thread.id, ACT.closed + "_ask");
    await postDealLine(deps, io, thread, line, { action, status: up(deal.status) === "COMPLETED" ? "COMPLETED" : "CANCELLED", ...extra });
    if (io) emitThreadEvent(io, "thread_updated", { id: thread.id, threadId: thread.id, status: up(deal.status) === "COMPLETED" ? thread.status : "CANCELLED", flow_state: up(deal.status) === "COMPLETED" ? thread.flow_state : "CANCELLED" });
  }
  deps.saveDb(db);
  return { thread, deal };
}

export function setupDealRescueRoutes(router: express.Router, deps: Deps) {
  const client = () => deps.privilegedSupabase || deps.supabase;
  const ioOf = (req: any) => req.app?.get?.("io");
  const byId = (rows: any[], k: string) => new Map<string, any>((rows || []).map((r) => [String(r[k]), r]));
  const chunks = <T,>(a: T[], n = 100) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  async function allIn(table: string, cols: string, key: string, ids: string[], more: (q: any) => any = (q) => q): Promise<any[]> {
    const list = [...new Set(ids.filter(Boolean).map(String))];
    const parts = await Promise.all(chunks(list).map(async (c) => { const { data, error } = await more(client().from(table).select(cols).in(key, c)); if (error) throw new Error(`${table}: ${error.message}`); return data || []; }));
    return parts.flat();
  }

  /** Rows for the page. `only` = one deal id / order id. */
  async function build(only?: string): Promise<any[]> {
    const c = client();
    let deals: any[] = [], orders: any[] = [], tickets: any[] = [];
    if (only) {
      if (UUID.test(only)) deals = (await c.from("deals").select("*").eq("id", only)).data || [];
      if (!deals.length) orders = (await c.from("ugc_orders").select("*").eq("id", only)).data || [];
      const th = deals.length ? (await c.from("chat_threads").select("id").eq("deal_id", only).limit(1)).data?.[0] : null;
      if (th) tickets = (await c.from("support_tickets").select("*").eq("thread_id", th.id).ilike("subject", "Cancel & refund request%")).data || [];
    } else {
      const [d, o, t] = await Promise.all([
        c.from("deals").select("*").in("status", DEAD).order("updated_at", { ascending: false }).limit(300),
        c.from("ugc_orders").select("*").eq("status", "CANCELLED").order("cancelled_at", { ascending: false, nullsFirst: false }).limit(300),
        c.from("support_tickets").select("*").ilike("subject", "Cancel & refund request%").in("status", ["OPEN", "IN PROGRESS", "IN_PROGRESS", "PENDING"]).order("created_at", { ascending: false }).limit(300),
      ]);
      const bad = d.error || o.error || t.error; if (bad) throw new Error(bad.message);
      deals = d.data || []; orders = o.data || []; tickets = t.data || [];
    }
    const askThreads = tickets.length ? await allIn("chat_threads", "*", "id", tickets.map((t) => t.thread_id)) : [];
    const have = new Set(deals.map((d) => d.id));
    const missing = askThreads.map((t) => t.deal_id).filter((x) => UUID.test(String(x || "")) && !have.has(x));
    if (missing.length) deals.push(...await allIn("deals", "*", "id", missing));

    const dealIds = deals.map((d) => d.id), orderIds = orders.map((o) => o.id);
    const [threads, uThreads, txs, camps, briefs, refunds, uTx, keptCuts] = await Promise.all([
      allIn("chat_threads", "*", "deal_id", dealIds), allIn("chat_threads", "id, deal_id, status, flow_state", "deal_id", orderIds),
      allIn("transactions", "*", "deal_id", dealIds),
      allIn("campaigns", "campaign_id, title, max_creators, status", "campaign_id", deals.map((d) => d.campaign_id)),
      allIn("ugc_briefs", "id, title, product_name, budget, max_creators, claimed_count, status, delivery_hours", "id", orders.map((o) => o.brief_id)),
      allIn("ugc_refunds", "*", "id", orderIds.map((x) => `ugcref_ord_${x}`)),
      allIn("transactions", "*", "ugc_order_id", orderIds),
      allIn("creator_payout_deductions", "id, order_id, status", "order_id", orderIds).catch(() => [] as any[]),
    ]);
    const [users, msgs, uMsgs, siblings, accepted] = await Promise.all([
      allIn("users", "user_id, name, is_deleted, banned", "user_id", [...deals, ...orders].flatMap((x) => [x.brand_id, x.creator_id])),
      allIn("chat_messages", "thread_id, message_type, metadata, text, created_at", "thread_id", threads.map((t) => t.id), (q) => q.neq("message_type", "text").order("created_at", { ascending: true }).limit(5000)),
      allIn("chat_messages", "thread_id, message_type, metadata, text, created_at", "thread_id", uThreads.map((t) => t.id), (q) => q.eq("message_type", "system").order("created_at", { ascending: true }).limit(5000)),
      allIn("deals", "id, campaign_id, creator_id, status", "campaign_id", deals.map((d) => d.campaign_id), (q) => q.limit(5000)),
      allIn("campaign_applications", "campaign_id", "campaign_id", deals.map((d) => d.campaign_id), (q) => q.eq("status", "ACCEPTED").limit(5000)),
    ]);
    const U = byId(users, "user_id"), C = byId(camps, "campaign_id"), B = byId(briefs, "id"), R = byId(refunds, "id"), T = byId(threads, "deal_id"), UT = byId(uThreads, "deal_id");
    const ticketOf = new Map<string, any>(tickets.filter((t) => !["RESOLVED", "CLOSED"].includes(up(t.status))).map((t) => [String(t.thread_id), t]));
    const person = (id: string) => ({ id: id || null, name: U.get(String(id))?.name || "" });
    const gone = (x: any) => { for (const [k, w] of [["brand_id", "brand"], ["creator_id", "creator"]]) { const u = U.get(String(x[k])); if (u && (u.is_deleted || u.banned)) return w; } return null; };

    const undoneBy = (list: any[]) => { const n: any = { brand: 0, creator: 0 }; for (const m of list) if (m.metadata?.self && m.metadata.by in n) n[m.metadata.by]++; return n; };
    const out: any[] = [];
    for (const d of deals) {
      const th = T.get(String(d.id)) || null;
      const mine = msgs.filter((m) => m.thread_id === th?.id);
      const money = dealMoney(txs.filter((t) => t.deal_id === d.id));
      const ticket = th ? ticketOf.get(String(th.id)) : null;
      const dead = DEAD.includes(up(d.status)) || up(th?.status) === "CANCELLED";
      const lastAct = [...mine].reverse().find((m) => [ACT.closed, ACT.settled, ACT.revived, ACT.cancelled, ACT.refunded].includes(m.metadata?.action));
      const state = dead ? ([ACT.closed, ACT.settled].includes(lastAct?.metadata?.action) ? "closed" : "cancelled") : ticket && up(d.status) !== "COMPLETED" /* asked, then finished anyway */ ? "asked" : "running";
      const why = [...mine].reverse().find((m) => m.metadata?.reason && [ACT.cancelled, ACT.asked, ACT.closed + "_ask", ACT.settled, ACT.closed].includes(m.metadata?.action));
      const step = stepBeforeCancel(th, money, mine);
      const undone = undoneBy(mine), cut = [...mine].reverse().find((m) => m.metadata?.action === ACT.cancelled);
      const camp = C.get(String(d.campaign_id));
      const otherOpenDeal = siblings.some((s) => s.id !== d.id && s.campaign_id === d.campaign_id && d.campaign_id && s.creator_id === d.creator_id && !["CANCELLED", "REFUNDED", "COMPLETED"].includes(up(s.status)));
      const campaignFull = num(camp?.max_creators) > 0 && accepted.filter((a) => a.campaign_id === d.campaign_id).length >= num(camp?.max_creators);
      const block = state === "running" ? "This deal is running." : !th ? "This deal has no chat, so it can't be revived." : reviveBlock({ state, money, otherOpenDeal, campaignFull, accountGone: gone(d) });
      out.push({
        id: d.id, kind: d.campaign_id ? "campaign" : "invite", thread_id: th?.id || null, state, title: camp?.title || (d.campaign_id ? "Campaign" : "Direct invite"),
        brand: person(d.brand_id), creator: person(d.creator_id), amount: num(d.agreed_amount),
        by: why?.metadata?.by || null, reason: why?.metadata?.reason && why.metadata.reason !== "No reason given" ? why.metadata.reason : "",
        at: ticket?.created_at || why?.created_at || d.updated_at, money,
        can_revive: !block, revive_blocked: block, revive_step: state === "asked" ? null : step.label, needs_payment: state !== "asked" && step.flow === "ACTIVE" && money.held <= 0,
        can_close: state !== "closed" && state !== "running", close_needs_settlement: money.held > 0 && state !== "closed",
        _step: step, _deal: d, _thread: th, _undone: undone, _cancelled_at: cut?.created_at || d.updated_at,
      });
    }
    for (const o of orders) {
      const th = UT.get(String(o.id)) || null, brief = B.get(String(o.brief_id)), r = R.get(`ugcref_ord_${o.id}`), share = uTx.find((t) => t.ugc_order_id === o.id && ["RELEASED", "PAID"].includes(up(t.payout_status)));
      const uMine = uMsgs.filter((m) => m.thread_id === th?.id);
      const byCreator = /^CREATOR_CANCELLED/.test(up(o.expiry_reason)), kept = keptCuts.find((k) => String(k.order_id) === String(o.id));
      const placeFree = up(brief?.status) === "OPEN" && num(brief?.claimed_count) < num(brief?.max_creators);
      const lastAct = uMine.filter((m) => [ACT.closed, ACT.revived].includes(m.metadata?.action)).pop();
      const cancelled = up(o.status) === "CANCELLED";
      const state = !cancelled ? "running" : lastAct?.metadata?.action === ACT.closed ? "closed" : "cancelled";
      const byBrand = /^BRAND_CANCELLED/.test(up(o.expiry_reason));
      const block = !cancelled ? "This order is running." : state === "closed" ? "This order was closed for good."
        : gone(o) ? `The ${gone(o)}'s account is deleted or banned.`
        : share ? "The creator was already paid a part from this order."
        : byCreator ? (!brief ? "The brief no longer exists." : r || !placeFree ? "The video place is already taken or refunded." : kept && up(kept.status) !== "PENDING" ? "The kept product was already cut from the creator's payout." : null)
        : !byBrand ? "The video place went back to the brief, so another creator can take it."
        : !r || up(r.status) !== "PENDING" ? "The brand's refund was already sent."
        : !brief ? "The brief no longer exists." : null;
      const slot = num(o.escrow_amount) || num(brief?.budget);
      out.push({
        id: o.id, kind: "ugc", thread_id: th?.id || null, state, title: brief?.title || brief?.product_name || "UGC order",
        brand: person(o.brand_id), creator: person(o.creator_id), amount: slot, by: byBrand ? "brand" : byCreator ? "creator" : null,
        reason: r?.reason ? String(r.reason).replace(/^[^:]*:\s*/, "") : byBrand ? "" : up(o.expiry_reason) === "NO_DRAFT_BY_DEADLINE" ? "No video by the deadline" : "",
        at: o.cancelled_at || o.updated_at,
        money: { paid: slot, held: byBrand || r ? 0 : slot, brand_refunded: up(r?.status) === "PROCESSED" ? num(r.amount) : 0, refund_pending: ["PENDING", "FAILED"].includes(up(r?.status)) ? num(r.amount) : 0,
          creator_paid: up(share?.payout_status) === "PAID" ? num(share.creator_net_amount) : 0, creator_due: up(share?.payout_status) === "RELEASED" ? num(share.creator_net_amount) : 0, ybex_kept: 0, tx_id: null, refund_utr: r?.utr || null, payout_utr: share?.payout_reference || null },
        can_revive: !block, revive_blocked: block, revive_step: "Creator makes the video", needs_payment: false,
        can_close: state === "cancelled", close_needs_settlement: false, _order: o, _brief: brief, _refund: r, _thread: th, _by_creator: byCreator, _kept: kept || null, _undone: undoneBy(uMine), _cancelled_at: o.cancelled_at,
      });
    }
    return out.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  }
  const clean = (x: any) => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith("_")));
  const guard = async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!isStaff(user)) { res.status(403).json({ error: "Admin only" }); return null; }
    if (!client()) { res.status(503).json({ error: "The database isn't connected." }); return null; }
    return user;
  };
  const one = async (req: any, res: any) => {
    const id = String(req.params.id || "").replace(/^thread_camp_/, "");
    if (!SAFE.test(id)) { res.status(400).json({ error: "Invalid deal id." }); return null; }
    const [x] = await build(id);
    if (!x) { res.status(404).json({ error: "Deal not found. Refresh the list." }); return null; }
    return x;
  };
  const fail = (res: any, tag: string, e: any) => { console.error(`[dealRescue] ${tag}:`, e?.message || e); return res.status(502).json({ error: "Couldn't save this right now. Please refresh and check before trying again." }); };

  router.get("/admin/deals/stopped", async (req, res) => {
    if (!(await guard(req, res))) return;
    try {
      const all = (await build()).filter((x) => x.state !== "running");
      const n = (s: string) => all.filter((x) => x.state === s).length;
      res.set("Cache-Control", "no-store");
      return res.json({ ok: true, counts: { asked: n("asked"), cancelled: n("cancelled"), closed: n("closed") }, items: all.map(clean) });
    } catch (e: any) { console.error("[dealRescue] list:", e?.message || e); return res.status(502).json({ error: "Couldn't load cancelled deals. Please try again." }); }
  });

  router.get("/admin/deals/:id/rescue", async (req, res) => {
    if (!(await guard(req, res))) return;
    try { const x = await one(req, res); if (x) return res.json({ ok: true, item: clean(x) }); } catch (e: any) { return res.status(502).json({ error: "Couldn't load this deal. Please try again." }); }
  });

  /** Puts a stopped deal back (admin revive, or the side that cancelled undoing it: `self`). `x` was just built and checked. */
  async function restart(x: any, o0: { io: any; note: string; self: "brand" | "creator" | null; user: any }): Promise<{ status: number; body: any }> {
      const c = client(), db = deps.getDb(), nowIso = new Date().toISOString();
      const { io, note, self } = o0, tail = note ? ` Note: ${note}` : "";
      const who = self === "brand" ? "The brand" : "The creator";
      let line = "", tell = "";
      if (x.kind === "ugc") {
        const o = x._order, b = x._brief, back1 = x._by_creator === true;
        if (back1) {
          // The place went back to the brief: take it again only while nobody else has.
          let got = false;
          for (let i = 0; i < 6 && !got; i++) {
            const { data: cur } = await c.from("ugc_briefs").select("max_creators, claimed_count, status").eq("id", b.id).maybeSingle();
            const max = num(cur?.max_creators), taken = num(cur?.claimed_count);
            if (up(cur?.status) !== "OPEN" || taken >= max) break;
            let q = c.from("ugc_briefs").update({ claimed_count: taken + 1, ...(taken + 1 >= max ? { status: "CLAIMED", is_priority: false } : {}) }).eq("id", b.id).eq("status", "OPEN");
            q = cur?.claimed_count == null ? q.is("claimed_count", null) : q.eq("claimed_count", cur.claimed_count);
            const { data: ok } = await q.select("*");
            if (ok?.length) { got = true; const lb = (db.ugc_briefs || []).find((z: any) => z.id === b.id); if (lb) Object.assign(lb, ok[0]); }
          }
          if (!got) return { status: 409, body: { error: "Another creator has just taken this video.", code: "CANT_REVIVE" } };
        } else {
          // The refund must still be waiting: whoever removes that row decides (an admin sending it at the same moment wins or loses here).
          const { data: gone, error: gErr } = await c.from("ugc_refunds").delete().eq("id", x._refund.id).eq("status", "PENDING").select("id");
          if (gErr) throw new Error(gErr.message);
          if (!gone?.length) return { status: 409, body: { error: "The brand's refund was just sent, so this order can't be revived.", code: "CANT_REVIVE" } };
        }
        const hours = num(b.delivery_hours) || 48;
        // Ybex restarts with a full clock. An undo only gives back the time that passed while it was cancelled (at least a day left when the brand cancelled).
        const due = Date.parse(o.internal_deadline || ""), offMs = Math.max(0, Date.now() - Date.parse(o.cancelled_at || nowIso));
        const deadline = new Date(!self || !Number.isFinite(due) ? Date.now() + hours * 3600_000 : Math.max(due + offMs, self === "brand" ? Date.now() + 24 * 3600_000 : 0)).toISOString();
        const back = { status: "ACCEPTED", payment_status: "ESCROW_HELD", escrow_hold: true, cancelled_at: null, expired_at: null, expiry_reason: null, brand_cancel_requested_at: null, brand_cancel_reason: null, internal_deadline: deadline, reminders_sent: 0, last_reminder_at: null, updated_at: nowIso };
        const { data: moved, error: oErr } = await c.from("ugc_orders").update(back).eq("id", o.id).eq("status", "CANCELLED").select("id");
        if (oErr || !moved?.length) {
          if (back1) { const { data: cur } = await c.from("ugc_briefs").select("claimed_count").eq("id", b.id).maybeSingle(); await c.from("ugc_briefs").update({ claimed_count: Math.max(0, num(cur?.claimed_count) - 1), status: "OPEN" }).eq("id", b.id); }
          else await c.from("ugc_refunds").insert(x._refund);
          if (oErr) throw new Error(oErr.message);
          return { status: 409, body: { error: "This order changed. Refresh and check.", code: "CHANGED" } };
        }
        if (back1) {
          if (x._kept) await c.from("creator_payout_deductions").delete().eq("id", x._kept.id).eq("status", "PENDING"); // the product is being used after all
          if (up(o.expiry_reason) === "CREATOR_CANCELLED") { // the strike goes too
            const { data: u } = await c.from("users").select("missed_deadlines_count").eq("user_id", o.creator_id).maybeSingle();
            const n = Math.max(0, num(u?.missed_deadlines_count) - 1);
            await c.from("users").update({ missed_deadlines_count: n }).eq("user_id", o.creator_id);
            const lu = (db.users || []).find((z: any) => z.user_id === o.creator_id); if (lu) lu.missed_deadlines_count = n;
          }
        } else for (let i = 0; i < 6; i++) { // the place the cancel removed comes back, taken by this creator
          const { data: cur } = await c.from("ugc_briefs").select("max_creators, claimed_count, status").eq("id", b.id).maybeSingle();
          const max = num(cur?.max_creators) + 1, taken = num(cur?.claimed_count) + 1;
          let q = c.from("ugc_briefs").update({ max_creators: max, claimed_count: taken, status: taken >= max ? "CLAIMED" : up(cur?.status) === "CANCELLED" ? "CLAIMED" : cur?.status }).eq("id", b.id).eq("max_creators", num(cur?.max_creators));
          q = cur?.claimed_count == null ? q.is("claimed_count", null) : q.eq("claimed_count", cur.claimed_count);
          const { data: ok } = await q.select("id");
          if (ok?.length) { const lb = (db.ugc_briefs || []).find((z: any) => z.id === b.id); if (lb) Object.assign(lb, { max_creators: max, claimed_count: taken, status: taken >= max || up(lb.status) === "CANCELLED" ? "CLAIMED" : lb.status }); break; }
        }
        const lo = (db.ugc_orders || []).find((z: any) => z.id === o.id); if (lo) Object.assign(lo, back, { creator_status: back.status, brand_status: back.status });
        if (db.ugc_refunds && x._refund) db.ugc_refunds = db.ugc_refunds.filter((z: any) => z.id !== x._refund.id);
        if (x._thread) { const t = { status: "ACTIVE", flow_state: "ACTIVE", updated_at: nowIso }; await c.from("chat_threads").update(t).eq("id", x._thread.id); const lt = (db.chat_threads || []).find((z: any) => z.id === x._thread.id); if (lt) Object.assign(lt, t); }
        line = self ? `${who} cancelled by mistake and restarted this order.` : `Ybex has restarted this order. The creator has ${hours} hours to send the video.${tail}`;
        tell = self ? `${who} cancelled "${x.title}" by mistake and restarted it. The work continues.` : `Ybex restarted "${x.title}". The creator has ${hours} hours to send the video.${tail}`;
      } else if (x.state === "asked") {
        await closeTickets(c, db, x.thread_id, nowIso);
        await retireAsk(c, db, x.thread_id, ACT.declined);
        line = self ? `${who} took back the cancel request. The deal continues.` : `Ybex checked the cancel request. The deal continues.${tail}`;
        tell = self ? `${who} took back the cancel request for "${x.title}". The deal continues.` : `Ybex checked the cancel request for "${x.title}". The deal continues.${tail}`;
      } else {
        const s = x._step as Step, held = x.money.held > 0;
        const dRow = { status: s.deal, escrow_hold: held, ...(held ? {} : { escrow_hold_at: null }), updated_at: nowIso };
        const { data: moved, error } = await c.from("deals").update(dRow).eq("id", x.id).in("status", DEAD).select("id");
        if (error) throw new Error(error.message);
        if (!moved?.length && DEAD.includes(up(x._deal.status))) return { status: 409, body: { error: "This deal changed. Refresh and check.", code: "CHANGED" } };
        const tRow = { status: s.thread, flow_state: s.flow, updated_at: nowIso };
        const { error: tErr } = await c.from("chat_threads").update(tRow).eq("id", x.thread_id);
        if (tErr) { await c.from("deals").update({ status: x._deal.status, updated_at: nowIso }).eq("id", x.id); throw new Error(tErr.message); }
        if (x._deal.application_id) await c.from("campaign_applications").update({ status: "ACCEPTED" }).eq("application_id", x._deal.application_id);
        const la = (db.campaign_applications || []).find((a: any) => a.application_id === x._deal.application_id); if (la) la.status = "ACCEPTED";
        mirror(db, x.thread_id, x.id, { ...tRow, payment_funded: held, escrow_funded: held }, dRow);
        if (!held) await ephemeralDelete(`rzp_pending_order:${x.id}`).catch(() => {}); // the refunded order must not be read as "already paid" (payment_routes.ts)
        await closeTickets(c, db, x.thread_id, nowIso);
        await retireAsk(c, db, x.thread_id, ACT.declined);
        line = self ? `${who} cancelled by mistake and restarted this deal. Next: ${s.label.toLowerCase()}.` : `Ybex has restarted this deal. Next: ${s.label.toLowerCase()}.${tail}`;
        tell = self ? `${who} cancelled "${x.title}" by mistake and restarted it. Next: ${s.label.toLowerCase()}.` : `Ybex restarted your deal "${x.title}". Next: ${s.label.toLowerCase()}.${tail}`;
      }
      const thread = { id: x.thread_id, brand_id: x.brand.id };
      if (x.thread_id) {
        await postDealLine(deps, io, thread, line, { action: x.state === "asked" ? ACT.declined : ACT.revived, by: self || "admin", ...(self ? { self: true } : {}) });
        const { data: fresh } = await c.from("chat_threads").select("status, flow_state").eq("id", x.thread_id).maybeSingle();
        if (io) emitThreadEvent(io, "thread_updated", { id: x.thread_id, threadId: x.thread_id, ...(fresh || {}) });
      }
      deps.saveDb(db);
      for (const uid of self === "brand" ? [x.creator.id] : self === "creator" ? [x.brand.id] : [x.brand.id, x.creator.id]) if (uid) await deps.sendNotification(null, uid, "deal_revived", tell).catch((e: any) => logIgnored("dealRescue:notify", e));
      if (!self) await deps.logAdminAction?.(o0.user, x.state === "asked" ? "CANCEL_REQUEST_DECLINED" : "DEAL_REVIVED", x.kind === "ugc" ? "UGC_ORDER" : "DEAL", x.id, { note, removed_refund: x._refund || undefined })?.catch?.(() => {});
      const [after] = await build(x.id);
      return { status: 200, body: { ok: true, item: clean(after), message: x.state === "asked" ? "Cancel request turned down. The deal continues." : "Deal restarted. Both sides were told." } };
  }

  router.post("/admin/deals/:id/revive", async (req, res) => {
    const user = await guard(req, res); if (!user) return;
    try {
      const x = await one(req, res); if (!x) return;
      if (!x.can_revive) return res.status(409).json({ error: x.revive_blocked, code: "CANT_REVIVE" });
      const r = await restart(x, { io: ioOf(req), note: String(req.body?.note || "").trim().slice(0, 300), self: null, user });
      return res.status(r.status).json(r.body);
    } catch (e: any) { return fail(res, "revive", e); }
  });

  // The two people on the deal: can I undo my cancel, and do it.
  const mine = async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user) { res.status(401).json({ error: "Please log in again." }); return null; }
    if (!client()) { res.status(503).json({ error: "The database isn't connected." }); return null; }
    const x = await one(req, res); if (!x) return null;
    const me = [user.user_id, user.parent_brand_id].filter(Boolean).map(String);
    const role: "brand" | "creator" | null = me.includes(String(x.brand.id)) ? "brand" : String(user.user_id) === String(x.creator.id) ? "creator" : null;
    if (!role) { res.status(403).json({ error: "Only the brand or the creator on this deal can do this.", code: "NOT_A_PARTY" }); return null; }
    return { user, x, role, u: undoState(x, role) };
  };
  // A brand's "please cancel" on a UGC video that is still being made: nothing has been cancelled yet, so the brand may take it back until Ybex decides.
  const waitingAsk = async (req: any) => {
    const id = String(req.params.id || ""), c = client();
    if (!c || !SAFE.test(id)) return null;
    const user = await deps.parseAuthUser(req);
    if (!user) return null;
    const { data: o } = await c.from("ugc_orders").select("id, brand_id, status, brand_cancel_requested_at").eq("id", id).not("brand_cancel_requested_at", "is", null).maybeSingle();
    if (!o || DEAD.includes(up(o.status)) || ![user.user_id, user.parent_brand_id].filter(Boolean).map(String).includes(String(o.brand_id))) return null;
    return { c, o };
  };
  router.get("/deals/:id/undo-cancel", async (req, res) => {
    try {
      if (await waitingAsk(req)) { res.set("Cache-Control", "no-store"); return res.json({ ok: true, state: "asked", cancelled_by: "brand", can_undo: true, until: null, reason: null, code: null, hours: UNDO_MS / 3600_000 }); }
      const m = await mine(req, res); if (!m) return;
      res.set("Cache-Control", "no-store");
      return res.json({ ok: true, state: m.x.state, cancelled_by: m.x.by, ...m.u, hours: UNDO_MS / 3600_000 });
    } catch (e: any) { console.error("[dealRescue] undo check:", e?.message || e); return res.status(502).json({ error: "Couldn't check this right now." }); }
  });
  router.post("/deals/:id/undo-cancel", async (req, res) => {
    try {
      const w = await waitingAsk(req);
      if (w) {
        const { data: off, error } = await w.c.from("ugc_orders").update({ brand_cancel_requested_at: null, brand_cancel_reason: null }).eq("id", w.o.id).eq("status", w.o.status).not("brand_cancel_requested_at", "is", null).select("id");
        if (error) throw new Error(error.message);
        if (!off?.length) return res.status(409).json({ error: "Ybex has already answered this request. Refresh to see it.", code: "CHANGED" });
        const lo = (deps.getDb?.()?.ugc_orders || []).find((z: any) => z.id === w.o.id); if (lo) { lo.brand_cancel_requested_at = null; lo.brand_cancel_reason = null; }
        return res.json({ ok: true, state: "running", message: "Cancel request taken back. The order continues." });
      }
      const m = await mine(req, res); if (!m) return;
      if (!m.u.can_undo) return res.status(409).json({ error: m.u.reason, code: m.u.code });
      const r = await restart(m.x, { io: ioOf(req), note: "", self: m.role, user: m.user });
      return res.status(r.status).json(r.status === 200 ? { ok: true, state: "running", message: m.x.state === "asked" ? "Cancel request taken back. The deal continues." : "Cancel undone. The deal is on again." } : r.body);
    } catch (e: any) { return fail(res, "undo", e); }
  });

  router.post("/admin/deals/:id/close", async (req, res) => {
    const user = await guard(req, res); if (!user) return;
    try {
      const x = await one(req, res); if (!x) return;
      if (x.state === "closed") return res.status(409).json({ error: "This deal is already closed for good.", code: "ALREADY_CLOSED" });
      if (x.state === "running") return res.status(409).json({ error: "This deal is running. It can be closed here only after someone cancels it or asks to.", code: "RUNNING" });
      if (x.close_needs_settlement) return res.status(409).json({ error: `${inr(x.money.held)} from the brand is still held. Decide who gets it first; the deal closes with that.`, code: "MONEY_HELD", transaction_id: x.money.tx_id, held: x.money.held });
      const reason = String(req.body?.reason || "").trim().slice(0, 300);
      const line = `Ybex has closed this ${x.kind === "ugc" ? "order" : "deal"} for good.${reason ? ` Reason: ${reason}` : ""}`;
      if (x.kind === "ugc") { if (x._thread) await postDealLine(deps, ioOf(req), { id: x.thread_id, brand_id: x.brand.id }, line, { action: ACT.closed, status: "CANCELLED", reason, by: "admin" }); else return res.status(409).json({ error: "This order has no chat to close." }); }
      else await closeDealForGood(deps, ioOf(req), x.id, line, ACT.closed, { reason, by: "admin" });
      for (const uid of [x.brand.id, x.creator.id]) if (uid) await deps.sendNotification(null, uid, "deal_closed", `Ybex closed "${x.title}" for good.${reason ? ` Reason: ${reason}` : ""}`).catch((e: any) => logIgnored("dealRescue:notify", e));
      await deps.logAdminAction?.(user, "DEAL_CLOSED", x.kind === "ugc" ? "UGC_ORDER" : "DEAL", x.id, { reason })?.catch?.(() => {});
      const [after] = await build(x.id);
      return res.json({ ok: true, item: clean(after), message: "Closed for good. Both sides were told." });
    } catch (e: any) { return fail(res, "close", e); }
  });
}
