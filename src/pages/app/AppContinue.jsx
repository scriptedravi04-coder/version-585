import { listenForSmsCode } from "../../lib/smsAutofill"; // v581
import React, { useEffect, useMemo, useRef, useState } from "react";
import { isIosHomeScreenApp, newHandoffId, waitForHandoff } from "../../lib/oauthHandoff"; // v378
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, Mail, Eye, EyeOff, ShieldAlert } from "lucide-react";
import { api } from "../../lib/api";
import { pingBrandSignupVisit } from "../../lib/brandSignup"; // v446
import { trackSignupStep } from "../../lib/metaPixel"; // v500: sign-up drop-off
import { useAuth, switchAccount, ADD_FROM_KEY } from "../../contexts/AuthContext";
import { safeStorage } from "../../utils/storage";
import { rememberMediaKey } from "../../lib/mediaKey";
import { storedReferral } from "../../lib/referralCapture";
import useBusy from "../../lib/useBusy";
import ButtonSpinner from "../../components/common/ButtonSpinner";
import { OfflineSignInNotice } from "../../components/common/OfflineState"; // v334: offline → "Connect to the internet to sign in"
import { EMAIL_RE } from "../../lib/standalone";
import { openOAuth, oauthAppParams, isNative, nativeGoogleSignIn } from "../../lib/native";
import { sendPreSource, getSignupSource } from "../../lib/signupSource"; // v418: ad tags travel with the e-mail / Google sign-in
import { afterSignupPath, trackRegistration, rememberSignupIg, needsNumberPage, NUMBER_STEP } from "../../lib/afterSignup"; // v376
import { saveProgress } from "../../lib/onboardingProgress"; // v376: Instagram username from sign-up → onboarding
import BrandIgFirst, { lastBrandIg, clearBrandIg } from "../../components/signup/BrandIgFirst"; // v577: brands give their Instagram first too
import { ybHaptic } from "../../lib/haptics"; // v577: the sign-up is felt, not only seen
import Telephone from "../../components/evaHome/Telephone"; // v577
import { GlassAura, GLASS_BG, glassField } from "../../components/evaHome/GlassPage"; // v577
import PhoneHead, { MidHead, useTopOnChange } from "../../components/signup/PhoneHead"; // v577
import SafetyLines from "../../components/signup/SafetyLines"; // v577
import CreatorIgFirst from "../../components/signup/CreatorIgFirst"; // v402: Instagram username first, followers checked before any account
import { lastPrecheck, clearPrecheck } from "../../lib/signupPrecheck";

// v376 (Ravi: "111 log signup page pe aaye, sirf 3 ne account banaya — signup easy karo"):
//   1. big "Continue with Google" on top (inside the Instagram / Facebook in-app browser, where Google refuses
//      to sign in, Android opens Chrome; iPhone gets the "Open in browser" tip)
//   2. below it: Instagram username (creators) + mobile number → SMS code. Shown when the server has an SMS key
//      (GET /auth/phone/config); otherwise the email box takes its place.
//   3. no password, name or mobile at sign-up — a new email gets a code straight away (password later in Settings)
//   4. creators skip onboarding (Home → "Complete your profile"); 5. a new creator from the offer page goes back
//      to /challenge?joined=1; 6. Meta CompleteRegistration fires the moment the account is made.
const IG_RE = /^[a-z0-9._]{1,30}$/;
const cleanIg = (v) => String(v || "").trim().replace(/^.*instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#\s].*$/, "").toLowerCase();
/** v388 (QA: "+91 98765 43210" pasted into the WhatsApp box was cut to "91 98765 432" BEFORE cleaning → wrong number): clean first
 *  (digits only), drop a leading 91 / 0 only when there are MORE than 10 digits (so a real number that starts with 91 is safe),
 *  then cap at 10. Pure. */
export const waClean = (v) => {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);   // 0 98765 43210
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);  // +91 98765 43210 (also 091 …)
  return d.slice(0, 10);
};
const mobile10 = (v) => { let d = String(v || "").replace(/\D/g, ""); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); if (d.length === 11 && d.startsWith("0")) d = d.slice(1); return d; };
/** Android in-app browser → the same page in Chrome (Google sign-in works there). "" elsewhere. */
export function chromeIntentUrl(href, ua = typeof navigator !== "undefined" ? navigator.userAgent : "") {
  if (!/Android/i.test(String(ua || ""))) return "";
  try { const u = new URL(href); return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`; } catch { return ""; }
}

// Session 42 (Ravi): one email box. The app finds out if the account exists:
//   exists, same role   → "Continue with OTP" (big) · "Use password instead" (small, below)
//   Session 48 (Ravi): if the account HAS a password → password box + "Log in with password" (big)
//   and "Log in with OTP instead" (small, below). Accounts without a password keep the OTP screen.
//   exists, other role  → offer that role, or another email
//   new email           → name + mobile (+ optional password) → email code → onboarding
// Every step uses existing server routes; only POST /auth/check-email and /auth/login-otp are new.
const ROLE_LABEL = { creator: "Creator", brand: "Brand / Agency" };
const RESEND_SECONDS = 30;

// Session 43 (Ravi): no icon chip (the sparkle looked AI-made) — one plain line that says which
// side you are on, so you know where you are.
const ROLE_LINE = { creator: "a Creator", brand: "a Brand / Agency" };
function Shell({ onBack, role, mode = "in", scene = null, children }) {
  return (
    <div
      data-gp="" data-kbfit={scene ? "" : undefined} /* v583: with the keyboard open the page is exactly the part above it */ className="relative min-h-[100dvh] flex flex-col bg-[#F2F2F7] text-[#0A0A0A] overflow-x-hidden"
      style={{ overflowX: "clip" /* hidden still scrolls sideways when a box inside the slide-in gets focus */, background: GLASS_BG, fontFamily: "'DM Sans', sans-serif", paddingTop: 8 /* Session 43: #root starts below the clock */, paddingBottom: "max(env(safe-area-inset-bottom, 0px), 16px)" }}
    >
      <GlassAura top={scene ? 170 : 200} />
      {scene}
      <div className={`yb-shell-top relative z-[2] flex items-center h-14 px-4 ${scene ? "justify-end" : "justify-center"}`}>
        <button type="button" onClick={onBack} aria-label="Back" className="absolute left-3 w-10 h-10 rounded-full flex items-center justify-center active:bg-black/5" data-testid="app-back">
          <ArrowLeft size={22} />
        </button>
        {/* v330: side padding so "signing up as a Brand / Agency" never runs under the back button on 320px */}
        {mode === "login" ? null /* v408: the Log in screen works for creators AND brands — no role line */ : (
        <span className={`text-[13px] text-[#5F6672] leading-tight ${scene ? "pl-[110px] text-right whitespace-nowrap" : "px-11 text-center"}`} data-testid="app-role-line">
          <span className={scene ? "max-[359px]:hidden" : ""}>{mode === "up" ? "You're signing up as " : "You're signing in as "}</span>
          <span className="font-semibold text-[#0A0A0A]">{ROLE_LINE[role] || ROLE_LINE.creator}</span>
        </span>
        )}
      </div>
      <div className="relative z-[1] flex-1 flex flex-col px-6">{children}</div>
    </div>
  );
}

function Primary({ children, disabled, onClick, testId, type = "button" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      data-haptic="tap"
      data-testid={testId}
      className="w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold disabled:bg-[#E3DEEE] disabled:text-[#5F6672] active:scale-[0.98] transition-[transform,background-color] flex items-center justify-center gap-2"
    >
      {children}
    </button>
  );
}

// v576 (Ravi, approved prototype): while the code is checked the 6 boxes stay separate and their letters scramble;
// when it's right each box settles on its digit and turns green, one after another; a wrong code shakes the row.
const SCRAMBLE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
const reducedMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
export const CODE_SETTLE_MS = 6 * 80 + 260;

