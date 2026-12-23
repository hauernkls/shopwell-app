import { test, gleich, wahr } from "./werkzeug.mjs";
import { plusMonate, plusTage, monatsende, tageZwischen, deutsch } from "../src/kern/datum.js";
import { leseBetrag, euro, alsEingabe } from "../src/kern/geld.js";
import { termine, statusTermin, ratenUebersicht, jeMonat } from "../src/kern/faelligkeiten.js";
import { referenz, spielraum, monatsplan, kaufPruefen, stichtag } from "../src/kern/budget.js";
import { bezugsgroessen, umrechnen } from "../src/kern/umrechnung.js";
import { zerlege, findeKopfzeile, erkenneSpalten, wandleUm, leseDatum, pruefeDoppelte, saldoAusDatei } from "../src/kern/csv.js";
import { istMoeglicheRate, vorschlagVerknuepfung, wiederkehrendeVorschlaege, umschlagNachRegel } from "../src/kern/erkennung.js";
import { erzeugeICS } from "../src/kern/ics.js";
import { mitteilungstext, uebertragungsUrl, istVeraltet, mitteilungsinhalt } from "../src/kern/kurzbefehl.js";
import { leererZustand, beispielZustand, migriere } from "../src/kern/zustand.js";

// ---------- Datum ----------
test("Monat addieren kappt am Monatsende", () => {
  gleich(plusMonate("2026-01-31", 1), "2026-02-28");
  gleich(plusMonate("2028-01-31", 1), "2028-02-29");
  gleich(plusMonate("2026-12-15", 1), "2027-01-15");
  gleich(plusMonate("2026-03-31", -1), "2026-02-28");
});
test("Tage und Monatsende", () => {
  gleich(plusTage("2026-12-30", 3), "2027-01-02");
  gleich(monatsende("2026-02-10"), "2026-02-28");
  gleich(tageZwischen("2026-12-23", "2026-12-31"), 8);
  gleich(deutsch("2026-12-03"), "03.12.2026");
});

// ---------- Geld ----------
test("Beträge in deutscher und englischer Schreibweise", () => {
  gleich(leseBetrag("1.234,56"), 123456);
  gleich(leseBetrag("-12,50"), -1250);
  gleich(leseBetrag("12.50"), 1250);
  gleich(leseBetrag("1,234.56"), 123456);
  gleich(leseBetrag("12,50 €"), 1250);
  gleich(leseBetrag("12,50-"), -1250);
  gleich(leseBetrag("1.234"), 123400);
  gleich(leseBetrag("7"), 700);
  gleich(leseBetrag("0,5"), 50);
  gleich(leseBetrag(""), null);
  gleich(leseBetrag("abc"), null);
  gleich(leseBetrag("−3,00"), -300);
});
test("Euro-Anzeige und Eingabetext", () => {
  wahr(euro(14250).includes("142,50"), euro(14250));
  gleich(alsEingabe(14250), "142,50");
  gleich(alsEingabe(-5), "-0,05");
});

// ---------- Fälligkeiten ----------
const kopfhoerer = { id: "k", art: "ratenkauf", betrag: 3325, rhythmus: "monatlich", ersteFaelligkeit: "2026-10-31", anzahl: 6, status: {} };

