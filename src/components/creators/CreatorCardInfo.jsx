import React, { useLayoutEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

// v585 (Ravi, approved prototype 23 Dec 2026): the text on an Explore creator card, laptop and phone.
// Average reach always stands at the bottom right. The rest follows what the creator has filled in:
//   full    followers + category / city     name normal
//   pair    followers + reach only          bigger name, two matching numbers below
//   one     followers only                  bigger name, bigger followers
//   tagged  category / city, no followers   bigger name
//   side    reach only                      big name beside the reach, up to 2 lines
//   solo    nothing else                    biggest name, up to 2 lines
export function cardKind({ followers, tag, city, reach }) {
  const row = Boolean(tag || city);
  if (followers) return row ? "full" : reach ? "pair" : "one";
  return row ? "tagged" : reach ? "side" : "solo";
}

export const NAME_LIMIT = 18;
const NARROW = 230; // same width as the @container rule in index.css
const SIZE = { full: [18, 15], tagged: [21, 17], pair: [22, 18], one: [24, 19.5], side: [29, 23], solo: [37, 30] };
const MIN = [16, 13.5];

const trimEnd = (s) => s.replace(/[\s._|,&-]+$/, "");
/** At most 18 letters, then two dots. A tail such as "| Actor and Model" goes first. */
export function capName(name) {
  const letters = [...String(name || "").trim().replace(/\s+/g, " ")];
  if (letters.length <= NAME_LIMIT) return letters.join("");
  let s = letters.slice(0, NAME_LIMIT).join("");
  const tail = s.search(/\s*[|•(/,]/);
  if (tail > 3) s = s.slice(0, tail);
  return `${trimEnd(s)}..`;
}

/** A creator without a name shows the username. */
export function cardName(c) {
  const name = String(c?.full_name || c?.name || "").trim();
  if (name) return name;
  const h = String(c?.username || c?.instagram_handle || c?.instagram || c?.handle || "").trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?].*$/, "").replace(/^@/, "");
  return h ? `@${h}` : "Creator";
}

let ctx;
function textWidth(text, size) {
  if (ctx === undefined) { try { ctx = document.createElement("canvas").getContext("2d"); } catch { ctx = null; } }
  if (!ctx?.measureText) return text.length * size * 0.56;
  ctx.font = `700 ${size}px "DM Sans", sans-serif`;
  return ctx.measureText(text).width * 1.02 - text.length * size * 0.025; // letter-spacing −.025em, 2% spare
}
function fits(text, size, width, lines, measure) {
  if (lines === 1) return measure(text, size) <= width;
  let row = "", used = 1;
  for (const word of text.split(" ")) {
    if (measure(word, size) > width) return false;
    const next = row ? `${row} ${word}` : word;
    if (measure(next, size) <= width) row = next;
    else { used += 1; row = word; if (used > lines) return false; }
  }
  return true;
}
/** Biggest size that fits; when even the smallest doesn't, letters go and two dots stay. Pure when `measure` is given. */
export function fitName({ name, kind, cardWidth, reach = "", measure = textWidth }) {
  const n = cardWidth <= NARROW ? 1 : 0;
  let width = cardWidth - (n ? 22 : 36) - 2;
  if (kind === "side") width -= Math.max(measure(reach, n ? 17.5 : 21), n ? 46 : 62) + (n ? 6 : 12);
  const lines = kind === "side" || kind === "solo" ? 2 : 1;
  let size = SIZE[kind][n], text = capName(name);
  while (size > MIN[n] && !fits(text, size, width, lines, measure)) size -= 0.5;
  let letters = [...text.replace(/\.\.$/, "")];
  while (letters.length > 4 && !fits(text, size, width, lines, measure)) { letters.pop(); text = `${trimEnd(letters.join(""))}..`; }
  return { text, size };
}

// One observer for every card on the page.
const watchers = new WeakMap();
let observer;
function watchWidth(el, cb) {
  if (typeof ResizeObserver === "undefined") return () => {};
  if (!observer) observer = new ResizeObserver((list) => list.forEach((e) => watchers.get(e.target)?.(e.contentRect.width)));
  watchers.set(el, cb); observer.observe(el);
  return () => { watchers.delete(el); observer.unobserve(el); };
}

const Num = ({ value, label, left, testid }) => (
  <span className={`yb-cc-num${left ? " is-left" : ""}`} data-testid={testid}><b>{value}</b><small>{label}</small></span>
);

/** `followers` and `reach` are ready-made texts ("89.9K") or "" when unknown. The parent is the card (position: relative). */
export default function CreatorCardInfo({ name, followers = "", tag = "", city = "", reach = "", badge = null, heading: H = "div" }) {
  const box = useRef(null);
  const [cardWidth, setCardWidth] = useState(0);
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const card = box.current?.parentElement;
    if (!card) return undefined;
    const set = (w) => { const r = Math.round(w); if (r > 0) setCardWidth(r); };
    set(card.clientWidth);
    let on = true;
    try { if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if (on) redraw(1); }); } catch { /* old browser */ }
    const stop = watchWidth(card, set);
    return () => { on = false; stop(); };
  }, []);
  const kind = cardKind({ followers, tag, city, reach });
  const { text, size } = fitName({ name, kind, cardWidth: cardWidth || 175, reach });
  const stats = kind === "pair" ? null : (followers || tag || city) && (
    <div className="yb-cc-stats">
      {followers && <div className="yb-cc-fol"><b>{followers}</b> Followers</div>}
      {(tag || city) && (
        <div className="yb-cc-tags">
          {tag && <em>{tag}</em>}
          {city && <span><MapPin size={11} className="shrink-0" aria-hidden="true" /><u>{city}</u></span>}
        </div>
      )}
    </div>
  );
  return (
    <div ref={box} className={`yb-cc is-${kind}`} data-testid="creator-card-info" data-kind={kind}>
      {badge && <div className="yb-cc-badge">{badge}</div>}
      <H className="yb-cc-name" style={{ fontSize: size }} title={name}>{text}</H>
      {kind === "pair" && <Num value={followers} label="Followers" left />}
      {stats}
      {reach && <Num value={reach} label="Avg reach" testid="creator-card-reach" />}
    </div>
  );
}
