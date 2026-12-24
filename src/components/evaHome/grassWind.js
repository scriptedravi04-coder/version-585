// v577: the grass on the welcome screen. A height map says how far up its blade every pixel is, so roots stay still and
// tips move. Runs on the GPU; slow phones get a smaller canvas, then the still picture. Stops when the page is hidden.
const DIR = "/eva-home/";
const VS = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FS = "precision highp float;varying vec2 u;uniform sampler2D C,H;uniform float t;void main(){vec2 q=u*vec2(452.,540.);float near=smoothstep(110.,540.,q.y);float h=texture2D(H,u).r;float k=pow(h,1.5);"
  + "float g=.5+.5*sin(q.x*.013*(1.-near*.45)-t*1.25+1.6*sin(q.y*.011+t*.22));g*=.55+.45*sin(q.x*.031+q.y*.017-t*2.1);"
  + "float f=sin(q.x*.19+q.y*.11+t*4.6)*.5+sin(q.x*.37-q.y*.07+t*6.1)*.3;"
  + "float d=(g*1.25+.12+f*.22)*mix(4.6,15.,near)*k;vec2 s=u-vec2(d,-abs(d)*.16)/vec2(452.,540.);vec4 c=texture2D(C,s);c.rgb*=1.+(g-.35)*.2*k;gl_FragColor=c;}";

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export const reducedMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

/** Canvas width for this phone: sharp on good phones, light on budget ones. Pure. */
export function grassWidth({ dpr = 2, memory = 8, cores = 8 } = {}) {
  if (memory <= 3 || cores <= 4) return 542;
  return Math.min(904, Math.round(452 * Math.max(1.5, Math.min(2, dpr)))); // v588: 3x cost more than twice the work for grass that moves anyway
}

/** Starts the wind on every [data-gc] canvas under root. Returns stop(). */
export function startGrass(root) {
  if (!root || typeof window === "undefined" || reducedMotion()) return () => {};
  let stopped = false, raf = 0, W = grassWidth({ dpr: window.devicePixelRatio, memory: navigator.deviceMemory || 8, cores: navigator.hardwareConcurrency || 8 });
  const layers = [];
  const size = (l) => { l.cv.width = W; l.cv.height = Math.round(W * 540 / 452); l.gl.viewport(0, 0, l.cv.width, l.cv.height); };
  const start = async (cv) => {
    const n = cv.getAttribute("data-gc"), still = root.querySelector(`[data-gs="${n}"]`);
    try {
      const [a, b] = await Promise.all([load(`${DIR}M${n}.webp`), load(`${DIR}M${n}h.webp`)]);
      if (stopped) return;
      const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!gl) return;
      const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return o; };
      const P = gl.createProgram();
      gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return;
      gl.useProgram(P);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new window.Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(P, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      [[a, true], [b, false]].forEach(([im, pm], k) => {
        gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([p, v]) => gl.texParameteri(gl.TEXTURE_2D, p, v));
      });
      gl.uniform1i(gl.getUniformLocation(P, "C"), 0); gl.uniform1i(gl.getUniformLocation(P, "H"), 1);
      const l = { cv, gl, still, ut: gl.getUniformLocation(P, "t") };
      cv.addEventListener("webglcontextlost", () => { const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); if (still) still.style.visibility = ""; cv.style.visibility = "hidden"; });
      size(l); layers.push(l);
    } catch { /* no WebGL or a picture failed: the still grass stays */ }
  };
  root.querySelectorAll("canvas[data-gc]").forEach((cv) => { start(cv); });
  let last = 0, slow = 0, seen = 0, odd = false;
  const freeze = () => { layers.splice(0).forEach((l) => { if (l.still) l.still.style.visibility = ""; l.cv.style.visibility = "hidden"; }); };
  const tick = (now) => {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden || !layers.length) { last = 0; return; }
    if (last) { // measured on the phone itself: too slow → smaller canvas once, then the still picture
      const d = now - last; seen += 1; if (d > 30 && d < 400) slow += 1;
      if (seen >= 90) { if (slow > 45) { if (W > 560) { W = 540; layers.forEach(size); } else { freeze(); return; } } seen = 0; slow = 0; }
    }
    last = now;
    odd = !odd; if (odd) return; // v588: wind at half the screen's rate; the freed time keeps taps and the walkers smooth
    layers.forEach((l) => { l.gl.uniform1f(l.ut, now / 1000); l.gl.drawArrays(l.gl.TRIANGLE_STRIP, 0, 4); if (l.still && l.still.style.visibility !== "hidden") l.still.style.visibility = "hidden"; });
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); layers.forEach((l) => { try { l.gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* fine */ } }); };
}
