// Einstellungen: Kontostand, Einkommen, Bezugsgrößen, Pause, Kalender, Sicherung und Export (M-S2), Löschen (DS-14).

import { h, karte, feld, knopf, herunterladen, leseDatei } from "../dom.js";
import { RHYTHMEN } from "../../kern/faelligkeiten.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { deutsch, istISO, plusMonate, monatsanfang } from "../../kern/datum.js";
import { neueId } from "../../kern/id.js";
import { alsSicherung, ausSicherung, loeschen } from "../../speicher/speicher.js";
import { beispielZustand, leererZustand } from "../../kern/zustand.js";

export function mehr(ctx, r) {
  if (r.pfad[1] === "einkommen") return einkommenFormular(ctx, r.pfad[2]);
  return h("div", {}, kontostandKarte(ctx), einkommenKarte(ctx), bezugsKarte(ctx),
    karte("Pause vor Shopping-Apps", h("p", {}, "Mitteilung mit deinem Spielraum, wenn du eine Shopping-App öffnest (iPhone)."),
      h("a", { class: "knopf zweit", href: "#/blocker" }, ctx.z.einstellungen.kurzbefehl.schritte.fertig ? "Einstellungen ansehen" : "Einrichten")),
    datenKarte(ctx), ueberKarte());
}

function kontostandKarte(ctx) {
  const k = ctx.z.einstellungen.kontostand;
  const betrag = feld({ label: "Kontostand in €", art: "betrag", wert: k?.betrag, pflicht: true, hilfe: "Was gerade auf deinem Girokonto liegt, ohne Dispo." });
  const datum = feld({ label: "Stand vom", art: "datum", wert: ctx.heute() });
  return karte("Kontostand",
    k ? h("p", { class: "leise" }, `Zuletzt: ${euro(k.betrag)} am ${deutsch(k.datum)}. Umsätze danach rechnet ShopWell dazu.`) : null,
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const b = leseBetrag(betrag.eingabe.value);
        if (b === null) { ctx.meldung("Bitte einen Betrag eingeben."); return; }
        ctx.aendern((z) => { z.einstellungen.kontostand = { betrag: b, datum: istISO(datum.eingabe.value) ? datum.eingabe.value : ctx.heute() }; }, "Kontostand gespeichert.");
      },
    }, h("div", { class: "reihe" }, betrag.el, datum.el), h("button", { class: "knopf", type: "submit" }, "Speichern")));
}

function einkommenKarte(ctx) {
  const liste = ctx.z.einkommen;
  return karte("Erwartetes Einkommen",
    h("p", { class: "leise" }, "Lohn, BAföG, Unterhalt, Kindergeld … ShopWell rechnet es bis zum Stichtag in den Spielraum ein."),
    ...liste.map((e) => h("a", { class: "zeile", href: `#/mehr/einkommen/${encodeURIComponent(e.id)}` },
      h("span", { class: "haupt" }, h("span", {}, e.bezeichnung), h("br"), h("small", {}, `${RHYTHMEN[e.rhythmus]} · ab ${deutsch(e.ersteFaelligkeit)}`)),
      h("span", { class: "zahl" }, euro(e.betrag)))),
    h("div", { class: "knoepfe" }, h("a", { class: "knopf zweit", href: "#/mehr/einkommen/neu" }, "+ Einkommen")));
}

