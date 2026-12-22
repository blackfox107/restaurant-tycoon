/* =========================================================
   Restaurant Tycoon – Zusatzinhalte (Version 6)
   Eigenschaften im Team, Geräte & Extras, Veranstaltungen,
   Saisondeko, Fähigkeiten, Kapitel & Ziele, Konkurrenz.
   Alle Zahlen zum Ausbalancieren stehen hier und in data.js.
   ========================================================= */
'use strict';

/* ---------- Eigenschaften von Mitarbeitern ----------
   roles: für welche Rollen · good: Stärke oder Schwäche · wage: Faktor auf den Lohnwunsch */
GD.traits = {
  flink:      { name: 'Flink',            good: true,  roles: ['koch', 'chef', 'kellner', 'bar', 'spueler'], wage: 1.03, desc: 'Arbeitet 12 % schneller als andere.' },
  sorgfalt:   { name: 'Sorgfältig',       good: true,  roles: ['koch', 'chef', 'kellner', 'bar'], wage: 1.03, desc: 'Macht kaum Fehler: Gerichte und Service werden besser.' },
  herzlich:   { name: 'Herzlich',         good: true,  roles: ['kellner', 'bar'], wage: 1.02, desc: 'Gäste fühlen sich willkommen und geben mehr Trinkgeld.' },
  robust:     { name: 'Robust',           good: true,  roles: ['koch', 'chef', 'kellner', 'bar', 'spueler'], wage: 1.01, desc: 'Wird nur selten krank.' },
  teamgeist:  { name: 'Teamgeist',        good: true,  roles: ['koch', 'chef', 'kellner', 'bar', 'spueler'], wage: 1.01, desc: 'Hebt die Stimmung im ganzen Team.' },
  lernt:      { name: 'Lernt schnell',    good: true,  roles: ['koch', 'kellner', 'bar', 'spueler'], wage: 1.0, desc: 'Das Können wächst doppelt so schnell.' },
  sprachen:   { name: 'Sprachtalent',     good: true,  roles: ['kellner', 'bar'], wage: 1.02, desc: 'Touristen und Geschäftsleute bewerten besser.' },
  sparsam:    { name: 'Sparsam',          good: true,  roles: ['koch', 'chef'], wage: 1.02, desc: 'Verbraucht bis zu 5 % weniger Ware.' },
  suess:      { name: 'Süßes Händchen',   good: true,  roles: ['koch', 'chef'], wage: 1.02, desc: 'Desserts gelingen deutlich besser.' },
  spaet:      { name: 'Oft zu spät',      good: false, roles: ['koch', 'kellner', 'bar', 'spueler'], wage: 0.94, desc: 'Deckt 8 % weniger Arbeitszeit ab, verlangt dafür weniger Lohn.' },
  anfaellig:  { name: 'Anfällig',         good: false, roles: ['koch', 'kellner', 'bar', 'spueler'], wage: 0.95, desc: 'Wird öfter krank, verlangt dafür weniger Lohn.' },
  launisch:   { name: 'Launisch',         good: false, roles: ['koch', 'chef', 'kellner', 'bar', 'spueler'], wage: 0.96, desc: 'Die Motivation schwankt stärker als bei anderen.' }
};

/* ---------- Ausbildung ---------- */
/* In der Stadt verteilen sich die Gäste auf viele Restaurants. Vorher standen dort abends doppelt so viele
   Leute vor der Tür, wie hineinpassten – der Andrang ist jetzt glaubwürdiger, die Zahl der bewirteten Gäste bleibt fast gleich. */
GD.locations.stadt.crowd = { restaurant: 0.88, fine: 0.62 };
GD.locations.kueste.crowd = { fine: 0.75 };

/** Aushilfe von der Zeitarbeitsfirma: springt ein, wenn in Küche oder Service niemand mehr da ist */
GD.temp = { wage: 27, skill: 46 };
GD.azubi = { wage: 6.4, hours: 28, days: 90, learn: 4, start: [6, 20] };   // Ausbildungsvergütung ≈ 1.100 €/Monat, Rest der Woche Berufsschule

/* ---------- Geräte & Extras (einmalig kaufen, wirken dauerhaft) ----------
   types: nur für diese Betriebsarten sinnvoll */
