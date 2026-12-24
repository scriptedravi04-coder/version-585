// UGC v2 (Ravi, 18 Dec): mounts the new UGC screens full-screen inside the app.
// The screens are the approved prototype; ADP (ugcRuntime.js) hands them the real user, navigation and exits.
import { backToParent } from "../lib/navBack"; // v576 (QA L04-L06)
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useHideBottomNav } from "../lib/bottomNavVisibility";
import UgcApp, { applyPlanPrices, loadShow } from "./UgcApp";
import { loadPlanPrices, PLAN_PRICE, PLAN_MRP } from "./ugcAdapter";
import { ADP } from "./ugcRuntime";
import VideoEmbedPreview from "../components/shared/VideoEmbedPreview";
import { draftGet, draftSet } from "../lib/userDraft";
import UgcWait from "./UgcWait"; // v588
import "./ugcv2.css";

// 20 Dec: Eva's "Review & Pay now" saves her brief as `ugc_draft` (from: "assist"). The new wizard
// starts from it (product name, link, notes, do's/don'ts) instead of an empty form. Used once.
function evaStart() {
  try {
    const raw = draftGet("ugc_draft");
    const d = raw ? JSON.parse(raw) : null;
    if (!d || d.from !== "assist" || !d.formData || Date.now() - Number(d.updated_at || 0) > 24 * 3600e3) return null;
    const f = d.formData;
    draftSet("ugc_draft", JSON.stringify({ ...d, from: "assist-used" }));
    const name = String(f.product_name || "").slice(0, 80);
    if (!name) return null;
    const notes = [f.product_description, f.detailed_requirements].filter(Boolean).join("\n").slice(0, 600);
    return {
      product: { type: "physical", name, cat: null, price: "", photos: [], voice: null, get: null, link: String(f.product_url || "").slice(0, 300), benefits: notes ? [notes.slice(0, 120)] : [] },
      brand: { logo: null, files: [], pos: "tr", voice: null, lines: [], dos: (f.dos || []).slice(0, 5).map(String), donts: (f.donts || []).slice(0, 5).map(String), ref: "" },
    };
  } catch { return null; }
}

const FONT_ID = "ybw-fonts";
function loadFonts() {
  if (typeof document === "undefined" || document.getElementById(FONT_ID)) return;
  const l = document.createElement("link");
  l.id = FONT_ID;
  l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Patrick+Hand&family=Special+Elite&display=swap";
  document.head.appendChild(l);
}

let pricesOnce = false;
/**
 * role  "brand" | "creator"
 * start the first screen ("wz" = new brief wizard, "home", "c_feed", …)
 * exitTo where the close / back of the first screen goes
 */
export default function UgcV2Page({ role = "brand", start = "wz", exitTo = "/brand/ugc/orders", startState = null, embedded = false, onReload = null }) {
  const navigate = useNavigate();
  const [eva] = useState(() => (role === "brand" && start === "wz" && !startState ? evaStart() : null));
  const { user } = useAuth() || {};
  useHideBottomNav(!embedded); // list pages keep the app's own bottom bar
  useEffect(() => { loadFonts(); if (role === "brand") loadShow(); }, [role]); // v589: real creator faces
  ADP.role = role;
  ADP.Preview = VideoEmbedPreview; // the app's own "Ybex preview" player (watermark until approved)
  ADP.user = user || null;
  ADP.nav = (path, opts) => navigate(path, opts);
  ADP.exit = () => backToParent(navigate, exitTo); // v576 (QA L06): pops the real parent, never pushes it on top
  ADP.back = (path) => backToParent(navigate, path); // v576 (QA L04/L05)
  ADP.reload = onReload || (() => window.location.reload());
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  // UGC v2: prices come from Admin → Fees → UGC fees (falls back to the built-in rates within 1.5 s).
  const [pricesReady, setPricesReady] = useState(pricesOnce); // v588: asked once per visit; the next UGC page opens straight away
  useEffect(() => {
    let live = true;
    // QA #11: if the fetch outruns the 1.5 s cap, apply the Admin prices the moment they land too —
    // the pay screen always re-quotes on the server, so the number charged is right either way.
    const apply = () => applyPlanPrices(PLAN_PRICE, PLAN_MRP);
    loadPlanPrices().then((got) => { apply(); pricesOnce = Boolean(got); if (live) setPricesReady(true); if (!got) loadPlanPrices().then(apply); });
    // 20 Dec (QA): the pay step found a new price — show it at once
    const onNew = () => { apply(); if (live) setPricesReady((x) => x); };
    window.addEventListener("ybex-plan-prices", onNew);
    return () => { live = false; window.removeEventListener("ybex-plan-prices", onNew); };
  }, []);
  if (!pricesReady) return <UgcWait embedded={embedded} />;
  return (
    <div className={embedded ? "ybw-host ybw-embed" : "ybw-host"} data-testid="ugc-v2">
      <UgcApp start={start} startState={startState || eva} />
    </div>
  );
}
