// UGC v2 (Ravi, 18 Dec): the real-data side of the new UGC screens.
// - turns the new brief wizard's answers into the brief the server already accepts (no new database columns:
//   the extra answers travel inside detailed_requirements as a tagged JSON block, plus a readable summary)
// - pays and posts with the same safe flow as before (paid order kept on the device, safety net, recovery)
// - reads a brief back into the shape the creator screens use
import { api } from "../lib/api";
import { mediaHref } from "../lib/mediaUrl";
export { CREATOR_CANCEL_REASONS, creatorCancelInfo } from "../utils/ugcOrderCancel"; // same reasons the server accepts
import { supabase } from "../lib/supabase";
import { safeExt } from "../lib/fileExt";
import { checkLiveLink } from "../utils/liveLinkCheck";
import { processRazorpayPayment } from "../lib/razorpay";
import {
  getPaidBriefOrder, savePaidBriefOrder, clearPaidBriefOrder, FINAL_ORDER_CODES, isFinalBriefError, paidBriefTerms,
  watchPaidOrder, checkBriefOrderPaid, savePendingBriefOrder, recoverPendingBriefOrder, PAYMENT_STATUS_UNKNOWN,
  UNKNOWN_PAYMENT_MSG, markBriefPosted,
} from "../lib/briefPaymentRetry";

export const SPEC_OPEN = "[[ybex-brief-v2]]";
export const SPEC_CLOSE = "[[/ybex-brief-v2]]";

/** Brand price per video by plan (offer price; the struck-through price is display only). Admin pricing comes later. */
export const PLAN_PRICE = { basic: 999, pro: 2799, premium: 5499 };
export const PLAN_MRP = { basic: 2399, pro: 5000, premium: 10000 };
export const EXTRA = { fast: 500, both: 500, person: 1000 };

// Cutting text at a length can leave half an emoji; the database refuses that, and the brief of a paid order couldn't be saved.
const whole = (t) => t.replace(/[\uD800-\uDBFF]$/, "");
const clean = (v, max = 400) => whole(String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max));
// For written scripts: keep line breaks, just tidy spaces (QA #13 — the typewriter allows 3,000 chars and new lines)
const cleanText = (v, max = 3000) => whole(String(v == null ? "" : v).replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max));
const cleanList = (a, max = 12, each = 160) => (Array.isArray(a) ? a : []).map((x) => clean(x, each)).filter(Boolean).slice(0, max);

/** What one video costs the brand before fees (the server adds its fee + GST on top in /payments/quote). */
export function videoPrice(vid, creator = {}) {
  const base = PLAN_PRICE[vid?.plan] || 0;
  let extra = 0;
  if (Number(vid?.deliv) === 24) extra += EXTRA.fast;
  if (vid?.edit === "both") extra += EXTRA.both;
  const people = Math.max(1, Number(creator?.people) || 1);
  extra += (people - 1) * EXTRA.person;
  return base + extra;
}

function deliverableType(vid) {
  if (vid?.collab && vid?.plan && vid.plan !== "basic") return "collaboration_reel";
  if (vid?.edit === "raw") return "ugc_video_raw";
  if (vid?.edit === "both") return "ugc_video_raw_and_edited";
  return "ugc_video_edited";
}

