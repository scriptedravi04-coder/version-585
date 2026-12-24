import React, { useEffect } from "react";

/** v577 (approved prototype): the telephone hangs on the left, the question stands beside it. */
export default function PhoneHead({ title, children }) {
  return (
    <div className="yb-phone-head" style={{ minHeight: 262, paddingTop: 88, marginLeft: "clamp(108px, 34.5vw, 146px)", boxSizing: "border-box", animation: "gp-in .5s .1s both" }}>
      <h1 className="font-extrabold tracking-[-0.03em] text-[#140B24]" style={{ margin: 0, fontSize: "clamp(25px, 8vw, 32px)", lineHeight: 1.14 }}>{title}</h1>
      <div className="mt-2 text-[14.5px] leading-[1.45] text-[#5F5873]">{children}</div>
    </div>
  );
}

/** A new page of the flow starts at its top, wherever the last one was scrolled to. */
export function useTopOnChange(...keys) {
  useEffect(() => { if (import.meta.env.MODE !== "test") try { window.scrollTo(0, 0); } catch { /* old browser */ } }, keys); // eslint-disable-line react-hooks/exhaustive-deps
}

/** The other pages of the same flow: a short title in the middle and one line under it. */
export function MidHead({ title, children, top = 26 }) {
  return (
    <div className="text-center" style={{ paddingTop: top, animation: "gp-in .5s both" }}>
      <h1 className="m-0 text-[26px] leading-[1.2] font-extrabold tracking-[-0.02em] text-[#140B24]">{title}</h1>
      <div className="mt-2 text-[14.5px] leading-[1.45] text-[#5F5873]" style={{ textWrap: "balance" }}>{children}</div>
    </div>
  );
}
