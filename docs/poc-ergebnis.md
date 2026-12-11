# PoC-Ergebnis: Kurzbefehl und Browser-Speicher auf dem iPhone

**Datum:** … · **Getestet von:** … · **Gerät:** … · **iOS-Version:** …
**Seite:** https://hauernkls.github.io/shopwell-app/poc/?quelle=kurzbefehl

## Einrichtung des Kurzbefehls

Kurzbefehle → Automation → Neue Automation → App → Apps: … → „Wird geöffnet“ → „Sofort ausführen“ →
Aktion „URL öffnen“ → URL oben.

Abweichungen bei den Bezeichnungen: …

## Prüfpunkte

| Nr. | Prüfpunkt | Vorgehen | Erfolg, wenn | Ergebnis | ✓/✗ |
|---|---|---|---|---|---|
| 1 | Start ohne Rückfrage | Shop-App 5-mal öffnen | Pause-Seite öffnet sich ohne Rückfrage | | |
| 2 | Speicher bleibt erhalten | Spielraum eintragen, Safari schließen, iPhone neu starten, Seite öffnen | Spielraum noch da | | |
| 3 | Gleicher Speicher | Seite zusätzlich von Hand in Safari öffnen | `hand` und `kurzbefehl` in derselben Liste | | |
| 4 | Zählung stimmt | nach 5 Öffnungen zählen | genau 5 neue Einträge, keine doppelten | | |
| 5 | Rückweg zum Shop | nach der Pause zurück zur Shop-App wechseln | Wechsel ohne erneute Pause möglich (keine Schleife); falls Schleife: Sperrzeit im Kurzbefehl testen | | |

## Beobachtungen

- …

## Folgen für das MVP

- …

→ Grundlage für `docs/adr/0001-web-app-statt-react-native.md`.
