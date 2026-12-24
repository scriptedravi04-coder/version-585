// UGC v2 (Ravi, 18 Dec): brand side of free-product shipping — "Ship to <creator>" for one order.
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import UgcV2Page from "./UgcV2Page";
import { loadBrandShipOrder } from "./ugcAdapter";

export default function UgcV2ShipPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [got, setGot] = useState(null);
  useEffect(() => {
    let live = true;
    loadBrandShipOrder(orderId)
      .then((r) => { if (!live) return; if (!r) navigate("/brand/ugc/orders", { replace: true }); else setGot(r); })
      .catch(() => { if (live) navigate("/brand/ugc/orders", { replace: true }); });
    return () => { live = false; };
  }, [orderId, navigate]);
  if (!got) {
    return (
      <div style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "#F7F5F2", zIndex: 70 }} aria-busy="true">
        <div className="animate-spin" style={{ width: 28, height: 28, borderRadius: "50%", border: "3px solid #E5E1F5", borderTopColor: "#7C3AED" }} />
      </div>
    );
  }
  return <UgcV2Page key={orderId} role="brand" start={got.screen} startState={got.state} exitTo="/brand/ugc/orders" />;
}
