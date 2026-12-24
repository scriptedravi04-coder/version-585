// v577: the telephone hanging on a coiled cord (mobile number + SMS code). It falls by its own weight, the cord stretches
// and pulls it back, it swings and turns; one small soft wave when a number is typed or the code arrives.
/** root holds <canvas>, [data-k="tel"] > img (7 × 7 frames) and [data-k="coil"]. drop() = cord length, X() = where it
 *  hangs, state() = { digits, ring }. Returns stop(). */
export function startTelephone(root, { drop, X, state, still = false }) {
  let raf = 0, stopped = false;
  const cv = root.querySelector('canvas'), c = cv.getContext('2d'), el = root.querySelector('[data-k="tel"]'), coil = root.querySelector('[data-k="coil"]'), im = el.firstElementChild;
  const rest = () => drop();
  // L cord length, v speed, a swing, tw twist of the handset (3D frames), R cord let out
  let L = -250, v = 0, a = -.2, av = 0, tw = 1, tv = 0, R = drop(), last = 0, n0 = 0, ring = 0, waves = [], otp = '', lw = -9999;
  if (still) { L = rest(); R = L; a = 0; tw = 0; }
  const TOP = -30, TAIL = 34;
  const draw = (now) => {
    const W = X(), len = Math.max(2, L - TOP), ex = W + Math.sin(a) * len, ey = TOP + Math.cos(a) * len;
    c.setTransform(3, 0, 0, 3, 0, 0); c.clearRect(0, 0, 402, 620);
    if (L > TOP + 6) {
      c.save(); c.translate(W, TOP); c.rotate(-a);
      const body = Math.max(1, len - TAIL), slack = Math.max(0, R - L), wob = Math.min(26, slack * .3) * Math.sin(now * .006), sway = -av * 5;
      const off = (t) => Math.sin(t * Math.PI) * (wob + sway) ;
      const ih = coil.naturalHeight, iw = coil.naturalWidth;
      if (ih) {
        const used = Math.min(1, (R - TOP - TAIL) / 216), N = 48, sy = ih * (1 - used), sh = ih * used, wd = 19 * Math.min(1.12, Math.max(.84, 1 - (L - R) / 260));
        for (let i = 0; i < N; i++) { const t = i / N; c.drawImage(coil, 0, sy + sh * t, iw, sh / N, off(t) - wd / 2, body * t, wd, body / N + .6); }
      }
      const x0 = off(1); [[5.4, '#2A0C66', 0], [3.8, '#4A17A8', -.3], [1.1, 'rgba(214,196,255,.85)', -1.1]].forEach(([w, col, d]) => { c.beginPath(); c.moveTo(x0 + d + 5, body - 3); c.bezierCurveTo(x0 + d + 7, body + 12, d, body + 10, d, len + 2); c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); });
      c.restore();
    }
    const shake = ring > 0 ? Math.sin(now * .09) * 2.6 * ring : 0;
    el.style.transform = `translate(${ex - 131 + shake}px,${ey - 20}px) rotate(${-a * 57.3 * 1.12 + shake * .7}deg)`;
    const f = Math.max(0, Math.min(48, Math.round(20 + tw * 24))); im.style.transform = `translate3d(${-(f % 7) * 270}px,${-Math.floor(f / 7) * 270}px,0)`;
    // sound waves out of the earpiece and the mouthpiece
    waves = waves.filter((w) => now - w.t < 900);
    waves.forEach((w) => { const p = (now - w.t) / 900, q = 1 - Math.pow(1 - p, 2), rr = 42 + q * 26, al = Math.sin(Math.min(1, p * 1.15) * Math.PI) * .42; if (al <= 0) return;
      c.beginPath(); c.arc(ex + 4, ey + 44, rr, -.42, .42); c.moveTo(ex + 4 - rr * Math.cos(.42), ey + 44 + rr * Math.sin(.42)); c.arc(ex + 4, ey + 44, rr, Math.PI - .42, Math.PI + .42); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = `rgba(124,58,237,${al})`; c.stroke(); });
  };
  const tick = (now) => {
    if (stopped || !root.isConnected) return;
    if (document.hidden) { last = 0; raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(.032, last ? (now - last) / 1000 : .016); last = now;
    const goal = rest(); R += (goal - R) * Math.min(1, dt * (goal < R ? 6 : 9));
    for (let i = 0; i < 4; i++) { const h = dt / 4, sl = L - R; v += (2300 + (sl > 0 ? -420 * sl - 13 * v : -.2 * v)) * h; L += v * h; const l = Math.max(110, L + 130); av += (-(1700 / l) * Math.sin(a) - .55 * av - (v * av) / l * .7) * h; a += av * h; tv += (-8 * tw - .95 * tv) * h; tw += tv * h; }
    const hit = () => { if (now - lw < 620) return; lw = now; waves.push({ t: now }); ring = .45; };
    const s = state(); if (s.digits > n0) hit(); n0 = s.digits;
    if (s.ring !== otp) { if (s.ring) hit(); otp = s.ring; }
    ring = Math.max(0, ring - dt * 4.2);
    if (Math.abs(tw) < .05 && Math.abs(tv) < .1) tv += .4 * (Math.sin(now * .0006) >= 0 ? 1 : -1);
    if (Math.abs(a) < .01 && Math.abs(av) < .03) av += .05;
    draw(now); if (!still) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
