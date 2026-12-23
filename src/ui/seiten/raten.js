// Ratentracker: Ratenkäufe, „später bezahlen“, Kredite und wiederkehrende Zahlungsverpflichtungen (A-S4, UC5, UC6).

import { h, karte, feld, knopf, herunterladen, balken, avatar, unterkopf } from "../dom.js";
import { ARTEN, RHYTHMEN, ratenUebersicht, istBefristet, jeMonat } from "../../kern/faelligkeiten.js";
import { referenz, belastungJeMonat } from "../../kern/budget.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, deutschKurz, monatVon, monatsname, plusMonate, istISO } from "../../kern/datum.js";
import { erzeugeICS } from "../../kern/ics.js";
import { wiederkehrendeVorschlaege } from "../../kern/erkennung.js";
import { neueId } from "../../kern/id.js";

const QUELLEN = { "": "–", Bestellbestätigung: "Bestellbestätigung", Zahlungsplan: "Zahlungsplan", Kontoauszug: "Kontoauszug",
  "Kundenkonto des Anbieters": "Kundenkonto des Anbieters", Rechnung: "Rechnung", Vertrag: "Vertrag", "mündliche Auskunft": "mündliche Auskunft" };

export function raten(ctx, r) {
  const [, id, aktion] = r.pfad;
  if (id === "neu") return formular(ctx, null, r);
  if (id && aktion === "bearbeiten") return formular(ctx, ctx.z.verpflichtungen.find((v) => v.id === id));
  if (id) return detail(ctx, id);
  return liste(ctx);
}

function liste(ctx) {
  const z = ctx.z;
  const heute = ctx.heute();
  const refDatum = referenz(z)?.datum ?? null;
  const daten = z.verpflichtungen.map((v) => ({ v, u: ratenUebersicht(v, refDatum, z.umsaetze, heute, plusMonate(heute, 12)) }));
  const befristet = daten.filter((d) => istBefristet(d.v)).sort((a, b) => Number(a.u.beendet) - Number(b.u.beendet) || ((a.u.naechste?.datum || "9") < (b.u.naechste?.datum || "9") ? -1 : 1));
  const laufend = befristet.filter((d) => !d.u.beendet);
  const wiederkehrend = daten.filter((d) => !istBefristet(d.v));
  const monat = belastungJeMonat(z.verpflichtungen, monatVon(heute), 3);
  const rest = laufend.reduce((s, d) => s + d.u.restbetrag, 0);

  const kopf = h("div", {},
    h("header", { class: "seitenkopf" }, h("div", {}, h("div", { class: "gruss" }, "Alle Anbieter an einem Ort"), h("h1", {}, "Raten"))),
    h("div", { class: "held" },
      h("div", { class: "held-label" }, "Noch offen aus Raten und später bezahlen"),
      h("div", { class: "held-zahl" }, euro(rest)),
      h("div", { class: "held-werte" }, ...monat.map((m) => h("div", {}, h("span", {}, monatsname(m.monat).split(" ")[0]), h("strong", {}, euro(m.betrag))))),
      h("p", { class: "held-satz" }, `${laufend.length} laufende Ratenpläne. Darunter: was je Monat fällig ist, inklusive Fixkosten.`)),
    h("div", { class: "knoepfe" },
      h("a", { class: "knopf", href: "#/raten/neu" }, "+ Rate oder Fixkosten"),
      knopf("In den Kalender", () => kalender(ctx), "zweit")),
  );

  const karteRate = ({ v, u }) => h("a", { class: "eintrag", href: `#/raten/${encodeURIComponent(v.id)}` },
    avatar(v.glaeubiger || v.bezeichnung),
    h("span", {},
      h("span", { class: "titel" }, `${v.bezeichnung}${v.glaeubiger ? ` · ${v.glaeubiger}` : ""}`), h("br"),
      h("span", { class: "unter" }, u.beendet ? "abbezahlt" : [
        u.anzahl > 1 ? `${u.gezahltAnzahl} von ${u.anzahl} Raten gezahlt` : ARTEN[v.art],
        u.naechste ? ` · nächste ${deutschKurz(u.naechste.datum)}` : "",
        u.ueberfaellig.length ? ` · ${u.ueberfaellig.length} offen vor heute` : "",
      ].join("")),
      u.anzahl > 1 && !u.beendet ? balken(u.gezahltAnzahl / u.anzahl, `${u.gezahltAnzahl} von ${u.anzahl} gezahlt`) : null),
    h("span", { class: "betrag" }, u.beendet ? "✓" : euro(u.restbetrag)));

  const vorschlaege = wiederkehrendeVorschlaege(z);

  return h("div", {}, kopf,
    h("section", { class: "abschnitt" }, h("div", { class: "abschnitt-kopf" }, h("h2", {}, "Ratenpläne")),
      befristet.length ? null : h("p", { class: "leise" }, "Noch keine Ratenpläne. Tipp: Lade unter ", h("a", { href: "#/umsaetze" }, "Umsätze"), " einen Kontoauszug hoch, ShopWell schlägt Raten vor."),
      ...befristet.map(karteRate)),
    h("section", { class: "abschnitt" }, h("div", { class: "abschnitt-kopf" }, h("h2", {}, "Fixkosten")),
      wiederkehrend.length ? null : h("p", { class: "leise" }, "Noch keine Miete, Abos oder Verträge eingetragen."),
      ...wiederkehrend.map(({ v, u }) => h("a", { class: "eintrag", href: `#/raten/${encodeURIComponent(v.id)}` },
        avatar(v.bezeichnung),
        h("span", {}, h("span", { class: "titel" }, v.bezeichnung), h("br"),
          h("span", { class: "unter" }, `${RHYTHMEN[v.rhythmus] || ""}${u.naechste ? ` · nächste ${deutschKurz(u.naechste.datum)}` : ""}`)),
        h("span", { class: "betrag" }, euro(v.betrag)))),
      wiederkehrend.length ? h("p", { class: "leise" }, `Zusammen etwa ${euro(wiederkehrend.reduce((s, d) => s + jeMonat(d.v), 0))} im Monat.`) : null),
    vorschlaege.length ? karte("In deinen Umsätzen gefunden",
      h("p", { class: "leise" }, "Diese Abbuchungen kommen regelmäßig. Sind das feste Zahlungsverpflichtungen?"),
      ...vorschlaege.map((v) => h("div", { class: "zeile" },
        h("span", { class: "haupt" }, h("span", {}, v.name), h("br"), h("small", {}, `${v.anzahl}× · monatlich · nächste etwa ${deutsch(v.naechste)}`)),
        h("span", { class: "zahl" }, euro(v.betrag), h("br"),
          knopf("übernehmen", () => ctx.aendern((zz) => {
            zz.verpflichtungen.push({ id: neueId(), art: "wiederkehrend", bezeichnung: v.name, glaeubiger: v.name, betrag: v.betrag,
              rhythmus: "monatlich", ersteFaelligkeit: v.naechste, quelle: "Kontoauszug", status: {} });
          }, `„${v.name}“ übernommen.`), "klein"),
          knopf("nein", () => ctx.aendern((zz) => { zz.einstellungen.abgelehnteAbos.push(v.schluessel); }), "klein leise"))))) : null,
  );
}