GD.gear = {
  steinofen:   { name: 'Steinofen',               icon: 'pizza',   cat: 'Küche',   price: 6900,  desc: 'Pizza, Teig- und Ofengerichte werden besser, sind 20 % schneller fertig und dürfen 5 % mehr kosten.' },
  holzgrill:   { name: 'Holzkohlegrill',          icon: 'feuer',   cat: 'Küche',   price: 4200,  desc: 'Gegrilltes bekommt echtes Röstaroma und darf 5 % mehr kosten.' },
  fritteuse:   { name: 'Doppel-Fritteuse',        icon: 'pommes',   cat: 'Küche',   price: 2400,  desc: 'Pommes, Kroketten und alles Frittierte sind 25 % schneller fertig und knuspriger.' },
  wokherd:     { name: 'Wok-Brenner',             icon: 'wok',  cat: 'Küche',   price: 2900,  desc: 'Gerichte aus dem Wok sind 25 % schneller fertig und schmecken besser.' },
  smoker:      { name: 'Räucherofen',             icon: 'fisch',    cat: 'Küche',   price: 3600,  desc: 'Geräuchertes gelingt besser und darf 6 % mehr kosten.' },
  vakuum:      { name: 'Vakuumierer & Sous-vide', icon: 'thermo',   cat: 'Küche',   price: 2700,  desc: 'Kühlware hält 25 % länger. Sous-vide-Gerichte gelingen besser.' },
  eismaschine: { name: 'Eismaschine & Patisserie', icon: 'eis',    cat: 'Küche',   price: 3800,  desc: 'Desserts werden besser und 20 % öfter bestellt.' },
  siebtraeger: { name: 'Siebträgermaschine',      icon: 'kaffee',  cat: 'Theke',   price: 5400,  desc: 'Guter Espresso: Kaffee wird öfter bestellt und Gäste zahlen 12 % mehr dafür.' },
  zapfanlage:  { name: 'Zapfanlage',              icon: 'bier',    cat: 'Theke',   price: 3200,  desc: 'Bier frisch vom Fass: wird öfter bestellt, der Einkauf ist 15 % günstiger.' },
  weinschrank: { name: 'Weinklimaschrank',        icon: 'wein',    cat: 'Theke',   price: 2900,  desc: 'Wein immer richtig temperiert: wird öfter bestellt und darf 10 % mehr kosten.' },
  kinderecke:  { name: 'Kinderecke',              icon: 'kind',    cat: 'Gastraum', price: 1600, desc: 'Familien kommen öfter, warten geduldiger und bewerten besser.' },
  kamin:       { name: 'Kamin',                   icon: 'kamin',   cat: 'Gastraum', price: 5200, desc: 'Von Oktober bis März richtig gemütlich: mehr Ambiente und etwas mehr Gäste.' },
  wlan:        { name: 'Gäste-WLAN & Steckdosen', icon: 'wlan',    cat: 'Gastraum', price: 650,  desc: 'Studierende und Geschäftsleute kommen öfter, vor allem in ruhigen Stunden.' },
  rampe:       { name: 'Barrierefreier Umbau',    icon: 'rampe',   cat: 'Gastraum', price: 3400, desc: 'Eingang und WC ohne Stufen (Preis nach Förderung): mehr Senioren und Familien.' },
  terminal:    { name: 'Bestellterminals',        icon: 'handy',   cat: 'Gastraum', price: 6200, types: ['fastfood', 'kalt', 'imbiss'], desc: 'Gäste bestellen selbst am Bildschirm: Der Service schafft 40 % mehr.' },
  pausenraum:  { name: 'Pausenraum',              icon: 'sessel',  cat: 'Haus & Team', price: 2600, desc: 'Das Team erholt sich besser: höhere Motivation, weniger Krankheitstage.' },
  parkplatz:   { name: 'Parkplätze & Ladesäule',  icon: 'park',    cat: 'Haus & Team', price: 7800, desc: 'Mehr Gäste von außerhalb: im Dorf +8 %, an der Küste +5 %, in der Stadt +2 %.' },
  solar:       { name: 'Solaranlage',             icon: 'strom',   cat: 'Haus & Team', price: 12500, desc: 'Senkt die Energiekosten dauerhaft um 35 %.' }
};

