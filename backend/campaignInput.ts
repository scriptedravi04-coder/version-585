// v579 (QA): checks that run before the campaign routes. A closed campaign could be sent back to review through "launch draft", a
// draft with a past deadline could be launched, a campaign could be posted with no title, and creators could apply to a campaign
// whose places were all taken (the brand could then never accept them).
import { logIgnored } from "./logIgnored";

const refuse = (res: any, status: number, code: string, msg: string) => res.status(status).json({ error: msg, detail: msg, code });
export const todayIst = (now = Date.now()) => new Date(now + 330 * 60_000).toISOString().slice(0, 10);

/** Why this new / edited campaign can't be sent for review, or null. `edit`: fields left out keep their saved value. Pure. */
export function campaignInputProblem(body: any, edit = false): { code: string; error: string } | null {
  if (body?.status === "draft") return null;
  const title = body?.title;
  if (!(edit && title === undefined) && !String(title ?? "").trim()) return { code: "TITLE_REQUIRED", error: "Please add a campaign title." };
  const dl = body?.deadline;
  if (typeof dl === "string" && dl.trim() && Number.isNaN(new Date(dl).getTime())) return { code: "BAD_DEADLINE", error: "That deadline isn't a valid date. Please pick it again." };
  return null;
}

/** Why this saved campaign can't be launched, or null. Pure. */
export function launchProblem(c: any, today = todayIst()): { code: string; error: string } | null {
  const st = String(c?.status || "").toLowerCase();
  if (st === "completed" || c?.closed_at) return { code: "CAMPAIGN_CLOSED", error: "This campaign is closed, so it can't be launched again. Create a new one." };
  if (["live", "active", "approved"].includes(st)) return { code: "ALREADY_LIVE", error: "This campaign is already live." };
  if (c?.deadline && String(c.deadline).slice(0, 10) < today) return { code: "DEADLINE_PASSED", error: "The deadline has already passed. Edit the draft and pick a future date." };
  return null;
}

export function campaignInputMiddleware(deps: { client: () => any }) {
  return async (req: any, res: any, next: any) => {
    if (req.method !== "POST") return next();
    const path = String(req.path || "");
    if (path === "/campaigns" || /^\/campaigns\/[^/]+\/update$/.test(path)) {
      const p = campaignInputProblem(req.body, path !== "/campaigns");
      return p ? refuse(res, 400, p.code, p.error) : next();
    }
    const client = deps.client();
    const launch = /^\/campaigns\/([A-Za-z0-9_-]{1,90})\/submit-draft$/.exec(path);
    const applyTo = path === "/campaigns/apply" ? String(req.body?.campaign_id || "") : "";
    if (!client || (!launch && !/^[A-Za-z0-9_-]{1,90}$/.test(applyTo))) return next();
    try {
      const { data: c } = await client.from("campaigns").select("*").eq("campaign_id", launch ? launch[1] : applyTo).maybeSingle();
      if (c && launch) { const p = launchProblem(c); if (p) return refuse(res, 409, p.code, p.error); }
      const max = Number(c?.max_creators) || 0;
      if (c && !launch && max > 0) {
        const { count } = await client.from("campaign_applications").select("application_id", { count: "exact", head: true }).eq("campaign_id", applyTo).eq("status", "ACCEPTED");
        if (Number(count) >= max) return refuse(res, 409, "CAMPAIGN_FULL", "All the places in this campaign are taken.");
      }
    } catch (e) { logIgnored("campaignInput", e); }
    next();
  };
}