test("Ratenplan erzeugt alle Raten, Monatsende gekappt", () => {
  const t = termine(kopfhoerer);
  gleich(t.length, 6);
  gleich(t.map((x) => x.datum), ["2026-10-31", "2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31"]);
});
test("Zielkauf hat genau einen Termin", () => {
  gleich(termine({ art: "zielkauf", betrag: 8990, rhythmus: "monatlich", ersteFaelligkeit: "2027-01-04" }).length, 1);
});
test("Wiederkehrend endet am Stichtag oder Ende", () => {
  const abo = { art: "wiederkehrend", betrag: 1399, rhythmus: "monatlich", ersteFaelligkeit: "2026-01-20" };
  gleich(termine(abo, "2026-04-30").length, 4);
  gleich(termine({ ...abo, ende: "2026-02-28" }, "2026-12-31").length, 2);
  gleich(termine({ ...abo, rhythmus: "zweiwoechentlich" }, "2026-02-17").map((x) => x.datum), ["2026-01-20", "2026-02-03", "2026-02-17"]);
});
test("Status: manuell vor Umsatz vor Referenzdatum", () => {
  gleich(statusTermin(kopfhoerer, "2026-11-30", "2026-12-22"), "gezahlt");
  gleich(statusTermin(kopfhoerer, "2026-12-31", "2026-12-22"), "offen");
  gleich(statusTermin({ ...kopfhoerer, status: { "2026-11-30": "offen" } }, "2026-11-30", "2026-12-22"), "offen");
  const u = [{ verknuepfung: { verpflichtungId: "k", datum: "2026-12-31" } }];
  gleich(statusTermin(kopfhoerer, "2026-12-31", "2026-12-22", u), "gezahlt");
});
test("Ratenübersicht: Restbetrag, Teilzahlungspreis, nächste Rate", () => {
  const r = ratenUebersicht(kopfhoerer, "2026-12-22", [], "2026-12-23");
  gleich(r.gezahltAnzahl, 2);
  gleich(r.offenAnzahl, 4);
  gleich(r.restbetrag, 4 * 3325);
  gleich(r.teilzahlungspreis, 6 * 3325);
  gleich(r.naechste.datum, "2026-12-31");
  gleich(r.letzte, "2027-03-31");
});
test("Betrag je Monat", () => {
  gleich(jeMonat({ betrag: 12000, rhythmus: "jaehrlich" }), 1000);
  gleich(jeMonat({ betrag: 1000, rhythmus: "woechentlich" }), 4333);
});

// ---------- Spielraum ----------
function grundzustand() {
  const z = leererZustand();
  z.einstellungen.kontostand = { betrag: 64000, datum: "2026-12-22" };
  z.einkommen.push({ id: "e", bezeichnung: "Job", betrag: 115000, rhythmus: "monatlich", ersteFaelligkeit: "2026-10-01" });
  z.verpflichtungen.push(
    { id: "m", art: "wiederkehrend", bezeichnung: "Miete", betrag: 42000, rhythmus: "monatlich", ersteFaelligkeit: "2026-10-01", status: {} },
    { ...kopfhoerer },
    { id: "j", art: "zielkauf", bezeichnung: "Jacke", glaeubiger: "Klarna", betrag: 8990, rhythmus: "einmalig", ersteFaelligkeit: "2027-01-04", status: {} },
  );
  return z;
}

test("Spielraum = Kontostand + Einkommen − Gesamtbelastung bis Stichtag", () => {
  const z = grundzustand();
  const s = spielraum(z, "2026-12-31", "2026-12-23");
  gleich(s.einkommen, 0, "kein Einkommen bis 31.12.");
  gleich(s.gesamtbelastung, 3325, "nur Rate 31.12.");
  gleich(s.spielraum, 64000 - 3325);
  const s2 = spielraum(z, "2027-01-31", "2026-12-23");
  gleich(s2.einkommen, 115000);
  gleich(s2.gesamtbelastung, 3325 + 42000 + 8990 + 3325);
  gleich(s2.spielraum, 64000 + 115000 - (3325 + 42000 + 8990 + 3325));
});
test("Spielraum darf negativ sein", () => {
  const z = grundzustand();
  z.einstellungen.kontostand.betrag = 1000;
  wahr(spielraum(z, "2026-12-31", "2026-12-23").spielraum < 0);
});
test("Ohne Kontostand kein Spielraum", () => {
  gleich(spielraum(leererZustand(), "2026-12-31", "2026-12-23"), null);
});
test("Umsätze nach dem Kontostand ändern Kontostand und Referenzdatum", () => {
  const z = grundzustand();
  z.umsaetze.push({ id: "u1", datum: "2026-12-23", betrag: -2000, gegenpartei: "REWE", text: "" });
  const r = referenz(z);
  gleich(r.kontostand, 62000);
  gleich(r.datum, "2026-12-23");
});
test("Überfällige offene Rate zählt in die Gesamtbelastung", () => {
  const z = grundzustand();
  z.verpflichtungen[1].status = { "2026-11-30": "offen" };
  gleich(spielraum(z, "2026-12-31", "2026-12-23").gesamtbelastung, 3325 * 2);
});
test("Stichtag: Monatsende als Voreinstellung, vergangene Stichtage verfallen", () => {
  const z = leererZustand();
  gleich(stichtag(z, "2026-12-23"), "2026-12-31");
  z.einstellungen.stichtag = "2027-01-15";
  gleich(stichtag(z, "2026-12-23"), "2027-01-15");
  z.einstellungen.stichtag = "2026-12-01";
  gleich(stichtag(z, "2026-12-23"), "2026-12-31");
});

