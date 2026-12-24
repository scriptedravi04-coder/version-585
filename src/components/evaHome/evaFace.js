// v577: Eva's 3D face, drawn live at 60 fps — one rendered ball, and a face whose every point sits on that sphere.
// She smiles, looks around, is surprised, laughs, winks and blinks.
export function startEva(cv, size, { still = false } = {}) {
  let raf = 0, stopped = false;
  const W = size, D = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); cv.width = cv.height = W * D;
  const c = cv.getContext('2d'), ball = new Image(), rad = Math.PI / 180, R = W * .4; ball.src = "/eva-home/ball.webp";
  // y yaw, p pitch, r roll, z lift, q stretch, e eye size, L/K happy eye (left/right), b brows, ck cheeks, mw mouth width, mc curve, mo open, mx shift
  const base = { y: 0, p: 0, r: 0, z: 0, q: 0, e: 1, L: 0, K: 0, b: 0, ck: 1, mw: 11, mc: 7, mo: 0, mx: 0 };
  const F = [[0, {}], [2.3, { y: -27, p: 4, r: -4, b: .55, mw: 7.5, mc: 4.5, mx: 2.5 }], [3.7, { y: 27, p: 6, r: 5, b: .6, mw: 7.5, mc: 4.5, mx: -2.5 }], [5.1, { p: 5, z: .09, q: .035, e: 1.24, b: 1, mw: 4.4, mc: 4.6, mo: 1, ck: 1.05 }],
    [6.2, { p: 5, L: 1, K: 1, b: .6, ck: 1.2, mw: 11, mc: 9, mo: 1, hop: 1 }], [8.1, { y: 12, r: -12, K: 1, b: .5, ck: 1.1, mw: 11, mc: 7.5 }], [9.5, {}]], LOOP = 10.8;
  const P = Object.assign({}, base), V = {}; Object.keys(base).forEach((k) => { V[k] = 0; });
  let t = 0, last = 0, bl = 0, nb = 1.7, bt = -1;
  const draw = () => {
    const S = (th, ph) => { // point on the face, in degrees, to the screen
      const a = th * rad, f = ph * rad; let x = Math.sin(a) * Math.cos(f), n = Math.cos(a) * Math.cos(f), u = Math.sin(f);
      const p = P.p * rad; [n, u] = [n * Math.cos(p) - u * Math.sin(p), u * Math.cos(p) + n * Math.sin(p)];
      const y = P.y * rad; [x, n] = [x * Math.cos(y) + n * Math.sin(y), n * Math.cos(y) - x * Math.sin(y)];
      const r = P.r * rad; return [(x * Math.cos(r) - u * Math.sin(r)) * R * 1.004, -(u * Math.cos(r) + x * Math.sin(r)) * R * 1.004];
    };
    const path = (pts, close) => { c.beginPath(); pts.forEach(([a, b], i) => { const [x, y] = S(a, b); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); if (close) c.closePath(); };
    const N = 28, run = (f) => Array.from({ length: N + 1 }, (_, i) => f(-1 + 2 * i / N));
    const blob = (th, ph, w, h) => path(Array.from({ length: 36 }, (_, i) => [th + w * Math.cos(i * Math.PI / 18), ph + h * Math.sin(i * Math.PI / 18)]), true);
    const line = (w, col) => { c.lineWidth = w * R; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, W); c.translate(W / 2, W / 2 - P.z * R + P.q * -R * .5); c.scale(1 - P.q * .5, 1 + P.q);
    if (ball.naturalWidth) c.drawImage(ball, -W / 2, -W / 2, W, W);
    [-1, 1].forEach((s) => { const [x, y] = S(s * 36, -8), g = c.createRadialGradient(x, y, 0, x, y, R * .15 * P.ck); g.addColorStop(0, 'rgba(255,133,180,.98)'); g.addColorStop(.62, 'rgba(255,143,184,.9)'); g.addColorStop(1, 'rgba(255,150,190,0)'); blob(s * 36, -8, 8.6 * P.ck, 6 * P.ck); c.fillStyle = g; c.fill(); });
    [-1, 1].forEach((s) => {
      const hap = Math.max(0, Math.min(1, s < 0 ? P.L : P.K)), cl = bl * (1 - hap), w = 7.3 * P.e * (1 + .32 * hap + .1 * cl), H = 10.8 * P.e, X = s * 19;
      const mix = (o, h, k) => (o * (1 - hap) + h * hap) * (1 - cl) + k * cl;
      const up = run((x) => { const q = Math.sqrt(1 - x * x), m = 1 - x * x; return [X + w * x, 9 + mix(H * q, -4 + 9 * m + 2.1 * q, -2.6 * m + 1.5 * q)]; });
      const lo = run((x) => { const q = Math.sqrt(1 - x * x), m = 1 - x * x; return [X + w * x, 9 + mix(-H * q, -4 + 9 * m - 2.1 * q, -2.6 * m - 1.5 * q)]; });
      path(up.concat(lo.reverse()), true); const a = S(X, 9 + H), b = S(X, 9 - H), g = c.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, '#12072A'); g.addColorStop(.55, '#1D0E3D'); g.addColorStop(1, '#4A2691'); c.fillStyle = g; c.fill(); line(.014, '#160A2E');
      const o = Math.max(0, 1 - hap * 1.6) * Math.max(0, 1 - cl * 1.5);
      if (o > .01) { c.save(); path(up.concat(lo), true); c.clip(); c.globalAlpha = o; c.fillStyle = '#FFFFFF'; blob(X - 2.2 * P.e, 9 + 4.4 * P.e * (1 - cl), 2.7 * P.e, 3.3 * P.e * (1 - cl * .7)); c.fill(); c.globalAlpha = o * .85; blob(X + 2.4 * P.e, 9 - 4.4 * P.e * (1 - cl), 1.25 * P.e, 1.5 * P.e); c.fill(); c.restore(); }
      const ba = Math.max(0, Math.min(1, P.b * 2.4 - .15)); if (ba > .01) { c.globalAlpha = ba; path(run((x) => [X + 7.6 * x, 24.5 + 3.4 * P.b + 3 * (1 - x * x)])); line(.044, '#1B0C38'); c.globalAlpha = 1; }
    });
    // one mouth that turns from a smile into a laugh or a small "oh"
    const mo = Math.max(0, P.mo), sm = P.mw < 8 ? (8 - P.mw) / 3.6 * mo : 0, Y = -15.5;
    const top = run((x) => [P.mx + P.mw * x, Y - P.mc * (1 - x * x) * (1 - mo) + mo * (sm * 4.6 * Math.sqrt(1 - x * x) - (1 - sm) * .8 * (1 - x * x))]);
    const bot = run((x) => [P.mx + P.mw * x, Y - P.mc * (1 - x * x) * (1 - mo) - mo * (sm * 5.6 + (1 - sm) * (P.mc + 3.6)) * Math.sqrt(1 - x * x)]);
    if (mo > .03) { path(top.concat(bot.slice().reverse()), true); c.fillStyle = '#4A0F3A'; c.fill(); c.save(); c.clip(); c.globalAlpha = Math.min(1, mo) * (1 - sm * .75); c.fillStyle = '#FF6F91'; blob(P.mx, Y - P.mc - 4.6, P.mw * .62, 4.6); c.fill(); c.restore(); path(top.concat(bot.slice().reverse()), true); line(.03 + .042 * (1 - Math.min(1, mo)), '#1B0C38'); }
    else { path(top); line(.072, '#1B0C38'); }
  };
  const tick = (now) => {
    if (stopped) return;
    if (document.hidden) { last = 0; raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(.034, last ? (now - last) / 1000 : .016); last = now; t += dt;
    const lt = t % LOOP, G = Object.assign({}, base, F.filter((f) => f[0] <= lt).pop()[1]);
    G.z += .022 * Math.sin(t * 1.75); G.y += 1.6 * Math.sin(t * .9); G.r += 1.1 * Math.sin(t * 1.1 + 1);
    if (G.hop) { const h = Math.sin((lt - 6.2) * 9.2); G.z += .05 * Math.abs(h); G.r += 5 * Math.sin((lt - 6.2) * 4.6); G.q = .028 * Math.cos((lt - 6.2) * 18.4) * -1; }
    const n = 3, h = dt / n; for (let i = 0; i < n; i++) Object.keys(base).forEach((k) => { const st = k === 'y' || k === 'p' || k === 'r' ? 70 : k === 'q' ? 190 : k === 'z' ? 150 : 150, da = k === 'z' || k === 'q' ? 15 : 2 * Math.sqrt(st) * .86; V[k] += ((G[k] - P[k]) * st - V[k] * da) * h; P[k] += V[k] * h; });
    if (bt < 0 && t > nb) { bt = 0; } if (bt >= 0) { bt += dt; const d = .3, x = Math.min(1, bt / d); bl = x < .4 ? Math.sin(x / .4 * Math.PI / 2) : .5 + .5 * Math.cos((x - .4) / .6 * Math.PI); if (x >= 1) { bt = -1; bl = 0; nb = t + (Math.random() < .2 ? .12 : 2.1 + Math.random() * 1.9); } }
    draw(); raf = requestAnimationFrame(tick);
  };
  if (still) { ball.onload = draw; if (ball.complete) draw(); return () => {}; }
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