function einkommenFormular(ctx, id) {
  const neu = id === "neu";
  const e = neu ? { rhythmus: "monatlich", ersteFaelligkeit: plusMonate(monatsanfang(ctx.heute()), 1) } : ctx.z.einkommen.find((x) => x.id === id);
  if (!e) return karte("Nicht gefunden", h("a", { href: "#/mehr" }, "Zurück"));
  const bezeichnung = feld({ label: "Bezeichnung", wert: e.bezeichnung, pflicht: true, platzhalter: "z. B. Werkstudentenjob" });
  const betrag = feld({ label: "Betrag in € (netto)", art: "betrag", wert: e.betrag, pflicht: true });
  const rhythmus = feld({ label: "Rhythmus", art: "auswahl", optionen: RHYTHMEN, wert: e.rhythmus });
  const erste = feld({ label: "Nächster oder erster Eingang", art: "datum", wert: e.ersteFaelligkeit, pflicht: true });
  const ende = feld({ label: "Endet am (leer = unbefristet)", art: "datum", wert: e.ende ?? "" });
  return karte(neu ? "Einkommen eintragen" : `„${e.bezeichnung}“ bearbeiten`,
    h("form", {
      onsubmit: (ev) => {
        ev.preventDefault();
        const b = leseBetrag(betrag.eingabe.value);
        if (!b || b <= 0 || !istISO(erste.eingabe.value)) { ctx.meldung("Bitte Betrag und Datum eingeben."); return; }
        const daten = { bezeichnung: bezeichnung.eingabe.value.trim() || "Einkommen", betrag: b, rhythmus: rhythmus.eingabe.value,
          ersteFaelligkeit: erste.eingabe.value, ende: istISO(ende.eingabe.value) ? ende.eingabe.value : null };
        ctx.aendern((z) => {
          if (neu) z.einkommen.push({ id: neueId(), ...daten });
          else Object.assign(z.einkommen.find((x) => x.id === id), daten);
        }, "Gespeichert.");
        ctx.gehe("#/mehr");
      },
    }, bezeichnung.el, h("div", { class: "reihe" }, betrag.el, rhythmus.el), erste.el, ende.el,
    h("div", { class: "knoepfe" }, h("button", { class: "knopf", type: "submit" }, "Speichern"),
      h("a", { class: "knopf leise", href: "#/mehr" }, "Abbrechen"),
      neu ? null : knopf("Löschen", () => {
        if (!confirm("Dieses Einkommen löschen?")) return;
        ctx.aendern((z) => { z.einkommen = z.einkommen.filter((x) => x.id !== id); }, "Gelöscht.");
        ctx.gehe("#/mehr");
      }, "leise"))));
}

function bezugsKarte(ctx) {
  const s = ctx.z.einstellungen;
  const lohn = feld({ label: "Dein Stundenlohn netto in €", art: "betrag", wert: s.stundenlohn, hilfe: "Damit rechnet ShopWell Preise in Arbeitsstunden um." });
  const stunden = feld({ label: "Stunden je Arbeitstag", art: "zahl", wert: s.stundenProTag ?? 8, min: 1, schritt: "0.5" });
  const name = feld({ label: "Eigene Einheit", platzhalter: "z. B. Kinoabende, Döner, Tankfüllungen" });
  const wert = feld({ label: "Preis je Einheit in €", art: "betrag", platzhalter: "z. B. 11,50" });
  return karte("Umrechnung",
    h("p", { class: "leise" }, "Preise in andere Einheiten umrechnen: Arbeitsstunden, Arbeitstage, Anteil am Einkommen oder am Spielraum und eigene Einheiten."),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const l = leseBetrag(lohn.eingabe.value);
        const st = Number(String(stunden.eingabe.value).replace(",", "."));
        ctx.aendern((z) => { z.einstellungen.stundenlohn = l && l > 0 ? l : null; z.einstellungen.stundenProTag = st > 0 ? st : 8; }, "Gespeichert.");
      },
    }, h("div", { class: "reihe" }, lohn.el, stunden.el), h("button", { class: "knopf", type: "submit" }, "Speichern")),
    h("h3", {}, "Eigene Einheiten"),
    ...(s.bezugsgroessen || []).map((b) => h("div", { class: "zeile" }, h("span", { class: "haupt" }, b.name), h("span", { class: "zahl" }, euro(b.geldwert), " ",
      knopf("×", () => ctx.aendern((z) => { z.einstellungen.bezugsgroessen = z.einstellungen.bezugsgroessen.filter((x) => x.id !== b.id); }), "klein leise")))),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const n = name.eingabe.value.trim();
        const w = leseBetrag(wert.eingabe.value);
        if (!n || !w || w <= 0) { ctx.meldung("Bitte Name und Preis eingeben."); return; }
        ctx.aendern((z) => { z.einstellungen.bezugsgroessen.push({ id: neueId(), name: n, geldwert: w }); }, `„${n}“ hinzugefügt.`);
      },
    }, h("div", { class: "reihe" }, name.el, wert.el), h("button", { class: "knopf zweit", type: "submit" }, "Hinzufügen")));
}