/** The wizard state for ONE brief (index = which video when "different for each"). */
export function briefSpec(s, idx = 0) {
  const one = s.split === "diff" && s.count > 1 ? (s.briefs || [])[idx] || { product: s.product, goal: s.goal, vid: s.vids[0] } : { product: s.product, goal: s.goal, vid: s.vids[0] };
  const P = one.product || {}, V = one.vid || s.vids[0] || {}, B = s.brand || {}, C = s.creator || {};
  const script = P.script || null;
  return {
    v: 2,
    goal: one.goal || s.goal || null,
    vid: { plan: V.plan || "pro", edit: V.edit || "edited", len: String(V.len || "30"), lang: V.lang || "Hinglish", shape: V.shape || "portrait", where: V.where || "home", deliv: Number(V.deliv) || 48, collab: !!V.collab },
    product: {
      type: P.type || "physical", name: clean(P.name, 120), cat: clean(P.cat, 80), price: clean(P.price, 20), link: clean(P.link, 500),
      photos: (P.photos || []).filter((x) => typeof x === "string" && /^https?:\/\//.test(x)).slice(0, 5),
      get: P.get || null, benefits: cleanList(P.benefits, 6, 120), files: (P.files || []).filter((f) => f && f.url).slice(0, 4),
    },
    script: script ? { id: script.id, lines: (script.lines || []).map((l) => [clean(l[0], 40), cleanText(l[1])]) } : null, // QA #13: keep line breaks, full 3,000 chars
    brand: {
      logo: typeof B.logo === "string" ? B.logo : null, pos: B.pos || "tr",
      lines: cleanList(B.lines, 6), dos: cleanList(B.dos, 8), donts: cleanList(B.donts, 8),
      // Ravi, 20 Dec: "Help creators get it right" step — reach the creator only after they claim (server hideBrandKit)
      voice: B.voice && /^https?:\/\//.test(String(B.voice.url || "")) ? { url: String(B.voice.url).slice(0, 500), dur: Math.min(10, Math.max(1, Number(B.voice.dur) || 1)) } : null,
      ref: clean(B.ref, 300),
      files: (B.files || []).filter((f) => f && /^https?:\/\//.test(String(f.url || ""))).slice(0, 4).map((f) => ({ name: clean(f.name, 60) || "Brand file", url: String(f.url).slice(0, 500) })),
    },
    creator: { gender: C.gender || "any", ages: cleanList(C.ages, 4, 10), wear: C.wear || null, colors: C.colors || {}, city: clean(C.city || "Anywhere in India", 60), people: Math.max(1, Number(C.people) || 1) },
  };
}

const LEN_TXT = (l) => `${l} sec`;
const WHERE_TXT = { home: "At home", out: "Outdoor", outdoor: "Outdoor", shop: "At a shop / office", green: "Green screen", any: "Anywhere" };
const EDIT_TXT = { edited: "Edited video (cuts, captions, music)", raw: "Raw footage", both: "Edited video + raw clips" };
const LOGO_TXT = { tl: "Top left", tr: "Top right", c: "Center", end: "End card only", none: "No logo" };

/** A readable summary (older screens and the admin panel show this text as it is). */
export function specSummary(sp) {
  const L = [];
  L.push(`${LEN_TXT(sp.vid.len)} · ${sp.vid.shape === "landscape" ? "Landscape 16:9" : "Portrait 9:16"} · ${EDIT_TXT[sp.vid.edit] || "Edited video"}`);
  L.push(`Shoot: ${WHERE_TXT[sp.vid.where] || "At home"} · Language: ${sp.vid.lang}`);
  if (sp.creator.gender && sp.creator.gender !== "any") L.push(`Creator: ${sp.creator.gender === "female" ? "Woman" : "Man"}${sp.creator.ages.length ? " · " + sp.creator.ages.join(", ") : ""}`);
  if (sp.brand.pos && sp.brand.pos !== "none" && sp.brand.logo) L.push(`Logo: ${LOGO_TXT[sp.brand.pos]}`);
  if (sp.script && sp.script.id === "creator") L.push("Script: the creator writes it in their own style");
  else if (sp.script && sp.script.lines?.length) L.push("Script:\n" + sp.script.lines.map((l) => l[1]).filter(Boolean).join("\n"));
  if (sp.brand.lines.length) L.push("Must say: " + sp.brand.lines.join(" · "));
  if (sp.product.get) L.push({ ship: "The brand ships the product.", buy: "The creator buys it; the brand pays it back.", none: "No product needed." }[sp.product.get] || "");
  return L.filter(Boolean).join("\n");
}

/** POST /ugc/briefs body (fields the server already has). */
export function briefPayload(s, idx = 0) {
  const sp = briefSpec(s, idx);
  const json = JSON.stringify(sp);
  const goalName = { review: "Honest review", unbox: "Unboxing", howto: "How to use", app: "App demo" }[sp.goal] || "UGC video";
  return {
    spec: sp,
    body: {
      title: clean(`${sp.product.name || "Product"} · ${goalName}`, 120),
      product_name: sp.product.name || "Product",
      product_description: sp.product.benefits.join(" · ") || clean(sp.product.cat, 120),
      detailed_requirements: `${specSummary(sp)}\n\n${SPEC_OPEN}${json}${SPEC_CLOSE}`,
      sample_content_url: sp.product.link || "",
      deliverable_type: deliverableType(sp.vid),
      is_collaboration: deliverableType(sp.vid) === "collaboration_reel",
      requires_live_link: deliverableType(sp.vid) === "collaboration_reel",
      video_duration: `${sp.vid.len}s`,
      dos: sp.brand.dos,
      donts: sp.brand.donts,
      delivery_hours: sp.vid.deliv,
      spec: sp, // UGC v2: saved in ugc_briefs.spec (+ plan / goal) by the server
    },
    budget: videoPrice(sp.vid, sp.creator),
  };
}

/** Read the v2 block back out of a brief (null for briefs made with the old form). */
export function specFromBrief(brief) {
  if (brief?.spec && typeof brief.spec === "object" && brief.spec.v === 2) return brief.spec;
  const txt = String(brief?.detailed_requirements || "");
  const a = txt.indexOf(SPEC_OPEN), b = txt.indexOf(SPEC_CLOSE);
  if (a < 0 || b < a) return null;
  try { const sp = JSON.parse(txt.slice(a + SPEC_OPEN.length, b)); return sp && sp.v === 2 ? sp : null; } catch { return null; }
}
/** The readable part only (the JSON block hidden). */
export function readableRequirements(brief) {
  const txt = String(brief?.detailed_requirements || "");
  const a = txt.indexOf(SPEC_OPEN);
  return (a >= 0 ? txt.slice(0, a) : txt).trim();
}

/* ---------- money ---------- */
export async function fetchQuote(gross, couponCode = "") {
  const { data } = await api.post("payments/quote", { gross_amount: gross, coupon_code: couponCode || null, kind: "ugc" });
  return data?.quote ? { ...data.quote, inhouse: !!data.inhouse } : null;
}

/** Upload one file (photo, logo, brochure, script). Returns { url, name, size }. */
export async function uploadFile(file) {
  if (!file) throw new Error("no file");
  if (file.size > 20 * 1024 * 1024) throw new Error("That file is too big (max 20 MB).");
  const fd = new FormData(); fd.append("file", file);
  const { data } = await api.post("upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
  const url = data?.public_url || data?.url || data?.fileUrl;
  if (!url) throw new Error("Upload failed");
  return { url, name: file.name, size: file.size };
}

/** Product details from a link (website, Amazon, Play Store, Instagram…). */
export async function linkFill(url) {
  const { data } = await api.post("ugc/link-preview", { url });
  if (!data?.ok) throw new Error(data?.error || "Couldn't read that link");
  return data.product;
}

let posting = false;
let stopWatch = null;
// v576 (QA PAY-01): one save per paid order — a second confirmation for the same order gets the first result.
const savedByOrder = new Map();

/**
 * Pay for one brief and post it. Same safety rules as the old brief page (Session 24/26/56, v423, v551):
 * one payment at a time, the paid order is kept on this device until the brief is saved, a paid order from an
 * earlier try is used instead of charging again.
 * Resolves { ok:true, brief } or { ok:false, cancelled?, message }.
 */
export async function payAndPostBrief({ body, budget, count, method = "upi", couponCode = "", user, onStage }) {
  // 21 Dec: "creator buys it, brand pays now" — the product price per video is paid with the brief (no fee)
  const pm = productMoneyOfBrief({ spec: body?.spec });
  const totalEscrow = (budget + pm) * count;
  const payTerms = { budget, max_creators: count, product_money: pm };
  const post = async (orderId, paymentId, b = budget, tot = totalEscrow, c = count) => {
    if (orderId && savedByOrder.has(orderId)) return savedByOrder.get(orderId);
    if (posting) return { ok: false, message: "Already posting" };
    posting = true;
    if (stopWatch) { stopWatch(); stopWatch = null; }
    onStage?.("saving");
    try {
      const { data } = await api.post("ugc/briefs", { ...body, budget: b, max_creators: c, total_budget: tot, razorpay_order_id: orderId || null, payment_id: paymentId || null });
      clearPaidBriefOrder();
      try { markBriefPosted(); } catch { /* storage */ }
      const done = { ok: true, brief: data?.brief || null };
      if (orderId) savedByOrder.set(orderId, done);
      return done;
    } catch (err) {
      const code = err?.response?.data?.code;
      if (FINAL_ORDER_CODES.includes(code) || isFinalBriefError(err)) {
        clearPaidBriefOrder();
        return { ok: false, message: `${err?.response?.data?.error || "This payment can't be used for the brief."} Contact support if you were charged.` };
      }
      savePaidBriefOrder(orderId, tot);
      return { ok: false, retry: true, message: "Payment received, but the brief couldn't be saved. Tap “Save my brief” to try again." };
    } finally { posting = false; }
  };

  const paid = getPaidBriefOrder();
  const termsOr = () => { const t = paidBriefTerms(); return t ? [t.budget, (t.budget + (Number(t.product_money) || 0)) * t.max_creators, t.max_creators] : [budget, totalEscrow, count]; };
  // Fable QA #8: a paid order from an earlier try is reused ONLY when the money matches this brief. Otherwise the
  // brand would "pay" a Premium brief with an old Basic payment and the brief would post with the wrong terms.
  const oldTerms = paidBriefTerms();
  if (paid && oldTerms && (Number(oldTerms.budget) !== Number(budget) || Number(oldTerms.max_creators) !== Number(count) || (Number(oldTerms.product_money) || 0) !== pm)) {
    return { ok: false, message: `You already paid ₹${(oldTerms.budget * oldTerms.max_creators).toLocaleString("en-IN")} for ${oldTerms.max_creators} video${oldTerms.max_creators > 1 ? "s" : ""} at ₹${Number(oldTerms.budget).toLocaleString("en-IN")} each. Set the plan back to that to post it, or write to Ybex support for a refund.` };
  }
  if (paid) { const [b, tot, c] = termsOr(); return post(paid.order_id, null, b, tot, c); }
  let recovered = null;
  try { recovered = await recoverPendingBriefOrder(undefined, undefined, undefined, totalEscrow); }
  catch (e) { if (e?.code === PAYMENT_STATUS_UNKNOWN) return { ok: false, message: UNKNOWN_PAYMENT_MSG }; throw e; }
  if (recovered) { const [b, tot, c] = termsOr(); return post(recovered, null, b, tot, c); }

  // 20 Dec (QA): check the price with the server BEFORE Razorpay opens — never take money for a brief it would refuse
  try { await api.post("ugc/briefs/price-check", { spec: body.spec, budget }); }
  catch (err) {
    if (err?.response?.data?.code === "PRICE_CHANGED") {
      planLoad = null;
      try { await loadPlanPrices(); window.dispatchEvent(new Event("ybex-plan-prices")); } catch { /* next open */ }
      return { ok: false, priceChanged: true, message: err.response.data.error || "The price has changed. Check the new total and pay again." };
    }
    // anything else (offline, server busy): the server checks again when the brief is saved
  }

  onStage?.("checkout");
  return new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    // v576 (QA PAY-01): the order watcher and Razorpay's success callback share ONE save
    let completion = null;
    const completeOnce = (orderId, paymentId) => { if (!completion) completion = post(orderId, paymentId); return completion; };
    let createdOrder = null;
    processRazorpayPayment({
      onOrderCreated: (orderId) => {
        createdOrder = orderId;
        savePendingBriefOrder(orderId, totalEscrow, payTerms);
        stopWatch = watchPaidOrder(checkBriefOrderPaid, orderId, async (paidId) => {
          savePaidBriefOrder(paidId, totalEscrow, payTerms);
          const r = await completeOnce(paidId, null);
          if (done && r?.ok) { try { window.dispatchEvent(new CustomEvent("ybex-brief-posted", { detail: r })); } catch { /* old browsers */ } }
          finish(r);
        });
      },
      grossAmount: totalEscrow,
      amount: totalEscrow,
      couponCode: couponCode || "",
      method,
      quiet: true,
      description: `Ybex UGC Secure payment hold: ${body.title || body.product_name || "Brief"}`,
      notes: { product_name: body.product_name, format: body.deliverable_type, creators: count },
      user: { name: user?.name || user?.company_name || "Brand Partner", email: user?.email || "", phone: user?.phone || "" },
      onSuccess: async (pd) => {
        const orderId = pd?.order_id || pd?.razorpay_order_id || null;
        savePaidBriefOrder(orderId, totalEscrow, payTerms);
        finish(await completeOnce(orderId, pd?.razorpay_payment_id || pd?.payment_id || null));
      },
      onError: (err) => {
        // v576 (QA PAY-02): closing the checkout doesn't prove nothing was charged — once an order exists, the watcher
        // keeps checking; the screen says "checking" instead of "nothing was charged".
        if (/closed|cancel|dismiss/i.test(String(err?.message || ""))) {
          if (createdOrder && stopWatch) finish({ ok: false, pending: true, message: "Checking your payment… If money was taken, your brief posts by itself — you won't be charged twice." });
          else finish({ ok: false, cancelled: true, message: "Payment cancelled — nothing was charged." });
        }
        else finish({ ok: false, message: "Payment didn't go through. If money was debited it won't be charged twice — tap Pay again." });
      },
    }).then(() => { /* the callbacks above resolve */ }, () => finish({ ok: false, message: "Couldn't open the payment. Please try again." }));
  });
}

/* ======================= creator side ======================= */
import { agreementFields, AGREEMENT_VERSIONS } from "../lib/agreementCapture";
import { ugcAgreement, asCaptureSource, downloadAgreementPdf } from "../lib/agreementTerms";
import { deliveryHoursOf, UGC_REVISION_LIMIT } from "../utils/ugcTerms";

/** The server's own words for a failed call (falls back to ours). */
export function errText(e, fallback) {
  const d = e?.response?.data; const m = d?.error || d?.detail || d?.message;
  return typeof m === "string" && m.length < 200 ? m : (e?.message && !/status code|Network Error/i.test(e.message) && e.message.length < 200 ? e.message : fallback);
}
let feeCache = null;
/** Creator's convenience-fee % (what comes off the payout). */
export async function creatorFeePct() {
  if (feeCache != null) return feeCache;
  // UGC v2 (Ravi): UGC has its own fee, separate from campaigns (Admin → Fees → UGC fees).
  try { const { data } = await api.get("platform/ugc-fee-config"); feeCache = Number(data?.creator_fee_pct ?? 0) || 0; }
  catch { return 20; } // QA H4: a failed call is not remembered and never shows 100% of the price — 20% is the standing UGC fee
  return feeCache;
}
export const netPayout = (budget, pct) => { const g = Number(budget) || 0; return Math.max(0, g - Math.round((g * (Number(pct) || 0)) / 100)); }; // same rounding as the server's fee

const GOAL_IMG = { review: "/ugc/ugc-goal/review.jpg", unbox: "/ugc/ugc-goal/unbox.jpg", howto: "/ugc/ugc-goal/howto.jpg", app: "/ugc/ugc-goal/app.jpg" };
const lenOf = (b) => String(parseInt(String(b?.video_duration || "30"), 10) || 30);
const isCollab = (b) => /collab/i.test(String(b?.deliverable_type || "")) || b?.is_collaboration === true;

/** Turn any brief (new or old) into the wizard-shaped state the creator screens read. */
export function stateFromBrief(brief, pct = 0) {
  let sp = specFromBrief(brief);
  // QA #2: tolerate a half-formed spec (old row, other client) — missing parts fall back, they never crash
  if (sp) sp = { ...sp, product: sp.product || {}, vid: sp.vid || {}, creator: sp.creator || {}, brand: { lines: [], ...(sp.brand || {}) } };
  const vid = sp?.vid || { plan: isCollab(brief) ? "pro" : "basic", edit: /raw/i.test(brief?.deliverable_type || "") ? "raw" : "edited", len: lenOf(brief), lang: "Hinglish", shape: "portrait", where: "any", deliv: deliveryHoursOf(brief?.delivery_hours, 24), collab: isCollab(brief) };
  const product = sp ? { ...sp.product, script: sp.script, voice: null } : { type: "physical", name: brief?.product_name || brief?.title || "Product", cat: "", price: "", photos: [], get: null, link: brief?.sample_content_url || "", benefits: [], script: null };
  const scriptText = !sp && readableRequirements(brief) ? { id: "brand", lines: [["Script", readableRequirements(brief)]] } : null;
  if (scriptText) product.script = scriptText;
  const brand = sp ? { ...sp.brand, pos: (sp.brand.logo || sp.brand.has_logo) ? sp.brand.pos : "none", files: Array.isArray(sp.brand.files) ? sp.brand.files : [], voice: sp.brand.voice && sp.brand.voice.url ? sp.brand.voice : null, ref: typeof sp.brand.ref === "string" ? sp.brand.ref : "" } /* 20 Dec: the brand kit reaches the creator after claim (the server strips it before) */ : { logo: null, pos: "none", lines: [], dos: brief?.dos || [], donts: brief?.donts || [], files: [], voice: null, ref: "" };
  if (!sp) { brand.dos = Array.isArray(brief?.dos) ? brief.dos : []; brand.donts = Array.isArray(brief?.donts) ? brief.donts : []; }
  const creator = sp ? { ...sp.creator } : { people: 1, gender: "any", ages: [], wear: null, colors: {}, city: "Anywhere in India" };
  const left = Math.max(0, (Number(brief?.max_creators) || 1) - (Number(brief?.claimed_count) || 0));
  const brandName = brief?.brand_profile?.company_name || brief?.brand?.company_name || brief?.brand_name || "Brand";
  const brandLogo = brief?.brand_profile?.logo_url || brief?.brand?.logo_url || brief?.brand_logo || (typeof brand.logo === "string" && brand.logo ? brand.logo : null); // QA 20 Dec: never a non-URL
  return {
    goal: sp?.goal || null,
    vids: [vid], count: 1, same: true,
    product, brand, creator,
    real: {
      brief, id: brief?.id, brandName, brandLogo,
      hero: product.photos?.[0] || GOAL_IMG[sp?.goal] || "/ugc/ugc-goal/review.jpg",
      spots: left, budget: Number(brief?.budget) || 0, payout: netPayout(brief?.budget, pct), feePct: pct,
    },
  };
}

/** Explore list for the creator. */
/** Why this creator can't claim a brief yet ("" = can claim). Same two rules the server checks at claim time. */
export function claimLock(el, plan, gender = "") {
  if (!el) return { why: "", how: "" };
  // Ravi, 20 Dec: everyone sees the brief; only the gender the brand asked for can claim it
  const want = gender === "female" || gender === "male" ? gender : "";
  if (want && el.gender !== want) return el.gender
    ? { why: `For ${want === "female" ? "women" : "men"} creators`, how: `The brand asked for ${want === "female" ? "a woman" : "a man"} on camera for this video.` }
    : { why: "Add your gender to claim", how: "This brand asked for a specific gender on camera. Add yours in your profile." };
  if (el.kyc && el.kyc !== "APPROVED" && el.kyc !== "UNKNOWN") return el.kyc === "PENDING"
    ? { why: "Your KYC is under review", how: "You can claim briefs as soon as your KYC is approved." }
    : { why: "Complete your KYC first", how: "Finish KYC in your profile. It takes a few minutes." };
  const min = Number(el.min_followers?.[plan]) || 0;
  if (min > 0 && (Number(el.followers) || 0) < min) { const n = min >= 100000 ? "100K" : "10K"; return { why: `Needs ${n}+ followers`, how: `This brand asked for creators with ${n} or more followers. Update your Instagram in your profile if your numbers are higher.` }; }
  return { why: "", how: "" };
}
export async function loadCreatorFeed() {
  const [pct, res, elig] = await Promise.all([creatorFeePct(), api.get("ugc/briefs/available", { bypassCache: true }), api.get("ugc/claim-eligibility").then((r) => r.data).catch(() => null)]);
  const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.briefs) ? res.data.briefs : [];
  return list.map((b) => {
    try {
    const st = stateFromBrief(b, pct);
    const v = st.vids[0];
    const chips = [`${v.len} sec`, v.edit === "raw" ? "Raw footage" : v.edit === "both" ? "Edited + raw" : "Edited video", ...(st.product.get === "ship" ? ["Free product"] : []), ...(v.collab ? ["Instagram collab"] : [])];
    return { id: b.id, brand: st.real.brandName, logo: st.real.brandLogo, lg: (st.real.brandName || "B").slice(0, 1).toUpperCase(), bg: "#7C3AED",
      t: st.product.name || b.title, img: st.real.hero, pay: st.real.payout, prod: productMoneyOfBrief(b), chips, spots: [st.real.spots, Number(b.max_creators) || 1], collab: v.collab, state: st,
      ...claimLock(elig, String(b.plan || (b.spec?.vid?.plan) || (/\[\[ybex-brief-v2\]\]/.test(String(b.detailed_requirements || "")) ? v.plan : "") || "basic"), (b.spec || /\[\[ybex-brief-v2\]\]/.test(String(b.detailed_requirements || ""))) ? String(st.creator?.gender || "") : "") }; // QA M4: an old brief with no plan has no follower rule on the server
    } catch { return null; } // QA #2: skip a brief we can't read instead of blanking the feed
  }).filter(Boolean);
}