/* ---------- Eigene Veranstaltungen ----------
   days: erlaubte Wochentage (0 = So) · from/to: Uhrzeit · demand: Gästefaktor bei voller Wirkung
   seg/drinks: Verschiebung bei Gästetypen und Getränken · mood: Punkte auf die Zufriedenheit */
GD.shows = {
  quiz:     { name: 'Kneipenquiz',     icon: 'frage',   cost: 90,  days: [1, 2, 3, 4], from: 19, to: 22, demand: 1.35, seg: { studis: 1.8, paare: 1.1 }, drinks: { bier: 1.5, soft: 1.1 }, mood: 4, desc: 'Füllt ruhige Abende unter der Woche. Lockt vor allem Studierende, die gern Bier trinken.' },
  musik:    { name: 'Live-Musik',      icon: 'musik',   cost: 380, days: [0, 3, 4, 5, 6], from: 19, to: 23, demand: 1.32, seg: { paare: 1.4, touristen: 1.3 }, drinks: { wein: 1.3, cocktail: 1.4, bier: 1.2 }, mood: 6, desc: 'Ein Duo spielt am Abend. Teurer, dafür kommen Paare und Touristen und bleiben gern.' },
  wein:     { name: 'Weinabend',       icon: 'wein',    cost: 240, days: [2, 3, 4, 5, 6], from: 18, to: 22, demand: 1.18, seg: { paare: 1.5, business: 1.4, senioren: 1.2 }, drinks: { wein: 2.6, bier: 0.5 }, mood: 5, not: ['fastfood', 'kalt', 'imbiss'], desc: 'Ein Winzer stellt seine Weine vor. Der Weinumsatz steigt kräftig.' },
  brunch:   { name: 'Großer Brunch',   icon: 'kaffee',  cost: 210, days: [0, 6], from: 10, to: 14, demand: 1.6, seg: { familie: 1.6, senioren: 1.5 }, drinks: { kaffee: 2, soft: 1.2 }, mood: 5, desc: 'Am Wochenende von 10 bis 14 Uhr. Familien und Senioren lieben ihn – die Küche muss früh auf sein.' },
  familie:  { name: 'Familientag',     icon: 'ballon',  cost: 150, days: [0, 6], from: 12, to: 18, demand: 1.3, seg: { familie: 2.4, senioren: 1.2 }, drinks: { soft: 1.4 }, mood: 5, desc: 'Kinderschminken und Ballons am Nachmittag. Bringt Familien ins Haus.' },
  fussball: { name: 'Fußballabend',    icon: 'ball',    cost: 120, days: [2, 3, 5, 6, 0], from: 18, to: 23, demand: 1.3, seg: { studis: 1.5, familie: 0.7, business: 0.7 }, drinks: { bier: 2.2 }, mood: 0, not: ['fine'], desc: 'Spiel auf der Leinwand. Viel Bier, viel Stimmung, etwas lauter.' },
  thema:    { name: 'Themenabend',     icon: 'lampe',   cost: 170, days: [2, 3, 4, 5, 6], from: 18, to: 22, demand: 1.25, seg: { touristen: 1.3, paare: 1.2 }, drinks: {}, mood: 7, desc: 'Ein Abend ganz im Zeichen deiner Küchenrichtung, mit passender Musik und Deko.' },
  krimi:    { name: 'Krimi-Dinner',    icon: 'film',    cost: 690, days: [4, 5, 6], from: 19, to: 23, demand: 1.45, seg: { paare: 1.6, touristen: 1.3, familie: 0.6 }, drinks: { wein: 1.5 }, mood: 9, amb: 1, not: ['fastfood', 'kalt', 'imbiss'], desc: 'Schauspieler lassen zwischen den Gängen ermitteln. Teuer, aber die Gäste reden noch Wochen davon.' }
};
GD.showGap = 12;           // Tage, bis dieselbe Veranstaltung wieder voll wirkt

