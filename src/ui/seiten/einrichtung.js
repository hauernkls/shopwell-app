// Ersteinrichtung für Testpersonen: in 5 Schritten startklar, ohne Hilfe (Gate-Kriterium „ohne Hilfe eingerichtet“).
// 0 Willkommen und Test-Hinweis · 1 Kontostand · 2 Einkommen · 3 Raten und Fixkosten · 4 Umschläge · 5 Pause

import { h, feld, knopf, maskottchen, avatar } from "../dom.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { istISO, plusMonate, monatsanfang, deutschKurz } from "../../kern/datum.js";
import { neueId } from "../../kern/id.js";
import { beispielZustand } from "../../kern/zustand.js";

const SCHRITTE = 6;
const VORSCHLAEGE = [["Lebensmittel", 20000], ["Shopping", 8000], ["Essen gehen", 6000], ["Freizeit", 6000], ["Mobilität", 5000]];

function punkte(n) {
  return h("div", { class: "fortschritt-punkte", "aria-label": `Schritt ${n + 1} von ${SCHRITTE}` },
    ...Array.from({ length: SCHRITTE }, (_, i) => h("span", { class: i <= n ? "an" : "" })));
}

export function einrichtung(ctx) {
  const n = Math.min(ctx.z.einstellungen.einrichtung.schritt || 0, SCHRITTE - 1);
  const weiter = (fn) => ctx.aendern((z) => { if (fn) fn(z); z.einstellungen.einrichtung.schritt = n + 1; });
  const zurueck = n > 0 ? knopf("Zurück", () => ctx.aendern((z) => { z.einstellungen.einrichtung.schritt = n - 1; }), "leise") : null;
  const seite = [willkommen, kontostand, einkommen, raten, umschlaege, pause][n](ctx, weiter);
  return h("div", { class: "pause" }, punkte(n), seite, zurueck ? h("div", { class: "knoepfe", style: "justify-content:center" }, zurueck) : null);
}

function willkommen(ctx, weiter) {
  const name = feld({ label: "Wie sollen wir dich nennen? (freiwillig)", platzhalter: "Vorname oder Spitzname", wert: ctx.z.einstellungen.name });
  return h("div", {},
    maskottchen(150),
    h("h1", {}, "Pause before you pay."),
    h("p", { class: "leise" }, "ShopWell zeigt dir vor dem Kauf, was dir bis Monatsende von deinem Geld bleibt – mit allen Raten und Fixkosten."),
    h("div", { class: "karte" },
      h("h2", {}, "Das ist ein Test"),
      h("ul", {},
        h("li", {}, "Alles, was du einträgst, bleibt in Safari auf diesem iPhone. Es gibt kein Konto und keinen Server."),
        h("li", {}, "ShopWell empfiehlt nichts, sperrt nichts und zeigt keine Werbung."),
        h("li", {}, "Am Ende des Tests kannst du uns einen Code schicken. Er enthält nur Anzahlen (z. B. wie oft du „Kauf prüfen“ genutzt hast), keine Beträge und keine Namen."),
        h("li", {}, "Du kannst jederzeit alles löschen (Profil).")),
      name.el),
    h("div", { class: "knoepfe stapel" },
      knopf("Los geht's", () => weiter((z) => { z.einstellungen.name = name.eingabe.value.trim().slice(0, 30); }), "breit"),
      knopf("Erst mit Beispieldaten ausprobieren", () => { ctx.ersetzen(beispielZustand(ctx.heute()), "Beispieldaten geladen."); ctx.gehe("#/"); }, "breit zweit")));
}

function kontostand(ctx, weiter) {
  const k = ctx.z.einstellungen.kontostand;
  const betrag = feld({ label: "Kontostand in €", art: "betrag", wert: k?.betrag, platzhalter: "z. B. 640,00", hilfe: "Was gerade auf deinem Girokonto liegt, ohne Dispo. Schau in deine Banking-App." });
  return h("div", {},
    h("h1", {}, "Was ist auf deinem Konto?"),
    h("div", { class: "karte" }, betrag.el),
    h("div", { class: "knoepfe stapel" }, knopf("Weiter", () => {
      const b = leseBetrag(betrag.eingabe.value);
      if (b === null) { ctx.meldung("Bitte einen Betrag eingeben, z. B. 640,00."); return; }
      weiter((z) => { z.einstellungen.kontostand = { betrag: b, datum: ctx.heute() }; });
    }, "breit")));
}

