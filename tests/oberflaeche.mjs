// Rauchtest der Oberfläche ohne Browser: zeichnet jede Seite mit Beispieldaten und löst die wichtigsten Abläufe aus.
// Start auf dem Mac: jsc -m tests/oberflaeche.mjs   (oder: node tests/oberflaeche.mjs)

import { dom, navigiere, finde, findeAlle, protokoll } from "./dom-attrappe.mjs";
import "../src/ui/app.js";

const ausgabe = globalThis.print ?? ((...a) => console.log(...a));
let fehler = 0;
function pruefe(bedingung, text) {
  if (!bedingung) { fehler++; ausgabe(`FEHLER ${text}`); }
}
const seitentext = () => dom.inhalt.textContent;
const keinAbsturz = (wo) => pruefe(!seitentext().includes("Hier ist etwas schiefgegangen"), `${wo}: ${seitentext().slice(0, 300)}`);
const zustand = () => JSON.parse(dom.speicher.get("shopwell.prototyp.v1") || "null");

// 1. Leerer Start
navigiere("#/");
keinAbsturz("Start leer");
pruefe(seitentext().includes("Willkommen bei ShopWell"), "Willkommen fehlt");
for (const r of ["#/umschlaege", "#/raten", "#/raten/neu", "#/umsaetze", "#/kauf", "#/blocker", "#/mehr", "#/mehr/einkommen/neu"]) {
  navigiere(r); keinAbsturz(`leer ${r}`);
}

// 2. Beispieldaten laden
navigiere("#/");
await finde("Beispieldaten laden", "button").click();
pruefe(zustand()?.beispiel === true, "Beispieldaten nicht gespeichert");
keinAbsturz("Übersicht mit Beispieldaten");
pruefe(seitentext().includes("Dein Spielraum"), "Spielraum fehlt");

const z = zustand();
const routen = ["#/", "#/umschlaege", `#/umschlaege/${z.umschlaege[0].id}`, "#/raten", "#/raten/neu", `#/raten/${z.verpflichtungen[3].id}`,
  `#/raten/${z.verpflichtungen[3].id}/bearbeiten`, "#/umsaetze", "#/umsaetze?filter=ohne", "#/kauf", "#/blocker", "#/mehr",
  `#/mehr/einkommen/${z.einkommen[0].id}`, "#/unbekannt"];
for (const r of routen) { navigiere(r); keinAbsturz(r); }

// 3. Kauf prüfen: Preis eingeben
navigiere("#/kauf");
const eingaben = findeAlle((k) => k.tagName === "INPUT");
eingaben[1].value = "120";
await eingaben[1].ausloesen("input");
pruefe(seitentext().includes("Spielraum nachher"), "Kauf prüfen zeigt kein Ergebnis");
pruefe(seitentext().includes("Arbeitsstunden"), "Umrechnung in Arbeitsstunden fehlt");
pruefe(seitentext().includes("Kinoabende"), "eigene Einheit fehlt");
// Ratenkauf
const rate = findeAlle((k) => k.tagName === "INPUT")[2];
const anzahl = findeAlle((k) => k.tagName === "INPUT")[3];
rate.value = "30"; anzahl.value = "4";
await anzahl.ausloesen("input");
pruefe(seitentext().includes("Summe aller 4 Raten"), "Ratenvergleich fehlt");

// 4. Zahlungsverpflichtung anlegen
navigiere("#/raten/neu");
const form = findeAlle((k) => k.tagName === "FORM")[0];
const felder = findeAlle((k) => k.tagName === "INPUT" || k.tagName === "SELECT");
const [art, bezeichnung, glaeubiger, betrag, anz] = felder;
art.value = "ratenkauf"; bezeichnung.value = "Konsole"; glaeubiger.value = "PayPal"; betrag.value = "50,00"; anz.value = "6";
const vorher = zustand().verpflichtungen.length;
await form.ausloesen("submit");
pruefe(zustand().verpflichtungen.length === vorher + 1, "Ratenplan nicht angelegt");
keinAbsturz("nach Anlegen");

// 5. CSV hochladen
navigiere("#/umsaetze");
const datei = findeAlle((k) => k.tagName === "INPUT" && k.attribute.type === "file")[0];
const csv = `Buchungstag;Empfänger;Verwendungszweck;Betrag
${new Date().getDate().toString().padStart(2, "0")}.${(new Date().getMonth() + 1).toString().padStart(2, "0")}.${new Date().getFullYear()};Klarna;Rate;-33,25
01.${(new Date().getMonth() + 1).toString().padStart(2, "0")}.${new Date().getFullYear()};REWE Markt;Einkauf;-12,40`;
const bytes = new TextEncoderErsatz().encode(csv);
datei.files = [{ name: "test.csv", arrayBuffer: async () => bytes.buffer }];
await datei.ausloesen("change", { target: datei });
pruefe(seitentext().includes("Import: test.csv"), `Importvorschau fehlt: ${seitentext().slice(0, 200)}`);
const vorImport = zustand().umsaetze.length;
await finde("2 Umsätze importieren", "button")?.click();
pruefe(zustand().umsaetze.length === vorImport + 2, "CSV nicht importiert");
keinAbsturz("nach Import");

// 6. Pause: Stand übertragen und Rücksprung
navigiere("#/blocker");
await finde("Stand übertragen (Test)", "button").click();
pruefe(protokoll.href?.startsWith("shortcuts://x-callback-url/run-shortcut?name=ShopWell%20Stand"), `Kurzbefehl-Adresse: ${protokoll.href}`);
navigiere("#/blocker?ergebnis=ok");
pruefe(!!zustand().einstellungen.kurzbefehl.letzteUebertragung, "Rücksprung nicht verarbeitet");
pruefe(location.hash === "#/blocker", "Adresse nicht bereinigt");
keinAbsturz("nach Rücksprung");

// 7. Umschlag anlegen
navigiere("#/umschlaege");
const umschlagForm = findeAlle((k) => k.tagName === "FORM").at(-1);
const uf = umschlagForm.alle((k) => k.tagName === "INPUT");
uf[0].value = "Geschenke"; uf[1].value = "40";
await umschlagForm.ausloesen("submit");
pruefe(zustand().umschlaege.some((u) => u.name === "Geschenke"), "Umschlag nicht angelegt");

ausgabe(fehler ? `${fehler} Fehler in der Oberfläche` : "Oberfläche: alle Abläufe ok");
if (fehler && globalThis.process) globalThis.process.exitCode = 1;

function TextEncoderErsatz() {
  this.encode = (s) => {
    const roh = unescape(encodeURIComponent(s));
    const a = new Uint8Array(roh.length);
    for (let i = 0; i < roh.length; i++) a[i] = roh.charCodeAt(i);
    return a;
  };
}
