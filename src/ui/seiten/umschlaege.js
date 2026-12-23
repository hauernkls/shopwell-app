// Umschläge nach der Umschlagmethode (wie Goodbudget): Einkommen auf Bereiche verteilen,
// Ausgaben einem Umschlag zuordnen, sehen, was je Umschlag übrig ist. Keine Sperre, keine Warnfarbe.

import { h, karte, feld, knopf, balken, unterkopf } from "../dom.js";
import { monatsplan, umsaetzeImMonat } from "../../kern/budget.js";
import { euro, leseBetrag } from "../../kern/geld.js";
import { monatVon, monatsname, plusMonatKey, deutsch } from "../../kern/datum.js";
import { neueId } from "../../kern/id.js";

export function umschlaege(ctx, r) {
  const heute = ctx.heute();
  const monat = /^\d{4}-\d{2}$/.test(r.abfrage.get("monat") || "") ? r.abfrage.get("monat") : monatVon(heute);
  const bearbeiten = r.pfad[1];
  if (bearbeiten) return umschlagBearbeiten(ctx, bearbeiten, monat);
  const plan = monatsplan(ctx.z, monat);

  const monatswahl = h("div", { class: "monatswahl" },
    h("a", { class: "knopf klein leise", href: `#/umschlaege?monat=${plusMonatKey(monat, -1)}`, "aria-label": "Vormonat" }, "‹"),
    h("h2", {}, monatsname(monat)),
    h("a", { class: "knopf klein leise", href: `#/umschlaege?monat=${plusMonatKey(monat, 1)}`, "aria-label": "Folgemonat" }, "›"));

  const kopf = karte(null, monatswahl,
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, "Einkommen im Monat"), h("span", { class: "zahl" }, euro(plan.einkommen))),
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, h("a", { href: "#/raten" }, "Raten und feste Zahlungen")), h("span", { class: "zahl" }, euro(-plan.verpflichtungen))),
    h("div", { class: "zeile" }, h("span", { class: "haupt" }, "In Umschläge verteilt"), h("span", { class: "zahl" }, euro(-plan.verteilt))),
    h("div", { class: "zeile summe" }, h("span", { class: "haupt" }, "Noch nicht verteilt"), h("span", { class: "zahl" }, euro(plan.nichtVerteilt))),
    h("p", { class: "leise" }, plan.nichtVerteilt >= 0
      ? `Du kannst noch ${euro(plan.nichtVerteilt)} auf Umschläge verteilen.`
      : `Du hast ${euro(-plan.nichtVerteilt)} mehr verteilt, als nach Einkommen und festen Zahlungen bleibt.`),
    plan.einkommen === 0 ? h("p", { class: "leise" }, "Tipp: Trag dein Einkommen unter ", h("a", { href: "#/profil" }, "Profil"), " ein.") : null,
  );

  const liste = karte("Umschläge",
    plan.umschlaege.length ? null : h("p", { class: "leise" }, "Noch keine Umschläge. Leg unten den ersten an."),
    ...plan.umschlaege.map((u) => h("a", { class: "zeile", href: `#/umschlaege/${encodeURIComponent(u.id)}?monat=${monat}` },
      h("span", { class: "haupt" },
        h("span", {}, u.name, ctx.z.einstellungen.shoppingUmschlagId === u.id ? h("span", { class: "marke-klein" }, "in der Mitteilung") : null),
        balken(u.planbetrag ? u.ausgegeben / u.planbetrag : 0, `${euro(u.ausgegeben)} von ${euro(u.planbetrag)} ausgegeben`, ctx.z.einstellungen.shoppingUmschlagId === u.id),
        h("small", {}, `${euro(u.ausgegeben)} von ${euro(u.planbetrag)} ausgegeben`)),
      h("span", { class: "zahl" }, u.uebrig >= 0 ? `${euro(u.uebrig)} übrig` : `${euro(-u.uebrig)} über Plan`))),
    plan.ohneUmschlag.anzahl ? h("p", { class: "leise" }, h("a", { href: `#/umsaetze?monat=${monat}` }, `${plan.ohneUmschlag.anzahl} Ausgaben ohne Umschlag (${euro(plan.ohneUmschlag.summe)}) zuordnen`)) : null,
    neuerUmschlag(ctx),
  );

  return h("div", {}, unterkopf("Umschläge"), kopf, ausgabeErfassen(ctx, monat), liste);
}

function neuerUmschlag(ctx) {
  const name = feld({ label: "Name", platzhalter: "z. B. Lebensmittel", pflicht: true });
  const plan = feld({ label: "Planbetrag im Monat in €", art: "betrag", platzhalter: "z. B. 200,00" });
  return h("details", {}, h("summary", {}, "+ Umschlag anlegen"),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const n = name.eingabe.value.trim();
        if (!n) return;
        const betrag = leseBetrag(plan.eingabe.value) ?? 0;
        ctx.aendern((z) => {
          const u = { id: neueId(), name: n, planbetrag: Math.max(0, betrag) };
          z.umschlaege.push(u);
          if (!z.einstellungen.shoppingUmschlagId && /shop|kleid|mode/i.test(n)) z.einstellungen.shoppingUmschlagId = u.id;
        }, `Umschlag „${n}“ angelegt.`);
      },
    }, name.el, plan.el, h("button", { class: "knopf", type: "submit" }, "Anlegen")));
}

