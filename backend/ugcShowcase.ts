// v589 (Ravi, 24 Dec): real creators in the UGC brief — the globe, the small faces and "Meet the creators"
// (before: 6 stock photos with made-up names).
//  GET  /ugc/showcase        brand → { faces:[photo…], tiers:{basic,pro,premium:[{id,name,followers,category,picture,video}]} }
//  GET/PUT /admin/ugc/showcase  who shows in each tier + one sample video link each. Nobody picked → best fitting real
//  creators show by themselves. Kept in ybex_ephemeral (no schema change). Card fields only: no phone, email or rates.
import { readCreatorsLean } from "./inboxLean";
import { isShowableCreator, toHomePick } from "./creatorHomePicks";
import { ephemeralGet, ephemeralSet } from "./ephemeralStore";
import { logIgnored } from "./logIgnored";

const KEY = "cfg:ugc_showcase", TTL = 50 * 365 * 864e5;
export const TIER_RANGE: Record<string, [number, number]> = { basic: [500, 10000], pro: [10000, 100000], premium: [100000, 5000000] };
const TIERS = Object.keys(TIER_RANGE);
const isAdmin = (u: any) => u && (u.role === "admin" || u.role === "sub_admin" || u.team_role === "sub_admin");
const photoOk = (u: any) => /^https:\/\//.test(String(u || "")) ? !/dicebear|ui-avatars/i.test(String(u)) : String(u || "").startsWith("/api/files/");

