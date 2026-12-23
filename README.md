# ShopWell – „Pause before you pay“

Studienprojekt an der Hochschule Karlsruhe, WS 2026/27 (Service & Solution Design; Innovationsmanagement &
Entrepreneurship). Team: Naime, Niklas, Noor, Stephanie.

ShopWell zeigt jungen Erwachsenen vor einer Kaufentscheidung ihren Spielraum und ihre Gesamtbelastung aus allen
Zahlungsverpflichtungen (Ratenkauf, „später bezahlen“). Die Angaben bleiben auf dem Gerät.

## Stand

| Stufe | Frage | Ordner | Version | Status |
|---|---|---|---|---|
| 1 PoC | Öffnet ein iOS-Kurzbefehl die Pause-Seite, bleiben die Werte im Browser-Speicher erhalten? | `poc/` | v0.1.0 | Test auf dem iPhone offen |
| 3 Prototyp | Läuft ShopWell als Web-App mit Umschlägen, Raten, CSV-Import, Pause und Umrechnung? | `index.html`, `src/` | v0.3.0 | läuft auf dem iPhone (23.12.) |
| 3 Prototyp | Testreif: Design nach Pitch-Wireframes, Merkliste, Pause-Seite, Ersteinrichtung, Auswertungs-Code | `index.html`, `src/` | v0.4.0 | gebaut |

Das MVP (Stufe 2) ist im Prototyp aufgegangen. Umfang: `docs/spezifikation-prototyp.md`.

Live: https://hauernkls.github.io/shopwell-app/ · Vorführung mit Beispieldaten: https://hauernkls.github.io/shopwell-app/?demo=1

## Funktionen

- **Ersteinrichtung:** Kontostand, Einkommen, Raten, Umschläge, Pause in 6 Schritten; Hinweis zum Test.
- **Übersicht „Dein Monat“:** Spielraum bis Stichtag mit Rechenweg, nächste Raten, Umschläge, Schalter.
- **Pause „Kurz durchatmen“:** freiwillige Absicht, „Weiter zur App“ oder „Doch nicht öffnen“ (`#/pause?app=Name`).
- **Merkliste:** Bedenkzeit selbst wählen, am Prüftermin „Möchtest du es noch?“.
- **Auswertung für den Test (Profil):** Code mit Anzahlen, ohne Beträge und Namen, zum Teilen.
- **Umschläge** (Umschlagmethode wie Goodbudget): Einkommen verteilen, Ausgaben zuordnen, sehen, was übrig ist.
- **Raten:** Ratenkauf, später bezahlen, Kredit, Miete und Abos; gezahlt/offen, Restbetrag, Mehrkosten, Kalenderdatei.
- **Umsätze:** Kontoauszug als CSV hochladen, Umschlägen zuordnen, Vorschläge für Raten und Abos bestätigen.
- **Kauf prüfen:** Preis umrechnen (Arbeitsstunden, eigene Einheiten …), Spielraum vor und nach dem Kauf.
- **Pause vor Shopping-Apps (iPhone):** Assistent für Kurzbefehl und Automation; Mitteilung mit dem Spielraum (ADR-0002).
- **Mehr:** Kontostand, Einkommen, Umrechnung, Sicherung (JSON), Export (CSV), alles löschen.

## Lokal starten

```
python3 -m http.server 8000
```

Dann http://localhost:8000/ öffnen. „Beispieldaten laden“ füllt die App mit erfundenen Werten.
`beispiel/beispiel-umsaetze.csv` ist eine erfundene CSV im Format der Sparkasse (Windows-1252) zum Testen des Imports.

## Tests

```
# Mac ohne Node: JavaScriptCore ist eingebaut
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
$JSC -m tests/run.mjs          # Rechenkern
$JSC -m tests/oberflaeche.mjs  # Rauchtest der Oberfläche ohne Browser

# mit Node (so läuft es in GitHub Actions)
node tests/run.mjs && node tests/oberflaeche.mjs
```

Im Browser: `tests/index.html`.

## Aufbau

```
index.html            Einstieg
src/kern/             Rechenkern ohne Oberfläche: Datum, Geld, Fälligkeiten, Spielraum und Umschläge,
                      CSV, Erkennung, Umrechnung, Kalender (iCalendar), Kurzbefehl
src/speicher/         Browser-Speicher, Sicherung
src/ui/               Seiten und Helfer
tests/                Tests (eigener kleiner Testläufer, keine Abhängigkeiten)
docs/                 Spezifikation, ADRs
beispiel/             erfundene Beispieldateien
poc/                  Stufe 1 (Wegwerfcode)
```

## Arbeitsweise

- Eigener Branch je Aufgabe, Pull Request, Freigabe durch eine zweite Person.
- Entscheidungen zur Architektur stehen als ADR in `docs/adr/`.
- KI-Unterstützung wird offengelegt (Commit-Trailer `Co-Authored-By`). PoC und Prototyp hat Claude auf Wunsch von
  Niklas geschrieben (P-08).
