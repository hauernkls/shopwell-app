// „Kauf prüfen“ (A-S2, A-S9, A-S7, A-S3; UC2, UC3, UC7): Preis umrechnen, Spielraum vor und nach dem Kauf,
// Zahlungsarten vergleichen, Kaufentscheidung festhalten. ShopWell empfiehlt nichts und blockiert nichts (18.5 A-S2 Nr. 4).

import { h, feld, knopf, unterkopf } from "../dom.js";
import { stichtag, spielraum, kaufPruefen, monatsplan } from "../../kern/budget.js";
import { bezugsgroessen, umrechnungText } from "../../kern/umrechnung.js";
import { RHYTHMEN } from "../../kern/faelligkeiten.js";
import { entscheide } from "../../kern/kaufentscheidung.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, deutschKurz, monatVon, monatsname, tageZwischen, plusMonate, plusTage } from "../../kern/datum.js";
import { neueId } from "../../kern/id.js";
import { dauerWahl } from "./merkliste.js";
import { euroRund } from "./uebersicht.js";

// Eingaben bleiben erhalten, solange die Seite offen ist.
const LEER = { was: "", preis: "", bedarf: "wunsch", art: "sofort", rate: "", anzahl: "", rhythmus: "monatlich", erste: "", zieldatum: "", gezaehlt: false };
let eingabe = { ...LEER };

function chipGruppe(optionen, wert, beiWahl, label) {
  return h("div", { class: "chips", role: "group", "aria-label": label }, ...Object.entries(optionen).map(([w, t]) => h("button", {
    type: "button", class: "chip", "aria-pressed": w === wert ? "true" : "false",
    onclick: (e) => {
      for (const c of e.target.parentNode.children) c.setAttribute("aria-pressed", c === e.target ? "true" : "false");
      beiWahl(w);
    },
  }, t)));
}

export function kauf(ctx, r) {
  const heute = ctx.heute();
  const pauseId = r.abfrage.get("pause") || null;
  if (!eingabe.erste) eingabe.erste = plusMonate(heute, 1);
  if (!eingabe.zieldatum) eingabe.zieldatum = plusTage(heute, 30);

  const ergebnis = h("div", {});
  const felder = {
    was: feld({ label: "Was möchtest du kaufen?", wert: eingabe.was, platzhalter: "z. B. Sneaker" }),
    preis: feld({ label: "Preis in €", art: "betrag", wert: leseBetrag(eingabe.preis), platzhalter: "z. B. 129,00" }),
    rate: feld({ label: "Rate in €", art: "betrag", wert: leseBetrag(eingabe.rate), platzhalter: "z. B. 32,50" }),
    anzahl: feld({ label: "Anzahl Raten", art: "zahl", wert: eingabe.anzahl, min: 1, platzhalter: "z. B. 4" }),
    rhythmus: feld({ label: "Rhythmus", art: "auswahl", optionen: Object.fromEntries(Object.entries(RHYTHMEN).filter(([k]) => k !== "einmalig")), wert: eingabe.rhythmus }),
    erste: feld({ label: "Erste Rate am", art: "datum", wert: eingabe.erste }),
    zieldatum: feld({ label: "Zahlen bis", art: "datum", wert: eingabe.zieldatum }),
  };
  const ratenTeil = h("div", {}, h("div", { class: "reihe" }, felder.rate.el, felder.anzahl.el), h("div", { class: "reihe" }, felder.rhythmus.el, felder.erste.el));
  const zielTeil = h("div", {}, felder.zieldatum.el);
  const sichtbar = () => { ratenTeil.hidden = eingabe.art !== "raten"; zielTeil.hidden = eingabe.art !== "ziel"; };

  const aktualisieren = () => {
    for (const [k, f] of Object.entries(felder)) eingabe[k] = f.eingabe.value;
    sichtbar();
    if (!eingabe.gezaehlt && (leseBetrag(eingabe.preis) || 0) > 0) {
      eingabe.gezaehlt = true;
      ctx.still((z) => { z.einstellungen.zaehler.kaufPruefen = (z.einstellungen.zaehler.kaufPruefen || 0) + 1; });
    }
    ergebnis.replaceChildren(...auswerten(ctx, heute, pauseId));
  };
  for (const f of Object.values(felder)) {
    f.eingabe.addEventListener("input", aktualisieren);
    f.eingabe.addEventListener("change", aktualisieren);
  }

  const artWahl = chipGruppe({ sofort: "Sofort zahlen", raten: "In Raten", ziel: "Später bezahlen" }, eingabe.art, (w) => { eingabe.art = w; aktualisieren(); }, "Zahlungsart");
  const bedarfWahl = chipGruppe({ wunsch: "Ein Wunsch", notwendig: "Brauche ich" }, eingabe.bedarf, (w) => { eingabe.bedarf = w; aktualisieren(); }, "Für dich ist das");

  aktualisieren();
  return h("div", {},
    unterkopf("Kauf prüfen"),
    h("div", { class: "karte" },
      felder.was.el, felder.preis.el,
      h("p", { class: "hilfe" }, "Für dich ist das … (nur für dich, ShopWell bewertet das nicht)"), bedarfWahl,
      h("p", { class: "hilfe" }, "Wie würdest du zahlen?"), artWahl, ratenTeil, zielTeil),
    ergebnis);
}

