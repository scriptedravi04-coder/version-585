import { createClient } from '@supabase/supabase-js';
import { watchUpload } from './uploadPill';

function cleanSupabaseUrl(raw) {
  if (!raw || typeof raw !== 'string') return 'https://mzcovvzkwzjvzskjqwwy.supabase.co';
  let url = raw.trim();
  const match = url.match(/^(https?:\/\/[a-zA-Z0-9-]+\.supabase\.co)/i);
  if (match) return match[1];
  if (url.endsWith('/rest/v1/')) url = url.replace('/rest/v1/', '');
  if (url.endsWith('/rest/v1')) url = url.replace('/rest/v1', '');
  return (url.startsWith('http://') || url.startsWith('https://')) ? url : 'https://' + url;
}

let rawUrl = (typeof process !== 'undefined' && process.env?.SUPABASE_URL) || 
             (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) || 
             (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_URL);

let SUPABASE_URL = cleanSupabaseUrl(rawUrl);

let SUPABASE_ANON_KEY = (typeof process !== 'undefined' && process.env?.SUPABASE_ANON_KEY) || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY);
if (!SUPABASE_ANON_KEY || typeof SUPABASE_ANON_KEY !== 'string' || !SUPABASE_ANON_KEY.trim()) {
  SUPABASE_ANON_KEY = "sb_publishable_Vbd74GKG1eYP7NYp4qtFbg_kuQuDPKv";
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// v589: files that go straight to storage (chat, drafts) show the same upload pill. The UGC order screen has its own bar.
const fromBucket = supabase.storage?.from?.bind(supabase.storage);
if (fromBucket) supabase.storage.from = (bucket) => {
  const b = fromBucket(bucket), send = b.uploadToSignedUrl?.bind(b);
  if (send) b.uploadToSignedUrl = async (path, token, file, opts) => {
    const up = typeof File !== "undefined" && file instanceof File && !document.querySelector(".ybw") ? watchUpload(file) : null;
    try { const r = await send(path, token, file, opts); if (r?.error) up?.fail(); else up?.done(); return r; } catch (e) { up?.fail(); throw e; }
  };
  return b;
};
