import crypto from "crypto";
import { isFullAdmin } from "./authSecurity";
import { notifyAdmins } from "./adminAlerts";
import { slotMoney } from "./payoutDeductions";
// 21 Dec QA: ugc_refunds.refund_account_snapshot is NOT NULL — with no saved account the refund still queues, marked "ask the brand"
const NO_ACCOUNT_SNAPSHOT = { method_type: "none", missing: true, note: "No refund account saved — ask the brand for a UPI ID before paying." };
import { toAdminRefundSnapshot } from "./ugcRefundAccounts";
// UGC v2 (Ravi, 18 Dec 2026: "product ki shipping ka step ... ye kro"): free-product shipping for UGC orders.
//
// Flow (one row per order in public.ugc_shipments):
//   1. creator confirms the ship-to address     POST /ugc/orders/:id/shipment/address   (creator of the order)
//   2. brand marks it shipped (courier + AWB,   POST /ugc/orders/:id/shipment/ship      (brand of the order)
//      or hand delivery + packed photo)
//   3. creator taps "I got the product"         POST /ugc/orders/:id/shipment/received  (creator) → the video timer starts now
//      or reports a problem                     POST /ugc/orders/:id/shipment/issue     (creator) → admin alerted, timer paused
//   GET /ugc/orders/:id/shipment — both sides (the brand sees the address only once the creator confirmed it).
// The creator's address is shown to that order's brand only, for shipping.

type Deps = { parseAuthUser: (req: any) => Promise<any>; getClient: () => any; notify?: (userId: string, message: string) => any };

const clean = (v: any, max = 300) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
const PIN = /^[1-9][0-9]{5}$/;
const PHONE = /^[6-9][0-9]{9}$/;