/* ---------- Saisondeko ---------- */
GD.season = {
  fruehling:   { name: 'Frühlingsblumen',  icon: 'blatt',    cost: 160, from: [2, 1],  to: [4, 31],  desc: 'Tulpen, Zweige, frische Farben' },
  sommer:      { name: 'Sommerfest',       icon: 'sonnig',   cost: 170, from: [5, 1],  to: [7, 31],  desc: 'Zitronen, Girlanden, Windlichter' },
  herbst:      { name: 'Erntezeit',        icon: 'restaurant', cost: 180, from: [8, 1],  to: [10, 14], desc: 'Kürbisse, Laub, warme Farben' },
  weihnachten: { name: 'Weihnachtszauber', icon: 'geschenk', cost: 290, from: [10, 15], to: [0, 6],  desc: 'Baum, Lichterketten, Sterne' },
  winter:      { name: 'Winterlichter',    icon: 'frost',    cost: 150, from: [0, 7],  to: [1, 29],  desc: 'Kerzen, Tannengrün, Decken' }
};
/** Welche Saisondeko passt an diesem Tag? */
GD.seasonOn = d => {
  const v = (d.getMonth() + 1) * 100 + d.getDate();
  for (const k in GD.season) {
    const s = GD.season[k], a = (s.from[0] + 1) * 100 + s.from[1], b = (s.to[0] + 1) * 100 + s.to[1];
    if (a <= b ? v >= a && v <= b : v >= a || v <= b) return k;
  }
  return 'fruehling';
};

/* ---------- Du als Chefin/Chef: mithelfen & Fähigkeiten ---------- */
GD.tasks = {
  kueche:  { name: 'Mitkochen',  icon: 'haube',   desc: 'Du stehst mit am Herd. Hilft, wenn sich die Bons stapeln.' },
  service: { name: 'Bedienen',   icon: 'klingel', desc: 'Du nimmst Bestellungen auf und bringst Teller. Hilft, wenn Gäste warten.' },
  spuelen: { name: 'Spülen',     icon: 'spuelen', desc: 'Du räumst den Geschirrberg ab.' },
  putzen:  { name: 'Putzen',     icon: 'besen',   desc: 'Du bringst das Restaurant auf Hochglanz. Geht auch außerhalb der Öffnungszeiten.' },
  gaeste:  { name: 'Begrüßen',   icon: 'winken',  desc: 'Du gehst von Tisch zu Tisch. Gäste sind geduldiger und bewerten besser.' }
};
GD.bossDrain = 25;         // Energie pro Stunde Mithelfen
GD.bossRest = 12;          // Energie pro Stunde Erholung
GD.skills = {
  kochen:    { name: 'Kochkunst',    icon: 'haube',      desc: 'Du kochst besser und gibst dein Wissen weiter: alle Gerichte werden etwas besser.' },
  gastgeber: { name: 'Gastgeber',    icon: 'winken',     desc: 'Besserer Service, wenn du mithilfst. Gäste werden schneller zu Stammgästen.' },
  fuehrung:  { name: 'Teamführung',  icon: 'team',       desc: 'Das Team ist motivierter und seltener krank.' },
  handel:    { name: 'Verhandeln',   icon: 'handschlag', desc: 'Pro Stufe 1 % günstigerer Einkauf und bessere Kreditzinsen.' },
  orga:      { name: 'Organisation', icon: 'plan',       desc: 'Küche und Service laufen pro Stufe 1,5 % schneller. Du erholst dich besser.' }
};
GD.skillMax = 5;

/* ---------- Konkurrenz in der Rangliste (frei erfunden) ---------- */
GD.rivals = {
  stadt:  [['Bella Napoli', 'italienisch', 4.1], ['Gasthaus Krone', 'deutsch', 3.7], ['Haus Sakura', 'japanisch', 4.4], ['Burgerwerk 21', 'amerikanisch', 3.9], ['Brasserie Lindner', 'franzoesisch', 4.6], ['Taverne Olympia', 'griechisch', 3.5], ['Curry & Co.', 'indisch', 3.8], ['Imbiss am Markt', 'tuerkisch', 3.3]],
  dorf:   [['Gasthof zur Linde', 'deutsch', 4.0], ['Pizzeria Da Mario', 'italienisch', 3.8], ['Landcafé Sonnenblume', 'kalt', 4.3], ['Dorfkrug', 'deutsch', 3.2], ['Alte Mühle', 'franzoesisch', 4.5]],
  kueste: [['Fischerkate', 'deutsch', 4.2], ['Zum Leuchtturm', 'deutsch', 3.7], ['Strandhaus Sieben', 'kalt', 4.4], ['Pizzeria Riva', 'italienisch', 3.6], ['Hafenkantine', 'fastfood', 3.4], ['Reetdachstube', 'deutsch', 4.6]]
};
GD.rivalNew = [['Osteria Verde', 'italienisch'], ['Zum Kupferkessel', 'deutsch'], ['Bistro Pfeffer', 'franzoesisch'], ['Küche Sieben', 'deutsch'], ['Taquería Luna', 'mexikanisch'], ['Grillhaus Nord', 'amerikanisch'], ['Feine Gabel', 'franzoesisch'], ['Haus Bosporus', 'tuerkisch']];

