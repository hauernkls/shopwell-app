// Übersicht: Spielraum bis Stichtag mit Rechenweg (A-S1, J-S1, M-E4), nächste Fälligkeiten, Umschläge, Pause.

import { h, karte, feld, knopf, balken } from "../dom.js";
import { stichtag, spielraum, monatsplan } from "../../kern/budget.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, deutschKurz, monatsende, monatVon, tageZwischen } from "../../kern/datum.js";
import { istVeraltet } from "../../kern/kurzbefehl.js";
import { beispielZustand, leererZustand } from "../../kern/zustand.js";
import { bezugsgroessen, umrechnungText } from "../../kern/umrechnung.js";
import { uebertragen } from "./blocker.js";

export function uebersicht(ctx) {
  const z = ctx.z;
  const heute = ctx.heute();
  const bis = stichtag(z, heute);
  const s = spielraum(z, bis, heute);
  return h("div", {},
    z.beispiel ? beispielHinweis(ctx) : null,
    s ? spielraumKarte(ctx, s, bis, heute) : ersteSchritte(ctx),
    pauseKarte(ctx, heute),
    s ? naechsteKarte(s, heute) : null,
    umschlagKarte(ctx, heute),
  );
}

function beispielHinweis(ctx) {
  return h("section", { class: "karte hinweis" },
    h("p", {}, h("strong", {}, "Beispieldaten. "), "Alle Beträge sind erfunden und dienen nur zum Ausprobieren."),
    h("div", { class: "knoepfe" }, knopf("Beispieldaten entfernen", () => {
      if (confirm("Alle Beispieldaten löschen und neu anfangen?")) ctx.ersetzen(leererZustand(), "Beispieldaten entfernt.");
    }, "klein zweit")));
}

function ersteSchritte(ctx) {
  const betrag = feld({ label: "Kontostand heute in €", art: "betrag", pflicht: true, platzhalter: "z. B. 640,00" });
  const datum = feld({ label: "Stand vom", art: "datum", wert: ctx.heute() });
  const form = h("form", {
    onsubmit: (e) => {
      e.preventDefault();
      const b = leseBetrag(betrag.eingabe.value);
      if (b === null) { ctx.meldung("Bitte einen Betrag eingeben, z. B. 640,00."); return; }
      ctx.aendern((z) => { z.einstellungen.kontostand = { betrag: b, datum: datum.eingabe.value || ctx.heute() }; }, "Kontostand gespeichert.");
    },
  }, betrag.el, datum.el, h("div", { class: "knoepfe" }, h("button", { class: "knopf", type: "submit" }, "Speichern")));

  return karte("Willkommen bei ShopWell",
    h("p", {}, "ShopWell zeigt dir vor dem Kauf deinen Spielraum: was dir bis zum Stichtag von deinem Geld bleibt, wenn alle Raten und Rechnungen bezahlt sind."),
    h("ol", { class: "schritte" },
      h("li", {}, "Kontostand eintragen (hier)."),
      h("li", {}, h("a", { href: "#/mehr" }, "Einkommen"), " und ", h("a", { href: "#/raten/neu" }, "Raten und feste Zahlungen"), " eintragen oder ", h("a", { href: "#/umsaetze" }, "Kontoauszug (CSV) hochladen"), "."),
      h("li", {}, h("a", { href: "#/umschlaege" }, "Umschläge"), " für den Monat füllen."),
      h("li", {}, h("a", { href: "#/blocker" }, "Pause vor Shopping-Apps"), " einrichten (iPhone)."),
    ),
    form,
    h("p", { class: "leise" }, "Nur ausprobieren?"),
    knopf("Beispieldaten laden", () => ctx.ersetzen(beispielZustand(ctx.heute()), "Beispieldaten geladen."), "zweit"),
  );
}