// ---------- Umschläge ----------
test("Monatsplan nach der Umschlagmethode", () => {
  const z = grundzustand();
  z.umschlaege.push({ id: "s", name: "Shopping", planbetrag: 6000 }, { id: "l", name: "Lebensmittel", planbetrag: 20000 });
  z.umsaetze.push(
    { id: "1", datum: "2026-12-10", betrag: -4995, umschlagId: "s" },
    { id: "2", datum: "2026-12-11", betrag: 1000, umschlagId: "s" }, // Rückerstattung
    { id: "3", datum: "2026-12-12", betrag: -500 },
    { id: "4", datum: "2026-11-30", betrag: -9999, umschlagId: "s" },
  );
  const p = monatsplan(z, "2026-12");
  gleich(p.einkommen, 115000);
  gleich(p.verpflichtungen, 42000 + 3325);
  gleich(p.verteilt, 26000);
  gleich(p.nichtVerteilt, 115000 - 45325 - 26000);
  const s = p.umschlaege.find((u) => u.id === "s");
  gleich(s.ausgegeben, 3995);
  gleich(s.uebrig, 2005);
  gleich(p.ohneUmschlag, { anzahl: 1, summe: 500 });
});

// ---------- Kauf prüfen ----------
test("Kauf prüfen: Sofortzahlung und Ratenkauf nebeneinander", () => {
  const z = grundzustand();
  const k = kaufPruefen(z, "2026-12-31", "2026-12-23", { preis: 12000, rate: 3000, anzahl: 4, rhythmus: "monatlich", erste: "2026-12-30" });
  gleich(k.vorher, 64000 - 3325);
  gleich(k.sofort.nachher, 64000 - 3325 - 12000);
  gleich(k.raten.bisStichtag, 3000);
  gleich(k.raten.nachher, 64000 - 3325 - 3000);
  gleich(k.raten.teilzahlungspreis, 12000);
  gleich(k.raten.mehrkosten, 0);
  gleich(k.raten.letzte, "2027-03-30");
  gleich(k.raten.monate[1].nachher - k.raten.monate[1].vorher, 3000);
});

// ---------- Umrechnung ----------
test("Umrechnung in Arbeitsstunden, Prozent und eigene Einheit", () => {
  const z = leererZustand();
  z.einstellungen.stundenlohn = 1400;
  z.einstellungen.bezugsgroessen = [{ id: "k", name: "Kinoabende", geldwert: 1150 }];
  const b = bezugsgroessen(z, { spielraum: 60000, tageBisStichtag: 10, monatseinkommen: 115000 });
  const nach = (id) => b.find((x) => x.id === id);
  gleich(umrechnen(7000, nach("stunden")), 5);
  gleich(umrechnen(11200, nach("arbeitstage")), 1);
  gleich(umrechnen(6000, nach("spielraum")), 10);
  gleich(umrechnen(6000, nach("spielraumtage")), 1);
  gleich(umrechnen(2300, nach("k")), 2);
  wahr(!bezugsgroessen(leererZustand()).length, "ohne Einstellungen keine Bezugsgröße");
});

// ---------- CSV ----------
const SPARKASSE = `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Beguenstigter/Zahlungspflichtiger";"Betrag";"Waehrung"
"DE00";"22.12.26";"22.12.26";"LASTSCHRIFT";"Rate 2 von 6";"Klarna";"-33,25";"EUR"
"DE00";"20.12.26";"20.12.26";"KARTENZAHLUNG";"REWE SAGT DANKE";"REWE Markt";"-1.234,50";"EUR"
"DE00";"01.12.26";"01.12.26";"GUTSCHRIFT";"Lohn Dezember";"Firma GmbH";"1.150,00";"EUR"`;

