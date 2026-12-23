// Speicher im Browser (localStorage). Alle Zugriffe an dieser einen Stelle (prototyp/00_Vorgehen.md §4.3).
// Angaben bleiben auf dem Gerät (DS-1). Safari kann den Speicher nach 7 Tagen ohne Besuch löschen,
// darum gibt es die Sicherung als Datei.

import { leererZustand, migriere, VERSION } from "../kern/zustand.js";

const SCHLUESSEL = "shopwell.prototyp.v1";

export function laden() {
  try {
    const text = localStorage.getItem(SCHLUESSEL);
    return text ? migriere(JSON.parse(text)) : leererZustand();
  } catch (fehler) {
    console.warn("Speicher nicht lesbar", fehler);
    return leererZustand();
  }
}

export function speichern(zustand) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(zustand));
    return true;
  } catch (fehler) {
    console.warn("Speicher nicht beschreibbar", fehler);
    return false;
  }
}

export function loeschen() {
  try { localStorage.removeItem(SCHLUESSEL); } catch { /* nichts zu tun */ }
}

/** Sicherung als JSON-Datei (M-S2: offenes, dokumentiertes Format). */
export function alsSicherung(zustand, jetzt = new Date()) {
  return JSON.stringify({ format: "shopwell-sicherung", version: VERSION, exportiertAm: jetzt.toISOString(), daten: zustand }, null, 2);
}

export function ausSicherung(text) {
  const roh = JSON.parse(text);
  if (roh?.format !== "shopwell-sicherung" || !roh.daten) throw new Error("Das ist keine ShopWell-Sicherung.");
  return migriere(roh.daten);
}
