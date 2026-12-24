// v576 (QA CAM-01): one id for one campaign being created. Publish tapped again after a lost answer sends the SAME id,
// so the server returns the campaign it already made instead of a second copy. A new id after a successful save.
const KEY = "ybex_campaign_req_id";
let mem = "";

function fresh() {
  try { if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID(); } catch { /* old browsers */ }
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function campaignRequestId() {
  try { const v = sessionStorage.getItem(KEY); if (v) return v; } catch { /* private mode */ }
  if (!mem) mem = fresh();
  try { sessionStorage.setItem(KEY, mem); } catch { /* private mode */ }
  return mem;
}

export function clearCampaignRequestId() {
  mem = "";
  try { sessionStorage.removeItem(KEY); } catch { /* private mode */ }
}
