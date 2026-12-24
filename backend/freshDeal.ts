// v579 (QA): with two server copies running, each copy kept its own in-memory chat_threads / deals / transactions rows, and the
// campaign handlers read that memory first. The copy that had not seen the last step answered from an old one: "no live link to
// approve" on a deal whose link was in, a second draft accepted, a revision asked on a finished deal. Before any action on a deal
// or its chat, the rows this copy already holds are brought up to date from the database. Rows it does not hold are left alone:
// the handlers read those from the database themselves.
import { logIgnored } from "./logIgnored";

const ID = "([^/?#]+)";
const ACTIONS = [
  new RegExp(`^/(?:campaign|chat/v2)/threads/${ID}/(?!messages|read|mark-read|typing|seen)`),
  new RegExp(`^/(?:deals|collabs|content-submissions)/${ID}(?:/|$)`),
  new RegExp(`^/admin/(?:escrow|deals)/${ID}/`),
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE = /^[A-Za-z0-9_-]{1,90}$/;

/** The deal / thread id an action path is about, or null. Pure. */
export function dealActionId(path: string): string | null {
  for (const re of ACTIONS) {
    const m = re.exec(path || "");
    if (!m) continue;
    let id = "";
    try { id = decodeURIComponent(m[1]); } catch { return null; }
    return SAFE.test(id) ? id : null;
  }
  return null;
}

/** Copies the database rows over the ones in memory. Pure (changes `db` only). */
export function applyFreshRows(db: any, rows: { thread?: any; deal?: any; txs?: any[] }): void {
  const { thread, deal, txs } = rows;
  const lt = thread && (db.chat_threads || []).find((t: any) => t.id === thread.id);
  if (lt) {
    Object.assign(lt, thread);
    if (String(thread.flow_state || "").toUpperCase() !== "NEGOTIATING_COUNTER") lt.counter_amount = null;
    // memory-only flags: the deal row says whether money is held
    if (deal) for (const k of ["payment_funded", "escrow_funded"]) if (lt[k] !== undefined) lt[k] = deal.escrow_hold === true;
  }
  const ld = deal && (db.deals || []).find((d: any) => d.id === deal.id);
  if (ld) {
    Object.assign(ld, deal);
    if (thread?.flow_state) ld.flow_state = thread.flow_state;
  }
  if (txs) {
    const byId = new Map(txs.map((t: any) => [String(t.id), t]));
    for (const l of db.transactions || []) if (byId.has(String(l.id))) Object.assign(l, byId.get(String(l.id)));
    // A payment only this copy remembers (saved under another id, or refunded since) is not proof of money: the database is.
    const id = deal?.id;
    if (id && Array.isArray(db.transactions)) db.transactions = db.transactions.filter((l: any) => !(l.deal_id === id || l.campaign_deal_id === id) || byId.has(String(l.id)));
  }
}

export async function refreshDealCache(client: any, db: any, id: string): Promise<void> {
  const bare = id.replace(/^thread_camp_/, "");
  const mine = (r: any) => [id, bare].includes(String(r?.id)) || [id, bare].includes(String(r?.deal_id));
  const held = (db.chat_threads || []).find(mine);
  const heldDeal = (db.deals || []).find((d: any) => mine(d) || (held?.deal_id && d.id === held.deal_id));
  if (!held && !heldDeal) return;
  const dealId = [heldDeal?.id, held?.deal_id, bare].find((x) => UUID.test(String(x || ""))) || null;
  const [t, d, x] = await Promise.all([
    held ? client.from("chat_threads").select("*").eq("id", held.id).maybeSingle() : { data: null },
    dealId ? client.from("deals").select("*").eq("id", dealId).maybeSingle() : { data: null },
    dealId ? client.from("transactions").select("*").or(`deal_id.eq.${dealId},campaign_deal_id.eq.${dealId}`) : { data: null },
  ]);
  applyFreshRows(db, { thread: t?.data, deal: d?.data, txs: !x?.error && Array.isArray(x?.data) ? x.data : undefined });
}

// The same for UGC: orders and briefs this copy remembers. Lists merge that memory over the database rows, so a finished order could
// still show as "making the video" and a full or closed brief could still sit in the creator's Explore list.
const UGC_ACTION = new RegExp(`^/(?:ugc/orders|ugc/threads|ugc-orders|ugc/briefs)/${ID}(?:/|$)`);
const UGC_LIST = /^\/ugc\/(?:orders|briefs|earnings|dashboard|home|brand|creator)(?:\/|$)/;
const LIVE_BRIEFS_MS = 3_000;
let briefsAt = 0;

function overlay(list: any[], rows: any[]): void {
  const byId = new Map((rows || []).map((r: any) => [String(r.id), r]));
  for (const l of list || []) {
    const r = byId.get(String(l?.id));
    if (!r) continue;
    // memory-only copies of the state (creator_status, brand_status, stage) belong to the old status
    if (r.status !== undefined && String(r.status) !== String(l.status)) for (const k of ["creator_status", "brand_status", "stage", "flow_state"]) delete l[k];
    Object.assign(l, r);
  }
}
async function readRows(client: any, table: string, ids: string[]): Promise<any[]> {
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await client.from(table).select("*").in("id", ids.slice(i, i + 100));
    if (error) return out;
    out.push(...(data || []));
  }
  return out;
}
/** Brings the UGC rows held in memory up to date: one order / brief (`id`), or everything of this person plus the open briefs. */
export async function refreshUgcCache(client: any, db: any, opts: { id?: string; userIds?: string[] }, now = Date.now()): Promise<void> {
  const orders = db.ugc_orders || [], briefs = db.ugc_briefs || [], threads = db.chat_threads || [];
  if (opts.id) {
    const id = opts.id.replace(/^thread_ugc_/, "");
    const th = threads.find((t: any) => [opts.id, id].includes(String(t.id)) || t.deal_id === id || t.ugc_order_id === id);
    const oids = new Set([id, th?.deal_id, th?.ugc_order_id].filter(Boolean).map(String));
    const mine = orders.filter((o: any) => oids.has(String(o.id)) || String(o.brief_id) === id);
    const bids = new Set([id, ...mine.map((o: any) => String(o.brief_id))]);
    const held = briefs.filter((b: any) => bids.has(String(b.id)));
    const [o, b, t] = await Promise.all([
      mine.length ? readRows(client, "ugc_orders", mine.map((x: any) => String(x.id))) : [],
      held.length ? readRows(client, "ugc_briefs", held.map((x: any) => String(x.id))) : [],
      th ? readRows(client, "chat_threads", [String(th.id)]) : [],
    ]);
    overlay(mine, o); overlay(held, b); if (th && t[0]) Object.assign(th, t[0]);
    return;
  }
  const who = new Set((opts.userIds || []).filter(Boolean).map(String));
  const mine = orders.filter((o: any) => who.has(String(o.brand_id)) || who.has(String(o.creator_id)));
  const open = Math.abs(now - briefsAt) > LIVE_BRIEFS_MS ? briefs.filter((b: any) => !["COMPLETED", "CANCELLED", "CLOSED", "EXPIRED"].includes(String(b.status || "").toUpperCase())) : [];
  if (open.length) briefsAt = now;
  const [o, b] = await Promise.all([
    mine.length ? readRows(client, "ugc_orders", mine.map((x: any) => String(x.id))) : [],
    open.length ? readRows(client, "ugc_briefs", open.map((x: any) => String(x.id))) : [],
  ]);
  overlay(mine, o); overlay(open, b);
}

export function freshDealMiddleware(deps: { client: () => any; getDb: () => any; parseAuthUser?: (req: any) => Promise<any> }) {
  return async (req: any, _res: any, next: any) => {
    const path = String(req.path || "");
    const deal = dealActionId(path), list = !deal && UGC_LIST.test(path);
    const client = deal || list ? deps.client() : null;
    if (client) {
      try {
        if (deal) await refreshDealCache(client, deps.getDb(), deal);
        else {
          const m = UGC_ACTION.exec(path), id = m ? decodeURIComponent(m[1]) : "";
          const lists = !m || ["creator", "brand", "available", "mine", "my", "open", "explore"].includes(id);
          if (!lists && SAFE.test(id)) await refreshUgcCache(client, deps.getDb(), { id });
          if (req.method === "GET" && lists) {
            const u = deps.parseAuthUser ? await deps.parseAuthUser(req).catch(() => null) : null;
            await refreshUgcCache(client, deps.getDb(), { userIds: [u?.user_id, u?.parent_brand_id] });
          }
        }
      } catch (e) { logIgnored("freshDeal", e); }
    }
    next();
  };
}
