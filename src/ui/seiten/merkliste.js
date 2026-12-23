// Merkliste: alle Bedenkzeiten (A-S3, UC3, E2). Die Person wählt die Dauer selbst (M-E2).
// Am Prüftermin nur die neutrale Frage „Möchtest du es noch?“ (Octalysis E2). „Verfallen“ ist kein Verzicht.

import { h, karte, feld, knopf, maskottchen, avatar, herunterladen } from "../dom.js";
import { merkliste as liste, entscheide, vermiedeneAusgaben, ERGEBNISSE } from "../../kern/kaufentscheidung.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutschKurz, plusTage } from "../../kern/datum.js";
import { erzeugeICS } from "../../kern/ics.js";

export const DAUERN = { 1: "1 Tag", 3: "3 Tage", 7: "1 Woche", 14: "2 Wochen" };

/** Auswahl der Bedenkzeit als Chips. Gibt { el, wert() } zurück. */
export function dauerWahl(start = 3) {
  let gewaehlt = String(start);
  const chips = Object.entries(DAUERN).map(([tage, text]) => h("button", {
    type: "button", class: "chip", "aria-pressed": tage === gewaehlt ? "true" : "false",
    onclick: (e) => {
      gewaehlt = tage;
      for (const c of e.target.parentNode.children) c.setAttribute("aria-pressed", c === e.target ? "true" : "false");
    },
  }, text));
  return { el: h("div", { class: "chips", role: "group", "aria-label": "Bedenkzeit" }, ...chips), wert: () => Number(gewaehlt) };
}

