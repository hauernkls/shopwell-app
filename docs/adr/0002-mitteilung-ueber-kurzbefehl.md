# ADR-0002: Mitteilung vor Shopping-Apps über Kurzbefehl und Textdatei statt Web-Push

- **Status:** angenommen (23.12.2026)
- **Kontext:** Anforderung: Öffnet die Person eine Shopping-App, erscheint eine Mitteilung mit dem offenen
  Spielraum. Eine Web-App erfährt nicht, wann eine andere App geöffnet wird. Web-Push geht unter iOS seit 16.4, aber nur
  für Web-Apps auf dem Home-Bildschirm und nur über einen Push-Server (WebKit 2023). Ein Server müsste den Spielraum
  kennen; das widerspricht „lokal zuerst“ (DS-1, M-S1).
- **Entscheidung:**
  1. Kurzbefehl **„ShopWell Stand“** (Aktion „Datei sichern“) schreibt den Text, den ShopWell übergibt, in
     `Shortcuts/shopwell-stand.txt`. ShopWell startet ihn über
     `shortcuts://x-callback-url/run-shortcut?name=…&input=text&text=…&x-success=…` und bekommt den Rücksprung.
  2. **Automation „App wird geöffnet“** (gewählte Shopping-Apps, „Sofort ausführen“) liest die Datei und zeigt sie
     mit „Mitteilung anzeigen“.
  3. Die App führt durch die Einrichtung (`#/blocker`) und erinnert, wenn der übertragene Stand veraltet ist.
- **Folgen:**
  - (+) Kein Server, keine Anmeldung, keine Angaben verlassen das Gerät (außer in die eigene iCloud, falls aktiv).
  - (+) Die Mitteilung erscheint, bevor die Shopping-App benutzt wird.
  - (−) Die Mitteilung zeigt den **zuletzt übertragenen** Stand, nicht den Stand in Echtzeit. Gegenmaßnahme:
    Zeitstempel in der Mitteilung, Hinweis in der Übersicht.
  - (−) Die Einrichtung ist Handarbeit (ca. 5 Minuten); iOS erlaubt nicht, Automationen von außen anzulegen.
  - (−) Die Mitteilung enthält Beträge. Das weicht von DS-9 ab (Benachrichtigungen ohne Inhalte; bis 27.12.2026 DS-13, dort seit TE-39 als Ausnahme aufgenommen), weil die
    Anforderung den Spielraum in der Mitteilung verlangt. Gegenmaßnahme: Vorschau nur „Wenn entsperrt“ (Schritt 4
    im Assistenten).
  - (−) Nur iPhone. Android hat keine vergleichbare Automation ohne eigene App.
- **Quellen:** Apple, Kurzbefehle-Benutzerhandbuch „x-callback-url verwenden“,
  https://support.apple.com/guide/shortcuts/use-x-callback-url-apdcd7f20a6f/ios (Abruf 23.12.2026); WebKit, „Web Push
  for Web Apps on iOS and iPadOS“, 2023, https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
  (Abruf 23.12.2026).
