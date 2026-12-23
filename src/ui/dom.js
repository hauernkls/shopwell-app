// Kleine Helfer für die Oberfläche. Texte aus Dateien (CSV) kommen nur über textContent ins Dokument,
// nie über innerHTML. So kann ein Verwendungszweck keinen Code einschleusen.

import { alsEingabe } from "../kern/geld.js";

/** Element bauen: h("button", { class: "knopf", onclick: fn }, "Text") */
export function h(tag, attrs = {}, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked" || k === "selected" || k === "disabled") el[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kind of kinder.flat(Infinity)) {
    if (kind === null || kind === undefined || kind === false) continue;
    el.append(typeof kind === "object" ? kind : document.createTextNode(String(kind)));
  }
  return el;
}

let zaehler = 0;
const neueFeldId = () => `f${++zaehler}`;

/** Karte mit Überschrift. */
export function karte(titel, ...inhalt) {
  return h("section", { class: "karte" }, titel ? h("h2", {}, titel) : null, ...inhalt);
}

/**
 * Formularfeld mit Beschriftung. Gibt { el, eingabe } zurück.
 * art: "text" | "betrag" | "datum" | "zahl" | "auswahl" | "haken"
 */
export function feld({ label, art = "text", wert, optionen, hilfe, pflicht, platzhalter, min, schritt }) {
  const id = neueFeldId();
  let eingabe;
  if (art === "auswahl") {
    eingabe = h("select", { id }, ...Object.entries(optionen).map(([w, t]) => h("option", { value: w, selected: String(wert ?? "") === w }, t)));
    eingabe.value = String(wert ?? "");
  } else if (art === "haken") {
    eingabe = h("input", { id, type: "checkbox", checked: !!wert });
    return { el: h("label", { class: "haken", for: id }, eingabe, " ", label), eingabe };
  } else {
    const typ = { betrag: "text", datum: "date", zahl: "number", text: "text" }[art] || "text";
    eingabe = h("input", {
      id, type: typ, required: pflicht, placeholder: platzhalter, min, step: schritt,
      inputmode: art === "betrag" ? "decimal" : art === "zahl" ? "numeric" : null,
      autocomplete: "off",
      value: art === "betrag" ? alsEingabe(wert) : wert ?? "",
    });
  }
  const hilfeEl = hilfe ? h("small", { class: "hilfe" }, hilfe) : null;
  return { el: h("div", { class: "feld" }, h("label", { for: id }, label), eingabe, hilfeEl), eingabe };
}

export function knopf(text, onclick, klasse = "") {
  return h("button", { type: "button", class: `knopf ${klasse}`.trim(), onclick }, text);
}

/** Datei zum Speichern anbieten (Export, Sicherung, Kalender). */
export function herunterladen(dateiname, inhalt, typ) {
  const blob = new Blob([inhalt], { type: typ });
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: dateiname });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Datei als Text lesen. Viele Banken liefern Windows-1252 statt UTF-8. */
export async function leseDatei(datei) {
  const puffer = await datei.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(puffer);
  } catch {
    return new TextDecoder("windows-1252").decode(puffer);
  }
}

export function istIPhone() {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Balken ohne Warnfarbe (CD8 niedrig, M-E8): zeigt nur den Anteil. Orange nur für den Shopping-Umschlag. */
export function balken(anteil, beschriftung, orange = false) {
  const p = Math.max(0, Math.min(1, anteil || 0));
  return h("div", { class: "balken", role: "img", "aria-label": beschriftung },
    h("div", { class: `balken-fuell${orange ? " orange" : ""}`, style: `width:${Math.round(p * 100)}%` }));
}

const SVG = "http://www.w3.org/2000/svg";
function s(tag, attrs) {
  const el = document.createElementNS ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/**
 * Das ShopWell-Maskottchen aus den Pitch-Wireframes: orangefarbener Kreis mit Augen, Wangen und Füßen.
 * klein = nur Gesicht (Avatar oben rechts). zaehler = Zahl im schwarzen Kreis (Pausen heute).
 */
export function maskottchen(groesse = 160, { klein = false, zaehler = null, label = "ShopWell-Maskottchen" } = {}) {
  const svg = s("svg", { viewBox: klein ? "0 0 100 100" : "0 0 100 112", width: groesse, height: klein ? groesse : Math.round(groesse * 1.12), role: "img", "aria-label": label });
  if (!klein) {
    svg.append(s("ellipse", { cx: 36, cy: 101, rx: 9, ry: 6, fill: "#ff8a4c", stroke: "#23272b", "stroke-width": 2.5 }),
      s("ellipse", { cx: 64, cy: 101, rx: 9, ry: 6, fill: "#ff8a4c", stroke: "#23272b", "stroke-width": 2.5 }));
  }
  svg.append(s("circle", { cx: 50, cy: 50, r: klein ? 44 : 46, fill: "#ff8a4c", stroke: "#23272b", "stroke-width": klein ? 6 : 2.5 }));
  if (klein) {
    svg.append(s("rect", { x: 31, y: 35, width: 11, height: 19, rx: 5.5, fill: "#23272b" }), s("rect", { x: 58, y: 35, width: 11, height: 19, rx: 5.5, fill: "#23272b" }));
  } else {
    svg.append(s("rect", { x: 34, y: 30, width: 8, height: 26, rx: 4, fill: "#23272b" }), s("rect", { x: 58, y: 30, width: 8, height: 26, rx: 4, fill: "#23272b" }),
      s("circle", { cx: 28, cy: 63, r: 5, fill: "#ffb995" }), s("circle", { cx: 72, cy: 63, r: 5, fill: "#ffb995" }));
  }
  const huelle = h("span", { class: "maskottchen" }, svg);
  if (zaehler) huelle.append(h("span", { class: "zaehler", "aria-label": `${zaehler}. Pause heute` }, String(zaehler)));
  return huelle;
}

/** Schalter wie unter iOS. */
export function schalter(label, an, beiAenderung) {
  const eingabe = h("input", { type: "checkbox", role: "switch", checked: !!an, "aria-label": label, onchange: (e) => beiAenderung(e.target.checked) });
  return h("label", { class: "schalter-zeile" }, h("span", {}, label), h("span", { class: "schalter" }, eingabe, h("span", {})));
}

/** Runder Avatar mit Anfangsbuchstaben. */
export function avatar(text, pfirsich = false) {
  const b = String(text || "?").trim().charAt(0).toUpperCase() || "?";
  return h("span", { class: `avatar${pfirsich ? " pfirsich" : ""}`, "aria-hidden": "true" }, b);
}

/** Kopf einer Unterseite mit Zurück-Link. */
export function unterkopf(titel, zurueckHref = "#/", zurueckText = "Übersicht") {
  return h("div", {}, h("a", { class: "zurueck", href: zurueckHref }, `‹ ${zurueckText}`),
    h("div", { class: "seitenkopf" }, h("h1", {}, titel)));
}

/** Abschnitt mit Serifen-Überschrift und Link rechts (wie „Nächste Raten · Alle“). */
export function abschnitt(titel, rechts, ...inhalt) {
  return h("section", { class: "abschnitt" }, h("div", { class: "abschnitt-kopf" }, h("h2", {}, titel), rechts || null), ...inhalt);
}