export function merkliste(ctx) {
  const z = ctx.z;
  const heute = ctx.heute();
  const alle = liste(z, heute);
  const offen = alle.filter((b) => b.zustand === "faellig" || b.zustand === "laeuft");
  const erledigt = alle.filter((b) => b.zustand === "beendet" || b.zustand === "verfallen").slice(0, 10);
  const verzicht = vermiedeneAusgaben(z);

  const entscheiden = (b, ergebnis, tage) => ctx.aendern((zz) => {
    entscheide(zz, { was: b.was, preis: b.preis, bedarf: b.bedarf, ergebnis, bedenkzeitId: b.id, pruefTermin: tage ? plusTage(heute, tage) : null }, heute, ctx.jetztText());
  }, ergebnis === "kaufen" ? "Festgehalten: gekauft." : ergebnis === "verzichten" ? "Festgehalten: verzichtet." : `Neuer Prüftermin in ${tage} Tagen.`);

  const eintragOffen = (b) => {
    const faellig = b.zustand === "faellig";
    return h("div", { class: faellig ? "karte pfirsich" : "karte" },
      h("div", { class: "eintrag" }, avatar(b.was || "?", faellig),
        h("span", {}, h("span", { class: "titel" }, b.was || "ohne Namen"), h("br"),
          h("span", { class: "unter" }, faellig ? `Bedenkzeit vorbei seit ${deutschKurz(b.pruefTermin)}` : `noch ${b.tageBis} ${b.tageBis === 1 ? "Tag" : "Tage"} · bis ${deutschKurz(b.pruefTermin)}`)),
        h("span", { class: "betrag" }, b.preis ? euro(b.preis) : "")),
      faellig ? h("p", { class: "serif", style: "font-size:1.3rem;margin-top:8px" }, "Möchtest du es noch?") : null,
      faellig ? null : h("p", { class: "leise" }, "Du kannst auch vorher entscheiden."),
      h("div", { class: "knoepfe" },
        knopf("Ja, kaufen", () => entscheiden(b, "kaufen"), faellig ? "" : "zweit"),
        knopf("Nein, verzichten", () => entscheiden(b, "verzichten"), "zweit"),
        knopf("Noch 3 Tage", () => entscheiden(b, "aufschieben", 3), "leise")));
  };

  const was = feld({ label: "Was?", platzhalter: "z. B. Sneaker" });
  const preis = feld({ label: "Preis in € (freiwillig)", art: "betrag" });
  const dauer = dauerWahl(3);
  let bedarf = "wunsch";
  const bedarfChips = h("div", { class: "chips" }, ...[["wunsch", "Ein Wunsch"], ["notwendig", "Brauche ich"]].map(([w, t]) => h("button", {
    type: "button", class: "chip", "aria-pressed": w === bedarf ? "true" : "false",
    onclick: (e) => { bedarf = w; for (const c of e.target.parentNode.children) c.setAttribute("aria-pressed", c === e.target ? "true" : "false"); },
  }, t)));

  const neu = h("details", { open: !alle.length },
    h("summary", {}, "Etwas auf die Merkliste setzen"),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        if (!was.eingabe.value.trim()) { ctx.meldung("Bitte eintragen, worum es geht."); return; }
        ctx.aendern((zz) => {
          entscheide(zz, { was: was.eingabe.value, preis: leseBetrag(preis.eingabe.value), bedarf, ergebnis: "aufschieben", pruefTermin: plusTage(heute, dauer.wert()) }, heute, ctx.jetztText());
        }, "Steht auf der Merkliste.");
      },
    }, h("div", { class: "reihe" }, was.el, preis.el), h("p", { class: "hilfe" }, "Für dich ist das …"), bedarfChips,
    h("p", { class: "hilfe" }, "Wie lange möchtest du darüber nachdenken?"), dauer.el,
    h("button", { class: "knopf", type: "submit" }, "Auf die Merkliste")));

  return h("div", {},
    h("header", { class: "seitenkopf" }, h("div", {}, h("div", { class: "gruss" }, "Erst nachdenken, dann kaufen"), h("h1", {}, "Merkliste"))),
    offen.length ? h("div", {}, ...offen.map(eintragOffen))
      : h("div", { class: "karte", style: "text-align:center" }, maskottchen(90), h("p", {}, "Gerade denkst du über nichts nach."),
        h("p", { class: "leise" }, "Setz etwas auf die Merkliste, wenn du nicht sofort kaufen willst. Du wählst selbst, wie lange.")),
    karte(null, neu),
    offen.length ? h("div", { class: "knoepfe" }, knopf("Prüftermine in den Kalender", () => kalender(ctx, offen), "zweit klein")) : null,
    erledigt.length ? h("section", { class: "abschnitt" }, h("div", { class: "abschnitt-kopf" }, h("h2", {}, "Erledigt")),
      ...erledigt.map((b) => {
        const ende = b.beendetDurch && z.kaufentscheidungen.find((k) => k.id === b.beendetDurch);
        return h("div", { class: "eintrag" }, avatar(b.was || "?"),
          h("span", {}, h("span", { class: "titel" }, b.was || "ohne Namen"), h("br"),
            h("span", { class: "unter" }, b.zustand === "verfallen" ? `ohne Entscheidung verfallen (${deutschKurz(b.pruefTermin)})` : `${ERGEBNISSE[ende?.ergebnis] || "beendet"} am ${deutschKurz(b.beendetAm || b.pruefTermin)}`)),
          h("span", { class: "betrag" }, b.preis ? euro(b.preis) : ""));
      })) : null,
    verzicht.anzahl ? h("p", { class: "leise", style: "margin-top:16px" },
      `Nur für dich: Du hast auf ${verzicht.anzahl} ${verzicht.anzahl === 1 ? "Wunsch" : "Wünsche"} im Wert von ${euro(verzicht.summe)} verzichtet.`) : null,
  );
}

function kalender(ctx, offen) {
  const ereignisse = offen.filter((b) => b.pruefTermin >= ctx.heute()).map((b) => ({ uid: `bz-${b.id}`, datum: b.pruefTermin, titel: "ShopWell: Bedenkzeit endet", beschreibung: "Details in ShopWell" }));
  if (!ereignisse.length) { ctx.meldung("Keine kommenden Prüftermine."); return; }
  herunterladen("shopwell-merkliste.ics", erzeugeICS(ereignisse), "text/calendar");
}

