import React, { useEffect, useRef, useState } from "react";
import { ybHaptic } from "../../lib/haptics";
import SocialLogo from "../common/SocialLogo";
import ButtonSpinner from "../common/ButtonSpinner";
import { checkInstagram, cleanIgUsername, IG_USERNAME_RE } from "../../lib/signupPrecheck";
import IgProfileCard from "./IgProfileCard";
import { igHandleProblem } from "../../lib/brandSignup";
import { TrustArch, glassField } from "../evaHome/GlassPage";

// v577 (Ravi, approved prototype): a new brand first gives its Instagram page — the logo and name come from there, Eva
// asks the rest after the code. No follower minimum for brands. Kept on this device until the sign-up is finished.
const KEY = "ybex_brand_ig_precheck";
export function rememberBrandIg(r) { try { window.localStorage.setItem(KEY, JSON.stringify({ ...r, at: Date.now() })); } catch { /* private mode */ } }
export function lastBrandIg(maxAgeMs = 24 * 3600 * 1000) {
  try { const r = JSON.parse(window.localStorage.getItem(KEY) || "null"); return r && r.username && Date.now() - Number(r.at || 0) < maxAgeMs ? r : null; } catch { return null; }
}
export function clearBrandIg() { try { window.localStorage.removeItem(KEY); } catch { /* ignore */ } }

export default function BrandIgFirst({ initial = "", onPass, onLogin, footer = null }) {
  const [raw, setRaw] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const input = useRef(null), seq = useRef(0);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), 250); return () => clearTimeout(t); }, []);
  const problem = igHandleProblem(raw);
  const username = problem ? "" : cleanIgUsername(raw);
  const valid = IG_USERNAME_RE.test(username);
  const fresh = res && res.username === username ? res : null;
  const seen = fresh && (fresh.state === "ok" || fresh.state === "low"); // "low" is the creators' minimum, not for brands
  const missing = fresh?.state === "unverified";
  const run = async (name) => {
    const my = ++seq.current;
    setBusy(true); setErr("");
    const r = await checkInstagram(name);
    if (my !== seq.current) return null;
    setBusy(false); setRes(r);
    ybHaptic(r.state === "ok" || r.state === "low" ? "tap" : r.state === "unknown" ? "tick" : "error");
    return r;
  };
  useEffect(() => {
    if (!valid) { seq.current++; setBusy(false); return undefined; }
    if (fresh) return undefined;
    const t = setTimeout(() => { run(username); }, 900);
    return () => clearTimeout(t);
  }, [username]); // eslint-disable-line react-hooks/exhaustive-deps
  const pass = (r) => { rememberBrandIg({ username: r.username, name: r.name || "", photo_url: r.photo_url || "", followers: r.followers ?? null, bio: r.bio || "" }); onPass?.(r); };
  const submit = async (e) => {
    e?.preventDefault?.();
    if (problem) { setErr(problem); return; }
    if (!valid) { setErr("Enter your brand's Instagram username."); return; }
    if (busy) return;
    const r = fresh || await run(username);
    if (r && r.state !== "unverified" && r.state !== "invalid") pass(r);
  };
  return (
    <form noValidate onSubmit={submit} data-testid="brand-ig-first" className="flex-1 flex flex-col">
      <div className="mt-2"><TrustArch /></div>
      <h1 className="mt-5 text-center text-[26px] font-extrabold tracking-[-0.02em] leading-[1.2] text-[#140B24]">What's your brand's Instagram?</h1>
      <p className="mt-2 text-center text-[14.5px] text-[#5F5873]">Just your username. No password needed.</p>
      <div className="mt-5 flex items-center h-[60px] rounded-[20px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={glassField}>
        <span className="pl-4 pr-1 flex"><SocialLogo platform="instagram" size={22} variant="color" /></span>
        <input ref={input} value={raw} onChange={(e) => { setRaw(e.target.value.slice(0, 80)); setErr(""); }} enterKeyHint="go" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="yourbrand" aria-label="Your brand's Instagram username" className="flex-1 min-w-0 h-full bg-transparent pl-2 pr-2 text-[18px] outline-none" data-testid="brand-ig-first-input" />
        <span className="w-11 shrink-0 flex items-center justify-center">{busy && <span className="w-[18px] h-[18px] rounded-full border-[2.5px] border-[#E4D9FF] border-t-[#7C3AED] animate-spin" aria-label="Checking" />}</span>
      </div>
      <div className="mt-3 min-h-[22px]" aria-live="polite">
        {seen && (
          <>
            <IgProfileCard r={fresh} testId="brand-ig-first-found" square />
            {fresh.name && fresh.photo_url && <p className="mt-3 flex items-center justify-center gap-1.5 text-[13.5px] text-[#3B3648]" style={{ animation: "gp-in .5s .2s both" }}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#16A34A" /><path d="M4.6 8.2l2.2 2.2 4.6-4.8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Logo and name added from your page</p>}
          </>
        )}
        {missing && (
          <div data-testid="brand-ig-first-missing" role="status" className="rounded-[22px] px-4 py-[15px]" style={{ ...glassField, animation: "gp-in .5s both" }}>
            <div className="text-[16px] font-extrabold text-[#140B24]">We can't open this page</div>
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[#3B3648]">Check the spelling. The page must be public and a Business or Creator account.</p>
          </div>
        )}
        {fresh?.state === "unknown" && <><IgProfileCard r={fresh} testId="brand-ig-first-unknown" square /><p className="mt-3 text-center text-[14px] leading-[1.45] text-[#5F5873]">You can still join. We'll add your page details later.</p></>}
        {!fresh && (problem || err) && <p role="alert" className="text-[13px] font-medium text-[#DC2626]">{err || problem}</p>}
      </div>
      <button type="submit" disabled={!valid || busy || missing} data-haptic="tap" data-testid="brand-ig-first-continue"
        className="mt-4 w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-transform">
        {busy ? <><ButtonSpinner /> Checking…</> : "Continue"}
      </button>
      {missing && (
        <button type="button" data-testid="brand-ig-first-anyway" onClick={() => pass({ username, name: "", photo_url: "", followers: null })} className="mt-1 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">My page is private. <span className="text-[#7C3AED]">Continue anyway</span></button>
      )}
      <button type="button" onClick={() => onLogin?.()} data-testid="brand-have-account" className="mt-auto pt-6 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">Already on Ybex? <span className="text-[#7C3AED]">Log in</span></button>
      {footer}
    </form>
  );
}