function einkommen(ctx, weiter) {
  const liste = ctx.z.einkommen;
  const bez = feld({ label: "Was?", platzhalter: "z. B. Werkstudentenjob, BAföG" });
  const betrag = feld({ label: "Betrag netto in €", art: "betrag", platzhalter: "z. B. 1.150,00" });
  const datum = feld({ label: "Nächster Eingang", art: "datum", wert: plusMonate(monatsanfang(ctx.heute()), 1) });
  return h("div", {},
    h("h1", {}, "Welches Geld kommt rein?"),
    h("p", { class: "leise" }, "Regelmäßiges Einkommen, z. B. Lohn, BAföG, Unterhalt. Monatlich."),
    liste.length ? h("div", { class: "karte" }, ...liste.map((e) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, `${e.bezeichnung} · ab ${deutschKurz(e.ersteFaelligkeit)}`), h("span", { class: "zahl" }, euro(e.betrag))))) : null,
    h("div", { class: "karte" }, bez.el, h("div", { class: "reihe" }, betrag.el, datum.el),
      knopf("Hinzufügen", () => {
        const b = leseBetrag(betrag.eingabe.value);
        if (!b || b <= 0 || !istISO(datum.eingabe.value)) { ctx.meldung("Bitte Betrag und Datum eingeben."); return; }
        ctx.aendern((z) => { z.einkommen.push({ id: neueId(), bezeichnung: bez.eingabe.value.trim() || "Einkommen", betrag: b, rhythmus: "monatlich", ersteFaelligkeit: datum.eingabe.value, ende: null }); }, "Hinzugefügt.");
      }, "zweit klein")),
    h("div", { class: "knoepfe stapel" }, knopf(liste.length ? "Weiter" : "Überspringen", () => weiter(), liste.length ? "breit" : "breit zweit")));
}

function raten(ctx, weiter) {
  const z = ctx.z;
  let art = "raten";
  const bez = feld({ label: "Was?", platzhalter: "z. B. Sneaker, Handy, Miete" });
  const bei = feld({ label: "Bei wem?", platzhalter: "z. B. Klarna, PayPal, Vermieterin" });
  const betrag = feld({ label: "Rate in €", art: "betrag", platzhalter: "z. B. 32,50" });
  const offen = feld({ label: "Noch offene Raten", art: "zahl", min: 1, platzhalter: "z. B. 3" });
  const datum = feld({ label: "Nächste Rate am", art: "datum", wert: plusMonate(ctx.heute(), 1) });
  const anpassen = () => {
    offen.el.hidden = art !== "raten";
    betrag.el.querySelector?.("label")?.replaceChildren(art === "raten" ? "Rate in €" : "Betrag in €");
    datum.el.querySelector?.("label")?.replaceChildren(art === "raten" ? "Nächste Rate am" : art === "ziel" ? "Zahlen bis" : "Nächster Termin");
  };
  const chips = h("div", { class: "chips" }, ...[["raten", "Raten"], ["ziel", "Später bezahlen"], ["fix", "Monatlich fest"]].map(([w, t]) => h("button", {
    type: "button", class: "chip", "aria-pressed": w === art ? "true" : "false",
    onclick: (e) => { art = w; for (const c of e.target.parentNode.children) c.setAttribute("aria-pressed", c === e.target ? "true" : "false"); anpassen(); },
  }, t)));
  anpassen();

  return h("div", {},
    h("h1", {}, "Was musst du zahlen?"),
    h("p", { class: "leise" }, "Raten (Klarna, PayPal, Shops), „später bezahlen“ und feste Kosten wie Miete, Handy, Abos. Du kannst später mehr eintragen oder einen Kontoauszug hochladen."),
    z.verpflichtungen.length ? h("div", { class: "karte" }, ...z.verpflichtungen.map((v) => h("div", { class: "eintrag" }, avatar(v.glaeubiger || v.bezeichnung),
      h("span", {}, h("span", { class: "titel" }, v.bezeichnung), h("br"), h("span", { class: "unter" }, v.anzahl ? `${v.anzahl} Raten offen` : v.art === "zielkauf" ? "später bezahlen" : "monatlich")),
      h("span", { class: "betrag" }, euro(v.betrag))))) : null,
    h("div", { class: "karte" }, chips, h("div", { class: "reihe" }, bez.el, bei.el), h("div", { class: "reihe" }, betrag.el, offen.el), datum.el,
      knopf("Hinzufügen", () => {
        const b = leseBetrag(betrag.eingabe.value);
        const anzahl = Math.round(Number(offen.eingabe.value));
        if (!b || b <= 0 || !istISO(datum.eingabe.value)) { ctx.meldung("Bitte Betrag und Datum eingeben."); return; }
        if (art === "raten" && !(anzahl >= 1)) { ctx.meldung("Wie viele Raten sind noch offen?"); return; }
        ctx.aendern((zz) => {
          // Bei laufenden Ratenplänen tragen wir nur die offenen Raten ein: Sie beginnen mit der nächsten Rate.
          zz.verpflichtungen.push({
            id: neueId(),
            art: art === "raten" ? "ratenkauf" : art === "ziel" ? "zielkauf" : "wiederkehrend",
            bezeichnung: bez.eingabe.value.trim() || (art === "fix" ? "Fixkosten" : "Rate"),
            glaeubiger: bei.eingabe.value.trim(),
            betrag: b,
            rhythmus: art === "ziel" ? "einmalig" : "monatlich",
            ersteFaelligkeit: datum.eingabe.value,
            anzahl: art === "raten" ? anzahl : null,
            quelle: "", status: {},
          });
        }, "Hinzugefügt.");
      }, "zweit klein")),
    h("div", { class: "knoepfe stapel" }, knopf(z.verpflichtungen.length ? "Weiter" : "Überspringen", () => weiter(), z.verpflichtungen.length ? "breit" : "breit zweit")));
}

