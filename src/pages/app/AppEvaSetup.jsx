import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import EvaBall from "../../components/evaHome/EvaBall";
import { GLASS_BG, GlassAura, FocusWords, glassField } from "../../components/evaHome/GlassPage";
import { questionsFor, EMAIL_RE, matchOptions, money, digits, creatorPayload, brandPayload, brandNiches, rankPicks, trustLines, realName, ALL_INDIA } from "../../lib/evaSetup";
import { lastPrecheck, clearPrecheck } from "../../lib/signupPrecheck";
import { useTopOnChange } from "../../components/signup/PhoneHead";
import SafetyLines from "../../components/signup/SafetyLines";
import { CodeBoxes } from "./AppContinue";
import { lastBrandIg, clearBrandIg } from "../../components/signup/BrandIgFirst";
import { saveCreatorProfileStep } from "../../api/onboarding";
import { saveRoleConsent } from "../../components/legal/TermsAgreeBox";
import { LEGAL_LINKS } from "../../lib/legal/legalContent";
import { PHOTO_STEP } from "../../lib/afterSignup";
import { ybHaptic } from "../../lib/haptics";
import HomeCampaignCard from "../../components/campaigns/mobile/HomeCampaignCard";

// v577 (Ravi, approved prototype "Eva onboarding"): right after a new account is made, Eva comes up, asks three quick
// things one at a time, saves them, and shows real campaigns (creators) or real creators (brands) from the app.
// Creators: city, niche, rate per reel → PATCH /creators/me. Brands: category, where, budget → POST /auth/onboard.
const TEST = import.meta.env.MODE === "test";
const wait = (ms) => new Promise((r) => setTimeout(r, TEST ? 0 : ms));
const safePath = (p, d) => (String(p || "").startsWith("/") && !String(p).startsWith("//") ? p : d);
const dark = "w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold flex items-center justify-center active:scale-[0.98] transition-transform disabled:opacity-40";
const later = "w-full min-h-[44px] text-[15px] font-semibold text-[#5F6672]";

const CSS = `
.vg{position:absolute;left:0;right:0;top:0;height:var(--vh);pointer-events:none}
.vg i{position:absolute;display:block}
.vg .a,.vg .b{left:0;right:0;bottom:-130px;height:280px;background-size:100% 100%;transform-origin:50% 54%}
.vg .a{background-image:url(/eva-home/glow1.webp);animation:vg-a 7s ease-in-out infinite}
.vg .b{background-image:url(/eva-home/glow2.webp);animation:vg-b 7s ease-in-out infinite}
.vg .c{display:none}
.vg .d{display:none}
@keyframes vg-a{0%,100%{opacity:1;transform:scaleY(1)}50%{opacity:.25;transform:scaleY(1.05)}}
@keyframes vg-b{0%,100%{opacity:.15;transform:scaleY(1.05)}50%{opacity:.95;transform:scaleY(1)}}
@media (prefers-reduced-motion:reduce){.vg i{animation:none!important}.vg .b{opacity:0}}
@keyframes es-sky{from{opacity:0;transform:translateY(-120px)}}
@keyframes es-rise{from{opacity:0;transform:translate3d(0,420px,0) scale(.7)}30%{opacity:1}to{opacity:1;transform:none}}
@keyframes es-pop{0%{opacity:0;transform:translateY(10px) scale(.6)}70%{opacity:1;transform:scale(1.05)}100%{transform:none}}
@keyframes es-card{from{opacity:0;transform:translateY(22px)}}
@keyframes es-dot{0%,60%,100%{opacity:.3}30%{opacity:1}}
.es-row{-webkit-tap-highlight-color:transparent}.es-row:active{background:rgba(124,58,237,.12)!important}
.es-x{scrollbar-width:none}.es-x::-webkit-scrollbar{display:none}
`;

const UP_TOP = "calc(max(var(--yb-flow-top, 0px), 6px) + 24px)"; // where she stands above a question
const MEET_TOP = "calc(var(--yb-vh, 100dvh) * .2)"; // where Eva stands on her page

/** The one Eva: she comes up in the middle; on Continue she goes to the top herself and stays there. */
function EvaSpot({ up }) {
  return (
    <>
    {/* the light behind her: a V that opens upward (Ravi, 22 Dec) */}
    <div aria-hidden="true" className="vg" data-testid="eva-beam" style={{ zIndex: 1, overflow: "visible", "--vh": `calc(${UP_TOP} + 34px)`, opacity: up ? 1 : 0, transition: up ? "opacity .8s .45s" : "none" }}><i className="a" /><i className="b" /><i className="c" /><i className="d" /></div>
    <div data-testid="eva-spot" data-up={up ? "1" : "0"} style={{ position: "absolute", left: "50%", top: 0, width: 216, height: 216, marginLeft: -108, zIndex: 3, pointerEvents: "none", transformOrigin: "50% 0", transform: up ? `translateY(${UP_TOP}) scale(.3)` : `translateY(${MEET_TOP})`, transition: "transform .85s cubic-bezier(.5,0,.15,1)", willChange: "transform" }}>
      <div style={{ animation: "es-rise 1.5s .3s cubic-bezier(.2,.9,.25,1.04) both" }}><EvaBall size={216} /></div>
    </div>
    </>
  );
}

