# PoC-Ergebnis: Kurzbefehl und Browser-Speicher auf dem iPhone

**Datum:** 30.12.2026 · **Getestet von:** Niklas · **Gerät:** iPhone 13 Pro · **Browser:** Safari 27.2 (laut Kennung) · **iOS-Version:** neueste für das Gerät verfügbare
**Shop-App:** Amazon · **Kurzbefehl zum Laden:** https://www.icloud.com/shortcuts/3313d02525664c3586fbaa675b8411a3
(den Auslöser „App wird geöffnet“ legt man selbst an; Automationen lassen sich nicht teilen)
**Seite:** https://hauernkls.github.io/shopwell-app/poc/?quelle=kurzbefehl

## Einrichtung des Kurzbefehls

Die Datei liegt direkt im Ordner „Shortcuts“ (iCloud Drive). Lesen und Sichern müssen auf **dieselbe Stelle** zeigen.

Kurzbefehle → Automation → + → App → Shop-App → „Wird geöffnet“ → „Sofort ausführen“, „Bei Ausführung
benachrichtigen“ aus → Neuer leerer Kurzbefehl. Aktionen (mit Sperrzeit gegen die Schleife, siehe Prüfpunkt 5):

```
Datei aus [Shortcuts] abrufen: shopwell-pause-zeit.txt   (Fehler, falls nicht gefunden: aus)
Wenn [Datei] hat einen beliebigen Wert
    Datumsangaben aus [Datei] abrufen
    Zeit zwischen [Datumsangaben] und [Aktuelles Datum] in Minuten
    Wenn [Zeit zwischen Datumsangaben] ist zwischen -5 und 5
        Diesen Kurzbefehl stoppen
    Ende
Ende
Datum: Aktuelles Datum
[Datum] formatieren: Kurz / Kurz
[Formatiertes Datum] sichern in [Shortcuts]: shopwell-pause-zeit.txt   (Fragen: aus, Überschreiben: an)
URLs öffnen: https://hauernkls.github.io/shopwell-app/poc/?quelle=kurzbefehl
```

„-5 bis 5“, weil das Vorzeichen von „Zeit zwischen Datumsangaben“ von der Reihenfolge abhängt. Statt „Diesen
Kurzbefehl stoppen“ geht auch ein Merker (`Pause` = 1/0), der Sichern und „URLs öffnen“ in einem eigenen „Wenn“ schützt.

Abweichungen bei den Bezeichnungen: Die Aktion zum Lesen heißt „Datei aus Ordner abrufen“; das Pfadfeld von
„Datei sichern“ erscheint erst, wenn „Fragen, wo gesichert werden soll“ aus ist.

## Prüfpunkte

| Nr. | Prüfpunkt | Vorgehen | Erfolg, wenn | Ergebnis | ✓/✗ |
|---|---|---|---|---|---|
| 1 | Start ohne Rückfrage | Shop-App 5-mal öffnen | Pause-Seite öffnet sich ohne Rückfrage | 5 Aufrufe 09:31:52–09:32:38, ohne Rückfrage | ✓ |
| 2 | Speicher bleibt erhalten | Spielraum eintragen, Safari schließen, iPhone neu starten, Seite öffnen | Spielraum noch da | Spielraum über alle Aufrufe erhalten; Neustart noch nicht geprüft | offen |
| 3 | Gleicher Speicher | Seite zusätzlich von Hand in Safari öffnen | `hand` und `kurzbefehl` in derselben Liste | Eintrag `hand` in derselben Liste | ✓ |
| 4 | Zählung stimmt | nach 5 Öffnungen zählen | genau 5 neue Einträge, keine doppelten | genau 5 Einträge | ✓ |
| 5 | Rückweg zum Shop | nach der Pause zurück zur Shop-App wechseln | Wechsel ohne erneute Pause möglich (keine Schleife); falls Schleife: Sperrzeit im Kurzbefehl testen | ohne Sperrzeit Schleife; mit 5 Minuten Sperrzeit keine Schleife, auch nach Ablauf der Sperrzeit erneut geprüft (30.12.2026) | ✗ → ✓ |

## Beobachtungen

- Ohne Sperrzeit startet die Automation bei jeder Rückkehr zur Shop-App erneut: iOS unterscheidet nicht zwischen
  Öffnen und Zurückwechseln.
- Zwei Fehler beim Einbau der Sperrzeit, beide erst auf dem Gerät sichtbar:
  1. „Datei sichern“ legte einen Unterordner `Shortcuts/Shortcuts/` an, gelesen wurde `Shortcuts/`. Die Prüfung fand
     nie eine letzte Pause. Ursache: der Ordner „Shortcuts“ war doppelt angegeben.
  2. Die Bedingung lautete „ist 5“ (ein Zeitpunkt) statt „ist zwischen -5 und 5“ (ein Zeitraum).
- Ein eigener Kurzbefehl „Sperrzeit-Test“, der Datei, erkanntes Datum und Minuten anzeigt, half bei der Fehlersuche.

## Folgen für das MVP

- Die „stärkere Pause“ (URL öffnen) im Assistenten braucht die Sperrzeit; sonst entsteht die Schleife.
- Der Assistent sollte sagen, dass Lesen und Sichern auf denselben Ordner zeigen müssen (nicht `Shortcuts/Shortcuts/`).

→ Grundlage für `docs/adr/0001-web-app-statt-react-native.md`.
