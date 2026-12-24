// v590 (Ravi approved the prototype, 24 Dec): "Help creators get it right" — voice, a video you like, brand files.
import { useState, useEffect, useRef } from 'react';
import { html } from './ugcRuntime';
import * as A from './ugcAdapter';
import { uploadShown } from '../lib/uploadPill';

const S = (d, n = 20, w = 2.2) => html`<svg width=${n} height=${n} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d}/></svg>`;
const D = { x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5', up: 'M12 16V4M7 9l5-5 5 5M5 20h14', redo: 'M4 12a8 8 0 1 0 2.6-5.900M4 4v5h5' };
const Mic = html`<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.500" y="2.500" width="7" height="12" rx="3.500" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`;
const Play = n => html`<svg width=${n} height=${n} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.500v15l13-7.500z"/></svg>`;
const tt = n => '0:' + String(n).padStart(2, '0');
const MAX = 10;

/* the mic opens into cancel · waves · done, then play · again (his reference); a soft light rises with the voice */
export function VoiceCard({ val, on, say, buzz }) {
  const [st, setSt] = useState(val && val.url ? 'ok' : 'idle'); const [t, setT] = useState(0); const [play, setPlay] = useState(false); const [left, setLeft] = useState(0);
  const rec = useRef(null), aud = useRef(null), drop = useRef(false), ctx = useRef(null), raf = useRef(0), bars = useRef(null), glow = useRef(null), live = useRef(true);
  const quiet = () => { cancelAnimationFrame(raf.current); try { ctx.current && ctx.current.close(); } catch { /* closed */ } ctx.current = null; };
  useEffect(() => { live.current = true; return () => { live.current = false; drop.current = true; try { rec.current && rec.current.state === 'recording' && rec.current.stop(); } catch { /* not recording */ } try { aud.current && aud.current.pause(); } catch { /* no sound */ } quiet(); }; }, []);
  const listen = stream => { // real loudness moves the bars and the light
    let an = null, buf = null;
    try { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); ctx.current = c; an = c.createAnalyser(); an.fftSize = 256; c.createMediaStreamSource(stream).connect(an); buf = new Uint8Array(an.fftSize); } catch { an = null; }
    let v = 0.2;
    const f = now => { let l = 0.25 + 0.2 * Math.sin(now / 170); if (an) { an.getByteTimeDomainData(buf); let s = 0; for (const b of buf) s += ((b - 128) / 128) ** 2; l = Math.min(1, Math.max(0.2 + 0.08 * Math.sin(now / 170), Math.sqrt(s / buf.length) * 6)); }
      v += (l - v) * 0.3; if (bars.current) [...bars.current.children].forEach((b, i) => { b.style.transform = `scaleY(${Math.max(0.16, Math.min(1, v * (0.55 + 0.6 * Math.abs(Math.sin(now / 140 + i * 1.3)))))})`; });
      if (glow.current) glow.current.style.transform = `translateX(-50%) scale(${1 + v * 0.55},${0.75 + v * 0.8})`; raf.current = requestAnimationFrame(f); };
    raf.current = requestAnimationFrame(f);
  };
  const start = async () => {
    if (!navigator.mediaDevices || !window.MediaRecorder) return say('Recording isn’t available on this phone', 'alert');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return say('Allow the microphone to record', 'alert'); }
    if (!live.current) return stream.getTracks().forEach(x => x.stop());
    const mt = ['audio/webm', 'audio/mp4'].find(x => { try { return window.MediaRecorder.isTypeSupported(x); } catch { return false; } }) || '';
    const mr = new window.MediaRecorder(stream, mt ? { mimeType: mt } : undefined); const parts = []; const t0 = Date.now(); drop.current = false;
    mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    mr.onstop = async () => {
      quiet(); stream.getTracks().forEach(x => x.stop()); if (drop.current) { if (live.current) setSt('idle'); return; }
      const dur = Math.max(1, Math.min(MAX, Math.round((Date.now() - t0) / 1000))), type = (mr.mimeType || mt || 'audio/webm').split(';')[0], blob = new Blob(parts, { type });
      if (blob.size < 800) { setSt('idle'); return say('That was too short. Tap and say it again.', 'alert'); }
      setSt('up'); try { const r = await A.uploadFile(new File([blob], 'voice.' + (type.includes('mp4') ? 'm4a' : 'webm'), { type })); on({ url: r.url, dur }); if (live.current) setSt('ok'); buzz('ok'); } catch { if (live.current) setSt('idle'); say('Couldn’t save the voice note. Try again.', 'alert'); }
    };
    rec.current = mr; mr.start(); setT(0); setSt('rec'); buzz('tick'); listen(stream);
  };
  const stop = cancel => { drop.current = !!cancel; try { rec.current.stop(); } catch { setSt('idle'); } };
  useEffect(() => { if (st !== 'rec') return; const iv = setInterval(() => setT(x => { if (x + 1 >= MAX) stop(false); return x + 1; }), 1000); return () => clearInterval(iv); }, [st]);
  const dur = (val && val.dur) || 0;
  const toggle = () => { if (play) { aud.current.pause(); setPlay(false); return; } const a = aud.current || new Audio(); aud.current = a; a.src = A.videoSrc(val.url) || val.url; a.ontimeupdate = () => setLeft(Math.max(0, Math.ceil(dur - a.currentTime))); a.onended = () => setPlay(false); setLeft(dur); a.play().then(() => setPlay(true)).catch(() => say('Couldn’t play it', 'alert')); };
  const again = () => { try { aud.current && aud.current.pause(); } catch { /* no sound */ } setPlay(false); on(null); setSt('idle'); };
  const main = { idle: start, rec: () => stop(false), ok: toggle, up: () => {} }[st];
  return html`<div class=${'hs voice' + (st === 'ok' ? ' on' : '')}>
    <div class="hsv" data-s=${st}><i class="hsg" ref=${glow}></i>${st === 'idle' && html`<span class="hstip">Tap and say your brand name</span>`}
     <div class="hsm"><button type="button" class="hsb l" aria-label=${st === 'ok' ? 'Record again' : 'Cancel recording'} tabindex=${st === 'rec' || st === 'ok' ? 0 : -1} onClick=${() => (st === 'ok' ? again() : stop(true))}>${S(st === 'ok' ? D.redo : D.x, 19, 2.6)}</button>
      <button type="button" class="hsc" aria-label=${{ idle: 'Record your brand name', rec: 'Stop recording', up: 'Saving', ok: play ? 'Pause' : 'Play' }[st]} onClick=${main}>
       <span class="a">${Mic}</span><span class="b" ref=${bars}>${Array.from({ length: 13 }, (_, i) => html`<i key=${i}></i>`)}</span><span class="c">${play ? html`<em class="sq"></em>` : Play(17)}<b>${tt(play ? left : dur)}</b></span><span class="u"><em class="qspin"></em></span>
       ${st === 'rec' && html`<svg class="r" aria-hidden="true"><rect x="2" y="2" width="152" height="54" rx="27" pathLength="100"/></svg>`}</button>
      <button type="button" class="hsb g" aria-label="Done" tabindex=${st === 'rec' ? 0 : -1} onClick=${() => stop(false)}>${S(D.check, 20, 3)}</button></div></div>
    <div class="hsl"><b>${{ idle: 'Say your brand name', rec: 'Listening… ' + tt(t), up: 'Saving…', ok: 'Brand name recorded' }[st]}</b><small>${{ idle: 'So creators say it right', rec: 'Tap the tick when you are done', up: 'One moment', ok: 'Creators will say it like this' }[st]}</small></div></div>`;
}

