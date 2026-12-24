// UGC v2 (Ravi, 18 Dec): one claimed order on the new screens — shoot guide → upload → sent → changes → paid.
// Opens on whatever stage the server says the order is in; anything the new screens don't cover goes back to Manage orders.
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import UgcV2Page from "./UgcV2Page";
import { loadCreatorOrder } from "./ugcAdapter";

export default function UgcV2OrderPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [got, setGot] = useState(null);
  useEffect(() => {
    let live = true;
    loadCreatorOrder(orderId)
      .then((r) => {
        if (!live) return;
        if (!r || !r.screen) navigate("/creator/ugc/orders?tab=manage", { replace: true });
        else setGot(r);
      })
      .catch(() => { if (live) navigate("/creator/ugc/orders?tab=manage", { replace: true }); });
    return () => { live = false; };
  }, [orderId, navigate]);
  if (!got) {
    return (
      <div style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "#F7F5F2", zIndex: 70 }} aria-busy="true">
        <div className="animate-spin" style={{ width: 28, height: 28, borderRadius: "50%", border: "3px solid #E5E1F5", borderTopColor: "#7C3AED" }} />
      </div>
    );
  }
  return <UgcV2Page key={orderId} role="creator" start={got.screen} startState={got.state} exitTo="/creator/ugc/orders?tab=manage" />;
}
