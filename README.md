# Foto-Countdown – gemeinsame Online-Version

Diese Version synchronisiert Termine und Fotos zwischen allen Personen, die denselben Link öffnen. Sie verwendet Supabase (Datenbank + Storage). GitHub Pages bleibt das kostenlose Hosting der App.

## Wichtig zur Freigabe (Variante A)
Jeder, der den App-Link kennt, kann Termine und Fotos sehen, hinzufügen und löschen. Es gibt keinen Login. Fotos liegen in einem öffentlichen Storage-Bucket. Teile den Link daher nur mit Personen, denen du diese Bearbeitungsrechte geben möchtest. Die Supabase `anon`/`publishable`-Kennung ist für den Browser vorgesehen; niemals den `service_role`-Schlüssel verwenden.

## 1. Supabase-Projekt erstellen
1. Öffne https://supabase.com und erstelle ein kostenloses Projekt.
2. Warte, bis das Projekt bereit ist.
3. Öffne **SQL Editor** → **New query**.
4. Öffne die Datei `supabase-setup.sql`, kopiere den gesamten Inhalt in den SQL Editor und klicke **Run**.

## 2. Projektwerte in config.js eintragen
1. Supabase: **Project Settings** → **API** (je nach Oberfläche auch **API Keys**).
2. Kopiere die **Project URL**.
3. Kopiere den `anon` / `publishable` Key. Nicht `service_role` oder `secret` verwenden.
4. Öffne `config.js` und ersetze:
   - `HIER_SUPABASE_PROJECT_URL_EINTRAGEN` durch die Project URL
   - `HIER_SUPABASE_ANON_KEY_EINTRAGEN` durch den anon/publishable Key
5. Speichere die Datei.

## 3. Dateien auf GitHub Pages aktualisieren
Lade alle Dateien und Unterordner dieses Projektordners in dein bestehendes Repository hoch und ersetze die alten Dateien. `index.html`, `app.js`, `config.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icon.svg` und `supabase-setup.sql` müssen direkt im Repository-Hauptverzeichnis liegen. `README.md` ist nur eine Anleitung.

Nach dem Deployment öffne die Website einmal. Beim ersten Start werden vorhandene lokale Termine und Fotos dieses Browsers in Supabase übernommen. Danach greifen alle Geräte auf den gemeinsamen Stand zu. Falls die erste Übernahme nicht gelingt, prüfe die Supabase-Konfiguration und lade die Seite erneut.

## 4. Teilen
Teile dieselbe GitHub-Pages-Adresse. Änderungen werden ungefähr alle 8 Sekunden von anderen geöffneten Geräten abgeholt. Neue Termine und Foto-Uploads werden sofort in die gemeinsame Datenbank geschrieben.

## Hinweise
- Der erste Start mit leerer Supabase-Datenbank übernimmt die lokalen Daten des Geräts, das zuerst öffnet. Falls mehrere Geräte alte lokale Daten haben, entscheide vorher, welches Gerät den maßgeblichen Stand enthält.
- Änderungen an derselben Datenliste zur exakt gleichen Zeit können sich überschreiben (einfaches gemeinsames Datenmodell, kein kollaborativer Konfliktabgleich).
- Kostenlose Supabase-Projekte haben Nutzungs- und Speicherlimits; Fotos werden als JPEG bis max. 1600 px gespeichert.
- Das bisherige PWA-Verhalten bleibt bestehen: iOS kann Hintergrundaktivitäten pausieren; ein natives iPhone-Widget ist nicht enthalten.