function detail(ctx, id) {
  const z = ctx.z;
  const v = z.verpflichtungen.find((x) => x.id === id);
  if (!v) return karte("Nicht gefunden", h("a", { href: "#/raten" }, "Zurück zu den Raten"));
  const heute = ctx.heute();
  const refDatum = referenz(z)?.datum ?? null;
  const u = ratenUebersicht(v, refDatum, z.umsaetze, heute, plusMonate(heute, 12));
  const mehrkosten = v.preis && u.teilzahlungspreis ? u.teilzahlungspreis - v.preis : null;

  const umschalten = (datum, status) => ctx.aendern((zz) => {
    const x = zz.verpflichtungen.find((y) => y.id === id);
    x.status = { ...(x.status || {}), [datum]: status === "gezahlt" ? "offen" : "gezahlt" };
  });

  return h("div", {}, unterkopf(v.bezeichnung, "#/raten", "Raten"),
    karte(null,
      h("p", { class: "leise" }, [ARTEN[v.art], v.glaeubiger, v.quelle ? `Quelle: ${v.quelle}` : null].filter(Boolean).join(" · ")),
      u.befristet ? [
        u.anzahl > 1 ? balken(u.gezahltAnzahl / u.anzahl, `${u.gezahltAnzahl} von ${u.anzahl} gezahlt`) : null,
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Restbetrag"), h("span", { class: "zahl" }, euro(u.restbetrag))),
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, u.anzahl > 1 ? `Summe aller ${u.anzahl} Raten` : "Betrag"), h("span", { class: "zahl" }, euro(u.teilzahlungspreis))),
        v.preis ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Preis bei Sofortzahlung"), h("span", { class: "zahl" }, euro(v.preis))) : null,
        mehrkosten ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Mehrkosten durch Raten"), h("span", { class: "zahl" }, euro(mehrkosten))) : null,
        u.letzte ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Letzte Fälligkeit"), h("span", { class: "zahl" }, deutsch(u.letzte))) : null,
      ] : [
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, `Betrag (${RHYTHMEN[v.rhythmus]})`), h("span", { class: "zahl" }, euro(v.betrag))),
        h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Etwa je Monat"), h("span", { class: "zahl" }, euro(jeMonat(v)))),
        v.ende ? h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Endet"), h("span", { class: "zahl" }, deutsch(v.ende))) : null,
      ],
      h("div", { class: "knoepfe" },
        h("a", { class: "knopf zweit", href: `#/raten/${encodeURIComponent(id)}/bearbeiten` }, "Bearbeiten"),
        knopf("Löschen", () => {
          if (!confirm(`„${v.bezeichnung}“ löschen?`)) return;
          ctx.aendern((zz) => {
            zz.verpflichtungen = zz.verpflichtungen.filter((y) => y.id !== id);
            for (const x of zz.umsaetze) if (x.verknuepfung?.verpflichtungId === id) delete x.verknuepfung;
          }, "Gelöscht.");
          ctx.gehe("#/raten");
        }, "leise"),
        h("a", { class: "knopf leise", href: "#/raten" }, "Zurück"))),
    karte(u.befristet ? "Alle Raten" : "Nächste 12 Monate",
      h("p", { class: "leise" }, "Tippe auf den Status, um ihn zu ändern. Was du setzt, gilt vor der automatischen Annahme."),
      h("div", { class: "tabelle-scroll" }, h("table", {},
        h("thead", {}, h("tr", {}, h("th", {}, "Nr."), h("th", {}, "Fällig"), h("th", { class: "zahl" }, "Betrag"), h("th", {}, "Status"))),
        h("tbody", {}, ...u.termine.map((t) => {
          const verknuepft = z.umsaetze.find((x) => x.verknuepfung?.verpflichtungId === id && x.verknuepfung.datum === t.datum);
          return h("tr", {},
            h("td", {}, String(t.nr)),
            h("td", {}, deutsch(t.datum)),
            h("td", { class: "zahl" }, euro(t.betrag)),
            h("td", {}, knopf(t.status === "gezahlt" ? "✓ gezahlt" : "offen", () => umschalten(t.datum, t.status), `klein ${t.status === "gezahlt" ? "zweit" : "leise"}`),
              verknuepft ? h("small", {}, ` Umsatz ${deutsch(verknuepft.datum)}`) : null));
        }))))),
  );
}

