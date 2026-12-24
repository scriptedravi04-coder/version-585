// v576 (QA L01): on the iPhone app an admin / sub-admin session used to loop /admin → / → /app → /admin without a tap.
// The admin panel is web-only, so the iPhone app shows this one stable page with a way out.
import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";

export default function StaffWebOnly() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const out = async () => {
    if (busy) return;
    setBusy(true);
    try { await logout(); } finally { window.location.replace("/app"); }
  };
  return (
    <div data-testid="staff-web-only" style={{ minHeight: "100dvh", background: "#F2F1F7", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "#fff", borderRadius: 20, padding: "28px 22px", maxWidth: 360, width: "100%", textAlign: "center", boxShadow: "0 10px 30px rgba(17,12,46,.08)" }}>
        <div style={{ fontSize: 19, fontWeight: 700, color: "#17142B" }}>Admin works on the website</div>
        <p style={{ fontSize: 14, color: "#615D78", margin: "10px 0 20px", lineHeight: 1.5 }}>
          This account is a Ybex team account. Open ybex.in on a computer or browser to use the admin panel.
        </p>
        <button type="button" data-testid="staff-web-only-logout" onClick={out} disabled={busy}
          style={{ width: "100%", height: 48, borderRadius: 14, border: 0, background: "#6C4CF1", color: "#fff", fontWeight: 600, fontSize: 15 }}>
          {busy ? "Logging out…" : "Log out"}
        </button>
      </div>
    </div>
  );
}
