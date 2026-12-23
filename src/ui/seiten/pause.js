// Pause „Kurz durchatmen.“ nach dem Pitch-Wireframe (A-S8, UC4, Lebenszyklus der Pause, Tab. 10.5).
// Die Absicht ist freiwillig (Merkmal „Absicht (freiwillig)“). „Weiter“ fragt nichts und bewertet nichts (M-E3).
// Ausgang: fortgesetzt · nicht geöffnet (bewusst) · nicht geöffnet (ohne Antwort = nie beantwortet) · aufgeschoben.

import { h, knopf, balken, maskottchen, avatar } from "../dom.js";
import { stichtag, spielraum, monatsplan } from "../../kern/budget.js";
import { euro } from "../../kern/geld.js";
import { deutschKurz, monatVon } from "../../kern/datum.js";
import { ABSICHTEN, pausenHeute } from "../../kern/kaufentscheidung.js";
import { euroRund } from "./uebersicht.js";

const ganz = (cent) => `${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 }).format(Math.round(cent / 100))} €`;

export function pause(ctx, r) {
  const z = ctx.z;
  const p = z.pausen.find((x) => x.id === r.pfad[1]);
  if (!p) {
    return h("div", { class: "pause" }, maskottchen(120), h("h1", {}, "Kurz durchatmen."),
      h("p", {}, h("a", { class: "knopf breit", href: "#/pause?app=" }, "Neue Pause")), h("p", {}, h("a", { href: "#/" }, "Zur Übersicht")));
  }
  if (p.ausgang) return ergebnis(ctx, p);

  const heute = ctx.heute();
  const bis = stichtag(z, heute);
  const s = spielraum(z, bis, heute);
  const plan = monatsplan(z, monatVon(heute));
  const u = plan.umschlaege.find((x) => x.id === z.einstellungen.shoppingUmschlagId);
  const naechste = s?.belastungPosten.find((x) => x.datum >= heute);

  // Absicht und Notiz: ohne neu zu zeichnen speichern, damit die Eingabe nicht verloren geht.
  const chips = Object.entries(ABSICHTEN).map(([wert, text]) => h("button", {
    type: "button", class: "chip", "aria-pressed": p.absicht === wert ? "true" : "false",
    onclick: (e) => {
      const neu = p.absicht === wert ? null : wert;
      ctx.still((zz) => { zz.pausen.find((x) => x.id === p.id).absicht = neu; });
      p.absicht = neu;
      for (const c of e.target.parentNode.children) c.setAttribute("aria-pressed", c === e.target && neu ? "true" : "false");
      weiterKnopf.textContent = neu ? "Mit dieser Absicht öffnen" : "Weiter zur App";
    },
  }, text));
  const notiz = h("input", { class: "eingabe-gross", type: "text", placeholder: "z. B. Winterschuhe, höchstens 60 €", value: p.notiz || "", "aria-label": "Was hast du vor?",
    oninput: (e) => ctx.still((zz) => { zz.pausen.find((x) => x.id === p.id).notiz = e.target.value.slice(0, 120); }) });
  const setze = (ausgang) => ctx.aendern((zz) => { zz.pausen.find((x) => x.id === p.id).ausgang = ausgang; });
  const weiterKnopf = knopf(p.absicht ? "Mit dieser Absicht öffnen" : "Weiter zur App", () => setze("fortgesetzt"), "breit");

  const anzahl = pausenHeute(z, heute, p.app);
  return h("div", { class: "pause" },
    h("div", { class: "pause-app" }, avatar(p.app || "S", true),
      h("div", {}, h("small", {}, "Du öffnest gerade"), h("strong", {}, p.app || "eine Shopping-App")),
      h("span", { class: "leise" }, `heute ${anzahl}×`)),
    maskottchen(170, { zaehler: anzahl }),
    h("h1", {}, "Kurz durchatmen."),
    h("p", { class: "leise" }, "So steht dein Monat gerade da."),
    s ? h("div", { class: "karte" },
      u ? [h("div", { class: "budget-zeile" }, h("strong", {}, u.name),
        h("span", { class: "leise" }, u.uebrig >= 0 ? `noch ${ganz(u.uebrig)} von ${ganz(u.planbetrag)}` : `${ganz(-u.uebrig)} über Plan`)),
      balken(u.planbetrag ? u.ausgegeben / u.planbetrag : 0, `${euro(u.ausgegeben)} von ${euro(u.planbetrag)} ausgegeben`)] : null,
      h("div", { class: "paar" },
        h("div", {}, h("strong", {}, euroRund(s.spielraum)), h("span", {}, `Spielraum bis ${deutschKurz(bis)}`)),
        naechste ? h("div", {}, h("strong", {}, euro(naechste.betrag)), h("span", {}, `nächste Rate am ${deutschKurz(naechste.datum)}`))
          : h("div", {}, h("strong", {}, "0 €"), h("span", {}, "keine Rate bis zum Stichtag"))))
      : h("div", { class: "karte" }, h("p", {}, "Trag deinen Kontostand ein, dann steht hier dein Spielraum."), h("a", { href: "#/profil" }, "Kontostand eintragen")),
    h("p", { class: "frage" }, "Was hast du vor? (optional)"),
    h("div", { class: "chips" }, ...chips),
    notiz,
    h("div", { class: "knoepfe stapel" },
      weiterKnopf,
      knopf("Doch nicht öffnen", () => setze("nicht_geoeffnet"), "breit zweit"),
      h("a", { class: "knopf leise", href: `#/kauf?pause=${encodeURIComponent(p.id)}` }, "Erst Kauf prüfen")),
  );
}

function ergebnis(ctx, p) {
  const zurueck = knopf("Antwort ändern", () => ctx.aendern((zz) => { zz.pausen.find((x) => x.id === p.id).ausgang = null; }), "leise");
  if (p.ausgang === "fortgesetzt") {
    return h("div", { class: "pause" }, maskottchen(120),
      h("h1", {}, "Viel Erfolg."),
      p.absicht ? h("p", {}, `Deine Absicht: ${ABSICHTEN[p.absicht]}${p.notiz ? ` – ${p.notiz}` : ""}.`) : null,
      h("p", { class: "leise" }, "Wechsle jetzt zurück zur App, z. B. oben links über „‹“ oder mit dem App-Umschalter."),
      h("div", { class: "knoepfe stapel" }, h("a", { class: "knopf breit zweit", href: `#/kauf?pause=${encodeURIComponent(p.id)}` }, "Doch erst Kauf prüfen"), h("a", { class: "knopf leise", href: "#/" }, "Zur Übersicht"), zurueck));
  }
  if (p.ausgang === "aufgeschoben") {
    return h("div", { class: "pause" }, maskottchen(120), h("h1", {}, "Steht auf der Merkliste."),
      h("div", { class: "knoepfe stapel" }, h("a", { class: "knopf breit", href: "#/merkliste" }, "Zur Merkliste"), h("a", { class: "knopf leise", href: "#/" }, "Zur Übersicht")));
  }
  return h("div", { class: "pause" }, maskottchen(120),
    h("h1", {}, "Alles klar."),
    h("p", { class: "leise" }, "Die App bleibt zu. Wenn du etwas Bestimmtes brauchst, kannst du es auf die Merkliste setzen."),
    h("div", { class: "knoepfe stapel" },
      h("a", { class: "knopf breit", href: "#/" }, "Zur Übersicht"),
      h("a", { class: "knopf breit zweit", href: `#/kauf?pause=${encodeURIComponent(p.id)}` }, "Auf die Merkliste setzen"),
      zurueck));
}
