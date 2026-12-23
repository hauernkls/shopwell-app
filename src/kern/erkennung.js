// Vorschläge aus Umsätzen. Ein Vorschlag zählt erst, wenn die Person ihn bestätigt
// (Prüfstatus offen → bestätigt, DS-10 und E91). Nichts wird automatisch übernommen.

import { normiere } from "./csv.js";
import { termine, statusTermin } from "./faelligkeiten.js";
import { plusMonate, tageZwischen } from "./datum.js";

// Anbieter, die Ratenkauf oder „später bezahlen“ anbieten (nur zum Erkennen, keine Bewertung).
const RATEN_ANBIETER = ["klarna", "afterpay", "clearpay", "riverty", "ratepay", "scalapay", "easycredit",
  "consorsfinanz", "creditplus", "cofidis", "younited", "billie"];
const RATEN_WOERTER = ["rate", "raten", "teilzahlung", "finanzierung", "spaeterbezahlen", "paylater", "payin3",
  "in3raten", "ratenzahlung"];

const heuhaufen = (u) => normiere(`${u.gegenpartei} ${u.text}`);

/** Sieht der Umsatz nach einer Rate oder „später bezahlen“ aus? */
export function istMoeglicheRate(u) {
  if (u.betrag >= 0) return false;
  const h = heuhaufen(u);
  if (RATEN_ANBIETER.some((a) => h.includes(a))) return true;
  return h.includes("paypal") && RATEN_WOERTER.some((w) => h.includes(w));
}

/**
 * Passt ein Umsatz zu einem offenen anstehenden Betrag? Dann schlagen wir die Verknüpfung vor.
 * Kriterien: Betrag gleich (±2 %), Termin höchstens 10 Tage entfernt, und Gläubiger oder Bezeichnung im Text
 * oder Betrag auf den Cent gleich und höchstens 5 Tage entfernt.
 */
export function vorschlagVerknuepfung(zustand, u, refDatum) {
  if (u.betrag >= 0 || u.verknuepfung || u.vorschlagAbgelehnt) return null;
  const h = heuhaufen(u);
  const betrag = -u.betrag;
  const belegt = new Set(zustand.umsaetze.filter((x) => x.verknuepfung).map((x) => `${x.verknuepfung.verpflichtungId}|${x.verknuepfung.datum}`));
  let bester = null;
  for (const v of zustand.verpflichtungen) {
    if (!v.betrag || Math.abs(v.betrag - betrag) > Math.max(1, Math.round(v.betrag * 0.02))) continue;
    const woerter = `${v.glaeubiger || ""} ${v.bezeichnung || ""}`.split(/\s+/).map(normiere).filter((w) => w.length >= 3);
    const namePasst = woerter.some((w) => h.includes(w));
    for (const t of termine(v, plusMonate(u.datum, 1))) {
      const abstand = Math.abs(tageZwischen(t.datum, u.datum));
      if (belegt.has(`${v.id}|${t.datum}`) || v.status?.[t.datum]) continue;
      const passt = (namePasst && abstand <= 10) || (v.betrag === betrag && abstand <= 5);
      if (passt && (!bester || abstand < bester.abstand)) {
        bester = { verpflichtungId: v.id, datum: t.datum, abstand, bezeichnung: v.bezeichnung,
          war: statusTermin(v, t.datum, refDatum, zustand.umsaetze) };
      }
    }
  }
  return bester;
}

/** Regel „Text enthält … → Umschlag“. */
export function umschlagNachRegel(u, regeln) {
  const h = heuhaufen(u);
  const r = (regeln || []).find((x) => x.muster && h.includes(normiere(x.muster)));
  return r ? r.umschlagId : null;
}

/** Kurzer Name einer Gegenpartei für Regeln und Gruppen (erste zwei Wörter). */
export function kurzname(u) {
  const quelle = (u.gegenpartei || u.text || "").replace(/[^\p{L}\p{N} &.-]/gu, " ").trim();
  return quelle.split(/\s+/).slice(0, 2).join(" ");
}

/**
 * Wiederkehrende Abbuchungen (z. B. Abos, Handyvertrag), die noch keine Zahlungsverpflichtung sind:
 * gleiche Gegenpartei, mind. 2-mal, Betrag ±2 %, Abstand 25–35 Tage.
 */
export function wiederkehrendeVorschlaege(zustand) {
  const gruppen = new Map();
  for (const u of zustand.umsaetze) {
    if (u.betrag >= 0 || u.verknuepfung) continue;
    const name = kurzname(u);
    if (!name) continue;
    const k = normiere(name);
    if (!gruppen.has(k)) gruppen.set(k, { name, liste: [] });
    gruppen.get(k).liste.push(u);
  }
  const bekannt = zustand.verpflichtungen.map((v) => normiere(`${v.glaeubiger || ""}${v.bezeichnung || ""}`));
  const abgelehnt = new Set(zustand.einstellungen.abgelehnteAbos || []);
  const vorschlaege = [];
  for (const [k, g] of gruppen) {
    if (g.liste.length < 2 || abgelehnt.has(k) || bekannt.some((b) => b.includes(k) || (b && k.includes(b)))) continue;
    const l = g.liste.sort((a, b) => (a.datum < b.datum ? -1 : 1));
    const letzte = l[l.length - 1];
    const vorletzte = l[l.length - 2];
    const abstand = tageZwischen(vorletzte.datum, letzte.datum);
    const gleich = Math.abs(letzte.betrag - vorletzte.betrag) <= Math.max(1, Math.abs(letzte.betrag) * 0.02);
    if (gleich && abstand >= 25 && abstand <= 35) {
      vorschlaege.push({ schluessel: k, name: g.name, betrag: -letzte.betrag, naechste: plusMonate(letzte.datum, 1), anzahl: l.length });
    }
  }
  return vorschlaege;
}