/* ---------- Namen: passende Anrede und Porträts ---------- */
GD.firstNames.push('Amira', 'Leon', 'Fatma', 'Milan', 'Carla', 'Ivan', 'Nina', 'Omar', 'Sara', 'Theo', 'Yuki', 'Jakob', 'Luisa', 'Mateo', 'Olga', 'Rafael');
GD.female = new Set(['Anna', 'Clara', 'Elif', 'Greta', 'Ida', 'Lea', 'Mia', 'Paula', 'Rosa', 'Tara', 'Vera', 'Wiebke', 'Zoe', 'Giulia', 'Priya', 'Jana', 'Sophie', 'Lina', 'Nele', 'Svenja', 'Emma', 'Marie', 'Hanna', 'Ayşe', 'Amira', 'Fatma', 'Carla', 'Nina', 'Sara', 'Yuki', 'Luisa', 'Olga', 'Frau']);
GD.isFemale = name => GD.female.has(String(name).split(' ')[0]);
/** Berufsbezeichnung passend zur Person */
GD.roleName = p => { const f = GD.isFemale(p.name); return p.role === 'koch' ? (f ? 'Köchin' : 'Koch') : p.role === 'chef' ? (f ? 'Küchenchefin' : 'Küchenchef') : GD.roles[p.role].name; };

/* ---------- Bewertungen: gehen auf das ein, was wirklich passiert ist ----------
   {d} = Gericht, das auf dem Tisch stand. Sätze ohne Artikel, damit jeder Name passt. */
