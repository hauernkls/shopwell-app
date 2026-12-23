// Messung für den Nutzertest (Plan Businessplan §6.4, H3', H4, H5; Teil 3 VT9).
// Nur Anzahlen, keine Beträge, keine Namen, keine Texte. Die Person sieht den Code und teilt ihn selbst.

import { zustandBedenkzeit } from "./kaufentscheidung.js";

const zaehle = (liste, pruefung) => liste.filter(pruefung).length;

export function zusammenfassung(z, heuteISO) {
  const e = z.einstellungen;
  const zaehler = e.zaehler || {};
  const ke = z.kaufentscheidungen;
  const bz = z.bedenkzeiten.map((b) => zustandBedenkzeit(b, heuteISO));
  return {
    v: 1,
    seit: e.ersterStart || heuteISO,
    bis: heuteISO,
    tage: (zaehler.aktiveTage || []).length,
    // H4: Erfassen Personen ihre Raten?
    raten: zaehle(z.verpflichtungen, (v) => v.art !== "wiederkehrend"),
    fest: zaehle(z.verpflichtungen, (v) => v.art === "wiederkehrend"),
    einkommen: z.einkommen.length,
    umschlaege: z.umschlaege.length,
    csv: z.importe.length,
    hand: zaehle(z.umsaetze, (u) => u.quelle === "hand"),
    // H5: Wirkt die Pause?
    pausen: z.pausen.length,
    pWeiter: zaehle(z.pausen, (p) => p.ausgang === "fortgesetzt"),
    pZu: zaehle(z.pausen, (p) => p.ausgang === "nicht_geoeffnet"),
    pOhne: zaehle(z.pausen, (p) => !p.ausgang),
    pAuf: zaehle(z.pausen, (p) => p.ausgang === "aufgeschoben"),
    pAbsicht: zaehle(z.pausen, (p) => !!p.absicht),
    blocker: e.kurzbefehl?.schritte?.fertig ? 1 : 0,
    uebertragen: zaehler.uebertragungen || 0,
    // H3': Ändert „Kauf prüfen“ die Kaufentscheidung?
    pruefen: zaehler.kaufPruefen || 0,
    kaufen: zaehle(ke, (k) => k.ergebnis === "kaufen"),
    verzichten: zaehle(ke, (k) => k.ergebnis === "verzichten"),
    aufschieben: zaehle(ke, (k) => k.ergebnis === "aufschieben"),
    bLaeuft: zaehle(bz, (x) => x === "laeuft" || x === "faellig"),
    bBeendet: zaehle(bz, (x) => x === "beendet"),
    bVerfallen: zaehle(bz, (x) => x === "verfallen"),
  };
}

const ZEICHEN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Base64url ohne Abhängigkeiten (läuft auch außerhalb des Browsers). Nur für ASCII-Text. */
export function base64url(text) {
  let aus = "";
  for (let i = 0; i < text.length; i += 3) {
    const a = text.charCodeAt(i);
    const b = i + 1 < text.length ? text.charCodeAt(i + 1) : NaN;
    const c = i + 2 < text.length ? text.charCodeAt(i + 2) : NaN;
    const n = (a << 16) | ((b || 0) << 8) | (c || 0);
    aus += ZEICHEN[(n >> 18) & 63] + ZEICHEN[(n >> 12) & 63];
    if (!Number.isNaN(b)) aus += ZEICHEN[(n >> 6) & 63];
    if (!Number.isNaN(c)) aus += ZEICHEN[n & 63];
  }
  return aus;
}

export function ausBase64url(code) {
  let bits = 0;
  let wert = 0;
  let aus = "";
  for (const z of code) {
    const i = ZEICHEN.indexOf(z);
    if (i < 0) throw new Error("ungültiger Code");
    wert = (wert << 6) | i;
    bits += 6;
    if (bits >= 8) { bits -= 8; aus += String.fromCharCode((wert >> bits) & 255); }
  }
  return aus;
}

/** Code zum Teilen: „SW1.“ + Base64url(JSON). */
export function auswertungsCode(z, heuteISO) {
  return `SW1.${base64url(JSON.stringify(zusammenfassung(z, heuteISO)))}`;
}

export function leseCode(code) {
  const teil = String(code).trim().replace(/^SW1\./, "");
  return JSON.parse(ausBase64url(teil));
}