function formular(ctx, v, r) {
  const neu = !v;
  const q = r?.abfrage;
  // Vorbelegung aus einem Umsatz („sieht nach Rate aus“) oder aus „Kauf prüfen“
  v = v || {
    art: q?.get("art") || "ratenkauf",
    rhythmus: q?.get("rhythmus") || "monatlich",
    ersteFaelligkeit: istISO(q?.get("erste")) ? q.get("erste") : plusMonate(ctx.heute(), 1),
    betrag: q?.get("betrag") ? Number(q.get("betrag")) : null,
    anzahl: q?.get("anzahl") ? Number(q.get("anzahl")) : null,
    preis: q?.get("preis") ? Number(q.get("preis")) : null,
    bezeichnung: q?.get("bezeichnung") || "",
    glaeubiger: q?.get("glaeubiger") || "",
    quelle: q?.get("umsatz") ? "Kontoauszug" : "",
    status: {},
  };
  const umsatzId = q?.get("umsatz");
  const art = feld({ label: "Art", art: "auswahl", optionen: ARTEN, wert: v.art });
  const bezeichnung = feld({ label: "Bezeichnung", wert: v.bezeichnung, pflicht: true, platzhalter: "z. B. Kopfhörer, Miete, Handyvertrag" });
  const glaeubiger = feld({ label: "Bei wem? (Gläubiger)", wert: v.glaeubiger, platzhalter: "z. B. Klarna, PayPal, Vermieterin" });
  const betrag = feld({ label: "Betrag je Rate bzw. je Termin in €", art: "betrag", wert: v.betrag, pflicht: true });
  const anzahl = feld({ label: "Anzahl Raten", art: "zahl", wert: v.anzahl ?? "", min: 1 });
  const rhythmus = feld({ label: "Rhythmus", art: "auswahl", optionen: RHYTHMEN, wert: v.rhythmus });
  const erste = feld({ label: "Erste Fälligkeit", art: "datum", wert: v.ersteFaelligkeit, pflicht: true,
    hilfe: "Bei laufenden Ratenplänen: die erste Rate, auch wenn sie schon bezahlt ist." });
  const ende = feld({ label: "Endet am (leer = unbefristet)", art: "datum", wert: v.ende ?? "" });
  const preis = feld({ label: "Preis bei Sofortzahlung in € (freiwillig)", art: "betrag", wert: v.preis, hilfe: "Damit zeigt ShopWell die Mehrkosten durch Raten." });
  const quelle = feld({ label: "Woher stammt die Angabe?", art: "auswahl", optionen: QUELLEN, wert: v.quelle ?? "" });

  const sichtbar = () => {
    const a = art.eingabe.value;
    anzahl.el.hidden = !(a === "ratenkauf" || a === "kredit");
    rhythmus.el.hidden = a === "zielkauf" || a === "einmalig";
    ende.el.hidden = a !== "wiederkehrend";
    preis.el.hidden = a !== "ratenkauf";
    erste.el.querySelector?.("label")?.replaceChildren(a === "zielkauf" ? "Zahlen bis" : a === "einmalig" ? "Fällig am" : "Erste Fälligkeit");
  };
  art.eingabe.addEventListener("change", sichtbar);
  sichtbar();

  const form = h("form", {
    onsubmit: (e) => {
      e.preventDefault();
      const b = leseBetrag(betrag.eingabe.value);
      const a = art.eingabe.value;
      const n = Number(anzahl.eingabe.value);
      if (!b || b <= 0) { ctx.meldung("Bitte einen Betrag größer 0 eingeben."); return; }
      if (!istISO(erste.eingabe.value)) { ctx.meldung("Bitte ein Datum wählen."); return; }
      if ((a === "ratenkauf" || a === "kredit") && !(n >= 1)) { ctx.meldung("Bitte die Anzahl der Raten eingeben."); return; }
      const daten = {
        art: a,
        bezeichnung: bezeichnung.eingabe.value.trim() || ARTEN[a],
        glaeubiger: glaeubiger.eingabe.value.trim(),
        betrag: b,
        rhythmus: a === "zielkauf" || a === "einmalig" ? "einmalig" : rhythmus.eingabe.value,
        ersteFaelligkeit: erste.eingabe.value,
        anzahl: a === "ratenkauf" || a === "kredit" ? Math.round(n) : null,
        ende: a === "wiederkehrend" && istISO(ende.eingabe.value) ? ende.eingabe.value : null,
        preis: a === "ratenkauf" ? leseBetrag(preis.eingabe.value) : null,
        quelle: quelle.eingabe.value,
      };
      let zielId = v.id;
      ctx.aendern((z) => {
        if (neu) {
          zielId = neueId();
          z.verpflichtungen.push({ id: zielId, status: {}, ...daten });
          // Der Umsatz, aus dem der Plan entstand, ist die Zahlung der ersten Rate.
          const u = umsatzId && z.umsaetze.find((x) => x.id === umsatzId);
          if (u && u.datum === daten.ersteFaelligkeit) { u.verknuepfung = { verpflichtungId: zielId, datum: daten.ersteFaelligkeit }; u.umschlagId = null; }
        }
        else Object.assign(z.verpflichtungen.find((x) => x.id === v.id), daten);
      }, neu ? "Angelegt." : "Gespeichert.");
      ctx.gehe(`#/raten/${encodeURIComponent(zielId)}`);
    },
  }, art.el, bezeichnung.el, glaeubiger.el, h("div", { class: "reihe" }, betrag.el, anzahl.el), rhythmus.el, erste.el, ende.el, preis.el, quelle.el,
  h("div", { class: "knoepfe" }, h("button", { class: "knopf", type: "submit" }, "Speichern"),
    h("a", { class: "knopf leise", href: neu ? "#/raten" : `#/raten/${encodeURIComponent(v.id)}` }, "Abbrechen")));

  return h("div", {}, unterkopf(neu ? "Neu eintragen" : "Bearbeiten", neu ? "#/raten" : `#/raten/${encodeURIComponent(v.id)}`, neu ? "Raten" : v.bezeichnung), karte(null, form));
}

