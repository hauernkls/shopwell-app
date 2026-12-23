// Umsätze: CSV-Kontoauszug hochladen (A-S10, externe Quelle für 5.1), Umsätze Umschlägen zuordnen,
// Vorschläge für Raten bestätigen (DS-10: zählt erst nach Bestätigung).

import { h, karte, feld, knopf, leseDatei, herunterladen, unterkopf } from "../dom.js";
import { zerlege, findeKopfzeile, erkenneSpalten, wandleUm, pruefeDoppelte, saldoAusDatei, alsCSV } from "../../kern/csv.js";
import { vorschlagVerknuepfung, istMoeglicheRate, umschlagNachRegel, kurzname } from "../../kern/erkennung.js";
import { referenz, umsaetzeImMonat } from "../../kern/budget.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, monatVon, monatsname, plusMonatKey, plusTage } from "../../kern/datum.js";
import { normiere } from "../../kern/csv.js";
import { neueId } from "../../kern/id.js";

/** Vorschau des laufenden Imports (nur im Speicher der Seite, nicht gespeichert). */
let vorschau = null;

const FELDER = { datum: "Datum", betrag: "Betrag", soll: "Soll (Ausgang)", haben: "Haben (Eingang)", gegenpartei: "Empfänger / Auftraggeber", text: "Verwendungszweck", saldo: "Saldo (Kontostand)" };

export function umsaetze(ctx, r) {
  const heute = ctx.heute();
  const monat = /^\d{4}-\d{2}$/.test(r.abfrage.get("monat") || "") ? r.abfrage.get("monat") : monatVon(heute);
  const nurOhne = r.abfrage.get("filter") === "ohne";
  return h("div", {}, unterkopf("Umsätze"),
    vorschau ? vorschauKarte(ctx) : importKarte(ctx),
    vorschlaegeKarte(ctx),
    listeKarte(ctx, monat, nurOhne),
    erfassenKarte(ctx),
    importeKarte(ctx),
  );
}

function importKarte(ctx) {
  const eingabe = h("input", {
    type: "file", accept: ".csv,text/csv,text/plain", "aria-label": "CSV-Datei wählen",
    onchange: async (e) => {
      const datei = e.target.files?.[0];
      if (!datei) return;
      try {
        const text = await leseDatei(datei);
        const { zeilen } = zerlege(text);
        if (!zeilen.length) { ctx.meldung("Die Datei ist leer."); return; }
        let kopf = findeKopfzeile(zeilen);
        const gefunden = kopf >= 0;
        if (!gefunden) kopf = 0;
        vorschau = { dateiname: datei.name, zeilen, kopf, zuordnung: erkenneSpalten(zeilen[kopf]), gefunden, mitMoeglichen: false, saldoUebernehmen: true };
        berechne(ctx);
        ctx.zeichne();
      } catch (fehler) {
        console.error(fehler);
        ctx.meldung("Die Datei konnte nicht gelesen werden.");
      }
    },
  });
  return karte("Kontoauszug hochladen (CSV)",
    h("p", {}, "Lade im Online-Banking deine Umsätze als CSV herunter und wähle die Datei hier aus. Die Datei bleibt auf deinem Gerät; ShopWell schickt sie nirgendwohin."),
    h("div", { class: "feld" }, eingabe),
    h("p", { class: "leise" }, "Zum Ausprobieren: ", h("a", { href: "beispiel/beispiel-umsaetze.csv", download: "beispiel-umsaetze.csv" }, "Beispieldatei herunterladen"), "."));
}

function berechne(ctx) {
  const v = vorschau;
  const { umsaetze, fehler } = wandleUm(v.zeilen, v.kopf, v.zuordnung);
  v.fehler = fehler;
  v.ergebnis = pruefeDoppelte(ctx.z.umsaetze, umsaetze);
  v.saldo = saldoAusDatei(umsaetze);
}

