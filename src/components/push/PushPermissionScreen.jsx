import React, { useEffect, useState } from "react";
import { waitForHomeReady, claimAppOpenPopup, waitForNoPopup } from "../../lib/popupRules";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../../contexts/AuthContext";
import { pushSupported, pushServerKey, askPushPermission, savePushSubscription } from "../../lib/push";
import { ignored } from "../../utils/ignored";
import { isStandalone } from "../../lib/standalone";

/** v475 (iOS QA #23): only this phone's own steps — no "Android:" text inside the iPhone app (and vice versa). */
export function pushSettingsPath(platform) {
  if (platform === "ios") return "Settings → Ybex → Notifications";
  if (platform === "android") return "Settings → Apps → Ybex → Notifications";
  return null;
}
/** The steps to switch notifications on again, for this phone only. */
export function pushSettingsSteps(platform) {
  const last = [["bell", "Tap Notifications"], ["toggle", "Switch on Allow Notifications"]];
  if (platform === "android") return [["gear", "Open Settings, then Apps, then Ybex"], ...last];
  if (platform === "ios") return [["gear", "Open Settings, then Ybex"], ...last];
  return [["gear", "Open this site’s settings"], ["bell", "Find Notifications"], ["toggle", "Change it to Allow"]];
}
const phonePlatform = () => { try { const p = window.Capacitor?.getPlatform?.(); return p === "ios" || p === "android" ? p : null; } catch { return null; } };
const INSTALL_STEPS = [["share", "In Safari, tap Share"], ["plus", "Tap Add to Home Screen"], ["bell", "Open Ybex from there and turn them on"]];
import { nativePushAvailable, nativePushState, askNativePush, refreshNativePush } from "../../lib/nativePush";
// v426: the automatic ask waits for Home and counts as this open's one popup (the Notifications-page button still opens it).
const mayAutoAsk = async () => { await waitForHomeReady(); return (await waitForNoPopup()) && claimAppOpenPopup("push"); };

// Session 41 (Ravi) — ask for notifications at the start, with our own screen first (sticker +
// emotional/funny line + one big button). Only the tap on "Yes, keep me posted" opens the phone's
// real popup — iPhone allows it only after a tap, and a phone never asks again after "Don't allow".
// "Not now" → asked again after 3 days. No on/off setting anywhere else (Ravi).
const NOT_NOW_KEY = "ybex_push_not_now_at";
const HIDE_ON = ["/login", "/signup", "/onboarding", "/verify", "/admin", "/reset-password"];
// Session 43 (v285, Ravi): ask on the very first open of the installed app, before login, so the
// phone gets pushes even if the person never signs up. Guests are asked only inside the installed
// app (Play Store app / Home Screen app), never on the website, and only on these pages.
const GUEST_SHOW_ON = ["/app", "/", "/login", "/signup"];
const GUEST_DELAY_MS = 2800; // let the launch splash finish first

// v583 (Ravi, approved prototype 23 Dec 2026): instead of emojis and a list, a phone's lock screen shows the kind of
// messages Ybex sends, dropping in one by one. The names and amounts are samples.
export const COPY = {
  creator: {
    title: "Brands won’t wait. Be the first to know.",
    text: "We’ll tell you when a brand invites you, replies or pays.",
    notes: [["Glow Theory invited you", "Face serum reel · ₹8,000", "now"], ["₹12,500 is on its way", "Released to your bank", "2m"], ["Glow Theory replied", "“Love the script, go ahead”", "9m"]],
  },
  guest: {
    title: "Don’t miss paid collabs",
    text: "We’ll tell you about new brand campaigns and offers on Ybex.",
    notes: [["New paid collab", "Face serum reel · ₹8,000", "now"], ["New brand campaign", "Winter skincare · 5 creators", "2m"]],
  },
  brand: {
    title: "Know the moment a creator is ready.",
    text: "We’ll tell you when creators apply, reply or send a draft.",
    notes: [["Riya wants to work", "89.9K followers · Tech", "now"], ["Draft ready to review", "Winter reel by Arjun", "4m"], ["Tanvi replied", "“I can shoot it tomorrow”", "12m"]],
  },
};

const CSS = `
@keyframes pp-up{from{transform:translateY(60px);opacity:0}}
@keyframes pp-note{from{transform:translateY(-34px) scale(.9);opacity:0}}
@keyframes pp-sky{to{transform:translate3d(-190px,0,0)}}
@keyframes pp-glow{50%{transform:translate(20px,-16px) scale(1.06)}}
.pp-lock{-webkit-mask-image:linear-gradient(#000 82%,transparent);mask-image:linear-gradient(#000 82%,transparent)}
@media (prefers-reduced-motion:reduce){.pp-root *{animation:none!important}}
`;

