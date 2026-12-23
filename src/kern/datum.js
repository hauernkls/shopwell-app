// Datumswerte sind Texte im Format JJJJ-MM-TT (ISO 8601).
// Texte lassen sich direkt vergleichen ("2026-12-01" < "2026-12-24") und haben keine Zeitzonenfehler.

const zwei = (n) => String(n).padStart(2, "0");

export function zuISO(jahr, monat, tag) {
  return `${String(jahr).padStart(4, "0")}-${zwei(monat)}-${zwei(tag)}`;
}

export function istISO(text) {
  return typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text);
}

export function teile(iso) {
  const [j, m, t] = iso.split("-").map(Number);
  return { j, m, t };
}

/** Heutiges Datum in Ortszeit. */
export function heute(jetzt = new Date()) {
  return zuISO(jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate());
}

export function tageImMonat(jahr, monat) {
  return new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
}

export function plusTage(iso, n) {
  const { j, m, t } = teile(iso);
  const d = new Date(Date.UTC(j, m - 1, t + n));
  return zuISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Monate addieren; der Tag wird am Monatsende gekappt (31.01. + 1 Monat = 28.02.). */
export function plusMonate(iso, n) {
  const { j, m, t } = teile(iso);
  const gesamt = j * 12 + (m - 1) + n;
  const nj = Math.floor(gesamt / 12);
  const nm = (gesamt % 12) + 1;
  return zuISO(nj, nm, Math.min(t, tageImMonat(nj, nm)));
}

export function monatsanfang(iso) {
  const { j, m } = teile(iso);
  return zuISO(j, m, 1);
}

export function monatsende(iso) {
  const { j, m } = teile(iso);
  return zuISO(j, m, tageImMonat(j, m));
}

/** "2026-12-24" → "2026-12" */
export function monatVon(iso) {
  return iso.slice(0, 7);
}

/** Monat ("2026-12") um n Monate verschieben. */
export function plusMonatKey(monat, n) {
  return monatVon(plusMonate(`${monat}-01`, n));
}

export function tageZwischen(von, bis) {
  const a = teile(von);
  const b = teile(bis);
  return Math.round((Date.UTC(b.j, b.m - 1, b.t) - Date.UTC(a.j, a.m - 1, a.t)) / 86400000);
}

export function deutsch(iso) {
  if (!istISO(iso)) return "–";
  const { j, m, t } = teile(iso);
  return `${zwei(t)}.${zwei(m)}.${j}`;
}

export function deutschKurz(iso) {
  if (!istISO(iso)) return "–";
  const { m, t } = teile(iso);
  return `${zwei(t)}.${zwei(m)}.`;
}

const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September",
  "Oktober", "November", "Dezember"];

/** "2026-12" → "Dezember 2026" */
export function monatsname(monat) {
  const [j, m] = monat.split("-").map(Number);
  return `${MONATE[m - 1]} ${j}`;
}
