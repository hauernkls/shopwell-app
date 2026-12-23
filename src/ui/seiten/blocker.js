// Pause vor Shopping-Apps (A-S8, UC4) über die iOS-App „Kurzbefehle“ (ADR-0002).
// Assistent in fünf Schritten. ShopWell sperrt nichts: Die Pause ist freiwillig und jederzeit abschaltbar (M-E1).

import { h, karte, knopf, istIPhone, unterkopf } from "../dom.js";
import { mitteilungstext, mitteilungsinhalt, uebertragungsUrl, istVeraltet, KURZBEFEHL_NAME, DATEINAME } from "../../kern/kurzbefehl.js";

const VORSCHLAG_APPS = ["Amazon", "Zalando", "SHEIN", "Temu", "ABOUT YOU", "eBay", "Vinted", "OTTO", "H&M", "AliExpress", "Klarna", "PayPal"];

/** Stand an den Kurzbefehl übergeben: öffnet „Kurzbefehle“, danach springt das iPhone zurück. */
export function uebertragen(ctx) {
  const heute = ctx.heute();
  const text = mitteilungstext(ctx.z, heute, ctx.jetzt());
  if (!istIPhone()) {
    ctx.meldung("Das Übertragen geht nur auf dem iPhone (Safari).");
    return;
  }
  ctx.aendern((z) => { z.einstellungen.kurzbefehl.ausstehend = { inhalt: mitteilungsinhalt(z, heute) }; });
  location.href = uebertragungsUrl(text, ctx.basisUrl);
}

/** Rücksprung aus „Kurzbefehle“ (#/blocker?ergebnis=ok|abbruch|fehler). Gibt true zurück, wenn verarbeitet. */
export function verarbeiteRuecksprung(ctx, r) {
  if (r.pfad[0] !== "blocker" || !r.abfrage.get("ergebnis")) return false;
  const ergebnis = r.abfrage.get("ergebnis");
  const fehlertext = r.abfrage.get("errorMessage");
  history.replaceState(null, "", "#/blocker");
  const jetzt = ctx.jetzt();
  const uhr = `${String(jetzt.getHours()).padStart(2, "0")}:${String(jetzt.getMinutes()).padStart(2, "0")}`;
  ctx.aendern((z) => {
    const k = z.einstellungen.kurzbefehl;
    if (ergebnis === "ok") {
      k.letzteUebertragung = `${ctx.heute()}T${uhr}`;
      k.letzterInhalt = k.ausstehend?.inhalt ?? mitteilungsinhalt(z, ctx.heute());
      k.schritte.kurzbefehl = true;
      z.einstellungen.zaehler.uebertragungen = (z.einstellungen.zaehler.uebertragungen || 0) + 1;
    }
    k.ausstehend = null;
  }, ergebnis === "ok" ? "Stand übertragen."
    : ergebnis === "abbruch" ? "Übertragen abgebrochen."
      : `Der Kurzbefehl hat nicht geklappt${fehlertext ? `: ${fehlertext}` : ""}. Heißt er genau „${KURZBEFEHL_NAME}“?`);
  return true;
}

function kopieren(ctx, text) {
  return knopf("kopieren", async () => {
    try { await navigator.clipboard.writeText(text); ctx.meldung(`„${text}“ kopiert.`); } catch { ctx.meldung("Kopieren ging nicht. Bitte abtippen."); }
  }, "klein leise");
}

function schritt(ctx, nr, schluessel, titel, ...inhalt) {
  const k = ctx.z.einstellungen.kurzbefehl;
  const fertig = !!k.schritte[schluessel];
  return h("section", { class: "karte", id: `schritt-${nr}` },
    h("h2", {}, `${nr}. ${titel} `, fertig ? h("span", { class: "schritt-fertig" }, "✓") : null),
    ...inhalt,
    h("div", { class: "knoepfe" }, knopf(fertig ? "Als offen markieren" : "Erledigt", () => ctx.aendern((z) => {
      z.einstellungen.kurzbefehl.schritte[schluessel] = !fertig;
    }), fertig ? "klein leise" : "klein zweit")));
}

const code = (t) => h("span", { class: "code" }, t);

