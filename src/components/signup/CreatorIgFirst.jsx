import React, { useEffect, useRef, useState } from "react";
import { ybHaptic } from "../../lib/haptics";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import ButtonSpinner from "../common/ButtonSpinner";
import FollowerGate from "../onboarding/FollowerGate";
import SocialLogo from "../common/SocialLogo"; // v407: the real Instagram mark (Ravi)
import IgProfileCard, { IgFixSheet } from "./IgProfileCard";
import { checkInstagram, checkIgAccount, cleanIgUsername, IG_USERNAME_RE, rememberPrecheck } from "../../lib/signupPrecheck";
import { TrustArch, glassField } from "../evaHome/GlassPage"; // v577
import useBackToClose from "../../lib/popupRules";

/**
 * v402 → v408 (Ravi 5 Nov, approved prototype "Ybex Join flow — clickable prototype"): the creator Join screen.
 *   • the username is fetched 0.9 s after typing stops (or Enter / leaving the box) — spinner inside the box
 *   • ONE result card under the box (IgProfileCard), the button label follows it (v577 prototype "Instagram check: har case"):
 *       min+ followers          → Continue          → onPass(result) — the "choose how to log in" page
 *       already on Ybex         → Log in            → onLogin(account)
 *       under <min> followers   → Send my best reel → the reel page (email + link)
 *       private / typo          → Check again, "Show me how to fix it"; after a second miss also the reel page
 *       Instagram slow          → Continue
 *   • googlePending: a NEW Google account came back without an Instagram check — the account is made with it after the check.
 *   • eligible creators who leave are kept as "Started" leads (POST /public/ig-lead, server checks the minimum)
 *   • a "Trusted by 3.2 lakh+ creators" strip with Explore editor-pick photos + real activity lines (/public/join-proof)
 */