/** Kalenderdatei mit allen offenen Fälligkeiten der nächsten 12 Monate. */
function kalender(ctx) {
  const z = ctx.z;
  const heute = ctx.heute();
  const refDatum = referenz(z)?.datum ?? null;
  const mitBetrag = z.einstellungen.betraegeImKalender;
  const ereignisse = [];
  for (const v of z.verpflichtungen) {
    const u = ratenUebersicht(v, refDatum, z.umsaetze, heute, plusMonate(heute, 12));
    for (const t of u.termine) {
      if (t.status !== "offen" || t.datum < heute || t.datum > plusMonate(heute, 12)) continue;
      ereignisse.push({
        uid: `${v.id}-${t.datum}`,
        datum: t.datum,
        titel: mitBetrag ? `ShopWell: ${v.bezeichnung} ${euro(t.betrag)}` : "ShopWell: Fälligkeit",
        beschreibung: mitBetrag ? `${ARTEN[v.art]}${v.glaeubiger ? `, ${v.glaeubiger}` : ""}` : "Details in ShopWell",
      });
    }
  }
  if (!ereignisse.length) { ctx.meldung("Keine offenen Fälligkeiten in den nächsten 12 Monaten."); return; }
  herunterladen("shopwell-faelligkeiten.ics", erzeugeICS(ereignisse), "text/calendar");
  ctx.meldung(`${ereignisse.length} Fälligkeiten exportiert.`);
}