/** The brand's pasted share-tracking link (optional). Only a plain http(s) link is kept — the creator opens it in a new tab. */
export function trackUrlOf(v: any): string | null {
  const t = clean(v, 400);
  if (!t || /\s/.test(t)) return null;
  try { const u = new URL(t); return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") && !u.username && !u.password ? u.toString().slice(0, 400) : null; }
  catch { return null; }
}

export function shipmentProblem(kind: "address" | "ship", b: any): string {
  if (kind === "address") {
    if (clean(b?.name).length < 2) return "Add your name.";
    if (!PHONE.test(clean(b?.phone).replace(/\D/g, "").slice(-10))) return "Add a 10-digit mobile number.";
    if (clean(b?.address, 400).length < 10) return "Add your full address (house, street, area, city).";
    if (!PIN.test(clean(b?.pincode).replace(/\D/g, ""))) return "Add a 6-digit pincode.";
    return "";
  }
  const mode = String(b?.mode || "");
  if (!["courier", "hand", "ybex"].includes(mode)) return "Choose how you're sending it.";
  if (mode === "courier" && (clean(b?.courier).length < 2 || clean(b?.awb).replace(/\s/g, "").length < 6)) return "Add the courier name and a valid tracking number.";
  if (mode === "hand" && !/^(https?:\/\/|\/api\/media|ugc-|product-)/.test(clean(b?.pack_photo_url, 600))) return "Add a photo of the packed product.";
  if (mode === "courier" && clean(b?.track_url, 600) && !trackUrlOf(b?.track_url)) return "That tracking link doesn't look right. It should start with https://";
  return "";
}

/** Public view of a shipment for one side. The address goes to the brand only after the creator confirmed it. */
export function shipmentView(row: any, side: "brand" | "creator" | "admin") {
  if (!row) return { stage: "address", address: null };
  const stage = row.delivered_at ? "received" : row.shipped_at ? "shipped" : row.address_confirmed_at ? "to_ship" : "address";
  const showAddr = side !== "brand" || Boolean(row.address_confirmed_at);
  return {
    stage,
    mode: row.mode || null, courier: row.courier || null, awb: row.awb || null, pack_photo_url: row.pack_photo_url || null,
    shipped_at: row.shipped_at || null, delivered_at: row.delivered_at || null, address_confirmed_at: row.address_confirmed_at || null,
    issue: row.issue || null, issue_at: row.issue_at || null,
    track_url: row.track_url || null, brand_delivered_at: row.brand_delivered_at || null,
    address: showAddr && row.ship_address ? { name: row.ship_name || "", phone: row.ship_phone || "", address: row.ship_address || "", pincode: row.ship_pincode || "" } : null,
  };
}

export function setupUgcShipmentRoutes(router: any, deps: Deps) {
  const load = async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user) { res.status(401).json({ error: "Unauthorized" }); return null; }
    const db = deps.getClient();
    if (!db) { res.status(503).json({ error: "Shipping is not available right now." }); return null; }
    const id = String(req.params.id || "");
    const { data: order } = await db.from("ugc_orders").select("id, brief_id, brand_id, creator_id, status, internal_deadline").eq("id", id).maybeSingle();
    if (!order) { res.status(404).json({ error: "Order not found" }); return null; }
    const me = [String(user.user_id || ""), String(user.parent_brand_id || "")].filter(Boolean);
    const admin = isFullAdmin(user); // QA 20 Dec: a sub-admin without UGC rights must not read a creator's home address
    const side: "brand" | "creator" | "admin" = me.includes(String(order.creator_id)) ? "creator" : me.includes(String(order.brand_id)) ? "brand" : admin ? "admin" : (null as any);
    if (!side) { res.status(403).json({ error: "NOT_YOUR_ORDER" }); return null; }
    const { data: row } = await db.from("ugc_shipments").select("*").eq("order_id", id).maybeSingle();
    return { user, db, order, side, row };
  };
  const save = async (db: any, order: any, patch: any) => {
    const { data, error } = await db.from("ugc_shipments").upsert({ order_id: order.id, brief_id: order.brief_id, ...patch, updated_at: new Date().toISOString() }, { onConflict: "order_id" }).select("*").maybeSingle();
    if (error) throw error;
    return data;
  };
  const closed = (o: any) => /^(CANCELLED|COMPLETED|EXPIRED)$/i.test(String(o?.status || ""));
  // Tell the other side (best effort — a failed notification never blocks the step).
  const tell = (userId: any, msg: string) => { try { if (userId && deps.notify) Promise.resolve(deps.notify(String(userId), msg)).catch(() => {}); } catch { /* best effort */ } };

  // Internal: shipping reminders (same secret as the UGC deadline job).
  router.post("/internal/cron/ugc-shipping", async (req: any, res: any) => {
    const want = String(process.env.CRON_SECRET || "");
    if (!want || String(req.get?.("x-cron-secret") || req.headers?.["x-cron-secret"] || "") !== want) return res.status(403).json({ ok: false });
    try { res.json({ ok: true, sent: await runShipReminders(deps.getClient(), deps.notify as any) }); }
    catch (e: any) { res.status(500).json({ ok: false, error: String(e?.message || e).slice(0, 200) }); }
  });

  router.get("/ugc/orders/:id/shipment", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    const view: any = shipmentView(c.row, c.side);
    // QA M13 / 20 Dec: the address is for shipping only — gone for the brand once the order is closed or 3 days after delivery
    if (c.side === "brand" && (closed(c.order) || (c.row?.delivered_at && Date.now() - Date.parse(c.row.delivered_at) > 3 * 86400e3))) view.address = null;
    res.json({ ok: true, side: c.side, shipment: view });
  });

  router.post("/ugc/orders/:id/shipment/address", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    if (c.side !== "creator") return res.status(403).json({ error: "Only the creator can set the address." });
    if (closed(c.order)) return res.status(409).json({ error: "This order is closed." });
    if (c.row?.shipped_at) return res.status(409).json({ error: "Already shipped — the address can't change now. Chat with the brand." });
    const bad = shipmentProblem("address", req.body); if (bad) return res.status(400).json({ error: bad });
    try {
      const row = await save(c.db, c.order, {
        ship_name: clean(req.body.name, 80), ship_phone: clean(req.body.phone).replace(/\D/g, "").slice(-10),
        ship_address: clean(req.body.address, 400), ship_pincode: clean(req.body.pincode).replace(/\D/g, ""),
        address_confirmed_at: new Date().toISOString(),
      });
      if (!c.row?.address_confirmed_at) tell(c.order.brand_id, "A creator added their address — ship the free product now (within 3 days).");
      else tell(c.order.brand_id, "A creator changed their shipping address. Check it before you ship."); // QA M13
      res.json({ ok: true, shipment: shipmentView(row, "creator") });
    } catch (e: any) { res.status(500).json({ error: "Couldn't save the address. Try again." }); }
  });

  router.post("/ugc/orders/:id/shipment/ship", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    if (c.side !== "brand") return res.status(403).json({ error: "Only the brand can mark it shipped." });
    if (closed(c.order)) return res.status(409).json({ error: "This order is closed." });
    if (!c.row?.address_confirmed_at) return res.status(409).json({ error: "The creator hasn't confirmed the address yet." });
    if (c.row?.delivered_at) return res.status(409).json({ error: "The creator already got the product." });
    const bad = shipmentProblem("ship", req.body); if (bad) return res.status(400).json({ error: bad });
    try {
      const mode = String(req.body.mode);
      const row = await save(c.db, c.order, {
        mode, courier: mode === "courier" ? clean(req.body.courier, 60) : mode === "hand" ? "Hand delivery" : "Ybex pickup",
        awb: mode === "courier" ? clean(req.body.awb, 40).replace(/\s/g, "") : null,
        pack_photo_url: clean(req.body.pack_photo_url, 600) || null, shipped_at: c.row?.shipped_at || new Date().toISOString(),
        track_url: mode === "courier" ? trackUrlOf(req.body.track_url) : null,
      });
      if (!c.row?.shipped_at) tell(c.order.creator_id, mode === "courier" ? `Your product is shipped (${row?.courier || "courier"}${row?.awb ? " · " + row.awb : ""}). Tap “I got the product” when it arrives.` : "Your product is on its way. Tap “I got the product” when it arrives.");
      res.json({ ok: true, shipment: shipmentView(row, "brand") });
    } catch (e: any) { res.status(500).json({ error: "Couldn't save. Try again." }); }
  });

  // Ravi, 19 Dec: "notify delivered" — the brand's courier shows Delivered, so the brand tells the creator. This only
  // notifies; the video timer still starts when the creator taps "I got the product" (a wrong tap can't eat their time).
  router.post("/ugc/orders/:id/shipment/delivered", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    if (c.side !== "brand") return res.status(403).json({ error: "Only the brand can do this." });
    if (closed(c.order)) return res.status(409).json({ error: "This order is closed." });
    if (!c.row?.shipped_at) return res.status(409).json({ error: "Mark it shipped first." });
    if (c.row?.delivered_at || c.row?.brand_delivered_at) return res.json({ ok: true, shipment: shipmentView(c.row, "brand") }); // one notification only
    try {
      const row = await save(c.db, c.order, { brand_delivered_at: new Date().toISOString() });
      tell(c.order.creator_id, "The brand says your product is delivered. Got it? Tap “I got the product” to start your video timer. Not with you? Report a problem.");
      res.json({ ok: true, shipment: shipmentView(row, "brand") });
    } catch (e: any) { res.status(500).json({ error: "Couldn't send. Try again." }); }
  });

  router.post("/ugc/orders/:id/shipment/received", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    if (c.side !== "creator") return res.status(403).json({ error: "Only the creator can confirm this." });
    if (closed(c.order)) return res.status(409).json({ error: "This order is closed." });
    if (!c.row?.shipped_at) return res.status(409).json({ error: "The brand hasn't shipped it yet." });
    if (c.row?.delivered_at) return res.json({ ok: true, shipment: shipmentView(c.row, "creator"), deadline: c.order.internal_deadline });
    try {
      const now = new Date();
      const row = await save(c.db, c.order, { delivered_at: now.toISOString(), issue: null, issue_at: null });
      // The video timer starts now: delivery hours from the brief (24 h default).
      const { data: brief } = await c.db.from("ugc_briefs").select("delivery_hours").eq("id", c.order.brief_id).maybeSingle();
      const hours = [24, 48, 72].includes(Number(brief?.delivery_hours)) ? Number(brief.delivery_hours) : 24;
      const deadline = new Date(now.getTime() + hours * 3600 * 1000).toISOString();
      await c.db.from("ugc_orders").update({ internal_deadline: deadline, sla_deadline: deadline, updated_at: now.toISOString() }).eq("id", c.order.id);
      tell(c.order.brand_id, `The creator got the product. Their ${hours}-hour video timer has started.`);
      res.json({ ok: true, shipment: shipmentView(row, "creator"), deadline });
    } catch (e: any) { res.status(500).json({ error: "Couldn't save. Try again." }); }
  });

  router.post("/ugc/orders/:id/shipment/issue", async (req: any, res: any) => {
    const c = await load(req, res); if (!c) return;
    if (c.side !== "creator") return res.status(403).json({ error: "Only the creator can report this." });
    const issue = clean(req.body?.issue, 60);
    if (!["Not received yet", "Box was empty", "Damaged product", "Wrong product"].includes(issue)) return res.status(400).json({ error: "Pick what went wrong." });
    if (c.row?.issue_at) return res.status(409).json({ error: "You already reported a problem. Ybex is checking — we'll call you." }); // one report pauses the timer once
    // QA 20 Dec: a damaged / wrong / empty box is only found after opening it — allowed for 24 h after receiving
    // ("Not received yet" only when Ybex marked it received on its own, not when the creator tapped it).
    if (c.row?.delivered_at) {
      const since = Date.now() - (Date.parse(c.row.delivered_at) || 0);
      const okLate = since >= 0 && since < 24 * 3600e3 && (issue !== "Not received yet" || !!c.row.auto_received_at);
      if (!okLate) return res.status(409).json({ error: "It's been more than a day since you got the product. Chat with the brand instead." });
    }
    if (closed(c.order)) return res.status(409).json({ error: "This order is closed." });
    if (!c.row?.shipped_at && issue !== "Not received yet") return res.status(409).json({ error: "The brand hasn't shipped it yet." });
    const photos = Array.isArray(req.body?.photos) ? req.body.photos.map((p: any) => clean(p, 600)).filter(Boolean).slice(0, 4) : [];
    try {
      const row = await save(c.db, c.order, { issue, issue_photos: photos, issue_at: new Date().toISOString() });
      // Pause: push the deadline 3 days so the cron can't expire the order while Ybex checks.
      const later = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
      await c.db.from("ugc_orders").update({ internal_deadline: later, sla_deadline: later }).eq("id", c.order.id);
      // QA 20 Dec: Ybex really hears about it now (both sides are told "Ybex will call you"); admin_alerted_at is left
      // alone because it means "deadline alert sent" and setting it blocked that alert.
      tell("admin", `Shipping problem on UGC order ${c.order.id}: "${issue}". Creator and brand were told Ybex will call them.`);
      tell(c.order.brand_id, `The creator reported a problem with the product: ${issue}. Ybex will call you.`);
      // Ravi 21 Dec: also an email to admin, and it shows in Admin → Shipping problems
      notifyAdmins({ client: c.db, io: req.app?.get?.("io"), type: "UGC_SHIP_ISSUE", email: true,
        title: `UGC shipping problem: ${issue}`,
        message: `A creator reported "${issue}" on UGC order ${c.order.id}. The order's timer is paused for 3 days. Please call both sides and resolve it in Admin → Shipping problems.`,
        link: "/admin?tab=orders&view=ship-issues",
        facts: [["Order", String(c.order.id)], ["Problem", issue], ["Courier", [c.row?.courier, c.row?.awb].filter(Boolean).join(" · ") || "—"], ["Photos", String(photos.length)]] }).catch(() => {});
      res.json({ ok: true, shipment: shipmentView(row, "creator") });
    } catch (e: any) { res.status(500).json({ error: "Couldn't send. Try again." }); }
  });

  /* ---- Admin: shipping problems (Ravi 21 Dec) ---- */
  const adminOnly = async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user || !isFullAdmin(user)) { res.status(403).json({ error: "Admins only." }); return null; }
    const db = deps.getClient();
    if (!db) { res.status(503).json({ error: "Not available right now." }); return null; }
    return { user, db };
  };
  router.get("/admin/ugc/ship-issues", async (req: any, res: any) => {
    const a = await adminOnly(req, res); if (!a) return;
    const open = String(req.query?.status || "open") !== "solved";
    let q = a.db.from("ugc_shipments").select("*").not("issue_at", "is", null).order("issue_at", { ascending: false }).limit(200);
    q = open ? q.is("issue_resolved_at", null) : q.not("issue_resolved_at", "is", null);
    const { data: rows, error } = await q;
    if (error) return res.status(500).json({ error: "Couldn't load." });
    const ids = (rows || []).map((r: any) => r.order_id);
    const { data: orders } = ids.length ? await a.db.from("ugc_orders").select("id, brief_id, brand_id, creator_id, status, brand_cancel_requested_at").in("id", ids) : { data: [] };
    const om = new Map((orders || []).map((o: any) => [o.id, o]));
    const people = Array.from(new Set((orders || []).flatMap((o: any) => [o.brand_id, o.creator_id]).filter(Boolean)));
    const { data: users } = people.length ? await a.db.from("users").select("user_id, name, phone").in("user_id", people) : { data: [] };
    const um = new Map((users || []).map((u: any) => [u.user_id, u]));
    const bids = Array.from(new Set((orders || []).map((o: any) => o.brief_id).filter(Boolean)));
    const { data: briefs } = bids.length ? await a.db.from("ugc_briefs").select("id, title, product_name").in("id", bids) : { data: [] };
    const bm = new Map((briefs || []).map((b: any) => [b.id, b]));
    res.set("Cache-Control", "no-store");
    res.json({ ok: true, items: (rows || []).map((r: any) => {
      const o: any = om.get(r.order_id) || {}; const b: any = bm.get(o.brief_id) || {};
      const br: any = um.get(o.brand_id) || {}, cr: any = um.get(o.creator_id) || {};
      return { order_id: r.order_id, issue: r.issue, photos: r.issue_photos || [], issue_at: r.issue_at, courier: r.courier, awb: r.awb, track_url: r.track_url,
        resolved_at: r.issue_resolved_at || null, resolution: r.issue_resolution || null, order_status: o.status || null,
        product: b.product_name || b.title || "", brand: br.name || "Brand", brand_phone: br.phone || "", creator: cr.name || "Creator", creator_phone: cr.phone || "" };
    }) });
  });
  router.get("/admin/ugc/cancel-asks", async (req: any, res: any) => {
    const a = await adminOnly(req, res); if (!a) return;
    const { data: rows } = await a.db.from("ugc_orders").select("id, brief_id, brand_id, creator_id, status, created_at, brand_cancel_requested_at, brand_cancel_reason")
      .not("brand_cancel_requested_at", "is", null).in("status", ["ACCEPTED", "CLAIMED", "IN_PROGRESS", "PENDING", "ACTIVE", "SIGNED"]).order("brand_cancel_requested_at", { ascending: false }).limit(100);
    const people = Array.from(new Set((rows || []).flatMap((o: any) => [o.brand_id, o.creator_id]).filter(Boolean)));
    const { data: users } = people.length ? await a.db.from("users").select("user_id, name, phone").in("user_id", people) : { data: [] };
    const um = new Map((users || []).map((u: any) => [u.user_id, u]));
    const bids = Array.from(new Set((rows || []).map((o: any) => o.brief_id).filter(Boolean)));
    const { data: briefs } = bids.length ? await a.db.from("ugc_briefs").select("id, title, product_name, budget, product_money").in("id", bids) : { data: [] };
    const bm = new Map((briefs || []).map((b: any) => [b.id, b]));
    res.set("Cache-Control", "no-store");
    res.json({ ok: true, items: (rows || []).map((o: any) => { const b: any = bm.get(o.brief_id) || {}; const br: any = um.get(o.brand_id) || {}, cr: any = um.get(o.creator_id) || {};
      return { order_id: o.id, asked_at: o.brand_cancel_requested_at, reason: o.brand_cancel_reason || "", claimed_at: o.created_at, product: b.product_name || b.title || "", amount: slotMoney(b),
        brand: br.name || "Brand", brand_phone: br.phone || "", creator: cr.name || "Creator", creator_phone: cr.phone || "" }; }) });
  });
  router.post("/admin/ugc/cancel-asks/:id/resolve", async (req: any, res: any) => {
    const a = await adminOnly(req, res); if (!a) return;
    const id = String(req.params.id || ""), action = String(req.body?.action || "");
    const { data: order } = await a.db.from("ugc_orders").select("*").eq("id", id).maybeSingle();
    if (!order?.brand_cancel_requested_at) return res.status(404).json({ error: "Not found." });
    if (action === "no") {
      await a.db.from("ugc_orders").update({ brand_cancel_requested_at: null, brand_cancel_reason: null }).eq("id", id);
      tell(order.brand_id, "Ybex checked your cancel request. The creator is already working on it, so the order continues.");
      return res.json({ ok: true });
    }
    if (action !== "refund") return res.status(400).json({ error: "Pick an action." });
    if (!/^(ACCEPTED|CLAIMED|IN_PROGRESS|PENDING|ACTIVE|SIGNED)$/i.test(String(order.status || "")) || order.video_url || order.video_draft_url) return res.status(409).json({ error: "This order has moved on — check it in UGC orders." });
    const { data: brief } = await a.db.from("ugc_briefs").select("id, budget, product_money, spec, detailed_requirements").eq("id", order.brief_id).maybeSingle();
    const { data: acc } = await a.db.from("brand_refund_accounts").select("*").eq("brand_id", order.brand_id).maybeSingle();
    const full = slotMoney(brief, order.escrow_amount); // 21 Dec: + product money
    const amount = Math.max(0, Math.min(full, Math.round(Number(req.body?.amount ?? full))));
    const nowIso = new Date().toISOString();
    const { error: rErr } = amount <= 0 ? { error: null } : await a.db.from("ugc_refunds").upsert({ id: `ugcref_ord_${order.id}`, brief_id: order.brief_id, brand_id: order.brand_id, amount, slots: 1,
      reason: `Brand asked Ybex to cancel: ${order.brand_cancel_reason || ""}`.slice(0, 200) + (amount < full ? ` (₹${full - amount} kept for the creator's work)` : "") + (acc ? "" : " · no refund account saved, ask the brand for UPI"), status: "PENDING",
      refund_account_snapshot: acc ? toAdminRefundSnapshot(acc) : NO_ACCOUNT_SNAPSHOT, utr: null, failure_reason: null, requested_at: nowIso, processed_at: null, processed_by: null }, { onConflict: "id", ignoreDuplicates: true });
    if (rErr) return res.status(502).json({ error: "Couldn't create the refund. Try again." });
    await a.db.from("ugc_orders").update({ status: "CANCELLED", payment_status: "REFUNDED", cancelled_at: nowIso, expired_at: nowIso, expiry_reason: "BRAND_CANCELLED_BY_YBEX", updated_at: nowIso }).eq("id", id);
    // Ravi 21 Dec: the part kept for the creator goes straight into the admin payout queue (no manual entry, no fee on it)
    const share = full - amount;
    let shareQueued = false;
    if (share > 0 && order.creator_id) {
      const { error: pErr } = await a.db.from("transactions").insert({
        id: crypto.randomUUID(), ugc_order_id: order.id, creator_id: order.creator_id, gst_amount: 0, created_at: nowIso, refund_amount: null, // empty = the database allows only one such row per order
        status: "SUCCESS", payout_status: "RELEASED", payout_type: "full", gross_amount: share, platform_fee_amount: 0,
        creator_net_amount: share, payout_completed_at: nowIso, notes: "Part pay after the brand cancelled (decided by Ybex)",
      });
      if (pErr) console.error("[cancel-asks] creator share not queued:", pErr.message); else shareQueued = true;
    }
    tell(order.brand_id, `Ybex cancelled the order. ₹${amount} refund is on its way (1–2 working days).`);
    tell(order.creator_id, share > 0 ? `The brand cancelled this order. Ybex is paying you ₹${share} for the work you did — it reaches your bank with the next payouts.` : "The brand cancelled this order. Nothing is cut from your pay.");
    res.json({ ok: true, amount, creator_share: share, share_queued: shareQueued });
  });
  router.post("/admin/ugc/ship-issues/:id/resolve", async (req: any, res: any) => {
    const a = await adminOnly(req, res); if (!a) return;
    const id = String(req.params.id || ""), action = String(req.body?.action || "");
    if (!["reship", "refund", "close"].includes(action)) return res.status(400).json({ error: "Pick an action." });
    const { data: row } = await a.db.from("ugc_shipments").select("*").eq("order_id", id).maybeSingle();
    const { data: order } = await a.db.from("ugc_orders").select("*").eq("id", id).maybeSingle();
    if (!row?.issue_at || !order) return res.status(404).json({ error: "Not found." });
    if (row.issue_resolved_at) return res.status(409).json({ error: "Already solved." });
    const nowIso = new Date().toISOString();
    const note = { reship: "Brand ships a new one", refund: "Cancelled & refunded the brand", close: "Closed — not a real problem" }[action] as string;
    if (action === "refund") {
      if (/^(CANCELLED|COMPLETED|EXPIRED|REFUNDED)$/i.test(String(order.status || ""))) return res.status(409).json({ error: "This order is already closed." });
      if (order.video_url || order.video_draft_url) return res.status(409).json({ error: "The creator already sent a video. Use the UGC refunds tools instead." });
      const { data: brief } = await a.db.from("ugc_briefs").select("id, budget, product_money, spec, detailed_requirements").eq("id", order.brief_id).maybeSingle();
      const { data: acc } = await a.db.from("brand_refund_accounts").select("*").eq("brand_id", order.brand_id).maybeSingle();
      const amount = slotMoney(brief, order.escrow_amount); // 21 Dec: + product money
      const refundRow = { id: `ugcref_ord_${order.id}`, brief_id: order.brief_id, brand_id: order.brand_id, amount, slots: 1,
        reason: `Shipping problem (${row.issue}) — cancelled by Ybex${acc ? "" : " · no refund account saved, ask the brand for UPI"}`, status: "PENDING", refund_account_snapshot: acc ? toAdminRefundSnapshot(acc) : NO_ACCOUNT_SNAPSHOT,
        utr: null, failure_reason: null, requested_at: nowIso, processed_at: null, processed_by: null };
      const { error: rErr } = await a.db.from("ugc_refunds").upsert(refundRow, { onConflict: "id", ignoreDuplicates: true });
      if (rErr) return res.status(502).json({ error: "Couldn't create the refund. Try again." });
      // No product cut for the creator: not their fault.
      await a.db.from("ugc_orders").update({ status: "CANCELLED", payment_status: "REFUNDED", cancelled_at: nowIso, expired_at: nowIso, expiry_reason: "ADMIN_SHIP_PROBLEM", updated_at: nowIso }).eq("id", id);
      tell(order.brand_id, `Ybex cancelled the order after the shipping problem. ₹${amount} refund is on its way (1–2 working days).`);
      tell(order.creator_id, "Ybex cancelled this order after the shipping problem. Nothing is cut from your pay.");
    } else if (action === "reship") {
      await a.db.from("ugc_shipments").update({ shipped_at: null, delivered_at: null, brand_delivered_at: null, auto_received_at: null, recv_reminder_at: null, courier: null, awb: null, track_url: null, updated_at: nowIso }).eq("order_id", id);
      const later = new Date(Date.now() + 10 * 86400e3).toISOString();
      await a.db.from("ugc_orders").update({ internal_deadline: later, sla_deadline: later }).eq("id", id);
      tell(order.brand_id, "Please send the creator a new product and add the new tracking in Orders.");
      tell(order.creator_id, "The brand will send you a new product. Your timer starts again when it reaches you.");
    } else {
      const { data: brief } = await a.db.from("ugc_briefs").select("delivery_hours").eq("id", order.brief_id).maybeSingle();
      const hrs = [24, 48, 72].includes(Number(brief?.delivery_hours)) ? Number(brief?.delivery_hours) : 48;
      const due = new Date(Date.now() + hrs * 3600e3).toISOString();
      if (row.delivered_at) await a.db.from("ugc_orders").update({ internal_deadline: due, sla_deadline: due }).eq("id", id);
      tell(order.creator_id, row.delivered_at ? `Ybex checked the product problem. Please go ahead — you have ${hrs} hours from now.` : "Ybex checked the product problem. We'll update you when it reaches you.");
      tell(order.brand_id, "Ybex checked the product problem and closed it. The creator is going ahead.");
    }
    await a.db.from("ugc_shipments").update({ issue_resolved_at: nowIso, issue_resolution: note, updated_at: nowIso }).eq("order_id", id);
    res.json({ ok: true, resolution: note });
  });
}

