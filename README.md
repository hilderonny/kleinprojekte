# Kleinprojekte

Schlanke Web-App (PWA) für private Kleinprojekte – z. B. Umbau am Haus, Facharbeit, Studium. Läuft im Browser, lässt sich auf dem Smartphone installieren und funktioniert offline. Alle Daten bleiben auf dem Gerät.

## Funktionen
- **Heute**: überfällige und bald fällige Aufgaben sowie Termine aller aktiven Projekte
- **Projekte** mit Vorlagen (Umbau, Facharbeit, Studium), Phasen, Fortschritt, Status
- **Aufgaben**, **Termine**, **Notizen** je Projekt
- **Kosten**: Ausgaben mit bezahlt/offen, Abgleich mit Budget
- **Kontakte**: Anruf/E-Mail per Antippen; Übernahme aus dem Telefon (Android/Chrome) oder per vCard, Rückgabe ins Adressbuch als vCard
- **Datensicherung** als JSON-Datei (Export/Import)

## Installation auf dem Smartphone
Seite im Browser öffnen → Menü → „Zum Startbildschirm hinzufügen“ (iPhone: Safari → Teilen → „Zum Home-Bildschirm“).

## Entwicklung
```
npm install
npm run dev
npm test
npm run build
```
Veröffentlichung: Push auf `main` → GitHub Pages (einmalig Settings → Pages → Source „GitHub Actions“).
