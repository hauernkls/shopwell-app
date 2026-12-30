// Mitteilung vor Shopping-Apps über die iOS-App „Kurzbefehle“ (ADR-0002).
// Die Web-App schreibt den Stand über einen Kurzbefehl in eine Datei; eine Automation „App wird geöffnet“
// liest die Datei und zeigt sie als Mitteilung. Kein Server, keine Angaben verlassen das Gerät.

import { stichtag, spielraum, monatsplan } from "./budget.js";
import { deutschKurz, monatVon } from "./datum.js";
import { euro } from "./geld.js";
import { bezugsgroessen, umrechnungText } from "./umrechnung.js";

export const KURZBEFEHL_NAME = "ShopWell Stand";
export const DATEINAME = "shopwell-stand.txt";

/** Fertige Kurzbefehle als iCloud-Links (30.12.2026). Automationen lassen sich unter iOS nicht teilen;
 *  die Person legt nur den Auslöser „App wird geöffnet“ an und wählt einen dieser Kurzbefehle. */
export const KURZBEFEHL_LINKS = {
  stand: "https://www.icloud.com/shortcuts/11db58b565cb40228737eafdc5661e37",
  mitteilung: "https://www.icloud.com/shortcuts/111514fd18204fa59ca715a0bb8e4189",
  pause: "https://www.icloud.com/shortcuts/5dd2487f9648430a9591fb71d47a153e",
};
export const KURZBEFEHL_MITTEILUNG = "ShopWell Mitteilung";
export const KURZBEFEHL_PAUSE = "ShopWell Pause";
export const SPERRZEIT_DATEI = "shopwell-pause-zeit.txt";

/** Inhalt der Mitteilung ohne Zeitstempel (damit wir erkennen, ob sich etwas geändert hat). */
export function mitteilungsinhalt(zustand, heuteISO) {
  const bis = stichtag(zustand, heuteISO);
  const s = spielraum(zustand, bis, heuteISO);
  if (!s) return "Trag in ShopWell deinen Kontostand ein, dann steht hier dein Spielraum.";
  const teile = [];
  let satz = `Spielraum bis ${deutschKurz(bis)}: ${euro(s.spielraum)}`;
  const stunden = bezugsgroessen(zustand).find((b) => b.id === "stunden");
  if (stunden && s.spielraum > 0 && zustand.einstellungen.zeigeStunden !== false) satz += ` (${umrechnungText(s.spielraum, stunden)})`;
  teile.push(satz);

  const id = zustand.einstellungen.shoppingUmschlagId;
  const u = id && zustand.einstellungen.umschlagInMitteilung !== false && monatsplan(zustand, monatVon(heuteISO)).umschlaege.find((x) => x.id === id);
  if (u) teile.push(u.uebrig >= 0 ? `Umschlag ${u.name}: ${euro(u.uebrig)} übrig` : `Umschlag ${u.name}: ${euro(-u.uebrig)} über Plan`);

  const naechster = s.belastungPosten.find((p) => p.datum >= heuteISO);
  if (naechster) teile.push(`Nächste Fälligkeit ${deutschKurz(naechster.datum)}: ${euro(naechster.betrag)}`);
  const faellig = (zustand.bedenkzeiten || []).filter((b) => !b.beendetDurch && b.pruefTermin <= heuteISO).length;
  if (faellig) teile.push(`Merkliste: ${faellig} Bedenkzeit${faellig > 1 ? "en" : ""} vorbei`);
  return teile.join(" · ");
}

/** Vollständiger Text für die Datei, mit Zeitstempel. */
export function mitteilungstext(zustand, heuteISO, jetzt = new Date()) {
  const uhr = `${String(jetzt.getHours()).padStart(2, "0")}:${String(jetzt.getMinutes()).padStart(2, "0")}`;
  return `${mitteilungsinhalt(zustand, heuteISO)} · Stand ${deutschKurz(heuteISO)} ${uhr}`;
}

/**
 * Adresse, die den Kurzbefehl startet und danach zurück in die Web-App springt
 * (x-callback-url, Apple: Kurzbefehle-Benutzerhandbuch).
 */
export function uebertragungsUrl(text, basisUrl, name = KURZBEFEHL_NAME) {
  const rueck = `${basisUrl}#/blocker?ergebnis=`;
  const e = encodeURIComponent;
  return `shortcuts://x-callback-url/run-shortcut?name=${e(name)}&input=text&text=${e(text)}`
    + `&x-success=${e(rueck + "ok")}&x-cancel=${e(rueck + "abbruch")}&x-error=${e(rueck + "fehler")}`;
}

/** Ist der übertragene Stand veraltet? */
export function istVeraltet(zustand, heuteISO) {
  const k = zustand.einstellungen.kurzbefehl;
  if (!k.letzteUebertragung) return true;
  return k.letzterInhalt !== mitteilungsinhalt(zustand, heuteISO) || k.letzteUebertragung.slice(0, 10) !== heuteISO;
}