function vorschauKarte(ctx) {
  const v = vorschau;
  const kopfzeile = v.zeilen[v.kopf] || [];
  const spalten = { "": "–", ...Object.fromEntries(kopfzeile.map((name, i) => [String(i), `${i + 1}: ${name || "(leer)"}`])) };

  const zuordnung = Object.entries(FELDER).map(([schluessel, label]) => {
    const f = feld({ label, art: "auswahl", optionen: spalten, wert: v.zuordnung[schluessel] ?? "" });
    f.eingabe.addEventListener("change", () => {
      const w = f.eingabe.value;
      if (w === "") delete v.zuordnung[schluessel]; else v.zuordnung[schluessel] = Number(w);
      berechne(ctx); ctx.zeichne();
    });
    return f.el;
  });
  const kopfFeld = feld({ label: "Kopfzeile ist Zeile", art: "zahl", wert: v.kopf + 1, min: 1 });
  kopfFeld.eingabe.addEventListener("change", () => {
    const n = Math.max(1, Math.min(v.zeilen.length, Number(kopfFeld.eingabe.value) || 1)) - 1;
    v.kopf = n; v.zuordnung = erkenneSpalten(v.zeilen[n]); berechne(ctx); ctx.zeichne();
  });

  const e = v.ergebnis;
  const anzahl = e.neu.length + (v.mitMoeglichen ? e.moeglich.length : 0);
  const k = ctx.z.einstellungen.kontostand;
  const saldoNeuer = v.saldo && (!k || v.saldo.datum >= k.datum);
  const moeglichFeld = feld({ label: `Auch ${e.moeglich.length} Umsätze importieren, die du wohl schon von Hand erfasst hast`, art: "haken", wert: v.mitMoeglichen });
  moeglichFeld.eingabe.addEventListener("change", () => { v.mitMoeglichen = moeglichFeld.eingabe.checked; ctx.zeichne(); });
  const saldoFeld = feld({ label: v.saldo ? `Kontostand laut Datei übernehmen: ${euro(v.saldo.betrag)} am ${deutsch(v.saldo.datum)}` : "", art: "haken", wert: v.saldoUebernehmen });
  saldoFeld.eingabe.addEventListener("change", () => { v.saldoUebernehmen = saldoFeld.eingabe.checked; });

  const beispiele = e.neu.slice(0, 5);
  return karte(`Import: ${v.dateiname}`,
    v.gefunden ? h("p", { class: "leise" }, `Spalten erkannt (Kopfzeile in Zeile ${v.kopf + 1}). Prüfe die Zuordnung.`)
      : h("p", {}, "Die Spalten wurden nicht erkannt. Bitte Kopfzeile und Spalten zuordnen."),
    h("details", { open: !v.gefunden || anzahl === 0 }, h("summary", {}, "Spalten zuordnen"), kopfFeld.el, ...zuordnung),
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Neue Umsätze"), h("span", { class: "zahl" }, String(e.neu.length))),
    e.doppelt.length ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Schon importiert (werden übersprungen)"), h("span", { class: "zahl" }, String(e.doppelt.length))) : null,
    e.moeglich.length ? moeglichFeld.el : null,
    v.fehler.length ? h("p", { class: "leise" }, `${v.fehler.length} Zeilen ohne Datum oder Betrag übersprungen (z. B. Zeile ${v.fehler[0].zeile}: ${v.fehler[0].grund}).`) : null,
    saldoNeuer ? saldoFeld.el : null,
    beispiele.length ? h("div", { class: "tabelle-scroll" }, h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, "Datum"), h("th", {}, "Gegenpartei / Zweck"), h("th", { class: "zahl" }, "Betrag"))),
      h("tbody", {}, ...beispiele.map((u) => h("tr", {}, h("td", {}, deutsch(u.datum)), h("td", {}, u.gegenpartei || u.text), h("td", { class: "zahl" }, euro(u.betrag))))))) : null,
    h("div", { class: "knoepfe" },
      knopf(`${anzahl} Umsätze importieren`, () => importieren(ctx, saldoNeuer), anzahl ? "" : "leise"),
      knopf("Abbrechen", () => { vorschau = null; ctx.zeichne(); }, "leise")));
}

function importieren(ctx, saldoNeuer) {
  const v = vorschau;
  const liste = [...v.ergebnis.neu, ...(v.mitMoeglichen ? v.ergebnis.moeglich : [])];
  if (!liste.length && !(saldoNeuer && v.saldoUebernehmen)) { ctx.meldung("Nichts zu importieren."); return; }
  const importId = neueId();
  ctx.aendern((z) => {
    for (const u of liste) {
      z.umsaetze.push({ id: neueId(), datum: u.datum, betrag: u.betrag, gegenpartei: u.gegenpartei, text: u.text,
        schluessel: u.schluessel, quelle: "csv", importId, umschlagId: umschlagNachRegel(u, z.einstellungen.regeln) });
    }
    z.importe.push({ id: importId, datum: ctx.heute(), dateiname: v.dateiname, anzahl: liste.length });
    if (saldoNeuer && v.saldoUebernehmen) z.einstellungen.kontostand = { betrag: v.saldo.betrag, datum: v.saldo.datum };
  }, `${liste.length} Umsätze importiert.`);
  vorschau = null;
  ctx.zeichne();
}

