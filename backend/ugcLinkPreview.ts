// UGC v2 (Ravi, 18 Dec): "Fill details from link" — the brand pastes a website / Amazon / Play Store / Instagram link
// and the brief form fills itself (name, photos, price, key points). New route, no database use.
// Safety: brands only, http(s) only, private / internal addresses refused (checked again after every redirect),
// 6 s timeout, first 1.5 MB of the page only.
import dns from "node:dns/promises";
import dnsCb from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { isBrandLike } from "./roleGuards";
import { readPage } from "./ugcAi"; // v589

const MAX_BYTES = 1.5 * 1024 * 1024;
const TIMEOUT_MS = 6000;

export function isPrivateIp(ip: string): boolean {
  // 20 Dec (QA): anything that isn't a plain address is treated as private
  if (!net.isIP(String(ip || ""))) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224 ||
      (a === 198 && (b === 18 || b === 19)) || (a === 192 && b === 0);
  }
  const v = ip.toLowerCase();
  if (v === "::1" || v === "::") return true;
  if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
  // IPv4 inside IPv6 (::ffff:7f00:1, ::ffff:127.0.0.1, 64:ff9b::a9fe:a9fe): any of these is refused
  if (v.startsWith("::") || v.startsWith("64:ff9b:") || v.startsWith("2002:") || v.startsWith("2001:0:") || v.startsWith("2001::")) return true;
  return false;
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { throw new Error("That doesn't look like a link."); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only website links work here.");
  if (u.username || u.password) throw new Error("That link can't be opened.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("That link can't be opened.");
  if (net.isIP(host)) throw new Error("That link can't be opened."); // 20 Dec: product pages have names, not bare IP addresses
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a: any) => isPrivateIp(a.address))) throw new Error("That link can't be opened.");
  return u;
}

// The connection itself uses this lookup, so the address we check is the address we connect to
// (closes the DNS-rebinding gap where a name answers "public" for the check and "internal" for the fetch).
export function pinnedLookup(hostname: string, opts: any, cb: any) {
  if (typeof opts === "function") { cb = opts; opts = {}; }
  dnsCb.lookup(hostname, { all: true }, (err: any, addrs: any[]) => {
    if (err) return cb(err);
    const list = (addrs || []).filter((a: any) => a && a.address);
    if (!list.length || list.some((a: any) => isPrivateIp(a.address))) return cb(Object.assign(new Error("That link can't be opened."), { code: "EBLOCKED" }));
    if (opts && opts.all) return cb(null, list);
    return cb(null, list[0].address, list[0].family);
  });
}

function getOnce(url: URL): Promise<{ status: number; location: string | null; body: string }> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "http:" ? http : https;
    const req = mod.request(url, {
      method: "GET", lookup: pinnedLookup as any, timeout: TIMEOUT_MS,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; YbexBot/1.0; +https://ybex.in)", Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-IN,en;q=0.9", "Accept-Encoding": "identity" },
    }, (res) => {
      const status = res.statusCode || 0;
      const location = (res.headers.location as string) || null;
      if (status >= 300 && status < 400) { res.resume(); return resolve({ status, location, body: "" }); }
      const chunks: Buffer[] = []; let got = 0;
      res.on("data", (c: Buffer) => { got += c.length; chunks.push(c); if (got >= MAX_BYTES) { res.destroy(); } });
      const done = () => resolve({ status, location, body: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString("utf8") });
      res.on("end", done); res.on("close", done); res.on("error", (e) => (got ? done() : reject(e)));
    });
    req.on("timeout", () => req.destroy(new Error("The page took too long to open.")));
    req.on("error", (e: any) => reject(e?.code === "EBLOCKED" ? new Error("That link can't be opened.") : e));
    req.end();
  });
}

async function fetchPage(raw: string): Promise<{ html: string; url: URL }> {
  let url = await assertPublicUrl(raw);
  for (let hop = 0; hop < 4; hop++) {
    const r = await getOnce(url);
    if (r.status >= 300 && r.status < 400 && r.location) {
      url = await assertPublicUrl(new URL(r.location, url).toString());
      continue;
    }
    if (r.status < 200 || r.status >= 300) throw new Error("The page didn't open.");
    return { html: r.body, url };
  }
  throw new Error("Too many redirects.");
}

const decode = (s: string) => String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
function meta(html: string, key: string): string {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0] || "";
  return decode(tag.match(/content=["']([^"']*)["']/i)?.[1] || "");
}

export type LinkProduct = { type: string; name: string; cat: string; price: string; photos: string[]; benefits: string[]; site: string; description: string };

