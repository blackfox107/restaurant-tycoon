# Restaurant Tycoon

Ein Echtzeit-Restaurant-Managementspiel im Dashboard-Stil. Läuft komplett im Browser – keine Installation nötig.

## Starten

Doppelklick auf **`index.html`** (Chrome, Edge oder Firefox). Der Spielstand wird automatisch im Browser gespeichert (alle 10 Sekunden und beim Schließen).

## Auf mehreren Geräten spielen (Geräte-Sync)

1. Im Spiel ☰ → **☁️ Geräte-Sync** → „Sync-Code für dieses Restaurant erstellen“. Du bekommst einen 9-stelligen Code (z. B. `K7F-29Q-XM4`).
2. Auf dem anderen Gerät das Spiel öffnen und auf dem Startbildschirm „Spielstand von einem anderen Gerät laden“ (oder ☰ → Geräte-Sync) wählen und den Code eingeben.
3. Ab dann gleicht das Spiel automatisch ab: alle 30 Sekunden, beim Wechsel in eine andere App und beim Öffnen. Es zählt immer der zuletzt online gespeicherte Stand.

Der Code ist wie ein Passwort – wer ihn hat, kann den Spielstand laden und ändern. Ein neues Spiel beendet den Sync auf diesem Gerät, damit der Online-Stand nicht überschrieben wird. Gespeichert wird im Supabase-Projekt „Restaurant Tycoon“ (Region Frankfurt).

## Spielablauf

1. **Restaurant gründen** – Name, **Betriebsart**, eine von 12 Küchenrichtungen und Schwierigkeitsgrad wählen.
   Betriebsarten (eigene Abläufe, Preise, Öffnungszeiten und Gästeverhalten):
   | Betriebsart | Besonderheiten |
   |---|---|
   | Klassisches Restaurant | Bedienung am Tisch, Mittag & Abend, 32 Plätze |
   | Fine Dining | wenige Gäste, Preise ×1,65, lange Verweildauer, sehr hohe Ansprüche (Ambiente!) |
   | Bistro & Café | ganztägig ab 8 Uhr, viel Kaffee & Kuchen |
   | Fast Food | Theke statt Tischservice, 45 % zum Mitnehmen, schnelle Küche, Preise ×0,72, große Mengen |
   | Kalte Küche / Sandwichbar | kaum Kochen, Frühstück & Mittag, 60 % zum Mitnehmen, 16 Plätze, Miete ×0,6 |
   | Imbiss & Streetfood | 12 Plätze, 70 % zum Mitnehmen, Miete ×0,5, späte Kundschaft |
   Schwierigkeitsgrad:
   - Leicht: 120.000 € · Mittel: 65.000 € · Schwer: 30.000 € Startkapital
2. **Standort wählen**
   | | Stadt | Dorf | Küste |
   |---|---|---|---|
   | Miete/Monat | 7.200 € | 1.900 € | 4.300 € |
   | Gäste | viele, auch unter der Woche | wenige, stark am Wochenende | Sommer-Boom, ruhiger Winter |
   | Preisbereitschaft | hoch (×1,15) | niedrig (×0,86) | mittel (×1,05) |
   | Besonderheit | Firmenfeiern, Konkurrenz, Lärmbeschwerden | Stammgäste – der Ruf zählt doppelt, Familienfeiern | Fisch 30 % billiger, Reisegruppen, Stürme |
3. **Personal einstellen** – mindestens eine Köchin/ein Koch und eine Servicekraft, sonst geht nichts.

## Zeit

- **Das Spiel läuft ausschließlich in Echtzeit.** Die Spieluhr startet mit der aktuellen Uhrzeit – es gibt kein Vorspulen und keine Pause.
- **Offline-Fortschritt:** Ist das Spiel geschlossen, läuft das Restaurant in Echtzeit weiter (max. 7 Tage). Beim nächsten Start siehst du eine Zusammenfassung. Abschaltbar im Menü ☰.
- Entscheidungen (z. B. Kühlung defekt, Reisegruppe, Gehaltsforderung) erscheinen als Fenster, die Zeit läuft weiter. Mit „Später entscheiden“ landen sie in der **🔔 Glocke** oben. Wer nicht innerhalb von 3 Stunden antwortet, bekommt automatisch die vorgeschlagene Option.
- Jeden Morgen zeigt der Status einen **Tagesbericht** mit Gästen, Umsatz, Ergebnis und konkreten Tipps (anklickbar).
- Beim ersten Restaurant führt ein **Tutorial** mit schwebender Infokarte durch alle Bereiche (jederzeit neu startbar über ☰).

