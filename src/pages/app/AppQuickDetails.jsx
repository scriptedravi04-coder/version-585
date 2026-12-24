import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import useBusy from "../../lib/useBusy";
import SocialLogo from "../../components/common/SocialLogo";
import ButtonSpinner from "../../components/common/ButtonSpinner";
import Telephone from "../../components/evaHome/Telephone";
import { GLASS_BG, GlassAura, glassField } from "../../components/evaHome/GlassPage";
import PhoneHead from "../../components/signup/PhoneHead";
import SafetyLines from "../../components/signup/SafetyLines";
import FollowerGate from "../../components/onboarding/FollowerGate";
import { afterSignupPath, rememberSignupIg } from "../../lib/afterSignup";
import { saveProgress } from "../../lib/onboardingProgress";
import { lastPrecheck } from "../../lib/signupPrecheck";
import { ybHaptic } from "../../lib/haptics";

// v376 → v577 (Ravi, approved prototype): whoever joined with Google, Apple or email gives the mobile number here — the telephone
// falls in, one box, no code. It looks like the login page with the other choices gone. The Instagram username was checked before
// the account was made; the box for it only comes back when this device doesn't know it (another browser finished the sign-in).
// Creators: POST /auth/quick-profile (Instagram + number). Brands: POST /account/phone. Then Eva.
const IG_RE = /^[a-z0-9._]{1,30}$/;
const cleanIg = (v) => String(v || "").trim().replace(/^.*instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#\s].*$/, "").toLowerCase();
export const typedMobile = (v) => { let d = String(v || "").replace(/\D/g, ""); if (d.length > 10 && d.startsWith("0")) d = d.slice(1); if (d.length > 10 && d.startsWith("91")) d = d.slice(2); return d.slice(0, 10); };
const VIA = { google: "Google", apple: "Apple", email: "Email" };

export default function AppQuickDetails() {
  const navigate = useNavigate();
  const { user, loading, setUser } = useAuth() || {};
  const { anyBusy, run } = useBusy();
  const [known] = useState(() => lastPrecheck(24 * 3600 * 1000)?.username || "");
  const [ig, setIg] = useState(known);
  const [askIg, setAskIg] = useState(!known);
  const [lowGate, setLowGate] = useState(null); // v402: the server said LOW_FOLLOWERS → the reel page
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const q = (() => { try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(); } })();
  const next = q.get("next") || "", via = VIA[q.get("via")] || "";
  const brand = String(user?.role || "").toLowerCase() === "brand";
  const needIg = !brand && askIg;
  const igClean = cleanIg(ig);
  const ok = (brand || IG_RE.test(igClean)) && /^[6-9]\d{9}$/.test(mobile);
  const go = (u) => navigate(afterSignupPath(u || user, next, { justCreated: true }), { replace: true });

  useEffect(() => { if (loading === false && !user) navigate("/app", { replace: true }); }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { ybHaptic("open"); }, []); // the telephone lands

  const save = () => run("save", async () => {
    setError("");
    try {
      let phone = mobile;
      if (brand) await api.post("account/phone", { phone: mobile });
      else {
        const { data } = await api.post("auth/quick-profile", { instagram: igClean, whatsapp: mobile });
        phone = data?.phone || mobile;
        rememberSignupIg(igClean);
        saveProgress({ flow: "creator_mobile", page: "identity", pos: null, answers: { instagramHandle: igClean }, basicsDone: false, merge: true }).catch(() => {});
        Promise.resolve().then(() => api.post("creator/instagram/lookup", { username: igClean })).catch(() => {});
      }
      const u = { ...(user || {}), phone };
      try { setUser?.(u); } catch { /* fine */ }
      ybHaptic("success");
      go(u);
    } catch (e) {
      const d = e?.response?.data || {};
      ybHaptic("error");
      if (d.code === "LOW_FOLLOWERS") { setLowGate({ handle: d.handle || igClean, followers: d.followers ?? null, min: d.min }); return; } // v402
      if (d.field === "instagram") setAskIg(true);
      setError(!e?.response ? "No internet right now. Please try again." : d.detail || "Couldn't save. Please try again.");
    }
  });

  if (lowGate) {
    return (
      <FollowerGate handle={lowGate.handle} min={lowGate.min} profile={{ ...(lastPrecheck(24 * 3600 * 1000) || {}), username: lowGate.handle, followers: lowGate.followers }}
        onSend={async (link) => { await api.post("creator/follower-gate/work", { link, handle: lowGate.handle, followers: lowGate.followers }); }}
        onChangeAccount={() => { setLowGate(null); setIg(""); setAskIg(true); }} />
    );
  }

  return (
    <div data-gp="" data-kbfit="" className="relative min-h-[100dvh] flex flex-col bg-[#F2F2F7] overflow-x-hidden text-[#140B24]" style={{ overflowX: "clip", background: GLASS_BG, fontFamily: "'DM Sans', sans-serif", paddingTop: 8, paddingBottom: "max(env(safe-area-inset-bottom, 0px), 16px)" }} data-testid="app-quick-details">
      <GlassAura top={170} />
      <div className="relative z-[1] w-full max-w-[520px] mx-auto flex-1 flex flex-col">
        <Telephone digits={mobile.length} />
        <form noValidate className="relative z-[1] flex-1 flex flex-col px-6 pt-14" onSubmit={(e) => { e.preventDefault(); if (ok && !anyBusy) save(); }}>
          <PhoneHead title="Enter your mobile number">{via ? `${via} done. ` : ""}Just this, no code needed.</PhoneHead>
          {needIg && (
            <div className="mt-4 flex items-center h-[60px] rounded-[20px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15" style={glassField}>
              <span className="pl-4 pr-1 flex"><SocialLogo platform="instagram" size={22} variant="color" /></span>
              <input value={ig} onChange={(e) => { setIg(e.target.value.replace(/\s/g, "").slice(0, 60)); setError(""); }} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                placeholder="Instagram username" aria-label="Instagram username" className="flex-1 min-w-0 h-full bg-transparent pl-2 pr-4 text-[17px] outline-none" data-testid="details-ig" />
            </div>
          )}
          <div className={`${needIg ? "mt-2.5" : "mt-4"} flex items-center h-[60px] rounded-[20px] focus-within:ring-[5px] focus-within:ring-[#8B5CF6]/15`} style={glassField}>
            <span className="pl-4 pr-2.5 text-[17px] text-[#5F6672] border-r border-[#E5E2EE]">+91</span>
            <input value={mobile} onChange={(e) => { setMobile(typedMobile(e.target.value)); setError(""); }} autoFocus={!needIg} inputMode="numeric" autoComplete="tel-national" enterKeyHint="done"
              placeholder="Mobile number" aria-label="Mobile number" className="flex-1 min-w-0 h-full bg-transparent px-3.5 text-[17px] outline-none" data-testid="details-whatsapp" />
          </div>
          {error && <p className="yb-reveal mt-3 text-[13px] font-medium text-[#DC2626]" role="alert" data-testid="details-error">{error}</p>}
          <button type="submit" disabled={!ok || anyBusy} data-haptic="tap" data-testid="details-save"
            className="mt-4 w-full h-[56px] rounded-[28px] bg-[#140B24] text-white text-[17px] font-semibold disabled:bg-[#E3DEEE] disabled:text-[#5F6672] active:scale-[0.98] transition-[transform,background-color] flex items-center justify-center">
            {anyBusy ? <ButtonSpinner /> : "Continue"}
          </button>
          <SafetyLines where="number" role={brand ? "brand" : "creator"} className="yb-kb-off mt-6" />
        </form>
      </div>
    </div>
  );
}
