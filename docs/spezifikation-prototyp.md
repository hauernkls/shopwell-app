# Spezifikation Prototyp (Stufe 3)

**Stand 23.12.2026 · Vorgabe Niklas, Entwurf und Code von Claude (P-08).** Grundlage: Story Map Rel. 1 (Master 18.2–18.6),
verfeinerte Domäne (Master 10), Teil 3 (Master 19–23), App-Skizze `prototyp/01_App_Skizze_Machbarkeit.md` im Text-Repo.

## Mindestanforderungen (Niklas, 23.12.2026)

| Anforderung | Umsetzung | Story · UC | Ort im Code |
|---|---|---|---|
| Grundlegende Budgetfunktionen wie Goodbudget | Umschlagmethode: Einkommen im Monat − feste Zahlungen − in Umschläge verteilt = noch nicht verteilt; je Umschlag Plan, Ausgaben, übrig; Ausgaben von Hand oder per CSV zuordnen, Regeln „Empfänger → Umschlag“ | A-S1, J-S1 · UC1 | `src/kern/budget.js` `monatsplan`, `src/ui/seiten/umschlaege.js` |
| Spielraum | Kontostand + erwartetes Einkommen − Gesamtbelastung bis Stichtag, mit Rechenweg | A-S1, J-S1 · UC1 | `budget.js` `spielraum` |
| Ratentracker | Ratenkauf, später bezahlen (Zielkauf), Kredit, wiederkehrend; Raten gezahlt/offen, Restbetrag, Mehrkosten, nächste Fälligkeit, Kalenderdatei | A-S4, A-S5 · UC5, UC6 | `src/kern/faelligkeiten.js`, `src/ui/seiten/raten.js` |
| Upload CSV mit Transaktionen | Trennzeichen und Kopfzeile erkennen, Spalten zuordnen (änderbar), UTF-8 und Windows-1252, Soll/Haben, Saldo als Kontostand, Doppelte erkennen, Import rückgängig | A-S10 · UC5 | `src/kern/csv.js`, `src/ui/seiten/umsaetze.js` |
| Blocker einrichten, Mitteilung mit offenem Spielraum | Assistent für Kurzbefehl und Automation „App wird geöffnet“; Mitteilung mit Spielraum, Shopping-Umschlag, nächster Fälligkeit | A-S8 · UC4 | `src/kern/kurzbefehl.js`, `src/ui/seiten/blocker.js`, ADR-0002 |
| Umrechnung in andere Einheiten | Arbeitsstunden, Arbeitstage, % des Monatseinkommens, % des Spielraums, Tage Spielraum, eigene Einheiten | A-S9 · UC7 | `src/kern/umrechnung.js`, `src/ui/seiten/kauf.js` |
| Web-App, wenn möglich | statische Seite, kein Server, GitHub Pages | – | ADR-0001 |

**v0.4.0 (23.12.2026, Testreife):** Design nach den Pitch-Wireframes „Dein Monat“ und „Kurz durchatmen“ (Serifen,
Orange als Akzent, Maskottchen, Tab-Leiste Übersicht · Raten · Merkliste · Profil). Neu: Pause-Seite mit freiwilliger
Absicht (`#/pause?app=…`, Lebenszyklus der Pause), Merkliste mit selbst gewählter Bedenkzeit (A-S3), festgehaltene
Kaufentscheidungen mit Stand (A-S7, Ä1), private Anzeige vermiedener Ausgaben (E4), Ersteinrichtung in 6 Schritten,
Auswertungs-Code für den Nutzertest (nur Anzahlen, `src/kern/messung.js`), Vorführung mit `?demo=1`.

Zusätzlich, weil billig und im Kern von ShopWell: „Kauf prüfen“ (Spielraum vor und nach dem Kauf, Sofortzahlung,
Ratenkauf und später bezahlen nebeneinander, A-S2), Vorschläge aus Umsätzen (Rate erkannt, Abo erkannt; zählen erst
nach Bestätigung, DS-10), Sicherung und Export (JSON, CSV, iCalendar; M-S2).

## Nicht im Prototyp

Bankdaten über einen
Kontoinformationsdienstleister, Abgleich zwischen Geräten, Verschlüsselung des Speichers, echte Sperre mit Screen Time,
KI-Funktionen. Ansicht für Beratungskräfte entfällt nach P-15.

## Fachregeln und Annahmen

- **Spielraum** = Kontostand + erwartetes Einkommen bis Stichtag − Gesamtbelastung bis Stichtag, ohne Kreditlinien,
  darf negativ sein, ohne Wertung (Kernglossar E13, E17, E50; 18.5 J-S1).
- **Kontostand:** zuletzt eingetragener Wert plus alle Umsätze danach. **Referenzdatum** = Datum des Kontostands oder
  des letzten Umsatzes danach.
- **Annahme „gezahlt“:** Anstehende Beträge bis zum Referenzdatum gelten als gezahlt (sie stecken im Kontostand),
  spätere als offen. Die Person kann jeden Betrag umstellen; ein bestätigter Umsatz markiert ihn als gezahlt.
  *Zu prüfen im Nutzertest.*
- **Stichtag:** voreingestellt Monatsende, frei wählbar (18.5 J-S1 Nr. 1).
- **Umschlag** ist ein neuer Lösungsbegriff (Umschlagmethode). Er ist kein Limit: ShopWell sperrt nichts, zeigt nur
  Plan und Ausgaben. Eintrag im Text-Repo `model/domaenenpruefung/aenderungsbedarf.md`.
- **Vereinfachung gegenüber der Domäne:** Angaben werden im Prototyp beim Bearbeiten geändert, nicht ersetzt (Ä2).
  Stände hält der Prototyp nur bei Kaufentscheidungen fest.
- **Wörter aus dem Wireframe:** „Fixkosten“ für wiederkehrende Zahlungsverpflichtungen, „Offene Raten“. „Budget“ aus dem
  Wireframe heißt in der App „Umschlag“, weil „Budget“ in der Domäne der Spielraum ist (Ä-009).

## Definition of Done (Prototyp)

- Tests grün: `jsc -m tests/run.mjs` und `jsc -m tests/oberflaeche.mjs` (Mac) bzw. `node …` (CI).
- Auf einem iPhone in Safari: Beispieldaten laden, CSV hochladen, Ratenplan anlegen, Kurzbefehl einrichten, Mitteilung
  erscheint beim Öffnen einer Shopping-App.
- Version getaggt (`v0.3.0`).
