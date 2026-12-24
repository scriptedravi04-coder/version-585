// v588: the telephone's two pictures, fetched and unpacked before the number page needs them.
export const TEL = "/eva-home/tel.webp", COIL = "/eva-home/coil.webp";
let once = null;
export function preloadTelephone() {
  if (once || typeof window === "undefined" || typeof window.Image === "undefined") return once || Promise.resolve();
  once = Promise.all([TEL, COIL].map((src) => { const i = new window.Image(); i.src = src; return i.decode ? i.decode().catch(() => {}) : new Promise((ok) => { i.onload = ok; i.onerror = ok; }); }));
  return once;
}