/* ---------------- UGC plan prices (Admin → Fees → UGC fees) ----------------
   Ravi, 18 Dec: "plan price badalne ki screen — fees wale section mein hi".
   The real (MRP) rate is shown struck through, the offer price is what the brand pays per video. */
export const UGC_PLAN_DEFAULTS = [
  { plan: "basic", mrp: 2399, offer_price: 999, usage_rights_days: 15 },
  { plan: "pro", mrp: 5000, offer_price: 2799, usage_rights_days: 45 },
  { plan: "premium", mrp: 10000, offer_price: 5499, usage_rights_days: 180 },
];
export const UGC_PLAN_MIN_OFFER = 999; // same as the server's UGC minimum per creator

export function planPricesProblem(rows: any): string {
  if (!Array.isArray(rows) || rows.length !== 3) return "Send all 3 plans.";
  for (const r of rows) {
    const name = String(r?.plan || "");
    if (!["basic", "pro", "premium"].includes(name)) return "Unknown plan.";
    const mrp = Number(r?.mrp), offer = Number(r?.offer_price);
    const label = name[0].toUpperCase() + name.slice(1);
    if (!Number.isFinite(offer) || offer < UGC_PLAN_MIN_OFFER || offer > 200000) return `${label}: offer price must be ₹${UGC_PLAN_MIN_OFFER.toLocaleString("en-IN")} or more.`;
    if (!Number.isFinite(mrp) || mrp < offer || mrp > 500000) return `${label}: real rate can't be lower than the offer price.`;
  }
  for (const r of rows) {
    if (r?.usage_rights_days === undefined || r?.usage_rights_days === null || r?.usage_rights_days === "") continue;
    const d = Number(r.usage_rights_days);
    const label = String(r.plan)[0].toUpperCase() + String(r.plan).slice(1);
    if (!Number.isFinite(d) || d < 1 || d > 365) return `${label}: usage rights must be 1–365 days.`;
  }
  const by = Object.fromEntries(rows.map((r: any) => [r.plan, Number(r.offer_price)]));
  if (!(by.basic <= by.pro && by.pro <= by.premium)) return "Keep Basic ≤ Pro ≤ Premium.";
  return "";
}

