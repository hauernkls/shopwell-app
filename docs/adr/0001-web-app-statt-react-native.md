# ADR-0001: Web-App statt React Native mit Screen Time

- **Status:** angenommen (23.12.2026, Niklas: „Wenn es als WebApp funktionieren kann, machen wir es so“)
- **Kontext:** Der Master plant Rel. 1 als React-Native-App mit Screen Time (12.3, 13.3, 18.7) und verwirft eine
  Web-App für UC1 (13.3: „kann nicht sperren, kein lokaler Kern“). Screen Time braucht die Freigabe „Family Controls“
  durch Apple mit unklarer Wartezeit, dazu App Store, Mac und Xcode. SSD Teil 5 ist am 15.01.2027 fällig.
- **Entscheidung:** Der Prototyp ist eine statische Web-App (HTML, CSS, JavaScript ohne Build-Werkzeug) auf GitHub
  Pages. Alle Angaben liegen im Browser-Speicher des Geräts. Die Pause vor Shopping-Apps kommt über die iOS-App
  „Kurzbefehle“ (ADR-0002).
- **Folgen:**
  - (+) Ohne Freigabe, Store und Server baubar; läuft auf jedem Gerät mit Browser; keine Finanzangaben beim Team.
  - (+) Der Rechenkern läuft lokal im Browser, auch ohne Netz. Die Begründung in 13.3 („kein lokaler Kern“) trifft
    damit nicht zu.
  - (−) Keine echte Sperre. Die Pause ist freiwillig und abschaltbar, nur auf dem iPhone.
  - (−) Safari kann den Speicher einer Seite nach 7 Tagen ohne Besuch löschen; Gegenmaßnahme Sicherung als Datei.
  - Die Zielarchitektur in Teil 4 bleibt React Native mit Screen Time; der Prototyp zeigt die Abweichung offen.