function Note({ note, delay = 0, soft = false }) {
  return (
    <div className="relative flex items-center gap-[9px] rounded-[18px] py-[9px] pl-[9px] pr-[11px] text-left text-[#140B24]"
      style={{ background: soft ? "#F3EFFB" : "rgba(255,255,255,.93)", boxShadow: soft ? "none" : "0 12px 20px -14px rgba(10,30,90,.8)", animation: `pp-note .7s ${delay}s cubic-bezier(.3,1.35,.5,1) both` }}>
      <img src="/pwa-192x192.png" alt="" className="h-[34px] w-[34px] shrink-0 rounded-[9px]" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-bold leading-[1.25]">{note[0]}</div>
        <div className="truncate text-[12.5px] leading-[1.3] text-[#4E4560]">{note[1]}</div>
      </div>
      <span className="self-start pl-1 text-[11px] text-[#6B6480]">{note[2]}</span>
    </div>
  );
}

/** The top of a phone with its lock screen. Decoration only. */
function LockScreen({ notes }) {
  const [now] = useState(() => new Date());
  return (
    <div aria-hidden="true" data-testid="push-lockscreen" className="pp-lock relative z-[1] mx-auto mt-3 min-h-0 w-[calc(100%-68px)] max-w-[330px] flex-1 overflow-hidden rounded-t-[42px] px-2 pt-2 md:h-[330px] md:flex-none"
      style={{ background: "linear-gradient(180deg,#1b1328 60%,rgba(27,19,40,0))", animation: "pp-up .8s cubic-bezier(.2,.8,.2,1) both" }}>
      <div className="relative h-full overflow-hidden rounded-t-[35px] px-[9px] pt-[22px] text-center text-white" style={{ background: "linear-gradient(180deg,#105EE2,#2A80F3 34%,#68B0FC 66%,#CFE6FF)" }}>
        <img src="/eva-home/cl_mid.webp" alt="" className="[@media(max-height:600px)]:hidden absolute bottom-[14px] left-[-40px] w-[640px] max-w-none opacity-95" style={{ animation: "pp-sky 26s linear infinite alternate" }} />
        <div className="relative text-[13px] font-semibold">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
        <div className="relative mb-4 text-[58px] font-bold leading-none tracking-[-.04em]">{now.getHours() % 12 || 12}:{String(now.getMinutes()).padStart(2, "0")}</div>
        <div className="flex flex-col gap-[7px]">{notes.map((n, i) => <Note key={n[0]} note={n} delay={0.5 + i * 0.45} />)}</div>
      </div>
    </div>
  );
}