const Sky = ({ out }) => <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: "72%", background: "linear-gradient(180deg, #6D28D9 0%, #8B5CF6 34%, #C4B5FD 62%, rgba(247,245,251,0) 100%)", animation: "es-sky 1s cubic-bezier(.2,.8,.2,1) both", opacity: out ? 0 : 1, transition: "opacity .7s", pointerEvents: "none" }} />;

function Meet({ role, first, brand, hasIg, count = 3, onGo }) {
  const [say, setSay] = useState(0);
  const [out, setOut] = useState(false);
  // felt with her: a long rising rumble while she comes up, then a light tick with each thing she says
  useEffect(() => { if (TEST) return undefined; const t = [setTimeout(() => ybHaptic("open"), 550), setTimeout(() => ybHaptic("tick"), 2000), setTimeout(() => ybHaptic("tick"), 4600)]; return () => t.forEach(clearTimeout); }, []);
  useEffect(() => { const a = setTimeout(() => setSay(1), TEST ? 0 : 2000), b = setTimeout(() => setSay(2), TEST ? 1 : 4600); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  const a = { color: "#4C1D95", fontWeight: 700, textDecoration: "underline" };
  const link = (href, t) => <a href={href} target="_blank" rel="noopener noreferrer" style={a}>{t}</a>;
  const go = () => { if (out) return; setOut(true); onGo(); };
  return (
    <div data-testid="eva-meet" className="relative z-[2] flex-1 flex flex-col" style={{ paddingTop: `calc(${MEET_TOP} - 34px)` }}>
      <div style={{ height: 42, display: "flex", alignItems: "flex-end", justifyContent: "center" }} aria-live="polite">
        {say > 0 && (
          <div key={say} style={{ position: "relative", marginRight: 70, padding: "9px 15px", borderRadius: 18, background: "#FFFFFF", color: "#4C1D95", fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", maxWidth: "76vw", boxShadow: "0 14px 30px -14px rgba(46,16,101,.6)", animation: "es-pop .55s cubic-bezier(.2,.9,.3,1.3) both" }}>
            {say === 1 ? `Hey${first ? ` ${first}` : ""}!` : role === "brand" ? "Let's find your creators." : "Let's finish your profile."}
            <span style={{ position: "absolute", right: 22, bottom: -5, width: 12, height: 12, background: "#FFFFFF", transform: "rotate(45deg)", borderRadius: 2 }} />
          </div>
        )}
      </div>
      <div aria-hidden="true" style={{ height: 208 }} />
      <div className="px-7 text-center">
        <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.02em] text-[#140B24]" style={{ animation: "gp-in .8s 1.6s both" }}>{role !== "brand" && first ? `Hi ${first}, I'm Eva` : "Hi, I'm Eva"}</h1>
        <p className="mt-2 mx-auto text-[15.5px] leading-[1.5] text-[#4E4560] max-w-[310px]" style={{ animation: "gp-in .8s 1.8s both" }}>{role === "brand" ? `${brand ? `${brand} is in. ` : ""}Just ${count} quick things to find your creators.` : `${hasIg ? "Your Instagram looks great. " : ""}Just ${count} quick things and you're in.`}</p>
      </div>
      <div className="mt-auto pt-5 px-5" style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))", animation: "gp-in .7s 1.5s both" }}>
        <button type="button" onClick={go} data-testid="eva-meet-go" className={dark}>Continue</button>
        <p className="mt-3 text-center text-[12px] leading-[1.5] text-[#5F6672]" data-testid="eva-terms">
          {role === "brand" ? "By tapping Continue, I confirm I'm 18 or older, can act for this business, and agree to the " : "By tapping Continue, I confirm I'm 14 or older and agree to the "}
          {link(LEGAL_LINKS.terms, "Terms")}, {link(LEGAL_LINKS.privacy, "Privacy Policy")} and {link(role === "brand" ? LEGAL_LINKS.brandTerms : LEGAL_LINKS.creatorTerms, role === "brand" ? "Brand Terms" : "Creator Terms")}.
        </p>
      </div>
    </div>
  );
}

/** v577 (Ravi): people who joined with a number are asked for an email; it is saved only after its code is right (it logs them
 *  in and gets receipts). "I'll add it later" shows only once the code was sent or something failed. The other way round —
 *  joined with email / Google — the number is a plain question, no code (see Ask, backend/phoneProof.ts). */
function AskEmail({ q, role, value, onSaved, onLater }) {
  const [v, setV] = useState(value || "");
  const [step, setStep] = useState("type"); // type | code
  const [code, setCode] = useState("");
  const [anim, setAnim] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [stuck, setStuck] = useState(false);
  const [left, setLeft] = useState(0);
  const [out, setOut] = useState(false);
  const input = useRef(null);
  useEffect(() => { if (step !== "type") return undefined; const t = setTimeout(() => input.current?.focus(), 350); return () => clearTimeout(t); }, [step]);
  useEffect(() => { if (left <= 0) return undefined; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  const clean = v.trim().toLowerCase();
  const ok = EMAIL_RE.test(clean);
  useTopOnChange(step);
  const fail = (e, d) => { ybHaptic("error"); setStuck(true); setErr(!e?.response ? "No internet right now. Please try again." : (typeof e.response.data?.detail === "string" && e.response.data.detail) || d); };
  const send = async (again) => {
    if (busy || !ok) return;
    setBusy(true); setErr("");
    try {
      await api.post("account/email/send-otp", { email: clean });
      setCode(""); setStep("code"); setLeft(30); ybHaptic(again ? "tick" : "ring");
    } catch (e) { fail(e, "We couldn't send the code. Please try again."); }
    setBusy(false);
  };
  const check = async (c) => {
    if (busy || c.length !== 6) return;
    setBusy(true); setErr(""); setAnim("scramble");
    try {
      await api.post("account/email/verify", { email: clean, otp: c });
      setAnim("ok"); ybHaptic("success");
      await wait(900); setOut(true); await wait(240);
      onSaved(clean);
    } catch (e) { setAnim("bad"); fail(e, "That code is not right. Please try again."); setTimeout(() => { setAnim(""); setCode(""); }, TEST ? 0 : 480); setBusy(false); }
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (step === "type") send(); else check(code); }} data-testid={`eva-q-${q.id}`} className="relative flex-1 min-h-0 flex flex-col px-5" style={{ opacity: out ? 0 : 1, transform: out ? "translateY(-12px)" : "none", transition: "opacity .24s, transform .24s" }}>
      <h2 className="m-0 text-center text-[25px] leading-[1.2] font-extrabold tracking-[-0.02em] text-[#140B24]"><FocusWords key={step} text={step === "type" ? q.title : "Enter the code:"} /></h2>
      <p key={`s${step}`} className="mt-2 text-center text-[14.5px] leading-[1.45] text-[#5F5873]" style={{ animation: "gp-in .5s .3s both" }}>
        {step === "type" ? q.sub : <>Sent to <b className="font-semibold text-[#140B24] break-all">{clean}</b>. <button type="button" onClick={() => { ybHaptic("tick"); setStep("type"); setErr(""); setCode(""); }} data-testid="eva-contact-change" className="min-h-[32px] font-bold text-[#7C3AED]">Change</button></>}
      </p>
      {step === "type" ? (
        <div className="mt-5 flex items-center h-[60px] shrink-0 rounded-[20px] px-[18px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={{ ...glassField, animation: "gp-in .5s .38s both" }}>
          <input ref={input} value={v} onChange={(e) => { setErr(""); setV(e.target.value.slice(0, 120)); }} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send" placeholder={q.placeholder} aria-label={q.title} data-testid="eva-q-input"
            className="flex-1 min-w-0 h-full bg-transparent text-[18px] font-semibold text-[#1A1625] outline-none placeholder:font-normal placeholder:text-[#7A768A]" />
        </div>
      ) : <div style={{ animation: "gp-in .5s .2s both" }}><CodeBoxes value={code} anim={anim} testId="eva-contact-code" onChange={(c) => { setCode(c); setErr(""); if (c.length === 6) check(c); }} /></div>}
      {err && <p role="alert" className="mt-3 text-center text-[13px] font-medium text-[#DC2626]">{err}</p>}
      {step === "code" && <SafetyLines where="mailcode" role={role} className="mt-6" />}
      {step === "type"
        ? <button type="submit" disabled={!ok || busy} data-haptic="tap" data-testid="eva-q-next" className={`${dark} mt-5`}>{busy ? "Sending…" : "Send code"}</button>
        : <button type="button" disabled={left > 0 || busy} onClick={() => send(true)} data-testid="eva-contact-resend" className="mt-4 self-center min-h-[44px] px-3 text-[14px] font-semibold text-[#7C3AED] disabled:text-[#6B6780]">{left > 0 ? `Resend code in ${left}s` : "Resend code"}</button>}
      {(step === "code" || stuck) && <button type="button" disabled={busy} onClick={() => { ybHaptic("tick"); onLater(); }} data-testid="eva-contact-later" className={later}>I'll add it later</button>}
    </form>
  );
}

function Ask({ q, value, first = false, onDone }) {
  const [v, setV] = useState(value || "");
  const [err, setErr] = useState("");
  const [out, setOut] = useState(false);
  const input = useRef(null);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), first ? 900 : 350); return () => clearTimeout(t); }, []);
  const rows = q.kind === "list" ? matchOptions(q.options, v) : [];
  const own = q.kind === "list" && v.trim().length >= 2 && !rows.some((r) => r.label.toLowerCase() === v.trim().toLowerCase());
  const finish = (x) => { if (out) return; ybHaptic("tick"); setV(x); setOut(true); input.current?.blur(); setTimeout(() => onDone(x), TEST ? 0 : 260); };
  const ok = q.kind === "money" ? Number(digits(v)) >= 100 : q.kind === "phone" ? /^[6-9]\d{9}$/.test(digits(v)) : v.trim().length >= 2;
  const submit = (e) => {
    e.preventDefault();
    if (q.kind === "list") { const t = v.trim().toLowerCase(); const hit = rows.find((r) => r.label.toLowerCase() === t) || (t ? rows[0] : null); if (hit) finish(hit.label); else if (own) finish(v.trim()); return; }
    if (!ok) { setErr(q.kind === "money" ? "Enter an amount of ₹100 or more." : q.kind === "phone" ? "Enter a valid 10-digit mobile number." : "Please type a name."); return; }
    finish(v.trim());
  };
  const change = (e) => { const t = e.target.value; setErr(""); setV(q.kind === "money" ? money(t) : q.kind === "phone" ? digits(t).slice(0, 10) : t.slice(0, q.max || 60)); };
  const typed = v.trim().length;
  return (
    <form noValidate onSubmit={submit} data-testid={`eva-q-${q.id}`} className="relative flex-1 min-h-0 flex flex-col px-5" style={{ opacity: out ? 0 : 1, transform: out ? "translateY(-12px)" : "none", transition: "opacity .24s, transform .24s" }}>
      <h2 className="m-0 text-center text-[25px] leading-[1.2] font-extrabold tracking-[-0.02em] text-[#140B24]"><FocusWords text={q.title} delay={first ? 0.45 : 0.05} /></h2>
      <p className="mt-2 text-center text-[14.5px] leading-[1.45] text-[#5F5873]" style={{ animation: `gp-in .5s ${first ? 0.75 : 0.3}s both` }}>{q.sub}</p>
      <div className="mt-5 flex items-center h-[60px] shrink-0 rounded-[20px] px-[18px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={{ ...glassField, animation: `gp-in .5s ${first ? 0.85 : 0.38}s both` }}>
        {q.kind === "money" && <span className="mr-1.5 text-[18px] text-[#5F6672]">₹</span>}
        {q.kind === "phone" && <span className="mr-2.5 pr-2.5 text-[17px] text-[#5F6672] border-r border-[#E5E2EE]">+91</span>}
        <input ref={input} value={v} onChange={change} placeholder={q.placeholder} aria-label={q.title} data-testid="eva-q-input" inputMode={q.kind === "money" || q.kind === "phone" ? "numeric" : "text"} enterKeyHint="next" autoComplete={q.kind === "phone" ? "tel-national" : "off"} autoCorrect="off" spellCheck={false}
          className="flex-1 min-w-0 h-full bg-transparent text-[18px] font-semibold text-[#1A1625] outline-none placeholder:font-normal placeholder:text-[#7A768A]" />
      </div>
      {err && <p role="alert" className="mt-2 text-center text-[13px] font-medium text-[#DC2626]">{err}</p>}
      {q.kind === "list" && (
        <div data-testid="eva-q-list" className="es-x mt-3 rounded-[22px] p-[5px]" style={{ flex: "0 1 auto", minHeight: 96, maxHeight: 420, overflowY: "auto", WebkitOverflowScrolling: "touch", ...glassField, animation: `gp-in .5s ${first ? 1 : 0.46}s both` }}>
          {rows.slice(0, 60).map((r, i) => {
            const start = typed && r.label.toLowerCase().startsWith(v.trim().toLowerCase()) ? typed : 0;
            return (
              <button type="button" key={r.label} onClick={() => finish(r.label)} data-testid="eva-q-option" className="es-row w-full min-h-[46px] px-[13px] rounded-2xl flex items-center gap-2.5 text-left text-[15.5px] font-semibold text-[#1A1625]" style={{ background: typed && i === 0 ? "rgba(124,58,237,.1)" : "transparent" }}>
                <span className="flex-1 min-w-0 truncate">{start ? <b className="font-extrabold text-[#7C3AED]">{r.label.slice(0, start)}</b> : null}{r.label.slice(start)}</span>
                {r.group && r.group !== r.label && <span className="shrink-0 text-[12.5px] font-semibold text-[#6B6780]">{r.group}</span>}
              </button>
            );
          })}
          {own && <button type="button" onClick={() => finish(v.trim())} data-testid="eva-q-own" className="es-row w-full min-h-[46px] px-[13px] rounded-2xl flex items-center gap-2.5 text-left text-[15.5px] font-semibold text-[#1A1625]"><span className="flex-1 min-w-0 truncate">Use “{v.trim()}”</span><span className="shrink-0 text-[12.5px] font-semibold text-[#6B6780]">My own</span></button>}
        </div>
      )}
      {q.kind === "money" && (
        <div className="mt-3.5 flex flex-wrap justify-center gap-2" style={{ animation: `gp-in .5s ${first ? 1 : 0.46}s both` }}>
          {q.chips.map((n) => <button type="button" key={n} onClick={() => finish(money(n))} data-testid="eva-q-chip" className="h-11 px-[18px] rounded-[22px] text-[15px] font-bold text-[#1A1625] active:scale-95 transition-transform" style={glassField}>₹{money(n)}</button>)}
        </div>
      )}
      {q.kind !== "list" && <button type="submit" disabled={!ok} data-testid="eva-q-next" className={`${dark} mt-5`}>Next</button>}
      <div className="shrink-0" style={{ height: 14 }} />
    </form>
  );
}