export async function readPlanPrices(db: any) {
  try {
    let { data, error } = await db.from("ugc_plan_prices").select("plan, mrp, offer_price, usage_rights_days, updated_at, prev_offer_price, prev_changed_at");
    if (error) ({ data, error } = await db.from("ugc_plan_prices").select("plan, mrp, offer_price, usage_rights_days, updated_at")); // before the 20 Dec column
    if (error || !Array.isArray(data) || !data.length) return UGC_PLAN_DEFAULTS;
    return UGC_PLAN_DEFAULTS.map((d) => {
      const r = data.find((x: any) => x.plan === d.plan);
      return r ? { plan: d.plan, mrp: Number(r.mrp), offer_price: Number(r.offer_price), usage_rights_days: Number(r.usage_rights_days) > 0 ? Number(r.usage_rights_days) : d.usage_rights_days, updated_at: r.updated_at, prev_offer_price: Number(r.prev_offer_price) || null, prev_changed_at: r.prev_changed_at || null } : d;
    });
  } catch { return UGC_PLAN_DEFAULTS; }
}

export function setupUgcPlanPriceRoutes(router: any, deps: Deps) {
  router.get("/ugc/plan-prices", async (_req: any, res: any) => {
    res.set("Cache-Control", "no-store"); // 20 Dec (QA): a cached old price made brands pay a price the server then refused
    res.json({ ok: true, plans: (await readPlanPrices(deps.getClient())).map(({ prev_offer_price, prev_changed_at, ...p }: any) => p) });
  });
  router.put("/admin/ugc/plan-prices", async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user || (user.role !== "admin" && user.role !== "sub_admin" && user.team_role !== "sub_admin")) return res.status(403).json({ error: "Unauthorized. Admin access required." });
    const rows = req.body?.plans;
    const bad = planPricesProblem(rows); if (bad) return res.status(400).json({ error: bad });
    const db = deps.getClient();
    if (!db) return res.status(503).json({ error: "Database not available." });
    const now = new Date().toISOString();
    // 20 Dec (QA): remember the price a brand may already have paid, so a brief paid at the old price can still post
    const before = await readPlanPrices(db);
    const prevOf = (plan: string, offer: number) => { const b: any = before.find((x: any) => x.plan === plan); return b && Number(b.offer_price) !== offer ? { prev_offer_price: Number(b.offer_price), prev_changed_at: now } : {}; };
    const { error } = await db.from("ugc_plan_prices").upsert(rows.map((r: any) => ({ ...prevOf(r.plan, Math.round(Number(r.offer_price))), plan: r.plan, mrp: Math.round(Number(r.mrp)), offer_price: Math.round(Number(r.offer_price)), ...(Number(r.usage_rights_days) > 0 ? { usage_rights_days: Math.min(365, Math.round(Number(r.usage_rights_days))) } : {}), updated_by: String(user.user_id || ""), updated_at: now })), { onConflict: "plan" });
    if (error) return res.status(500).json({ error: "Couldn't save the prices. Try again." });
    res.json({ ok: true, plans: await readPlanPrices(db) });
  });
}