function agreementFor(brief, user) {
  return ugcAgreement({
    brandName: brief?.brand_name || "Verified Brand", creatorName: user?.name || user?.full_name, briefTitle: brief?.title,
    payout: Number(brief?.budget) || 0, hours: deliveryHoursOf(brief?.delivery_hours, 24), revisions: UGC_REVISION_LIMIT,
    deliverableType: brief?.deliverable_type, videoDuration: brief?.video_duration,
    // QA H5: the signed text says what the screen and the server say
    netPayout: netPayout(Number(brief?.budget) || 0, feeCache == null ? 20 : feeCache),
    usageDays: ({ basic: 15, pro: 45, premium: 180 })[String(brief?.plan || brief?.spec?.vid?.plan || "")] || 0,
    timerFromProduct: String(brief?.spec?.product?.get || "") === "ship",
    productMoney: productMoneyOfBrief(brief),
  });
}
/** 21 Dec: "creator buys it, brand pays now" — per-video product money (no fee). */
export function productMoneyOfBrief(b) {
  const stored = Number(b?.product_money); if (stored > 0) return Math.round(stored);
  let sp = b?.spec;
  if (!sp) { const t = String(b?.detailed_requirements || ""); const i = t.indexOf("[[ybex-brief-v2]]"), j = t.indexOf("[[/ybex-brief-v2]]"); if (i >= 0 && j > i) { try { sp = JSON.parse(t.slice(i + 17, j)); } catch { sp = null; } } }
  const p = sp?.product; if (!p || p.get !== "buy" || (p.type && p.type !== "physical")) return 0;
  const n = parseInt(String(p.price || "").replace(/[^0-9]/g, ""), 10) || 0;
  return n >= 1 && n <= 50000 ? n : 0;
}
export const creatorAgreement = agreementFor;
export async function downloadAgreement(brief, user) {
  return downloadAgreementPdf(agreementFor(brief, user), { fileName: `ybex-agreement-${String(brief?.id || "ugc").slice(-8)}.pdf`, subtitle: brief?.title || "" });
}

