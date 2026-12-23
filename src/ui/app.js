// Einstieg der Web-App: Zustand laden, Seiten nach der Adresse (#/…) zeichnen.

import { laden, speichern } from "../speicher/speicher.js";
import { heute } from "../kern/datum.js";
import { neuePause } from "../kern/kaufentscheidung.js";
import { beispielZustand } from "../kern/zustand.js";
import { h } from "./dom.js";
import { uebersicht } from "./seiten/uebersicht.js";
import { umschlaege } from "./seiten/umschlaege.js";
import { raten } from "./seiten/raten.js";
import { umsaetze } from "./seiten/umsaetze.js";
import { kauf } from "./seiten/kauf.js";
import { blocker, verarbeiteRuecksprung } from "./seiten/blocker.js";
import { profil } from "./seiten/profil.js";
import { merkliste } from "./seiten/merkliste.js";
import { pause } from "./seiten/pause.js";
import { einrichtung } from "./seiten/einrichtung.js";

let zustand = laden();

// Vorführung: ?demo=1 lädt Beispieldaten, aber nur, wenn noch nichts eingetragen ist.
if (new URLSearchParams(location.search).get("demo") === "1" && !zustand.einstellungen.kontostand && !zustand.verpflichtungen.length) {
  zustand = beispielZustand(heute());
  speichern(zustand);
}

// nav: welcher Reiter leuchtet; ohneNav: Vollbild (Pause, Ersteinrichtung)
const SEITEN = {
  "": { seite: uebersicht, titel: "Dein Monat", nav: "" },
  raten: { seite: raten, titel: "Raten", nav: "raten" },
  merkliste: { seite: merkliste, titel: "Merkliste", nav: "merkliste" },
  profil: { seite: profil, titel: "Profil", nav: "profil" },
  mehr: { seite: profil, titel: "Profil", nav: "profil" },
  umschlaege: { seite: umschlaege, titel: "Umschläge", nav: "" },
  umsaetze: { seite: umsaetze, titel: "Umsätze", nav: "" },
  kauf: { seite: kauf, titel: "Kauf prüfen", nav: "" },
  blocker: { seite: blocker, titel: "Pause einrichten", nav: "profil" },
  pause: { seite: pause, titel: "Kurz durchatmen", nav: "", ohneNav: true },
  start: { seite: einrichtung, titel: "Willkommen", nav: "", ohneNav: true },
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

const jetztText = () => {
  const d = new Date();
  return `${heute(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const ctx = {
  get z() { return zustand; },
  heute: () => heute(),
  jetzt: () => new Date(),
  jetztText,
  basisUrl: location.origin + location.pathname,
  /** Ändern, speichern, neu zeichnen. */
  aendern(fn, meldung) {
    fn(zustand);
    if (!speichern(zustand)) zeigeMeldung("Speichern im Browser ist nicht möglich (privates Surfen?).");
    else if (meldung) zeigeMeldung(meldung);
    zeichne();
  },
  /** Ändern und speichern, ohne neu zu zeichnen (z. B. Zähler, während jemand tippt). */
  still(fn) {
    fn(zustand);
    speichern(zustand);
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

/** Vorverarbeitung von Adressen, die etwas auslösen. Gibt true zurück, wenn schon gezeichnet wurde. */
function verarbeite(r) {
  if (verarbeiteRuecksprung(ctx, r)) return true;
  // #/pause (aus der Automation oder von Hand): neue Pause anlegen, dann auf #/pause/<id> umleiten.
  if (r.pfad[0] === "pause" && !r.pfad[1]) {
    let id;
    ctx.still((z) => { id = neuePause(z, r.abfrage.get("app") || "", ctx.heute(), jetztText()).id; });
    history.replaceState(null, "", `#/pause/${id}`);
    zeichne();
    return true;
  }
  // Ersteinrichtung, solange sie nicht fertig ist (außer bei Beispieldaten)
  const e = zustand.einstellungen.einrichtung;
  if (!r.pfad[0] && !e.fertig && !zustand.beispiel) {
    history.replaceState(null, "", "#/start");
    zeichne();
    return true;
  }
  return false;
}

function zeichne() {
  const r = route();
  const eintrag = SEITEN[r.pfad[0] || ""] || SEITEN[""];
  document.body.classList.toggle("ohne-nav", !!eintrag.ohneNav);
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

// Aktive Tage zählen (nur das Datum, für die Auswertung des Tests)
ctx.still((z) => {
  const e = z.einstellungen;
  if (!e.ersterStart) e.ersterStart = ctx.heute();
  const tage = e.zaehler.aktiveTage;
  if (!tage.includes(ctx.heute())) tage.push(ctx.heute());
  if (tage.length > 400) tage.splice(0, tage.length - 400);
});

window.addEventListener("hashchange", () => {
  if (verarbeite(route())) return;
  zeichne();
  window.scrollTo(0, 0);
});

if (!verarbeite(route())) zeichne();
