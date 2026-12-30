// Übersicht „Dein Monat“ nach dem Pitch-Wireframe: Spielraum bis Stichtag (A-S1, J-S1, M-E4), nächste Raten,
// Umschläge, Schalter. Der Rechenweg ist immer aufklappbar (M-E4: nie nur eine Zahl).

import { h, knopf, balken, maskottchen, schalter, avatar, abschnitt } from "../dom.js";
import { stichtag, spielraum, monatsplan, referenz } from "../../kern/budget.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, deutschKurz, monatsende, monatVon, plusMonate } from "../../kern/datum.js";
import { istVeraltet } from "../../kern/kurzbefehl.js";
import { leererZustand } from "../../kern/zustand.js";
import { bezugsgroessen, umrechnungText } from "../../kern/umrechnung.js";
import { anzahlTermine, RHYTHMEN, ratenUebersicht } from "../../kern/faelligkeiten.js";
import { merkliste } from "../../kern/kaufentscheidung.js";
import { uebertragen } from "./blocker.js";

export const ART_KURZ = { ratenkauf: "Ratenkauf", zielkauf: "Später bezahlen", kredit: "Kredit", wiederkehrend: "Fixkosten", einmalig: "Rechnung" };

/** Ganze Euro für große Zahlen („412 €“), sonst mit Cent. */
export function euroRund(cent) {
  if (cent == null) return "–";
  return Math.abs(cent) >= 10000 || cent % 100 === 0 ? `${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(Math.round(cent / 100))} €` : euro(cent);
}

export function uebersicht(ctx) {
  const z = ctx.z;
  const heute = ctx.heute();
  const bis = stichtag(z, heute);
  const s = spielraum(z, bis, heute);
  const name = z.einstellungen.name;

  return h("div", {},
    h("header", { class: "seitenkopf" },
      h("div", {}, h("div", { class: "gruss" }, name ? `Hallo ${name}` : "Hallo"), h("h1", {}, "Dein Monat")),
      h("a", { href: "#/profil", "aria-label": "Profil" }, maskottchen(64, { klein: true, label: "Profil" }))),
    z.beispiel ? h("div", { class: "hinweis" }, h("strong", {}, "Beispieldaten. "), "Alle Beträge sind erfunden. ",
      knopf("Neu anfangen", () => { if (confirm("Beispieldaten löschen und mit deinen eigenen Angaben anfangen?")) { ctx.ersetzen(leererZustand()); ctx.gehe("#/start"); } }, "klein zweit")) : null,
    s ? heldKarte(ctx, s, bis) : ohneKontostand(),
    h("div", { class: "knoepfe" },
      h("a", { class: "knopf", href: "#/kauf" }, "Kauf prüfen"),
      h("a", { class: "knopf zweit", href: "#/pause?app=" }, "Ich will shoppen")),
    hinweise(ctx, heute),
    naechsteRaten(ctx, s, heute),
    umschlagAbschnitt(ctx, heute),
    h("hr", { class: "trenner" }),
    schalterAbschnitt(ctx),
  );
}

function ohneKontostand() {
  return h("div", { class: "held" },
    h("div", { class: "held-label" }, "Dein Spielraum"),
    h("p", {}, "Trag deinen Kontostand ein, dann siehst du hier, was dir bis Monatsende von deinem Geld bleibt."),
    h("div", { class: "knoepfe" }, h("a", { class: "knopf", href: "#/profil" }, "Kontostand eintragen")));
}

