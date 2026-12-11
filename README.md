# noir

Ein minimalistisches Social Network in Schwarz und Weiß: Feed, Stories, Space (Entdecken), Direktnachrichten, Profile und Aktivität in einer App, mit ruhigen, federnden Animationen.

## Starten

Voraussetzung: **Node.js 22.13 oder neuer** (getestet mit Node 24). Es gibt keine weiteren Abhängigkeiten, die Datenbank ist das in Node eingebaute SQLite.

```powershell
npm start
```

Dann im Browser **http://localhost:3000** öffnen und ein Konto erstellen.

Optional mit Demo-Inhalten (6 Profile, Beiträge, Stories, Kommentare):

```powershell
npm run seed
```

Alle Demo-Profile (z. B. `lena.mono`, `jonas.film`) haben das Passwort `noir-demo-2026`.

Tests (kompletter API-Durchlauf mit temporärer Datenbank):

```powershell
npm test
```

## Funktionen

| Bereich | Was drin ist |
|---|---|
| Konten | Registrieren, Anmelden, Abmelden, Profil & Avatar bearbeiten, Benutzername ändern, Passwort ändern, Konto löschen |
| Feed | Beiträge von dir und Leuten, denen du folgst, endloses Scrollen, Doppeltipp = Gefällt mir mit Herz-Animation |
| Beiträge | Foto mit Bildunterschrift oder reiner Textbeitrag („Gedanken“), bearbeiten, löschen, Link kopieren |
| Filter | 7 Schwarz-Weiß-Filter beim Hochladen: Original, Mono, Noir, Silber, Matt, Hell, Korn |
| Stories | 24 Stunden sichtbar, Vollbild-Viewer mit Fortschrittsbalken, Tippen vor/zurück, Halten zum Pausieren, Wischen zum Schließen, per Nachricht antworten |
| Space | Mosaik der beliebtesten Beiträge, Vorschläge, Suche nach Menschen und `#Hashtags` |
| Chats | Direktnachrichten mit Live-Aktualisierung, Ungelesen-Zähler, Beiträge per Nachricht teilen |
| Aktivität | Likes, Kommentare und neue Follower, gruppiert nach „Neu / Diese Woche / Früher“ |
| Verwaltung | Owner-Konto mit blauem Häkchen, Häkchen an andere vergeben und entziehen, Admins ernennen, Konten sperren (mit Grund) und entsperren, Beiträge und Kommentare entfernen, Übersicht im Owner-Bereich |
| Sonstiges | Kommentare, Speichern/Lesezeichen, Follower-Listen, @Erwähnungen, installierbar als App (PWA-Manifest) |

## Aufbau

```
server.js     HTTP-Server, REST-API, Sessions, statische Dateien
db.js         SQLite-Schema, Passwort-Hashing (scrypt), Bild-Speicherung
seed.js       Demo-Inhalte mit generierten monochromen Bildern
test.js       End-to-End-Tests der API
public/       Frontend (index.html, style.css, app.js) ohne Framework
data/         Datenbank (noir.db) und Uploads, wird automatisch angelegt
```

**Sicherheit:** Passwörter mit scrypt und Salt; Sessions als HttpOnly-Cookie mit SameSite=Lax; JSON-Pflicht für schreibende Anfragen; strikte Content-Security-Policy; alle Nutzereingaben werden escaped; nur JPEG/PNG/WebP/GIF als Upload (max. 6 MB); Begrenzung von Login-Versuchen.

**Konfiguration:** `PORT` (Standard 3000), `NOIR_DATA` (Speicherort für Datenbank und Uploads), `NOIR_OWNER_USERNAME` und `NOIR_OWNER_PASSWORD` (Owner-Konto).

## Owner & Admins

Der Owner wird über `NOIR_OWNER_USERNAME` und `NOIR_OWNER_PASSWORD` festgelegt. Beim Start legt der Server das Konto an (oder macht ein bestehendes Konto mit diesem Namen zum Owner); niemand sonst kann den Namen registrieren. Der Owner hat immer das blaue Häkchen und sieht im Menü den **Owner-Bereich**.

| Recht | Owner | Admin |
|---|---|---|
| Häkchen vergeben / entziehen | ✓ | |
| Admins ernennen / absetzen | ✓ | |
| Konten sperren / entsperren | ✓ | ✓ (keine Admins) |
| Beiträge, Kommentare, alle Inhalte eines Kontos entfernen | ✓ | ✓ |

Gesperrte Konten werden sofort abgemeldet, können sich nicht mehr anmelden (sie sehen den Grund) und sind mit allen Inhalten für andere unsichtbar. Nach dem Entsperren ist alles wieder da.

## Veröffentlichen

**Im WLAN:** Beim Start zeigt der Server zusätzlich eine Adresse wie `http://192.168.x.x:3000`. Geräte im selben Netz können sich darüber anmelden (eventuell fragt die Windows-Firewall einmal nach Erlaubnis).

**Im Internet:** Ein `Dockerfile` und eine `render.yaml` liegen bei. Auf Render: Projekt in ein GitHub-Repo legen → „New Blueprint“ → Repo wählen. HTTPS kommt automatisch. **Achtung:** `render.yaml` nutzt den kostenlosen Plan ohne dauerhaften Speicher, Konten und Beiträge werden bei jedem Neustart zurückgesetzt. Für dauerhafte Daten `plan: starter` setzen und den in `render.yaml` beschriebenen `disk`-Block einfügen. Andere Hoster (Railway, Fly.io, eigener Server) funktionieren genauso mit dem Dockerfile; wichtig ist nur ein persistentes Volume für `NOIR_DATA`.
