// „Kauf prüfen“ und Umrechnung (A-S2, A-S9, UC2, UC7): Preis in Bezugsgrößen, Spielraum vor und nach dem Kauf,
// Sofortzahlung und Ratenkauf nebeneinander. ShopWell empfiehlt nichts und blockiert nichts (18.5 A-S2 Nr. 4).

import { h, karte, feld } from "../dom.js";
import { stichtag, spielraum, kaufPruefen, monatsplan } from "../../kern/budget.js";
import { bezugsgroessen, umrechnungText } from "../../kern/umrechnung.js";
import { RHYTHMEN } from "../../kern/faelligkeiten.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, monatVon, monatsname, tageZwischen, plusMonate } from "../../kern/datum.js";
import { neueId } from "../../kern/id.js";

// Eingaben bleiben erhalten, solange die Seite offen ist.
const eingabe = { was: "", preis: "", rate: "", anzahl: "", rhythmus: "monatlich", erste: "", zieldatum: "" };

export function kauf(ctx) {
  const heute = ctx.heute();
  if (!eingabe.erste) eingabe.erste = plusMonate(heute, 1);

  const ergebnis = h("div", {});
  const felder = {
    was: feld({ label: "Was möchtest du kaufen?", wert: eingabe.was, platzhalter: "z. B. Jacke" }),
    preis: feld({ label: "Preis in €", art: "betrag", wert: leseBetrag(eingabe.preis), platzhalter: "z. B. 120,00", pflicht: true }),
    rate: feld({ label: "Rate in € (freiwillig)", art: "betrag", wert: leseBetrag(eingabe.rate), platzhalter: "z. B. 30,00" }),
    anzahl: feld({ label: "Anzahl Raten", art: "zahl", wert: eingabe.anzahl, min: 1, platzhalter: "z. B. 4" }),
    rhythmus: feld({ label: "Rhythmus der Raten", art: "auswahl", optionen: Object.fromEntries(Object.entries(RHYTHMEN).filter(([k]) => k !== "einmalig")), wert: eingabe.rhythmus }),
    erste: feld({ label: "Erste Rate am", art: "datum", wert: eingabe.erste }),
    zieldatum: feld({ label: "„Später bezahlen“: zahlen bis", art: "datum", wert: eingabe.zieldatum, hilfe: "Leer lassen, wenn du das nicht vergleichen willst." }),
  };
  const aktualisieren = () => {
    for (const [k, f] of Object.entries(felder)) eingabe[k] = f.eingabe.value;
    ergebnis.replaceChildren(...auswerten(ctx, heute));
  };
  for (const f of Object.values(felder)) {
    f.eingabe.addEventListener("input", aktualisieren);
    f.eingabe.addEventListener("change", aktualisieren);
  }
  aktualisieren();

  return h("div", {},
    karte("Kauf prüfen und umrechnen",
      felder.was.el, felder.preis.el,
      h("details", { open: !!eingabe.rate }, h("summary", {}, "Ratenkauf vergleichen"),
        h("div", { class: "reihe" }, felder.rate.el, felder.anzahl.el), felder.rhythmus.el, felder.erste.el),
      h("details", { open: !!eingabe.zieldatum }, h("summary", {}, "„Später bezahlen“ vergleichen"), felder.zieldatum.el)),
    ergebnis);
}

