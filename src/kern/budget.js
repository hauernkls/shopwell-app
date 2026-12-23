// Rechenkern: Kontostand, Gesamtbelastung, Spielraum und Umschläge.
// Fachregel (Kernglossar E13, E17, E50):
//   Spielraum = Kontostand + erwartetes Einkommen bis Stichtag − Gesamtbelastung bis Stichtag, ohne Kreditlinien.
//   Gesamtbelastung = alle noch nicht gezahlten anstehenden Beträge bis zum Stichtag.
// Der Spielraum darf negativ sein und wird ohne Wertung angezeigt.

import { istISO, monatsende, monatVon, plusMonate, tageZwischen, plusMonatKey } from "./datum.js";
import { termine, statusTermin } from "./faelligkeiten.js";

/**
 * Aktueller Kontostand: zuletzt eingetragener Kontostand plus alle Umsätze danach.
 * Referenzdatum: bis zu diesem Tag ist alles im Kontostand enthalten.
 */
export function referenz(zustand) {
  const k = zustand.einstellungen.kontostand;
  if (!k || k.betrag == null || !istISO(k.datum)) return null;
  const spaeter = zustand.umsaetze.filter((u) => u.datum > k.datum);
  const datum = spaeter.reduce((m, u) => (u.datum > m ? u.datum : m), k.datum);
  return {
    basisBetrag: k.betrag,
    basisDatum: k.datum,
    kontostand: k.betrag + spaeter.reduce((s, u) => s + u.betrag, 0),
    datum,
    umsaetzeSeitBasis: spaeter.length,
  };
}

/** Stichtag aus den Einstellungen; voreingestellt das Monatsende (18.5, J-S1 Nr. 1). */
export function stichtag(zustand, heuteISO) {
  const s = zustand.einstellungen.stichtag;
  if (s && istISO(s) && s >= heuteISO) return s;
  return monatsende(heuteISO);
}

/** Offene anstehende Beträge bis zum Stichtag, auch überfällige. */
export function offeneBetraege(zustand, refDatum, bis) {
  const posten = [];
  for (const v of zustand.verpflichtungen) {
    for (const t of termine(v, bis)) {
      if (statusTermin(v, t.datum, refDatum, zustand.umsaetze) === "offen") {
        posten.push({ ...t, id: v.id, bezeichnung: v.bezeichnung, glaeubiger: v.glaeubiger, art: v.art });
      }
    }
  }
  return posten.sort((a, b) => (a.datum < b.datum ? -1 : 1));
}

/** Erwartetes Einkommen nach dem Referenzdatum bis zum Stichtag. */
export function erwartetesEinkommen(zustand, refDatum, bis) {
  const posten = [];
  for (const e of zustand.einkommen) {
    for (const t of termine(e, bis)) {
      if (t.datum > refDatum) posten.push({ ...t, id: e.id, bezeichnung: e.bezeichnung });
    }
  }
  return posten.sort((a, b) => (a.datum < b.datum ? -1 : 1));
}

/**
 * Spielraum bis zum Stichtag mit Rechenweg (M-E4: erklärbar, nie nur eine Zahl).
 * Gibt null zurück, solange kein Kontostand eingetragen ist.
 */
export function spielraum(zustand, bis, heuteISO) {
  const ref = referenz(zustand);
  if (!ref) return null;
  const einkommenPosten = erwartetesEinkommen(zustand, ref.datum, bis);
  const belastungPosten = offeneBetraege(zustand, ref.datum, bis);
  const einkommen = einkommenPosten.reduce((s, p) => s + p.betrag, 0);
  const gesamtbelastung = belastungPosten.reduce((s, p) => s + p.betrag, 0);

  const hinweise = [];
  if (heuteISO && tageZwischen(ref.datum, heuteISO) > 7) {
    hinweise.push(`Dein Kontostand ist vom ${ref.datum.split("-").reverse().join(".")}. Stimmt er noch?`);
  }
  if (zustand.verpflichtungen.length === 0) hinweise.push("Du hast noch keine Zahlungsverpflichtungen eingetragen.");
  const ohneBetrag = zustand.verpflichtungen.filter((v) => !v.betrag);
  if (ohneBetrag.length) hinweise.push(`${ohneBetrag.length} Zahlungsverpflichtung(en) ohne Betrag zählen nicht mit.`);
  if (zustand.einkommen.length === 0) hinweise.push("Du hast kein erwartetes Einkommen eingetragen.");

  return {
    stichtag: bis,
    referenz: ref,
    einkommen,
    einkommenPosten,
    gesamtbelastung,
    belastungPosten,
    spielraum: ref.kontostand + einkommen - gesamtbelastung,
    hinweise,
  };
}

/** Umsätze eines Monats ("2026-12"). */
export function umsaetzeImMonat(zustand, monat) {
  return zustand.umsaetze.filter((u) => monatVon(u.datum) === monat);
}

