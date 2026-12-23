// Einstieg der Web-App: Zustand laden, Seiten nach der Adresse (#/…) zeichnen.

import { laden, speichern } from "../speicher/speicher.js";
import { heute } from "../kern/datum.js";
import { h } from "./dom.js";
import { uebersicht } from "./seiten/uebersicht.js";
import { umschlaege } from "./seiten/umschlaege.js";
import { raten } from "./seiten/raten.js";
import { umsaetze } from "./seiten/umsaetze.js";
import { kauf } from "./seiten/kauf.js";
import { blocker, verarbeiteRuecksprung } from "./seiten/blocker.js";
import { mehr } from "./seiten/mehr.js";

let zustand = laden();

const SEITEN = {
  "": { seite: uebersicht, titel: "Übersicht", nav: "" },
  umschlaege: { seite: umschlaege, titel: "Umschläge", nav: "umschlaege" },
  raten: { seite: raten, titel: "Raten", nav: "raten" },
  umsaetze: { seite: umsaetze, titel: "Umsätze", nav: "umsaetze" },
  kauf: { seite: kauf, titel: "Kauf prüfen", nav: "" },
  blocker: { seite: blocker, titel: "Pause vor Shopping-Apps", nav: "mehr" },
  mehr: { seite: mehr, titel: "Mehr", nav: "mehr" },
};

function route() {
  const roh = (location.hash || "#/").slice(1);
  const [pfadText, abfrage = ""] = roh.split("?");
  const pfad = pfadText.split("/").filter(Boolean).map(decodeURIComponent);
  return { pfad, abfrage: new URLSearchParams(abfrage) };
}

const haupt = document.getElementById("inhalt");
const meldungEl = document.getElementById("meldung");
let meldungTimer;

function zeigeMeldung(text) {
  meldungEl.textContent = text;
  meldungEl.hidden = false;
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => { meldungEl.hidden = true; }, 3500);
}

const ctx = {
  get z() { return zustand; },
  heute: () => heute(),
  jetzt: () => new Date(),
  basisUrl: location.origin + location.pathname,
  /** Ändern, speichern, neu zeichnen. */
  aendern(fn, meldung) {
    fn(zustand);
    if (!speichern(zustand)) zeigeMeldung("Speichern im Browser ist nicht möglich (privates Surfen?).");
    else if (meldung) zeigeMeldung(meldung);
    zeichne();
  },
  ersetzen(neu, meldung) {
    zustand = neu;
    speichern(zustand);
    if (meldung) zeigeMeldung(meldung);
    zeichne();
  },
  gehe(hash) {
    if (location.hash === hash) zeichne(); else location.hash = hash;
  },
  zeichne: () => zeichne(),
  meldung: zeigeMeldung,
};

function zeichne() {
  const r = route();
  const eintrag = SEITEN[r.pfad[0] || ""] || SEITEN[""];
  try {
    haupt.replaceChildren(eintrag.seite(ctx, r));
  } catch (fehler) {
    console.error(fehler);
    haupt.replaceChildren(h("section", { class: "karte" }, h("h2", {}, "Hier ist etwas schiefgegangen."),
      h("p", {}, String(fehler.message || fehler)), h("p", {}, h("a", { href: "#/" }, "Zur Übersicht"))));
  }
  document.title = `${eintrag.titel} · ShopWell`;
  for (const a of document.querySelectorAll("nav a")) {
    a.toggleAttribute("aria-current", a.dataset.nav === eintrag.nav);
  }
}

window.addEventListener("hashchange", () => {
  if (verarbeiteRuecksprung(ctx, route())) return;
  zeichne();
  window.scrollTo(0, 0);
});

if (!verarbeiteRuecksprung(ctx, route())) zeichne();