/* folder: papers peek out, new ones drop in */
function Folder({ files, open, fresh = -1, big }) {
  const n = files.length, a = n ? files : [{ name: '' }, { name: '' }];
  return html`<span class=${'hf' + (open ? ' open' : '') + (big ? ' big' : '')}><span class="hfb"></span>${a.slice(0, 4).map((f, i) => html`<span class=${'hfp' + (n && i >= fresh && fresh >= 0 ? ' dr' : '')} key=${(f.url || '') + i} style=${`--i:${i};--c:${Math.min(4, a.length)}`}>${n > 0 && html`<em class=${/\.pdf$/i.test(f.name || '') ? 'pdf' : ''}>${((f.name || '').split('.').pop() || 'file').slice(0, 4).toUpperCase()}</em>`}<u></u><u></u></span>`)}
   <span class="hff">${!n && S(D.up, big ? 24 : 19, 2.6)}<span>${n ? n + (n > 1 ? ' files inside' : ' file inside') : 'Put files here'}</span></span></span>`;
}
/** The upload sheet everywhere in the UGC flow. onDone gets [[name, size, url]]. The upload pill plays on the button itself. */
export function FolderSheet({ onDone, title, sub, have = [], max = 4, pick, accept = '.pdf,.doc,.docx,.ppt,.pptx,image/*' }) {
  const [files, setFiles] = useState(have); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [fresh, setFresh] = useState(-1);
  const add = async () => {
    if (busy || files.length >= max) return; const fs = await pick({ accept, multiple: max > 1 }); if (!fs.length) return; setBusy(true); setErr('');
    try { for (const f of fs.slice(0, max - files.length)) { const r = await A.uploadFile(f); await uploadShown(); setFiles(x => { setFresh(x.length); return [...x, { name: f.name.slice(0, 60), url: r.url, size: f.size }]; }); } }
    catch (e) { setErr(e && e.message && e.message.length < 90 ? e.message : 'Couldn’t upload that file. Try a PDF or a smaller file.'); } finally { setBusy(false); }
  };
  const size = n => (!n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const done = () => onDone(files.map(f => [f.name, size(f.size), f.url]));
  return html`<h3>${title || 'Upload brand files'}</h3><p class="sd">${sub || 'PDF or image.'}</p>
   <button type="button" class="hfbox" onClick=${add} aria-label="Choose files" disabled=${busy}><${Folder} files=${files} open=${true} fresh=${fresh} big=${true}/></button>
   ${files.map((f, i) => html`<div class="hfr" key=${f.url}><b>${f.name}</b><button type="button" onClick=${() => { setFresh(-1); setFiles(files.filter((_, j) => j !== i)); }}>Remove</button></div>`)}
   ${err && html`<div class="cperr" style="margin-top:8px">${err}</div>`}
   ${files.length > 0 && files.length < max && !busy && html`<button type="button" class="wlup" style="margin-top:8px" onClick=${add}>${S(D.up, 18)} Add another file</button>`}
   <button type="button" class=${'btn p' + (busy ? ' hfbusy' : '')} data-upload-anchor=${busy ? '1' : undefined} style="width:100%;margin-top:12px" onClick=${busy ? undefined : files.length || have.length ? done : add}>${files.length || have.length ? 'Done' : 'Choose files'}</button>`;
}

const REELS = ['review', 'howto', 'unbox'].map(x => `/ugc/ugc-goal/${x}.jpg`);
const LINK = /^(https?:\/\/)?(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i;
export const linkOk = v => !v || LINK.test(v.trim());
function LinkSheet({ val, onSave }) {
  const [v, setV] = useState(val || ''); const [bad, setBad] = useState(false);
  return html`<h3>A video you like</h3><p class="sd">Paste an Instagram or YouTube link. Creators copy the feel, not the video.</p>
   <input class=${'inp' + (bad ? ' bad' : '')} type="url" inputmode="url" autocapitalize="off" style="width:100%" value=${v} placeholder="Paste a Reel or YouTube link" aria-label="Video link" onInput=${e => { setV(e.target.value.slice(0, 300)); setBad(false); }}/>
   ${bad && html`<div class="errt" style="margin-top:6px">That doesn’t look like a link</div>`}
   <button type="button" class="btn p" style="width:100%;margin-top:12px" disabled=${!v.trim()} onClick=${() => (linkOk(v) ? onSave(v.trim()) : setBad(true))}>Add this video</button>
   ${val && html`<button type="button" class="hfrm" onClick=${() => onSave('')}>Remove link</button>`}`;
}
/* a small phone that scrolls reels; adding a link stops it and gives it a heart */
function Reels({ liked }) {
  return html`<span class=${'hr' + (liked ? ' liked' : '')}><span class="hrp"><span class="hrt">${[...REELS, REELS[0]].map((x, i) => html`<img key=${i} src=${x} alt=""/>`)}</span><span class="hrs"><i></i><i></i><i></i></span></span>
   <svg class="hrh" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8.500-5-8.500-11.300A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 8.500 2.700C20.500 16 12 21 12 21z"/></svg></span>`;
}

export default function HelpStep({ brand, setB, open, say, buzz, pick }) {
  const files = (brand.files || []).filter(f => f && f.url), ref = (brand.ref || '').trim();
  const Ck = html`<i class="hsk">${S(D.check, 15, 3.2)}</i>`;
  return html`<div class="hsw"><${VoiceCard} val=${brand.voice && brand.voice.url ? brand.voice : null} on=${v => setB('voice', v)} say=${say} buzz=${buzz}/>
   <div class="hs2"><button type="button" class=${'hs' + (ref ? ' on' : '')} onClick=${() => open({ render: cl => html`<${LinkSheet} val=${ref} onSave=${v => { cl(); setB('ref', v); if (v) buzz('ok'); }}/>` })}><span class="hsp"><${Reels} liked=${!!ref}/></span>${ref && Ck}<b>${ref ? 'Video added' : 'A video you like'}</b><small>${ref ? 'Tap to change the link' : 'Creators copy the feel'}</small></button>
   <button type="button" class=${'hs' + (files.length ? ' on' : '')} onClick=${() => open({ render: cl => html`<${FolderSheet} title="Brand files" sub="Brand guide, offer card or logo. PDF or image, up to 4." have=${files} accept="image/*,application/pdf" pick=${pick} onDone=${f => { cl(); setB('files', f.map(x => { const o = files.find(y => y.url === x[2]); return o || { name: x[0], url: x[2] }; })); }}/>` })}><span class="hsp f"><${Folder} files=${files}/></span>${files.length > 0 && Ck}<b>${files.length ? files.length + (files.length > 1 ? ' files added' : ' file added') : 'Brand files'}</b><small>${files.length ? 'Tap to add or remove' : 'Brand guide, offer, logo'}</small></button></div>
   <div class="psub hsn">${S('M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', 15)} Creators see these only after they claim your brief.</div></div>`;
}
