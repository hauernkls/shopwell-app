// CSV-Import von Kontoumsätzen. Jede Bank hat ein eigenes Format, darum:
// Trennzeichen erkennen, Kopfzeile suchen, Spalten über bekannte Namen zuordnen, Zuordnung in der Oberfläche änderbar.

import { zuISO } from "./datum.js";
import { leseBetrag } from "./geld.js";

/** Zerlegt CSV-Text in Zeilen und Felder (Anführungszeichen nach RFC 4180). */
export function zerlege(text, trenner = erkenneTrenner(text)) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const zeilen = [];
  let zeile = [];
  let feld = "";
  let inAnf = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inAnf) {
      if (c === '"') {
        if (text[i + 1] === '"') { feld += '"'; i++; } else inAnf = false;
      } else feld += c;
    } else if (c === '"') inAnf = true;
    else if (c === trenner) { zeile.push(feld); feld = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      zeile.push(feld); zeilen.push(zeile); zeile = []; feld = "";
    } else feld += c;
  }
  if (feld !== "" || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
  return { trenner, zeilen: zeilen.filter((z) => z.some((f) => f.trim() !== "")) };
}

/** Wählt das Trennzeichen, das außerhalb von Anführungszeichen am häufigsten vorkommt. Bei Gleichstand „;“. */
export function erkenneTrenner(text) {
  const probe = text.slice(0, 20000);
  const zaehler = { ";": 0, ",": 0, "\t": 0 };
  let inAnf = false;
  for (const c of probe) {
    if (c === '"') inAnf = !inAnf;
    else if (!inAnf && c in zaehler) zaehler[c]++;
  }
  return Object.entries(zaehler).sort((a, b) => b[1] - a[1] || (a[0] === ";" ? -1 : 1))[0][0];
}

export function normiere(text) {
  return String(text).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

// Bekannte Spaltennamen deutscher und englischsprachiger Banken (normiert).
const SPALTEN = {
  datum: ["buchungstag", "buchungsdatum", "datum", "date", "bookingdate", "buchung", "valuta", "valutadatum",
    "wertstellung", "wertstellungsdatum", "transaktionsdatum", "transactiondate", "starteddate", "completeddate"],
  betrag: ["betrag", "betrageur", "betragineur", "umsatz", "umsatzineur", "amount", "betragwaehrung"],
  soll: ["soll", "sollbetrag", "ausgang", "belastung", "debit", "abgang"],
  haben: ["haben", "habenbetrag", "eingang", "gutschrift", "credit", "zugang"],
  gegenpartei: ["empfaenger", "auftraggeber", "auftraggeberempfaenger", "empfaengerauftraggeber",
    "beguenstigterzahlungspflichtiger", "zahlungsempfaengerin", "zahlungsempfaenger", "zahlungspflichtigerin",
    "namezahlungsbeteiligter", "name", "payee", "gegenpartei", "counterparty", "auftraggeberbeguenstigter"],
  text: ["verwendungszweck", "vorgangverwendungszweck", "beschreibung", "description", "purpose", "umsatztext",
    "reference", "referenz", "buchungstext", "vorgang", "umsatzart"],
  saldo: ["saldo", "kontostand", "balance", "saldonachbuchung"],
};

/** Ordnet Spalten einer Kopfzeile zu. Ergebnis: { datum: 0, betrag: 3, ... } (Spaltennummern). */
export function erkenneSpalten(kopf) {
  const z = {};
  const n = kopf.map(normiere);
  const vergeben = new Set();
  // 1. genaue Treffer; gibt es mehrere, gewinnt der Name, der in der Liste weiter vorn steht
  //    (z. B. „Verwendungszweck“ vor „Buchungstext“).
  for (const [feld, namen] of Object.entries(SPALTEN)) {
    let bester = -1;
    n.forEach((name, i) => {
      const rang = namen.indexOf(name);
      if (rang >= 0 && !vergeben.has(i) && (bester < 0 || rang < namen.indexOf(n[bester]))) bester = i;
    });
    if (bester >= 0) { z[feld] = bester; vergeben.add(bester); }
  }
  // 2. Teiltreffer für übrige Spalten
  n.forEach((name, i) => {
    if (vergeben.has(i)) return;
    const setze = (feld) => { if (z[feld] === undefined) { z[feld] = i; vergeben.add(i); } };
    if (name.startsWith("betrag")) setze("betrag");
    else if (name.includes("verwendungszweck")) setze("text");
    else if (name.includes("empfaenger") || name.includes("auftraggeber") || name.includes("beguenstigt")) setze("gegenpartei");
    else if (name.includes("saldo")) setze("saldo");
    else if (name.includes("buchungstag") || name.includes("datum")) setze("datum");
  });
  return z;
}

/** Sucht die Kopfzeile in den ersten 30 Zeilen (manche Banken schreiben Kontodaten davor). −1, wenn keine passt. */
export function findeKopfzeile(zeilen) {
  for (let i = 0; i < Math.min(zeilen.length, 30); i++) {
    const z = erkenneSpalten(zeilen[i]);
    if (z.datum !== undefined && (z.betrag !== undefined || z.soll !== undefined || z.haben !== undefined)) return i;
  }
  return -1;
}

/** Liest ein Datum: 24.12.2026, 24.12.26, 2026-12-24 (auch mit Uhrzeit), 24/12/2026. */
export function leseDatum(text) {
  const s = String(text ?? "").trim();
  let j, m, t;
  let r = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?!\d)/);
  if (r) { t = +r[1]; m = +r[2]; j = +r[3]; if (j < 100) j += 2000; }
  else if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { j = +r[1]; m = +r[2]; t = +r[3]; }
  else if ((r = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { t = +r[1]; m = +r[2]; j = +r[3]; }
  else return null;
  if (m < 1 || m > 12 || t < 1 || t > 31) return null;
  const iso = zuISO(j, m, t);
  const d = new Date(Date.UTC(j, m - 1, t));
  return d.getUTCDate() === t ? iso : null;
}

const knapp = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 300);

