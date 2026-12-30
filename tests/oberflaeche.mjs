// Rauchtest der Oberfläche ohne Browser: zeichnet jede Seite und löst die wichtigsten Abläufe aus.
// Start auf dem Mac: jsc -m tests/oberflaeche.mjs   (oder: node tests/oberflaeche.mjs)

import { dom, navigiere, finde, findeAlle, protokoll } from "./dom-attrappe.mjs";
import "../src/ui/app.js";
import { leseCode } from "../src/kern/messung.js";

const ausgabe = globalThis.print ?? ((...a) => console.log(...a));
let fehler = 0;
function pruefe(bedingung, text) {
  if (!bedingung) { fehler++; ausgabe(`FEHLER ${text}`); }
}
const seitentext = () => dom.inhalt.textContent;
const keinAbsturz = (wo) => pruefe(!seitentext().includes("Hier ist etwas schiefgegangen"), `${wo}: ${seitentext().slice(0, 300)}`);
const zustand = () => JSON.parse(dom.speicher.get("shopwell.prototyp.v1") || "null");
const eingaben = (wurzel = dom.inhalt) => wurzel.alle((k) => k.tagName === "INPUT");
const knopfMit = (text) => finde(text, "button");

// 1. Erster Start: Ersteinrichtung
navigiere("#/");
keinAbsturz("Start");
pruefe(location.hash === "#/start", `Erststart leitet nicht zur Einrichtung: ${location.hash}`);
pruefe(seitentext().includes("Pause before you pay."), "Willkommen fehlt");
eingaben()[0].value = "Testi";
await knopfMit("Los geht's").click();
pruefe(zustand().einstellungen.name === "Testi", "Name nicht gespeichert");
pruefe(seitentext().includes("Was ist auf deinem Konto?"), "Schritt Kontostand fehlt");
eingaben()[0].value = "640,00";
await knopfMit("Weiter").click();
pruefe(zustand().einstellungen.kontostand?.betrag === 64000, "Kontostand nicht gespeichert");
// Einkommen
let e = eingaben();
e[0].value = "Job"; e[1].value = "1150";
await knopfMit("Hinzufügen").click();
pruefe(zustand().einkommen.length === 1, "Einkommen nicht angelegt");
await knopfMit("Weiter").click();
// Raten
pruefe(seitentext().includes("Was musst du zahlen?"), "Schritt Raten fehlt");
e = eingaben();
e[0].value = "Sneaker"; e[1].value = "Klarna"; e[2].value = "32,50"; e[3].value = "3";
await knopfMit("Hinzufügen").click();
pruefe(zustand().verpflichtungen.length === 1 && zustand().verpflichtungen[0].anzahl === 3, "Rate nicht angelegt");
await knopfMit("Weiter").click();
// Umschläge
pruefe(seitentext().includes("Wofür gibst du Geld aus?"), "Schritt Umschläge fehlt");
await knopfMit("Weiter").click();
pruefe(zustand().umschlaege.length === 4 && !!zustand().einstellungen.shoppingUmschlagId, `Umschläge nicht angelegt: ${zustand().umschlaege.length}`);
// Pause
await knopfMit("Später").click();
navigiere("#/");
pruefe(zustand().einstellungen.einrichtung.fertig, "Einrichtung nicht abgeschlossen");
keinAbsturz("Übersicht nach Einrichtung");
pruefe(seitentext().includes("Dein Monat") && seitentext().includes("Hallo Testi"), "Übersicht ohne Kopf");
pruefe(seitentext().includes("Spielraum bis"), "Spielraum fehlt");
pruefe(seitentext().includes("Sneaker · Ratenkauf"), "Nächste Raten fehlen");

// 2. Alle Seiten zeichnen
const z = zustand();
const routen = ["#/", "#/raten", "#/raten/neu", `#/raten/${z.verpflichtungen[0].id}`, `#/raten/${z.verpflichtungen[0].id}/bearbeiten`,
  "#/merkliste", "#/profil", "#/mehr", "#/profil/einkommen/neu", `#/profil/einkommen/${z.einkommen[0].id}`, "#/umschlaege",
  `#/umschlaege/${z.umschlaege[0].id}`, "#/umsaetze", "#/umsaetze?filter=ohne", "#/kauf", "#/blocker", "#/unbekannt"];
for (const r of routen) { navigiere(r); keinAbsturz(r); }

// 3. Pause „Kurz durchatmen“
navigiere("#/pause?app=Zalando");
pruefe(location.hash.startsWith("#/pause/"), `Pause nicht angelegt: ${location.hash}`);
keinAbsturz("Pause");
pruefe(seitentext().includes("Kurz durchatmen.") && seitentext().includes("Zalando"), "Pause-Seite unvollständig");
await knopfMit("Nur stöbern").click();
pruefe(zustand().pausen.at(-1).absicht === "stoebern", "Absicht nicht gespeichert");
await knopfMit("Mit dieser Absicht öffnen").click();
pruefe(zustand().pausen.at(-1).ausgang === "fortgesetzt", "Ausgang nicht gespeichert");
pruefe(seitentext().includes("Viel Erfolg."), "Ergebnis der Pause fehlt");
navigiere("#/pause?app=Zalando");
await knopfMit("Doch nicht öffnen").click();
pruefe(zustand().pausen.at(-1).ausgang === "nicht_geoeffnet", "Doch nicht öffnen nicht gespeichert");