function auswerten(ctx, heute, pauseId) {
  const z = ctx.z;
  const preis = leseBetrag(eingabe.preis);
  if (!preis || preis <= 0) return [h("p", { class: "leise" }, "Gib einen Preis ein. Die Rechnung läuft auf deinem Gerät, auch ohne Netz.")];

  const bis = stichtag(z, heute);
  const s = spielraum(z, bis, heute);
  const plan = monatsplan(z, monatVon(heute));
  const einheiten = bezugsgroessen(z, { spielraum: s?.spielraum, tageBisStichtag: tageZwischen(heute, bis) + 1, monatseinkommen: plan.einkommen });
  const rate = leseBetrag(eingabe.rate);
  const anzahl = Math.round(Number(eingabe.anzahl));
  const k = kaufPruefen(z, bis, heute, {
    preis,
    rate: eingabe.art === "raten" ? rate : null,
    anzahl: eingabe.art === "raten" ? anzahl : null,
    rhythmus: eingabe.rhythmus, erste: eingabe.erste,
    zieldatum: eingabe.art === "ziel" ? eingabe.zieldatum : null,
  });
  const teile = [];

  // 1. Umrechnung
  teile.push(h("section", { class: "abschnitt" }, h("div", { class: "abschnitt-kopf" }, h("h2", {}, `${euroRund(preis)} sind …`)),
    einheiten.length ? h("div", {}, ...einheiten.map((b) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, umrechnungText(preis, b).replace("≈ ", "etwa ")))))
      : h("p", { class: "leise" }, "Trag im ", h("a", { href: "#/profil" }, "Profil"), " deinen Stundenlohn oder eigene Einheiten ein (z. B. Kinoabende), dann rechnet ShopWell den Preis um.")));

  // 2. Spielraum vorher und nachher
  if (s) {
    let nachher = k.sofort.nachher;
    let zusatz = null;
    if (eingabe.art === "raten" && k.raten) {
      nachher = k.raten.nachher;
      zusatz = [
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, `${anzahl} Raten zusammen`), h("span", { class: "zahl" }, euro(k.raten.teilzahlungspreis))),
        k.raten.mehrkosten > 0 ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Mehr als bei Sofortzahlung"), h("span", { class: "zahl" }, euro(k.raten.mehrkosten))) : null,
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Letzte Rate"), h("span", { class: "zahl" }, deutsch(k.raten.letzte))),
        h("p", { class: "held-satz" }, "Raten nach dem Stichtag fehlen oben. So ändern sich die fälligen Beträge je Monat:"),
        ...k.raten.monate.map((m) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, monatsname(m.monat)), h("span", { class: "zahl" }, `${euro(m.vorher)} → ${euro(m.nachher)}`))),
      ];
    } else if (eingabe.art === "raten") {
      zusatz = h("p", { class: "held-satz" }, "Gib Rate und Anzahl ein, dann rechnet ShopWell den Ratenkauf durch.");
    } else if (eingabe.art === "ziel" && k.ziel) {
      nachher = k.ziel.nachher;
      zusatz = k.ziel.imZeitraum ? null : h("p", { class: "held-satz" }, `Fällig am ${deutsch(k.ziel.datum)}, also nach dem Stichtag. Dann fehlt der Betrag im nächsten Monat.`);
    }
    const u = plan.umschlaege.find((x) => x.id === z.einstellungen.shoppingUmschlagId);
    const gross = { class: "serif", style: "font-size:2rem;font-weight:500" };
    teile.push(h("div", { class: "held" },
      h("div", { class: "held-label" }, `Spielraum bis ${deutschKurz(bis)}`),
      h("div", { class: "held-werte", style: "grid-template-columns:1fr 1fr;margin-top:8px" },
        h("div", {}, h("span", {}, "jetzt"), h("strong", gross, euroRund(k.vorher))),
        h("div", {}, h("span", {}, "nach dem Kauf"), h("strong", gross, euroRund(nachher)))),
      u && eingabe.art === "sofort" ? h("p", { class: "held-satz" }, `${u.name}-Umschlag: ${euro(u.uebrig)} übrig, danach ${euro(u.uebrig - preis)}.`) : null,
      zusatz,
      s.hinweise.length ? h("p", { class: "held-satz" }, s.hinweise.join(" ")) : null));
  } else {
    teile.push(h("div", { class: "hinweis" }, "Trag deinen Kontostand ein (", h("a", { href: "#/profil" }, "Profil"), "), dann siehst du den Spielraum vor und nach dem Kauf."));
  }

  // 3. Kaufentscheidung festhalten (A-S7, A-S3)
  const vorschlagen = z.einstellungen.kaufpauseAb != null && preis >= z.einstellungen.kaufpauseAb;
  const dauer = dauerWahl(3);
  const ausgabeHaken = feld({ label: "Als Ausgabe im Shopping-Umschlag erfassen", art: "haken", wert: !!z.einstellungen.shoppingUmschlagId });
  const halteFest = (ergebnisWort, extra = {}) => {
    const daten = { was: eingabe.was, preis, bedarf: eingabe.bedarf, zahlungsart: eingabe.art, ergebnis: ergebnisWort, pauseId, ...extra };
    const ziel = folgeAdresse(ergebnisWort, preis, rate, anzahl);
    const alsAusgabe = ergebnisWort === "kaufen" && eingabe.art === "sofort" && ausgabeHaken.eingabe.checked;
    const was = eingabe.was;
    eingabe = { ...LEER };
    ctx.aendern((zz) => {
      entscheide(zz, daten, heute, ctx.jetztText());
      if (pauseId && ergebnisWort !== "aufschieben") {
        const p = zz.pausen.find((x) => x.id === pauseId);
        if (p && !p.ausgang) p.ausgang = ergebnisWort === "kaufen" ? "fortgesetzt" : "nicht_geoeffnet";
      }
      if (alsAusgabe) {
        zz.umsaetze.push({ id: neueId(), datum: heute, betrag: -preis, gegenpartei: was || "Kauf", text: "", quelle: "hand", umschlagId: zz.einstellungen.shoppingUmschlagId || null });
      }
    }, ergebnisWort === "kaufen" ? "Festgehalten: gekauft." : ergebnisWort === "verzichten" ? "Festgehalten: verzichtet." : "Steht auf der Merkliste.");
    ctx.gehe(ziel);
  };

  teile.push(h("div", { class: "karte" },
    h("h2", {}, "Und jetzt?"),
    h("p", { class: "leise" }, "ShopWell empfiehlt nichts. Du entscheidest. Festhalten ist freiwillig."),
    vorschlagen ? h("div", { class: "hinweis" }, `Du hast eingestellt: Ab ${euroRund(z.einstellungen.kaufpauseAb)} schlägst du dir eine Bedenkzeit vor.`) : null,
    h("p", { class: "hilfe" }, "Bedenkzeit"), dauer.el,
    knopf("Auf die Merkliste", () => halteFest("aufschieben", { pruefTermin: plusTage(heute, dauer.wert()) }), vorschlagen ? "breit" : "breit zweit"),
    h("hr", { class: "trenner" }),
    eingabe.art === "sofort" && z.einstellungen.shoppingUmschlagId ? ausgabeHaken.el : null,
    h("div", { class: "knoepfe" },
      knopf("Ich kaufe es", () => halteFest("kaufen"), vorschlagen ? "zweit" : ""),
      knopf("Ich verzichte", () => halteFest("verzichten"), "zweit")),
    eingabe.art !== "sofort" ? h("p", { class: "hilfe" }, "Bei „Ich kaufe es“ trägst du danach die Raten bzw. den Zahlungstermin ein.") : null));

  return teile;
}

/** Nach „kaufen“ mit Raten oder „später bezahlen“ geht es zum vorbelegten Formular im Ratentracker. */
function folgeAdresse(ergebnisWort, preis, rate, anzahl) {
  if (ergebnisWort === "aufschieben") return "#/merkliste";
  if (ergebnisWort !== "kaufen") return "#/";
  if (eingabe.art === "raten" && rate > 0 && anzahl > 0) {
    return `#/raten/neu?${new URLSearchParams({ art: "ratenkauf", betrag: String(rate), anzahl: String(anzahl), rhythmus: eingabe.rhythmus, erste: eingabe.erste, preis: String(preis), bezeichnung: eingabe.was })}`;
  }
  if (eingabe.art === "ziel") {
    return `#/raten/neu?${new URLSearchParams({ art: "zielkauf", betrag: String(preis), erste: eingabe.zieldatum, bezeichnung: eingabe.was })}`;
  }
  return "#/";
}