function umschlaege(ctx, weiter) {
  const vorhanden = new Set(ctx.z.umschlaege.map((u) => u.name));
  const zeilen = VORSCHLAEGE.map(([name, plan]) => {
    const an = h("input", { type: "checkbox", checked: vorhanden.size ? vorhanden.has(name) : name !== "Mobilität", "aria-label": name });
    const betrag = h("input", { class: "eingabe-gross", type: "text", inputmode: "decimal", value: `${plan / 100}`, "aria-label": `${name} in €`, style: "max-width:7rem;text-align:right" });
    return { name, an, betrag, el: h("div", { class: "schalter-zeile" }, h("label", { class: "haken", style: "margin:0" }, an, " ", name), h("span", {}, betrag, " €")) };
  });
  return h("div", {},
    h("h1", {}, "Wofür gibst du Geld aus?"),
    h("p", { class: "leise" }, "Umschläge teilen dein Geld im Monat auf. Die Beträge sind nur ein Vorschlag – passe sie an. ShopWell sperrt nichts, es zeigt nur, was übrig ist."),
    h("div", { class: "karte" }, ...zeilen.map((x) => x.el)),
    h("div", { class: "knoepfe stapel" }, knopf("Weiter", () => weiter((z) => {
      for (const x of zeilen) {
        if (!x.an.checked || vorhanden.has(x.name)) continue;
        const u = { id: neueId(), name: x.name, planbetrag: Math.max(0, leseBetrag(x.betrag.value) || 0) };
        z.umschlaege.push(u);
        if (x.name === "Shopping") z.einstellungen.shoppingUmschlagId = u.id;
      }
    }), "breit")));
}

function pause(ctx) {
  const fertig = (ziel) => { ctx.aendern((z) => { z.einstellungen.einrichtung = { fertig: true, schritt: 0 }; }); ctx.gehe(ziel); };
  return h("div", {},
    maskottchen(120),
    h("h1", {}, "Fast geschafft."),
    h("p", { class: "leise" }, "Letzter Schritt: Wenn du eine Shopping-App öffnest, zeigt dein iPhone deinen Spielraum. Das richtest du einmal in der App „Kurzbefehle“ ein, mit fertigen Kurzbefehlen in wenigen Minuten. ShopWell führt dich durch."),
    h("div", { class: "knoepfe stapel" },
      knopf("Pause jetzt einrichten", () => fertig("#/blocker"), "breit"),
      knopf("Später", () => fertig("#/"), "breit zweit")));
}