/* ---------------- shipping reminders (Ravi, 19 Dec: "har thodi der mein reminder jaana chahiye") ----------------
   • Brand, after the creator added the address and nothing is shipped yet: every 4 hours (day time only,
     9 AM–9 PM India), with the message getting firmer after 2 and 3 days.
   • Creator, free-product order with no address yet: every 6 hours, day time only, at most 6 times.
   Runs from the 15-minute UGC job and the scheduler wake-up; the last-sent time on the row keeps it from repeating. */
export const SHIP_REMIND_EVERY_MS = 4 * 3600e3;
export const ADDR_REMIND_EVERY_MS = 6 * 3600e3;
export function indiaDaytime(nowMs: number) {
  const h = new Date(nowMs + 5.5 * 3600e3).getUTCHours();
  return h >= 9 && h < 21;
}
export function shipReminderText(hoursWaiting: number) {
  if (hoursWaiting >= 72) return "Free product still not shipped — it's past 3 days. The creator can now cancel for free and the slot opens for others. Ship it today.";
  if (hoursWaiting >= 48) return "Reminder: ship the free product today — 1 day left before the creator can cancel.";
  return "Reminder: your creator is waiting for the free product. Ship it and add the tracking number.";
}
const isShipBrief = (b: any) => {
  let sp: any = b?.spec && typeof b.spec === "object" ? b.spec : null;
  if (!sp) { const t = String(b?.detailed_requirements || ""); const a = t.indexOf("[[ybex-brief-v2]]"), z = t.indexOf("[[/ybex-brief-v2]]"); if (a >= 0 && z > a) { try { sp = JSON.parse(t.slice(a + 17, z)); } catch { sp = null; } } }
  return String(sp?.product?.get || "") === "ship";
};