## Dashboard

| Bereich | Inhalt |
|---|---|
| **Status** | Tagesbericht mit Ratgeber, Offen/geschlossen, **Tischplan** mit allen Gruppen live, Küchen-Auslastung, Team im Dienst, Hygiene, Wetter & Vorhersage, Nachfragefaktoren, Live-Ticker, Bewertungen |
| **Öffnungszeiten** | Frei wählbar pro Wochentag, optional mit Mittagspause; Ruhetage; „Heute schließen“ |
| **Mitarbeiter** | Team mit Können, Motivation, Lohn und Vertrag (Vollzeit/Teilzeit/Minijob); Bewerbungen; Prämien, Schulungen, Kündigungen; Überstunden |
| **Speisekarte** | Eigene Rezepte im **Rezept-Baukasten**: Hauptbestandteil + Beilage + eine von **20 Saucen** (+ bis zu 3 Extras), Kategorie Vorspeise/Hauptgericht/Dessert. Live-Berechnung von Wareneinsatz, Gästeerwartung, Zubereitungszeit und **Stimmigkeit**. **Produktkatalog** mit Reitern Gemüse, Obst, Fleisch & Fisch, Milchprodukte, Specials (Trüffel, Kaviar, Wagyu, Hummer …) und Getreide & Beilagen. Bis zu 16 Gerichte gleichzeitig auf der Karte, Startrezepte je Küchenrichtung. Preis per Knopf auf Gästeerwartung setzen, Speisekarte als gedruckte Karte ansehen |
| **Finanzen** | Kontostand, Umsatzsteuer-Rücklage, Diagramm, Kostenstruktur, Tagesabschlüsse, Fixkosten, Kassenbuch; **Kredit per Schieberegler (1.000–500.000 €)** mit Laufzeitwahl – die Bank prüft Ertragskraft, Eigenkapital, Sicherheiten, Ruf und Schulden und legt Limit und Zins fest |
| **Lagerbestand** | Jedes Produkt einzeln in kg/l/Stück mit eigener Haltbarkeit (FIFO), Kühl-/Trockenlager in kg, Bestellung (Lieferung 7 Uhr, sonntags keine), Express, automatische Nachbestellung mit Zielmengen für die aktuelle Karte, „auffüllen“-Knopf pro Produkt |
| **Werben** | **Social-Media-Account** (Beiträge pro Woche, Werbebudget pro Woche, optional Agentur; Follower, Engagement, Reichweite, Verlauf), **Zeitungsanzeigen** (Kleinanzeige bis ganze Seite, Stellenanzeige), **Stände auf Festen** (Stadtfest, Kirmes, Hafenfest, Weihnachtsmarkt … in vier Größen) und die daraus folgende **Arbeitgeberattraktivität** |
| **Verbesserungen** | **Tischplan** (viele Zweiertische / ausgewogen / große Tische), Tische, Terrasse, Ambiente, Klimaanlage, Küche, Kühlhaus, Spülstraße, Kassensystem, Website; Reinigungsfirma & Wartungsvertrag |

## Restaurant gestalten

☰ → **🎨 Restaurant gestalten** (oder aufs Logo tippen): Name ändern, Logo-Emoji und Akzentfarbe wählen.

Auf dem Handy liegt die Navigation unten (mit Beschriftung), oben läuft eine kleine Statusleiste mit Uhrzeit, Offen/Zu, Kontostand, Ruf und Gästen mit.

## Neu in Version 3