/** A sample video link an admin may add: YouTube, Instagram, or a video file on https. */
export function sampleVideo(v: any): string {
  const t = String(v || "").trim().slice(0, 500);
  return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|instagram\.com)\/\S+$/i.test(t) || /^https:\/\/\S+\.(mp4|mov|webm|m4v)(\?\S*)?$/i.test(t) || /^\/api\/(files|media)\S*$/.test(t) ? t : "";
}
/** Good enough to show with nobody picking them: real name, a category, a photo. "@instagram" (684M) is not a creator. */
export function showAlone(p: any): boolean {
  if (!isShowableCreator(p)) return false;
  const c = toHomePick(p);
  return photoOk(c.picture) && !!String(c.category || "").trim() && /^[a-z][a-z .']{2,}$/i.test(c.name) && c.followers >= 500 && c.followers <= 5000000;
}
export function card(p: any, video = "") {
  const c = toHomePick(p);
  return { id: c.id, name: c.name.split(/\s+/).slice(0, 2).join(" ").slice(0, 22), followers: c.followers, category: String(c.category || "").split(/[,/]/)[0].trim().slice(0, 18), picture: c.picture, video: sampleVideo(video) };
}
const mix = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function setupUgcShowcase(router: any, deps: { supabase: any; privilegedSupabase: any; getDb: () => any; parseAuthUser: (req: any) => Promise<any>; logAdminAction?: any }) {
  const db = () => deps.privilegedSupabase || deps.supabase;
  let cache: { at: number; body: any } | null = null;
  const picks = async (): Promise<Record<string, any[]>> => { let v: any = null; try { v = await ephemeralGet(KEY); } catch { v = null; } return Object.fromEntries(TIERS.map((t) => [t, Array.isArray(v?.[t]) ? v[t] : []])); };
  const byIds = async (ids: string[]) => {
    if (!ids.length) return [];
    const c = db(); if (!c) return (deps.getDb().creator_profiles || []).filter((p: any) => ids.includes(p.user_id));
    const { data, error } = await readCreatorsLean(c, (q: any) => q.in("user_id", ids)); if (error) throw error; return data || [];
  };
  const pool = async (t: string) => {
    const [lo, hi] = TIER_RANGE[t]; const c = db();
    if (!c) return (deps.getDb().creator_profiles || []).filter((p: any) => { const f = Number(p.followers_instagram || 0); return f >= lo && f < hi; });
    const { data } = await readCreatorsLean(c, (q: any) => q.eq("profile_status", "approved").not("picture", "is", null).not("category", "is", null).gte("followers_instagram", lo).lt("followers_instagram", hi).order("updated_at", { ascending: false }).limit(60));
    return data || [];
  };
  const build = async () => {
    const sel = await picks(); const rows = await byIds([...new Set(TIERS.flatMap((t) => sel[t].map((x) => String(x.id))))]);
    const tiers: Record<string, any[]> = {}; const faces: string[] = [];
    for (const t of TIERS) {
      const auto = mix((await pool(t)).filter(showAlone)).map((p) => card(p));
      const chosen = sel[t].map((x) => { const p = rows.find((r: any) => String(r.user_id) === String(x.id)); return p && isShowableCreator(p) && photoOk(toHomePick(p).picture) ? card(p, x.video) : null; }).filter(Boolean) as any[];
      tiers[t] = chosen.length ? chosen : auto.slice(0, 8);
      faces.push(...chosen.map((c) => c.picture), ...auto.slice(0, 12).map((c) => c.picture));
    }
    return { faces: mix([...new Set(faces)]).slice(0, 30), tiers };
  };
  router.get("/ugc/showcase", async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!user) return res.status(401).json({ error: "Please log in." });
    try { if (!cache || Date.now() - cache.at > 10 * 60_000) cache = { at: Date.now(), body: await build() }; }
    catch (e: any) { logIgnored("ugc:showcase", e); if (!cache) return res.json({ faces: [], tiers: { basic: [], pro: [], premium: [] } }); }
    res.set("Cache-Control", "private, max-age=300"); return res.json(cache!.body);
  });
  // the left list in admin: people who may be shown in this tier (search by name, Instagram name or category)
  router.get("/admin/ugc/showcase/find", async (req: any, res: any) => {
    if (!isAdmin(await deps.parseAuthUser(req))) return res.status(403).json({ error: "Admin only" });
    const t = TIERS.includes(String(req.query.tier)) ? String(req.query.tier) : "basic"; const [lo, hi] = TIER_RANGE[t];
    const q = String(req.query.q || "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 40); const c = db();
    try {
      let rows: any[];
      if (!c) rows = (deps.getDb().creator_profiles || []).filter((p: any) => { const f = Number(p.followers_instagram || 0); return f >= (t === "basic" ? 0 : lo) && f < (t === "premium" ? Infinity : hi) && `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase()); });
      else {
        const { data, error } = await readCreatorsLean(c, (x: any) => {
          let y = x.eq("profile_status", "approved").not("picture", "is", null).order("followers_instagram", { ascending: false }).limit(60);
          if (t !== "basic") y = y.gte("followers_instagram", lo); if (t !== "premium") y = y.lt("followers_instagram", hi);
          return q ? y.or(`name.ilike.%${q}%,category.ilike.%${q}%`) : y;
        });
        if (error) throw error; rows = data || [];
      }
      return res.json({ items: rows.filter((p: any) => isShowableCreator(p) && photoOk(toHomePick(p).picture)).slice(0, 40).map((p: any) => card(p)) });
    } catch (e: any) { logIgnored("ugc:showcase-find", e); return res.status(503).json({ error: "Couldn't load creators. Try again." }); }
  });
  router.get("/admin/ugc/showcase", async (req: any, res: any) => {
    if (!isAdmin(await deps.parseAuthUser(req))) return res.status(403).json({ error: "Admin only" });
    const sel = await picks(); const rows = await byIds([...new Set(TIERS.flatMap((t) => sel[t].map((x) => String(x.id))))]).catch(() => []);
    return res.json({ tiers: Object.fromEntries(TIERS.map((t) => [t, sel[t].map((x) => { const p = rows.find((r: any) => String(r.user_id) === String(x.id)); return { ...(p ? card(p, x.video) : { id: x.id, name: "Creator not found", followers: 0, category: "", picture: "" }), video: x.video || "" }; })])) });
  });
  router.put("/admin/ugc/showcase", async (req: any, res: any) => {
    const user = await deps.parseAuthUser(req);
    if (!isAdmin(user)) return res.status(403).json({ error: "Admin only" });
    const out: Record<string, any[]> = {};
    for (const t of TIERS) {
      const list = Array.isArray(req.body?.tiers?.[t]) ? req.body.tiers[t].slice(0, 12) : []; const seen = new Set<string>(); out[t] = [];
      for (const x of list) {
        const id = String(x?.id || "").trim().slice(0, 80); if (!id || seen.has(id)) continue; seen.add(id);
        if (String(x?.video || "").trim() && !sampleVideo(x.video)) return res.status(400).json({ error: "Use a YouTube or Instagram link, or an uploaded video." });
        out[t].push({ id, video: sampleVideo(x?.video) });
      }
    }
    await ephemeralSet(KEY, out, TTL); cache = null;
    try { await deps.logAdminAction?.(user, "ugc_showcase", "settings", "ugc", { counts: TIERS.map((t) => out[t].length) }); } catch { /* log only */ }
    return res.json({ ok: true });
  });
}