export async function runShipReminders(db: any, notify: (userId: string, msg: string) => any, nowMs = Date.now()) {
  const out = { brand: 0, creator: 0 };
  if (!db || !notify || !indiaDaytime(nowMs)) return out;
  const iso = (ms: number) => new Date(ms).toISOString();
  const active = (o: any) => !/^(CANCELLED|COMPLETED|EXPIRED)$/i.test(String(o?.status || ""));
  // 1) brand: address in, not shipped
  const { data: rows } = await db.from("ugc_shipments").select("*").is("shipped_at", null).not("address_confirmed_at", "is", null).limit(200);
  for (const r of rows || []) {
    if (r.last_ship_reminder_at && nowMs - Date.parse(r.last_ship_reminder_at) < SHIP_REMIND_EVERY_MS) continue;
    const { data: o } = await db.from("ugc_orders").select("id, brand_id, status").eq("id", r.order_id).maybeSingle();
    if (!o || !active(o)) continue;
    const waited = (nowMs - Date.parse(r.address_confirmed_at)) / 3600e3;
    if (waited < 3) continue; // first nudge 3 h after the address came in
    await notify(String(o.brand_id), shipReminderText(waited));
    await db.from("ugc_shipments").update({ last_ship_reminder_at: iso(nowMs), ship_reminders_sent: (Number(r.ship_reminders_sent) || 0) + 1 }).eq("order_id", r.order_id);
    out.brand++;
  }
  // 2) creator: free-product order, no address yet
  const since = iso(nowMs - 14 * 86400e3);
  const { data: orders } = await db.from("ugc_orders").select("id, brief_id, creator_id, status, created_at, video_draft_url, video_url").gte("created_at", since).limit(300);
  const briefCache = new Map<string, any>();
  for (const o of orders || []) {
    if (!active(o) || o.video_draft_url || o.video_url) continue;
    if (nowMs - Date.parse(o.created_at) < 2 * 3600e3) continue; // give them 2 h first
    if (!briefCache.has(o.brief_id)) { const { data: b } = await db.from("ugc_briefs").select("spec, detailed_requirements").eq("id", o.brief_id).maybeSingle(); briefCache.set(o.brief_id, b); }
    if (!isShipBrief(briefCache.get(o.brief_id))) continue;
    const { data: sh } = await db.from("ugc_shipments").select("*").eq("order_id", o.id).maybeSingle();
    if (sh?.address_confirmed_at) continue;
    if ((Number(sh?.addr_reminders_sent) || 0) >= 6) continue;
    if (sh?.last_addr_reminder_at && nowMs - Date.parse(sh.last_addr_reminder_at) < ADDR_REMIND_EVERY_MS) continue;
    await notify(String(o.creator_id), "Add your address so the brand can ship your free product. Your video timer starts only when it arrives.");
    await db.from("ugc_shipments").upsert({ order_id: o.id, brief_id: o.brief_id, last_addr_reminder_at: iso(nowMs), addr_reminders_sent: (Number(sh?.addr_reminders_sent) || 0) + 1, updated_at: iso(nowMs) }, { onConflict: "order_id" });
    out.creator++;
  }
  // 3) QA 20 Dec: shipped but the creator never taps "I got the product" — the order used to stay open for ever (slot and
  //    money stuck, and a later "Product not received" cancel was free). Now: one nudge, then it counts as received
  //    2 days after the brand said "delivered", or 7 days after shipping. The creator can still report a problem
  //    for 24 hours after that.
  const { data: moving } = await db.from("ugc_shipments").select("*").not("shipped_at", "is", null).is("delivered_at", null).is("issue_at", null).limit(200);
  for (const r of moving || []) {
    const due = autoReceiveAt(r);
    if (!due) continue;
    const { data: o } = await db.from("ugc_orders").select("id, brief_id, brand_id, creator_id, status").eq("id", r.order_id).maybeSingle();
    if (!o || !active(o)) continue;
    if (nowMs < due - 24 * 3600e3) continue;
    if (nowMs < due) {
      if (!r.recv_reminder_at) {
        await notify(String(o.creator_id), "Did your free product arrive? Tap “I got the product” to start your video timer. If you don't, we'll mark it received tomorrow. Not with you? Report a problem now.");
        await db.from("ugc_shipments").update({ recv_reminder_at: iso(nowMs) }).eq("order_id", r.order_id);
        out.creator++;
      }
      continue;
    }
    const { data: brief } = await db.from("ugc_briefs").select("delivery_hours").eq("id", o.brief_id).maybeSingle();
    const hours = [24, 48, 72].includes(Number(brief?.delivery_hours)) ? Number(brief.delivery_hours) : 24;
    const { data: saved } = await db.from("ugc_shipments").update({ delivered_at: iso(nowMs), auto_received_at: iso(nowMs), updated_at: iso(nowMs) }).eq("order_id", r.order_id).is("delivered_at", null).select("order_id");
    if (!saved || !saved.length) continue; // the creator tapped it meanwhile
    const deadline = iso(nowMs + hours * 3600e3);
    await db.from("ugc_orders").update({ internal_deadline: deadline, sla_deadline: deadline, updated_at: iso(nowMs) }).eq("id", o.id);
    await notify(String(o.creator_id), `We marked your free product as received, so your ${hours}-hour video timer has started. Not with you, or damaged? Report a problem in the next 24 hours.`);
    await notify(String(o.brand_id), `The product counts as received now. The creator has ${hours} hours to send the video.`);
    out.creator++;
  }
  return out;
}

