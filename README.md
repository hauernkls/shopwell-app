# ShopWell – „Pause before you pay“

Studienprojekt an der Hochschule Karlsruhe, WS 2026/27 (Service & Solution Design; Innovationsmanagement &
Entrepreneurship). Team: Naime, Niklas, Noor, Stephanie.

ShopWell zeigt jungen Erwachsenen vor einer Kaufentscheidung ihren Spielraum und ihre Gesamtbelastung aus allen
Zahlungsverpflichtungen (Ratenkauf, „später bezahlen“). Die Angaben bleiben auf dem Gerät.

## Stand

| Stufe | Frage | Ordner | Version | Status |
|---|---|---|---|---|
| 1 PoC | Öffnet ein iOS-Kurzbefehl die Pause-Seite, bleiben die Werte im Browser-Speicher erhalten? | `poc/` | v0.1.0 | in Arbeit |
| 2 MVP | Erfassen Personen ihre Raten, ändert „Kauf prüfen“ die Kaufentscheidung? (Feldtest) | `src/` | v0.2.0 | offen |
| 3 Prototyp | Läuft die Architektur aus SSD Teil 4 als Ganzes? | `src/` | v0.3.0 | offen |

Live: https://hauernkls.github.io/shopwell-app/poc/

## Lokal starten

```
cd poc && python3 -m http.server 8000
```

Dann http://localhost:8000/?quelle=hand öffnen. Ein Server statt Doppelklick, weil der Browser Dateien vom
Datenträger beim Speichern anders behandelt.

## Arbeitsweise

- PoC: direkt auf `main` (Wegwerfcode, eine Person).
- Ab MVP: eigener Branch je Aufgabe, Pull Request, Freigabe durch eine zweite Person.
- Entscheidungen zur Architektur stehen als ADR in `docs/adr/`.
- KI-Unterstützung wird offengelegt (Commit-Trailer `Co-Authored-By`). Der PoC-Code stammt von Claude auf Wunsch
  von Niklas; ab dem MVP schreibt Niklas den Code, Claude erklärt und prüft.

## Dokumente

- `docs/poc-ergebnis.md` – Testprotokoll des PoC
- `docs/adr/` – Architekturentscheidungen