/** Email OTP for signing (same call as the old screen). Returns { testCode? }. */
export async function sendClaimOtp(brief, user) {
  const email = user?.email || "";
  if (!email.includes("@")) throw new Error("Your account email is missing. Add it in Profile first.");
  const res = await api.post("/otp/send", {
    value: email, target: "email", purpose: "contract_sign",
    recipientName: user?.name || "Creator Partner", brandName: brief?.brand_name || "Brand Partner",
    creatorName: user?.name || "Creator Partner", campaignTitle: brief?.title || "UGC Video Deliverable Agreement", dealAmount: brief?.budget || "",
  });
  const testCode = res?.data?.code && String(res?.data?.message || "").startsWith("Test mode") ? String(res.data.code) : null;
  return { email, testCode };
}

/** Verify the OTP and claim (signs the agreement on the server). */
export async function claimBrief(brief, user, code) {
  const email = user?.email || "";
  const verified = await api.post("/otp/verify", { value: email, code: String(code || "").trim() });
  const { data } = await api.post("ugc/orders/claim", {
    brief_id: brief.id,
    signature: `OTP Verified: ${email}`,
    sign_token: verified?.data?.sign_token,
    ...agreementFields(asCaptureSource(agreementFor(brief, user)), AGREEMENT_VERSIONS.ugcMobile),
  });
  return { orderId: data?.order_id || data?.order?.id || null };
}

/* ---------------- creator: one claimed order (shoot guide → upload → review → paid) ---------------- */

const fmtWhen = (d) => {
  try { return new Date(d).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).replace(/,(?=[^,]*$)/, " ·"); } catch { return ""; }
};

