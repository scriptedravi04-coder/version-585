// UGC v2 runtime: the approved prototype was written with htm templates (Preact style).
// This binds htm to React and turns Preact-style props into React props, so the screens run exactly as designed.
import React from "react";
import htm from "htm";

const STYLE_CACHE = new Map();
function styleToObject(str) {
  if (STYLE_CACHE.has(str)) return STYLE_CACHE.get(str);
  const out = {};
  String(str).split(";").forEach((decl) => {
    const i = decl.indexOf(":");
    if (i < 0) return;
    const prop = decl.slice(0, i).trim();
    const val = decl.slice(i + 1).trim();
    if (!prop) return;
    const key = prop.startsWith("--") ? prop : prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = val;
  });
  if (STYLE_CACHE.size < 4000) STYLE_CACHE.set(str, out);
  return out;
}

const RENAME = { class: "className", for: "htmlFor", maxlength: "maxLength", autocomplete: "autoComplete", inputmode: "inputMode",
  spellcheck: "spellCheck", tabindex: "tabIndex", readonly: "readOnly", autocapitalize: "autoCapitalize", viewbox: "viewBox",
  "xlink:href": "xlinkHref", "stop-color": "stopColor", "stroke-width": "strokeWidth", "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin", "stroke-dasharray": "strokeDasharray", "stroke-dashoffset": "strokeDashoffset",
  "fill-rule": "fillRule", "clip-rule": "clipRule", "text-anchor": "textAnchor", "font-size": "fontSize", "font-weight": "fontWeight",
  "stop-opacity": "stopOpacity", "fill-opacity": "fillOpacity", "stroke-opacity": "strokeOpacity", "preserveaspectratio": "preserveAspectRatio" };

function fixProps(props, type) {
  if (!props) return props;
  // Our own components (TypeFull etc.) get their props as written — only real DOM tags need the React renames.
  if (typeof type !== "string") return props.style && typeof props.style === "string" ? { ...props, style: styleToObject(props.style) } : props;
  const p = {};
  for (const k in props) {
    const v = props[k];
    const nk = RENAME[k] || k;
    if (nk === "style" && typeof v === "string") p.style = styleToObject(v);
    else p[nk] = v;
  }
  // Preact listens to onInput; React wants onChange for a controlled field.
  if (p.onInput && p.value !== undefined && !p.onChange) { p.onChange = p.onInput; delete p.onInput; }
  if (p.value === null) p.value = "";
  return p;
}

// htm lists (.map) come as arrays without keys; give each item its position as key (React wants one).
function keyed(c) {
  if (!Array.isArray(c)) return c;
  return c.map((x, i) => (React.isValidElement(x) && x.key == null ? React.cloneElement(x, { key: "k" + i }) : keyed(x)));
}
function h(type, props, ...children) {
  return React.createElement(type, fixProps(props, type), ...children.map(keyed));
}

export const html = htm.bind(h);

/** Adapter: real data + server calls, set by the page that mounts UGC v2. Defaults keep the screens working offline. */
export const ADP = {
  role: "brand",
  user: null,
  nav: (path) => { try { window.location.assign(path); } catch { /* ignore */ } },
};
