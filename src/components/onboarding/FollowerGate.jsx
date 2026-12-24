import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import ButtonSpinner from "../common/ButtonSpinner";
import IgProfileCard, { IgFixSheet } from "../signup/IgProfileCard";
import { GLASS_BG, GlassAura, glassField } from "../evaHome/GlassPage";
import { ybHaptic } from "../../lib/haptics";
import { GATE_COPY, UNVERIFIED_COPY, cleanWorkLink, subLine, currentMin } from "../../lib/followerGate";

const dark = "w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-40";
const link2 = "w-full min-h-[46px] text-[14.5px] font-semibold text-[#5F6672]";
const box = "w-full h-[60px] rounded-[20px] px-[18px] text-[17px] text-[#140B24] outline-none focus:ring-[5px] focus:ring-[#8B5CF6]/15 placeholder:text-[#7A768A]";

/**
 * v397 (Ravi), new look in v577 (approved prototype "Instagram check: har case"): "Show us your best reel" for creators under
 * the follower minimum. `onSend(link, email)` saves it. reason "unverified" = Instagram couldn't be read: with onRetry the page
 * first asks to fix the account and check again; the reel box opens when that fails (or at once without onRetry).
 * profile = the fetched Instagram account (card); onBack = the ← arrow (sign-up).
 */
