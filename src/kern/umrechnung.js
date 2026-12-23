// Umgerechneter Preis (A-S9, UC7): Preis ausgedrückt in einer Bezugsgröße, die die Person selbst einstellt.
// Bezugsgröße = Einheit aus einem Katalog + Geldwert je Einheit (verfeinerte Domäne, Tab. 10.1).

import { zahl } from "./geld.js";

/**
 * Alle Bezugsgrößen, die gerade berechenbar sind.
 * kontext: { spielraum (Cent), tageBisStichtag, monatseinkommen (Cent) }
 */
export function bezugsgroessen(zustand, kontext = {}) {
  const s = zustand.einstellungen;
  const liste = [];
  if (s.stundenlohn > 0) {
    liste.push({ id: "stunden", name: "Arbeitsstunden", geldwert: s.stundenlohn });
    if (s.stundenProTag > 0) {
      liste.push({ id: "arbeitstage", name: "Arbeitstage", geldwert: Math.round(s.stundenlohn * s.stundenProTag) });
    }
  }
  if (kontext.monatseinkommen > 0) {
    liste.push({ id: "einkommen", name: "% deines Monatseinkommens", prozentVon: kontext.monatseinkommen });
  }
  if (kontext.spielraum > 0) {
    liste.push({ id: "spielraum", name: "% deines Spielraums", prozentVon: kontext.spielraum });
    if (kontext.tageBisStichtag > 0) {
      const jeTag = Math.floor(kontext.spielraum / kontext.tageBisStichtag);
      if (jeTag > 0) liste.push({ id: "spielraumtage", name: "Tage Spielraum", geldwert: jeTag });
    }
  }
  for (const b of s.bezugsgroessen || []) {
    if (b.geldwert > 0 && b.name) liste.push({ id: b.id, name: b.name, geldwert: b.geldwert, eigene: true });
  }
  return liste;
}

/** Rechnet einen Preis (Cent) in eine Bezugsgröße um. */
export function umrechnen(preis, bezugsgroesse) {
  if (bezugsgroesse.prozentVon) return (preis / bezugsgroesse.prozentVon) * 100;
  return preis / bezugsgroesse.geldwert;
}

/** Text wie „≈ 6,4 Arbeitsstunden“ oder „≈ 35 % deines Spielraums“. */
export function umrechnungText(preis, bezugsgroesse) {
  const wert = umrechnen(preis, bezugsgroesse);
  if (bezugsgroesse.prozentVon) return `≈ ${zahl(wert)} ${bezugsgroesse.name}`;
  return `≈ ${zahl(wert)} ${bezugsgroesse.name}`;
}