function vorschlaegeKarte(ctx) {
  const z = ctx.z;
  const ref = referenz(z)?.datum ?? null;
  const grenze = plusTage(ctx.heute(), -60);
  const kandidaten = z.umsaetze.filter((u) => u.datum >= grenze && u.betrag < 0 && !u.verknuepfung)
    .sort((a, b) => (a.datum < b.datum ? 1 : -1));
  const zeilen = [];
  for (const u of kandidaten) {
    if (zeilen.length >= 8) break;
    const v = vorschlagVerknuepfung(z, u, ref);
    if (v) {
      zeilen.push(h("div", { class: "zeile" },
        h("span", { class: "haupt" }, h("span", {}, `${u.gegenpartei || u.text} ${euro(u.betrag)} am ${deutsch(u.datum)}`), h("br"),
          h("small", {}, `ist das die Rate „${v.bezeichnung}“ vom ${deutsch(v.datum)}?`)),
        h("span", { class: "zahl" },
          knopf("ja", () => ctx.aendern((zz) => {
            const x = zz.umsaetze.find((y) => y.id === u.id);
            x.verknuepfung = { verpflichtungId: v.verpflichtungId, datum: v.datum };
            x.umschlagId = null;
          }, "Rate als gezahlt markiert."), "klein"), " ",
          knopf("nein", () => ctx.aendern((zz) => { zz.umsaetze.find((y) => y.id === u.id).vorschlagAbgelehnt = true; }), "klein leise"))));
    } else if (istMoeglicheRate(u) && !u.rateAbgelehnt) {
      const q = new URLSearchParams({ betrag: String(-u.betrag), glaeubiger: kurzname(u), erste: u.datum, umsatz: u.id });
      zeilen.push(h("div", { class: "zeile" },
        h("span", { class: "haupt" }, h("span", {}, `${u.gegenpartei || u.text} ${euro(u.betrag)} am ${deutsch(u.datum)}`), h("br"),
          h("small", {}, "sieht nach Ratenkauf oder „später bezahlen“ aus")),
        h("span", { class: "zahl" },
          h("a", { class: "knopf klein", href: `#/raten/neu?${q}` }, "erfassen"), " ",
          knopf("nein", () => ctx.aendern((zz) => { zz.umsaetze.find((y) => y.id === u.id).rateAbgelehnt = true; }), "klein leise"))));
    }
  }
  if (!zeilen.length) return null;
  return karte("Vorschläge prüfen", h("p", { class: "leise" }, "ShopWell übernimmt nichts von selbst. Bestätige nur, was stimmt."), ...zeilen);
}

function listeKarte(ctx, monat, nurOhne) {
  const z = ctx.z;
  let liste = umsaetzeImMonat(z, monat).sort((a, b) => (a.datum < b.datum ? 1 : -1));
  if (nurOhne) liste = liste.filter((u) => u.betrag < 0 && !u.umschlagId && !u.verknuepfung);
  const optionen = { "": "– ohne Umschlag –", ...Object.fromEntries(z.umschlaege.map((u) => [u.id, u.name])) };
  const merken = feld({ label: "Zuordnung für gleiche Empfänger merken", art: "haken", wert: z.einstellungen.regelnMerken !== false });
  merken.eingabe.addEventListener("change", () => ctx.aendern((zz) => { zz.einstellungen.regelnMerken = merken.eingabe.checked; }));

  const zuordnen = (u, umschlagId) => ctx.aendern((zz) => {
    const x = zz.umsaetze.find((y) => y.id === u.id);
    x.umschlagId = umschlagId || null;
    const name = kurzname(u);
    if (umschlagId && name && zz.einstellungen.regelnMerken !== false) {
      const muster = normiere(name);
      zz.einstellungen.regeln = zz.einstellungen.regeln.filter((g) => normiere(g.muster) !== muster);
      zz.einstellungen.regeln.push({ muster: name, umschlagId });
      for (const y of zz.umsaetze) if (!y.umschlagId && !y.verknuepfung && y.betrag < 0 && normiere(kurzname(y)) === muster) y.umschlagId = umschlagId;
    }
  });

  const filterLink = nurOhne
    ? h("a", { href: `#/umsaetze?monat=${monat}` }, "alle zeigen")
    : h("a", { href: `#/umsaetze?monat=${monat}&filter=ohne` }, "nur ohne Umschlag");

  return karte(null,
    h("div", { class: "monatswahl" },
      h("a", { class: "knopf klein leise", href: `#/umsaetze?monat=${plusMonatKey(monat, -1)}${nurOhne ? "&filter=ohne" : ""}`, "aria-label": "Vormonat" }, "‹"),
      h("h2", {}, `Umsätze ${monatsname(monat)}`),
      h("a", { class: "knopf klein leise", href: `#/umsaetze?monat=${plusMonatKey(monat, 1)}${nurOhne ? "&filter=ohne" : ""}`, "aria-label": "Folgemonat" }, "›")),
    h("p", { class: "leise" }, filterLink),
    z.umschlaege.length ? merken.el : h("p", { class: "leise" }, h("a", { href: "#/umschlaege" }, "Leg Umschläge an"), ", um Ausgaben zuzuordnen."),
    liste.length ? null : h("p", { class: "leise" }, "Keine Umsätze in diesem Monat."),
    ...liste.map((u) => {
      const v = u.verknuepfung && z.verpflichtungen.find((x) => x.id === u.verknuepfung.verpflichtungId);
      const auswahl = h("select", { "aria-label": "Umschlag", onchange: (e) => zuordnen(u, e.target.value) },
        ...Object.entries(optionen).map(([w, t]) => h("option", { value: w, selected: (u.umschlagId || "") === w }, t)));
      auswahl.value = u.umschlagId || "";
      return h("div", { class: "zeile" },
        h("span", { class: "haupt" },
          h("span", {}, u.gegenpartei || u.text || "ohne Text"), h("br"),
          h("small", {}, `${deutsch(u.datum)}${u.text && u.gegenpartei ? ` · ${u.text.slice(0, 60)}` : ""}${u.quelle === "hand" ? " · von Hand" : ""}`), h("br"),
          v ? h("small", {}, h("a", { href: `#/raten/${encodeURIComponent(v.id)}` }, `Rate „${v.bezeichnung}“`), " ",
            knopf("lösen", () => ctx.aendern((zz) => { delete zz.umsaetze.find((y) => y.id === u.id).verknuepfung; }), "klein leise"))
            : u.betrag < 0 && z.umschlaege.length ? auswahl : null),
        h("span", { class: "zahl" }, euro(u.betrag), h("br"),
          knopf("×", () => { if (confirm("Diesen Umsatz löschen?")) ctx.aendern((zz) => { zz.umsaetze = zz.umsaetze.filter((y) => y.id !== u.id); }); }, "klein leise")));
    }),
  );
}

