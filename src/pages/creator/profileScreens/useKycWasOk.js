import { useEffect } from "react";
/** v588: was this creator's KYC approved the last time we knew? Then no empty box is held for the KYC card while it loads. */
export default function useKycWasOk(uid, kyc, approved) {
  const key = `yb_kyc_ok_${uid || ""}`;
  useEffect(() => { if (!kyc) return; try { if (approved) localStorage.setItem(key, "1"); else localStorage.removeItem(key); } catch { /* private mode */ } }, [kyc, approved, key]);
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}
