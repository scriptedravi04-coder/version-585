// v590 (Ravi approved the prototype, 24 Dec): who brands meet in the UGC brief ("Meet the creators") + a sample video each.
// Laptop: all creators on the left, what brands will see on the right. Server: backend/ugcShowcase.ts.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Play, Search } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../lib/api";
import { mediaHref } from "../../lib/mediaUrl";

const TIERS = [["basic", "Real Faces", "Any followers"], ["pro", "Rising Stars", "10K+ followers"], ["premium", "Big Names", "100K+ followers"]];
const MAX = 12;
const formatFollowers = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1000 ? `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "")}K` : String(n || 0));
const src = (p) => { try { return mediaHref(p) || p; } catch { return p; } };
const oops = (e, fallback) => { const m = e?.response?.data?.error; return typeof m === "string" && m.length < 160 ? m : fallback; };
const soft = "h-9 px-3.5 rounded-xl text-[13px] font-bold whitespace-nowrap bg-violet-50 text-violet-700 hover:bg-violet-100 disabled:opacity-50";

function Who({ c }) {
  return (<>
    <img src={src(c.picture)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} className="h-[42px] w-[42px] shrink-0 rounded-xl bg-violet-50 object-cover" />
    <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px] font-bold leading-tight">{c.name}</b><small className="block truncate text-[12.5px] text-gray-500">{formatFollowers(c.followers)}{c.category ? ` · ${c.category}` : ""}</small></span>
  </>);
}