/** Which v2 screen an order should open on, from the server's own stage. */
export function screenForOrder(o) {
  const st = String(o?.stage || o?.creator_status || o?.status || "").toUpperCase();
  if (st === "REVISION_REQUESTED") return "c_changes";
  if (st === "IN_REVIEW" || st === "SUBMITTED" || st === "REVISION_DECLINED" || st === "REVISION_DECLINED_LINKS") return "c_upload"; // QA M6: waiting on the brand
  if (st === "EXPIRED") return null; // closed: nothing to work on
  if (st === "COMPLETED_APPROVAL" || st === "LIVE_LINK_SUBMITTED" || st === "COMPLETED" || st === "REVISION_REQUESTED_LINKS" || st === "AWAITING_LIVE_LINK") return "c_paid";
  if (st === "CANCELLED") return null;
  return "c_ws";
}

export function orderInfo(o, deliv = 24) {
  const start = new Date(o?.created_at || Date.now()).getTime();
  const due = o?.internal_deadline ? new Date(o.internal_deadline).getTime() : start + deliv * 3600 * 1000;
  const stage = String(o?.stage || o?.status || "").toUpperCase();
  return {
    id: o.id,
    short: "#" + String(o.id || "").replace(/^ugcord_/, "").slice(-6).toUpperCase(),
    stage,
    due, dueText: fmtWhen(due), total: Math.max(1, (due - start) / 1000),
    threadId: o.thread_id || o.threadId || null,
    revision: (/LINK/.test(String(o.stage || o.creator_status || o.status || "").toUpperCase()) ? (o.revision_notes_links || o.revision_notes) : o.revision_notes) || o.revision_feedback || "", // QA 20 Dec: a rejected post link has its own note
    linkNote: o.revision_notes_links || "",
    roundsLeft: Math.max(0, (Number(o.revision_count) || UGC_REVISION_LIMIT) - (Number(o.revisions_used) || 0)), // QA 20 Dec: revision_count is the limit, revisions_used is what was used
    needsLink: Boolean(o.requires_live_link),
    liveLink: o.live_link || "",
    paid: stage === "COMPLETED",
    bankPaid: stage === "COMPLETED" && String(o.payout_status || "").toUpperCase() === "PAID", // QA 20 Dec: approved ≠ in the bank
    utr: o.utr_number || "",
    linkSent: stage === "LIVE_LINK_SUBMITTED",
    raw: o, // for the cancel rules (grace window, draft sent)
    brandHandle: (o.brand?.instagram_handle || o.brand?.instagram || "").replace(/^@/, ""),
  };
}

export async function loadCreatorOrder(orderId) {
  const [pct, res] = await Promise.all([creatorFeePct(), api.get("ugc/orders/creator", { bypassCache: true })]);
  const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.orders) ? res.data.orders : [];
  const o = list.find((x) => String(x.id) === String(orderId));
  if (!o) return null;
  const brief = { ...(o.brief || {}), brand_name: o.brand_name, brand_logo: o.brand_logo || o.brief?.brand_logo };
  const st = stateFromBrief(brief, pct);
  st.order = orderInfo(o, st.vids?.[0]?.deliv || 24);
  if (st.order.revision) st.rv = { ...(st.rv || {}), asked: { reasons: String(st.order.revision).split(/\n|;|•/).map((t) => t.trim()).filter(Boolean).slice(0, 5), note: "" }, rounds: st.order.roundsLeft };
  if (screenForOrder(o) === "c_upload") st.up = { file: null, phase: "", checks: [], ticks: {}, ...(st.up || {}), sent: true };
  let screen = screenForOrder(o);
  // UGC v2: a free-product brief opens on the product screen until the creator has it.
  if (screen === "c_ws" && st.product?.get === "ship") {
    st.shipment = await getShipment(o.id);
    if (st.shipment.stage !== "received") screen = "c_claimed";
  }
  return { state: st, screen };
}

/** Width / height / length of a picked video, read on the phone before upload. */
export function probeVideo(file) {
  return new Promise((resolve) => {
    const done = (w, h, dur) => resolve({ w: w || 1080, h: h || 1920, dur: Math.round(dur || 0), known: Boolean(w && h) });
    try {
      const v = document.createElement("video");
      const url = URL.createObjectURL(file);
      const t = setTimeout(() => { URL.revokeObjectURL(url); done(0, 0, 0); }, 8000);
      v.preload = "metadata"; v.muted = true;
      v.onloadedmetadata = () => { clearTimeout(t); const r = [v.videoWidth, v.videoHeight, v.duration]; URL.revokeObjectURL(url); done(...r); };
      v.onerror = () => { clearTimeout(t); URL.revokeObjectURL(url); done(0, 0, 0); };
      v.src = url;
    } catch { done(0, 0, 0); }
  });
}

export const fileSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

/** PUT straight to the signed URL so the phone can show a real % (the library call hides progress).
 *  Resolves true on success, false when it couldn't even start (then the library call is the fallback). */
function uploadWithProgress(bucket, signed, file, onProgress) {
  return new Promise((resolve, reject) => {
    try {
      const base = supabase?.storage?.url;
      if (!base || typeof XMLHttpRequest === "undefined") return resolve(false);
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", `${String(base).replace(/\/$/, "")}/object/upload/sign/${bucket}/${signed.path}?token=${encodeURIComponent(signed.token)}`);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
      xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.min(0.99, e.loaded / e.total)); };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve(true) : reject(new Error("The upload didn’t go through. Check your internet and try again.")));
      xhr.onerror = () => resolve(false); // network/CORS → let the library try once
      xhr.send(file);
    } catch { resolve(false); }
  });
}

/** One frame of the video as a small JPEG, so lists show a light image instead of loading the video. */
export function captureThumb(file, maxW = 540) {
  return new Promise((resolve) => {
    try {
      const v = document.createElement("video");
      const url = URL.createObjectURL(file);
      const stop = (blob) => { URL.revokeObjectURL(url); resolve(blob || null); };
      const t = setTimeout(() => stop(null), 8000);
      v.preload = "auto"; v.muted = true; v.playsInline = true; v.src = url;
      v.onloadeddata = () => { try { v.currentTime = Math.min(0.6, (v.duration || 1) * 0.1); } catch { /* seek later */ } };
      v.onseeked = () => {
        try {
          const w = Math.min(maxW, v.videoWidth || maxW);
          const h = Math.round(w * ((v.videoHeight || 16) / (v.videoWidth || 9)));
          const c = document.createElement("canvas"); c.width = w; c.height = h;
          c.getContext("2d").drawImage(v, 0, 0, w, h);
          c.toBlob((b) => { clearTimeout(t); stop(b); }, "image/jpeg", 0.72);
        } catch { clearTimeout(t); stop(null); }
      };
      v.onerror = () => { clearTimeout(t); stop(null); };
    } catch { resolve(null); }
  });
}

/** Same pipeline as Manage orders / chat: signed upload to content-submissions, then /ugc/orders/:id/submit.
 *  onProgress gets 0…1 while the video bytes go up. */