const STEP_ICON = {
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2 19 19M19 5l-2.8 2.8M7.8 16.2 5 19" /></>,
  bell: <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0" />,
  toggle: <><rect x="2" y="6" width="20" height="12" rx="6" /><circle cx="16" cy="12" r="3" /></>,
  share: <path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />,
  plus: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></>,
};
function Steps({ items }) {
  return (
    <ol className="mt-4 list-none rounded-[22px] bg-white p-0 text-left" style={{ boxShadow: "0 22px 40px -26px rgba(60,20,120,.55)" }} data-testid="push-blocked-help">
      {items.map(([icon, text], i) => (
        <li key={text} className={`flex items-center gap-3 px-4 py-[13px] text-[15px] font-medium leading-[1.35] text-[#140B24] ${i ? "border-t border-[#EFEBF6]" : ""}`}>
          <svg aria-hidden="true" className="shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{STEP_ICON[icon]}</svg>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}

export default function PushPermissionScreen() {
  const { user, loading } = useAuth() || {};
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const role = user?.role === "brand" ? "brand" : user?.role === "creator" ? "creator" : null;
  // Not signed in, auth finished loading, inside the installed app → ask as a guest.
  const guest = !user && !loading && isStandalone();
  const who = role || (guest ? "guest" : null);
  const [blocked, setBlocked] = useState(false); // phone settings say "don't allow"

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Session 43 (v271): no "onboarding finished" check any more — brands who picked "finish
      // later" never got asked (0 brand phones subscribed). Onboarding pages stay excluded below.
      // v336: iPhone App Store app → Apple push (same screen, Apple's popup on "Yes").
      if (who && nativePushAvailable()) {
        // v479 (iOS QA #22, App Store 4.5.4): in the phone app we ask only after sign-in, when the person can see
        // what the notifications are for — never on the first screen before login.
        if (who === "guest") return;
        const st = await nativePushState();
        if (st === "granted") { refreshNativePush(); return; } // saves this phone under whoever is signed in now
        if (st !== "prompt") return;
        try {
          const at = Number(localStorage.getItem(NOT_NOW_KEY) || 0);
          if (at && Date.now() - at < 3 * 24 * 3600e3) return;
        } catch (e) { ignored("Push:notNow", e); }
        if (who === "guest") await new Promise((r) => setTimeout(r, GUEST_DELAY_MS));
        if (!cancelled && await mayAutoAsk()) setShow(true);
        return;
      }
      if (!who || !pushSupported()) return;
      // Already allowed on this phone → just make sure the server has this device.
      if (Notification.permission === "granted") {
        savePushSubscription().catch((e) => ignored("Push:resync", e));
        return;
      }
      if (Notification.permission !== "default") return; // blocked in phone settings
      try {
        const at = Number(localStorage.getItem(NOT_NOW_KEY) || 0);
        if (at && Date.now() - at < 3 * 24 * 3600e3) return;
      } catch (e) { ignored("Push:notNow", e); }
      const key = await pushServerKey();
      if (!key || cancelled) return;
      if (who === "guest") await new Promise((r) => setTimeout(r, GUEST_DELAY_MS));
      if (!cancelled && await mayAutoAsk()) setShow(true);
    })();
    return () => { cancelled = true; };
  }, [who]);

  // Session 43 (Ravi): the small "Allow notifications" button on the Notifications page opens this
  // same screen. If the phone already blocked us, the screen explains how to turn it on in Settings.
  useEffect(() => {
    const open = () => {
      if (!who) return;
      // v336: iPhone App Store app → Apple push.
      if (nativePushAvailable()) {
        nativePushState().then((st) => {
          if (st === "granted") { refreshNativePush(); return; }
          setBlocked(st === "denied" ? "denied" : false);
          setShow(true);
        });
        return;
      }
      if (typeof window !== "undefined" && window.Capacitor) return; // app build without the push plugin
      if (!pushSupported()) { setBlocked("install"); setShow(true); return; }
      let perm = "default";
      try { perm = typeof Notification !== "undefined" ? Notification.permission : "default"; } catch (e) { ignored("Push:perm", e); }
      if (perm === "granted") { savePushSubscription().catch((e) => ignored("Push:resync2", e)); return; }
      setBlocked(perm === "denied" ? "denied" : false);
      setShow(true);
    };
    window.addEventListener("ybex:open-push-ask", open);
    return () => window.removeEventListener("ybex:open-push-ask", open);
  }, [who]);

  const hiddenHere = who === "guest"
    ? !GUEST_SHOW_ON.includes(location.pathname)
    : location.pathname === "/" || HIDE_ON.some((p) => location.pathname.startsWith(p));
  const visible = show && !hiddenHere && !(role === "brand" && blocked); // v415: no full-screen takeover for brands who already turned notifications off
  // Session 43 (Ravi): "Missed Notifications" popped up on top of this screen. Tell the toasts to wait.
  useEffect(() => {
    try {
      window.__ybFullScreenAsk = visible;
      window.dispatchEvent(new CustomEvent("ybex:fullscreen-ask", { detail: visible }));
    } catch (e) { ignored("Push:announce", e); }
  }, [visible]);
  const copy = COPY[who] || COPY.creator;
  // v479 (iOS QA #22): asked before and said "Not now" → a small card at the bottom, not the full screen again
  const compact = (() => { try { return Boolean(localStorage.getItem(NOT_NOW_KEY)); } catch { return false; } })() && !blocked;

  const allow = async () => {
    setBusy(true);
    try { if (nativePushAvailable()) await askNativePush(); else await askPushPermission(); } catch (e) { ignored("Push:ask", e); } // v336
    setBusy(false);
    setShow(false);
    try { window.dispatchEvent(new Event("ybex:push-permission-changed")); } catch (e) { ignored("Push:changed", e); }
  };
  const notNow = () => {
    try { localStorage.setItem(NOT_NOW_KEY, String(Date.now())); } catch (e) { ignored("Push:notNowSave", e); }
    setShow(false);
  };

  if (visible && compact) return (
    <div className="pp-root fixed inset-x-0 bottom-0 z-[180] px-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)", fontFamily: "'DM Sans', sans-serif" }} role="dialog" aria-modal="false" aria-label="Turn on notifications" data-testid="push-permission-compact">
      <style>{CSS}</style>
      <div className="mx-auto max-w-md rounded-[26px] bg-white p-3" style={{ boxShadow: "0 20px 50px -14px rgba(30,14,70,.45)", animation: "pp-up .5s cubic-bezier(.2,.8,.2,1) both" }}>
        <div aria-hidden="true"><Note note={copy.notes[0]} delay={0.35} soft /></div>
        <p className="mx-1.5 mt-3 text-[18px] font-bold leading-[1.25] tracking-[-.02em] text-[#140B24]">Turn on notifications?</p>
        <p className="mx-1.5 mt-0.5 text-[14px] leading-[1.4] text-[#5F5873]">So you don’t miss messages like this one.</p>
        <div className="mt-3.5 flex gap-2">
          <button type="button" onClick={notNow} data-back-close="1" data-testid="push-not-now" className="h-12 flex-1 rounded-full bg-[#EFECF5] text-[15px] font-semibold text-[#140B24]">Not now</button>
          <button type="button" onClick={allow} disabled={busy} data-haptic="tap" data-testid="push-allow" className="h-12 flex-[1.5] rounded-full bg-[#140B24] text-[15px] font-semibold text-white disabled:opacity-70">{busy ? "One sec…" : "Turn on"}</button>
        </div>
      </div>
    </div>
  );

  const glow = (style, color, delay) => <i aria-hidden="true" className="absolute h-[330px] w-[330px] rounded-full pointer-events-none" style={{ ...style, background: `radial-gradient(circle closest-side,${color},transparent)`, animation: `pp-glow 11s ${delay} ease-in-out infinite` }} />;
  const GO = "mt-5 block w-full h-14 rounded-full bg-[#140B24] text-white text-[17px] font-semibold active:scale-[0.98] transition-transform disabled:opacity-70";
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="push-ask"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          className="pp-root fixed inset-0 z-[180] bg-[#F7F5FB] flex flex-col md:bg-black/50 md:items-center md:justify-center md:p-6"
          style={{ fontFamily: "'DM Sans', sans-serif", paddingTop: "var(--yb-sat, env(safe-area-inset-top, 0px))", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          role="dialog" aria-modal="true" aria-label={blocked ? "Notifications are off" : copy.title} data-statusbar-page="#F7F5FB" data-testid="push-permission"
        >
          <style>{CSS}</style>
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden md:flex-none md:w-full md:max-w-[440px] md:max-h-full md:rounded-3xl md:bg-[#F7F5FB] md:shadow-2xl md:pt-3" data-testid="push-card">
            {glow({ left: -80, bottom: 90 }, "rgba(196,161,255,.6)", "0s")}
            {glow({ right: -90, bottom: 20 }, "rgba(253,186,116,.45)", "-4s")}
            <LockScreen notes={blocked ? copy.notes.slice(0, 2) : copy.notes} />
            <div className="relative z-[2] w-full max-w-md mx-auto flex-none px-[26px] pt-3 pb-3 text-center">
              <h2 className="m-0 text-[27px] leading-[1.12] font-extrabold tracking-[-0.03em] text-[#140B24]" style={{ textWrap: "balance" }}>{blocked ? (blocked === "install" ? "Get Ybex on your Home Screen" : "Notifications are off") : copy.title}</h2>
              <p className="mx-auto mt-2 max-w-[310px] text-[15px] leading-[1.45] text-[#5F5873]" style={{ textWrap: "balance" }}>{blocked ? (blocked === "install" ? "On iPhone, notifications work only in the installed app." : phonePlatform() ? "Turn them on in your phone’s settings." : "Turn them on in your browser’s settings.") : copy.text}</p>
              {blocked ? (
                <>
                  <Steps items={blocked === "install" ? INSTALL_STEPS : pushSettingsSteps(phonePlatform())} />
                  <button type="button" onClick={() => setShow(false)} data-back-close="1" data-testid="push-blocked-ok" className={`${GO} mb-2`}>Got it</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={allow} disabled={busy} data-haptic="tap" data-testid="push-allow" className={GO}>{busy ? "One sec…" : "Turn on notifications"}</button>
                  <button type="button" onClick={notNow} data-back-close="1" data-testid="push-not-now" className="h-[46px] w-full text-[15px] font-semibold text-[#5F5873]">Not now</button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