/**
 * Monatsplan nach der Umschlagmethode (wie Goodbudget):
 * Einkommen im Monat − Zahlungsverpflichtungen im Monat − in Umschläge verteilt = noch nicht verteilt.
 * Je Umschlag: Planbetrag − Ausgaben = übrig.
 */
export function monatsplan(zustand, monat) {
  const anfang = `${monat}-01`;
  const ende = monatsende(anfang);
  const imMonat = (t) => t.datum >= anfang && t.datum <= ende;

  const einkommen = zustand.einkommen
    .flatMap((e) => termine(e, ende).filter(imMonat))
    .reduce((s, t) => s + t.betrag, 0);
  const verpflichtungen = zustand.verpflichtungen
    .flatMap((v) => termine(v, ende).filter(imMonat))
    .reduce((s, t) => s + t.betrag, 0);
  const verteilt = zustand.umschlaege.reduce((s, u) => s + (u.planbetrag || 0), 0);

  const umsaetze = umsaetzeImMonat(zustand, monat);
  const umschlaege = zustand.umschlaege.map((u) => {
    const eigene = umsaetze.filter((x) => x.umschlagId === u.id);
    const ausgegeben = -eigene.reduce((s, x) => s + x.betrag, 0);
    return { ...u, ausgegeben, uebrig: (u.planbetrag || 0) - ausgegeben, anzahl: eigene.length };
  });
  const ohne = umsaetze.filter((x) => x.betrag < 0 && !x.umschlagId && !x.verknuepfung);

  return {
    monat,
    einkommen,
    verpflichtungen,
    verteilt,
    nichtVerteilt: einkommen - verpflichtungen - verteilt,
    umschlaege,
    ohneUmschlag: { anzahl: ohne.length, summe: -ohne.reduce((s, x) => s + x.betrag, 0) },
    einnahmenIst: umsaetze.filter((x) => x.betrag > 0).reduce((s, x) => s + x.betrag, 0),
    ausgabenIst: -umsaetze.filter((x) => x.betrag < 0).reduce((s, x) => s + x.betrag, 0),
  };
}

/** Summe der anstehenden Beträge je Monat (geplant, unabhängig vom Zahlungsstatus). */
export function belastungJeMonat(verpflichtungen, abMonat, anzahl) {
  const liste = [];
  for (let i = 0; i < anzahl; i++) {
    const monat = plusMonatKey(abMonat, i);
    const anfang = `${monat}-01`;
    const ende = monatsende(anfang);
    const betrag = verpflichtungen
      .flatMap((v) => termine(v, ende).filter((t) => t.datum >= anfang))
      .reduce((s, t) => s + t.betrag, 0);
    liste.push({ monat, betrag });
  }
  return liste;
}

/**
 * „Kauf prüfen“ (A-S2): Spielraum vor und nach der Kaufentscheidung, Sofortzahlung und Ratenkauf nebeneinander.
 * eingabe: { preis, zahlungsart: "sofort" | "raten" | "ziel", rate, anzahl, rhythmus, erste, zieldatum }
 */
export function kaufPruefen(zustand, bis, heuteISO, eingabe) {
  const vorher = spielraum(zustand, bis, heuteISO);
  const preis = eingabe.preis || 0;
  const ergebnis = { vorher: vorher?.spielraum ?? null, preis };

  ergebnis.sofort = { nachher: vorher ? vorher.spielraum - preis : null };

  if (eingabe.rate > 0 && eingabe.anzahl > 0) {
    const plan = {
      id: "__kauf__",
      art: "ratenkauf",
      ersteFaelligkeit: istISO(eingabe.erste) ? eingabe.erste : plusMonate(heuteISO, 1),
      rhythmus: eingabe.rhythmus || "monatlich",
      anzahl: eingabe.anzahl,
      betrag: eingabe.rate,
    };
    const alle = termine(plan);
    const bisStichtag = alle.filter((t) => t.datum <= bis).reduce((s, t) => s + t.betrag, 0);
    const gesamt = alle.reduce((s, t) => s + t.betrag, 0);
    const abMonat = monatVon(heuteISO);
    const vorherMonate = belastungJeMonat(zustand.verpflichtungen, abMonat, 4);
    const nachherMonate = belastungJeMonat([...zustand.verpflichtungen, plan], abMonat, 4);
    ergebnis.raten = {
      plan,
      nachher: vorher ? vorher.spielraum - bisStichtag : null,
      bisStichtag,
      teilzahlungspreis: gesamt,
      mehrkosten: gesamt - preis,
      letzte: alle.length ? alle[alle.length - 1].datum : null,
      monate: vorherMonate.map((m, i) => ({ monat: m.monat, vorher: m.betrag, nachher: nachherMonate[i].betrag })),
    };
  }

  if (istISO(eingabe.zieldatum)) {
    ergebnis.ziel = {
      datum: eingabe.zieldatum,
      nachher: vorher ? vorher.spielraum - (eingabe.zieldatum <= bis ? preis : 0) : null,
      imZeitraum: eingabe.zieldatum <= bis,
    };
  }
  return ergebnis;
}