// 4. Kauf prüfen → Merkliste → Entscheidung
navigiere("#/kauf");
let ins = eingaben();
ins[0].value = "Jacke"; ins[1].value = "120";
await ins[1].ausloesen("input");
keinAbsturz("Kauf prüfen");
pruefe(seitentext().includes("nach dem Kauf"), "Kauf prüfen zeigt keinen Spielraum");
pruefe(zustand().einstellungen.zaehler.kaufPruefen === 1, "Kauf prüfen nicht gezählt");
await knopfMit("In Raten").click();
ins = eingaben();
ins[2].value = "30"; ins[3].value = "4";
await ins[3].ausloesen("input");
pruefe(seitentext().includes("4 Raten zusammen"), "Ratenvergleich fehlt");
await knopfMit("1 Woche").click();
await knopfMit("Auf die Merkliste").click();
pruefe(zustand().bedenkzeiten.length === 1 && zustand().kaufentscheidungen.at(-1).ergebnis === "aufschieben", "Aufschieben nicht festgehalten");
navigiere("#/merkliste");
keinAbsturz("Merkliste");
pruefe(seitentext().includes("Jacke"), "Merkliste zeigt Eintrag nicht");
await knopfMit("Nein, verzichten").click();
pruefe(zustand().bedenkzeiten[0].beendetDurch, "Bedenkzeit nicht beendet");
pruefe(seitentext().includes("verzichtet"), "Erledigt-Liste fehlt");

// 5. Zahlungsverpflichtung anlegen
navigiere("#/raten/neu");
const form = findeAlle((k) => k.tagName === "FORM")[0];
const [art, bezeichnung, glaeubiger, betrag, anz] = findeAlle((k) => k.tagName === "INPUT" || k.tagName === "SELECT");
art.value = "ratenkauf"; bezeichnung.value = "Konsole"; glaeubiger.value = "PayPal"; betrag.value = "50,00"; anz.value = "6";
await form.ausloesen("submit");
pruefe(zustand().verpflichtungen.length === 2, "Ratenplan nicht angelegt");

// 6. CSV hochladen
navigiere("#/umsaetze");
const datei = findeAlle((k) => k.tagName === "INPUT" && k.attribute.type === "file")[0];
const d = new Date();
const tag = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
const csv = `Buchungstag;Empfänger;Verwendungszweck;Betrag\n${tag};Klarna;Rate;-32,50\n${tag};REWE Markt;Einkauf;-12,40`;
const roh = unescape(encodeURIComponent(csv));
const bytes = new Uint8Array(roh.length);
for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
datei.files = [{ name: "test.csv", arrayBuffer: async () => bytes.buffer }];
await datei.ausloesen("change", { target: datei });
pruefe(seitentext().includes("Import: test.csv"), `Importvorschau fehlt: ${seitentext().slice(0, 200)}`);
const vorImport = zustand().umsaetze.length;
await knopfMit("2 Umsätze importieren")?.click();
pruefe(zustand().umsaetze.length === vorImport + 2, "CSV nicht importiert");
keinAbsturz("nach Import");

// 7. Pause einrichten: Stand übertragen und Rücksprung
navigiere("#/blocker");
for (const name of ["ShopWell Stand", "ShopWell Mitteilung", "ShopWell Pause"]) {
  pruefe(seitentext().includes(`„${name}“ laden`), `Link zum Laden fehlt: ${name}`);
}
await knopfMit("Stand übertragen (Test)").click();
pruefe(protokoll.href?.startsWith("shortcuts://x-callback-url/run-shortcut?name=ShopWell%20Stand"), `Kurzbefehl-Adresse: ${protokoll.href}`);
navigiere("#/blocker?ergebnis=ok");
pruefe(!!zustand().einstellungen.kurzbefehl.letzteUebertragung, "Rücksprung nicht verarbeitet");
pruefe(zustand().einstellungen.zaehler.uebertragungen === 1, "Übertragung nicht gezählt");

// 8. Auswertungs-Code im Profil
navigiere("#/profil");
const codeEl = findeAlle((k) => k.className === "code")[0];
const zf = leseCode(codeEl.textContent);
pruefe(zf.pausen === 2 && zf.pZu === 1 && zf.pWeiter === 1 && zf.aufschieben === 1 && zf.verzichten === 1 && zf.csv === 1 && zf.pruefen === 1, `Auswertung stimmt nicht: ${JSON.stringify(zf)}`);

// 9. Schalter: Arbeitsstunden (fragt Stundenlohn ab)
navigiere("#/");
const schalterStunden = findeAlle((k) => k.tagName === "INPUT" && k.attribute["aria-label"] === "Preis in Arbeitsstunden")[0];
schalterStunden.checked = true;
await schalterStunden.ausloesen("change", { target: schalterStunden });
pruefe(zustand().einstellungen.stundenlohn === 1400, "Stundenlohn über Schalter nicht gesetzt");
pruefe(seitentext().includes("Arbeitsstunden"), "Arbeitsstunden fehlen in der Übersicht");

// 10. Beispieldaten
navigiere("#/profil");
await knopfMit("Beispieldaten laden").click();
navigiere("#/");
keinAbsturz("Beispieldaten");
pruefe(seitentext().includes("Hallo Alex"), "Beispieldaten ohne Namen");
navigiere("#/merkliste");
pruefe(seitentext().includes("Sneaker"), "Beispiel-Merkliste fehlt");

ausgabe(fehler ? `${fehler} Fehler in der Oberfläche` : "Oberfläche: alle Abläufe ok");
if (fehler && globalThis.process) globalThis.process.exitCode = 1;