/** Ausgabe von Hand erfassen (wie in Goodbudget: sofort nach dem Kauf). */
function ausgabeErfassen(ctx, monat) {
  const z = ctx.z;
  if (!z.umschlaege.length) return null;
  const betrag = feld({ label: "Betrag in €", art: "betrag", pflicht: true, platzhalter: "z. B. 12,90" });
  const wofuer = feld({ label: "Wofür / wo", platzhalter: "z. B. REWE" });
  const umschlag = feld({ label: "Umschlag", art: "auswahl", optionen: Object.fromEntries(z.umschlaege.map((u) => [u.id, u.name])), wert: z.umschlaege[0].id });
  const datum = feld({ label: "Datum", art: "datum", wert: monatVon(ctx.heute()) === monat ? ctx.heute() : `${monat}-01` });
  const art = feld({ label: "Art", art: "auswahl", optionen: { aus: "Ausgabe", ein: "Rückerstattung" }, wert: "aus" });
  return h("section", { class: "karte" }, h("details", {}, h("summary", {}, "+ Ausgabe erfassen"),
    h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const b = leseBetrag(betrag.eingabe.value);
        if (!b) { ctx.meldung("Bitte einen Betrag eingeben."); return; }
        const vorzeichen = art.eingabe.value === "ein" ? 1 : -1;
        ctx.aendern((zz) => {
          zz.umsaetze.push({ id: neueId(), datum: datum.eingabe.value || ctx.heute(), betrag: vorzeichen * Math.abs(b),
            gegenpartei: wofuer.eingabe.value.trim(), text: "", umschlagId: umschlag.eingabe.value, quelle: "hand" });
        }, "Gespeichert.");
      },
    }, betrag.el, wofuer.el, h("div", { class: "reihe" }, umschlag.el, art.el), datum.el,
    h("p", { class: "leise" }, "Von Hand erfasste Ausgaben ändern auch deinen Kontostand in ShopWell."),
    h("button", { class: "knopf", type: "submit" }, "Speichern"))));
}

function umschlagBearbeiten(ctx, id, monat) {
  const u = ctx.z.umschlaege.find((x) => x.id === id);
  if (!u) return karte("Umschlag nicht gefunden", h("a", { href: "#/umschlaege" }, "Zurück"));
  const name = feld({ label: "Name", wert: u.name, pflicht: true });
  const plan = feld({ label: "Planbetrag im Monat in €", art: "betrag", wert: u.planbetrag });
  const shopping = feld({ label: "Diesen Umschlag in der Mitteilung vor Shopping-Apps zeigen", art: "haken", wert: ctx.z.einstellungen.shoppingUmschlagId === u.id });
  const umsaetze = umsaetzeImMonat(ctx.z, monat).filter((x) => x.umschlagId === u.id);

  return h("div", {}, unterkopf(u.name, `#/umschlaege?monat=${monat}`, "Umschläge"),
    karte(null,
      h("form", {
        onsubmit: (e) => {
          e.preventDefault();
          ctx.aendern((z) => {
            const x = z.umschlaege.find((y) => y.id === id);
            x.name = name.eingabe.value.trim() || x.name;
            x.planbetrag = Math.max(0, leseBetrag(plan.eingabe.value) ?? 0);
            if (shopping.eingabe.checked) z.einstellungen.shoppingUmschlagId = id;
            else if (z.einstellungen.shoppingUmschlagId === id) z.einstellungen.shoppingUmschlagId = null;
          }, "Gespeichert.");
          ctx.gehe(`#/umschlaege?monat=${monat}`);
        },
      }, name.el, plan.el, shopping.el,
      h("div", { class: "knoepfe" },
        h("button", { class: "knopf", type: "submit" }, "Speichern"),
        h("a", { class: "knopf leise", href: `#/umschlaege?monat=${monat}` }, "Abbrechen"),
        knopf("Löschen", () => {
          if (!confirm(`Umschlag „${u.name}“ löschen? Zugeordnete Umsätze bleiben erhalten, aber ohne Umschlag.`)) return;
          ctx.aendern((z) => {
            z.umschlaege = z.umschlaege.filter((y) => y.id !== id);
            for (const x of z.umsaetze) if (x.umschlagId === id) x.umschlagId = null;
            z.einstellungen.regeln = z.einstellungen.regeln.filter((g) => g.umschlagId !== id);
            if (z.einstellungen.shoppingUmschlagId === id) z.einstellungen.shoppingUmschlagId = null;
          }, "Umschlag gelöscht.");
          ctx.gehe("#/umschlaege");
        }, "leise")))),
    karte(`Umsätze ${monatsname(monat)}`,
      umsaetze.length ? null : h("p", { class: "leise" }, "Keine Umsätze in diesem Monat."),
      ...umsaetze.map((x) => h("div", { class: "zeile" },
        h("span", { class: "haupt" }, h("span", {}, x.gegenpartei || x.text || "ohne Text"), h("br"), h("small", {}, deutsch(x.datum))),
        h("span", { class: "zahl" }, euro(x.betrag))))),
  );
}
