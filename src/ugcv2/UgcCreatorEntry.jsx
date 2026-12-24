// UGC v2 (20 Dec): old links (/creator/ugc?tab=manage&orderId=…) from home cards, tasks and
// notifications still exist in the live app. Send them to the new order / orders screens
// instead of dropping the creator on the feed.
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import UgcV2Page from "./UgcV2Page";

export default function UgcCreatorEntry(props) {
  const { search } = useLocation();
  const q = new URLSearchParams(search || "");
  const orderId = q.get("orderId") || q.get("order");
  if (orderId) return <Navigate to={`/creator/ugc/order/${encodeURIComponent(orderId)}`} replace />;
  const tab = q.get("tab");
  if (props.start !== "c_orders" && (tab === "manage" || tab === "orders")) return <Navigate to="/creator/ugc/orders?tab=manage" replace />;
  return <UgcV2Page {...props} />;
}