function heldKarte(ctx, s, bis) {
  const z = ctx.z;
  const heute = ctx.heute();
  const raten = s.belastungPosten.filter((p) => p.art !== "wiederkehrend").reduce((x, p) => x + p.betrag, 0);
  const fix = s.belastungPosten.filter((p) => p.art === "wiederkehrend").reduce((x, p) => x + p.betrag, 0);
  const werte = [
    ["Kontostand", euroRund(s.referenz.kontostand)],
    s.einkommen ? ["Einkommen", `+${euroRund(s.einkommen)}`] : null,
    ["Offene Raten", raten ? `−${euroRund(raten)}` : "0 €"],
    ["Fixkosten", fix ? `−${euroRund(fix)}` : "0 €"],
  ].filter(Boolean);
  const stunden = bezugsgroessen(z).find((b) => b.id === "stunden");
  const satz = s.spielraum >= 0
    ? `Bis ${deutsch(bis)} bleiben dir von deinem Geld ${euro(s.spielraum)}, wenn alle eingetragenen Zahlungen bezahlt sind.`
    : `Bis ${deutsch(bis)} fehlen ${euro(-s.spielraum)}, wenn alle eingetragenen Zahlungen bezahlt sind.`;

  const stichtagFeld = h("input", {
    type: "date", value: bis, min: heute, "aria-label": "Stichtag", class: "eingabe-gross",
    onchange: (e) => ctx.aendern((zz) => { zz.einstellungen.stichtag = e.target.value === monatsende(heute) ? null : e.target.value || null; }),
  });

  return h("section", { class: "held", "aria-label": "Spielraum" },
    h("div", { class: "held-label" }, `Spielraum bis ${deutschKurz(bis)}`),
    h("div", { class: "held-zahl", "aria-label": satz }, euroRund(s.spielraum)),
    h("div", { class: `held-werte${werte.length > 3 ? " vier" : ""}`, style: werte.length > 3 ? "grid-template-columns:1fr 1fr" : null },
      ...werte.map(([l, w]) => h("div", {}, h("span", {}, l), h("strong", {}, w)))),
    stunden && z.einstellungen.zeigeStunden !== false && s.spielraum > 0 ? h("p", { class: "held-satz" }, `Das sind ${umrechnungText(s.spielraum, stunden).replace("≈ ", "etwa ")}.`) : null,
    h("details", {},
      h("summary", {}, "So rechnen wir"),
      h("p", { class: "held-satz" }, satz),
      h("div", { class: "zeile" }, h("span", { class: "haupt" }, `Kontostand vom ${deutsch(s.referenz.basisDatum)}`), h("span", { class: "zahl" }, euro(s.referenz.basisBetrag))),
      s.referenz.umsaetzeSeitBasis ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, `${s.referenz.umsaetzeSeitBasis} Umsätze seitdem`), h("span", { class: "zahl" }, euro(s.referenz.kontostand - s.referenz.basisBetrag))) : null,
      ...s.einkommenPosten.map((p) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, `+ ${p.bezeichnung} (${deutschKurz(p.datum)})`), h("span", { class: "zahl" }, euro(p.betrag)))),
      ...s.belastungPosten.map((p) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, `− ${p.bezeichnung} (${deutschKurz(p.datum)})`), h("span", { class: "zahl" }, euro(-p.betrag)))),
      h("div", { class: "zeile summe" }, h("span", { class: "haupt" }, "Spielraum"), h("span", { class: "zahl" }, euro(s.spielraum))),
      h("div", { class: "feld" }, h("label", {}, "Stichtag ändern"), stichtagFeld),
      h("p", { class: "held-satz" }, "Ohne Dispo. Raten bis zum Datum deines Kontostands gelten als bezahlt, spätere als offen. Jede Rate kannst du einzeln umstellen."),
      s.hinweise.length ? h("ul", { class: "held-satz" }, ...s.hinweise.map((x) => h("li", {}, x))) : null),
  );
}

function hinweise(ctx, heute) {
  const z = ctx.z;
  const teile = [];
  const faellig = merkliste(z, heute).filter((b) => b.zustand === "faellig");
  if (faellig.length) {
    teile.push(h("a", { class: "hinweis eintrag ohne-avatar", href: "#/merkliste" },
      h("span", {}, h("span", { class: "titel" }, `Möchtest du ${faellig[0].was ? `„${faellig[0].was}“` : "es"} noch?`), h("br"),
        h("span", { class: "unter" }, faellig.length > 1 ? `${faellig.length} Bedenkzeiten sind vorbei.` : "Deine Bedenkzeit ist vorbei.")),
      h("span", { class: "betrag" }, "›")));
  }
  const k = z.einstellungen.kurzbefehl;
  if (!k.schritte.fertig) {
    teile.push(h("a", { class: "hinweis eintrag ohne-avatar", href: "#/blocker" },
      h("span", {}, h("span", { class: "titel" }, "Pause vor Shopping-Apps einrichten"), h("br"),
        h("span", { class: "unter" }, "Dein iPhone zeigt dann beim Öffnen einer Shopping-App deinen Spielraum. Mit fertigen Kurzbefehlen in wenigen Minuten.")),
      h("span", { class: "betrag" }, "›")));
  } else if (istVeraltet(z, heute)) {
    teile.push(h("div", { class: "hinweis" }, h("p", {}, "Dein Spielraum hat sich geändert. Die Mitteilung vor Shopping-Apps zeigt noch den alten Stand."),
      knopf("Aufs iPhone übertragen", () => uebertragen(ctx), "klein")));
  }
  return teile.length ? h("div", {}, ...teile) : null;
}