/**
 * Wandelt die Zeilen nach der Kopfzeile in Umsätze um.
 * Betrag: Spalte „Betrag“ oder „Haben − Soll“. Ausgaben sind negativ.
 */
export function wandleUm(zeilen, kopfIndex, zuordnung) {
  const umsaetze = [];
  const fehler = [];
  for (let i = kopfIndex + 1; i < zeilen.length; i++) {
    const z = zeilen[i];
    const zelle = (feld) => (zuordnung[feld] === undefined || zuordnung[feld] === null ? "" : z[zuordnung[feld]] ?? "");
    const datum = leseDatum(zelle("datum"));
    let betrag = null;
    if (zuordnung.betrag !== undefined && zuordnung.betrag !== null) betrag = leseBetrag(zelle("betrag"));
    else {
      const soll = leseBetrag(zelle("soll"));
      const haben = leseBetrag(zelle("haben"));
      if (soll !== null || haben !== null) betrag = (haben ? Math.abs(haben) : 0) - (soll ? Math.abs(soll) : 0);
    }
    if (!datum || betrag === null) {
      fehler.push({ zeile: i + 1, grund: !datum ? "kein Datum erkannt" : "kein Betrag erkannt" });
      continue;
    }
    umsaetze.push({
      datum,
      betrag,
      gegenpartei: knapp(zelle("gegenpartei")),
      text: knapp(zelle("text")),
      saldo: zuordnung.saldo !== undefined && zuordnung.saldo !== null ? leseBetrag(zelle("saldo")) : null,
    });
  }
  return { umsaetze, fehler };
}

/** Schlüssel gegen doppelten Import derselben Buchung. */
export function schluessel(u) {
  return `${u.datum}|${u.betrag}|${normiere(`${u.gegenpartei} ${u.text}`).slice(0, 60)}`;
}

/**
 * Teilt neue Umsätze ein: neu, schon vorhanden (gleicher Schlüssel) oder möglicherweise doppelt
 * (von Hand erfasst, gleicher Betrag, höchstens 3 Tage Abstand).
 */
export function pruefeDoppelte(vorhandene, neue) {
  const schluesselSet = new Set(vorhandene.map((u) => u.schluessel || schluessel(u)));
  const vonHand = vorhandene.filter((u) => u.quelle === "hand");
  const ergebnis = { neu: [], doppelt: [], moeglich: [] };
  for (const u of neue) {
    const k = schluessel(u);
    if (schluesselSet.has(k)) { ergebnis.doppelt.push(u); continue; }
    const treffer = vonHand.find((h) => h.betrag === u.betrag && Math.abs(Date.parse(h.datum) - Date.parse(u.datum)) <= 3 * 86400000);
    if (treffer) ergebnis.moeglich.push({ ...u, schluessel: k, aehnlich: treffer.id });
    else ergebnis.neu.push({ ...u, schluessel: k });
    schluesselSet.add(k);
  }
  return ergebnis;
}

/**
 * Kontostand laut Datei: Saldo der neuesten Buchung.
 * Ist die Datei absteigend sortiert (neueste oben), zählt die erste Zeile mit dem neuesten Datum, sonst die letzte.
 */
export function saldoAusDatei(umsaetze) {
  const mitSaldo = umsaetze.filter((u) => u.saldo !== null && u.saldo !== undefined);
  if (!mitSaldo.length) return null;
  const absteigend = mitSaldo[0].datum >= mitSaldo[mitSaldo.length - 1].datum;
  const neuestes = mitSaldo.reduce((m, u) => (u.datum > m ? u.datum : m), mitSaldo[0].datum);
  const kandidaten = mitSaldo.filter((u) => u.datum === neuestes);
  const u = absteigend ? kandidaten[0] : kandidaten[kandidaten.length - 1];
  return { betrag: u.saldo, datum: u.datum };
}

/** Export der Umsätze als CSV (M-S2: offene Formate). */
export function alsCSV(umsaetze, umschlagName = () => "") {
  const feld = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
  const kopf = ["Datum", "Betrag", "Gegenpartei", "Verwendungszweck", "Umschlag", "Quelle"];
  const zeilen = umsaetze.map((u) => [u.datum, (u.betrag / 100).toFixed(2).replace(".", ","), u.gegenpartei, u.text,
    umschlagName(u.umschlagId), u.quelle].map(feld).join(";"));
  return [kopf.map(feld).join(";"), ...zeilen].join("\r\n");
}
