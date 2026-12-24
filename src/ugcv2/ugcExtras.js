// v589: small reads for the brief wizard, kept apart from ugcAdapter.js (that file is locked: payment + posting).
import { api } from "../lib/api";
/** Real creators for the globe, the small faces and "Meet the creators". */
export async function fetchShowcase() { const { data } = await api.get("ugc/showcase"); return data; }
/** 3 scripts written for this product. Throws when AI can't answer — the screen then offers the other ways. */
export async function scriptIdeas(body) {
  const { data } = await api.post("ugc/script-ideas", body, { timeout: 45000 });
  if (!data?.ok || !data.scripts?.length) throw new Error(data?.error || "no scripts");
  return data.scripts;
}