| Bereich | Was dazugekommen ist |
|---|---|
| **Speisekarte** | Getränkekarte mit 5 Sorten (Softdrinks, Kaffee & Tee, Bier, Wein, Cocktails) – jede mit eigenem Preis, Einkauf und eigener Marge. Mittagstisch (Mo–Fr, günstiges Tagesgericht) und Happy Hour. Gerichte zeigen 🥕 vegetarisch / 🌱 vegan |
| **Gäste** | Sechs Gästetypen: Paare, Familien, Geschäftsleute, Touristen, Studierende, Senioren – mit eigenem Budget, eigener Geduld, eigenen Getränkevorlieben und Ernährungswünschen. Je nach Ort, Tageszeit und Wochentag kommen andere |
| **Öffnungszeiten** | Reservierungen (Tisch wird freigehalten), No-Shows, optional mit No-Show-Gebühr. Öffnung über Mitternacht bis 6 Uhr möglich |
| **Mitarbeiter** | Neue Rollen: Küchenchef/in (Qualität & Tempo) und Barkraft (Cocktails, mehr Getränke). 24 Urlaubstage pro Jahr, Urlaubsanträge, Probezeit (2 statt 4 Wochen Kündigungsfrist) |
| **Lager** | Lieferant wählbar: Großmarkt, Discount, regionale Erzeuger, Bio. Zielmengen passen sich automatisch an den Verbrauch an |
| **Werben** | Lieferdienst über eine Plattform (30 % Provision); bei voller Küche nimmt die Plattform automatisch keine Bestellungen an |
| **Finanzen** | Laufendes Geschäftsjahr mit Steuerschätzung, Jahresabschluss mit Einkommen- und Gewerbesteuer im Januar |
| **Verbesserungen** | Einrichtungsstil (rustikal, modern, mediterran, industrial, asiatisch, elegant, bunt) – passt er zur Küche, gibt es einen Ambiente- und Preisbonus |
| **Status** | Gästetypen des Tages, 19 Ziele & Meilensteine |
| **Gestalten** | Hell- und Dunkel-Modus |

## Neu in Version 5 – Rezept-Baukasten 2.0
- **Suche im Produktkatalog**: findet Zutaten und Gewürze über alle Kategorien (Groß/Klein und Umlaute egal, z. B. „kase vegan“, „scharf“, „beilage“). Dazu Filter (passt zum Platz, vegetarisch, vegan, auf Lager, Saison) und Sortierung nach Name oder Preis. Auch die Speisekarte hat eine Suche.
- **Größere Datenbank**: über 230 Produkte statt rund 120, neue Kategorien „Pflanzlich & Vegan“ und „Feinkost & Nüsse“, 11 neue Saucen (u. a. Bolognese, Satay, Ponzu, Salzkaramell) und „Ohne Sauce“.
- **Baukasten in vier Modulen**: 🧩 Zutaten (Hauptbestandteil, 2 Beilagen, bis zu 5 Extras, Menge je Zutat 50–200 %, Portionsgröße klein/normal/groß) · 🔥 Zubereitung (12 Garmethoden von Grillen bis Sous-vide) · 🧂 Würzung · 🍽️ Anrichten (6 Präsentationen von Fine-Dining-Teller bis To-go).
- **Würzung**: Schnellregler für Salz, Schärfe, Süße, Säure, Umami, Kräuter und Rauch sowie ein Gewürzregal mit 57 Gewürzen in drei Stufen. Das Geschmacksprofil fließt in die Stimmigkeit ein (versalzen, zu scharf für die Küchenrichtung, typische Würzung …). Gewürze kommen aus dem Grundvorrat, brauchen keinen Lagerplatz.
- **Gästevorlieben**: Familien und Senioren meiden sehr scharfe Gerichte, Studierende mögen Schärfe und Bowls, Geschäftsleute und Paare schätzen edle Anrichtung.
- Rezepte lassen sich mit 📄 als Vorlage kopieren.

## Was realistisch simuliert wird