function auswerten(ctx, heute) {
  const z = ctx.z;
  const preis = leseBetrag(eingabe.preis);
  if (!preis || preis <= 0) return [h("p", { class: "leise" }, "Gib einen Preis ein. Die Rechnung läuft auf deinem Gerät, auch ohne Netz.")];

  const bis = stichtag(z, heute);
  const s = spielraum(z, bis, heute);
  const plan = monatsplan(z, monatVon(heute));
  const kontext = { spielraum: s?.spielraum, tageBisStichtag: tageZwischen(heute, bis) + 1, monatseinkommen: plan.einkommen };
  const einheiten = bezugsgroessen(z, kontext);
  const rate = leseBetrag(eingabe.rate);
  const anzahl = Math.round(Number(eingabe.anzahl));
  const k = kaufPruefen(z, bis, heute, { preis, rate, anzahl, rhythmus: eingabe.rhythmus, erste: eingabe.erste,
    zieldatum: eingabe.zieldatum });

  const teile = [];

  teile.push(karte(`${euro(preis)} sind …`,
    einheiten.length ? h("ul", { class: "liste" }, ...einheiten.map((b) => h("li", { class: "zeile" }, h("span", { class: "haupt" }, umrechnungText(preis, b)))))
      : h("p", { class: "leise" }, "Stell unter ", h("a", { href: "#/mehr" }, "Mehr"), " deinen Stundenlohn oder eigene Einheiten ein (z. B. Kinoabende), dann rechnet ShopWell den Preis um."),
    einheiten.length ? h("p", { class: "leise" }, "Eigene Einheiten und Stundenlohn änderst du unter ", h("a", { href: "#/mehr" }, "Mehr"), ".") : null));

  if (!s) {
    teile.push(karte("Spielraum", h("p", {}, "Trag zuerst deinen Kontostand ein (", h("a", { href: "#/" }, "Übersicht"), "), dann zeigt ShopWell den Spielraum vor und nach dem Kauf.")));
    return teile;
  }

  const spalten = [["Sofort", k.sofort.nachher]];
  if (k.raten) spalten.push([`${anzahl} Raten`, k.raten.nachher]);
  if (k.ziel) spalten.push(["Später", k.ziel.nachher]);
  const raster = h("div", { class: "vergleich", style: `grid-template-columns: 1.3fr ${"1fr ".repeat(spalten.length)}` },
    h("span", { class: "kopfzelle" }, `bis ${deutsch(bis)}`), ...spalten.map(([t]) => h("span", { class: "kopfzelle zahl" }, t)),
    h("span", {}, "Spielraum vorher"), ...spalten.map(() => h("span", { class: "zahl" }, euro(k.vorher))),
    h("strong", {}, "Spielraum nachher"), ...spalten.map(([, w]) => h("strong", { class: "zahl" }, euro(w))));

  const umschlag = plan.umschlaege.find((u) => u.id === z.einstellungen.shoppingUmschlagId);
  teile.push(karte("Spielraum vor und nach dem Kauf", raster,
    s.hinweise.length ? h("p", { class: "leise" }, `Hinweis: ${s.hinweise.join(" ")}`) : null,
    umschlag ? h("p", {}, `Umschlag ${umschlag.name}: ${euro(umschlag.uebrig)} übrig, nach dem Kauf ${euro(umschlag.uebrig - preis)}.`) : null,
    k.raten ? [
      h("h3", {}, "Ratenkauf"),
      h("div", { class: "zeile" }, h("span", { class: "haupt" }, `Summe aller ${anzahl} Raten`), h("span", { class: "zahl" }, euro(k.raten.teilzahlungspreis))),
      h("div", { class: "zeile" }, h("span", { class: "haupt" }, k.raten.mehrkosten >= 0 ? "Mehrkosten gegenüber Sofortzahlung" : "Weniger als der Preis (Eingabe prüfen?)"), h("span", { class: "zahl" }, euro(Math.abs(k.raten.mehrkosten)))),
      h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Letzte Rate"), h("span", { class: "zahl" }, deutsch(k.raten.letzte))),
      h("p", { class: "leise" }, "Raten nach dem Stichtag fehlen im Spielraum oben. So verteilt sich die Gesamtbelastung:"),
      ...k.raten.monate.map((m) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, monatsname(m.monat)),
        h("span", { class: "zahl" }, `${euro(m.vorher)} → ${euro(m.nachher)}`))),
    ] : null,
    k.ziel && !k.ziel.imZeitraum ? h("p", { class: "leise" }, `„Später bezahlen“ am ${deutsch(k.ziel.datum)} liegt nach dem Stichtag. Der Betrag fehlt dann im nächsten Zeitraum.`) : null,
    h("p", { class: "leise" }, "ShopWell empfiehlt nichts. Du entscheidest."),
  ));

  teile.push(karte("Entscheidung festhalten (freiwillig)",
    h("div", { class: "knoepfe" },
      ...(k.raten ? [h("a", { class: "knopf", href: `#/raten/neu?${new URLSearchParams({ art: "ratenkauf", betrag: String(rate), anzahl: String(anzahl), rhythmus: eingabe.rhythmus, erste: eingabe.erste, preis: String(preis), bezeichnung: eingabe.was })}` }, "Als Ratenkauf eintragen")] : []),
      ...(k.ziel ? [h("a", { class: "knopf zweit", href: `#/raten/neu?${new URLSearchParams({ art: "zielkauf", betrag: String(preis), erste: k.ziel.datum, bezeichnung: eingabe.was })}` }, "Als „später bezahlen“ eintragen")] : []),
      h("button", { type: "button", class: "knopf zweit", onclick: () => {
        ctx.aendern((zz) => {
          zz.umsaetze.push({ id: neueId(), datum: heute, betrag: -preis, gegenpartei: eingabe.was || "Kauf", text: "", quelle: "hand",
            umschlagId: zz.einstellungen.shoppingUmschlagId || null });
        }, "Als Ausgabe erfasst.");
      } }, "Sofort gekauft: als Ausgabe erfassen"),
    ),
    h("p", { class: "leise" }, "Gekauft wird weiter im Shop. ShopWell greift dort nicht ein.")));

  return teile;
}