GD.reviewBits = {
  dish: {
    5: ['{d}: ein Gedicht!', 'Für {d} kommen wir extra wieder.', 'Wir hatten {d} und waren begeistert.', 'Unser Tipp: {d}. Unbedingt probieren!', 'Bestellt: {d}. Teller leer, alle glücklich.'],
    4: ['Wir hatten {d}, richtig lecker.', 'Mit {d} macht man nichts falsch.', '{d} gerne wieder.', 'Gut gewürzt, frisch gekocht. {d} können wir empfehlen.'],
    3: ['Wir hatten {d}. War in Ordnung, mehr nicht.', 'Bei {d} fehlte der letzte Pfiff.', 'Von {d} hatten wir uns etwas mehr versprochen.'],
    2: ['Wir hatten {d}. Leider nur lauwarm.', 'Bei {d} war wenig Liebe dabei.', 'Von {d} hatten wir deutlich mehr erwartet.']
  },
  good: {
    food: ['Man schmeckt, dass hier frisch gekocht wird.', 'Toll abgeschmeckt, nichts zu meckern.', 'Die Küche versteht ihr Handwerk.', 'Alles frisch, alles heiß, alles gut.'],
    wait: ['Das Essen stand schneller auf dem Tisch als gedacht.', 'Voller Laden und trotzdem kaum Wartezeit.', 'Fix bestellt, fix serviert, bestens.'],
    service: ['So herzlich wird man selten bedient.', 'Aufmerksam, ohne aufdringlich zu sein.', 'Das Team hatte richtig gute Laune.', 'Extrawunsch? Kein Problem. Danke dafür!'],
    price: ['Für das Geld bekommt man hier richtig viel.', 'Faire Preise, gutes Essen. Passt.', 'Preis und Leistung stimmen.'],
    amb: ['Hier sitzt man gern ein bisschen länger.', 'Gemütlich eingerichtet, man fühlt sich gleich wohl.', 'Schöne Atmosphäre und nicht zu laut.']
  },
  bad: {
    food: { 3: ['Essen war okay, aber ohne Aha-Moment.', 'Etwas mehr Würze hätte gutgetan.', 'Solide, da geht aber noch was.'], 2: ['Geschmacklich leider enttäuschend.', 'Lieblos angerichtet und fad.', 'Das können andere besser.'] },
    wait: { 3: ['Gut gegessen, aber lange gewartet.', 'Etwas Geduld muss man mitbringen.', 'Nett, nur die Küche war überlastet.'], 2: ['So lange gewartet, da war die gute Laune weg.', 'Zwischen Bestellung und Essen lag eine Ewigkeit.'] },
    service: { 3: ['Der Service wirkte etwas überfordert.', 'Man musste sich schon bemerkbar machen.'], 2: ['Zweimal nachgefragt, bis jemand kam.', 'Freundlichkeit geht anders.'] },
    price: { 3: ['Gut, aber für die Portion etwas teuer.', 'Beim Bezahlen mussten wir kurz schlucken.'], 2: ['Für den Preis erwarte ich deutlich mehr.', 'Zu teuer für das, was auf dem Teller lag.'] },
    amb: { 3: ['Essen passt, die Einrichtung könnte etwas Liebe vertragen.', 'Lecker, aber gemütlich ist anders.'], 2: ['Ungemütlich, wir sind schnell wieder gegangen.', 'Es war nicht besonders sauber.'] },
    stock: { 3: ['Mein Wunschgericht war leider aus.', 'Schade, einiges von der Karte war ausverkauft.'], 2: ['Erst gewartet, dann war das Gericht aus.', 'Was nützt eine Karte, wenn die Hälfte fehlt?'] }
  },
  seg: {
    familie: ['Die Kinder wollten gar nicht mehr gehen.', 'Auch mit Kleinkind total entspannt.', 'Die ganze Familie ist satt geworden.'],
    paare: ['Perfekt für einen Abend zu zweit.', 'Unser neuer Lieblingsort.', 'Das war ein richtig schönes Date.'],
    business: ['Ideal fürs Geschäftsessen, schnell und gut.', 'Service, Essen, Rechnung: alles unkompliziert.', 'Wir kommen mit dem Team wieder.'],
    touristen: ['Zufallsfund im Urlaub, zum Glück!', 'Ein Höhepunkt unserer Reise.', 'Einheimische haben uns hergeschickt, zu Recht.'],
    studis: ['Lecker und bezahlbar, was will man mehr.', 'Hier treffen wir uns jetzt öfter.', 'Sieht gut aus, schmeckt noch besser.'],
    senioren: ['Sehr zuvorkommend bedient worden.', 'Angenehm ruhig und gutes Essen. Wir kommen wieder.', 'So sorgfältig wird selten noch gekocht.']
  },
  togo: ['Heiß, schnell, lecker.', 'Perfekt für unterwegs.', 'Mittagspause gerettet.', 'Gut verpackt und noch richtig warm.'],
  okay: ['Ganz okay, nichts Besonderes.', 'Kann man machen, muss man nicht.', 'Nett für zwischendurch.'],
  angry: ['Ewig gewartet und dann gegangen.', 'Wir sind hungrig wieder raus.', 'So lange wartet man nirgends. Nie wieder.', 'Kein Essen, keine Erklärung. Schade um den Abend.']
};