test("CSV Sparkasse: Trennzeichen, Kopfzeile, Spalten, Beträge", () => {
  const { trenner, zeilen } = zerlege(SPARKASSE);
  gleich(trenner, ";");
  const k = findeKopfzeile(zeilen);
  gleich(k, 0);
  const z = erkenneSpalten(zeilen[k]);
  gleich([z.datum, z.text, z.gegenpartei, z.betrag], [1, 4, 5, 6], "Verwendungszweck vor Buchungstext");
  const { umsaetze, fehler } = wandleUm(zeilen, k, z);
  gleich(fehler.length, 0);
  gleich(umsaetze.map((u) => u.betrag), [-3325, -123450, 115000]);
  gleich(umsaetze[0].datum, "2026-12-22");
});

const VORSPANN = `Kontonummer:;DE00 1234;
Zeitraum:;01.12.2026 - 22.12.2026;

Buchungsdatum,Wertstellung,Empfänger,Verwendungszweck,Soll,Haben,Saldo
2026-12-22,2026-12-22,"Streaming, Inc.",Abo,13.99,,512.30
2026-12-21,2026-12-21,Arbeitgeber,Lohn,,1150.00,526.29`;

test("CSV mit Vorspann, Komma als Trenner, Soll/Haben und Saldo", () => {
  const { trenner, zeilen } = zerlege(VORSPANN);
  gleich(trenner, ",");
  const k = findeKopfzeile(zeilen);
  gleich(k, 2);
  const z = erkenneSpalten(zeilen[k]);
  const { umsaetze } = wandleUm(zeilen, k, z);
  gleich(umsaetze.map((u) => u.betrag), [-1399, 115000]);
  gleich(umsaetze[0].gegenpartei, "Streaming, Inc.");
  gleich(saldoAusDatei(umsaetze), { betrag: 51230, datum: "2026-12-22" });
});
test("Datumsformate", () => {
  gleich(leseDatum("24.12.2026"), "2026-12-24");
  gleich(leseDatum("2026-12-24T10:00:00"), "2026-12-24");
  gleich(leseDatum("24/12/2026"), "2026-12-24");
  gleich(leseDatum("31.02.2026"), null);
  gleich(leseDatum("Saldo"), null);
});
test("Doppelte Umsätze erkennen", () => {
  const alt = [{ id: "h", datum: "2026-12-20", betrag: -4995, gegenpartei: "Zalando", text: "", quelle: "hand" },
    { id: "c", datum: "2026-12-18", betrag: -1000, gegenpartei: "A", text: "B", quelle: "csv" }];
  const neu = [{ datum: "2026-12-18", betrag: -1000, gegenpartei: "A", text: "B" },
    { datum: "2026-12-21", betrag: -4995, gegenpartei: "ZALANDO SE", text: "" },
    { datum: "2026-12-22", betrag: -700, gegenpartei: "Bäcker", text: "" }];
  const r = pruefeDoppelte(alt, neu);
  gleich([r.neu.length, r.doppelt.length, r.moeglich.length], [1, 1, 1]);
});