export default function AdminBriefCreators() {
  const [tier, setTier] = useState("basic");
  const [picks, setPicks] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const [edit, setEdit] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const file = useRef(null);
  const turn = useRef(0);

  const load = useCallback(async () => {
    setErr("");
    try { const { data } = await api.get("admin/ugc/showcase", { bypassCache: true }); setPicks(data.tiers); setDirty(false); }
    catch (e) { setErr(oops(e, "Couldn't load. Check your internet and try again.")); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const n = ++turn.current; setFound(null);
    const t = setTimeout(async () => {
      try { const { data } = await api.get("admin/ugc/showcase/find", { params: { tier, q }, bypassCache: true }); if (n === turn.current) setFound(data.items || []); }
      catch { if (n === turn.current) setFound([]); }
    }, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [tier, q]);

  const list = picks?.[tier] || [];
  const change = (fn) => { setPicks((p) => ({ ...p, [tier]: fn(p[tier] || []) })); setDirty(true); };
  const setVideo = (id, video) => { change((l) => l.map((x) => (x.id === id ? { ...x, video } : x))); setEdit(""); setLink(""); };
  const addLink = (id) => {
    const v = link.trim(); const full = v && !/^https?:\/\//i.test(v) ? `https://${v}` : v;
    if (full && !/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|instagram\.com)\/\S+$/i.test(full)) return toast.error("Paste a YouTube or Instagram link");
    setVideo(id, full);
  };
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ""; const id = edit; if (!f || !id) return;
    if (!f.type.startsWith("video/")) return toast.error("Pick a video file");
    if (f.size > 20 * 1024 * 1024) return toast.error("Max 20 MB. For a bigger video, paste its YouTube link.");
    setBusy("up");
    try { const fd = new FormData(); fd.append("file", f); const { data } = await api.post("upload", fd, { headers: { "Content-Type": "multipart/form-data" } }); const u = data?.public_url || data?.url || data?.fileUrl; if (!u) throw new Error("no url"); setVideo(id, u); }
    catch (x) { toast.error(oops(x, "Couldn't upload that video. Try again.")); } finally { setBusy(""); }
  };
  const save = async () => {
    setBusy("save");
    try { await api.put("admin/ugc/showcase", { tiers: Object.fromEntries(TIERS.map(([k]) => [k, (picks[k] || []).map((x) => ({ id: x.id, video: x.video || "" }))])) }); setDirty(false); toast.success("Saved. Brands see it now."); }
    catch (e) { toast.error(oops(e, "Couldn't save. Try again.")); } finally { setBusy(""); }
  };

  if (err) return <div className="rounded-2xl bg-white p-8 text-center text-sm text-gray-600">{err} <button type="button" onClick={load} className="font-bold text-violet-700">Try again</button></div>;
  return (
    <div data-testid="admin-brief-creators">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="text-xl font-bold tracking-tight">Creators for brands</h2><p className="mt-0.5 text-sm text-gray-500">Brands see these people when they tap “Meet the creators” in a UGC brief.</p></div>
        <button type="button" onClick={save} disabled={!dirty || !!busy} className="h-11 rounded-2xl bg-violet-600 px-5 text-sm font-bold text-white hover:bg-violet-700 disabled:bg-violet-200">{busy === "save" ? "Saving…" : "Save changes"}</button>
      </div>
      <div role="tablist" className="grid gap-3 sm:grid-cols-3">
        {TIERS.map(([k, name, sub]) => (
          <button key={k} type="button" role="tab" aria-selected={tier === k} onClick={() => { setTier(k); setQ(""); setEdit(""); }} className={`flex items-center justify-between rounded-2xl border-2 bg-white px-4 py-3 text-left ${tier === k ? "border-violet-600" : "border-transparent hover:border-violet-200"}`}>
            <span><b className="block text-[15.5px] font-bold">{name}</b><small className="text-[13px] text-gray-500">{sub}</small></span>
            <em className="rounded-lg bg-violet-50 px-2.5 py-1 text-[13px] font-bold not-italic text-violet-700">{!picks ? "…" : picks[k]?.length ? `${picks[k].length} picked` : "Automatic"}</em>
          </button>))}
      </div>
      <div className="mt-3.5 grid items-start gap-3.5 lg:grid-cols-[360px_1fr]">
        <section className="rounded-2xl bg-white p-4">
          <h3 className="mb-2.5 text-[15px] font-bold">All creators</h3>
          <label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or category" aria-label="Search creators" className="h-[42px] w-full rounded-xl bg-gray-100 pl-9 pr-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-violet-500" /></label>
          <div className="mt-1.5 max-h-[460px] overflow-y-auto">
            {!found ? <p className="py-10 text-center text-sm text-gray-500">Loading…</p> : !found.length ? <p className="py-10 text-center text-sm text-gray-500">No creator found here.</p> : found.map((c) => (
              <div key={c.id} className="flex min-h-[62px] items-center gap-3 border-t border-gray-100 py-2 first:border-0"><Who c={c} />
                {list.some((x) => x.id === c.id) ? <small className="text-[12.5px] text-gray-500">Added</small> : <button type="button" disabled={!picks || list.length >= MAX} onClick={() => change((l) => [...l, { ...c, video: "" }])} className={soft}>Add</button>}</div>))}
          </div>
        </section>
        <section className="min-h-[330px] rounded-2xl bg-white p-4">
          <h3 className="mb-1.5 flex justify-between text-[15px] font-bold">Brands will see{list.length > 0 && <span className="text-[13px] font-medium text-gray-500">{list.length} of {MAX}</span>}</h3>
          {picks && !list.length && <div className="px-6 py-14 text-center text-sm text-gray-500"><b className="mb-1 block text-base text-gray-900">Automatic</b>You have not picked anyone here, so brands see matching creators from your database. Add someone from the left to choose yourself.</div>}
          {list.map((c) => (
            <div key={c.id} className="flex min-h-[62px] flex-wrap items-center gap-3 border-t border-gray-100 py-2.5 first-of-type:border-0">
              <div className="flex w-[210px] items-center gap-3"><Who c={c} /></div>
              {edit === c.id ? (
                <div className="flex min-w-[280px] flex-1 items-center gap-2"><input autoFocus value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addLink(c.id); if (e.key === "Escape") setEdit(""); }} placeholder="YouTube or Instagram link" aria-label="Sample video link" className="h-9 min-w-0 flex-1 rounded-xl bg-gray-100 px-3 text-sm outline-none focus:ring-2 focus:ring-violet-500" />
                  <button type="button" disabled={!!busy} onClick={() => addLink(c.id)} className="h-9 rounded-xl bg-violet-600 px-3.5 text-[13px] font-bold text-white">{link.trim() || !c.video ? "Add" : "Clear"}</button><button type="button" disabled={!!busy} onClick={() => file.current?.click()} className={soft}>{busy === "up" ? "Uploading…" : "Upload"}</button><button type="button" onClick={() => setEdit("")} className="h-9 px-1.5 text-[13px] font-semibold text-gray-500">Cancel</button></div>
              ) : (<>
                <div className="min-w-0 flex-1">{c.video ? <button type="button" title="Change video" onClick={() => { setEdit(c.id); setLink(/^https?:/.test(c.video) ? c.video : ""); }} className="inline-flex h-9 max-w-[260px] items-center gap-2 rounded-xl bg-emerald-50 px-3 text-[13px] font-semibold text-emerald-800"><Play className="h-3.5 w-3.5 shrink-0 fill-current" /><span className="truncate">{/youtu|instagram/i.test(c.video) ? c.video.replace(/^https:\/\/(www\.)?/, "") : "Uploaded video"}</span></button> : <button type="button" onClick={() => { setEdit(c.id); setLink(""); }} className={soft}>Add sample video</button>}</div>
                <button type="button" onClick={() => change((l) => l.filter((x) => x.id !== c.id))} className="h-9 px-2 text-[13px] font-semibold text-gray-500 hover:text-red-600">Remove</button></>)}
            </div>))}
        </section>
      </div>
      <input ref={file} type="file" accept="video/*" hidden onChange={upload} />
    </div>
  );
}