function spielraumKarte(ctx, s, bis, heute) {
  const z = ctx.z;
  const positiv = s.spielraum >= 0;
  const satz = positiv
    ? `Bis ${deutsch(bis)} bleiben dir von deinem Geld ${euro(s.spielraum)}, wenn alle eingetragenen Zahlungen bezahlt sind.`
    : `Bis ${deutsch(bis)} fehlen ${euro(-s.spielraum)}, wenn alle eingetragenen Zahlungen bezahlt sind.`;

  const stichtagFeld = h("input", {
    type: "date", value: bis, min: heute, "aria-label": "Stichtag",
    onchange: (e) => ctx.aendern((zz) => { zz.einstellungen.stichtag = e.target.value === monatsende(heute) ? null : e.target.value || null; }),
  });

  const stunden = bezugsgroessen(z).find((b) => b.id === "stunden");
  const rechenweg = h("details", {},
    h("summary", {}, "So rechnen wir"),
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, `Kontostand (Stand ${deutsch(s.referenz.basisDatum)})`), h("span", { class: "zahl" }, euro(s.referenz.basisBetrag))),
    s.referenz.umsaetzeSeitBasis ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, `${s.referenz.umsaetzeSeitBasis} Umsätze seitdem`), h("span", { class: "zahl" }, euro(s.referenz.kontostand - s.referenz.basisBetrag))) : null,
    ...s.einkommenPosten.map((p) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, `+ ${p.bezeichnung} (${deutschKurz(p.datum)})`), h("span", { class: "zahl" }, euro(p.betrag)))),
    ...s.belastungPosten.map((p) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, `− ${p.bezeichnung}${p.glaeubiger ? ` · ${p.glaeubiger}` : ""} (${deutschKurz(p.datum)})`), h("span", { class: "zahl" }, euro(-p.betrag)))),
    h("div", { class: "zeile summe" }, h("span", { class: "haupt" }, "Spielraum"), h("span", { class: "zahl" }, euro(s.spielraum))),
    h("p", { class: "leise" }, "Ohne Kreditlinien (Dispo). Raten bis zum Datum deines Kontostands gelten als bezahlt, spätere als offen. Du kannst jede Rate einzeln umstellen."),
  );

  return h("section", { class: "karte" },
    h("h2", {}, "Dein Spielraum"),
    h("div", { class: "gross" }, euro(s.spielraum)),
    h("p", { class: "satz" }, satz),
    stunden && positiv ? h("p", { class: "leise" }, umrechnungText(s.spielraum, stunden)) : null,
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Gesamtbelastung bis Stichtag"), h("span", { class: "zahl" }, euro(s.gesamtbelastung))),
    h("div", { class: "zeile" }, h("label", { class: "haupt" }, "Stichtag"), stichtagFeld),
    s.hinweise.length ? h("ul", { class: "leise" }, ...s.hinweise.map((x) => h("li", {}, x))) : null,
    rechenweg,
    h("div", { class: "knoepfe" }, h("a", { class: "knopf", href: "#/kauf" }, "Kauf prüfen und umrechnen")),
  );
}

function pauseKarte(ctx, heute) {
  const k = ctx.z.einstellungen.kurzbefehl;
  if (!k.schritte.fertig) {
    return h("section", { class: "karte hinweis" },
      h("h2", {}, "Pause vor Shopping-Apps"),
      h("p", {}, "Öffnest du eine Shopping-App, zeigt dein iPhone eine Mitteilung mit deinem Spielraum. ShopWell führt dich durch die Einrichtung (ca. 5 Minuten)."),
      h("div", { class: "knoepfe" }, h("a", { class: "knopf", href: "#/blocker" }, "Einrichten")));
  }
  if (!istVeraltet(ctx.z, heute)) {
    return h("p", { class: "leise" }, `Mitteilung auf dem iPhone ist aktuell (übertragen ${k.letzteUebertragung.slice(11, 16)} Uhr).`);
  }
  return h("section", { class: "karte hinweis" },
    h("p", {}, "Dein Spielraum hat sich geändert. Die Mitteilung vor Shopping-Apps zeigt noch den alten Stand."),
    h("div", { class: "knoepfe" }, knopf("Stand aufs iPhone übertragen", () => uebertragen(ctx))));
}

function naechsteKarte(s, heute) {
  const kommend = s.belastungPosten.filter((p) => p.datum >= heute).slice(0, 5);
  const ueberfaellig = s.belastungPosten.filter((p) => p.datum < heute);
  if (!kommend.length && !ueberfaellig.length) return null;
  return karte("Nächste Fälligkeiten",
    ueberfaellig.length ? h("p", { class: "leise" }, `${ueberfaellig.length} Betrag/Beträge vor heute sind als offen markiert.`) : null,
    ...kommend.map((p) => h("a", { class: "zeile", href: `#/raten/${encodeURIComponent(p.id)}` },
      h("span", { class: "haupt" }, h("span", {}, p.bezeichnung), h("br"), h("small", {}, `${deutsch(p.datum)} · in ${tageZwischen(heute, p.datum)} Tagen`)),
      h("span", { class: "zahl" }, euro(p.betrag)))),
    h("p", {}, h("a", { href: "#/raten" }, "Alle Raten und Zahlungsverpflichtungen")),
  );
}

function umschlagKarte(ctx, heute) {
  const plan = monatsplan(ctx.z, monatVon(heute));
  if (!plan.umschlaege.length) {
    return karte("Umschläge", h("p", {}, "Verteile dein Einkommen auf Umschläge, z. B. Lebensmittel, Shopping, Freizeit. So siehst du je Bereich, was im Monat übrig ist."),
      h("a", { href: "#/umschlaege" }, "Umschläge anlegen"));
  }
  return karte("Umschläge diesen Monat",
    ...plan.umschlaege.map((u) => h("a", { class: "zeile", href: "#/umschlaege" },
      h("span", { class: "haupt" }, h("span", {}, u.name), balken(u.planbetrag ? u.ausgegeben / u.planbetrag : 0, `${u.name}: ${euro(u.ausgegeben)} von ${euro(u.planbetrag)} ausgegeben`)),
      h("span", { class: "zahl" }, u.uebrig >= 0 ? `${euro(u.uebrig)} übrig` : `${euro(-u.uebrig)} über Plan`))),
    plan.ohneUmschlag.anzahl ? h("p", { class: "leise" }, h("a", { href: "#/umsaetze" }, `${plan.ohneUmschlag.anzahl} Ausgaben ohne Umschlag (${euro(plan.ohneUmschlag.summe)})`)) : null,
  );
}
