// Fälligkeiten: Aus einer Zahlungsverpflichtung (oder einem Einkommen) entstehen anstehende Beträge.
// Begriffe nach dem Kernglossar: Zahlungsverpflichtung, anstehender Betrag, Rate, Fälligkeit.

import { istISO, plusTage, plusMonate } from "./datum.js";

export const RHYTHMEN = {
  einmalig: "einmalig",
  woechentlich: "wöchentlich",
  zweiwoechentlich: "alle 2 Wochen",
  monatlich: "monatlich",
  vierteljaehrlich: "vierteljährlich",
  jaehrlich: "jährlich",
};

export const ARTEN = {
  ratenkauf: "Ratenkauf",
  zielkauf: "Später bezahlen (Zielkauf)",
  kredit: "Kredit",
  wiederkehrend: "Wiederkehrend (Miete, Abo, Vertrag)",
  einmalig: "Einmalig (Rechnung)",
};

/** Befristet = hat eine bekannte letzte Rate. Wiederkehrende laufen, bis sie enden. */
export function istBefristet(v) {
  return v.art !== "wiederkehrend";
}

function terminNr(start, rhythmus, i) {
  switch (rhythmus) {
    case "woechentlich": return plusTage(start, 7 * i);
    case "zweiwoechentlich": return plusTage(start, 14 * i);
    case "vierteljaehrlich": return plusMonate(start, 3 * i);
    case "jaehrlich": return plusMonate(start, 12 * i);
    case "einmalig": return start;
    case "monatlich":
    default: return plusMonate(start, i);
  }
}

/** Wie viele Termine hat der Eintrag? null = unbegrenzt (bis zum Ende). */
export function anzahlTermine(eintrag) {
  if (eintrag.rhythmus === "einmalig" || eintrag.art === "zielkauf" || eintrag.art === "einmalig") return 1;
  if (eintrag.anzahl > 0) return eintrag.anzahl;
  return null;
}

/**
 * Alle Termine eines Eintrags bis einschließlich `bis`.
 * Eintrag: { ersteFaelligkeit, rhythmus, anzahl?, ende?, betrag }
 */
export function termine(eintrag, bis = "9999-12-31") {
  const liste = [];
  if (!istISO(eintrag.ersteFaelligkeit)) return liste;
  const max = anzahlTermine(eintrag) ?? 1200;
  const rhythmus = max === 1 ? "einmalig" : eintrag.rhythmus;
  for (let i = 0; i < max; i++) {
    const datum = terminNr(eintrag.ersteFaelligkeit, rhythmus, i);
    if (datum > bis) break;
    if (eintrag.ende && datum > eintrag.ende) break;
    liste.push({ datum, betrag: eintrag.betrag ?? 0, nr: i + 1 });
  }
  return liste;
}

/**
 * Ist ein anstehender Betrag gezahlt?
 * 1. Was die Person selbst gesetzt hat, gilt immer.
 * 2. Ein bestätigter Umsatz, der mit dem Termin verknüpft ist, zählt als Zahlung.
 * 3. Sonst gilt: Termine bis zum Referenzdatum (Datum des Kontostands oder letzter Umsatz) sind im Kontostand
 *    schon enthalten, also gezahlt. Spätere sind offen. (Annahme, siehe docs/spezifikation-prototyp.md)
 */
export function statusTermin(v, datum, referenzDatum, umsaetze = []) {
  const manuell = v.status?.[datum];
  if (manuell === "gezahlt" || manuell === "offen") return manuell;
  if (umsaetze.some((u) => u.verknuepfung?.verpflichtungId === v.id && u.verknuepfung.datum === datum)) return "gezahlt";
  return referenzDatum && datum <= referenzDatum ? "gezahlt" : "offen";
}

/** Übersicht eines Ratenplans oder einer wiederkehrenden Zahlungsverpflichtung. */
export function ratenUebersicht(v, referenzDatum, umsaetze, heuteISO, horizont = "9999-12-31") {
  const befristet = anzahlTermine(v) !== null || !!v.ende;
  const bis = befristet ? "9999-12-31" : horizont;
  const liste = termine(v, bis).map((t) => ({ ...t, status: statusTermin(v, t.datum, referenzDatum, umsaetze) }));
  const offen = liste.filter((t) => t.status === "offen");
  const gezahlt = liste.filter((t) => t.status === "gezahlt");
  const naechste = offen.find((t) => t.datum >= heuteISO) ?? offen[0] ?? null;
  const ueberfaellig = offen.filter((t) => t.datum < heuteISO);
  return {
    befristet,
    termine: liste,
    anzahl: befristet ? liste.length : null,
    gezahltAnzahl: gezahlt.length,
    offenAnzahl: offen.length,
    restbetrag: befristet ? offen.reduce((s, t) => s + t.betrag, 0) : null,
    teilzahlungspreis: befristet ? liste.reduce((s, t) => s + t.betrag, 0) : null,
    naechste,
    ueberfaellig,
    letzte: befristet && liste.length ? liste[liste.length - 1].datum : null,
    beendet: befristet && offen.length === 0,
  };
}

/** Durchschnittlicher Betrag je Monat (für wiederkehrende Zahlungsverpflichtungen). */
export function jeMonat(eintrag) {
  const b = eintrag.betrag ?? 0;
  switch (eintrag.rhythmus) {
    case "woechentlich": return Math.round((b * 52) / 12);
    case "zweiwoechentlich": return Math.round((b * 26) / 12);
    case "vierteljaehrlich": return Math.round(b / 3);
    case "jaehrlich": return Math.round(b / 12);
    case "einmalig": return 0;
    default: return b;
  }
}