/* ---------- Kapitel, Ziele und Belohnungen ---------- */
GD.chapters = [
  { name: 'Eröffnung',      icon: 'restaurant', reward: { cash: 1500, text: '1.500 € Gründerprämie der Stadt' } },
  { name: 'Eingespielt',    icon: 'team',       reward: { demand: 1.1, days: 14, label: 'Bericht im Lokalradio', text: 'Bericht im Lokalradio: 14 Tage lang 10 % mehr Gäste' } },
  { name: 'Stadtgespräch',  icon: 'werbung',    reward: { ing: 0.95, days: 60, label: 'Treuerabatt beim Lieferanten', text: 'Treuerabatt: 60 Tage lang 5 % günstigerer Einkauf' } },
  { name: 'Erste Adresse',  icon: 'pokal',      reward: { cash: 10000, text: '10.000 € Gastronomiepreis' } },
  { name: 'Legende',        icon: 'krone',      reward: { demand: 1.08, days: 3650, label: 'Legende der Stadt', text: 'Dauerhaft 8 % mehr Gäste' } }
];
(() => {
  const G = Object.fromEntries(GD.goals.map(g => [g.id, g]));
  const put = (ch, list) => list.forEach(([id, xp]) => Object.assign(G[id], { ch, xp }));
  put(0, [['g10', 40], ['g100', 60]]);
  put(1, [['vegan', 60], ['full', 80], ['day1k', 100], ['g1000', 120]]);
  put(2, [['rep4', 120], ['menu12', 80], ['social1k', 120], ['fair', 100], ['chef', 80], ['team8', 80]]);
  put(3, [['m30', 200], ['cash100', 200], ['build10', 200], ['rep45', 250]]);
  put(4, [['g10000', 400], ['debtfree', 200], ['year1', 600]]);
  const N = (ch, xp, id, icon, name, desc, check) => GD.goals.push({ id, icon, name, desc, check, ch, xp });
  N(0, 40, 'crew',    '👥', 'Startklar',            'Küche und Service besetzt', S => S.staff.some(s => s.role === 'koch' || s.role === 'chef') && S.staff.some(s => s.role === 'kellner'));
  N(0, 40, 'help',    '💪', 'Selbst mit anpacken',   '30 Minuten im Restaurant mitgeholfen', S => S.boss && S.boss.mins >= 30);
  N(0, 40, 'reply',   '💬', 'Im Gespräch',           'Die erste Bewertung beantwortet', S => S.stats.replies >= 1);
  N(1, 60, 'special', '⭐', 'Heute empfohlen',       'Eine Empfehlung des Tages 20-mal verkauft', S => S.stats.special >= 20);
  N(1, 80, 'reg3',    '❤️', 'Gern gesehen',          '3 Stammgäste gewonnen', S => S.regs && S.regs.length >= 3);
  N(2, 100, 'show1',  '🎤', 'Bühne frei',            'Die erste eigene Veranstaltung', S => S.stats.shows >= 1);
  N(2, 80, 'gear3',   '🧰', 'Gut ausgerüstet',       '3 Geräte oder Extras gekauft', S => Object.keys(S.gear || {}).length >= 3);
  N(3, 200, 'reg12',  '💞', 'Zweites Wohnzimmer',    '12 Stammgäste gleichzeitig', S => S.regs && S.regs.length >= 12);
  N(3, 250, 'spoon1', '🥄', 'Goldener Löffel',       'Erste Auszeichnung im Genussführer', S => S.award && S.award.n >= 1);
  N(3, 200, 'azubi',  '🎓', 'Ausgelernt',            'Eine Ausbildung erfolgreich beendet', S => S.stats.azubis >= 1);
  N(4, 400, 'rank1',  '🥇', 'Nummer eins',           'Platz 1 der Rangliste vor Ort', S => S.stats.rank1 >= 1);
  N(4, 600, 'spoon3', '✨', 'Drei goldene Löffel',   'Höchste Auszeichnung im Genussführer', S => S.award && S.award.n >= 3);
})();

/* ---------- Tagesziele: jeden Tag drei, passend zum Betrieb ---------- */
GD.dayGoals = {
  gaeste:   { name: n => `${n} Gäste bedienen`,                 now: S => S.today.guests },
  umsatz:   { name: n => `${U.num(n)} € Umsatz (netto)`,        now: S => S.today.revFood + S.today.revDrinks },
  dessert:  { name: n => `${n} Desserts verkaufen`,             now: S => Object.entries(S.today.dishes).reduce((a, [id, v]) => a + ((S.recipes.find(r => r.id === id) || {}).cat === 'D' ? v : 0), 0) },
  getraenk: { name: n => `${n} Getränke ausschenken`,           now: S => Object.values(S.today.drinkN || {}).reduce((a, b) => a + b, 0) },
  helfen:   { name: n => `${n} Minuten selbst mithelfen`,       now: S => S.boss.today || 0 },
  antwort:  { name: n => `${n} Bewertungen beantworten`,        now: S => S.today.replies || 0 },
  empfehl:  { name: n => `${n}-mal die Empfehlung verkaufen`,   now: S => S.today.special || 0 },
  rating:   { name: n => `Schnitt von ${U.num(n, 1)} Sternen (ab 20 Gästen)`, now: S => S.today.ratingN >= 20 ? S.today.ratingSum / S.today.ratingN : 0, end: true },
  sauber:   { name: n => `Abends mindestens ${n} % sauber`,     now: S => S.clean, end: true },
  voll:     { name: () => 'Kein Gericht ausverkauft',           now: S => S.today.stockouts ? 0 : 1, end: true, neg: true }
};