export default function CreatorIgFirst({ onPass, onLogin, onGoogle, googlePending = null, initial = "", footer = null }) {
  const navigate = useNavigate();
  const [ig, setIg] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState(null); // { reason: "low" | "unverified", username, followers, min, name, photo_url }
  const [res, setRes] = useState(null); // { ...checkInstagram result, account: { exists, email_hint } }
  const [why, setWhy] = useState(false);
  useBackToClose(why, () => setWhy(false)); // v457: phone / browser Back closes this popup
  const [how, setHow] = useState(false); // "Fix it in 1 minute"
  useBackToClose(how, () => setHow(false));
  const [misses, setMisses] = useState(0); // "Check again" tapped and still closed
  const [finishing, setFinishing] = useState(false);
  const inputRef = useRef(null);
  const seq = useRef(0);
  const cache = useRef(new Map());
  const leadSent = useRef(new Set());
  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 250); return () => clearTimeout(t); }, []);

  const username = cleanIgUsername(ig);
  const valid = IG_USERNAME_RE.test(username);
  const fresh = res && res.username === username ? res : null;
  const checking = busy && valid;

  const lookup = async (name) => {
    if (cache.current.has(name)) return cache.current.get(name);
    const [r, account] = await Promise.all([checkInstagram(name), checkIgAccount(name)]);
    const out = { ...r, account };
    if (r.state !== "unknown") cache.current.set(name, out);
    return out;
  };
  const run = async (name) => {
    const my = ++seq.current;
    setBusy(true); setErr("");
    const out = await lookup(name);
    if (my !== seq.current) return null; // typed something else meanwhile
    setBusy(false); setRes(out);
    ybHaptic(out.state === "ok" ? "tap" : out.state === "unknown" ? "tick" : "error"); // v577: found = a soft knock, not eligible / not found = a "no"
    // v408: eligible + no account yet → keep as a lead (server re-checks the minimum; once per username)
    if (out.state === "ok" && !out.account?.exists && !leadSent.current.has(name)) {
      leadSent.current.add(name);
      api.post("public/ig-lead", { username: name, followers: out.followers, name: out.name || "", photo_url: out.photo_url || "" }).catch(() => {});
    }
    return out;
  };
  useEffect(() => {
    if (!valid) { seq.current++; setBusy(false); return undefined; }
    if (fresh) return undefined;
    const t = setTimeout(() => { run(username); }, 900);
    return () => clearTimeout(t);
  }, [username]); // eslint-disable-line react-hooks/exhaustive-deps

  // v408: a Google account that isn't on Ybex yet — make the account with it once the Instagram check passed
  const finishWithGoogle = async (r) => {
    setFinishing(true); setErr("");
    try {
      const { data } = await api.post("auth/oauth/pending/complete", { pending: googlePending.id, instagram: r.username });
      if (data?.token) { rememberPrecheck(r); navigate(`/app/oauth#${new URLSearchParams({ token: data.token, role: data.role || "creator" }).toString()}`, { replace: true }); return; }
      setErr("Couldn't finish with Google. Please tap Continue with Google again.");
    } catch (x) {
      const code = x?.response?.data?.code;
      if (code === "LOW_FOLLOWERS") { setGate({ ...r, reason: "low" }); return; }
      setErr(x?.response?.data?.error || "Couldn't finish with Google. Please tap Continue with Google again.");
    } finally { setFinishing(false); }
  };

  // v577 (Ravi: "username ke baad alag profile animation page hatao"): the profile card is on this screen; Continue goes on.
  const pass = (r) => {
    if (googlePending) { finishWithGoogle(r); return; }
    rememberPrecheck(r); onPass?.(r);
  };
  const go = (r) => {
    if (r.account?.exists) { onLogin?.(r.account); return; }
    if (r.state === "ok") { pass(r); return; }
    if (r.state === "unknown") {
      if (googlePending) { finishWithGoogle(r); return; }
      rememberPrecheck(r); onPass?.(r); return;
    }
    if (r.state === "low") { setGate({ ...r, reason: "low" }); return; }
    if (r.state === "unverified") { recheck(r.username); return; }
    setErr("Enter your Instagram username (letters, numbers, . and _).");
  };
  /** Private / mistyped: read it from Instagram again, not from what we remembered. */
  const recheck = async (name) => {
    cache.current.delete(name);
    const r = await run(name);
    if (r?.state === "unverified") setMisses((n) => n + 1);
  };
  const another = () => { setGate(null); setIg(""); setRes(null); setErr(""); setMisses(0); setTimeout(() => inputRef.current?.focus(), 200); };
  const check = async (e) => {
    e?.preventDefault?.();
    if (!valid) { setErr("Enter your Instagram username (letters, numbers, . and _)."); return; }
    if (fresh) { go(fresh); return; }
    if (busy) return;
    const r = await run(username);
    if (r && r.state !== "unverified") go(r);
  };

  if (gate) {
    return (
      <div data-testid="ig-first-gate" className="flex-1 flex flex-col">
        <FollowerGate
          handle={gate.username}
          reason={gate.reason}
          min={gate.min}
          askEmail
          profile={gate}
          onBack={() => setGate(null)}
          onSend={async (link, email) => {
            try {
              await api.post("public/follower-gate/work", { handle: gate.username, email, link, followers: gate.followers ?? null, name: gate.name || "", photo_url: gate.photo_url || "", reason: gate.reason });
            } catch (x) {
              throw new Error(x?.response?.data?.error || "Couldn't send it just now. Please try again.");
            }
          }}
          onChangeAccount={another}
        />
      </div>
    );
  }

  let label = "Continue", enabled = false;
  if (checking) label = "Checking…";
  else if (fresh?.account?.exists) { label = "Log in"; enabled = true; }
  else if (fresh?.state === "ok" || fresh?.state === "unknown") { label = "Continue"; enabled = true; }
  else if (fresh?.state === "low") { label = "Send my best reel"; enabled = true; }
  else if (fresh?.state === "unverified") { label = "Check again"; enabled = true; }
  const bad = fresh && !checking && !fresh.account?.exists && (fresh.state === "low" || fresh.state === "unverified");
  const showNote = googlePending && !fresh && !checking;

  return (
    <form noValidate onSubmit={check} data-testid="ig-first" className="flex-1 flex flex-col">
      <div className="mt-2"><TrustArch /></div>
      <h1 className="mt-5 text-center text-[26px] font-extrabold tracking-[-0.02em] leading-[1.2] text-[#140B24]">What's your Instagram?</h1>
      <p className="mt-2 text-center text-[14.5px] text-[#5F5873]">Just your username. No password needed.</p>

      <div className="mt-5 flex items-center h-[60px] rounded-[20px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={{ ...glassField, ...(showNote || err || (bad && fresh.state === "unverified") ? { border: "1.5px solid #DC2626" } : bad ? { border: "1.5px solid #F59E0B" } : {}), animation: bad ? "ig-shake .42s both" : undefined }} data-bad={bad ? fresh.state : undefined}>
        <style>{"@keyframes ig-shake{0%,100%{transform:none}20%{transform:translateX(-7px)}45%{transform:translateX(6px)}70%{transform:translateX(-3px)}}@keyframes ig-bar{from{width:0}}@media (prefers-reduced-motion:reduce){[data-bad]{animation:none!important}}"}</style>
        <span className="pl-4 pr-1 flex" data-testid="ig-first-logo"><SocialLogo platform="instagram" size={22} variant="color" /></span>
        <input ref={inputRef} value={ig} onChange={(e) => { setIg(e.target.value.replace(/\s/g, "").slice(0, 60)); setErr(""); }}
          enterKeyHint="go" onBlur={() => { if (valid && !fresh && !busy) run(username); }}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Instagram username" aria-label="Instagram username"
          className="flex-1 min-w-0 h-full bg-transparent pl-2 pr-2 text-[18px] outline-none" data-testid="ig-first-input" />
        <span className="w-10 shrink-0 flex items-center justify-center">
          {checking ? <span className="w-[18px] h-[18px] rounded-full border-[2.5px] border-[#E4D9FF] border-t-[#7C3AED] animate-spin" data-testid="ig-first-spinner" aria-label="Checking" />
            : fresh && (fresh.state === "ok" || fresh.account?.exists) ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.4" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m8 12 3 3 5-6" /></svg> : null}
        </span>
      </div>

      <div className="mt-2.5 min-h-[22px]" aria-live="polite">
        {checking ? (
          <p className="text-[12.5px] text-[#5F6672]">Looking up @{username}…</p>
        ) : fresh ? <ResultCard r={fresh} /> : showNote ? (
          <div className="rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] px-3.5 py-3" data-testid="ig-first-google-note" role="alert">
            <div className="text-[12px] font-extrabold text-[#DC2626]">⚠ NO ACCOUNT YET</div>
            <div className="mt-0.5 text-[13px] leading-snug text-[#7F1D1D]"><b>{googlePending.email || "This Google account"}</b> is not on Ybex. Enter your Instagram above to join with this Google.{" "}
              {onGoogle && <button type="button" onClick={onGoogle} className="font-bold text-[#B91C1C] underline">Use another Google</button>}
            </div>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px] text-[#5F6672]" data-testid="ig-first-hint">
            🔒 <span>We never ask your password.</span>
            <button type="button" onClick={() => setWhy(true)} className="font-bold text-[#7C3AED]" data-testid="ig-first-why">Why?</button>
          </p>
        )}
        {fresh && googlePending && !fresh.account?.exists && !checking && (
          <p className="mt-1.5 text-[12.5px] text-[#1E3A8A]">Signing up with <b>{googlePending.email}</b></p>
        )}
      </div>
      {err && <p role="alert" className="yb-reveal mt-2 text-[13px] font-medium text-[#DC2626]" data-testid="ig-first-error">{err}</p>}

      <button type="submit" disabled={!enabled || finishing} data-haptic="tap" data-testid="ig-first-continue"
        className="mt-4 w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-transform">
        {checking || finishing ? <><ButtonSpinner /> {finishing ? "Creating your account…" : "Checking…"}</> : label}
      </button>

      {bad && fresh.state === "low" && <button type="button" onClick={another} data-testid="ig-first-another" className={LINK}>Use another Instagram account</button>}
      {bad && fresh.state === "unverified" && <button type="button" onClick={() => setHow(true)} data-testid="ig-first-how" className={LINK}>Show me how to fix it</button>}
      {bad && fresh.state === "unverified" && misses > 0 && <button type="button" onClick={() => setGate({ ...fresh, reason: "unverified" })} data-testid="ig-first-send-reel" className={LINK}>Still not opening? <span className="text-[#7C3AED]">Send us your best reel</span></button>}
      {fresh?.account?.exists && !checking && <button type="button" onClick={another} data-testid="ig-first-another" className={LINK}>Not you? Use another account</button>}

      {onLogin && !fresh?.account?.exists && (
        <button type="button" onClick={() => onLogin()} data-testid="app-have-account"
          className="mt-auto pt-6 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">
          Already on Ybex? <span className="text-[#7C3AED]">Log in</span>
        </button>
      )}
      {footer}

      {how && <IgFixSheet onClose={() => setHow(false)} onDone={() => { setHow(false); recheck(username); }} />}
      {why && (
        <div role="dialog" aria-modal="true" data-testid="ig-first-why-sheet" onClick={(e) => { if (e.target === e.currentTarget) setWhy(false); }}
          className="yb-fade fixed inset-0 z-[300] bg-black/45 flex items-end justify-center">
          <div className="yb-sheet-up w-full max-w-[480px] bg-white rounded-t-3xl px-5 pt-5" style={{ paddingBottom: "max(22px, env(safe-area-inset-bottom))" }}>
            <div className="text-[18px] font-extrabold">Why we ask for your Instagram</div>
            <ul className="mt-3 space-y-2.5 text-[14px] text-[#3F3F4A]">
              <li>👀 We only read what anyone can see on your <b>public profile</b> — followers, reach, posts.</li>
              <li>🔒 We <b>never</b> ask for your Instagram password. No Instagram login.</li>
              <li>💼 Brands see your real numbers, so they trust you and pay you faster.</li>
              <li>🗑️ Delete your Ybex account anytime — your data goes with it.</li>
            </ul>
            <button type="button" onClick={() => setWhy(false)} className="mt-5 w-full h-[52px] rounded-2xl bg-[#7C3AED] text-white text-[16px] font-bold">Got it</button>
          </div>
        </div>
      )}
    </form>
  );
}

