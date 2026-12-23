// Kalenderdatei nach iCalendar (RFC 5545). Die Kalender-App des Geräts erinnert an Fälligkeiten.
// DS-13: Erinnerungen ohne Inhalte. Betrag und Anbieter stehen nur im Titel, wenn die Person das einschaltet.

import { plusTage } from "./datum.js";

const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const kompakt = (iso) => iso.replace(/-/g, "");

/** Lange Zeilen falten (RFC 5545, 3.1): höchstens 75 Zeichen, Folgezeilen beginnen mit einem Leerzeichen. */
function falte(zeile) {
  if (zeile.length <= 74) return zeile;
  const teile = [];
  for (let i = 0; i < zeile.length; i += 73) teile.push((i ? " " : "") + zeile.slice(i, i + 73));
  return teile.join("\r\n");
}

function zeitstempel(jetzt) {
  return jetzt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * ereignisse: [{ uid, datum, titel, beschreibung? }]
 * Ganztägige Termine mit Erinnerung am Vortag um 9 Uhr (TRIGGER −15 Stunden ab Mitternacht).
 */
export function erzeugeICS(ereignisse, jetzt = new Date()) {
  const z = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ShopWell//Prototyp//DE", "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH", "X-WR-CALNAME:ShopWell"];
  for (const e of ereignisse) {
    z.push("BEGIN:VEVENT", `UID:${e.uid}@shopwell`, `DTSTAMP:${zeitstempel(jetzt)}`,
      `DTSTART;VALUE=DATE:${kompakt(e.datum)}`, `DTEND;VALUE=DATE:${kompakt(plusTage(e.datum, 1))}`,
      `SUMMARY:${esc(e.titel)}`);
    if (e.beschreibung) z.push(`DESCRIPTION:${esc(e.beschreibung)}`);
    z.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.titel)}`, "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT");
  }
  z.push("END:VCALENDAR");
  return z.map(falte).join("\r\n") + "\r\n";
}