const Dots = () => <div className="mt-5 flex justify-center gap-1.5" aria-hidden="true">{[0, 0.15, 0.3].map((d) => <span key={d} style={{ width: 8, height: 8, borderRadius: 4, background: "#8B5CF6", animation: `es-dot 1s ${d}s infinite` }} />)}</div>;

function Say({ children, delay = 0 }) {
  return (
    <div className="flex items-end gap-2" style={{ animation: `es-card .5s ${delay}s both` }}>
      <span className="shrink-0 -mb-1 -ml-1"><EvaBall size={38} /></span>
      <div className="max-w-[290px] px-[15px] py-3 text-[15.5px] leading-[1.45] text-[#1A1625]" style={{ ...glassField, borderRadius: "20px 20px 20px 6px" }}>{children}</div>
    </div>
  );
}

/** One line at a time: it blurs out and the next one comes in. All lines share one cell, so the bubble never changes size. */
function TurnLines({ lines }) {
  const [k, setK] = useState(0);
  const n = lines.length;
  useEffect(() => { if (n < 2 || TEST) return undefined; const t = setInterval(() => setK((x) => (x + 1) % n), 3400); return () => clearInterval(t); }, [n]);
  return (
    <span className="grid mt-1" data-testid="eva-trust-lines">
      {lines.map((t, j) => <span key={t} aria-hidden={j !== k} style={{ gridArea: "1 / 1", fontWeight: 600, color: "#5B21B6", opacity: j === k ? 1 : 0, filter: j === k ? "blur(0)" : "blur(9px)", transform: j === k ? "none" : "translateY(4px)", transition: `opacity .55s ${j === k ? ".3s" : "0s"}, filter .55s ${j === k ? ".3s" : "0s"}, transform .55s ${j === k ? ".3s" : "0s"}` }}>{t}</span>)}
    </span>
  );
}