- Rund 95 Produkte mit realen Großhandelspreisen (netto, Ende 2026), z. B. Kartoffeln 1,10 €/kg, Thunfisch (Dose) 13 €/kg, Olivenöl 9,80 €/l, Balsamico 6,90 €/l, Rinderfilet 52 €/kg, Lachs 24 €/kg, Wintertrüffel 1.200 €/kg, Kaviar 2.400 €/kg. Saisonware (Spargel, Erdbeeren, Kürbis, Muscheln, Wild, Alba-Trüffel) ist außerhalb der Saison deutlich teurer.
- Die Stimmigkeit eines Gerichts hängt davon ab, ob Sauce und Beilage zum Hauptbestandteil passen, ob die Sauce typisch für deine Küchenrichtung ist und ob Süßes und Herzhaftes zusammenpassen. Sie beeinflusst Qualität, Bewertungen, Nachfrage und Preiserwartung.
- Neben Ware, Personal und Miete fallen Kartengebühren, Verbrauchsmaterial, Instandhaltung und Kassensystem an.

- Gäste kommen gruppenweise nach Tageszeit (Mittags- und Abendspitze), Wochentag, Saison, Wetter, Feiertagen, Ruf, Preisen und Marketing.
- Feiertage inkl. beweglicher Tage: Ostern, Muttertag (stärkster Restauranttag), Vatertag, Pfingsten, Fronleichnam, Adventssonntage, Martinstag, Weihnachten, Silvester u. a.
- Jede Gruppe braucht einen passenden **Tisch** (oder zwei zusammengestellte). Ein Paar am Sechsertisch blockiert Plätze – die Tischaufteilung beeinflusst, wie viele Gäste du unterbringst.
- Jede Gruppe durchläuft: warten an der Tür → Platz → Bestellung → Küche → Essen → Bezahlen → Bewertung. Zu lange Wartezeiten = Gäste gehen.
- Schichtplan-Logik: Eine Vollzeitkraft (40 Std.) deckt nur einen Teil der Öffnungszeit ab. Kranke werden weiterbezahlt (Entgeltfortzahlung).
- Deutsche Rahmenbedingungen 2026: Mindestlohn 13,90 € (ab 2027: 14,60 €), 7 % MwSt. auf Speisen / 19 % auf Getränke (USt-Vorauszahlung am 10.), ca. 21 % Arbeitgeberanteil, Miete und Fixkosten am Monatsersten.
- Ereignisse: Lebensmittelkontrolle, Krankmeldungen, Kündigungen, Kühlungsausfall, Stromausfall, Rohrbruch, Lieferprobleme, Preiserhöhungen, Sonderposten, neue Konkurrenz, Feste, Reisegruppen, Firmen- und Familienfeiern, Food-Bloggerin, Restaurantkritiker (inkognito), Zeitungsartikel, Lärmbeschwerde, Arbeitszeitkontrolle durch den Zoll.
- Werbung wirkt mit abnehmendem Grenznutzen: Zeitungsanzeigen nutzen sich ab, bezahlte Social-Media-Reichweite sättigt die Zielgruppe, zu viele Posts ermüden. Im Dorf wirkt das Gemeindeblatt stark, in der Stadt ist die Zeitung teuer. Stände verkaufen Streetfood (mit Aushilfen, Wetter zählt) und bringen danach wochenlang mehr Gäste.
- Arbeitgeberattraktivität (Ruf, Löhne, Social Media, Anzeigen, Stände, Arbeitsplatz) bestimmt Zahl, Können und Gehaltswünsche der Bewerbungen.
- Insolvenz: Liegt der Kontostand drei Tage in Folge unter −15.000 €, ist das Spiel vorbei.

## Dateien

```
index.html        Einstieg
css/style.css     Gestaltung
js/data.js        Spieldaten (Gerichte, Zutaten, Standorte, Verbesserungen …)
js/engine.js      Simulation (Zeit, Gäste, Küche, Personal, Lager, Finanzen)
js/events.js      Zufallsereignisse und Entscheidungen
js/marketing.js   Social Media, Zeitung, Feste & Stände, Arbeitgeberattraktivität
js/ui.js          Dashboard-Oberfläche
js/cloud.js       Geräte-Sync (Online-Spielstand per Code)
js/main.js        Spielschleife, Speichern/Laden
```

Balancing-Werte (Preise, Mieten, Gästezahlen) stehen gesammelt in `js/data.js`.