/** Ravi 21 Dec: one raw clip → private storage (same bucket as videos); returns { url: path }. */
export async function uploadRawClip(orderId, file) {
  if (!orderId) throw new Error("Open this from your order.");
  if (!file) throw new Error("Choose a clip");
  if (file.size > 400 * 1024 * 1024) throw new Error(`${file.name} is too big (max 400 MB). Use a Drive link instead.`);
  const path = `ugc-raw/${String(orderId).replace(/[^\w-]/g, "")}/${Date.now()}${Math.random().toString(36).slice(2, 7)}.${safeExt(file, "mp4")}`; // ugc-raw/<orderId>/… → media access knows the order
  const { data: signed } = await api.post("/upload/signed-url", { bucket: "content-submissions", path, contentType: file.type });
  const direct = await uploadWithProgress("content-submissions", signed, file, null);
  if (!direct) {
    const { error } = await supabase.storage.from("content-submissions").uploadToSignedUrl(signed.path, signed.token, file, { cacheControl: "31536000", contentType: file.type || undefined });
    if (error) throw error;
  }
  return { url: path };
}
export async function submitOrderVideo(orderId, file, notes = "", onProgress, rawClips = null) {
  if (!file) throw new Error("Choose your video first");
  if (file.size > 400 * 1024 * 1024) throw new Error("This video is too big (max 400 MB). Export it smaller and try again.");
  const path = `ugc-videos/${orderId}-${Date.now()}.${safeExt(file, "mp4")}`;
  const { data: signed } = await api.post("/upload/signed-url", { bucket: "content-submissions", path, contentType: file.type });
  const direct = await uploadWithProgress("content-submissions", signed, file, onProgress);
  if (!direct) {
    const { error } = await supabase.storage.from("content-submissions").uploadToSignedUrl(signed.path, signed.token, file, { cacheControl: "31536000", contentType: file.type || undefined });
    if (error) throw error;
  }
  if (onProgress) onProgress(1);
  // thumbnail is best effort — never blocks the submit
  let thumb = "";
  try {
    const blob = await captureThumb(file);
    if (blob && blob.size > 500) {
      const tPath = `ugc-videos/${orderId}-thumb-${Date.now()}.jpg`;
      const { data: ts } = await api.post("/upload/signed-url", { bucket: "content-submissions", path: tPath, contentType: "image/jpeg" });
      const { error: te } = await supabase.storage.from("content-submissions").uploadToSignedUrl(ts.path, ts.token, blob, { cacheControl: "31536000", contentType: "image/jpeg" });
      if (!te) thumb = tPath;
    }
  } catch { /* not needed */ }
  await api.post(`/ugc/orders/${encodeURIComponent(orderId)}/submit`, { videoUrl: path, video_url: path, content_url: path, notes, creator_notes: notes, ...(thumb ? { thumbnail_url: thumb } : {}), ...(rawClips ? { raw_clips: rawClips } : {}) });
  return path;
}

export async function submitLiveLink(orderId, link) {
  const c = checkLiveLink(link);
  if (!c.ok) throw new Error(c.message || "Paste the link to your posted Reel.");
  const url = /^https?:\/\//i.test(String(link).trim()) ? String(link).trim() : "https://" + String(link).trim().replace(/^\/+/, ""); // QA L8
  await api.post(`/ugc/orders/${encodeURIComponent(orderId)}/submit-live-link`, { live_link: url, link: url, links: [url] });
}

/* ---------------- free-product shipping (ugc_shipments) ---------------- */
const shipErr = (e, d) => { const m = e?.response?.data?.error || e?.response?.data?.detail; const x = new Error(typeof m === "string" ? m : d); throw x; };
export async function getShipment(orderId) {
  try { const { data } = await api.get(`ugc/orders/${encodeURIComponent(orderId)}/shipment`, { bypassCache: true }); return data?.shipment || { stage: "address" }; }
  catch { return { stage: "error" }; } // QA #28: never show "waiting for address" on a network error
}
/** "Use my current location" on the address sheet: phone GPS → area, city and pincode (same geo service the map uses).
 *  GPS can't know the house number, so the creator still adds that. */
export async function whereAmI() {
  if (typeof navigator === "undefined" || !navigator.geolocation) throw new Error("Location isn’t available on this phone. Type the address instead.");
  const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }))
    .catch((e) => { throw new Error(e?.code === 1 ? "Location is turned off for Ybex. Allow it in your phone settings, or type the address." : "Couldn’t get your location. Type the address instead."); });
  const { data } = await api.get("geo/reverse", { params: { lat: pos.coords.latitude, lng: pos.coords.longitude } }).catch(() => ({ data: null }));
  const full = String(data?.place?.address || "");
  if (!full) throw new Error("Couldn’t read this location. Type the address instead.");
  const pin = (full.match(/\b[1-9][0-9]{5}\b/) || [""])[0];
  return { address: full.replace(pin, "").replace(/[,\s]+$/, "").replace(/,\s*,/g, ","), pincode: pin };
}
export async function shipAddress(orderId, f) {
  try { const { data } = await api.post(`ugc/orders/${encodeURIComponent(orderId)}/shipment/address`, f); return data.shipment; } catch (e) { return shipErr(e, "Couldn’t save the address. Try again."); }
}
export async function shipMark(orderId, f) {
  try { const { data } = await api.post(`ugc/orders/${encodeURIComponent(orderId)}/shipment/ship`, f); return data.shipment; } catch (e) { return shipErr(e, "Couldn’t save. Try again."); }
}
/** Brand: "Notify delivered" — only tells the creator; their timer still starts when they confirm. */
export async function shipDelivered(orderId) {
  try { const { data } = await api.post(`ugc/orders/${encodeURIComponent(orderId)}/shipment/delivered`, {}); return data.shipment; } catch (e) { return shipErr(e, "Couldn’t send. Try again."); }
}
export async function shipReceived(orderId) {
  try { const { data } = await api.post(`ugc/orders/${encodeURIComponent(orderId)}/shipment/received`, {}); return data; } catch (e) { return shipErr(e, "Couldn’t save. Try again."); }
}
export async function shipIssue(orderId, issue) {
  try { const { data } = await api.post(`ugc/orders/${encodeURIComponent(orderId)}/shipment/issue`, { issue }); return data.shipment; } catch (e) { return shipErr(e, "Couldn’t send. Try again."); }
}
/** Brand side: one of my orders, ready for the "ship the product" screen. */
export async function loadBrandShipOrder(orderId) {
  const { data } = await api.get("ugc/orders/brand", { bypassCache: true });
  const list = Array.isArray(data) ? data : Array.isArray(data?.orders) ? data.orders : [];
  const o = list.find((x) => String(x.id) === String(orderId));
  if (!o) return null;
  const st = stateFromBrief({ ...(o.brief || {}), brand_name: o.brand_name, brand_logo: o.brand_logo }, 0);
  st.order = orderInfo(o, st.vids?.[0]?.deliv || 24);
  st.creatorName = String(o.creator_name || o.creator?.name || "the creator").split(" ")[0];
  st.shipment = await getShipment(orderId);
  return { state: st, screen: "b_ship" };
}

/* ---------------- plan prices from Admin (ugc_plan_prices) ---------------- */
let planLoad = null;
/** Loads the Admin prices once per visit and updates the price tables in place. Never blocks more than ~1.5 s. */
export function loadPlanPrices() {
  if (!planLoad) {
    planLoad = api.get("ugc/plan-prices")
      .then(({ data }) => {
        for (const r of Array.isArray(data?.plans) ? data.plans : []) {
          if (!(r?.plan in PLAN_PRICE)) continue;
          const offer = Number(r.offer_price), mrp = Number(r.mrp);
          if (offer > 0) PLAN_PRICE[r.plan] = offer;
          if (mrp >= offer) PLAN_MRP[r.plan] = mrp;
        }
        return { ...PLAN_PRICE };
      })
      .catch(() => { planLoad = null; return null; });
  }
  return Promise.race([planLoad, new Promise((r) => setTimeout(() => r(null), 1500))]);
}

/* ---------------- lists: brand "My UGC" home + creator "My orders" ---------------- */
const up_ = (v) => String(v || "").toUpperCase();
const listOf = (d, k) => (Array.isArray(d) ? d : Array.isArray(d?.[k]) ? d[k] : Array.isArray(d?.data) ? d.data : []);
export const videoSrc = (u) => (u ? mediaHref(u) : "");

