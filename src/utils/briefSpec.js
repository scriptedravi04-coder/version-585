// UGC v2 (18 Dec): new briefs carry their structured answers inside detailed_requirements, between these tags.
// Screens that print detailed_requirements as text use stripBriefSpec() so people only see the readable part.
export const BRIEF_SPEC_OPEN = "[[ybex-brief-v2]]";
export function stripBriefSpec(text) {
  const t = typeof text === "string" ? text : text == null ? "" : String(text);
  const i = t.indexOf(BRIEF_SPEC_OPEN);
  return (i >= 0 ? t.slice(0, i) : t).trim();
}