/** v589 (Ravi: "poora naam + tagline copy kar liya, sirf pehla word le"): "Ybex | Find Influencers & Get Brand Deals — 0% Fee" → "Ybex". */
export function shortName(raw: string, o: { site?: string; home?: boolean; host?: string } = {}): string {
  const parts = String(raw || "").split(/\s*[|·•–—]\s*|\s+-\s+|:\s+/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return "";
  const key = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const root = key(String(o.host || "").split(".")[0]);
  if (o.home) { const site = String(o.site || "").split(/\s*[|·•–—:]\s*/)[0].trim(); if (site && site.length <= 40) return site; const own = root && parts.find((x) => key(x) === root || (key(x).length > 2 && root.startsWith(key(x)))); if (own) return own; }
  // a product page: the product comes first, the shop's name after it
  const first = parts[0].replace(/^buy\s+/i, "").replace(/\s+online\b.*$/i, "");
  return (first.length > 60 ? first.split(/[,(]/)[0].trim().slice(0, 60) : first).trim();
}
/** What a person can read on the page (for the AI step). */
export function pageText(html: string): string {
  const body = html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
  return [decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || ""), meta(html, "description") || meta(html, "og:description"), decode(body)].filter(Boolean).join("\n").slice(0, 6000);
}

export function parseProduct(html: string, url: URL): LinkProduct {
  const host = url.hostname.replace(/^www\./, "");
  const out: LinkProduct = { type: "physical", name: "", cat: "", price: "", photos: [], benefits: [], site: host, description: "" };
  // JSON-LD Product / SoftwareApplication / LocalBusiness
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: any; try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const list: any[] = Array.isArray(data) ? data : data?.["@graph"] ? data["@graph"] : [data];
    for (const d of list) {
      const t = String(Array.isArray(d?.["@type"]) ? d["@type"].join(",") : d?.["@type"] || "");
      if (/Product|SoftwareApplication|MobileApplication|Restaurant|LocalBusiness|Store|Cafe/i.test(t)) {
        out.name = out.name || decode(d.name || "");
        out.description = out.description || decode(d.description || "");
        const img = Array.isArray(d.image) ? d.image : d.image ? [d.image] : [];
        for (const i of img) { const src = typeof i === "string" ? i : i?.url; if (src && out.photos.length < 3) out.photos.push(String(src)); }
        const offer = Array.isArray(d.offers) ? d.offers[0] : d.offers;
        const p = offer?.price ?? offer?.lowPrice;
        if (p != null && !out.price) out.price = String(Math.round(Number(p)) || "");
        if (/Software|MobileApplication/i.test(t)) out.type = "app";
        if (/Restaurant|LocalBusiness|Store|Cafe/i.test(t)) out.type = "shop";
        if (d.category && !out.cat) out.cat = decode(String(d.category)).split(/[>/]/)[0].trim();
      }
    }
  }
  out.name = out.name || meta(html, "og:title") || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || "");
  const site = meta(html, "og:site_name") || meta(html, "application-name");
  out.name = shortName(out.name, { site, home: url.pathname.replace(/\/+$/, "") === "", host }); // v589
  out.name = out.name.replace(/\s*[|–-]\s*(Amazon\.in|Buy Online.*|Online Shopping.*|Apps on Google Play|on the App Store)$/i, "").slice(0, 90);
  out.description = (out.description || meta(html, "og:description") || meta(html, "description")).slice(0, 400);
  const ogImg = meta(html, "og:image") || meta(html, "og:image:secure_url") || meta(html, "twitter:image");
  if (ogImg && !out.photos.includes(ogImg)) out.photos.unshift(ogImg);
  out.photos = out.photos.map((p) => { try { return new URL(p, url).toString(); } catch { return ""; } }).filter((p) => /^https:\/\//.test(p)).slice(0, 3);
  const price = meta(html, "product:price:amount") || meta(html, "og:price:amount");
  if (!out.price && price) out.price = String(Math.round(Number(price.replace(/[^\d.]/g, ""))) || "");
  // v589: a brand's own home page that sends people to its app in the stores is an app
  if (out.type === "physical" && !out.price && url.pathname.replace(/\/+$/, "") === "" && /play\.google\.com\/store\/apps\/details|apps\.apple\.com\/[^"']*\/app\/|"@type"\s*:\s*"(?:Software|Web|Mobile)Application"/i.test(html)) { out.type = "app"; out.cat = out.cat || "Technology"; }
  if (/play\.google\.com|apps\.apple\.com/.test(host)) { out.type = "app"; out.price = out.price && out.price !== "0" ? "paid" : "free"; out.cat = out.cat || "Technology"; }
  // two short key points from the description
  out.benefits = out.description.split(/(?<=[.!])\s+|\s[·|•]\s/).map((x) => x.replace(/[.!]$/, "").trim()).filter((x) => x.length >= 8 && x.length <= 70).slice(0, 2);
  return out;
}

export function setupUgcLinkPreviewRoutes(router: any, deps: { parseAuthUser: (req: any) => Promise<any> }) {
  router.post("/ugc/link-preview", async (req: any, res: any) => {
    const user: any = await deps.parseAuthUser(req);
    if (!user) return res.status(401).json({ ok: false, error: "Please log in." });
    if (!isBrandLike(user.role) && String(user.role || "").toLowerCase() !== "admin") return res.status(403).json({ ok: false, error: "Only brands can use this." });
    const raw = String(req.body?.url || "").trim().slice(0, 600);
    if (!raw) return res.status(400).json({ ok: false, error: "Paste a link first." });
    try {
      const { html, url } = await fetchPage(raw);
      const product = parseProduct(html, url);
      // v589: AI reads the same page and fills what the page's tags didn't say (kind, category, price, key points)
      const ai = await readPage(`${pageText(html)}${product.type === "app" ? "\n(This page is about an app.)" : ""}`, url.toString()).catch(() => null);
      if (ai) {
        const store = /play\.google\.com|apps\.apple\.com/.test(url.hostname);
        if (ai.type && !store && !product.price) product.type = ai.type;
        if (ai.name && ai.name.length >= 2) product.name = ai.name;
        product.cat = ai.cat || product.cat;
        if (!product.price) product.price = product.type === ai.type ? ai.price : "";
        if (ai.benefits.length) product.benefits = ai.benefits;
      }
      if (product.type === "app" ? /^\d/.test(product.price) : product.price && !/^\d/.test(product.price)) product.price = product.type === "app" ? "paid" : "";
      if (!product.name) return res.json({ ok: false, error: "We couldn't read that page. Type the details instead." });
      return res.json({ ok: true, product: { ...product, link: url.toString() } });
    } catch (e: any) {
      const msg = String(e?.message || "");
      return res.json({ ok: false, error: /link|open|redirect|page/i.test(msg) && msg.length < 80 ? msg : "We couldn't read that page. Type the details instead." });
    }
  });
}
