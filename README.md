# Foto-Countdown PWA

Eine lokale Progressive Web App als Web-Umsetzung der SwiftUI-App.

## Funktionen
- Ereignisse mit Titel, Start und Ende
- Countdown bis zum nächsten Ereignis
- Laufendes Ereignis hat Vorrang und zeigt 00:00:00
- Fotos lokal im Browser speichern (max. 20)
- Foto-Rotation alle 30 Minuten
- Testtermine
- Backup/Restore inklusive Fotos als JSON-Datei
- Offline-Caching nach dem ersten Laden

## Lokal testen
Service Worker und Installierbarkeit benötigen HTTPS oder `localhost`.
Im Projektordner z. B.:

```bash
python3 -m http.server 8000
```

Dann am Mac `http://localhost:8000` öffnen. Für Tests auf dem iPhone muss die App über eine HTTPS-Adresse erreichbar sein.

## Auf iPhone installieren
1. PWA über eine HTTPS-Adresse in Safari öffnen.
2. Teilen antippen.
3. „Zum Home-Bildschirm“ wählen.
4. „Hinzufügen“ bestätigen.

## Kostenlos hosten
Das Projekt kann als statische Website z. B. mit GitHub Pages veröffentlicht werden. Danach ist die HTTPS-Adresse auf mehreren Geräten erreichbar.

## Daten auf weitere Geräte übertragen
Die Daten werden absichtlich lokal im jeweiligen Browser gespeichert. Auf dem ersten Gerät unter „Daten exportieren“ ein Backup erstellen und dieses auf dem anderen Gerät importieren. Automatische Synchronisierung zwischen Geräten ist in dieser ersten Version nicht enthalten.

## Bekannte PWA-Grenzen auf iOS
- Kein natives iOS-Home-Screen-Widget.
- Countdown aktualisiert sich zuverlässig während die PWA geöffnet ist; iOS kann Hintergrundaktivität und Timer pausieren.
- Fotos und Termine bleiben lokal auf dem Gerät; Browserdaten sollten nicht gelöscht werden.