function datenKarte(ctx) {
  const z = ctx.z;
  const kalender = feld({ label: "Beträge und Namen in der Kalenderdatei zeigen", art: "haken", wert: z.einstellungen.betraegeImKalender,
    hilfe: "Aus: Im Kalender steht nur „ShopWell: Fälligkeit“ (sicherer auf dem Sperrbildschirm)." });
  kalender.eingabe.addEventListener("change", () => ctx.aendern((zz) => { zz.einstellungen.betraegeImKalender = kalender.eingabe.checked; }));

  const sicherungEin = h("input", { type: "file", accept: ".json,application/json", "aria-label": "Sicherung wählen",
    onchange: async (e) => {
      const datei = e.target.files?.[0];
      if (!datei) return;
      try {
        const neu = ausSicherung(await leseDatei(datei));
        if (confirm("Alle Angaben in ShopWell durch die Sicherung ersetzen?")) ctx.ersetzen(neu, "Sicherung geladen.");
      } catch (fehler) { ctx.meldung(fehler.message || "Die Datei ist keine gültige Sicherung."); }
    } });

  return karte("Deine Angaben",
    h("p", {}, "Alles bleibt in diesem Browser auf diesem Gerät. Safari kann Daten von Seiten löschen, die du 7 Tage nicht besucht hast. Sichere deshalb ab und zu."),
    z.einstellungen.letzteSicherung ? h("p", { class: "leise" }, `Letzte Sicherung: ${deutsch(z.einstellungen.letzteSicherung)}`) : null,
    h("div", { class: "knoepfe" }, knopf("Sicherung herunterladen (JSON)", () => {
      herunterladen(`shopwell-sicherung-${ctx.heute()}.json`, alsSicherung(z), "application/json");
      ctx.aendern((zz) => { zz.einstellungen.letzteSicherung = ctx.heute(); });
    }, "zweit")),
    h("div", { class: "feld" }, h("label", {}, "Sicherung laden"), sicherungEin),
    kalender.el,
    h("div", { class: "knoepfe" },
      knopf("Beispieldaten laden", () => { if (confirm("Alle Angaben durch Beispieldaten ersetzen?")) ctx.ersetzen(beispielZustand(ctx.heute()), "Beispieldaten geladen."); }, "leise"),
      knopf("Alles löschen", () => {
        if (!confirm("Wirklich alle Angaben in ShopWell löschen? Das lässt sich nicht rückgängig machen.")) return;
        loeschen();
        ctx.ersetzen(leererZustand(), "Alle Angaben gelöscht.");
      }, "leise")));
}

function ueberKarte() {
  return karte("Über diesen Prototyp",
    h("p", {}, "ShopWell ist ein Studienprojekt der Hochschule Karlsruhe (WS 2026/27). Der Prototyp prüft, ob ein Überblick über Spielraum und Raten vor dem Kauf hilft."),
    h("ul", { class: "leise" },
      h("li", {}, "Kein Konto, kein Server: Deine Angaben verlassen das Gerät nicht."),
      h("li", {}, "ShopWell empfiehlt nichts, verkauft nichts und zeigt keine Werbung."),
      h("li", {}, "Der Code entstand mit KI-Unterstützung (Claude) und ist offen: ", h("a", { href: "https://github.com/hauernkls/shopwell-app" }, "github.com/hauernkls/shopwell-app"), ".")));
}