// ---------- Erkennung ----------
test("Mögliche Rate erkennen", () => {
  wahr(istMoeglicheRate({ betrag: -3325, gegenpartei: "Klarna", text: "" }));
  wahr(istMoeglicheRate({ betrag: -3325, gegenpartei: "PayPal", text: "Ratenzahlung" }));
  wahr(!istMoeglicheRate({ betrag: -3325, gegenpartei: "PayPal", text: "Kauf bei Shop" }));
  wahr(!istMoeglicheRate({ betrag: 3325, gegenpartei: "Klarna", text: "" }));
});
test("Umsatz mit offener Rate verknüpfen", () => {
  const z = grundzustand();
  const u = { id: "x", datum: "2026-12-30", betrag: -3325, gegenpartei: "Klarna", text: "Rate 3 von 6" };
  z.umsaetze.push(u);
  const v = vorschlagVerknuepfung(z, u, "2026-12-22");
  gleich([v.verpflichtungId, v.datum], ["k", "2026-12-31"]);
  gleich(vorschlagVerknuepfung(z, { ...u, betrag: -5000 }, "2026-12-22"), null);
});
test("Wiederkehrende Abbuchung als Vorschlag", () => {
  const z = leererZustand();
  z.umsaetze.push(
    { id: "1", datum: "2026-10-20", betrag: -1399, gegenpartei: "Streamingdienst X", text: "" },
    { id: "2", datum: "2026-11-20", betrag: -1399, gegenpartei: "Streamingdienst X", text: "" },
    { id: "3", datum: "2026-12-02", betrag: -500, gegenpartei: "Bäcker", text: "" },
  );
  const v = wiederkehrendeVorschlaege(z);
  gleich(v.length, 1);
  gleich([v[0].betrag, v[0].naechste], [1399, "2026-12-20"]);
});
test("Regel für Umschläge", () => {
  gleich(umschlagNachRegel({ gegenpartei: "REWE Markt GmbH", text: "" }, [{ muster: "rewe", umschlagId: "l" }]), "l");
  gleich(umschlagNachRegel({ gegenpartei: "Aldi", text: "" }, [{ muster: "rewe", umschlagId: "l" }]), null);
});

