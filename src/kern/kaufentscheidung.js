// Kaufentscheidung, Bedenkzeit, Pause und Stand (verfeinerte Domäne, Master 10.2–10.4).
// - Eine Kaufentscheidung ist ein Moment; ihr Ergebnis ändert sich nie (kaufen, verzichten, aufschieben).
// - „aufschieben“ eröffnet genau eine Bedenkzeit (N3, C6). Am Ende steht eine neue Kaufentscheidung (N4, C7).
// - Jede Kaufentscheidung hält einen Stand fest: Spielraum und Gesamtbelastung zu diesem Zeitpunkt (Ä1, N6).
// - Eine Bedenkzeit verfällt 14 Tage nach dem Prüftermin ohne Kaufentscheidung; „verfallen“ ist kein Verzicht (Tab. 10.5).

import { plusTage, tageZwischen } from "./datum.js";
import { stichtag, spielraum } from "./budget.js";
import { neueId } from "./id.js";

export const VERFALL_TAGE = 14;

export const ERGEBNISSE = { kaufen: "gekauft", verzichten: "verzichtet", aufschieben: "aufgeschoben" };
export const ABSICHTEN = { kaufen: "Etwas Bestimmtes kaufen", stoebern: "Nur stöbern", verfolgen: "Bestellung verfolgen" };

/** Stand jetzt: Spielraum und Gesamtbelastung bis zum Stichtag (oder null ohne Kontostand). */
export function standJetzt(z, heuteISO) {
  const bis = stichtag(z, heuteISO);
  const s = spielraum(z, bis, heuteISO);
  return s ? { stichtag: bis, spielraum: s.spielraum, gesamtbelastung: s.gesamtbelastung } : null;
}

/** Zustand einer Bedenkzeit: laeuft → faellig (Prüftermin erreicht) → beendet | verfallen. */
export function zustandBedenkzeit(b, heuteISO) {
  if (b.beendetDurch) return "beendet";
  if (heuteISO > plusTage(b.pruefTermin, VERFALL_TAGE)) return "verfallen";
  if (heuteISO >= b.pruefTermin) return "faellig";
  return "laeuft";
}

/** Merkliste: alle Bedenkzeiten mit Zustand, fällige zuerst. */
export function merkliste(z, heuteISO) {
  const rang = { faellig: 0, laeuft: 1, beendet: 2, verfallen: 3 };
  return z.bedenkzeiten
    .map((b) => ({ ...b, zustand: zustandBedenkzeit(b, heuteISO), tageBis: tageZwischen(heuteISO, b.pruefTermin) }))
    .sort((a, b) => rang[a.zustand] - rang[b.zustand] || (a.pruefTermin < b.pruefTermin ? -1 : 1));
}

/**
 * Kaufentscheidung festhalten.
 * daten: { was, preis, bedarf: "wunsch"|"notwendig", ergebnis, zahlungsart?, pauseId?, bedenkzeitId?, pruefTermin? }
 * Gibt die neue Kaufentscheidung zurück.
 */
export function entscheide(z, daten, heuteISO, zeitpunkt) {
  const ke = {
    id: neueId(),
    zeitpunkt,
    datum: heuteISO,
    was: (daten.was || "").trim(),
    preis: daten.preis ?? null,
    bedarf: daten.bedarf === "notwendig" ? "notwendig" : "wunsch",
    zahlungsart: daten.zahlungsart || null,
    ergebnis: daten.ergebnis,
    pauseId: daten.pauseId || null,
    stand: standJetzt(z, heuteISO),
  };
  z.kaufentscheidungen.push(ke);

  // Kaufentscheidung am Ende einer Bedenkzeit (N4): selbe Sache, selber Bedarf (C7).
  if (daten.bedenkzeitId) {
    const b = z.bedenkzeiten.find((x) => x.id === daten.bedenkzeitId);
    if (b && !b.beendetDurch) { b.beendetDurch = ke.id; b.beendetAm = heuteISO; }
  }
  // „aufschieben“ eröffnet eine Bedenkzeit (N3, C6).
  if (ke.ergebnis === "aufschieben") {
    const b = {
      id: neueId(),
      eroeffnetVon: ke.id,
      was: ke.was,
      preis: ke.preis,
      bedarf: ke.bedarf,
      beginn: heuteISO,
      pruefTermin: daten.pruefTermin || plusTage(heuteISO, 3),
      begruendung: daten.begruendung || "",
      beendetDurch: null,
    };
    z.bedenkzeiten.push(b);
    ke.bedenkzeitId = b.id;
  }
  // Ausgang der Pause (C14)
  if (ke.pauseId) {
    const p = z.pausen.find((x) => x.id === ke.pauseId);
    if (p && ke.ergebnis === "aufschieben") p.ausgang = "aufgeschoben";
  }
  return ke;
}

/** Vermiedene Ausgaben: nur „verzichten“ bei einem Wunsch (Luxusbedürfnis), nie bei Notwendigem (E4, Ä-001). */
export function vermiedeneAusgaben(z) {
  const liste = z.kaufentscheidungen.filter((k) => k.ergebnis === "verzichten" && k.bedarf === "wunsch" && k.preis > 0);
  return { anzahl: liste.length, summe: liste.reduce((s, k) => s + k.preis, 0), liste };
}

/** Neue Pause anlegen (N1). app: Name der Shopping-App oder Website, leer bei Aufruf von Hand. */
export function neuePause(z, app, heuteISO, zeitpunkt) {
  const p = { id: neueId(), zeitpunkt, datum: heuteISO, app: (app || "").slice(0, 60), absicht: null, notiz: "", ausgang: null };
  z.pausen.push(p);
  return p;
}

/** Wie oft gab es heute eine Pause (für dieselbe App, wenn angegeben)? */
export function pausenHeute(z, heuteISO, app) {
  return z.pausen.filter((p) => p.datum === heuteISO && (!app || p.app === app)).length;
}