const LINK = "w-full min-h-[46px] text-[14.5px] font-semibold text-[#5F6672]";
const Tick = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0"><circle cx="8" cy="8" r="8" fill="#16A34A" /><path d="M4.6 8.2l2.2 2.2 4.6-4.8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const soft = { animation: "gp-in .5s .2s both" };

/** What the check found: one card for every case, and the one thing to know under it. */
function ResultCard({ r }) {
  if (r.account?.exists) {
    return (
      <div data-testid="ig-first-exists">
        <IgProfileCard r={r} />
        <p className="mt-3 text-center text-[14.5px] leading-[1.45] text-[#3B3648]" style={soft}><b className="text-[#140B24]">You're already on Ybex.</b>{r.account.email_hint && <><br />Your account: {r.account.email_hint}</>}</p>
      </div>
    );
  }
  if (r.state === "ok") {
    return <><IgProfileCard r={r} /><p className="mt-3 flex items-center justify-center gap-1.5 text-[13.5px] text-[#3B3648]" style={soft}><Tick />Your account is eligible for Ybex</p></>;
  }
  if (r.state === "low") {
    const min = Number(r.min) || 500, have = Number(r.followers) || 0, n = (v) => v.toLocaleString("en-IN");
    return (
      <>
        <IgProfileCard r={r} />
        <div className="mt-3.5" style={soft} data-testid="ig-first-low">
          <div className="flex items-baseline justify-between gap-3 text-[14.5px] font-bold text-[#140B24]"><span>You need {n(min)} followers to join</span><span className="shrink-0 text-[#B45309]">{n(have)} / {n(min)}</span></div>
          <div className="mt-2 h-2 rounded bg-[#E9E3F6] overflow-hidden"><div className="h-full rounded bg-[#F59E0B]" style={{ width: `${Math.max(2, Math.min(100, (have / min) * 100))}%`, animation: "ig-bar .9s .4s cubic-bezier(.2,.8,.2,1) both" }} /></div>
          <p className="mt-2 text-[13.5px] leading-[1.45] text-[#5F5873]">Only {n(min - have)} more to go. Good work can still get you in: send us your best reel.</p>
        </div>
      </>
    );
  }
  if (r.state === "unverified") {
    return (
      <div className="rounded-[22px] px-4 py-[15px]" style={{ ...glassField, animation: "gp-in .5s both" }} data-testid="ig-first-unverified" role="status">
        <div className="text-[16px] font-extrabold text-[#140B24]">We can't open this account</div>
        {["Check the spelling of your username.", "Your account must be public, not private.", "It must be a Creator or Business account."].map((t, i) => (
          <div key={t} className="mt-[9px] flex gap-2.5 text-[14px] leading-[1.4] text-[#3B3648]"><span className="shrink-0 w-5 h-5 rounded-full bg-[#EDE6FB] text-[#6D28D9] text-[12px] font-extrabold flex items-center justify-center">{i + 1}</span>{t}</div>
        ))}
      </div>
    );
  }
  return <><IgProfileCard r={r} testId="ig-first-unknown" /><p className="mt-3 text-center text-[14px] leading-[1.45] text-[#5F5873]" style={soft}>You can still join. We'll add your followers later.</p></>;
}