export function CodeBoxes({ value, onChange, autoFocus = true, testId, anim = "" }) {
  const ref = useRef(null);
  const [noise, setNoise] = useState("");
  const [settled, setSettled] = useState(0);
  useEffect(() => { if (autoFocus) setTimeout(() => ref.current?.focus(), 250); }, [autoFocus]);
  const spinning = anim === "scramble" || (anim === "ok" && settled < 6);
  useEffect(() => {
    if (!spinning || reducedMotion()) return undefined;
    const iv = setInterval(() => {
      let out = "";
      for (let i = 0; i < 6; i++) out += SCRAMBLE_ABC[Math.floor(Math.random() * SCRAMBLE_ABC.length)];
      setNoise(out);
    }, 55);
    return () => clearInterval(iv);
  }, [spinning]);
  useEffect(() => {
    if (anim !== "ok") { setSettled(0); return undefined; }
    if (reducedMotion()) { setSettled(6); return undefined; }
    setSettled(0);
    const iv = setInterval(() => setSettled((n) => { if (n >= 5) clearInterval(iv); return Math.min(6, n + 1); }), 80);
    return () => clearInterval(iv);
  }, [anim]);
  const locked = anim === "scramble" || anim === "ok";
  return (
    <label className="relative block mt-6" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        value={value}
        onChange={(e) => { if (!locked) onChange(e.target.value.replace(/\D/g, "").slice(0, 6)); }}
        inputMode="numeric"
        autoComplete="one-time-code" autoFocus /* v479 (iOS QA #30): code box ready the moment it shows */
        aria-label="6-digit code"
        className="absolute inset-0 w-full h-full opacity-0"
        data-testid={testId}
      />
      <motion.div className="grid grid-cols-6 gap-2" aria-hidden="true" data-anim={anim || "idle"}
        animate={anim === "bad" ? { x: [0, -8, 7, -4, 2, 0] } : { x: 0 }} transition={{ duration: 0.42 }}>
        {Array.from({ length: 6 }).map((_, i) => {
          const done = anim === "ok" && i < settled;
          const spin = !done && (anim === "scramble" || anim === "ok");
          const bad = anim === "bad";
          const active = !locked && !bad && i === Math.min(value.length, 5);
          const cls = done ? "border-[1.5px] border-[#86EFAC] bg-[#ECFDF5] text-[#047857]"
            : spin ? "border-[1.5px] border-[#DDD0FF] bg-[#F3EEFF] text-[#6D28D9] font-mono"
            : bad ? "border-[1.5px] border-[#FCA5A5] bg-white text-[#0A0A0A]"
            : active ? "border border-[#7C3AED] ring-4 ring-[#7C3AED]/10 bg-white" : "border border-[#E5E2EE] bg-white";
          return (
            <motion.div
              key={`${i}-${done ? "d" : "n"}`}
              initial={done ? { scale: 0.6, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={done ? { type: "spring", stiffness: 520, damping: 20 } : { duration: 0 }}
              className={`h-14 rounded-2xl flex items-center justify-center text-[22px] font-bold transition-colors duration-200 ${cls}`}
            >
              {spin ? (noise[i] || value[i] || "") : (value[i] || "")}
            </motion.div>
          );
        })}
      </motion.div>
    </label>
  );
}

function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, () => setLeft(RESEND_SECONDS)];
}

const step = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, x: -24, transition: { duration: 0.18 } },
};

/** iPhone / iPad (iPadOS reports a Mac with touch). Only these see "Continue with Apple". */
export function isIOSDevice(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav) return false;
  const ua = String(nav.userAgent || "");
  // v468 (Ravi): "Continue with Apple" on every Apple device — iPhone, iPad, Mac, and the Ybex iPhone app (also on a Mac).
  try { if (typeof window !== "undefined" && window.Capacitor?.getPlatform?.() === "ios") return true; } catch { /* ignore */ }
  return /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(ua);
}
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
    </svg>
  );
}
function AppleMark({ color = "#fff" }) {
  return (
    <svg width="18" height="20" viewBox="0 0 814 1000" aria-hidden="true" fill={color}>
      <path d="M788 341c-6 4-108 62-108 190 0 148 130 200 134 202-1 3-21 72-69 142-43 62-88 124-156 124s-86-40-165-40c-77 0-104 41-166 41s-106-58-156-128C44 790 0 669 0 554c0-185 120-283 239-283 63 0 115 41 155 41 38 0 97-44 169-44 27 0 125 2 190 73zM554 168c30-35 51-84 51-133 0-7-1-14-2-19-48 2-106 32-140 72-27 31-53 80-53 130 0 8 1 15 2 18 3 1 9 1 14 1 43 0 97-29 128-69z"/>
    </svg>
  );
}

