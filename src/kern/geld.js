// Beträge rechnen wir in Cent (ganze Zahlen). So entstehen keine Rundungsfehler wie 0,1 + 0,2 = 0,30000000000000004.

/**
 * Liest einen Betrag aus einem Text und gibt Cent zurück, sonst null.
 * Versteht deutsche und englische Schreibweise: "1.234,56", "-12,50", "12.50", "1,234.56", "12,50 €", "12,50-".
 */
export function leseBetrag(eingabe) {
  if (typeof eingabe === "number") return Number.isFinite(eingabe) ? Math.round(eingabe * 100) : null;
  if (eingabe == null) return null;
  let s = String(eingabe).trim().replace(/−/g, "-").replace(/\s|€|EUR/gi, "");
  if (!s) return null;

  let negativ = false;
  if (s.startsWith("(") && s.endsWith(")")) { negativ = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { negativ = !negativ; s = s.slice(0, -1); }
  if (s.startsWith("-")) { negativ = !negativ; s = s.slice(1); } else if (s.startsWith("+")) { s = s.slice(1); }

  // Dezimaltrennzeichen ist das letzte Komma oder der letzte Punkt, wenn danach ein oder zwei Ziffern folgen.
  const pos = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  let ganz = s;
  let nachkomma = "";
  if (pos >= 0) {
    const rest = s.length - pos - 1;
    if (rest >= 1 && rest <= 2) { ganz = s.slice(0, pos); nachkomma = s.slice(pos + 1); }
  }
  ganz = ganz.replace(/[.,']/g, "");
  if (!/^\d*$/.test(ganz) || !/^\d*$/.test(nachkomma) || (ganz === "" && nachkomma === "")) return null;
  const cent = Number(ganz || "0") * 100 + Number((nachkomma + "00").slice(0, 2));
  return negativ ? -cent : cent;
}

const EURO = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

/** 14250 → "142,50 €" */
export function euro(cent) {
  if (cent == null || !Number.isFinite(cent)) return "–";
  return EURO.format(cent / 100);
}

/** Cent als Eingabetext für ein Formularfeld: 14250 → "142,50" */
export function alsEingabe(cent) {
  if (cent == null) return "";
  const negativ = cent < 0;
  const a = Math.abs(cent);
  return `${negativ ? "-" : ""}${Math.floor(a / 100)},${String(a % 100).padStart(2, "0")}`;
}

export function summe(liste, feld = "betrag") {
  return liste.reduce((s, x) => s + (x[feld] || 0), 0);
}

const ZAHL1 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const ZAHL0 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

/** Zahl für Umrechnungen: unter 10 mit einer Nachkommastelle, sonst ganz. */
export function zahl(x) {
  if (!Number.isFinite(x)) return "–";
  return Math.abs(x) < 10 ? ZAHL1.format(x) : ZAHL0.format(x);
}
