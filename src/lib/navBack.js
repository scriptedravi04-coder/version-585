// v576 (QA L03-L06): "Back to orders" used to PUSH the orders page, leaving the detail underneath — the phone's Back
// then reopened the closed screen. backToParent() pops the history when the page right before is that parent, and
// otherwise (opened from a link / notification) REPLACES the detail with the list, so a closed screen stays closed.
const byIdx = new Map();

const idxNow = () => {
  try { const i = window.history.state && window.history.state.idx; return typeof i === "number" ? i : -1; } catch { return -1; }
};
const clean = (p) => String(p || "").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";

export function rememberHistoryPath(pathname) {
  const i = idxNow();
  if (i < 0) return;
  byIdx.set(i, clean(pathname));
  for (const k of byIdx.keys()) if (k > i + 50 || k < i - 200) byIdx.delete(k);
}

/** The path one step back in history, if known. */
export function previousPath() {
  const i = idxNow();
  return i > 0 ? byIdx.get(i - 1) || null : null;
}

/** navigate = react-router navigate. parent = the list page ("/brand/ugc/orders"), may carry ?tab=… */
export function backToParent(navigate, parent) {
  if (previousPath() === clean(parent)) { navigate(-1); return "pop"; }
  navigate(parent, { replace: true });
  return "replace";
}

export const __resetNavBack = () => byIdx.clear();
