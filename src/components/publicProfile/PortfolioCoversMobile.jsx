import React, { useState } from "react";
import { Play, Heart, ArrowUpDown } from "lucide-react";
import { shortCount } from "./PhotoLedHeaderMobile";
import { EntryRibbon } from "../challenge/ChallengeUi"; // v367
import { ENTRIES_CLOSE_AT } from "../../lib/diwaliChallenge";
import { openInSheet } from "../../lib/native"; // v487
import { mediaHref } from "../../lib/mediaUrl"; // v487

// v415: the Diwali "Entry" ribbon only while the challenge is open — after that a brand viewing the profile
// shouldn't see festive badges on old work. Pure.
export function showChallengeRibbon(now = Date.now()) {
  return now <= ENTRIES_CLOSE_AT;
}

// v363 (Ravi: "portfolio ke pages mein preview nahi dikh raha"): on the phone public profile, portfolio items that
// carry a saved cover (portfolio item JSON {cover, brand_name, views, likes, source}) show as a cover grid, grouped
// under a brand pill. Items without a cover are left to the old link cards (the caller renders them).

/** Items with a cover, grouped by brand (no brand → "Other work"), biggest group first. Pure. */
export function groupCoversByBrand(items = []) {
  const groups = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it !== "object" || !it.cover) continue;
    const brand = String(it.brand_name || it.brand || "").replace(/^@/, "").trim();
    const key = brand.toLowerCase() || "__other";
    if (!groups.has(key)) groups.set(key, { brand: brand || "Other work", items: [] });
    groups.get(key).items.push(it);
  }
  return [...groups.values()].sort((a, b) => (a.brand === "Other work") - (b.brand === "Other work") || b.items.length - a.items.length);
}

// v451 (Ravi's BRD §14): one grid for all brands — "12 videos · 10 brands" + "Most viewed", one row of brand filter
// chips, then a 3-column grid of 3:4 tiles (brand initial top-left, ▶ views at the bottom), most viewed first.
// v487 (Ravi: "video pe click karne pe supabase wala browser khulta hai — privacy nahi"): an uploaded video file now
// plays inside Ybex (full screen, no download button, through the access-checked media link); only Instagram /
// YouTube / other site links open outside — with one tap.
export function isUploadedVideo(url) {
  const u = String(url || "");
  if (/instagram\.com|youtu\.?be|facebook\.com|tiktok\.com|drive\.google|dropbox\.com/i.test(u)) return false;
  return /\.(mp4|mov|m4v|webm|3gp)(\?|$)/i.test(u) || /supabase\.co\/storage\//i.test(u) || /\/api\/media\?/.test(u);
}
export function InAppPlayer({ src, onClose }) {
  React.useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Video" data-testid="work-player" onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(0,0,0,.94)", display: "flex", alignItems: "center", justifyContent: "center", padding: "calc(env(safe-area-inset-top,0px) + 52px) 12px calc(env(safe-area-inset-bottom,0px) + 16px)" }}>
      <button type="button" onClick={onClose} aria-label="Close" style={{ position: "absolute", top: "calc(env(safe-area-inset-top,0px) + 10px)", right: 12, width: 40, height: 40, borderRadius: 20, border: "none", background: "rgba(255,255,255,.16)", color: "#fff", fontSize: 22, cursor: "pointer" }}>×</button>
      <video src={src} controls autoPlay playsInline controlsList="nodownload noremoteplayback" disablePictureInPicture onContextMenu={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 14, background: "#000" }} />
    </div>
  );
}
const brandOf = (it) => String(it.brand_name || it.brand || "").replace(/^@/, "").trim();
const linkOf = (it) => it.content_url || it.url || it.link || "";
const dateOf = (it) => Date.parse(it.posted_at || it.published_at || it.timestamp || it.taken_at || it.date || "") || 0;
const titleOf = (it) => { const s = String(it.title || it.caption || "").replace(/\s+/g, " ").trim(); return s && s.toLowerCase() !== brandOf(it).toLowerCase() ? s : ""; };

