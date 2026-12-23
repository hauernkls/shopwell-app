// Minimale DOM-Attrappe, damit der Oberflächen-Rauchtest ohne Browser läuft (jsc oder Node).
// Bildet nur das ab, was src/ui/ benutzt.

class Knoten {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.kinder = [];
    this.attribute = {};
    this.zuhoerer = {};
    this.eltern = null;
    this.className = "";
    this.value = "";
    this.checked = false;
    this.selected = false;
    this.disabled = false;
    this.hidden = false;
    this.dataset = {};
    this.files = null;
  }
  get textContent() { return this.kinder.map((k) => k.textContent).join(""); }
  get parentNode() { return this.eltern; }
  get children() { return this.kinder.filter((k) => k instanceof Knoten); }
  get classList() {
    const el = this;
    const liste = () => el.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => liste().includes(c),
      toggle: (c, an) => { const l = new Set(liste()); if (an ?? !l.has(c)) l.add(c); else l.delete(c); el.className = [...l].join(" "); },
    };
  }
  set textContent(t) { this.kinder = [new Text(String(t))]; }
  append(...knoten) {
    for (const k of knoten) {
      const n = typeof k === "string" ? new Text(k) : k;
      n.eltern = this;
      this.kinder.push(n);
      if (this.tagName === "SELECT" && n.tagName === "OPTION" && (n.selected || this.kinder.length === 1)) this.value = n.attribute.value ?? "";
    }
  }
  replaceChildren(...knoten) { this.kinder = []; this.append(...knoten); }
  remove() { if (this.eltern) this.eltern.kinder = this.eltern.kinder.filter((k) => k !== this); }
  setAttribute(k, v) {
    this.attribute[k] = v;
    if (k.startsWith("data-")) this.dataset[k.slice(5)] = v;
    if (k === "value" && this.tagName !== "OPTION") this.value = v;
  }
  getAttribute(k) { return this.attribute[k] ?? null; }
  toggleAttribute(k, an) { if (an) this.attribute[k] = ""; else delete this.attribute[k]; }
  addEventListener(typ, fn) { (this.zuhoerer[typ] ||= []).push(fn); }
  ausloesen(typ, extra = {}) {
    const ereignis = { type: typ, target: this, preventDefault() {}, ...extra };
    return Promise.all((this.zuhoerer[typ] || []).map((fn) => fn(ereignis)));
  }
  click() { return this.ausloesen("click"); }
  alle(pruefung, liste = []) {
    for (const k of this.kinder) {
      if (k instanceof Knoten) { if (pruefung(k)) liste.push(k); k.alle(pruefung, liste); }
    }
    return liste;
  }
  querySelector(sel) { return this.alle((k) => k.tagName === sel.toUpperCase())[0] ?? null; }
  querySelectorAll() { return []; }
}

class Text {
  constructor(t) { this.textContent = t; this.eltern = null; }
}

const body = new Knoten("body");
const inhalt = new Knoten("main");
const meldung = new Knoten("div");
body.append(inhalt, meldung);

const speicher = new Map();
export const protokoll = { href: null, meldungen: [] };

globalThis.document = {
  body,
  createElement: (t) => new Knoten(t),
  createTextNode: (t) => new Text(t),
  getElementById: (id) => (id === "inhalt" ? inhalt : id === "meldung" ? meldung : null),
  querySelectorAll: () => [],
  activeElement: null,
};
globalThis.Node = Knoten;
const ortObjekt = { hash: "#/", origin: "https://beispiel.de", pathname: "/shopwell-app/",
  set href(v) { protokoll.href = v; }, get href() { return this.origin + this.pathname + this.hash; } };
globalThis.location = ortObjekt;
globalThis.history = { replaceState: (_a, _b, url) => { ortObjekt.hash = url; } };
const fensterZuhoerer = {};
globalThis.window = { addEventListener: (t, fn) => { (fensterZuhoerer[t] ||= []).push(fn); }, scrollTo() {} };
globalThis.localStorage = { getItem: (k) => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, String(v)), removeItem: (k) => speicher.delete(k) };
// defineProperty statt Zuweisung: Neuere Node-Versionen haben ein schreibgeschütztes navigator.
const navigatorAttrappe = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5, clipboard: { writeText: async () => {} } };
Object.defineProperty(globalThis, "navigator", { value: navigatorAttrappe, configurable: true, writable: true });
globalThis.confirm = () => true;
globalThis.prompt = () => "14,00";
globalThis.setTimeout ??= (fn) => { fn(); return 0; };
globalThis.clearTimeout ??= () => {};
globalThis.Blob ??= class { constructor(teile) { this.text = teile.join(""); } };
globalThis.URL ??= { createObjectURL: () => "blob:x", revokeObjectURL() {} };
if (!globalThis.URL.createObjectURL) { globalThis.URL.createObjectURL = () => "blob:x"; globalThis.URL.revokeObjectURL = () => {}; }
globalThis.TextDecoder ??= class {
  constructor(_enc, opt = {}) { this.fatal = opt.fatal; }
  decode(puffer) {
    const bytes = new Uint8Array(puffer);
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    try { return decodeURIComponent(escape(s)); } catch (e) { if (this.fatal) throw e; return s; }
  }
};
globalThis.URLSearchParams ??= class {
  constructor(init = "") {
    this.paare = [];
    if (typeof init === "string") {
      for (const teil of init.replace(/^\?/, "").split("&").filter(Boolean)) {
        const [k, v = ""] = teil.split("=");
        this.paare.push([decodeURIComponent(k), decodeURIComponent(v.replace(/\+/g, " "))]);
      }
    } else for (const [k, v] of Object.entries(init)) this.paare.push([k, String(v)]);
  }
  get(k) { const p = this.paare.find((x) => x[0] === k); return p ? p[1] : null; }
  has(k) { return this.paare.some((x) => x[0] === k); }
  toString() { return this.paare.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&"); }
};

export const dom = { body, inhalt, meldung, speicher };

export function navigiere(hash) {
  ortObjekt.hash = hash;
  for (const fn of fensterZuhoerer.hashchange || []) fn();
}

export function finde(text, tag) {
  return inhalt.alle((k) => (!tag || k.tagName === tag.toUpperCase()) && k.textContent.trim() === text)[0] ?? null;
}

export function findeAlle(pruefung) {
  return inhalt.alle(pruefung);
}