function erfassenKarte(ctx) {
  const z = ctx.z;
  const betrag = feld({ label: "Betrag in €", art: "betrag", pflicht: true });
  const art = feld({ label: "Art", art: "auswahl", optionen: { aus: "Ausgabe", ein: "Einnahme" }, wert: "aus" });
  const wer = feld({ label: "Empfänger / Auftraggeber", platzhalter: "z. B. REWE" });
  const umschlag = feld({ label: "Umschlag", art: "auswahl", optionen: { "": "– ohne –", ...Object.fromEntries(z.umschlaege.map((u) => [u.id, u.name])) }, wert: "" });
  const datum = feld({ label: "Datum", art: "datum", wert: ctx.heute() });
  return h("section", { class: "karte" }, h("details", {}, h("summary", {}, "+ Umsatz von Hand erfassen"),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const b = leseBetrag(betrag.eingabe.value);
        if (!b) { ctx.meldung("Bitte einen Betrag eingeben."); return; }
        const vz = art.eingabe.value === "ein" ? 1 : -1;
        ctx.aendern((zz) => {
          zz.umsaetze.push({ id: neueId(), datum: datum.eingabe.value || ctx.heute(), betrag: vz * Math.abs(b), gegenpartei: wer.eingabe.value.trim(), text: "",
            umschlagId: vz < 0 ? umschlag.eingabe.value || null : null, quelle: "hand" });
        }, "Gespeichert.");
      },
    }, h("div", { class: "reihe" }, betrag.el, art.el), wer.el, umschlag.el, datum.el, h("button", { class: "knopf", type: "submit" }, "Speichern"))));
}

function importeKarte(ctx) {
  const z = ctx.z;
  if (!z.importe.length && !z.umsaetze.length) return null;
  return h("section", { class: "karte" }, h("details", {}, h("summary", {}, "Importe und Export"),
    ...z.importe.slice().reverse().map((i) => h("div", { class: "zeile" },
      h("span", { class: "haupt" }, h("span", {}, i.dateiname), h("br"), h("small", {}, `${deutsch(i.datum)} · ${i.anzahl} Umsätze`)),
      knopf("rückgängig", () => {
        if (!confirm(`Alle ${i.anzahl} Umsätze aus „${i.dateiname}“ löschen?`)) return;
        ctx.aendern((zz) => { zz.umsaetze = zz.umsaetze.filter((u) => u.importId !== i.id); zz.importe = zz.importe.filter((x) => x.id !== i.id); }, "Import entfernt.");
      }, "klein leise"))),
    h("div", { class: "knoepfe" }, knopf("Alle Umsätze als CSV exportieren", () => {
      const name = (id) => z.umschlaege.find((u) => u.id === id)?.name ?? "";
      herunterladen("shopwell-umsaetze.csv", "﻿" + alsCSV(z.umsaetze, name), "text/csv;charset=utf-8");
    }, "zweit"))));
}