export default function FollowerGate({ handle, profile = null, onBack, onSend, sent: sentInitially = false, onChangeAccount, onLogout, min, reason = "low", onRetry, retried = false, askEmail = false }) {
  const [email, setEmail] = useState(""); // v402: on the Join screen there is no account yet
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(sentInitially);
  const [checking, setChecking] = useState(false);
  const [stillFailed, setStillFailed] = useState(Boolean(retried));
  const [how, setHow] = useState(false);
  const name = String(handle || "").replace(/^@+/, "");
  const closed = reason === "unverified" && Boolean(onRetry); // the "fix it, then check again" page
  const showWork = !closed || stillFailed;
  const retry = async () => {
    if (checking) return;
    setChecking(true);
    let ok = false;
    try { ok = Boolean(await onRetry()); } catch { ok = false; }
    setChecking(false);
    if (!ok) { ybHaptic("error"); setStillFailed(true); }
  };
  const submit = async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    const clean = cleanWorkLink(link);
    if (!clean) { setErr("Paste a full link, like a reel, Drive or portfolio link."); return; }
    if (askEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("Enter your email so the team can reach you."); return; }
    setErr(""); setBusy(true);
    try { await onSend(clean, askEmail ? email.trim().toLowerCase() : undefined); setSent(true); ybHaptic("success"); }
    catch (x) { ybHaptic("error"); setErr(x?.response?.data?.error || x?.message || "Couldn't send it just now. Please try again."); }
    finally { setBusy(false); }
  };
  const Another = onChangeAccount ? <button type="button" data-testid="gate-change-account" onClick={onChangeAccount} className={link2}>Use another Instagram account</button> : null;

  return (
    <div data-testid="follower-gate" className="relative w-full flex-1 flex flex-col text-[#140B24]" style={onBack ? { fontFamily: "'DM Sans', sans-serif" } : { minHeight: "var(--yb-vh, 100dvh)", background: GLASS_BG, fontFamily: "'DM Sans', sans-serif", overflow: "hidden" }}>
      {!onBack && <GlassAura top={200} />}
      <div className={`relative z-[1] w-full max-w-[460px] mx-auto flex-1 flex flex-col ${onBack ? "" : "px-6 pt-14 pb-7"}`}>
        {sent ? (
          <div className="pt-[18vh] text-center">
            <svg width="72" height="72" viewBox="0 0 72 72" className="mx-auto" aria-hidden="true" style={{ animation: "gp-in .5s both" }}><circle cx="36" cy="36" r="36" fill="#16A34A" /><path d="M22 37l10 10 19-20" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <h1 data-testid="gate-done" className="mt-5 text-[28px] font-extrabold tracking-[-0.02em]" style={{ animation: "gp-in .5s .15s both" }}>{GATE_COPY.doneTitle}</h1>
            <p className="mt-2 mx-auto max-w-[300px] text-[15px] leading-[1.5] text-[#5F5873]" style={{ animation: "gp-in .5s .25s both" }}>{reason === "unverified" ? UNVERIFIED_COPY.doneSub : askEmail ? GATE_COPY.doneMail : GATE_COPY.doneSub}</p>
            <div className="mt-4">{Another}</div>
          </div>
        ) : (
          <>
            {onBack && <button type="button" onClick={onBack} data-testid="gate-back" className="mt-2 -ml-1.5 self-start min-h-[44px] pr-3 flex items-center gap-1.5 text-[14.5px] font-semibold text-[#5F6672]"><ArrowLeft size={18} /> Back to my username</button>}
            <h1 className="mt-3 text-[28px] leading-[1.18] font-extrabold tracking-[-0.02em]" style={{ animation: "gp-in .5s both" }}>{closed ? UNVERIFIED_COPY.title : GATE_COPY.title}</h1>
            <p className="mt-2 text-[15px] leading-[1.5] text-[#5F5873]" style={{ animation: "gp-in .5s .08s both" }}>{closed ? UNVERIFIED_COPY.sub(name) : reason === "unverified" ? UNVERIFIED_COPY.workSub : `${subLine(min ?? currentMin())} ${GATE_COPY.workSub}`}</p>
            {!closed && profile?.followers != null && <div className="mt-5"><IgProfileCard r={profile} testId="gate-profile" /></div>}
            {closed && (
              <div className="mt-5">
                <button type="button" data-testid="gate-retry" onClick={retry} disabled={checking} data-haptic="tap" className={dark}>{checking ? <><ButtonSpinner /> Checking…</> : UNVERIFIED_COPY.retry}</button>
                <button type="button" data-testid="gate-see-how" onClick={() => setHow(true)} className={link2}>Show me how to fix it</button>
                {stillFailed && <p data-testid="gate-still-failed" role="status" className="mt-1 text-center text-[14px] leading-[1.45] font-semibold text-[#B45309]">Still can't open @{name}. Send us your best reel instead.</p>}
              </div>
            )}
            <AnimatePresence initial={false}>
              {showWork && (
                <motion.form key="work" noValidate onSubmit={submit} data-testid="gate-work-box" initial={closed ? { opacity: 0, y: -24 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }} className="mt-3.5">
                  <input data-testid="gate-work-link" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} autoComplete="url" value={link} onChange={(e) => { setLink(e.target.value); if (err) setErr(""); }}
                    placeholder={GATE_COPY.placeholder} aria-label="Link to your best reel" className={box} style={{ ...glassField, ...(err ? { border: "1.5px solid #DC2626" } : {}) }} />
                  {askEmail && (
                    <input data-testid="gate-email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (err) setErr(""); }}
                      placeholder="Your email, so we can reply" aria-label="Your email" className={`${box} mt-2.5`} style={glassField} />
                  )}
                  {err && <p role="alert" className="yb-reveal mt-2.5 text-[13px] font-medium text-[#DC2626]">{err}</p>}
                  <button data-testid="gate-send" type="submit" data-haptic="tap" disabled={busy || !link.trim() || (askEmail && !email.trim())} className={`${dark} mt-4`}>{busy ? <ButtonSpinner /> : GATE_COPY.button}</button>
                </motion.form>
              )}
            </AnimatePresence>
            {Another}
          </>
        )}
        {onLogout && <button type="button" onClick={onLogout} className="mt-auto pt-6 w-full min-h-[44px] text-[14px] font-semibold text-[#6B6780]">Log out</button>}
      </div>
      {how && <IgFixSheet onClose={() => setHow(false)} done={onRetry ? "Done, check again" : "Got it"} onDone={() => { setHow(false); if (onRetry) setTimeout(retry, 250); }} />}
    </div>
  );
}
