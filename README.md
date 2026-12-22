# Restaurant Tycoon

Ein Restaurant-Managementspiel in Echtzeit. Läuft komplett im Browser, ohne Installation.

## Starten

Doppelklick auf **`index.html`** (Chrome, Edge oder Firefox). Der Spielstand wird automatisch im Browser gespeichert, alle 10 Sekunden und beim Schließen. Beim nächsten Öffnen geht es direkt weiter.

Alte Spielstände laufen in Version 6 einfach weiter.

## Neu in Version 6

### Oberfläche

- **Live-Blick ins Restaurant**: offene Küche, Theke, Fenster mit echtem Wetter und Tageszeit, Gäste an ihren Tischen, Personal auf dem Weg. Tippe auf einen Tisch, dann siehst du, wer dort sitzt und worauf die Gäste warten. Alles, was du kaufst, taucht dort auf.
- **Sechs Bereiche statt acht Reiter**: Restaurant, Küche, Team, Gäste, Geld, Ausbau. Auf dem PC links, auf dem Handy unten. Einzelheiten öffnen sich als Blatt, dadurch bleiben die Listen kurz.
- **Zu erledigen**: Was gerade Aufmerksamkeit braucht, steht mit passendem Knopf auf der Startseite.
- **Menü mit Suche** („Wo finde ich …?“). Die Zurück-Taste am Handy schließt Fenster und geht zur vorigen Seite.
- **Animationen**: gleitende Reiter, zählende Zahlen, Bons an der Bonleiste, Türschild, Kassenbon als Tagesabschluss. Im Menü abschaltbar.
- Hell- und Dunkelmodus, Schriften und Symbole liegen im Spiel (kein Abruf von fremden Servern). Auf dem Handy lässt sich das Spiel zum Startbildschirm hinzufügen.

### Inhalte

| Neu | Was es bringt |
|---|---|
| **Mit anpacken** | Mitkochen, bedienen, spülen, putzen oder Gäste begrüßen. Kostet Energie, bringt Erfahrung und fünf Fähigkeiten zum Ausbauen |
| **Stammgäste** | Kommen wieder, haben ein Lieblingsgericht, einen Geburtstag und empfehlen dich weiter |
| **Bewertungen beantworten** | Einzeln oder alle auf einmal. Manche Gäste verbessern danach ihre Bewertung. Die Texte passen zu dem, was wirklich passiert ist |
| **Kalender mit Veranstaltungen** | Quiz, Live-Musik, Weinabend, Brunch, Familientag, Fußball, Themenabend, Krimi-Dinner |
| **18 Geräte und Extras** | Steinofen, Holzkohlegrill, Zapfanlage, Kinderecke, Kamin, Solaranlage und mehr. Was sich gerade lohnt, ist markiert |
| **Saisondeko** | Fünf Looks im Jahreslauf |
| **Eigenschaften und Ausbildung** | Zwölf Eigenschaften (flink, herzlich, oft zu spät …). Azubis lernen bei erfahrenen Kräften |
| **Aushilfen** | Fehlt in Küche oder Service das ganze Team, springt eine Aushilfe ein (27 € pro Stunde, abschaltbar) |
| **Ziele** | 31 Ziele in fünf Kapiteln mit Belohnungen, dazu drei Tagesziele |
| **Rangliste und Genussführer** | Vergleich mit den Restaurants vor Ort, bis zu drei Goldene Löffel |
| **Empfehlung des Tages, Gutscheine, Retter-Tüten** | Reste verwerten, vor Weihnachten Gutscheine verkaufen |
| **15 neue Alltagsgeschichten** | Vom Haar in der Suppe bis zum prominenten Besuch |

### Behobene Fehler

- Die automatische Nachbestellung vergaß, dass sonntags niemand liefert. Dadurch war sonntags vieles ausverkauft.
- Eine verspätete Lieferung wurde immer wieder neu verschoben.
- Gruppen wurden automatisch für Ruhetage oder für mehr Personen zugesagt, als Plätze da sind.
- Die Auflage „Schluss um 22 Uhr“ endete schon um Mitternacht.
- Bei der Zeitumstellung stimmten Lieferzeit und Wettervorhersage nicht.
- „Offline weiterlaufen: aus“ hatte keine Wirkung, und nach mehr als sieben Tagen lief zu viel weiter.
- Beim Umstellen der Tische verloren sitzende Gäste ihren Platz.
- Schmutziges Geschirr ruinierte über Nacht die Sauberkeit.
- Lange Spielstände machten das Spiel langsam. Die Berechnung ist jetzt etwa fünfmal so schnell, der Spielstand halb so groß.

## Bereiche

| Bereich | Seiten |
|---|---|
| **Restaurant** | Live, Öffnungszeiten, Kalender, Ziele |
| **Küche** | Speisekarte, Rezepte, Getränke, Lager |
| **Team** | Mitarbeiter, Bewerbungen, Du |
| **Gäste** | Stimmung, Stammgäste, Angebote, Werbung |
| **Geld** | Übersicht, Bank, Kassenbuch |
| **Ausbau** | Räume & Technik, Geräte, Einrichtung |

## Auf mehreren Geräten spielen (Geräte-Sync)