// v590 (Ravi: "ye niche works acche se nahi dikh raha"; prototype 24 Dec): big photo tiles, the most viewed one across the
// full width, views written large, brand name in words. Work without a photo gets a soft tile with its title, same grid.
function Tile({ it, big }) {
  const [broken, setBroken] = useState(false);
  const [playing, setPlaying] = useState(false);
  const url = linkOf(it), brand = brandOf(it), title = titleOf(it), photo = it.cover && !broken, views = Number(it.views) || 0, at = dateOf(it);
  const Tag = url ? "a" : "div";
  const onOpen = (e) => {
    if (!url) return;
    e.preventDefault();
    if (isUploadedVideo(url)) setPlaying(true);
    else openInSheet(url);
  };
  return (
    <div className={big ? "col-span-2" : ""}>
      {playing && <InAppPlayer src={mediaHref(url)} onClose={() => setPlaying(false)} />}
      <Tag {...(url ? { href: url, rel: "noopener noreferrer", onClick: onOpen } : {})} className="block active:scale-[.98] transition-transform" style={{ color: "inherit", textDecoration: "none" }} data-testid="work-tile" aria-label={title || brand || "Reel"}>
        <span className={`relative block overflow-hidden ${big ? (photo ? "aspect-[4/3] rounded-[22px]" : "aspect-[16/9] rounded-[22px]") : "aspect-[4/5] rounded-[18px]"}`} style={{ background: photo ? "#E9E2FA" : "linear-gradient(165deg,#F3ECFF,#DCCBFB)" }}>
          {photo && <img src={it.cover} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: "50% 25%" }} />}
          {photo && <span className="absolute inset-0" style={{ background: "linear-gradient(180deg,rgba(10,10,14,0) 55%,rgba(10,10,14,.72))" }} />}
          {brand && <span className="absolute top-2.5 left-2.5 max-w-[80%] truncate h-[26px] px-2.5 rounded-full bg-white text-[12px] font-bold text-[#0A0A0A] leading-[26px]">{brand}</span>}
          {showChallengeRibbon() && <EntryRibbon item={it} className="absolute top-2.5 right-2.5" />}
          {!photo && <span className="absolute left-3.5 right-3.5 top-[46px] line-clamp-4 text-[16px] leading-[1.25] font-bold tracking-[-.3px] text-[#3B1482]">{title || "Watch the reel"}</span>}
          {(views > 0 || Number(it.likes) > 0 || url) && <span className={`absolute left-3 bottom-2.5 inline-flex items-center gap-1.5 font-bold leading-none ${photo ? "text-white" : "text-[#3B1482]"}`} style={{ fontSize: big ? 26 : 16 }}>
            {views > 0 || !(Number(it.likes) > 0) ? <Play size={big ? 19 : 13} fill="currentColor" /> : <Heart size={big ? 19 : 13} fill="currentColor" />}
            {views > 0 ? <>{shortCount(views)}{it.source === "upload" ? "*" : ""} <em className="not-italic text-[13px] font-medium opacity-90">views</em></> : Number(it.likes) > 0 ? <>{shortCount(it.likes)} <em className="not-italic text-[13px] font-medium opacity-90">likes</em></> : <em className="not-italic text-[13px] font-semibold">Watch</em>}
          </span>}
        </span>
        {photo && title && <span className="mt-2 line-clamp-2 text-[14px] leading-[1.3] font-semibold text-[#0A0A0A]">{title}</span>}
        {at > 0 && <span className="mt-0.5 block text-[12.5px] text-[#5F6672]">{new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
      </Tag>
    </div>
  );
}

export default function PortfolioCoversMobile({ items, all: everything = false }) {
  const [brand, setBrand] = useState("");
  const [newest, setNewest] = useState(false);
  const all = (Array.isArray(items) ? items : []).filter((it) => it && typeof it === "object" && (it.cover || (everything && (linkOf(it) || it.title))));
  if (!all.length) return null;
  const nameOf = (it) => brandOf(it) || "Other";
  const counts = new Map();
  for (const it of all) counts.set(nameOf(it), (counts.get(nameOf(it)) || 0) + 1);
  const brands = [...counts.entries()].sort((a, b) => (a[0] === "Other") - (b[0] === "Other") || b[1] - a[1]);
  const realBrands = brands.filter(([b]) => b !== "Other").length;
  const dated = all.filter((it) => dateOf(it)).length > 1;
  const byViews = (a, b) => (Number(b.views) || 0) - (Number(a.views) || 0) || Boolean(b.cover) - Boolean(a.cover);
  const shown = all.filter((it) => !brand || nameOf(it) === brand).sort((a, b) => (newest ? dateOf(b) - dateOf(a) || byViews(a, b) : byViews(a, b)));
  const total = all.reduce((s, it) => s + (Number(it.views) || 0), 0);
  const selfReported = all.some((it) => it?.source === "upload" && Number(it?.views) > 0);
  const chip = (on) => `h-9 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap border ${on ? "bg-[#0A0A0A] text-white border-[#0A0A0A]" : "bg-white text-[#0A0A0A] border-[#ECECF0]"}`;
  return (
    <div data-testid="public-portfolio-covers">
      <div className="flex items-center justify-between">
        <span><b className="block text-[17px] font-bold tracking-[-.3px] text-[#0A0A0A]">{all.length} video{all.length === 1 ? "" : "s"}{realBrands ? ` · ${realBrands} brand${realBrands === 1 ? "" : "s"}` : ""}</b>{total > 0 && <small className="block text-[13px] text-[#5F6672]">{shortCount(total)} total views</small>}</span>
        {dated && all.length > 2 ? <button type="button" onClick={() => setNewest(!newest)} data-testid="work-sort" className="h-11 flex items-center gap-1 text-[13.5px] font-semibold text-[#7C3AED]">{newest ? "Newest" : "Most viewed"}<ArrowUpDown size={15} /></button> : total > 0 && all.length > 1 && <span className="text-[13px] font-semibold text-[#5F6672]">Most viewed</span>}
      </div>
      {brands.length > 1 && (
        <div className="mt-2.5 -mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar" data-testid="work-brand-chips">
          <button type="button" className={chip(!brand)} onClick={() => setBrand("")}>All {all.length}</button>
          {brands.map(([b, n]) => <button key={b} type="button" className={chip(brand === b)} onClick={() => setBrand(b)}>{b} {n}</button>)}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-[18px]">
        {shown.map((it, i) => <Tile key={`${it.id || linkOf(it) || i}-${i}`} it={it} big={i === 0 && shown.length !== 2} />)}
      </div>
      {selfReported && <p className="mt-3 text-[12px] font-medium text-[#5F6672]">* views on uploaded videos are self-reported</p>}
    </div>
  );
}
