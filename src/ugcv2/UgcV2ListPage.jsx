// UGC v2 (Ravi, 19 Dec): the list screens — brand "Instant UGC" (My briefs + Orders) and creator "My orders".
// Replaces BrandUGCOrders / BrandInstantUGC / BrandUGCMobile (brand) and CreatorUGCBrowse "orders" (creator).
import React, { useCallback, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import UgcV2Page from "./UgcV2Page";
import UgcWait from "./UgcWait";
import { loadBrandHome, loadCreatorOrdersFull, brandGroup } from "./ugcAdapter";

const SEEN = { key: "", got: null };
export default function UgcV2ListPage({ role = "brand" }) {
  const location = useLocation();
  // v588: the list from last time shows at once (same login, same page), the fresh one replaces it only if something changed
  const { user } = useAuth() || {};
  const seenKey = `${user?.user_id || ""}|${role}|${location.pathname}${location.search}`;
  const [got, setGot] = useState(() => (user?.user_id && SEEN.key === seenKey ? SEEN.got : null));
  const [err, setErr] = useState("");
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    setErr("");
    const p = role === "brand"
      ? loadBrandHome().then((home) => {
          const q = new URLSearchParams(location.search).get("tab");
          const needs = home.orders.some((o) => brandGroup(o.stage) === "need" || o.ship === "to_ship"); // 20 Dec: a product to ship also needs the brand
          const htab = q === "briefs" || q === "orders" ? q : location.pathname.includes("/briefs") || (!home.orders.length && home.briefs.length) ? "briefs" : needs || home.orders.length ? "orders" : "briefs";
          return { screen: "home", state: { home, htab } };
        })
      : loadCreatorOrdersFull().then((corders) => ({ screen: "c_orders", state: { corders } }));
    return p.then((r) => {
      const same = SEEN.key === seenKey && JSON.stringify(SEEN.got) === JSON.stringify(r);
      SEEN.key = seenKey; SEEN.got = r;
      if (same) { setGot((g) => g || r); return; }
      setGot(r); setN((x) => x + 1);
    }).catch(() => { if (SEEN.key !== seenKey) setErr("Couldn't load. Check your internet and try again."); });
  }, [role, location.pathname, location.search, seenKey]);
  useEffect(() => { load(); }, [load]);
  // 20 Dec: notification / old links with ?orderId= (or ?order=) open that order directly
  const deepId = role === "creator" ? (new URLSearchParams(location.search).get("orderId") || new URLSearchParams(location.search).get("order")) : null;
  if (deepId) return <Navigate to={`/creator/ugc/order/${encodeURIComponent(deepId)}`} replace />;
  if (err) {
    return (
      <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        <div><p style={{ font: "600 14px 'DM Sans', system-ui", color: "#5F6672" }}>{err}</p>
          <button type="button" onClick={load} style={{ marginTop: 12, padding: "10px 20px", borderRadius: 12, background: "#7C3AED", color: "#fff", fontWeight: 700 }}>Try again</button></div>
      </div>
    );
  }
  if (!got) return <UgcWait embedded />;
  return <UgcV2Page key={n} role={role} start={got.screen} startState={got.state} embedded onReload={load}
    exitTo={role === "brand" ? "/brand" : "/creator/dashboard"} />;
}