/** Brand stage → which group + what to show. */
export function brandGroup(stage) {
  const st = up_(stage);
  if (st === "IN_REVIEW" || st === "SUBMITTED" || st === "LIVE_LINK_SUBMITTED" || st === "LINKS_UNDER_REVIEW" || st === "PROOF_SUBMITTED" || st === "REVISION_DECLINED" || st === "REVISION_DECLINED_LINKS") return "need";
  if (st === "COMPLETED" || st === "COMPLETED_APPROVAL") return "done";
  if (st === "CANCELLED" || st === "EXPIRED" || st === "REFUNDED") return "closed";
  return "live";
}
export function brandStageText(o) {
  const st = up_(o.stage);
  return ({
    IN_PROGRESS: o.ship && o.ship !== "received" ? (o.ship === "shipped" ? "Product on its way" : o.ship === "to_ship" ? "Ship the product" : o.ship === "unknown" ? "Couldn’t load shipping · open to retry" : "Waiting for address") : "Shooting now",
    REVISION_REQUESTED: "Making your changes", REVISION_DECLINED: "Creator replied on changes",
    AWAITING_LIVE_LINK: "Posting the collab", REVISION_REQUESTED_LINKS: "Fixing the post link", REVISION_DECLINED_LINKS: "Creator replied on the link",
    IN_REVIEW: "Video ready to review", SUBMITTED: "Video ready to review", LIVE_LINK_SUBMITTED: "Collab post is live — check it",
    COMPLETED: "Done", COMPLETED_APPROVAL: "Done", CANCELLED: "Cancelled", EXPIRED: "Expired",
  })[st] || "In progress";
}
export function normBrandOrder(o, pct = 0) {
  const brief = o.brief || {};
  const st = stateFromBrief({ ...brief, brand_name: o.brand_name }, pct);
  return {
    id: o.id, briefId: o.brief_id,
    stage: up_(o.stage || o.brand_status || o.status),
    creator: o.creator_name || o.creator?.name || "Creator",
    avatar: o.creator_avatar || o.creator?.avatar_url || o.creator?.profile_image || "",
    handle: (o.creator_handle || o.creator?.instagram_handle || "").replace(/^@/, ""),
    pname: st.product?.name || brief.product_name || brief.title || "Your video",
    title: brief.title || st.product?.name || "UGC brief",
    hero: st.real?.hero || "",
    video: o.video_draft_url || o.video_url || o.content_url || "",
    thumb: o.thumbnail_url || "", // light image for lists — no video download
    liveLink: o.live_link || "",
    needsLink: Boolean(o.requires_live_link),
    amount: Number(o.agreed_amount || o.escrow_amount || o.creator_payout || brief.budget || 0) + productMoneyOfBrief(brief), // 21 Dec QA: refund shows product money too
    roundsLeft: Math.max(0, (Number(o.revision_count) || UGC_REVISION_LIMIT) - (Number(o.revisions_used) || 0)), // QA 20 Dec: revision_count is the limit, revisions_used is what was used
    notes: o.creator_notes || "",
    declineReason: o.decline_reason || o.revision_decline_reason || (/DECLINED/.test(up_(o.stage)) ? o.revision_notes || "" : ""), // QA 20 Dec: why the creator said no to changes
    expiry: String(o.expiry_reason || o.cancel_reason || "").toUpperCase(),
    threadId: o.thread_id || null,
    shipsProduct: st.product?.get === "ship",
    ship: null,
    rightsDays: Number(o.usage_rights_days) || null,
    updated: o.updated_at || o.created_at,
    claimedAt: Date.parse(o.created_at || "") || null, // 21 Dec: brand cancel rules
    due: Date.parse(o.internal_deadline || "") || null,
    cancelAsked: Boolean(o.brand_cancel_requested_at),
    rawLink: o.raw_clips?.link || "", rawFiles: Array.isArray(o.raw_clips?.files) ? o.raw_clips.files : [], rawSent: Boolean(o.raw_clips),
    spec: st,
  };
}
export function normBrief(b) {
  const st = stateFromBrief(b, 0);
  const status = up_(b.status);
  const max = Number.isFinite(Number(b.max_creators)) && b.max_creators !== null && b.max_creators !== "" ? Number(b.max_creators) : 1, claimed = Number(b.claimed_count) || 0; // QA 20 Dec: a fully cancelled brief has 0 slots
  return {
    id: b.id, title: b.title || st.product?.name || "UGC brief", pname: st.product?.name || b.product_name || "",
    status, open: status === "OPEN" && claimed < max, claimed, max,
    held: ((Number(b.budget) || 0) + productMoneyOfBrief(b)) * max, per: (Number(b.budget) || 0) + productMoneyOfBrief(b), // 21 Dec: + product money
    plan: String(b.plan || st.vids?.[0]?.plan || "").toUpperCase(), len: st.vids?.[0]?.len || Number(b.video_duration) || 30,
    hero: st.real?.hero || "", created: b.created_at,
  };
}
export async function loadBrandHome() {
  const [br, or] = await Promise.all([
    api.get("ugc/briefs/my", { bypassCache: true }).then((r) => r.data), // QA 20 Dec: a failed load is an error (with Retry), never "no briefs"
    api.get("ugc/orders/brand", { bypassCache: true }).then((r) => r.data),
  ]);
  const briefs = listOf(br, "briefs").map(normBrief).sort((a, b) => String(b.created).localeCompare(String(a.created)));
  const orders = listOf(or, "orders").map((o) => normBrandOrder(o)).sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  // cancelled briefs: the real refund (amount, sent or not)
  await Promise.all(briefs.filter((b) => b.status === "CANCELLED").slice(0, 10).map(async (b) => {
    try { const { data } = await api.get(`ugc/briefs/${encodeURIComponent(b.id)}/refund`, { bypassCache: true }); const r = data?.refund; if (r) b.refund = { amount: Number(r.amount) || 0, slots: Number(r.slots) || 1, status: up_(r.status), utr: r.utr || "" }; }
    catch { /* closed without a refund */ }
  }));
  // free-product orders still being shot: where is the product?
  await Promise.all(orders.filter((o) => o.shipsProduct && o.stage === "IN_PROGRESS").slice(0, 12).map(async (o) => { const st = (await getShipment(o.id)).stage; o.ship = st === "error" ? "unknown" : st; }));
  return { briefs, orders };
}
const actErr = (e, d) => { const m = e?.response?.data?.error; throw new Error(typeof m === "string" ? m : d); };
export async function approveOrder(o) {
  // collab: first approve the video (creator then posts), payment goes after the post is checked
  const linkStage = /LIVE_LINK|LINKS|PROOF/.test(String(o.stage || ""));
  const action = o.needsLink ? (linkStage ? "approve_live_links" : "approve_draft") : null; // 20 Dec: say which approval, never guessed

  try { const { data } = await api.post(`/ugc/orders/${encodeURIComponent(o.id)}/approve`, action ? { action } : {}); return { ...data, draftOnly: action === "approve_draft" }; }
  catch (e) { return actErr(e, "Couldn’t approve right now. Try again."); }
}
export async function askChanges(o, reasons, note) {
  const notes = [...(reasons || []), note].filter((x) => String(x || "").trim()).join("\n");
  const linkStage = /LIVE_LINK|LINKS|PROOF/.test(o.stage);
  try { await api.post(`/ugc/orders/${encodeURIComponent(o.id)}/revision`, { notes, ...(linkStage ? { action: "reject_live_links" } : {}) }); }
  catch (e) { return actErr(e, "Couldn’t send the changes. Try again."); }
}
export async function cancelQuote(id) {
  try { const { data } = await api.get(`/ugc/briefs/${encodeURIComponent(id)}/cancel-quote`, { bypassCache: true }); return data; }
  catch { return null; }
}
export async function cancelBrief(id, reason, upi = "") {
  try {
    const body = { reason, ...(upi ? { method_type: "upi", upi_id: upi } : {}) };
    const { data } = await api.post(`/ugc/briefs/${encodeURIComponent(id)}/cancel`, body);
    return data;
  } catch (e) {
    const code = e?.response?.data?.code;
    const err = new Error(e?.response?.data?.error || "Couldn’t cancel this brief. Try again.");
    err.code = code;
    if (code === "REFUND_ACCOUNT_REQUIRED") err.needUpi = true;
    throw err;
  }
}
/** Ravi 21 Dec: can the brand cancel this claimed order? (the server checks again) */
export const BRAND_EARLY_CANCEL_MS = 6 * 3600e3;
export function brandCancelInfo(o, now = Date.now()) {
  const fn = String(o?.creator || "The creator").split(" ")[0];
  if (o?.video || !/^(IN_PROGRESS|CLAIMED|ACCEPTED|ACTIVE|PENDING|SIGNED)$/.test(String(o?.stage || "")))
    return { mode: "no", why: "A video is already in. Ask for changes, or report a problem from the review screen." };
  if (o.cancelAsked) return { mode: "no", why: "You already asked the Ybex team to cancel this order. They’ll reply within 24 hours." };
  if (o.shipsProduct) {
    if (o.ship !== "received") return { mode: "free", note: o.ship === "shipped" ? "The product is already on its way. It stays with the creator." : "" };
  } else if (o.claimedAt && now - o.claimedAt < BRAND_EARLY_CANCEL_MS) return { mode: "free" };
  if (o.due && now >= o.due) return { mode: "free", note: `${fn} missed the deadline with no video.` };
  return { mode: "ask", why: o.shipsProduct
    ? `${fn} already has the product and may have started shooting. The Ybex team checks with ${fn} and refunds you within 24 hours — part of it may go to ${fn} for the work done.`
    : `${fn} picked this over 6 hours ago and may have shot already. The Ybex team checks with ${fn} and refunds you within 24 hours — part of it may go to ${fn} for the work done.` };
}
export async function brandCancelOrder(id, reason, ask = false, upi = "") {
  try {
    const { data } = await api.post(`/ugc/orders/${encodeURIComponent(id)}/cancel`, { reason, ask, ...(upi ? { method_type: "upi", upi_id: upi } : {}) });
    return { ...(data || {}), asked: Boolean(data?.asked) };
  } catch (e) {
    const err = new Error(e?.response?.data?.error || "Couldn’t cancel right now. Try again.");
    err.code = e?.response?.data?.code; if (err.code === "REFUND_ACCOUNT_REQUIRED") err.needUpi = true;
    throw err;
  }
}
/** Creator: "This wasn't in the brief" — the reason goes to the brand and Ybex support. */
export async function declineChanges(id, reason) {
  if (!id) throw new Error("Open this from your order.");
  try { const { data } = await api.post(`/ugc/orders/${encodeURIComponent(id)}/decline-revisions`, { reason, notes: reason }); return data; }
  catch (e) { throw new Error(e?.response?.data?.error || "Couldn’t send. Try again."); }
}
/** v579: may I take my own cancel back (6 hours), and do it. */
export async function undoState(id) { const { data } = await api.get(`deals/${encodeURIComponent(id)}/undo-cancel`, { bypassCache: true }); return data; }
export async function undoCancel(id) {
  try { const { data } = await api.post(`deals/${encodeURIComponent(id)}/undo-cancel`, {}); return { ok: true, message: data?.message || "The order is on again." }; }
  catch (e) { const m = e?.response?.data?.error; return { ok: false, message: typeof m === "string" && m.length < 160 ? m : "Couldn’t undo it. Try again." }; }
}
export async function cancelOrder(id, reason, note = "") {
  try { const { data } = await api.post(`/ugc/orders/${encodeURIComponent(id)}/cancel`, { reason, note }); return data; }
  catch (e) { return actErr(e, "Couldn’t cancel right now. Try again."); }
}