/** One big creator card. The list is what the admin ticks in Users → creator → "Show on home screen" (same as the home page). */
function CreatorCard({ c, i, onOpen }) {
  const [bad, setBad] = useState(false);
  return (
    <button type="button" data-haptic="tap" onClick={onOpen} data-testid="eva-feed-creator" aria-label={`Open ${c.name}'s profile`} className="relative shrink-0 p-0 overflow-hidden text-left active:scale-[0.98] transition-transform" style={{ width: "calc(var(--ch) * .75)", height: "var(--ch)", borderRadius: 24, background: "#16161B", scrollSnapAlign: "start", boxShadow: "0 22px 36px -20px rgba(46,16,101,.7)", animation: `es-card .5s ${0.3 + i * 0.09}s both` }}>
      {c.photo && !bad ? <img src={c.photo} alt="" loading={i < 3 ? "eager" : "lazy"} onError={() => setBad(true)} className="w-full h-full object-cover block" /> : <span className="flex w-full h-full items-center justify-center text-[44px] font-extrabold text-white/75">{String(c.name).replace(/^@/, "").slice(0, 1).toUpperCase()}</span>}
      <span className="absolute left-0 right-0 bottom-0 pt-[52px] px-3 pb-3" style={{ background: "linear-gradient(180deg, rgba(18,8,38,0) 0%, rgba(18,8,38,.55) 45%, rgba(18,8,38,.92) 100%)" }}>
        <span className="block text-[16px] leading-[1.2] font-extrabold tracking-[-0.01em] text-white truncate">{c.name}</span>
        {c.sub && <span className="block mt-0.5 text-[12px] text-white/80 truncate">{c.sub}</span>}
        {c.num && <span className="inline-flex items-baseline gap-1 mt-[7px] px-[9px] py-1 rounded-xl bg-white/20 text-white"><b className="text-[13px] font-extrabold">{c.num}</b><span className="text-[11px] text-white/90">{c.numLabel}</span></span>}
      </span>
    </button>
  );
}