/** When a shipped product counts as received if the creator never confirms (QA 20 Dec): 2 days after the brand's
 *  "delivered", else 7 days after shipping. null = not shipped / already received / problem reported. */
export function autoReceiveAt(r: any): number | null {
  if (!r || !r.shipped_at || r.delivered_at || r.issue_at) return null;
  const told = Date.parse(r.brand_delivered_at || "");
  const shipped = Date.parse(r.shipped_at || "");
  const a = Number.isFinite(told) ? told + 2 * 86400e3 : Infinity;
  const b = Number.isFinite(shipped) ? shipped + 7 * 86400e3 : Infinity;
  const due = Math.min(a, b);
  return Number.isFinite(due) ? due : null;
}

/* ---------------- "Needs you" count + premium WhatsApp (Ravi, 19 Dec) ---------------- */
/** Statuses where the brand has to act (review a video or check a collab post). */
export const BRAND_NEEDS_STATUSES = ["SUBMITTED", "IN_REVIEW", "LIVE_LINK_SUBMITTED", "LINKS_UNDER_REVIEW", "PROOF_SUBMITTED", "REVISION_DECLINED", "DISPUTED", "REVISION_DECLINED_LINKS"]; // DISPUTED = how a declined change request is saved

export const CREATOR_NEEDS_STATUSES = ["IN_PROGRESS", "REVISION_REQUESTED", "AWAITING_LIVE_LINK", "REVISION_REQUESTED_LINKS"];