/** Creator "My orders". */
export async function loadCreatorOrders() {
  const [pct, res] = await Promise.all([creatorFeePct(), api.get("ugc/orders/creator", { params: { include_cancelled: true }, bypassCache: true })]);
  return listOf(res?.data, "orders").map((o) => {
    const st = stateFromBrief({ ...(o.brief || {}), brand_name: o.brand_name, brand_logo: o.brand_logo }, pct);
    let stage = up_(o.stage || o.creator_status || o.status);
    // QA H1: the brand approved a collab draft and the creator still has to post it and add the link — that is work to do.
    if (stage === "COMPLETED_APPROVAL" && o.requires_live_link && !o.live_link) stage = "AWAITING_LIVE_LINK";
    const info = orderInfo(o, st.vids?.[0]?.deliv || 24);
    return {
      id: o.id, stage, brand: o.brand_name || st.real?.brandName || "Brand", logo: o.brand_logo || st.real?.brandLogo || "",
      pname: st.product?.name || o.brief?.product_name || o.brief?.title || "Video", hero: st.real?.hero || "",
      payout: (st.real?.payout || 0) + productMoneyOfBrief(o.brief), due: info.due, /* 21 Dec: + product money */ dueText: info.dueText, shipsProduct: st.product?.get === "ship",
      group: stage === "COMPLETED" || stage === "COMPLETED_APPROVAL" ? "done" : /CANCELLED|EXPIRED|REFUNDED/.test(stage) ? "closed" : "active",
      bankPaid: String(o.payout_status || "").toUpperCase() === "PAID", // QA 20 Dec
      paidText: stage === "COMPLETED" && Number.isFinite(Date.parse(o.completed_at || o.updated_at || "")) ? new Date(o.completed_at || o.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "",
      updated: o.updated_at || o.created_at,
    };
  }).sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
}
/** Same list, plus where the free product is for orders still waiting on it (address → to_ship → shipped → received). */
export async function loadCreatorOrdersFull() {
  const orders = await loadCreatorOrders();
  await Promise.all(orders.filter((o) => o.shipsProduct && o.stage === "IN_PROGRESS").slice(0, 12).map(async (o) => { const sh = await getShipment(o.id); o.ship = sh.stage === "error" ? "unknown" : sh.stage; }));
  return orders;
}
export function creatorStageText(o) {
  return ({
    IN_PROGRESS: o.shipsProduct ? "Shoot after the product arrives" : "Shoot & upload", REVISION_REQUESTED: "Brand asked for changes",
    REVISION_DECLINED: "Waiting for the brand", IN_REVIEW: "Brand is reviewing", SUBMITTED: "Brand is reviewing",
    AWAITING_LIVE_LINK: "Post it & add the link", REVISION_REQUESTED_LINKS: "Fix your post link", LIVE_LINK_SUBMITTED: "Brand is checking your post",
    COMPLETED_APPROVAL: "Approved · payment on its way", COMPLETED: "Paid", CANCELLED: "Cancelled", EXPIRED: "Expired",
  })[o.stage] || "In progress";
}
