// Aufbau der gespeicherten Angaben. Alle Beträge in Cent, alle Daten als JJJJ-MM-TT.

import { plusTage, plusMonate, monatsanfang, zuISO, teile } from "./datum.js";
import { neueId } from "./id.js";

export const VERSION = 1;

export function leererZustand() {
  return {
    version: VERSION,
    beispiel: false,
    einstellungen: {
      kontostand: null, // { betrag, datum }
      stichtag: null, // null = Monatsende
      stundenlohn: null, // Cent je Stunde (netto, selbst eingestellt)
      stundenProTag: 8,
      bezugsgroessen: [], // [{ id, name, geldwert }]
      shoppingUmschlagId: null,
      regeln: [], // [{ muster, umschlagId }]
      abgelehnteAbos: [],
      betraegeImKalender: false,
      kurzbefehl: { schritte: {}, apps: [], letzteUebertragung: null, letzterInhalt: null, ausstehend: null },
      letzteSicherung: null,
    },
    einkommen: [], // [{ id, bezeichnung, betrag, rhythmus, ersteFaelligkeit, ende? }]
    verpflichtungen: [], // [{ id, art, bezeichnung, glaeubiger, betrag, rhythmus, ersteFaelligkeit, anzahl?, ende?, preis?, quelle, status: { datum: "gezahlt"|"offen" } }]
    umschlaege: [], // [{ id, name, planbetrag }]
    umsaetze: [], // [{ id, datum, betrag, gegenpartei, text, umschlagId?, verknuepfung?, quelle: "csv"|"hand", schluessel?, importId? }]
    importe: [], // [{ id, datum, dateiname, anzahl }]
  };
}

/** Ergänzt fehlende Felder (ältere Stände, Import einer Sicherung). */
export function migriere(roh) {
  const leer = leererZustand();
  if (!roh || typeof roh !== "object") return leer;
  const z = { ...leer, ...roh };
  z.einstellungen = { ...leer.einstellungen, ...(roh.einstellungen || {}) };
  z.einstellungen.kurzbefehl = { ...leer.einstellungen.kurzbefehl, ...(roh.einstellungen?.kurzbefehl || {}) };
  for (const feld of ["einkommen", "verpflichtungen", "umschlaege", "umsaetze", "importe"]) {
    if (!Array.isArray(z[feld])) z[feld] = [];
  }
  z.version = VERSION;
  return z;
}

/** Beispieldaten für Vorführung und Test (erfunden, als Beispiel gekennzeichnet). */
export function beispielZustand(heuteISO) {
  const z = leererZustand();
  z.beispiel = true;
  const tag = (t, monateZurueck = 0) => {
    const basis = plusMonate(monatsanfang(heuteISO), -monateZurueck);
    const { j, m } = teile(basis);
    return zuISO(j, m, t);
  };
  const dieserMonat = (n) => {
    const d = plusTage(heuteISO, -n);
    return d < monatsanfang(heuteISO) ? monatsanfang(heuteISO) : d;
  };
  const id = () => neueId();

  z.einstellungen.kontostand = { betrag: 64000, datum: plusTage(heuteISO, -1) };
  z.einstellungen.stundenlohn = 1400;
  z.einstellungen.bezugsgroessen = [{ id: id(), name: "Kinoabende", geldwert: 1150 }];

  z.einkommen.push({ id: id(), bezeichnung: "Werkstudentenjob", betrag: 115000, rhythmus: "monatlich", ersteFaelligkeit: tag(1, 3) });

  z.verpflichtungen.push(
    { id: id(), art: "wiederkehrend", bezeichnung: "Miete", glaeubiger: "Vermieterin", betrag: 42000, rhythmus: "monatlich", ersteFaelligkeit: tag(1, 3), quelle: "Vertrag", status: {} },
    { id: id(), art: "wiederkehrend", bezeichnung: "Handyvertrag", glaeubiger: "Mobilfunk", betrag: 2499, rhythmus: "monatlich", ersteFaelligkeit: tag(15, 3), quelle: "Kontoauszug", status: {} },
    { id: id(), art: "wiederkehrend", bezeichnung: "Streaming", glaeubiger: "Streamingdienst", betrag: 1399, rhythmus: "monatlich", ersteFaelligkeit: plusMonate(plusTage(heuteISO, 6), -3), quelle: "Kontoauszug", status: {} },
    { id: id(), art: "ratenkauf", bezeichnung: "Kopfhörer", glaeubiger: "Klarna", betrag: 3325, rhythmus: "monatlich", ersteFaelligkeit: plusMonate(plusTage(heuteISO, 4), -3), anzahl: 6, preis: 18990, quelle: "Zahlungsplan", status: {} },
    { id: id(), art: "zielkauf", bezeichnung: "Jacke", glaeubiger: "Klarna", betrag: 8990, rhythmus: "einmalig", ersteFaelligkeit: plusTage(heuteISO, 9), quelle: "Bestellbestätigung", status: {} },
  );

  const lebensmittel = { id: id(), name: "Lebensmittel", planbetrag: 20000 };
  const shopping = { id: id(), name: "Shopping", planbetrag: 6000 };
  const freizeit = { id: id(), name: "Freizeit", planbetrag: 8000 };
  const mobil = { id: id(), name: "Mobilität", planbetrag: 5000 };
  z.umschlaege.push(lebensmittel, shopping, freizeit, mobil);
  z.einstellungen.shoppingUmschlagId = shopping.id;

  z.umsaetze.push(
    { id: id(), datum: dieserMonat(6), betrag: -3420, gegenpartei: "REWE", text: "Einkauf", umschlagId: lebensmittel.id, quelle: "hand" },
    { id: id(), datum: dieserMonat(4), betrag: -4995, gegenpartei: "Zalando", text: "Bestellung", umschlagId: shopping.id, quelle: "hand" },
    { id: id(), datum: dieserMonat(3), betrag: -1150, gegenpartei: "Kino", text: "", umschlagId: freizeit.id, quelle: "hand" },
    { id: id(), datum: dieserMonat(2), betrag: -2990, gegenpartei: "Deutsche Bahn", text: "Ticket", umschlagId: mobil.id, quelle: "hand" },
  );
  return z;
}
