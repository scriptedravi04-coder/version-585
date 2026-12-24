// Ravi, 21 Dec: one place to alert the Ybex team — a bell notification for every admin / sub-admin and,
// when asked, an email to ADMIN_ALERT_EMAIL (or ADMIN_EMAIL). Used for UGC shipping problems and a brand
// asking Ybex to cancel an order. Best effort: never throws.
import { logIgnored } from "./logIgnored";
import { Resend, buildEmailHtml, emailFactsHtml } from "./helpers";
import { publicSiteUrl } from "./siteUrl";

const esc = (v: any) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

export type AdminAlert = {
  title: string;
  message: string;
  link?: string;            // app path, e.g. /admin?tab=ugc&view=ship-issues
  type?: string;
  email?: boolean;
  facts?: [string, string][];
  client?: any;             // supabase (privileged) client
  io?: any;
};

let defaultClient: any = null;
export function setAdminAlertClient(c: any) { defaultClient = c; }

export async function notifyAdmins(a: AdminAlert): Promise<void> {
  const client = a.client || defaultClient;
  const nowIso = new Date().toISOString();
  const base = { type: a.type || "admin_alert", title: a.title.slice(0, 140), message: a.message.slice(0, 600), redirect_path: a.link || "/admin", read: false, created_at: nowIso };
  if (client) {
    try {
      const { data: admins } = await client.from("users").select("user_id").or("role.eq.admin,role.eq.sub_admin");
      const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const rows = (admins || []).filter((x: any) => x.user_id && x.user_id !== "admin")
        .map((x: any) => ({ ...base, notif_id: `${id}_${String(x.user_id).slice(-6)}`, user_id: x.user_id, event_type: base.type }));
      if (rows.length) {
        const { error } = await client.from("notifications").insert(rows);
        if (error) console.error("[adminAlerts] bell not saved:", error.message);
      }
    } catch (e) { logIgnored("adminAlerts:bell", e); }
  }
  try { a.io?.to?.("admins")?.emit?.("admin_notification", base); } catch (e) { logIgnored("adminAlerts:io", e); }
  if (!a.email) return;
  // Ravi 21 Dec: always reaches the admin inbox — env first, else the Ybex admin inbox (same as ADMIN_ALERT_EMAIL set on 17 Oct)
  const key = process.env.RESEND_API_KEY, to = process.env.ADMIN_ALERT_EMAIL || process.env.ADMIN_EMAIL || "commonuseforpro@gmail.com";
  if (!key || !to) return;
  try {
    const html = buildEmailHtml({
      tone: "warning",
      title: esc(a.title),
      eyebrow: "Ybex admin",
      preheader: esc(a.message).slice(0, 120),
      greeting: "Hi team,",
      paragraphs: [esc(a.message)],
      blocks: a.facts?.length ? emailFactsHtml(a.facts.map(([k, v]) => [esc(k), esc(v)] as [string, string])) : "",
      button: { text: "Open in admin", link: `${publicSiteUrl()}${a.link || "/admin"}` },
    } as any);
    await new Resend(key).emails.send({ from: process.env.RESEND_FROM_EMAIL || "Ybex <noreply@ybexmedia.in>", to: [to], subject: a.title.slice(0, 140), html } as any);
  } catch (e) { logIgnored("adminAlerts:email", e); }
}