function naechsteRaten(ctx, s, heute) {
  const z = ctx.z;
  const link = h("a", { href: "#/raten" }, "Alle");
  const refDatum = referenz(z)?.datum ?? null;
  // Die nächsten offenen Beträge ab heute, unabhängig vom Stichtag (je Zahlungsverpflichtung der nächste).
  const kommend = z.verpflichtungen
    .map((v) => ({ v, t: ratenUebersicht(v, refDatum, z.umsaetze, heute, plusMonate(heute, 3)).termine.find((x) => x.status === "offen" && x.datum >= heute) }))
    .filter((x) => x.t)
    .sort((a, b) => (a.t.datum < b.t.datum ? -1 : 1))
    .slice(0, 3);
  const ueberfaellig = s ? s.belastungPosten.filter((p) => p.datum < heute) : [];
  if (!kommend.length) {
    return abschnitt("Nächste Raten", link, h("p", { class: "leise" }, "Keine offenen Raten in den nächsten drei Monaten."),
      h("a", { class: "knopf zweit klein", href: "#/raten/neu" }, "+ Rate eintragen"));
  }
  return abschnitt("Nächste Raten", link,
    ueberfaellig.length ? h("p", { class: "leise" }, `${ueberfaellig.length} Betrag/Beträge vor heute sind noch als offen markiert.`) : null,
    ...kommend.map(({ v, t }) => {
      const n = anzahlTermine(v);
      const unter = v.art === "wiederkehrend" ? `${RHYTHMEN[v.rhythmus]} · fällig ${deutschKurz(t.datum)}`
        : n > 1 ? `Rate ${t.nr} von ${n} · fällig ${deutschKurz(t.datum)}` : `fällig ${deutschKurz(t.datum)}`;
      return h("a", { class: "eintrag", href: `#/raten/${encodeURIComponent(v.id)}` },
        avatar(v.bezeichnung),
        h("span", {}, h("span", { class: "titel" }, `${v.bezeichnung} · ${ART_KURZ[v.art] || ""}`), h("br"), h("span", { class: "unter" }, unter)),
        h("span", { class: "betrag" }, euro(t.betrag)));
    }));
}

function umschlagAbschnitt(ctx, heute) {
  const z = ctx.z;
  const plan = monatsplan(z, monatVon(heute));
  const link = h("a", { href: "#/umschlaege" }, "Anpassen");
  if (!plan.umschlaege.length) {
    return abschnitt("Deine Umschläge", link,
      h("p", { class: "leise" }, "Verteil dein Geld auf Umschläge, z. B. Shopping, Essen gehen, Freizeit. So siehst du, was im Monat übrig ist."),
      h("a", { class: "knopf zweit klein", href: "#/umschlaege" }, "+ Umschlag anlegen"));
  }
  const ganz = (c) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(Math.round(c / 100));
  return abschnitt("Deine Umschläge", link,
    ...plan.umschlaege.map((u) => h("a", { class: "budget", href: `#/umschlaege/${encodeURIComponent(u.id)}` },
      h("div", { class: "budget-zeile" }, h("span", {}, u.name), h("strong", {}, `${ganz(u.ausgegeben)} / ${ganz(u.planbetrag)} €`)),
      balken(u.planbetrag ? u.ausgegeben / u.planbetrag : 0, `${u.name}: ${euro(u.ausgegeben)} von ${euro(u.planbetrag)} ausgegeben, ${u.uebrig >= 0 ? `${euro(u.uebrig)} übrig` : `${euro(-u.uebrig)} über Plan`}`,
        u.id === z.einstellungen.shoppingUmschlagId))),
    h("div", { class: "knoepfe" },
      h("a", { class: "knopf zweit klein", href: "#/umschlaege" }, "+ Ausgabe"),
      h("a", { class: "knopf zweit klein", href: "#/umsaetze" }, plan.ohneUmschlag.anzahl ? `Umsätze (${plan.ohneUmschlag.anzahl} offen)` : "Umsätze")));
}

function schalterAbschnitt(ctx) {
  const e = ctx.z.einstellungen;
  return h("section", { "aria-label": "Einstellungen" },
    schalter(`Bedenkzeit vorschlagen ab ${euroRund(e.kaufpauseAb || 5000)}`, e.kaufpauseAb != null, (an) => ctx.aendern((z) => { z.einstellungen.kaufpauseAb = an ? 5000 : null; })),
    schalter("Umschlag in der Mitteilung", e.umschlagInMitteilung !== false, (an) => ctx.aendern((z) => { z.einstellungen.umschlagInMitteilung = an; })),
    schalter("Preis in Arbeitsstunden", e.zeigeStunden !== false && !!e.stundenlohn, (an) => {
      if (an && !e.stundenlohn) {
        const wert = prompt("Dein Stundenlohn netto in € (z. B. 14,00):");
        const cent = leseBetrag(wert);
        if (!cent || cent <= 0) { ctx.zeichne(); return; }
        ctx.aendern((z) => { z.einstellungen.stundenlohn = cent; z.einstellungen.zeigeStunden = true; }, "Stundenlohn gespeichert.");
        return;
      }
      ctx.aendern((z) => { z.einstellungen.zeigeStunden = an; });
    }),
  );
}