export function blocker(ctx) {
  const z = ctx.z;
  const k = z.einstellungen.kurzbefehl;
  const heute = ctx.heute();
  const vorschau = mitteilungstext(z, heute, ctx.jetzt());
  const iphone = istIPhone();
  const appUrl = `${ctx.basisUrl}#/`;
  const pauseUrl = `${ctx.basisUrl}#/pause?app=`;

  const einleitung = karte("Pause vor Shopping-Apps",
    h("p", {}, "Öffnest du eine Shopping-App, zeigt dein iPhone sofort eine Mitteilung mit deinem Spielraum. Das richtest du einmal in der App „Kurzbefehle“ ein. ShopWell führt dich durch."),
    h("div", { class: "vorschau" }, h("strong", {}, "So sieht die Mitteilung aus"), vorschau),
    h("ul", { class: "leise" },
      h("li", {}, "ShopWell sperrt nichts. Du kannst die Shopping-App sofort weiter nutzen und die Pause jederzeit abschalten."),
      h("li", {}, "Die Mitteilung zeigt den Stand, den du zuletzt übertragen hast. Nach Änderungen erinnert dich die Übersicht."),
      h("li", {}, "Nutze ShopWell dafür in Safari, nicht als App auf dem Home-Bildschirm: Die hätte einen eigenen Speicher.")),
    iphone ? null : h("p", {}, h("strong", {}, "Du bist nicht auf einem iPhone. "), `Öffne diese Adresse in Safari auf deinem iPhone, um die Pause einzurichten: ${appUrl}`),
    k.schritte.fertig ? h("p", { class: "schritt-fertig" }, "Eingerichtet.") : null,
  );

  const appsGewaehlt = new Set(k.apps || []);
  const appWahl = h("div", {}, ...VORSCHLAG_APPS.map((name) => h("label", { class: "haken" },
    h("input", { type: "checkbox", checked: appsGewaehlt.has(name), onchange: (e) => ctx.aendern((zz) => {
      const s = new Set(zz.einstellungen.kurzbefehl.apps || []);
      if (e.target.checked) s.add(name); else s.delete(name);
      zz.einstellungen.kurzbefehl.apps = [...s];
    }) }), " ", name)));

  const s1 = schritt(ctx, 1, "apps", "Shopping-Apps auswählen",
    h("p", {}, "Welche Apps sollen eine Pause bekommen? Die Liste ist nur deine Merkhilfe für Schritt 3."),
    appWahl,
    h("p", { class: "leise" }, "Andere Apps wählst du in Schritt 3 direkt in „Kurzbefehle“ aus."));

  const s2 = schritt(ctx, 2, "kurzbefehl", `Kurzbefehl „${KURZBEFEHL_NAME}“ anlegen`,
    h("p", {}, "Dieser Kurzbefehl speichert deinen Stand in einer kleinen Textdatei. ShopWell startet ihn, wenn du „Stand übertragen“ tippst."),
    h("ol", { class: "schritte" },
      h("li", {}, "Öffne die App ", h("strong", {}, "Kurzbefehle"), ", Tab „Kurzbefehle“, oben rechts ", h("strong", {}, "+"), "."),
      h("li", {}, "Tippe oben auf den Namen und nenne ihn genau ", code(KURZBEFEHL_NAME), " ", kopieren(ctx, KURZBEFEHL_NAME)),
      h("li", {}, "Suche die Aktion ", h("strong", {}, "„Datei sichern“"), " (englisch „Save File“) und tippe sie an."),
      h("li", {}, "Tippe in der Aktion auf das blaue Feld und wähle ", h("strong", {}, "„Kurzbefehleingabe“"), ". Erscheint oben „Eingabe empfangen“, stell dort ", h("strong", {}, "Text"), " ein."),
      h("li", {}, "Klappe die Aktion mit ", h("strong", {}, "›"), " auf: ", h("strong", {}, "„Fragen, wo gesichert werden soll“ aus"), ", Unterpfad ", code(DATEINAME), " ", kopieren(ctx, DATEINAME), ", ", h("strong", {}, "„Überschreiben, falls vorhanden“ an"), "."),
      h("li", {}, "Tippe auf ", h("strong", {}, "Fertig"), ". Komm zurück in Safari zu ShopWell."),
      h("li", {}, "Teste es: Tippe unten auf „Stand übertragen“. Das iPhone öffnet kurz „Kurzbefehle“ und springt zurück. Dann erscheint oben „Stand übertragen.“"),
    ),
    h("div", { class: "knoepfe" }, knopf("Stand übertragen (Test)", () => uebertragen(ctx))),
    k.letzteUebertragung ? h("p", { class: "leise" }, `Zuletzt übertragen: ${k.letzteUebertragung.replace("T", " um ")} Uhr.`) : null,
    h("details", {}, h("summary", {}, "Es klappt nicht"),
      h("ul", {},
        h("li", {}, `Meldung „Kurzbefehl nicht gefunden“: Der Name muss genau „${KURZBEFEHL_NAME}“ sein, mit Leerzeichen und großem S.`),
        h("li", {}, "Es passiert nichts: Erlaube Safari, „Kurzbefehle“ zu öffnen (Rückfrage beim ersten Mal)."),
        h("li", {}, `Prüfen, ob die Datei da ist: App „Dateien“ → iCloud Drive → Shortcuts → ${DATEINAME}. Ohne iCloud Drive liegt der Ordner unter „Auf meinem iPhone“.`))));

  const appsText = (k.apps || []).length ? k.apps.join(", ") : "deine Shopping-Apps";
  const s3 = schritt(ctx, 3, "automation", "Automation „App wird geöffnet“ anlegen",
    h("p", {}, "Die Automation liest die Datei, sobald du eine Shopping-App öffnest, und zeigt sie als Mitteilung."),
    h("ol", { class: "schritte" },
      h("li", {}, "In „Kurzbefehle“ den Tab ", h("strong", {}, "Automation"), " öffnen, dann ", h("strong", {}, "+"), " bzw. „Neue Automation“."),
      h("li", {}, "Wähle ", h("strong", {}, "App"), ". Tippe auf „Auswählen“ und kreuze ", h("strong", {}, appsText), " an. Fertig."),
      h("li", {}, h("strong", {}, "„Wird geöffnet“"), " anlassen. Wähle ", h("strong", {}, "„Sofort ausführen“"), " und schalte ", h("strong", {}, "„Bei Ausführung benachrichtigen“ aus"), ". (Vor iOS 17: „Vor dem Ausführen fragen“ ausschalten.)"),
      h("li", {}, "Weiter → ", h("strong", {}, "„Neuer leerer Kurzbefehl“"), "."),
      h("li", {}, "Aktion ", h("strong", {}, "„Datei abrufen“"), " (englisch „Get File“) hinzufügen: Ordner ", h("strong", {}, "Shortcuts"), ", Pfad ", code(DATEINAME), " ", kopieren(ctx, DATEINAME), ", „Fehler, falls nicht gefunden“ aus."),
      h("li", {}, "Aktion ", h("strong", {}, "„Text aus Eingabe abrufen“"), " (englisch „Get Text from Input“) hinzufügen."),
      h("li", {}, "Aktion ", h("strong", {}, "„Mitteilung anzeigen“"), " (englisch „Show Notification“) hinzufügen. Tippe auf den Text der Mitteilung und setze die Variable ", h("strong", {}, "„Text“"), " ein. Als Titel passt ", code("ShopWell"), "."),
      h("li", {}, "Tippe auf ", h("strong", {}, "Fertig"), "."),
    ),
    h("details", {}, h("summary", {}, "Stärkere Pause: „Kurz durchatmen“ öffnen"),
      h("p", {}, "Füge am Ende die Aktion „URL öffnen“ mit dieser Adresse hinzu. Dann öffnet sich nach der Mitteilung die Pause-Seite: Du wählst, was du vorhast, und entscheidest, ob du weiter shoppst. Für eine einzelne App kannst du ihren Namen ans Ende schreiben, z. B. …app=Zalando."),
      h("p", {}, code(pauseUrl), " ", kopieren(ctx, pauseUrl)),
      h("p", { class: "hilfe" }, "Bekannte Grenze: Wechselst du danach zurück zur Shopping-App, startet die Automation erneut. Dann einfach noch einmal „Weiter zur App“ tippen. Wir messen im Test, wie störend das ist.")),
    h("p", { class: "leise" }, "Die Namen der Aktionen können je nach iOS-Version leicht abweichen. Such in den Aktionen nach „Datei“, „Text“ und „Mitteilung“."));

  const s4 = schritt(ctx, 4, "datenschutz", "Mitteilung nur entsperrt zeigen",
    h("p", {}, "Die Mitteilung enthält Beträge. Damit sie niemand auf dem Sperrbildschirm liest:"),
    h("p", {}, h("strong", {}, "Einstellungen → Mitteilungen → Kurzbefehle → Vorschauen zeigen → „Wenn entsperrt“")),
    h("p", { class: "leise" }, "Öffnest du eine App, ist das iPhone ohnehin entsperrt. Die Mitteilung erscheint also wie gewohnt."));

  const s5 = h("section", { class: "karte", id: "schritt-5" },
    h("h2", {}, "5. Ausprobieren ", k.schritte.fertig ? h("span", { class: "schritt-fertig" }, "✓") : null),
    h("ol", { class: "schritte" },
      h("li", {}, "Tippe auf „Stand übertragen“."),
      h("li", {}, "Öffne eine der gewählten Shopping-Apps."),
      h("li", {}, "Oben erscheint die Mitteilung mit deinem Spielraum.")),
    h("div", { class: "knoepfe" },
      knopf("Stand übertragen", () => uebertragen(ctx)),
      knopf("Hat funktioniert", () => ctx.aendern((zz) => {
        Object.assign(zz.einstellungen.kurzbefehl.schritte, { apps: true, kurzbefehl: true, automation: true, datenschutz: true, fertig: true });
      }, "Pause eingerichtet."), "zweit")),
    !istVeraltet(z, heute) ? h("p", { class: "leise" }, "Der übertragene Stand ist aktuell.") : null,
    h("details", {}, h("summary", {}, "Pause wieder abschalten"),
      h("p", {}, "In „Kurzbefehle“ → Automation die Automation antippen und ausschalten oder nach links wischen und löschen. In ShopWell musst du nichts tun.")));

  return h("div", {}, unterkopf("Pause einrichten", "#/profil", "Profil"), einleitung, s1, s2, s3, s4, s5);
}