1. Im Spiel Menü, **Geräte-Sync**, „Code für dieses Restaurant erstellen“. Du bekommst einen 9-stelligen Code (zum Beispiel `K7F-29Q-XM4`).
2. Auf dem anderen Gerät auf dem Startbildschirm „Spielstand von einem anderen Gerät laden“ wählen und den Code eingeben.
3. Ab dann gleicht das Spiel automatisch ab: jede Minute, beim Wechsel in eine andere App und beim Öffnen. Es zählt immer der zuletzt online gespeicherte Stand.

Der Code ist wie ein Passwort: Wer ihn hat, kann den Spielstand laden und ändern. Ein neues Spiel beendet den Sync auf diesem Gerät, damit der Online-Stand nicht überschrieben wird. Gespeichert wird im Supabase-Projekt „Restaurant Tycoon“ (Region Frankfurt).

## Restaurant gründen

**Betriebsarten**

| Betriebsart | Besonderheiten |
|---|---|
| Klassisches Restaurant | Bedienung am Tisch, Mittag und Abend, 32 Plätze |
| Fine Dining | wenige Gäste, hohe Preise, lange Verweildauer, sehr hohe Ansprüche |
| Bistro & Café | ganztägig ab 8 Uhr, viel Kaffee und Kuchen |
| Fast Food | Theke statt Tischservice, 45 % zum Mitnehmen, große Mengen |
| Kalte Küche / Sandwichbar | kaum Kochen, Frühstück und Mittag, 60 % zum Mitnehmen |
| Imbiss & Streetfood | 12 Plätze, 70 % zum Mitnehmen, niedrige Miete, späte Kundschaft |

**Standorte**

| | Stadt | Dorf | Küste |
|---|---|---|---|
| Miete im Monat | 7.200 € | 1.900 € | 4.300 € |
| Gäste | viele, auch unter der Woche | wenige, stark am Wochenende | Sommer-Boom, ruhiger Winter |
| Preisbereitschaft | hoch | niedrig | mittel |
| Besonderheit | Firmenfeiern, Konkurrenz | treue Stammgäste, der Ruf zählt doppelt | Fisch 30 % günstiger, Reisegruppen, Stürme |

**Startgeld**: leicht 120.000 €, mittel 65.000 €, schwer 30.000 €. Die Miete richtet sich zusätzlich nach Betriebsart und Schwierigkeit.

## Zeit

- Das Spiel läuft in Echtzeit, es gibt kein Vorspulen. Ist es geschlossen, läuft das Restaurant bis zu sieben Tage weiter. Danach oder mit ausgeschalteter Option macht es Betriebspause.
- Entscheidungen kommen als Fenster. Mit „Später entscheiden“ warten sie unter „Zu erledigen“ und in der Glocke. Ohne Antwort gilt nach einigen Stunden der genannte Vorschlag.
- In den ersten zwei Tagen gibt es keine Zwischenfälle.

## Was realistisch simuliert wird

- 236 Produkte mit Großhandelspreisen (netto, Ende 2026), Haltbarkeit, Saison und vier Lieferanten. Lieferung um 7 Uhr, sonntags keine.
- Rezept-Baukasten mit 12 Garmethoden, 57 Gewürzen und 31 Saucen. Ob alles zusammenpasst, beeinflusst Qualität, Bewertungen und Preis.
- Gäste kommen nach Tageszeit, Wochentag, Saison, Wetter, Feiertagen, Ruf, Preisen und Werbung. Sechs Gästetypen mit eigenem Budget, eigener Geduld und eigenen Vorlieben. Ist es voll, kommt ein Teil später noch einmal vorbei.
- Jede Gruppe braucht einen passenden Tisch und durchläuft: warten, bestellen, essen, bezahlen, bewerten. Reservierungen und No-Shows inklusive.
- Deutsche Rahmenbedingungen: Mindestlohn 13,90 € (ab 2027 14,60 €), 7 % MwSt. auf Speisen und 19 % auf Getränke, rund 21 % Arbeitgeberanteil, Entgeltfortzahlung, Urlaub, Probezeit, Einkommen- und Gewerbesteuer im Januar.
- Liegt das Konto drei Tage in Folge unter −15.000 €, ist das Spiel vorbei.

## Dateien

```
index.html            Einstieg
manifest.webmanifest  Angaben für den Startbildschirm am Handy
css/style.css         Gestaltung
fonts/                Schriften und Lizenzen
icons/                App-Symbole
js/data.js            Spieldaten (Produkte, Standorte, Betriebsarten …)
js/content.js         Inhalte aus Version 6 (Geräte, Veranstaltungen, Ziele, Texte …)
js/engine.js          Simulation (Zeit, Gäste, Küche, Personal, Lager, Finanzen)
js/events.js          Zufallsereignisse und Entscheidungen
js/marketing.js       Social Media, Zeitung, Feste, Arbeitgeberattraktivität
js/extras.js          Stammgäste, Mithelfen, Veranstaltungen, Ziele, Auszeichnung
js/icons.js           Symbole
js/scene.js           Live-Blick ins Restaurant
js/ui-kit.js          Bausteine der Oberfläche
js/rezept.js          Rezept-Baukasten
js/pages.js           Alle Seiten und Blätter
js/ui.js              Rahmen, Menü, Startbildschirm, Klicks
js/cloud.js           Geräte-Sync
js/main.js            Spielschleife, Speichern und Laden
```

Balancing-Werte stehen gesammelt in `js/data.js` und `js/content.js`. Bei Änderungen an Dateien die Nummer hinter `?v=` in `index.html` erhöhen, damit Browser die neue Fassung laden.