export default function AppEvaSetup() {
  const navigate = useNavigate();
  const { user, loading, refreshUser, setUser } = useAuth() || {};
  const params = useMemo(() => { try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); } }, []);
  const then = safePath(params.get("then"), "/dashboard");
  const role = String(user?.role || "").toLowerCase() === "brand" ? "brand" : "creator";
  const [pre] = useState(() => ({ creator: lastPrecheck(24 * 3600 * 1000), brand: lastBrandIg() })); // read once: cleared after saving
  const ig = role === "brand" ? pre.brand : pre.creator;
  const [stage, setStage] = useState("meet"); // meet | ask | work | feed | failed
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState({});
  const [feed, setFeed] = useState(null);
  const [problem, setProblem] = useState("");
  const qs = useRef(null);
  if (!qs.current && user) qs.current = questionsFor(role, { user, pre: ig, brandName: role === "brand" ? user?.name : "", askPhone: import.meta.env.VITE_TARGET !== "ios" });

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate("/app", { replace: true }); return; }
    if (stage === "meet" && role === "brand" && (user.onboarded || user.onboarding_completed)) navigate("/dashboard", { replace: true });
  }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const who = role === "brand" ? realName(ig?.name) || realName(answers.company) || realName(user?.name) : (realName(ig?.name) || realName(user?.name)).split(/\s+/)[0] || "";
  const uid = user?.user_id || user?.id;

  /** The number of someone who joined with email / Google: a contact number, no code. */
  const savePhone = async (a) => {
    if (digits(user?.phone).length >= 10 || digits(a.phone).length < 10) return;
    try { await api.post("account/phone", { phone: digits(a.phone).slice(-10) }); } catch (e) {
      const d = e?.response?.data?.detail;
      if (e?.response?.status === 400 && typeof d === "string") { const x = new Error(d); x.ask = "phone"; throw x; }
      throw e;
    }
  };
  const saveCreator = async (a) => {
    await savePhone(a);
    await api.patch("creators/me", creatorPayload(a), { timeout: 20000 });
    const photo = ig?.photo_url, name = realName(ig?.name) || realName(user?.name);
    if (photo && name) { // the photo and name come from Instagram; the photo screen only opens when one is missing
      await saveCreatorProfileStep(uid, { full_name: name, name, photo });
      try { setUser?.((u) => ({ ...(u || user || {}), name, picture: photo })); } catch { /* fine */ }
      clearPrecheck();
    }
    try { window.dispatchEvent(new Event("ybex:data-changed")); } catch { /* fine */ }
  };
  const saveBrand = async (a) => {
    const data = brandPayload(a, { user, pre: ig, brandName: user?.name });
    await savePhone(a);
    await api.post("auth/onboard", { role: "brand", data });
    clearBrandIg();
    try { await refreshUser?.(); } catch { /* the next page reads it again */ }
  };
  const loadFeed = async (a) => {
    try {
      if (role === "brand") {
        const [{ searchCreators }, L, { parseCreatorQuery }] = await Promise.all([import("../../components/assist/brand/tools"), import("../../components/assist/brand/brandLogic"), import("../../components/assist/brand/brandLogic")]);
        const city = a.where && a.where !== ALL_INDIA ? a.where : "";
        const base = parseCreatorQuery ? parseCreatorQuery("") : {};
        const niches = brandNiches(a.category);
        let list = await searchCreators({ ...base, city, niches });
        let wide = false;
        if (!list.length && city) { list = await searchCreators({ ...base, city: "", niches }); wide = true; }
        const photo = (c) => c?.photo || c?.profile_photo_url || c?.picture || c?.avatar_url || "";
        const card = (o) => { const n = o.reach || o.followers; return { id: o.id, name: o.name, photo: o.photo, sub: [String(o.category || "").split(",")[0].trim(), o.city].filter(Boolean).join(" · "), num: n ? L.shortNum(n) : "", numLabel: o.reach ? "avg reach" : "followers" }; };
        // Ravi (22 Dec): the best creators are the ones the admin ticked for the home screen; the ones in this brand's niche come first
        const [{ data: hp }, { data: cv }] = await Promise.all(["creators/home-picks", "public/campaign-value"].map((u) => api.get(u).catch(() => ({ data: null }))));
        const trust = trustLines(cv);
        const fits = new Set(list.map((c) => String(L.cid(c))));
        const items = rankPicks(hp?.picks, fits).map((p) => card({ id: p.id, name: p.name, photo: p.picture, category: p.category, city: p.city, reach: Number(p.avg_reach) || 0, followers: Number(p.followers) || 0 }));
        if (items.length) return { total: list.length, wide, city, items: items.slice(0, 12), picked: true, trust };
        const sorted = [...list].sort((x, y) => Number(Boolean(photo(y))) - Number(Boolean(photo(x))) || L.reachOf(y) - L.reachOf(x));
        return { total: list.length, wide, city, trust, items: sorted.slice(0, 10).map((c) => card({ id: L.cid(c), name: L.nameOf(c), photo: photo(c), category: c.category, city: c.city, reach: L.reachOf(c), followers: L.followersOf(c) })) };
      }
      const { opportunities, clearCache } = await import("../../components/assist/creator/tools");
      clearCache?.();
      let { list } = await opportunities({ campaignsOnly: true });
      const mine = list.length > 0;
      if (!mine) ({ list } = await opportunities({ campaignsOnly: true, niches: "all" }));
      return { total: list.length, mine, items: list.filter((x) => !x.applied).slice(0, 8).map((x) => x.raw) };
    } catch { return { total: 0, items: [] }; }
  };
  const work = async (a) => {
    setStage("work"); setProblem("");
    const least = wait(1500);
    try { await (role === "brand" ? saveBrand(a) : saveCreator(a)); } catch (e) {
      if (e?.ask) { const k = qs.current.findIndex((q) => q.id === e.ask); if (k >= 0) { setI(k); setProblem(e.message); setStage("ask"); return; } }
      const d = e?.response?.data || {};
      setProblem(!e?.response ? "No internet right now. Your answers are still here." : (typeof d.detail === "string" && d.detail) || (typeof d.error === "string" && d.error.length < 120 && d.error) || "Something went wrong on our side.");
      setStage("failed"); return;
    }
    const f = await loadFeed(a);
    await least;
    setFeed(f); setStage("feed"); ybHaptic("success");
  };
  const answered = (v) => {
    const q = qs.current[i], a = { ...answers, [q.id]: v };
    setAnswers(a); setProblem("");
    if (i + 1 < qs.current.length) setI(i + 1); else work(a);
  };
  const leave = (to) => {
    const needPhoto = role === "creator" && !(ig?.photo_url && (realName(ig?.name) || realName(user?.name)));
    navigate(needPhoto ? `${PHOTO_STEP}?then=${encodeURIComponent(to)}` : to, { replace: true });
  };

  useTopOnChange(stage, i);
  if (loading || !user || !qs.current) return <div className="min-h-[100dvh]" style={{ background: GLASS_BG }} aria-busy="true" />;
  const q = qs.current[i];
  const cat = String(answers.category || "").toLowerCase();
  const page = (kids, scroll = false) => (
    <div data-gp="" data-testid="app-eva-setup" className="relative flex flex-col text-[#140B24]" style={{ height: scroll ? "auto" : "var(--yb-vh, 100dvh)", minHeight: "var(--yb-vh, 100dvh)", background: GLASS_BG, fontFamily: "'DM Sans', sans-serif", overflowX: "clip", maxWidth: 520, margin: "0 auto", boxSizing: "border-box", paddingBottom: stage === "ask" ? "var(--kb, 0px)" : 0 }}>
      <style>{CSS}</style>
      {kids}
    </div>
  );
  const meet = stage === "meet";
  return page(
    <>
      <GlassAura />
      <Sky out={!meet} />
      <EvaSpot up={!meet} />
      {meet ? <Meet role={role} first={role === "brand" ? "" : who} brand={role === "brand" ? who : ""} hasIg={Boolean(ig?.name)} count={qs.current?.length || 3} onGo={() => { ybHaptic("tap"); saveRoleConsent(role); setStage("ask"); if (!TEST) setTimeout(() => ybHaptic("tick"), 860); /* she lands at the top */ }} /> : (
      <div className="relative shrink-0" style={{ height: 106, marginTop: "max(var(--yb-flow-top, 0px), 6px)" }}>
        {stage === "ask" && i > 0 && <button type="button" aria-label="Back" data-testid="eva-q-back" onClick={() => { ybHaptic("tick"); setI(i - 1); }} className="absolute left-3 top-3 w-11 h-11 rounded-full flex items-center justify-center active:bg-black/5"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#140B24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg></button>}
      </div>)}
      {stage === "ask" && <>{problem && <p role="alert" className="relative mb-2 px-5 text-center text-[13px] font-medium text-[#DC2626]">{problem}</p>}{q.kind === "email"
        ? <AskEmail key={q.id} q={q} role={role} value={answers[q.id]} onSaved={(v) => { try { setUser?.((u) => ({ ...(u || user || {}), email: v })); } catch { /* read again later */ } answered(v); }} onLater={() => answered("")} />
        : <Ask key={q.id} q={q} first={i === 0} value={answers[q.id]} onDone={answered} />}</>}
      {stage === "work" && (
        <div className="relative flex-1 flex flex-col items-center justify-center px-6 pb-28" data-testid="eva-working" role="status">
          <h2 className="m-0 text-center text-[25px] leading-[1.2] font-extrabold tracking-[-0.02em]"><FocusWords text={role === "brand" ? `Finding creators for ${who || "you"}` : "Finding campaigns for you"} /></h2>
          <Dots />
        </div>
      )}
      {stage === "failed" && (
        <div className="relative flex-1 flex flex-col items-center justify-center px-5 pb-20" data-testid="eva-failed" role="alert">
          <h2 className="m-0 text-center text-[24px] font-extrabold tracking-[-0.02em]">That didn't save</h2>
          <p className="mt-2 mb-6 text-center text-[15px] text-[#5F5873]">{problem}</p>
          <button type="button" onClick={() => work(answers)} data-testid="eva-retry" className={dark}>Try again</button>
        </div>
      )}
      {stage === "feed" && feed && (
        <>
          <div className="relative flex-1 flex flex-col gap-3 px-4 pt-1 pb-[168px]" data-testid="eva-feed">
            {role === "brand" ? (
              <>
                <Say>{feed.total ? <>Good news! I found <b>{feed.total.toLocaleString("en-IN")}</b> {cat && !brandNiches(answers.category).length ? "" : `${cat} `}creators{feed.city ? (feed.wide ? " across India" : ` in ${feed.city}`) : ""} who fit {who || "your brand"}.</> : <>You're all set{who ? `, ${who}` : ""}. I'll keep looking for creators who fit.</>}</Say>
                {feed.picked && <p className="m-0 mt-1 -mb-1 pl-[46px] text-[13px] font-bold text-[#5B4B7A]" style={{ animation: "es-card .5s .2s both" }}>Top creators on Ybex</p>}
                {feed.items.length > 0 && <div data-testid="eva-feed-creators" className="es-x -mx-4 pl-[58px] pr-4 pt-0.5 pb-10 -mb-6 flex gap-3 overflow-x-auto" style={{ "--ch": "clamp(164px, calc(var(--yb-vh, 100dvh) * .265), 224px)", scrollSnapType: "x mandatory", scrollPadding: "0 16px 0 58px" }}>{feed.items.map((c, k) => <CreatorCard key={c.id} c={c} i={k} onOpen={() => leave(`/creator/${c.id}`)} />)}</div>}
                <Say delay={0.5}>Want me to plan a UGC video for {who || "your brand"}?<TurnLines lines={feed.trust || trustLines(null)} /></Say>
              </>
            ) : (
              <>
                <Say>{feed.items.length ? <>Congrats{who ? ` ${who}` : ""}! <b>{feed.total}</b> {feed.total === 1 ? "campaign is" : "campaigns are"} live{feed.mine ? ` for ${cat} creators` : " right now"}.</> : <>You're in{who ? `, ${who}` : ""}! No open campaign for {cat} creators today. I'll tell you when one opens.</>}</Say>
                {feed.items.length > 0 && <div className="es-x -mx-4 pl-[58px] pr-4 pt-1.5 pb-10 -mb-7 flex gap-3 overflow-x-auto" style={{ scrollSnapType: "x proximity", scrollPadding: "0 16px 0 58px" }}>{feed.items.map((c, k) => <div key={c.campaign_id || c.id} data-testid="eva-feed-campaign" className="shrink-0" style={{ width: 286, scrollSnapAlign: "start", animation: `es-card .45s ${0.3 + k * 0.08}s both` }}><HomeCampaignCard c={c} user={user} onOpen={() => leave(`/campaigns/${c.campaign_id || c.id}`)} /></div>)}</div>}
                {feed.items.length > 0 && <Say delay={0.5}>Want to see all of them and apply?</Say>}
              </>
            )}
          </div>
          <div className="fixed left-0 right-0 bottom-0 z-10 mx-auto px-5 pt-8" style={{ maxWidth: 520, paddingBottom: "max(14px, env(safe-area-inset-bottom))", background: "linear-gradient(180deg, rgba(247,245,251,0), #F7F5FB 34%)", animation: "gp-in .6s .6s both" }}>
            <button type="button" data-haptic="tap" data-testid="eva-end-yes" className={dark} onClick={() => leave(role === "brand" ? "/brand/ugc/post" : feed.items.length ? "/campaigns" : then)}>{role === "brand" ? "Yes, plan my video" : feed.items.length ? "Yes, show me" : "Go to Home"}</button>
            {(role === "brand" || feed.items.length > 0) && <button type="button" data-testid="eva-end-later" className={later} onClick={() => leave(role === "brand" ? "/dashboard" : then)}>Maybe later</button>}
          </div>
        </>
      )}
    </>, stage === "feed");
}
