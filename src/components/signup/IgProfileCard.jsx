import React, { useState } from "react";
import SocialLogo from "../common/SocialLogo";
import { shortCount } from "../../lib/signupPrecheck";
import { glassField } from "../evaHome/GlassPage";

/** v577 (Ravi, approved prototype): the Instagram account we found — its own picture, name, followers, average reach and the
 *  Instagram mark. The username is in the box above, so it is not repeated here. */
export default function IgProfileCard({ r, testId = "ig-first-found", square = false }) {
  const [bad, setBad] = useState(false);
  const reach = Number(r.avg_views) > 0 ? shortCount(r.avg_views) : "";
  const shape = square ? "rounded-[15px]" : "rounded-full";
  const down = r.followers == null; // Instagram gave nothing back
  const dot = <span className="mx-1.5 max-[359px]:hidden text-[#B9B3C9]">·</span>;
  return (
    <div data-testid={testId} role="status" className="flex items-center gap-3 max-[359px]:gap-2 rounded-[22px] px-3.5 max-[359px]:px-3 py-3 min-w-0" style={{ ...glassField, animation: "gp-in .5s both" }}>
      {r.photo_url && !bad
        ? <img src={r.photo_url} alt="" onError={() => setBad(true)} className={`w-[52px] h-[52px] shrink-0 object-cover bg-[#EDE6FB] ${shape}`} />
        : <span className={`w-[52px] h-[52px] shrink-0 bg-[#EDE6FB] text-[#7C3AED] text-[20px] font-extrabold flex items-center justify-center ${shape}`}>{String(r.name || r.username || "?").slice(0, 1).toUpperCase()}</span>}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0"><span className="text-[16.5px] leading-tight font-extrabold text-[#140B24] truncate">{r.name || r.username}</span>{down && <DownLine />}</div>
        <div className="mt-[3px] text-[13.5px] max-[359px]:text-[12.5px] leading-[1.35] text-[#5F6672]">
          {down ? <span className="font-semibold text-[#B45309]">Instagram isn't loading right now</span> : <><span className="whitespace-nowrap"><b className="text-[#140B24]">{shortCount(r.followers)}</b> followers</span>{reach ? <>{dot}<span className="whitespace-nowrap max-[359px]:block"><b className="text-[#140B24]">{reach}</b> avg reach</span></> : null}</>}
        </div>
      </div>
      <span className="shrink-0 flex"><SocialLogo platform="instagram" size={22} variant="color" /></span>
    </div>
  );
}

/** A small graph that wobbles and drops: Instagram isn't answering. */
function DownLine() {
  return (
    <svg width="44" height="18" viewBox="0 0 44 18" aria-hidden="true" className="shrink-0" data-testid="ig-down-line">
      <style>{"@keyframes ig-dl{0%{stroke-dashoffset:60}45%,85%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}@keyframes ig-dd{0%,42%{opacity:0;transform:scale(.3)}50%,85%{opacity:1;transform:none}100%{opacity:0}}@media (prefers-reduced-motion:reduce){[data-dl]{animation:none!important}}"}</style>
      <path data-dl="" d="M1.5 5.5 L8 3.5 L14 7.5 L20 4.5 L27 6.5 L33 11 L40 14.5" fill="none" stroke="#E5484D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="60" style={{ animation: "ig-dl 2.6s ease-in-out infinite" }} />
      <circle data-dl="" cx="40" cy="14.5" r="2.6" fill="#E5484D" style={{ transformOrigin: "40px 14.5px", animation: "ig-dd 2.6s ease-in-out infinite" }} />
    </svg>
  );
}

/** The two reasons Instagram stays closed to us, and how to fix each. */
export function IgFixSheet({ onClose, onDone, done = "Done, check again" }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Fix it in 1 minute" data-testid="gate-how-sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="yb-fade fixed inset-0 z-[300] flex items-end justify-center" style={{ background: "rgba(20,11,36,.42)", fontFamily: "'DM Sans', sans-serif", padding: "0 10px calc(12px + env(safe-area-inset-bottom))" }}>
      <div className="yb-sheet-up w-full max-w-[460px] rounded-[32px] bg-white px-5 pt-6 pb-5 text-left text-[#140B24]" style={{ maxHeight: "88dvh", overflowY: "auto" }}>
        <div className="text-[20px] font-extrabold tracking-[-0.01em]">Fix it in 1 minute</div>
        <div className="mt-0.5 text-[14px] text-[#5F5873]">Do this in the Instagram app. It's free.</div>
        <div className="mt-4 text-[15.5px] font-extrabold">1. Make your account public</div>
        <div className="mt-1 text-[14px] leading-[1.5] text-[#3B3648]">Settings, then Account privacy. Turn off "Private account".</div>
        <div className="mt-3.5 text-[15.5px] font-extrabold">2. Switch to a Creator account</div>
        <div className="mt-1 text-[14px] leading-[1.5] text-[#3B3648]">Settings, then Account type and tools. Tap "Switch to professional account" and pick Creator.</div>
        <button type="button" data-testid="gate-how-done" onClick={onDone} className="mt-5 w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold active:scale-[0.98] transition-transform">{done}</button>
      </div>
    </div>
  );
}