// ---------- Kalender ----------
test("iCalendar-Datei mit Erinnerung, Sonderzeichen maskiert", () => {
  const ics = erzeugeICS([{ uid: "a", datum: "2026-12-31", titel: "ShopWell: Rate fällig; Kopfhörer, Klarna" }], new Date(Date.UTC(2026, 11, 23, 12)));
  wahr(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  wahr(ics.includes("DTSTART;VALUE=DATE:20261231"));
  wahr(ics.includes("DTEND;VALUE=DATE:20270101"));
  wahr(ics.includes("Rate fällig\\; Kopfhörer\\, Klarna"));
  wahr(ics.includes("TRIGGER:-PT15H"));
  wahr(ics.includes("DTSTAMP:20261223T120000Z"));
});

// ---------- Kurzbefehl ----------
test("Mitteilungstext mit Spielraum, Umschlag und nächster Fälligkeit", () => {
  const z = grundzustand();
  z.einstellungen.stundenlohn = 1400;
  z.umschlaege.push({ id: "s", name: "Shopping", planbetrag: 6000 });
  z.einstellungen.shoppingUmschlagId = "s";
  const t = mitteilungstext(z, "2026-12-23", new Date(2026, 11, 23, 14, 5));
  wahr(t.startsWith("Spielraum bis 31.12.: "), t);
  wahr(t.includes("Arbeitsstunden"), t);
  wahr(t.includes("Umschlag Shopping: "), t);
  wahr(t.includes("Nächste Fälligkeit 31.12."), t);
  wahr(t.endsWith("Stand 23.12. 14:05"), t);
});
test("Adresse für den Kurzbefehl mit Rücksprung", () => {
  const url = uebertragungsUrl("Spielraum: 1 €", "https://beispiel.de/app/");
  wahr(url.startsWith("shortcuts://x-callback-url/run-shortcut?name=ShopWell%20Stand&input=text&text=Spielraum%3A%201%20%E2%82%AC"), url);
  wahr(url.includes("x-success=https%3A%2F%2Fbeispiel.de%2Fapp%2F%23%2Fblocker%3Fergebnis%3Dok"), url);
});
test("Veraltet, bis der aktuelle Inhalt heute übertragen wurde", () => {
  const z = grundzustand();
  wahr(istVeraltet(z, "2026-12-23"));
  z.einstellungen.kurzbefehl.letzteUebertragung = "2026-12-23T10:00";
  z.einstellungen.kurzbefehl.letzterInhalt = mitteilungsinhalt(z, "2026-12-23");
  wahr(!istVeraltet(z, "2026-12-23"));
  wahr(istVeraltet(z, "2026-12-24"));
});

// ---------- Zustand ----------
test("Beispieldaten sind rechenbar", () => {
  const z = beispielZustand("2026-12-23");
  const s = spielraum(z, "2026-12-31", "2026-12-23");
  wahr(s && Number.isFinite(s.spielraum));
  wahr(z.beispiel);
});
test("Migration ergänzt fehlende Felder", () => {
  const z = migriere({ einstellungen: { stundenlohn: 1200 } });
  gleich(z.einstellungen.stundenlohn, 1200);
  gleich(z.umsaetze, []);
  gleich(z.einstellungen.kurzbefehl.schritte, {});
});

// ---------- Kaufentscheidung, Bedenkzeit, Pause ----------
import { entscheide, merkliste, zustandBedenkzeit, vermiedeneAusgaben, neuePause, pausenHeute } from "../src/kern/kaufentscheidung.js";
import { zusammenfassung, auswertungsCode, leseCode, base64url, ausBase64url } from "../src/kern/messung.js";

test("Aufschieben eröffnet eine Bedenkzeit, Ende schließt sie (N3, N4, C6, C7)", () => {
  const z = grundzustand();
  const ke = entscheide(z, { was: "Sneaker", preis: 12900, bedarf: "wunsch", ergebnis: "aufschieben", pruefTermin: "2026-12-26" }, "2026-12-23", "2026-12-23T20:00");
  gleich(z.bedenkzeiten.length, 1);
  gleich(ke.stand.spielraum, 64000 - 3325, "Stand festgehalten");
  gleich(zustandBedenkzeit(z.bedenkzeiten[0], "2026-12-24"), "laeuft");
  gleich(zustandBedenkzeit(z.bedenkzeiten[0], "2026-12-26"), "faellig");
  gleich(zustandBedenkzeit(z.bedenkzeiten[0], "2027-01-10"), "verfallen");
  entscheide(z, { was: "Sneaker", preis: 12900, bedarf: "wunsch", ergebnis: "verzichten", bedenkzeitId: z.bedenkzeiten[0].id }, "2026-12-26", "2026-12-26T09:00");
  gleich(zustandBedenkzeit(z.bedenkzeiten[0], "2027-01-10"), "beendet");
  gleich(z.kaufentscheidungen.length, 2);
  gleich(merkliste(z, "2026-12-26")[0].zustand, "beendet");
});
test("Vermiedene Ausgabe nur bei Verzicht auf einen Wunsch", () => {
  const z = leererZustand();
  entscheide(z, { was: "A", preis: 5000, bedarf: "wunsch", ergebnis: "verzichten" }, "2026-12-23", "x");
  entscheide(z, { was: "Reparatur", preis: 9000, bedarf: "notwendig", ergebnis: "verzichten" }, "2026-12-23", "x");
  entscheide(z, { was: "B", preis: 7000, bedarf: "wunsch", ergebnis: "kaufen" }, "2026-12-23", "x");
  gleich(vermiedeneAusgaben(z).summe, 5000);
  gleich(z.kaufentscheidungen[0].stand, null, "ohne Kontostand kein Stand");
});
test("Pausen zählen je Tag und App", () => {
  const z = leererZustand();
  neuePause(z, "Zalando", "2026-12-23", "t1");
  neuePause(z, "Zalando", "2026-12-23", "t2");
  neuePause(z, "Amazon", "2026-12-23", "t3");
  neuePause(z, "Zalando", "2026-12-22", "t4");
  gleich(pausenHeute(z, "2026-12-23", "Zalando"), 2);
  gleich(pausenHeute(z, "2026-12-23"), 3);
});
test("Auswertungs-Code enthält nur Anzahlen und lässt sich zurücklesen", () => {
  const z = beispielZustand("2026-12-23");
  const zf = zusammenfassung(z, "2026-12-23");
  wahr(!JSON.stringify(zf).includes("Sneaker") && !JSON.stringify(zf).includes("Zalando"), "keine Texte");
  const code = auswertungsCode(z, "2026-12-23");
  wahr(code.startsWith("SW1."));
  gleich(leseCode(code), zf);
  for (const t of ["", "a", "ab", "abc", "{\"x\":1}"]) gleich(ausBase64url(base64url(t)), t, `Base64 ${t}`);
});