export default function AppContinue() {
  const { role: roleParam } = useParams();
  const navigate = useNavigate();
  const { user, loading, login, setUser } = useAuth();
  const { isBusy, anyBusy, run } = useBusy();

  const [role, setRole] = useState(roleParam === "brand" ? "brand" : "creator");
  const [stage, setStage] = useState("email"); // email | account | otp | password | mismatch | admin | signup | verify
  // v370: the website comes here too — ?next= (e.g. /challenge) is where a login goes back to; ?email= fills the box
  const query = typeof window !== "undefined" ? window.location.search : "";
  const nextParam = useMemo(() => { try { return new URLSearchParams(query).get("next") || ""; } catch { return ""; } }, [query]);
  // v577: the first "where next" wins. setUser() also wakes the "already signed in" effect below, and its plain
  // "go to the dashboard" used to overtake a new account's own next screen.
  const left = useRef(false);
  const goAfter = (u, opts) => { if (left.current) return; left.current = true; navigate(needsNumberPage(u, { isNew: Boolean(opts?.justCreated) }) ? `${NUMBER_STEP}?${new URLSearchParams({ via: "email", ...(nextParam ? { next: nextParam } : {}) })}` : afterSignupPath(u, nextParam, opts), { replace: true }); }; // v376: creators skip onboarding
  const [email, setEmail] = useState(() => { try { return new URLSearchParams(query).get("email") || ""; } catch { return ""; } });
  const [account, setAccount] = useState(null); // answer of /auth/check-email
  const [code, setCode] = useState("");
  const [codeAnim, setCodeAnim] = useState(""); // v576: "" | scramble | ok | bad (CodeBoxes)
  const settleCode = async () => {
    ybHaptic("success");
    setCodeAnim("ok");
    if (import.meta.env.MODE !== "test" && !reducedMotion()) await new Promise((r) => setTimeout(r, CODE_SETTLE_MS));
  };
  const failCode = () => { ybHaptic("error"); setCodeAnim("bad"); setTimeout(() => setCodeAnim(""), 480); };
  useEffect(() => { setCodeAnim(""); }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [resendLeft, startResend] = useCountdown();
  const emailRef = useRef(null);

  // v376: mobile + SMS code
  const [phoneOn, setPhoneOn] = useState(false);
  // v378 (Ravi: Fast2SMS Smart OTP): "whatsapp" or "sms" — the server says where the code goes.
  const [otpCh, setOtpCh] = useState("sms");
  const smsAuto = useRef(false), smsStop = useRef(null); // v581: Android app — the code fills itself from the SMS
  const [smsCode, setSmsCode] = useState("");
  const waitForSms = async () => { smsStop.current?.(); setSmsCode(""); smsStop.current = await listenForSmsCode(setSmsCode, { auto: smsAuto.current }); };
  useEffect(() => () => smsStop.current?.(), []);
  const [showEmail, setShowEmail] = useState(() => { try { return Boolean(new URLSearchParams(query).get("email")); } catch { return false; } });
  const [mobile, setMobile] = useState("");
  const [typing, setTyping] = useState(false); // v577: the mobile box was tapped → the other ways leave, the telephone falls in
  const mobileRef = useRef(null);
  const [brandIgDone, setBrandIgDone] = useState(() => { try { const q = new URLSearchParams(query); return Boolean(q.get("email")) || q.get("login") === "1" || Boolean(lastBrandIg()); } catch { return false; } }); // v577
  const [igName, setIgName] = useState(() => lastPrecheck()?.username || "");
  // v402: a new creator answers the Instagram username first (followers checked before any account / code e-mail)
  const [igPassed, setIgPassed] = useState(() => Boolean(lastPrecheck()?.username));
  useEffect(() => {
    if (import.meta.env.VITE_TARGET === "ios") return undefined; // v527 (Apple 5.6): iPhone app = email + password / code for everyone, in every country
    let alive = true;
    Promise.resolve().then(() => api.get("auth/phone/config", { bypassCache: true })).then(({ data }) => {
      if (!alive) return;
      const on = Boolean(data?.enabled);
      const ch = data?.channel === "whatsapp" ? "whatsapp" : "sms";
      setPhoneOn(on); setOtpCh(ch); smsAuto.current = Boolean(data?.auto);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const m10 = mobile10(mobile);
  const mobileOk = /^[6-9]\d{9}$/.test(m10);
  const igClean = cleanIg(igName);
  const igOk = !igName.trim() || IG_RE.test(igClean);

  const cleanEmail = email.trim().toLowerCase();
  const emailOk = EMAIL_RE.test(cleanEmail);

  // v446: Admin → Growth → brand funnel counts brand sign-up page opens (anonymous, once per device per 10 min server-side)
  useEffect(() => {
    if (role !== "brand") return;
    pingBrandSignupVisit();
  }, [role]);

  // Already logged in (e.g. back button after login): leave the auth screens.
  useEffect(() => {
    if (!loading && user) goAfter(user);
  }, [user, loading, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setError(""); }, [stage]);
  // v376: the creators' join screen opens without the keyboard (it would cover Continue with Google)
  // v415: brands from ads land here on a phone — no keyboard popping up over "Continue with Google" (desktop still focuses)
  const touchOnly = () => { try { return window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(pointer: fine)").matches; } catch { return false; } };
  useEffect(() => { if (stage === "email" && !(role === "creator" && !showLogin) && !(role === "brand" && touchOnly())) setTimeout(() => emailRef.current?.focus(), 300); }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = () => {
    // v487 (Ravi: login page par "Back to Ravi Sharma" button hatao): the ← arrow itself goes back to the account the
    // person was adding from (the floating button is gone)
    if (stage === "email") { let from = null; try { from = sessionStorage.getItem(ADD_FROM_KEY); } catch { from = null; } if (from) return switchAccount(from); }
    // v577: every choice goes back to "Choose how to log in"
    if (stage === "email" && emailJoin && joinStep !== "email") { setJoinStep("email"); setJoinCode(""); setProof(""); setError(""); return undefined; }
    if (stage === "email" && showEmail && phoneOn) { setError(""); setTyping(false); return setShowEmail(false); }
    if (stage === "email" && typing && phoneMode) { setError(""); mobileRef.current?.blur(); return setTyping(false); }
    if (stage === "email" && role === "creator" && showLogin && /[?&]login=1\b/.test(query)) { // v408: opened as Log in → back to where they were
      if (typeof window !== "undefined" && Number(window.history.state?.idx) > 0) return navigate(-1);
      return navigate("/app", { replace: true });
    }
    if (stage === "email" && role === "creator" && showLogin) { setError(""); return setShowLogin(false); }
    // v408 (QA #6): the join form goes back to the Instagram screen (not out of sign-up)
    if (stage === "email" && role === "brand" && brandIgDone && lastBrandIg()) { setError(""); clearBrandIg(); return setBrandIgDone(false); } // v577
    if (stage === "email" && role === "creator" && !showLogin && igPassed) { setError(""); clearPrecheck(); return setIgPassed(false); }
    // v408 (QA #6: back on the Instagram screen opened /app — the Diwali page visitor lost the offer): go back to the page
    // they came from inside the site (challenge / offer / landing); only a direct visit falls back to /app.
    if (stage === "email" && typeof window !== "undefined" && Number(window.history.state?.idx) > 0) return navigate(-1);
    if (stage === "email") return navigate({ pathname: "/app", search: query }, { replace: true });
    // Session 48: password is the first screen for accounts that have one, so back goes to the email box.
    if (stage === "password") { setPassword(""); return setStage("email"); }
    if (stage === "otp") return setStage(account?.has_password ? "password" : "account");
    if (stage === "verify") return setStage("email");
    if (stage === "phoneotp") { setCode(""); return setStage("email"); }
    setCode(""); setPassword("");
    setStage("email");
  };

  const finishLogin = (data) => {
    safeStorage.setItem("ybex_token", data.token);
    try { if (cleanEmail) window.localStorage.setItem("ybex_last_email", cleanEmail.toLowerCase()); } catch { /* private mode */ }
    safeStorage.setItem("ybex_user", JSON.stringify(data.user));
    try { rememberMediaKey(data); } catch { /* older answer without media key */ }
    setUser(data.user);
    trackRegistration(data.user); // v376: only when the account is new (made in the last hour)
    goAfter(data.user);
  };

  const accountStatusError = (err) => {
    const d = err?.response?.data || {};
    if (["ACCOUNT_DELETED", "ACCOUNT_BANNED", "ACCOUNT_SUSPENDED"].includes(d.code)) {
      navigate("/account-status", { state: { status: d.code, message: d.detail, user_id: d.user_id, role: d.role } });
      return true;
    }
    return false;
  };

  // 1. Email → does the account exist?
  const checkEmail = () => run("check", async () => {
    if (!emailOk) { setError("Please enter a valid email address."); return; }
    try {
      const { data } = await api.post("auth/check-email", { email: cleanEmail });
      setAccount(data);
      if (!data?.exists) sendPreSource(api, cleanEmail); // v418
      // v408 (Ravi 5 Nov): on the creator Log in screen a NEW email must not make an account without the Instagram check —
      // send them to Join (Instagram first). Brands still sign up straight away.
      if (!data?.exists && role === "creator" && showLogin) {
        setError("No Ybex account with this email yet. Join with your Instagram first — it takes 10 seconds.");
        setNoAccount(true);
        return;
      }
      if (!data?.exists) { trackSignupStep(role, 2, "email_entered"); await createAccountNow(); return; } // v376: no form — the code goes out straight away (v500: step 2)
      if (data.role === "admin") { setStage("admin"); return; }
      // v408: the Log in screen is for creators AND brands — a brand's email just logs in as a brand (no "wrong side" screen)
      if (data.role && data.role !== role && role === "creator" && showLogin) {
        // v487 (Ravi's video: "account switch pe do baar email maangta hai"): the brand screen can open fresh, so the
        // email travels with it (?email=…&go=1) and is checked again on its own — no second typing.
        const q2 = new URLSearchParams(query || ""); q2.set("email", cleanEmail); q2.set("go", "1");
        setRole(data.role); navigate({ pathname: `/app/continue/${data.role}`, search: `?${q2}` }, { replace: true });
        setStage(data.has_password ? "password" : "account"); return;
      }
      if (data.role && data.role !== role) { setStage("mismatch"); return; }
      setStage(data.has_password ? "password" : "account");
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not check this email. Please try again.");
    }
  });

  // v487: arrived from the creator Log in with the email already checked → carry on without asking again
  const autoGoDone = useRef(false);
  useEffect(() => {
    if (autoGoDone.current) return;
    let go = false; try { go = new URLSearchParams(query).get("go") === "1"; } catch { go = false; }
    if (go && emailOk && stage === "email") { autoGoDone.current = true; checkEmail(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 2a. Send the login code.
  const sendLoginCodeNow = async () => {
    try {
      const { data } = await api.post("auth/login-otp", { email: cleanEmail, app_role: role });
      setCode(data?.otp || ""); // test mode only: the server returns the code
      startResend();
      setStage("otp");
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not send the code. Please try again.");
    }
  };
  const sendLoginCode = () => run("send", sendLoginCodeNow);

  // 2b. Check the login code.
  const verifyLoginCode = (value = code) => run("verify", async () => {
    if (value.length !== 6) return;
    try {
      setCodeAnim("scramble");
      const { data } = await api.post("auth/login", { email: cleanEmail, otp: value, app_role: role });
      if (data?.token) { await settleCode(); finishLogin(data); }
      else { failCode(); setError("Could not log in. Please try again."); }
    } catch (err) {
      failCode();
      if (accountStatusError(err)) return;
      if (err?.response?.data?.code === "ADMIN_ACCOUNT") { setStage("admin"); return; }
      setCode("");
      setError(err?.response?.data?.detail || "That code did not work. Please try again.");
    }
  });

  /** v577: the email of this account was never proved → a new code, then the same code page. (It used to open an empty page.) */
  const proveEmail = async () => {
    try { const { data } = await api.post("auth/resend-verification-otp", { email: cleanEmail }); setCode(data?.otp || ""); startResend(); setStage("verify"); }
    catch (err) { setError(err?.response?.data?.detail || "Could not send the code. Please try again."); }
  };

  // 2c. Password instead.
  const passwordLogin = () => run("password", async () => {
    try {
      const u = await login(cleanEmail, password, role);
      if (u?.requiresVerification) { await proveEmail(); return; }
      goAfter(u);
    } catch (err) {
      if (accountStatusError(err)) return;
      if (err?.response?.data?.code === "ADMIN_ACCOUNT") { setStage("admin"); return; }
      if (err?.response?.data?.code === "EMAIL_NOT_VERIFIED") { await proveEmail(); return; }
      setError(err?.response?.data?.detail || "Wrong email or password.");
    }
  });

  // 3. New account. v376: email only — name, mobile and password come later (onboarding / Settings).
  // v376 (Ravi: "Join Now pe sirf ek screen … saare creators ke liye, brands purana"): creators join with Instagram
  // username + email + WhatsApp on ONE screen — no code, no password — and are in straight away (email confirmed
  // later by a link). "Already on Ybex? Log in" opens the usual email-code login. Brands keep the email-code sign-up.
  const [noAccount, setNoAccount] = useState(false);
  // v408: a new Google account from the Log in / Join screen comes back here with ?gp=<id>&ge=<email> (no account yet)
  const googlePending = (() => { try { const q = new URLSearchParams(query); const id = q.get("gp") || ""; return /^[a-f0-9]{32}$/.test(id) ? { id, email: q.get("ge") || "" } : null; } catch { return null; } })(); // v408: Log in with an email that has no account
  // v577: Instagram was already checked on this device → the account is made at once. (It used to land on the login page again.)
  const [finishing, setFinishing] = useState(() => Boolean(googlePending && lastPrecheck()?.username));
  const pendingDone = useRef("");
  useEffect(() => {
    const id = googlePending?.id || "", ig = lastPrecheck()?.username;
    if (!id || pendingDone.current === id) return;
    pendingDone.current = id;
    if (!ig) { setIgPassed(false); setFinishing(false); return; }
    setFinishing(true); setError("");
    api.post("auth/oauth/pending/complete", { pending: id, instagram: ig }).then(({ data }) => {
      if (!data?.token) throw new Error("no token");
      navigate(`/app/oauth#${new URLSearchParams({ token: data.token, role: data.role || "creator" }).toString()}`, { replace: true });
    }).catch((x) => {
      const d = x?.response?.data || {};
      setFinishing(false);
      if (d.code === "LOW_FOLLOWERS") { setIgPassed(false); return; }
      setError(d.error || d.detail || "Couldn't finish the sign-in. Please pick it again.");
    });
  }, [googlePending?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showLogin, setShowLogin] = useState(() => { try { const q = new URLSearchParams(query); return Boolean(q.get("email")) || q.get("login") === "1"; } catch { return false; } }); // v408: ?login=1 from the welcome screen
  const [loginHint, setLoginHint] = useState(""); // v577: "yu•••@gmail.com" of the account that already has this Instagram
  const [waNumber, setWaNumber] = useState("");
  const [fieldErr, setFieldErr] = useState("");
  const wa10 = mobile10(waNumber);
  const waOk = /^[6-9]\d{9}$/.test(wa10);
  const detailsOk = IG_RE.test(igClean) && waOk;
  const finishNewCreator = (data, method) => {
    safeStorage.setItem("ybex_token", data.token);
    safeStorage.setItem("ybex_user", JSON.stringify(data.user));
    try { window.localStorage.setItem("ybex_last_email", cleanEmail); } catch { /* private mode */ }
    try { rememberMediaKey(data); } catch { /* fine */ }
    rememberSignupIg(igClean);
    trackRegistration(data.user, method, true); // Meta CompleteRegistration — the account was just made
    // onboarding opens with the username in; the numbers are fetched from Instagram now (like the waitlist)
    saveProgress({ flow: "creator_mobile", page: "identity", pos: null, answers: { instagramHandle: igClean }, basicsDone: false, merge: true }).catch(() => {});
    Promise.resolve().then(() => api.post("creator/instagram/lookup", { username: igClean })).catch(() => {});
    setUser(data.user);
    goAfter(data.user, { justCreated: true });
  };
  // Ravi (final): email first → the code opens right under it → Instagram + WhatsApp open under that → Join.
  const [joinStep, setJoinStep] = useState("email"); // email | code | details
  const [joinCode, setJoinCode] = useState("");
  const [proof, setProof] = useState("");
  const toLogin = async (d) => {
    // an email that already has an account → the normal login (password slides open, or the email code)
    setAccount({ exists: true, role: d.role, has_password: d.has_password });
    setShowLogin(true);
    setJoinStep("email");
    if (d.role && d.role !== role) { setStage("mismatch"); return; }
    if (d.has_password) { setStage("password"); return; }
    await sendLoginCodeNow();
  };
  const joinSendCode = () => run("quick", async () => {
    setFieldErr("");
    if (!emailOk) { setFieldErr("email"); setError("Please enter a valid email address."); return; }
    try {
      const { data } = await api.post("auth/join/send-code", { email: cleanEmail });
      sendPreSource(api, cleanEmail); // v418
      if (igClean) api.post("public/ig-lead", { username: igClean, email: cleanEmail }).catch(() => {}); // v488: left sign-up gets a way to reach them
      setJoinCode(data?.otp || "");
      startResend();
      setJoinStep("code"); ybHaptic("ring");
    } catch (err) {
      const d = err?.response?.data || {};
      if (d.code === "ACCOUNT_EXISTS") { await toLogin(d); return; }
      if (d.code === "ADMIN_ACCOUNT") { setStage("admin"); return; }
      setError(d.detail || "Could not send the code. Please try again.");
    }
  });
  const joinVerify = (value = joinCode) => run("verify", async () => {
    if (value.length !== 6) return;
    try {
      setCodeAnim("scramble");
      const { data } = await api.post("auth/join/verify-code", { email: cleanEmail, otp: value });
      await settleCode();
      setCodeAnim(""); setError("");
      setProof(data?.proof || "");
      setJoinStep("details");
    } catch (err) {
      failCode();
      setJoinCode("");
      setError(err?.response?.data?.detail || "That code did not work. Please try again.");
    }
  });
  const joinResend = () => run("resend", async () => {
    try { const { data } = await api.post("auth/join/send-code", { email: cleanEmail }); if (data?.otp) setJoinCode(data.otp); startResend(); toast.success("New code sent"); }
    catch (err) { setError(err?.response?.data?.detail || "Could not send a new code."); }
  });
  const quickJoin = () => run("quick", async () => {
    setFieldErr("");
    if (!IG_RE.test(igClean)) { setIgPassed(false); setError("Enter your Instagram username (letters, numbers, . and _)."); return; }
    if (!waOk) { setFieldErr("whatsapp"); setError("Enter your 10-digit mobile number."); return; }
    try {
      const { data } = await api.post("auth/quick-join", { email: cleanEmail, instagram: igClean, whatsapp: wa10, proof, referral_code: storedReferral() || null });
      if (!data?.token || !data?.user) { setError("Could not create the account. Please try again."); return; }
      finishNewCreator(data, "email");
    } catch (err) {
      const d = err?.response?.data || {};
      if (d.code === "ACCOUNT_EXISTS") { await toLogin(d); return; }
      if (d.code === "LOW_FOLLOWERS") { setIgPassed(false); setError(""); return; } // v402: back to the Instagram step (its page explains)
      if (d.code === "EMAIL_NOT_VERIFIED") { setProof(""); setJoinStep("email"); }
      if (d.field === "instagram") { setIgPassed(false); toast.error(d.detail || "Please check your Instagram username."); return; } // v577: it is given on its own page
      if (d.field) setFieldErr(d.field);
      setError(d.detail || "Could not create the account. Please try again.");
    }
  });
  const joinSubmit = () => {
    if (joinStep === "details") return quickJoin();
    if (joinStep === "code") { if (joinCode.length === 6) return joinVerify(); setError("Enter the 6-digit code from your email first."); return undefined; }
    return joinSendCode();
  };
  const createAccountNow = async () => {
    try {
      const { data } = await api.post("auth/signup", { email: cleanEmail, name: "", passwordless: true, role, phone: "", referral_code: storedReferral() || null });
      if (data?.requiresVerification) {
        setCode(data.otp || "");
        startResend();
        setStage("verify");
      } else {
        setError(data?.detail || "Could not create the account. Please try again.");
      }
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not create the account. Please try again.");
    }
  };

  // 4. Mobile + SMS code (v376)
  const sendPhoneCode = () => run("phone", async () => {
    if (!mobileOk) { setError("Please enter a valid 10-digit mobile number."); return; }
    if (!igOk) { setError("Instagram username: letters, numbers, dots and underscores only."); return; }
    try {
      if (otpCh === "sms") await waitForSms();
      const { data } = await api.post("auth/phone/send", { phone: m10 });
      if (igClean) api.post("public/ig-lead", { username: igClean, phone: m10 }).catch(() => {}); // v488
      setCode(data?.otp || "");
      startResend();
      setStage("phoneotp"); ybHaptic("ring");
    } catch (err) {
      smsStop.current?.();
      setError(err?.response?.data?.detail || (viaWa ? "Could not send the WhatsApp code. Please try again." : "Could not send the SMS. Please try again."));
    }
  });
  const verifyPhoneCode = (value = code) => run("verify", async () => {
    if (value.length !== 6) return;
    try {
      setCodeAnim("scramble");
      const { data } = await api.post("auth/phone/verify", { phone: m10, otp: value, role, instagram: igClean || undefined, ...(role === "creator" && showLogin ? { login: true } : {}) });
      if (!data?.token || !data?.user) { failCode(); setError("Could not log in. Please try again."); return; }
      await settleCode();
      safeStorage.setItem("ybex_token", data.token);
      safeStorage.setItem("ybex_user", JSON.stringify(data.user));
      try { rememberMediaKey(data); } catch { /* fine */ }
      if (igClean && role === "creator" && data.is_new) { // v576 (QA ONB-07): only a new account gets the seed save
        rememberSignupIg(igClean);
        // onboarding opens with the username filled in (and fetches the numbers from it)
        saveProgress({ flow: "creator_mobile", page: "identity", pos: null, answers: { instagramHandle: igClean }, basicsDone: false, merge: true }).catch(() => {});
      }
      if (data.role_switched) toast(`This number is a ${data.role_switched === "brand" ? "Brand" : "Creator"} account — we opened it for you.`); // v576 (QA MOB-003)
      if (data.is_new) trackRegistration(data.user, "phone", true);
      setUser(data.user);
      goAfter(data.user, { justCreated: Boolean(data.is_new) });
    } catch (err) {
      failCode();
      if (accountStatusError(err)) return;
      const d = err?.response?.data || {};
      if (d.code === "ROLE_MISMATCH" && (d.role === "creator" || d.role === "brand")) { setError(d.detail); return; }
      if (d.code === "LOW_FOLLOWERS") { setIgPassed(false); setStage("email"); setCode(""); setError(""); return; } // v402
      if (d.code === "EMAIL_ACCOUNT") { setCode(""); setStage("email"); setShowEmail(true); if (role === "creator") setShowLogin(true); toast.error(d.detail, { duration: 9000 }); return; } // v577: this number is only a contact number there
      if (d.code === "NO_ACCOUNT") { setCode(""); setStage("email"); setShowLogin(false); setError(d.detail); return; } // v576
      setCode("");
      setError(d.detail || "That code did not work. Please try again.");
    }
  });
  useEffect(() => { // v581: the SMS can arrive before the "sent" answer — use it once the code screen is up and nothing is running
    if (!smsCode || stage !== "phoneotp" || anyBusy) return;
    setSmsCode(""); setCode(smsCode); verifyPhoneCode(smsCode);
  }, [smsCode, stage, anyBusy]); // eslint-disable-line react-hooks/exhaustive-deps
  const resendPhone = () => run("resend", async () => {
    try { if (otpCh === "sms") await waitForSms(); const { data } = await api.post("auth/phone/send", { phone: m10 }); setCode(data?.otp || ""); setError(""); startResend(); toast.success("New code sent"); } // v576 (QA MOB-006): the old typed code is cleared
    catch (err) { setError(err?.response?.data?.detail || "Could not send a new code."); }
  });

  const verifySignupCode = (value = code) => run("verify", async () => {
    if (value.length !== 6) return;
    try {
      setCodeAnim("scramble");
      const { data } = await api.post("auth/verify-email", { email: cleanEmail, otp: value });
      if (data?.token && data?.user) {
        await settleCode();
        safeStorage.setItem("ybex_token", data.token);
        try { if (cleanEmail) window.localStorage.setItem("ybex_last_email", cleanEmail.toLowerCase()); } catch { /* private mode */ }
        safeStorage.setItem("ybex_user", JSON.stringify(data.user));
        try { rememberMediaKey(data); } catch { /* fine */ }
        setUser(data.user);
        trackRegistration(data.user, "email", true); // v376: the account was just made
        goAfter(data.user, { justCreated: true });
      } else {
        failCode();
        setError("Could not verify. Please try again.");
      }
    } catch (err) {
      failCode();
      setCode("");
      setError(err?.response?.data?.detail || "That code did not work. Please try again.");
    }
  });

  const resend = (kind) => run("resend", async () => {
    try {
      if (kind === "login") {
        const { data } = await api.post("auth/login-otp", { email: cleanEmail, app_role: role });
        if (data?.otp) setCode(data.otp);
      } else {
        const { data } = await api.post("auth/resend-verification-otp", { email: cleanEmail });
        if (data?.otp) setCode(data.otp);
      }
      startResend();
      toast.success("New code sent");
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not send a new code.");
    }
  });

  const pwOpen = stage === "password"; // v372: password opens inside the email screen
  const otherRole = useMemo(() => (account?.role === "brand" ? "brand" : "creator"), [account]);

  const ErrorLine = error ? <p className="mt-3 text-[13px] text-[#DC2626]" role="alert" data-testid="app-error">{error}</p> : null;
  const Terms = (
    <p className="yb-kb-terms mt-auto pt-8 text-center text-[12px] leading-relaxed text-[#5F6672]" /* v549 (QA YBX-08): 4.5:1 contrast */>
      {/* v334: Google / Apple sign-up skips the 18+ checkbox, so the line says it (Terms: 18+ only) */}
      By continuing you confirm you are 14 or older and accept the <a href="/info/terms" target="_blank" rel="noopener noreferrer" className="underline">Terms</a> and{" "}
      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline">Privacy Policy</a>.
    </p>
  );
  // v286: Google / Apple — same window (pop-ups don't come back inside the installed app).
  const showApple = isIOSDevice();
  // v371: Google blocks sign-in inside the Instagram / Facebook in-app browser (ads open there) — show email first
  const inAppBrowser = typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|FB_IAB|FBIOS/i.test(navigator.userAgent || "");
  const startOAuth = (provider, opts = {}) => run(provider, async () => {
    if (!showLogin) trackSignupStep(role, 2, provider === "google" ? "google_chosen" : `${provider}_chosen`); // v500
    try {
      // v378: Android / iPhone app → the phone's own Google account list (no "add new account" browser page)
      if (provider === "google" && isNative()) {
        try {
          const d = await nativeGoogleSignIn(role, { join: Boolean(opts.join) });
          if (d?.pending) { navigate(`/app/continue/creator?${new URLSearchParams({ gp: d.pending, ge: d.email || "" }).toString()}`, { replace: true }); return; } // v408
          try { window.sessionStorage.setItem("ybex_oauth_via", provider); } catch { /* private mode */ }
          if (d?.token) { navigate(`/app/oauth#${new URLSearchParams({ token: d.token, role: d.role || role || "" }).toString()}`, { replace: true }); return; }
        } catch (e) {
          if (e?.cancelled) return;
          setError(e?.code === "banned" ? "This account has been banned. Please contact support." : "Google sign-in didn't work. Please try again or use your email.");
          return;
        }
      }
      const handoff = isIosHomeScreenApp() ? newHandoffId() : ""; // v378: iPhone Home Screen app — see lib/oauthHandoff.js
      const { data } = await api.get("auth/oauth/url", { params: { provider, role, ...(handoff ? { handoff } : {}), ...(opts.join ? { join: "1" } : {}), ...oauthAppParams(), ...(() => { const s = getSignupSource(); return s && (s.utm_source || s.fbclid || s.gclid) ? { src: JSON.stringify({ utm_source: s.utm_source, utm_medium: s.utm_medium, utm_campaign: s.utm_campaign, fbclid: s.fbclid, gclid: s.gclid }) } : {}; })() }, bypassCache: true });
      if (handoff) waitForHandoff(handoff, (d) => navigate(d?.pending
        ? `/app/continue/creator?${new URLSearchParams({ gp: d.pending, ge: d.email || "" }).toString()}` // v408
        : `/app/oauth#${new URLSearchParams({ token: d.token, role: d.role || role || "" }).toString()}`, { replace: true }));
      // v370: on the website Google comes back to /app/oauth in this tab — it reads the side and the page to return to
      if (!isNative()) { try { window.sessionStorage.setItem("ybex_oauth_role", role || ""); window.sessionStorage.setItem("ybex_oauth_next", nextParam || ""); window.sessionStorage.setItem("ybex_oauth_via", provider); } catch { /* private mode */ } }
      if (data?.url && handoff) { const w = window.open(data.url, "_blank"); if (!w) window.location.href = data.url; return; } // v378: keep the app page alive under the sheet
      if (data?.url) { await openOAuth(data.url); return; } // v335: phone browser sheet inside the iPhone app
      setError("Could not open sign-in. Please use your email.");
    } catch (e) {
      setError(e?.response?.data?.error || "Could not open sign-in. Please use your email.");
    }
  });
  // v376: in the Instagram / Facebook browser Google says "disallowed_useragent" — on Android hand the page to Chrome
  const googleTap = () => {
    if (inAppBrowser) {
      const intent = chromeIntentUrl(window.location.href);
      if (intent) { window.location.href = intent; return; }
    }
    startOAuth("google", { join: role === "creator" }); // v408: creators — a NEW Google account first checks Instagram (no account yet)
  };
  const joinMode = role === "creator" && !showLogin && !pwOpen; // v376: creators' one-screen sign-up
  // v378: creators join with WhatsApp number + code (Fast2SMS Smart OTP on WhatsApp); "Use email instead" → the email join.
  const waJoin = joinMode && phoneOn && !showEmail;
  const emailJoin = joinMode && !waJoin;
  const phoneMode = !emailJoin && phoneOn && !showEmail && !pwOpen; // v576 (Ravi): creators log in with mobile + SMS code as well (v408 was Google + email only)
  const viaWa = otpCh === "whatsapp";
  const canOpenChrome = inAppBrowser && Boolean(chromeIntentUrl(typeof window !== "undefined" ? window.location.href : ""));
  const EmailChip = (
    <button type="button" onClick={() => setStage("email")} className="mt-1 mx-auto inline-flex items-center gap-1.5 text-[14px] text-[#5F6672] max-w-full min-h-[36px]">
      {/* v330: long emails truncate instead of pushing "Change" off screen */}
      <Mail size={14} className="shrink-0" /> <span className="font-medium text-[#0A0A0A] truncate min-w-0">{cleanEmail}</span> <span className="text-[#7C3AED] font-semibold shrink-0">Change</span>
    </button>
  );

  const igFirst = joinMode && stage === "email" && !igPassed;
  // v577 (approved prototype): a new brand gives its Instagram page first (skipped for Log in, a link with an e-mail, or once done)
  const brandIgFirst = role === "brand" && stage === "email" && !pwOpen && !brandIgDone;
  const numberStep = emailJoin && stage === "email" && !igFirst && joinStep === "details"; // email proved → the number, no code
  const choosing = stage === "email" && !pwOpen && !igFirst && !brandIgFirst && (phoneMode ? !typing : !showEmail && !phoneOn && joinStep === "email");
  const phoneScene = (phoneMode && typing && stage === "email" && !igFirst && !brandIgFirst) || numberStep || stage === "phoneotp";
  useTopOnChange(stage, joinStep, igFirst, brandIgFirst, showEmail, showLogin);
  const googleOk = !inAppBrowser || canOpenChrome;
  const WAY = "w-full h-[56px] rounded-[20px] flex items-center justify-center gap-2.5 text-[15.5px] font-bold text-[#140B24] active:scale-[0.98] transition-transform disabled:opacity-60";
  /** The other ways in, one under the other. */
  const Ways = (withEmail) => (
    <div data-testid="app-oauth-row" className="grid gap-2.5" style={{ animation: "gp-in .5s .15s both" }}>
      {googleOk && (
        <button type="button" onClick={googleTap} disabled={anyBusy} data-haptic="tap" data-testid="app-oauth-google" className={WAY} style={glassField}>
          {isBusy("google") ? <ButtonSpinner /> : (<><GoogleMark /> Continue with Google</>)}
        </button>
      )}
      {showApple && (
        <button type="button" onClick={() => startOAuth("apple")} disabled={anyBusy} data-haptic="tap" data-testid="app-oauth-apple" className={WAY} style={glassField}>
          {isBusy("apple") ? <ButtonSpinner /> : (<><AppleMark color="#0A0A0A" /> Continue with Apple</>)}
        </button>
      )}
      {withEmail && (
        <button type="button" onClick={() => { setError(""); setShowEmail(true); setTimeout(() => emailRef.current?.focus(), 250); }} disabled={anyBusy} data-haptic="tap" data-testid="app-use-email" className={WAY} style={glassField}>
          <Mail size={18} /> Continue with email
        </button>
      )}
      {inAppBrowser && !canOpenChrome && <p className="text-center text-[12.5px] leading-snug text-[#5F6672]" data-testid="app-inapp-tip">For Google, tap ⋯ at the top and choose “Open in browser”.</p>}
    </div>
  );
  const Or = <div className="my-4 flex items-center gap-3 text-[12.5px] text-[#5F6672]" aria-hidden="true"><span className="flex-1 h-px bg-[#E0DAEE]" />or<span className="flex-1 h-px bg-[#E0DAEE]" /></div>;
  const CHOOSE = "Choose how to log in", CHOOSE_SUB = "Pick any one. It takes 10 seconds.";
  const MAIL_BOX = "w-full h-[60px] rounded-[20px] px-[18px] text-[17px] text-[#140B24] outline-none focus:ring-[5px] focus:ring-[#8B5CF6]/15 placeholder:text-[#7A768A]";
  const PhoneBox = (value, onChange, testId, extra = {}) => (
    <div className="flex items-center h-[60px] rounded-[20px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={glassField}>
      <span className="pl-4 pr-2.5 text-[17px] text-[#5F6672] border-r border-[#E5E2EE]">+91</span>
      <input value={value} onChange={onChange} inputMode="numeric" autoComplete="tel-national" placeholder="Mobile number" aria-label="Mobile number" data-testid={testId}
        className="flex-1 min-w-0 h-full bg-transparent px-3.5 text-[17px] outline-none" {...extra} />
    </div>
  );
  return (
    <Shell onBack={back} role={role} mode={stage === "verify" ? "up" : role === "creator" && showLogin && stage === "email" ? "login" : "in"}
      scene={phoneScene ? <Telephone digits={stage === "phoneotp" ? 10 : numberStep ? wa10.length : m10.length} ring={stage === "phoneotp" ? (codeAnim === "ok" ? "ok" : code.length === 6 ? "code" : "") : ""} /> : null}>
      {finishing ? <div className="flex-1 flex flex-col items-center justify-center pb-28" role="status" data-testid="app-finishing"><ButtonSpinner /><p className="mt-3 text-[15px] text-[#5F5873]">Creating your account…</p></div> : (
      <AnimatePresence mode="wait">
        {igFirst && (
          <motion.div key="email" {...step} className="flex-1 flex flex-col">{/* same key as the email screen: "Log in" swaps in place, no exit wait */}
            <CreatorIgFirst initial={igName} googlePending={googlePending} onGoogle={googleOk ? googleTap : null}
              onPass={(r) => { setIgName(r.username || ""); setIgPassed(true); setError(""); }}
              onLogin={(acc) => { setError(""); setTyping(false); setLoginHint(acc?.email_hint || ""); setShowLogin(true); }}
              footer={<>
                <button type="button" data-testid="app-switch-role"
                  onClick={() => { setRole("brand"); setError(""); navigate({ pathname: "/app/continue/brand", search: query }, { replace: true }); }}
                  className="mt-4 self-center min-h-[40px] px-2 text-[13.5px] font-semibold text-[#5F6672]">
                  Not a creator? <span className="text-[#7C3AED]">Continue as a Brand / Agency</span>
                </button>
                {Terms}
              </>} />
          </motion.div>
        )}
        {brandIgFirst && (
          <motion.div key="email" {...step} className="flex-1 flex flex-col">
            <BrandIgFirst initial={lastBrandIg()?.username || ""} onPass={() => { setError(""); setBrandIgDone(true); }} onLogin={() => { setError(""); setBrandIgDone(true); }}
              footer={<>
                <button type="button" data-testid="app-switch-role"
                  onClick={() => { setRole("creator"); setError(""); navigate({ pathname: "/app/continue/creator", search: query }, { replace: true }); }}
                  className="mt-2 self-center min-h-[40px] px-2 text-[13.5px] font-semibold text-[#5F6672]">
                  Not a brand? <span className="text-[#7C3AED]">Continue as a Creator</span>
                </button>
                {Terms}
              </>} />
          </motion.div>
        )}
        {(stage === "email" || stage === "password") && !igFirst && !brandIgFirst && (
          // v372 (Ravi: "email verify hote hi password usi screen mein animation se khule, saath mein 'Log in with OTP
          // instead'"): an account with a password no longer moves to another screen — the email box locks with
          // "Verified · Change" and the password box opens below it, with the OTP way right under the button.
          <motion.form key="email" {...step} className="flex-1 flex flex-col" onSubmit={(e) => { e.preventDefault(); if (pwOpen) passwordLogin(); else if (emailJoin) joinSubmit(); else if (phoneMode) sendPhoneCode(); else checkEmail(); }}>
            <div className={phoneScene ? "yb-kb-head" : ""} style={{ minHeight: phoneScene ? 262 : 118, transition: "min-height .45s cubic-bezier(.2,.8,.2,1)" }}>
              {pwOpen ? <MidHead title="Welcome back">Enter your password, or log in with a code from your email.</MidHead>
                : phoneMode && typing ? <PhoneHead title={viaWa ? "Your WhatsApp number?" : "Your mobile number?"}>{`We'll send a 6-digit code${viaWa ? " on WhatsApp" : ""} to verify it.`}</PhoneHead>
                : numberStep ? <PhoneHead title="Enter your mobile number">Email done. Just this, no code needed.</PhoneHead>
                : emailJoin && joinStep === "code" ? <MidHead title="Enter the code:">Sent to <b className="font-semibold text-[#140B24] break-all">{cleanEmail}</b>. <button type="button" onClick={back} className="min-h-[32px] font-bold text-[#7C3AED]">Change</button></MidHead>
                : choosing ? <MidHead title={CHOOSE}>{showLogin && loginHint ? <>Your account: <b className="font-semibold text-[#140B24]" data-testid="app-login-hint">{loginHint}</b></> : CHOOSE_SUB}</MidHead>
                : <MidHead title="What's your email?">{role === "creator" && !showLogin ? "We'll send a 6-digit code to verify it." : role === "creator" ? "The one your Ybex account has." : "We'll find your account, or make a new one."}</MidHead>}
            </div>
            <OfflineSignInNotice className="mb-4" />{/* v334 */}
            {emailJoin ? (
              <div data-testid="app-quick-join">
                {joinStep === "email" && (
                  <>
                    <input ref={emailRef} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send"
                      value={email} onChange={(e) => { setEmail(e.target.value); setFieldErr(""); setError(""); }} placeholder="you@example.com" aria-label="Email" data-testid="app-join-email"
                      className={MAIL_BOX} style={{ ...glassField, ...(fieldErr === "email" ? { border: "1.5px solid #DC2626" } : {}) }} />
                    {ErrorLine}
                    <div className="mt-4"><Primary type="submit" disabled={!emailOk || anyBusy} testId="app-join-submit">{isBusy("quick") ? <ButtonSpinner /> : "Send code"}</Primary></div>
                  </>
                )}
                {joinStep === "code" && (
                  <div data-testid="app-join-code-box">
                    <div className="-mt-4"><CodeBoxes value={joinCode} anim={codeAnim} testId="app-join-code" onChange={(v) => { setJoinCode(v); setError(""); if (v.length === 6) joinVerify(v); }} /></div>
                    {ErrorLine}
                    <SafetyLines where="mailcode" role={role} className="mt-6" />
                    <button type="button" disabled={resendLeft > 0 || anyBusy} onClick={joinResend} className="mt-4 w-full min-h-[44px] text-[14px] font-semibold text-[#7C3AED] disabled:text-[#6B6780]">{resendLeft > 0 ? `Resend code in ${resendLeft}s` : "Resend code"}</button>
                    <p className="text-center text-[12.5px] text-[#5F6672]">Can't see it? Check spam.</p>
                  </div>
                )}
                {joinStep === "details" && (
                  <>
                    {PhoneBox(waNumber, (e) => { setWaNumber(waClean(e.target.value)); setFieldErr(""); setError(""); }, "app-join-whatsapp", { autoFocus: true, enterKeyHint: "done" })}
                    {ErrorLine}
                    <div className="mt-4"><Primary type="submit" disabled={!detailsOk || anyBusy} testId="app-join-submit">{isBusy("quick") ? <ButtonSpinner /> : "Continue"}</Primary></div>
                    <SafetyLines where="number" role={role} className="yb-kb-off mt-6" />
                  </>
                )}
                {choosing && <>{Or}{Ways(false)}<SafetyLines where="login" role={role} className="mt-7" /></>}
                {joinStep === "email" && (
                  <button type="button" onClick={() => { setError(""); setFieldErr(""); setShowLogin(true); }} data-testid="app-have-account" className="mt-4 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">
                    Already on Ybex? <span className="text-[#7C3AED]">Log in</span>
                  </button>
                )}
              </div>
            ) : phoneMode ? (
              // v577 (approved prototype): one page with every way in. Tapping the mobile box keeps the same box — the rest leaves, the telephone falls in.
              <div data-testid="app-phone-block">
                {PhoneBox(mobile, (e) => { setTyping(true); setError(""); setMobile(waClean(e.target.value)); }, "app-signup-phone", { ref: mobileRef, enterKeyHint: "send", onFocus: () => { if (!typing) { ybHaptic("open"); setTyping(true); } } })}
                {ErrorLine}
                {typing ? (
                  <div className="mt-4" style={{ animation: "gp-in .5s .1s both" }}>
                    <Primary type="submit" disabled={!mobileOk || !igOk || anyBusy} testId="app-phone-send">
                      {isBusy("phone") ? <ButtonSpinner /> : (viaWa ? "Get OTP on WhatsApp" : "Get OTP on SMS")}
                    </Primary>
                    <button type="button" onClick={back} data-testid="app-other-ways" className="mt-2 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">Other ways to log in</button>
                  </div>
                ) : <>{Or}{Ways(true)}<SafetyLines where="login" role={role} className="mt-7" /></>}
              </div>
            ) : (<>
            <div className="relative">
              <input readOnly={pwOpen} ref={emailRef} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={email}
                onChange={(e) => { setEmail(e.target.value); if (noAccount) { setNoAccount(false); } setError(""); }}
                placeholder={role === "brand" ? "you@company.com" : "you@example.com"} aria-label={role === "brand" ? "Work email" : "Email"} /* v415: the box had no label */
                className={`${MAIL_BOX} ${pwOpen ? "pr-[92px]" : ""}`} style={glassField} data-testid="app-email" />
              {pwOpen && <button type="button" onClick={() => { setPassword(""); setStage("email"); }} className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[40px] px-2 text-[13.5px] font-semibold text-[#7C3AED]" data-testid="app-email-change">Change</button>}
            </div>
            {pwOpen && (
              <div className="mt-2.5" style={{ animation: "gp-in .45s both" }}>
                <div className="relative">
                  <input type={showPass ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} placeholder="Password" autoFocus aria-label="Password" data-testid="app-password"
                    className={`${MAIL_BOX} pr-14`} style={glassField} />
                  <button type="button" onClick={() => setShowPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#5F6672]" aria-label={showPass ? "Hide password" : "Show password"}>
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <div className="flex justify-end"><button type="button" onClick={() => navigate(`/forgot-password?email=${encodeURIComponent(cleanEmail)}`)} className="mt-1 text-[13px] font-semibold text-[#5F6672] min-h-[40px] px-1">Forgot password?</button></div>
              </div>
            )}
            {ErrorLine}
            {noAccount && role === "creator" && showLogin ? (
              <div className="mt-4"><Primary testId="app-noaccount-join"
                onClick={() => { setNoAccount(false); setError(""); setShowLogin(false); setIgPassed(false); try { const u = new URL(window.location.href); u.searchParams.delete("login"); window.history.replaceState(window.history.state, "", u.pathname + u.search); } catch { /* keep */ } }}>Join with my Instagram</Primary></div>
            ) : pwOpen ? (
              <div className="mt-2">
                <Primary type="submit" disabled={!password || anyBusy} testId="app-password-login">{isBusy("password") ? <ButtonSpinner /> : "Log in with password"}</Primary>
                <button type="button" onClick={sendLoginCode} disabled={anyBusy} data-testid="app-use-otp" className={`${WAY} mt-3`} style={glassField}>
                  {isBusy("send") ? <ButtonSpinner /> : (<><Mail size={17} className="text-[#7C3AED]" /> Log in with OTP instead</>)}
                </button>
                <p className="mt-2 text-center text-[12.5px] text-[#5F6672]">No password, or forgot it? We'll email you a 6-digit code.</p>
              </div>
            ) : (
              <div className="mt-4"><Primary type="submit" disabled={!emailOk || anyBusy} testId="app-email-continue">{isBusy("check") ? <ButtonSpinner /> : "Continue"}</Primary></div>
            )}
            {choosing && <>{Or}{Ways(false)}<SafetyLines where="login" role={role} className="mt-7" /></>}
            </>)}
            {!pwOpen && role === "creator" && showLogin && !(phoneMode && typing) && (
              <button type="button" onClick={() => { setError(""); setShowLogin(false); }} data-testid="app-new-join" className="mt-4 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">
                New to Ybex? <span className="text-[#7C3AED]">Join in 20 seconds</span>
              </button>
            )}
            {!pwOpen && phoneOn && showEmail && joinStep === "email" && (
              <button type="button" onClick={() => { setError(""); setTyping(false); setShowEmail(false); }} data-testid="app-use-phone" className="mt-2 w-full min-h-[44px] text-[14px] font-semibold text-[#5F6672]">Other ways to log in</button>
            )}
            {choosing && !(role === "creator" && showLogin) && (
            /* v370 (Ravi: "brand wala ad creator ne daba diya to?"): switch side in one tap */
            <button type="button" data-testid="app-switch-role"
              onClick={() => { const other = role === "brand" ? "creator" : "brand"; setRole(other); setError(""); navigate({ pathname: `/app/continue/${other}`, search: query }, { replace: true }); }}
              className="mt-3 self-center min-h-[44px] px-2 text-[13.5px] font-semibold text-[#5F6672]">
              {role === "brand" ? <>Not a brand? <span className="text-[#7C3AED]">Continue as a Creator</span></> : <>Not a creator? <span className="text-[#7C3AED]">Continue as a Brand / Agency</span></>}
            </button>
            )}
            {Terms}
          </motion.form>
        )}

        {stage === "account" && (
          <motion.div key="account" {...step} className="flex-1 flex flex-col">
            <MidHead title="Welcome back">We'll email you a 6-digit code to log in.</MidHead>
            {EmailChip}
            {ErrorLine}
            <div className="mt-6">
              <Primary onClick={sendLoginCode} disabled={anyBusy} testId="app-continue-otp">
                {isBusy("send") ? <ButtonSpinner /> : "Continue with OTP"}
              </Primary>
            </div>
            {account?.has_password && (
              <button type="button" onClick={() => setStage("password")} className="mt-5 text-[14px] font-semibold text-[#7C3AED] self-center min-h-[40px] px-2" /* v332: 40px tap area */ data-testid="app-use-password">
                Use password instead
              </button>
            )}
          </motion.div>
        )}

        {stage === "otp" && (
          <motion.div key="otp" {...step} className="flex-1 flex flex-col">
            <MidHead title="Enter the code:">Sent to <b className="font-semibold text-[#140B24] break-all">{cleanEmail}</b>. Check spam if you don't see it.</MidHead>
            <CodeBoxes value={code} onChange={(v) => { setCode(v); if (v.length === 6) verifyLoginCode(v); }} testId="app-login-code" anim={codeAnim} />
            {ErrorLine}
            <SafetyLines where="mailcode" role={role} className="mt-6" />
            <div className="mt-6">
              <Primary onClick={() => verifyLoginCode()} disabled={code.length !== 6 || anyBusy} testId="app-login-verify">
                {isBusy("verify") ? <ButtonSpinner /> : "Log in"}
              </Primary>
            </div>
            <div className="mt-5 flex items-center justify-between text-[14px]">
              <button type="button" disabled={resendLeft > 0 || anyBusy} onClick={() => resend("login")} className="font-semibold text-[#7C3AED] disabled:text-[#A39DB8]">
                {resendLeft > 0 ? `Resend code in ${resendLeft}s` : "Resend code"}
              </button>
              {account?.has_password && (
                <button type="button" onClick={() => setStage("password")} className="font-semibold text-[#5F6672]">Use password instead</button>
              )}
            </div>
          </motion.div>
        )}

        {stage === "admin" && (
          <motion.div key="admin" {...step} className="flex-1 flex flex-col" data-testid="app-admin-email">
            <div className="mt-6 w-12 h-12 rounded-2xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center"><ShieldAlert size={22} /></div>
            <h1 className="mt-4 text-[26px] font-bold tracking-[-0.02em] leading-tight">This is a Ybex admin account</h1>
            <p className="mt-2 text-[15px] text-[#5F6672] break-words">{cleanEmail} belongs to the Ybex team. It can't be used as {ROLE_LINE[role] || ROLE_LINE.creator}.</p>
            <div className="mt-8"><Primary onClick={() => { setStage("email"); setTimeout(() => emailRef.current?.select?.(), 320); }} testId="app-admin-other">Use another email</Primary></div>
            {import.meta.env.VITE_TARGET === "ios" ? null : <button type="button" onClick={() => navigate("/ybx-admin")} className="mt-4 text-[14px] font-semibold text-[#7C3AED]" data-testid="app-admin-open">Open admin panel</button>}
          </motion.div>
        )}

        {stage === "mismatch" && (
          <motion.div key="mismatch" {...step} className="flex-1 flex flex-col">
            <h1 className="mt-6 text-[26px] font-bold tracking-[-0.02em] leading-tight">
              This email is a {ROLE_LABEL[otherRole]} account
            </h1>
            {EmailChip}
            <p className="mt-4 text-[15px] text-[#5F6672]">
              One email is one account. Log in as {otherRole === "brand" ? "a brand" : "a creator"}, or use a different email for a {ROLE_LABEL[role].toLowerCase()} account.
            </p>
            <div className="mt-7">
              <Primary onClick={() => { setRole(otherRole); navigate(`/app/continue/${otherRole}`, { replace: true }); setStage(account?.has_password ? "password" : "account"); }} testId="app-switch-role">
                Continue as {ROLE_LABEL[otherRole]}
              </Primary>
            </div>
            <button type="button" onClick={() => { setEmail(""); setStage("email"); }} className="mt-5 text-[14px] font-semibold text-[#7C3AED] self-center">
              Use another email
            </button>
          </motion.div>
        )}

        {stage === "phoneotp" && (
          <motion.div key="phoneotp" {...step} className="flex-1 flex flex-col" data-testid="app-phone-otp">
            <PhoneHead title="Enter the code:">Sent {viaWa ? "on WhatsApp" : "by SMS"} to <span className="font-medium text-[#0A0A0A] whitespace-nowrap">+91 {m10.slice(0, 5)} {m10.slice(5)}</span>.{" "}
              <button type="button" onClick={() => { setCode(""); setStage("email"); }} className="font-semibold text-[#7C3AED]">Change</button></PhoneHead>
            <CodeBoxes value={code} onChange={(v) => { setCode(v); if (v.length === 6) verifyPhoneCode(v); }} testId="app-phone-code" anim={codeAnim} />
            {ErrorLine}
            <SafetyLines where="code" role={role} className="yb-kb-off mt-6" />
            <div className="mt-6">
              <Primary onClick={() => verifyPhoneCode()} disabled={code.length !== 6 || anyBusy} testId="app-phone-verify">
                {isBusy("verify") ? <ButtonSpinner /> : "Continue"}
              </Primary>
            </div>
            <button type="button" disabled={resendLeft > 0 || anyBusy} onClick={resendPhone} className="mt-5 text-[14px] font-semibold text-[#7C3AED] disabled:text-[#A39DB8] self-center">
              {resendLeft > 0 ? `Resend code in ${resendLeft}s` : "Resend code"}
            </button>
            {Terms}
          </motion.div>
        )}

        {stage === "verify" && (
          <motion.div key="verify" {...step} className="flex-1 flex flex-col">
            <MidHead title="Enter the code:">Sent to <b className="font-semibold text-[#140B24] break-all">{cleanEmail}</b>. Check spam if you don't see it.</MidHead>
            <CodeBoxes value={code} onChange={(v) => { setCode(v); if (v.length === 6) verifySignupCode(v); }} testId="app-verify-code" anim={codeAnim} />
            {ErrorLine}
            <SafetyLines where="mailcode" role={role} className="mt-6" />
            <div className="mt-6">
              <Primary onClick={() => verifySignupCode()} disabled={code.length !== 6 || anyBusy} testId="app-verify-continue">
                {isBusy("verify") ? <ButtonSpinner /> : "Verify and continue"}
              </Primary>
            </div>
            <button type="button" disabled={resendLeft > 0 || anyBusy} onClick={() => resend("signup")} className="mt-5 text-[14px] font-semibold text-[#7C3AED] disabled:text-[#A39DB8] self-center">
              {resendLeft > 0 ? `Resend code in ${resendLeft}s` : "Resend code"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      )}
    </Shell>
  );
}
