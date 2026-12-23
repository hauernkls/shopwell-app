/** Eindeutige ID für neue Einträge. Nutzt die Funktion des Browsers, wenn es sie gibt. */
export function neueId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}
