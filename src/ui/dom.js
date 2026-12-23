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

/** Balken ohne Warnfarbe (CD8 niedrig, M-E8): zeigt nur den Anteil. */
export function balken(anteil, beschriftung) {
  const p = Math.max(0, Math.min(1, anteil || 0));
  return h("div", { class: "balken", role: "img", "aria-label": beschriftung },
    h("div", { class: `balken-fuell${anteil > 1 ? " ueber" : ""}`, style: `width:${Math.round(p * 100)}%` }));
}