export function setupUgcBadgeRoutes(router: any, deps: Deps) {
  // What this creator can claim (same two rules the claim itself checks: KYC and the plan's follower tier), so the
  // Explore screen can show "Needs 10K+ followers" on a brief instead of failing at the last step.
  router.get("/ugc/claim-eligibility", async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const db = deps.getClient();
    const out: any = { kyc: "UNKNOWN", followers: 0, gender: "", min_followers: { basic: 0, pro: 10000, premium: 100000 } };
    if (!db) return res.json(out);
    try {
      const { getCreatorKycStatus } = await import("./creatorKyc");
      out.kyc = await getCreatorKycStatus(db, { creator_kyc: [], verifications: [] }, String(user.user_id));
    } catch { /* stays UNKNOWN: the screen shows no KYC lock, the claim still checks */ }
    try {
      const { data: p } = await db.from("creator_profiles").select("follower_count, followers_instagram, ig_followers, gender").eq("user_id", user.user_id).maybeSingle();
      const g = String(p?.gender ?? "").trim().toLowerCase();
      out.gender = /^(f|female|woman|women|girl)$/.test(g) ? "female" : /^(m|male|man|men|boy)$/.test(g) ? "male" : "";
      out.followers = Math.max(0, ...[p?.follower_count, p?.followers_instagram, p?.ig_followers].map((n: any) => Number(n) || 0));
    } catch { /* 0 */ }
    res.set("Cache-Control", "no-store"); // QA 20 Dec: after adding gender / KYC the lock must lift at once
    return res.json(out);
  });

  // Small count for the red badge on the brand's Manage tab. Cached a minute on the client side.
  router.get("/ugc/needs-attention", async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const db = deps.getClient();
    if (!db) return res.json({ count: 0 });
    try {
      const me = String(user.parent_brand_id || user.user_id || "");
      const { count } = await db.from("ugc_orders").select("id", { count: "exact", head: true }).eq("brand_id", me).in("status", BRAND_NEEDS_STATUSES);
      res.set("Cache-Control", "private, max-age=60");
      return res.json({ count: Number(count) || 0 });
    } catch { return res.json({ count: 0 }); }
  });
}

/** Premium (priority) brief: WhatsApp the brand the moment the video lands (day time only — push covers the night).
 *  Needs the approved Meta template "ugc_priority_video" (1 body parameter: the brief name). Fails safe. */
export async function notifyPremiumVideoWhatsApp(db: any, order: any): Promise<{ ok: boolean; skipped?: boolean; reason?: string }> {
  try {
    if (!db || !order?.brief_id || !order?.brand_id) return { ok: false, skipped: true, reason: "NO_ORDER" };
    if (!indiaDaytime(Date.now())) return { ok: false, skipped: true, reason: "NIGHT" };
    const { data: brief } = await db.from("ugc_briefs").select("is_priority, plan, title, product_name").eq("id", order.brief_id).maybeSingle();
    const premium = brief && String(brief.plan || "").toLowerCase() === "premium"; // QA 20 Dec: is_priority means "relisted", not Premium
    if (!premium) return { ok: false, skipped: true, reason: "NOT_PRIORITY" };
    const { data: brand } = await db.from("users").select("phone, whatsapp_opt_in").eq("user_id", String(order.brand_id)).maybeSingle();
    const { sendUgcWhatsAppMessage } = await import("./services/ugcDeadlineService");
    return await sendUgcWhatsAppMessage({
      phone: brand?.phone, optIn: Boolean(brand?.whatsapp_opt_in),
      templateName: "ugc_priority_video",
      parameters: [String(brief.title || brief.product_name || "your brief").slice(0, 60)],
      buttonUrl: "https://ybex.in/brand/ugc/orders",
    });
  } catch (e: any) { return { ok: false, reason: String(e?.message || e).slice(0, 120) }; }
}
