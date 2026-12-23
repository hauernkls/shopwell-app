// Kleiner Testläufer ohne Abhängigkeiten. Läuft mit Node (`node tests/run.mjs`), mit JavaScriptCore
// (`jsc -m tests/run.mjs` auf dem Mac) und im Browser (`tests/index.html`).

const ausgabe = globalThis.print ?? ((...a) => console.log(...a));
const tests = [];

export function test(name, fn) {
  tests.push([name, fn]);
}

export function gleich(ist, soll, text = "") {
  const a = JSON.stringify(ist);
  const b = JSON.stringify(soll);
  if (a !== b) throw new Error(`${text ? text + ": " : ""}erwartet ${b}, bekommen ${a}`);
}

export function wahr(wert, text = "Bedingung nicht erfüllt") {
  if (!wert) throw new Error(text);
}

export function starte() {
  let ok = 0;
  const fehler = [];
  for (const [name, fn] of tests) {
    try { fn(); ok++; } catch (e) { fehler.push(`FEHLER ${name}: ${e.message}`); }
  }
  fehler.forEach((f) => ausgabe(f));
  ausgabe(`${ok} ok, ${fehler.length} Fehler`);
  if (fehler.length && globalThis.process) globalThis.process.exitCode = 1;
  return { ok, fehler };
}
