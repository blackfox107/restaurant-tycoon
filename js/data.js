/* =========================================================
   Restaurant Tycoon – Spieldaten
   Alle Preise in Euro. Gerichtpreise sind Brutto-Empfehlungen.
   ========================================================= */
'use strict';

const GD = {};

/* =========================================================
   Produktkatalog
   Einkaufspreise: Gastro-Großhandel Deutschland, netto, Stand
   Ende 2026 (Orientierung an Großmarkt-/C+C-Preisen).
   unit: Einheit des Preises · shelf: Haltbarkeit in Tagen ·
   cool: Kühl-/Tiefkühlware · w: kg pro Einheit (für Lagerplatz)
   por: Portionsgröße in der Einheit als Haupt-/Beilage/Extra
   tag: Art des Hauptbestandteils · kind: Art als Beilage
   t: Garzeit in Minuten · season: Saisonmonate (0–11) und
   Preisaufschlag außerhalb der Saison
   ========================================================= */
GD.productCats = {
  gemuese: { name: 'Gemüse', icon: '🥦' },
  obst:    { name: 'Obst', icon: '🍎' },
  fleisch: { name: 'Fleisch & Fisch', icon: '🥩' },
  milch:   { name: 'Milchprodukte', icon: '🧀' },
  special: { name: 'Specials', icon: '💎' },
  trocken: { name: 'Getreide, Brot & Vorrat', icon: '🍚' }
};

GD.products = {};
function P(id, name, icon, cat, unit, price, shelf, cool, por, tag, kind, t, extra) {
  GD.products[id] = Object.assign({ id, name, icon, cat, unit, price, shelf, cool, w: unit === 'Stk' ? 0.1 : 1, por, tag: tag || null, kind: kind || null, t: t || 0 }, extra || {});
}
//  id                 Name                              Icon  Reiter     Einh.  €/Einh. Tage  kühl  Portion (m/s/x)              Haupt-Art   Beilagen-Art Garzeit
P('kartoffeln',       'Kartoffeln (festkochend)',        '🥔', 'gemuese', 'kg',   1.10,  30, false, { s: .25 },                    null,       'kartoffel', 6);
P('suesskartoffeln',  'Süßkartoffeln',                   '🍠', 'gemuese', 'kg',   2.80,  21, false, { m: .35, s: .22 },            'veggie',   'kartoffel', 9);
P('pommes',           'Pommes frites (TK)',              '🍟', 'gemuese', 'kg',   2.20, 180, true,  { s: .2 },                     null,       'kartoffel', 5);
P('karotten',         'Karotten',                        '🥕', 'gemuese', 'kg',   1.20,  21, true,  { s: .15, x: .05 },            null,       'gemuese',   6);
P('brokkoli',         'Brokkoli',                        '🥦', 'gemuese', 'kg',   3.20,   6, true,  { m: .35, s: .15, x: .06 },    'veggie',   'gemuese',   8);
P('zucchini',         'Zucchini',                        '🥒', 'gemuese', 'kg',   2.50,   8, true,  { m: .3, s: .15, x: .05 },     'veggie',   'gemuese',   8);
P('aubergine',        'Aubergine',                       '🍆', 'gemuese', 'kg',   3.00,   8, true,  { m: .3, s: .15 },             'veggie',   'gemuese',  12);
P('paprika',          'Paprika (bunt)',                  '🫑', 'gemuese', 'kg',   3.80,  10, true,  { s: .12, x: .05 },            null,       'gemuese',   6);
P('tomaten',          'Tomaten',                         '🍅', 'gemuese', 'kg',   3.20,   7, true,  { s: .12, x: .05 },            null,       'salat',     2);
P('champignons',      'Champignons',                     '🍄', 'gemuese', 'kg',   5.50,   5, true,  { m: .25, s: .12, x: .04 },    'veggie',   'gemuese',  10);
P('spinat',           'Blattspinat',                     '🥬', 'gemuese', 'kg',   6.00,   4, true,  { m: .25, s: .12, x: .05 },    'veggie',   'gemuese',   6);
P('salat',            'Blattsalat-Mix',                  '🥗', 'gemuese', 'kg',   7.50,   4, true,  { m: .15, s: .08, x: .03 },    'veggie',   'salat',     4);
P('rucola',           'Rucola',                          '🌿', 'gemuese', 'kg',  14.00,   4, true,  { s: .05, x: .02 },            null,       'salat',     1);
P('gurken',           'Salatgurken',                     '🥒', 'gemuese', 'kg',   1.80,  10, true,  { s: .1, x: .04 },             null,       'salat',     1);
P('rotkohl',          'Rotkohl',                         '🟣', 'gemuese', 'kg',   1.60,  30, true,  { s: .15 },                    null,       'gemuese',   6);
P('bohnen',           'Grüne Bohnen',                    '🫛', 'gemuese', 'kg',   6.50,   5, true,  { s: .13 },                    null,       'gemuese',   7);
P('spargel',          'Spargel (weiß)',                  '🤍', 'gemuese', 'kg',   9.50,   4, true,  { m: .4, s: .25 },             'veggie',   'gemuese',  12, { season: [3, 4, 5], off: 2.2 });
P('kuerbis',          'Kürbis (Hokkaido)',               '🎃', 'gemuese', 'kg',   2.40,  30, false, { m: .35, s: .18 },            'veggie',   'gemuese',  15, { season: [8, 9, 10, 11], off: 1.6 });
P('zwiebeln',         'Zwiebeln',                        '🧅', 'gemuese', 'kg',   1.00,  30, false, { s: .08, x: .04 },            null,       'gemuese',   5);
P('rotezwiebeln',     'Rote Zwiebeln',                   '🧅', 'gemuese', 'kg',   1.60,  30, false, { x: .03 },                    null,       null,        0);
P('tofu',             'Tofu (Bio)',                      '⬜', 'gemuese', 'kg',   7.00,  14, true,  { m: .18, s: .1 },             'veggie',   'huelsen',  10);

P('aepfel',           'Äpfel',                           '🍎', 'obst',    'kg',   2.20,  30, false, { m: .18, s: .1, x: .05 },     'dessert',  'obst',      8);
P('birnen',           'Birnen',                          '🍐', 'obst',    'kg',   2.80,  21, false, { m: .18, s: .1 },             'dessert',  'obst',      8);
P('bananen',          'Bananen',                         '🍌', 'obst',    'kg',   1.90,   7, false, { m: .15, s: .1 },             'dessert',  'obst',      6);
P('erdbeeren',        'Erdbeeren',                       '🍓', 'obst',    'kg',   8.00,   3, true,  { m: .15, s: .1, x: .04 },     'dessert',  'obst',      2, { season: [4, 5, 6], off: 1.8 });
P('himbeeren',        'Himbeeren',                       '🔴', 'obst',    'kg',  18.00,   3, true,  { s: .08, x: .03 },            null,       'obst',      2);
P('heidelbeeren',     'Heidelbeeren',                    '🫐', 'obst',    'kg',  14.00,   7, true,  { s: .08, x: .03 },            null,       'obst',      2);
P('mango',            'Mango',                           '🥭', 'obst',    'kg',   4.50,   7, false, { m: .15, s: .1, x: .05 },     'dessert',  'obst',      3);
P('ananas',           'Ananas',                          '🍍', 'obst',    'kg',   2.50,   7, false, { m: .18, s: .1, x: .05 },     'dessert',  'obst',      4);
P('orangen',          'Orangen',                         '🍊', 'obst',    'kg',   2.00,  21, false, { s: .1, x: .04 },             null,       'obst',      2);
P('zitronen',         'Zitronen',                        '🍋', 'obst',    'kg',   3.00,  21, false, { x: .03 },                    null,       null,        0);
P('avocado',          'Avocado',                         '🥑', 'obst',    'kg',   6.50,   6, false, { m: .2, s: .08, x: .06 },     'veggie',   'salat',     3);

P('rinderfilet',      'Rinderfilet',                     '🥩', 'fleisch', 'kg',  52.00,   6, true,  { m: .2 },                     'rind',     null,       16);
P('entrecote',        'Entrecôte / Ribeye',              '🥩', 'fleisch', 'kg',  34.00,   8, true,  { m: .25 },                    'rind',     null,       14);
P('rinderhuefte',     'Rinderhüfte',                     '🥩', 'fleisch', 'kg',  26.00,   7, true,  { m: .22, x: .06 },            'rind',     null,       14);
P('rinderschulter',   'Rinderschulter (Schmorbraten)',   '🍖', 'fleisch', 'kg',  15.00,   6, true,  { m: .22 },                    'rind',     null,       10);
P('rinderhack',       'Rinderhackfleisch',               '🍔', 'fleisch', 'kg',  11.00,   2, true,  { m: .18, x: .05 },            'rind',     null,       10);
P('schweineschnitzel','Schweineschnitzel (Oberschale)',  '🐖', 'fleisch', 'kg',   9.50,   5, true,  { m: .18 },                    'schwein',  null,       12);
P('schweinefilet',    'Schweinefilet',                   '🐖', 'fleisch', 'kg',  13.50,   5, true,  { m: .18 },                    'schwein',  null,       14);
P('schweinebauch',    'Schweinebauch',                   '🥓', 'fleisch', 'kg',   7.50,   6, true,  { m: .22 },                    'schwein',  null,       10);
P('spareribs',        'Spareribs',                       '🍖', 'fleisch', 'kg',   8.50,   6, true,  { m: .45 },                    'schwein',  null,       15);
P('bratwurst',        'Bratwurst',                       '🌭', 'fleisch', 'kg',   9.00,   8, true,  { m: .2 },                     'schwein',  null,        8);
P('speck',            'Speck / Bacon',                   '🥓', 'fleisch', 'kg',  12.00,  21, true,  { x: .03 },                    null,       null,        0);
P('kochschinken',     'Kochschinken',                    '🍖', 'fleisch', 'kg',  11.00,  10, true,  { m: .08, x: .03 },            'schwein',  null,        1);
P('salami',           'Salami',                          '🍕', 'fleisch', 'kg',  14.00,  30, true,  { m: .06, x: .03 },            'schwein',  null,        1);
P('patty',            'Burger-Patty Rind (TK, 150 g)',   '🍔', 'fleisch', 'Stk',  0.95, 180, true,  { m: 1 },                      'rind',     null,        7, { w: 0.15 });
P('nuggets',          'Chicken Nuggets (TK)',            '🍗', 'fleisch', 'kg',   7.50, 180, true,  { m: .18 },                    'gefluegel', null,       6);
P('haehnchenbrust',   'Hähnchenbrust',                   '🍗', 'fleisch', 'kg',  10.50,   4, true,  { m: .18, x: .06 },            'gefluegel', null,      12);
P('haehnchenkeule',   'Hähnchenkeule',                   '🍗', 'fleisch', 'kg',   5.50,   4, true,  { m: .3 },                     'gefluegel', null,      14);
P('putenbrust',       'Putenbrust',                      '🦃', 'fleisch', 'kg',  11.50,   5, true,  { m: .18 },                    'gefluegel', null,      12);
P('entenbrust',       'Entenbrust',                      '🦆', 'fleisch', 'kg',  22.00,   6, true,  { m: .2 },                     'gefluegel', null,      15);
P('lammkarree',       'Lammkarree',                      '🐑', 'fleisch', 'kg',  32.00,   6, true,  { m: .22 },                    'lamm',     null,       16);
P('lammhack',         'Lammhackfleisch',                 '🐑', 'fleisch', 'kg',  14.00,   2, true,  { m: .18 },                    'lamm',     null,       10);
P('hirschruecken',    'Hirschrücken',                    '🦌', 'fleisch', 'kg',  42.00,   6, true,  { m: .18 },                    'wild',     null,       16, { season: [9, 10, 11, 0], off: 1.3 });
P('lachs',            'Lachsfilet',                      '🐟', 'fleisch', 'kg',  24.00,   3, true,  { m: .16, x: .03 },            'fisch',    null,       12);
P('kabeljau',         'Kabeljaufilet',                   '🐟', 'fleisch', 'kg',  26.00,   2, true,  { m: .17 },                    'fisch',    null,       12);
P('zander',           'Zanderfilet',                     '🐟', 'fleisch', 'kg',  32.00,   2, true,  { m: .17 },                    'fisch',    null,       13);
P('forelle',          'Forelle (ganz)',                  '🐟', 'fleisch', 'kg',  15.00,   2, true,  { m: .3 },                     'fisch',    null,       14);
P('thunfisch',        'Thunfisch (Sashimi-Qualität)',    '🍣', 'fleisch', 'kg',  42.00,   2, true,  { m: .12, x: .03 },            'fisch',    null,        6);
P('thunfischdose',    'Thunfisch (Dose, in eigenem Saft)', '🥫', 'fleisch', 'kg', 13.00, 720, false, { m: .08, x: .04 },            'fisch',    null,        2);
P('raeucherlachs',    'Räucherlachs',                    '🍣', 'fleisch', 'kg',  28.00,  14, true,  { m: .08, x: .04 },            'fisch',    null,        1);
P('garnelen',         'Garnelen (TK)',                   '🦐', 'fleisch', 'kg',  22.00, 120, true,  { m: .15, x: .05 },            'meeres',   null,        9);
P('muscheln',         'Miesmuscheln',                    '🦪', 'fleisch', 'kg',   6.50,   2, true,  { m: .45 },                    'meeres',   null,       12, { season: [8, 9, 10, 11, 0, 1, 2, 3], off: 1.5 });
P('calamari',         'Tintenfischringe (TK)',           '🦑', 'fleisch', 'kg',  12.00, 120, true,  { m: .18 },                    'meeres',   null,        9);

P('mozzarella',       'Mozzarella',                      '⚪', 'milch',   'kg',   7.50,  14, true,  { m: .12, x: .06 },            'veggie',   null,        4);
P('burrata',          'Burrata',                         '🤍', 'milch',   'kg',  22.00,   6, true,  { m: .12 },                    'veggie',   null,        3);
P('halloumi',         'Halloumi',                        '🧀', 'milch',   'kg',  14.00,  30, true,  { m: .15 },                    'veggie',   null,        8);
P('ziegenkaese',      'Ziegenfrischkäse',                '🐐', 'milch',   'kg',  19.00,  21, true,  { m: .1, x: .04 },             'veggie',   null,        6);
P('feta',             'Schafskäse (Feta)',               '🧀', 'milch',   'kg',   9.50,  21, true,  { m: .1, s: .08, x: .05 },     'veggie',   'salat',     2);
P('gouda',            'Gouda (Scheiben)',                '🧀', 'milch',   'kg',   8.50,  30, true,  { m: .08, x: .03 },            'veggie',   null,        1);
P('cheddar',          'Cheddar (Scheiben)',              '🧀', 'milch',   'kg',   9.00,  30, true,  { x: .03 },                    null,       null,        0);
P('frischkaese',      'Frischkäse',                      '🧀', 'milch',   'kg',   5.80,  21, true,  { x: .03 },                    null,       null,        0);
P('parmesan',         'Parmesan (Grana Padano)',         '🧀', 'milch',   'kg',  18.00,  60, true,  { x: .02 },                    null,       null,        0);
P('bergkaese',        'Bergkäse',                        '🧀', 'milch',   'kg',  14.00,  45, true,  { x: .04 },                    null,       null,        0);
P('butter',           'Butter',                          '🧈', 'milch',   'kg',   9.50,  30, true,  { x: .02 },                    null,       null,        0);
P('sahne',            'Sahne (30 %)',                    '🥛', 'milch',   'l',    4.20,  10, true,  { s: .05, x: .03 },            null,       'suess',     1);
P('eier',             'Eier (Freiland)',                 '🥚', 'milch',   'Stk',  0.28,  21, true,  { m: 3, x: 1 },                'veggie',   null,        6, { w: 0.06 });
P('mascarpone',       'Mascarpone',                      '🍮', 'milch',   'kg',   7.80,  14, true,  { m: .12 },                    'dessert',  null,        5);
P('quark',            'Speisequark',                     '🥣', 'milch',   'kg',   3.20,  14, true,  { m: .15 },                    'dessert',  null,        4);
P('joghurt',          'Griechischer Joghurt',            '🥣', 'milch',   'kg',   5.50,  14, true,  { m: .15, s: .08, x: .04 },    'dessert',  'suess',     2);
P('vanilleeis',       'Vanilleeis',                      '🍨', 'milch',   'l',    6.00, 180, true,  { m: .15, s: .08 },            'dessert',  'suess',     2);

P('wintertrueffel',   'Schwarzer Wintertrüffel',         '⚫', 'special', 'kg', 1200,      7, true,  { x: .004 },                   null,       null,        0, { prestige: 6 });
P('sommertrueffel',   'Sommertrüffel',                   '🟤', 'special', 'kg',  380,      7, true,  { x: .005 },                   null,       null,        0, { prestige: 3 });
P('albatrueffel',     'Weißer Alba-Trüffel',             '⚪', 'special', 'kg', 4800,      5, true,  { x: .003 },                   null,       null,        0, { prestige: 9, season: [9, 10, 11], off: 1.6 });
P('kaviar',           'Kaviar (Oscietra)',               '🖤', 'special', 'kg', 2400,     30, true,  { x: .01 },                    null,       null,        0, { prestige: 8 });
P('forellenkaviar',   'Forellenkaviar',                  '🟠', 'special', 'kg',   85,     21, true,  { x: .02 },                    null,       null,        0, { prestige: 2 });
P('wagyu',            'Wagyu-Rind (A5)',                 '🥩', 'special', 'kg',  290,     10, true,  { m: .15 },                    'rind',     null,       12, { prestige: 8 });
P('hummer',           'Hummer (lebend)',                 '🦞', 'special', 'kg',   65,      2, true,  { m: .5 },                     'meeres',   null,       18, { prestige: 7 });
P('jakobsmuscheln',   'Jakobsmuscheln',                  '🐚', 'special', 'kg',   70,      3, true,  { m: .12 },                    'meeres',   null,        8, { prestige: 5 });
P('austern',          'Austern (Fine de Claire)',        '🦪', 'special', 'Stk',  2.40,    5, true,  { m: 6, x: 1 },                'meeres',   null,        4, { prestige: 5 });
P('iberico',          'Ibérico-Bellota-Schinken',        '🍖', 'special', 'kg',  140,     30, true,  { x: .03 },                    null,       null,        0, { prestige: 4 });
P('safran',           'Safran',                          '🌺', 'special', 'kg', 11000,   365, false, { x: .0002 },                  null,       null,        0, { prestige: 3 });
P('morcheln',         'Morcheln (getrocknet)',           '🍄', 'special', 'kg',  450,    365, false, { x: .005 },                   null,       null,        0, { prestige: 4 });

P('basmati',          'Basmatireis',                     '🍚', 'trocken', 'kg',   2.60, 365, false, { s: .08 },                    null,       'reis',     15);
P('sushireis',        'Sushi-Reis',                      '🍙', 'trocken', 'kg',   3.50, 365, false, { s: .08 },                    null,       'reis',     15);
P('risottoreis',      'Risottoreis (Arborio)',           '🍚', 'trocken', 'kg',   3.80, 365, false, { m: .09, s: .07 },            'pasta',    'reis',     20);
P('couscous',         'Couscous / Bulgur',               '🌾', 'trocken', 'kg',   2.40, 365, false, { s: .07 },                    null,       'reis',      5);
P('spaghetti',        'Spaghetti',                       '🍝', 'trocken', 'kg',   1.80, 365, false, { m: .12, s: .08 },            'pasta',    'nudel',    10);
P('tagliatelle',      'Frische Tagliatelle',             '🍝', 'trocken', 'kg',   6.50,  10, true,  { m: .15, s: .1 },             'pasta',    'nudel',     5);
P('ramen',            'Ramen-Nudeln',                    '🍜', 'trocken', 'kg',   4.00, 180, false, { m: .12, s: .1 },             'pasta',    'nudel',     6);
P('spaetzle',         'Spätzle (frisch)',                '🍝', 'trocken', 'kg',   4.20,  14, true,  { m: .2, s: .18 },             'pasta',    'nudel',     6);
P('gnocchi',          'Gnocchi',                         '🥟', 'trocken', 'kg',   4.50,  30, true,  { m: .2, s: .15 },             'pasta',    'kartoffel', 6);
P('knoedel',          'Semmelknödel',                    '🟡', 'trocken', 'kg',   6.00,  10, true,  { s: .2 },                     null,       'kartoffel', 8);
P('linsen',           'Linsen',                          '🟤', 'trocken', 'kg',   2.80, 365, false, { m: .1, s: .07 },             'veggie',   'huelsen',  20);
P('kichererbsen',     'Kichererbsen',                    '🫘', 'trocken', 'kg',   3.00, 365, false, { m: .1, s: .07 },             'veggie',   'huelsen',  15);
P('brot',             'Baguette & Landbrot',             '🥖', 'trocken', 'kg',   3.50,   3, false, { s: .1 },                     null,       'brot',      1);
P('ciabatta',         'Ciabatta & Sandwichbrötchen',     '🥖', 'trocken', 'Stk',  0.45,   3, false, { s: 1 },                      null,       'brot',      1, { w: 0.1 });
P('burgerbun',        'Burger-Brötchen',                 '🍞', 'trocken', 'Stk',  0.30,   7, false, { s: 1, x: 1 },                null,       'brot',      1, { w: 0.08 });
P('olivenoel',        'Olivenöl extra vergine',          '🫒', 'trocken', 'l',    9.80, 540, false, { x: .012 },                   null,       null,        0);
P('balsamico',        'Aceto Balsamico di Modena',       '🍶', 'trocken', 'l',    6.90, 720, false, { x: .01 },                    null,       null,        0);
P('tortilla',         'Tortilla-Fladen',                 '🫓', 'trocken', 'Stk',  0.25,  21, false, { s: 2 },                      null,       'brot',      2, { w: 0.05 });
P('pizzateig',        'Pizzateigling',                   '🍕', 'trocken', 'Stk',  0.55,   5, true,  { m: 1 },                      'teig',     null,       10, { w: 0.25 });

// Getränke laufen separat (nicht im Rezept-Katalog). „getraenke“ = Altbestand aus früheren Versionen.
GD.products.getraenke = { id: 'getraenke', name: 'Getränke (gemischt, Altbestand)', icon: '🥤', cat: 'drinks', unit: 'Getränk', price: 0.95, shelf: 365, cool: false, w: 0.4, por: {}, legacy: true };

/* ---------- Getränkekarte ----------
   cost: Einkauf pro Getränk (netto) · price: übliche Gästeerwartung (Klassisches Restaurant, Mittelwert)
   mix: Anteil je Betriebsart · alc: alkoholisch · bar: braucht eine Barkraft */
GD.drinkCats = {
  soft:     { name: 'Softdrinks & Wasser', icon: '🥤', cost: 0.55, price: 3.6, shelf: 365, alc: false },
  kaffee:   { name: 'Kaffee & Tee',        icon: '☕', cost: 0.38, price: 3.3, shelf: 180, alc: false },
  bier:     { name: 'Bier (0,4 l)',        icon: '🍺', cost: 0.95, price: 4.6, shelf: 120, alc: true },
  wein:     { name: 'Wein (0,2 l)',        icon: '🍷', cost: 1.70, price: 6.8, shelf: 365, alc: true },
  cocktail: { name: 'Cocktails & Longdrinks', icon: '🍹', cost: 2.30, price: 9.8, shelf: 365, alc: true, bar: true }
};
GD.drinkMix = {
  restaurant: { soft: .36, kaffee: .12, bier: .24, wein: .22, cocktail: .06 },
  fine:       { soft: .2, kaffee: .12, bier: .05, wein: .55, cocktail: .08 },
  bistro:     { soft: .28, kaffee: .46, bier: .1, wein: .12, cocktail: .04 },
  fastfood:   { soft: .84, kaffee: .09, bier: .07, wein: 0, cocktail: 0 },
  kalt:       { soft: .54, kaffee: .42, bier: .04, wein: 0, cocktail: 0 },
  imbiss:     { soft: .64, kaffee: .1, bier: .26, wein: 0, cocktail: 0 }
};
for (const k in GD.drinkCats) {
  const d = GD.drinkCats[k];
  GD.products['getr_' + k] = { id: 'getr_' + k, name: d.name, icon: d.icon, cat: 'drinks', unit: 'Getränk', price: d.cost, shelf: d.shelf, cool: false, w: 0.4, por: {}, drink: k };
}

/* ---------- Ernährung: was ist Fleisch/Fisch, was ist tierisch? ---------- */
GD.meatTags = ['rind', 'schwein', 'gefluegel', 'lamm', 'wild', 'fisch', 'meeres'];
for (const k of ['kaviar', 'forellenkaviar', 'wagyu', 'hummer', 'jakobsmuscheln', 'austern', 'iberico']) GD.products[k].meat = true;
for (const k of ['tagliatelle', 'spaetzle', 'knoedel', 'burgerbun', 'vanilleeis']) GD.products[k].animal = true;
GD.isMeat = p => !!p && (p.cat === 'fleisch' || p.meat || GD.meatTags.includes(p.tag));
GD.isAnimal = p => !!p && (GD.isMeat(p) || p.cat === 'milch' || p.animal);
// Alias für ältere Programmteile
GD.ingredients = GD.products;

/* ---------- 20 Saucen (Kosten pro Portion inkl. Fond, Sahne, Gewürze) ---------- */
GD.sauces = {
  jus:         { meat: true, name: 'Bratenjus / dunkle Sauce',     icon: '🟫', cost: 0.45, fits: ['rind', 'schwein', 'lamm', 'wild', 'gefluegel'] },
  rahm:        { animal: true, name: 'Rahmsauce',                     icon: '🤍', cost: 0.40, fits: ['schwein', 'gefluegel', 'veggie', 'pasta', 'rind', 'wild'] },
  pfeffer:     { animal: true, name: 'Pfefferrahm',                   icon: '🌶️', cost: 0.55, fits: ['rind', 'schwein', 'wild'] },
  jaeger:      { animal: true, name: 'Champignon-Rahm (Jäger)',       icon: '🍄', cost: 0.60, fits: ['schwein', 'gefluegel', 'rind', 'veggie', 'pasta'] },
  hollandaise: { animal: true, name: 'Sauce Hollandaise',             icon: '🟡', cost: 0.50, fits: ['fisch', 'veggie', 'gefluegel', 'meeres'] },
  bearnaise:   { animal: true, name: 'Sauce Béarnaise',               icon: '🌿', cost: 0.60, fits: ['rind', 'fisch', 'lamm'] },
  tomate:      { name: 'Tomatensauce (Pomodoro)',       icon: '🍅', cost: 0.30, fits: ['pasta', 'veggie', 'teig', 'fisch', 'meeres', 'gefluegel', 'rind'] },
  pesto:       { animal: true, name: 'Pesto Genovese',                icon: '🌱', cost: 0.70, fits: ['pasta', 'veggie', 'gefluegel', 'fisch', 'teig'] },
  mayo:        { animal: true, name: 'Mayonnaise / Aioli',            icon: '🥚', cost: 0.20, fits: ['rind', 'schwein', 'gefluegel', 'fisch', 'meeres', 'veggie'] },
  weisswein:   { animal: true, name: 'Weißwein-Butter-Sauce',         icon: '🍷', cost: 0.55, fits: ['fisch', 'meeres', 'gefluegel', 'veggie'] },
  curry:       { name: 'Kokos-Curry',                   icon: '🍛', cost: 0.55, fits: ['gefluegel', 'veggie', 'meeres', 'lamm', 'fisch'] },
  teriyaki:    { name: 'Teriyaki',                      icon: '🥢', cost: 0.40, fits: ['gefluegel', 'fisch', 'rind', 'veggie', 'schwein', 'meeres'] },
  suesssauer:  { name: 'Süß-sauer',                     icon: '🥡', cost: 0.35, fits: ['schwein', 'gefluegel', 'veggie', 'meeres'] },
  bbq:         { name: 'BBQ-Sauce',                     icon: '🔥', cost: 0.35, fits: ['schwein', 'rind', 'gefluegel'] },
  tzatziki:    { animal: true, name: 'Joghurt-Kräuter (Tzatziki)',    icon: '🥒', cost: 0.35, fits: ['lamm', 'gefluegel', 'veggie', 'schwein', 'meeres', 'fisch'] },
  chimichurri: { name: 'Chimichurri / Salsa Verde',     icon: '🌿', cost: 0.50, fits: ['rind', 'lamm', 'fisch', 'veggie', 'gefluegel'] },
  senf:        { animal: true, name: 'Senf-Dill-Sauce',               icon: '🟨', cost: 0.35, fits: ['fisch', 'schwein', 'veggie'] },
  vanille:     { animal: true, name: 'Vanillesauce',                  icon: '🍦', cost: 0.35, fits: ['dessert'], sweet: true },
  schoko:      { animal: true, name: 'Schokoladensauce',              icon: '🍫', cost: 0.55, fits: ['dessert'], sweet: true },
  beeren:      { name: 'Beeren-Coulis',                 icon: '🍓', cost: 0.60, fits: ['dessert'], sweet: true }
};

/* Welche Beilagen passen zu welchem Hauptbestandteil */
GD.sideFits = {
  rind:      ['kartoffel', 'gemuese', 'salat', 'brot', 'nudel', 'reis'],
  schwein:   ['kartoffel', 'gemuese', 'salat', 'nudel', 'brot', 'reis'],
  gefluegel: ['reis', 'kartoffel', 'gemuese', 'salat', 'nudel', 'brot', 'huelsen'],
  lamm:      ['kartoffel', 'reis', 'gemuese', 'huelsen', 'brot'],
  wild:      ['kartoffel', 'nudel', 'gemuese', 'obst'],
  fisch:     ['kartoffel', 'reis', 'gemuese', 'salat', 'brot'],
  meeres:    ['reis', 'nudel', 'brot', 'salat', 'gemuese', 'kartoffel'],
  veggie:    ['reis', 'kartoffel', 'nudel', 'gemuese', 'salat', 'brot', 'huelsen'],
  pasta:     ['gemuese', 'salat', 'brot'],
  teig:      ['salat', 'gemuese'],
  dessert:   ['obst', 'suess']
};
GD.tagNames = { rind: 'Rind', schwein: 'Schwein', gefluegel: 'Geflügel', lamm: 'Lamm', wild: 'Wild', fisch: 'Fisch', meeres: 'Meeresfrüchte',
                veggie: 'Vegetarisch', pasta: 'Pasta & Getreide', teig: 'Teig/Pizza', dessert: 'Süßspeise' };
GD.kindNames = { kartoffel: 'Kartoffel', gemuese: 'Gemüse', salat: 'Salat', brot: 'Brot', nudel: 'Nudeln', reis: 'Reis/Getreide',
                 huelsen: 'Hülsenfrüchte', obst: 'Obst', suess: 'Süßes' };

/* ---------- Küchenrichtungen: typische Saucen & Startrezepte ----------
   Rezept: [Name, Kategorie (H/V/D), Hauptbestandteil, Beilage, Sauce, [Extras]] */
GD.themes = {
  italienisch: { name: 'Italienisch', icon: '🍝', sauces: ['tomate', 'pesto', 'rahm'], recipes: [
    ['Spaghetti Pomodoro', 'H', 'spaghetti', 'salat', 'tomate', ['parmesan']],
    ['Pizza Margherita', 'H', 'pizzateig', 'salat', 'tomate', ['mozzarella']],
    ['Tagliatelle al Pesto', 'H', 'tagliatelle', 'tomaten', 'pesto', ['parmesan']],
    ['Hähnchen-Piccata mit Spaghetti', 'H', 'haehnchenbrust', 'spaghetti', 'tomate', ['parmesan']],
    ['Burrata mit Tomaten', 'V', 'burrata', 'tomaten', 'pesto', []],
    ['Tiramisu', 'D', 'mascarpone', 'vanilleeis', 'schoko', []]] },
  deutsch: { name: 'Deutsch (gutbürgerlich)', icon: '🥨', sauces: ['jus', 'rahm', 'jaeger', 'senf', 'pfeffer'], recipes: [
    ['Jägerschnitzel mit Pommes', 'H', 'schweineschnitzel', 'pommes', 'jaeger', []],
    ['Rinderschmorbraten mit Knödel', 'H', 'rinderschulter', 'knoedel', 'jus', ['speck']],
    ['Bratwurst mit Kartoffeln', 'H', 'bratwurst', 'kartoffeln', 'senf', []],
    ['Käsespätzle', 'H', 'spaetzle', 'salat', 'rahm', ['bergkaese', 'zwiebeln']],
    ['Forelle Müllerin', 'V', 'forelle', 'kartoffeln', 'weisswein', []],
    ['Apfelstrudel', 'D', 'aepfel', 'vanilleeis', 'vanille', []]] },
  chinesisch: { name: 'Chinesisch', icon: '🥡', sauces: ['suesssauer', 'teriyaki', 'curry'], recipes: [
    ['Hähnchen süß-sauer', 'H', 'haehnchenbrust', 'basmati', 'suesssauer', ['paprika']],
    ['Knusprige Ente', 'H', 'entenbrust', 'basmati', 'teriyaki', []],
    ['Rind mit Brokkoli', 'H', 'rinderhuefte', 'basmati', 'teriyaki', ['brokkoli']],
    ['Gebratener Tofu süß-sauer', 'H', 'tofu', 'basmati', 'suesssauer', ['paprika']],
    ['Garnelen-Salat', 'V', 'garnelen', 'salat', 'suesssauer', []],
    ['Gebackene Banane', 'D', 'bananen', 'vanilleeis', 'schoko', []]] },
  japanisch: { name: 'Japanisch', icon: '🍣', sauces: ['teriyaki', 'curry'], recipes: [
    ['Lachs Teriyaki', 'H', 'lachs', 'sushireis', 'teriyaki', []],
    ['Chicken Teriyaki', 'H', 'haehnchenbrust', 'sushireis', 'teriyaki', []],
    ['Ramen Chashu', 'H', 'schweinebauch', 'ramen', 'teriyaki', ['eier']],
    ['Thunfisch-Sashimi', 'H', 'thunfisch', 'sushireis', 'teriyaki', []],
    ['Tempura-Garnelen', 'V', 'garnelen', 'salat', 'teriyaki', []],
    ['Mochi-Eis mit Mango', 'D', 'vanilleeis', 'mango', 'beeren', []]] },
  indisch: { name: 'Indisch', icon: '🍛', sauces: ['curry', 'tzatziki'], recipes: [
    ['Butter Chicken', 'H', 'haehnchenbrust', 'basmati', 'curry', ['butter']],
    ['Lamm-Kofta-Curry', 'H', 'lammhack', 'basmati', 'curry', []],
    ['Halloumi-Spinat-Curry', 'H', 'halloumi', 'basmati', 'curry', ['spinat']],
    ['Chana Masala', 'H', 'kichererbsen', 'basmati', 'curry', []],
    ['Garnelen-Curry', 'V', 'garnelen', 'basmati', 'curry', []],
    ['Mango-Joghurt', 'D', 'joghurt', 'mango', 'beeren', []]] },
  mexikanisch: { name: 'Mexikanisch', icon: '🌮', sauces: ['chimichurri', 'tomate', 'bbq'], recipes: [
    ['Tacos al Pastor', 'H', 'schweinebauch', 'tortilla', 'bbq', ['ananas']],
    ['Chili con Carne', 'H', 'rinderhack', 'brot', 'tomate', ['paprika']],
    ['Fajitas de Pollo', 'H', 'haehnchenbrust', 'tortilla', 'chimichurri', ['paprika']],
    ['Fisch-Tacos', 'H', 'kabeljau', 'tortilla', 'chimichurri', ['avocado']],
    ['Guacamole mit Tortilla', 'V', 'avocado', 'tortilla', 'tomate', []],
    ['Gegrillte Ananas', 'D', 'ananas', 'vanilleeis', 'schoko', []]] },
  griechisch: { name: 'Griechisch', icon: '🫒', sauces: ['tzatziki', 'tomate'], recipes: [
    ['Gyros-Teller', 'H', 'schweinebauch', 'pommes', 'tzatziki', ['zwiebeln']],
    ['Lammkoteletts', 'H', 'lammkarree', 'kartoffeln', 'tzatziki', []],
    ['Bifteki mit Feta', 'H', 'rinderhack', 'kartoffeln', 'tomate', ['feta']],
    ['Calamari fritti', 'H', 'calamari', 'pommes', 'tzatziki', ['zitronen']],
    ['Bauernsalat', 'V', 'salat', 'brot', 'tzatziki', ['feta', 'tomaten']],
    ['Joghurt mit Beeren', 'D', 'joghurt', 'heidelbeeren', 'beeren', []]] },
  tuerkisch: { name: 'Türkisch', icon: '🥙', sauces: ['tzatziki', 'tomate'], recipes: [
    ['Adana Kebap', 'H', 'lammhack', 'couscous', 'tzatziki', ['zwiebeln']],
    ['Döner-Teller', 'H', 'putenbrust', 'pommes', 'tzatziki', ['tomaten']],
    ['Hähnchen-Şiş', 'H', 'haehnchenbrust', 'couscous', 'tomate', ['paprika']],
    ['Köfte mit Reis', 'H', 'rinderhack', 'basmati', 'tomate', []],
    ['Linsen-Teller', 'V', 'linsen', 'brot', 'tomate', []],
    ['Süße Quarkspeise', 'D', 'quark', 'mango', 'beeren', []]] },
  amerikanisch: { name: 'Amerikanisch (Burger & BBQ)', icon: '🍔', sauces: ['bbq', 'pfeffer', 'chimichurri'], recipes: [
    ['Classic Burger', 'H', 'rinderhack', 'pommes', 'bbq', ['bergkaese', 'tomaten']],
    ['BBQ Spare Ribs', 'H', 'spareribs', 'pommes', 'bbq', []],
    ['Ribeye mit Pfeffersauce', 'H', 'entrecote', 'pommes', 'pfeffer', []],
    ['Chicken Wings', 'H', 'haehnchenkeule', 'pommes', 'bbq', []],
    ['Caesar Salad', 'V', 'salat', 'brot', 'senf', ['parmesan', 'speck']],
    ['Cheesecake', 'D', 'quark', 'heidelbeeren', 'beeren', []]] },
  franzoesisch: { name: 'Französisch', icon: '🥐', sauces: ['bearnaise', 'weisswein', 'jus', 'hollandaise'], recipes: [
    ['Entrecôte Béarnaise', 'H', 'entrecote', 'pommes', 'bearnaise', []],
    ['Coq au Vin', 'H', 'haehnchenkeule', 'kartoffeln', 'jus', ['champignons', 'speck']],
    ['Boeuf Bourguignon', 'H', 'rinderschulter', 'kartoffeln', 'jus', ['champignons']],
    ['Lachs in Weißweinsauce', 'H', 'lachs', 'basmati', 'weisswein', []],
    ['Moules Frites', 'V', 'muscheln', 'pommes', 'weisswein', []],
    ['Crème brûlée', 'D', 'mascarpone', 'himbeeren', 'vanille', []]] },
  fastfood: { name: 'Fast Food (Burger, Nuggets & Co.)', icon: '🍟', sauces: ['mayo', 'bbq', 'suesssauer'], recipes: [
    ['Cheeseburger mit Pommes', 'H', 'patty', 'pommes', 'mayo', ['burgerbun', 'cheddar', 'zwiebeln']],
    ['Chicken Nuggets mit Pommes', 'H', 'nuggets', 'pommes', 'suesssauer', []],
    ['Crispy Chicken Wrap', 'H', 'nuggets', 'tortilla', 'mayo', ['salat', 'tomaten']],
    ['Hot Dog', 'H', 'bratwurst', 'burgerbun', 'bbq', ['rotezwiebeln']],
    ['Chicken Wings', 'V', 'haehnchenkeule', 'pommes', 'bbq', []],
    ['Eisbecher mit Schokosauce', 'D', 'vanilleeis', 'bananen', 'schoko', []]] },
  kalt: { name: 'Sandwiches & Kalte Küche', icon: '🥪', sauces: ['mayo', 'pesto', 'senf', 'tzatziki'], recipes: [
    ['Thunfisch-Sandwich', 'H', 'thunfischdose', 'ciabatta', 'mayo', ['zwiebeln', 'tomaten']],
    ['Mozzarella-Tomate-Ciabatta', 'H', 'mozzarella', 'ciabatta', 'pesto', ['tomaten', 'balsamico', 'olivenoel']],
    ['Schafskäse-Wrap', 'H', 'feta', 'tortilla', 'tzatziki', ['rotezwiebeln', 'gurken', 'olivenoel']],
    ['Schinken-Käse-Sandwich', 'H', 'kochschinken', 'ciabatta', 'senf', ['gouda', 'salat']],
    ['Räucherlachs-Sandwich', 'H', 'raeucherlachs', 'ciabatta', 'senf', ['frischkaese', 'rucola']],
    ['Caprese-Salat', 'V', 'mozzarella', 'tomaten', 'pesto', ['balsamico', 'olivenoel']],
    ['Joghurt mit Beeren', 'D', 'joghurt', 'heidelbeeren', 'beeren', []]] }
};

/* =========================================================
   Betriebsarten – bestimmen Ablauf, Preise und Gästeverhalten
   seats: Grundplätze · demand: Nachfrage · priceMul: Preiserwartung
   service: Gäste pro Servicekraft · prep: Zubereitungszeit · stay: Verweildauer
   takeaway: Anteil zum Mitnehmen · strict: Ansprüche · patience: Geduld
   pV/pD: Anteil mit Vorspeise/Dessert · drinks: Getränke pro Gast
   ========================================================= */
const H24 = o => { const a = new Array(24).fill(0); for (const h in o) a[h] = o[h]; return a; };
// Öffnungszeiten-Vorlagen: [offen, von, bis, Pause, Pause von, Pause bis] für So..Sa
const HRS = (rows) => rows.map(r => ({ open: r[0], from: r[1], to: r[2], pause: !!r[3], pFrom: r[4] || '14:30', pTo: r[5] || '17:00' }));
GD.types = {
  restaurant: { name: 'Klassisches Restaurant', icon: '🍽️', desc: 'Bedienung am Tisch, Mittag- und Abendgeschäft. Der Allrounder.',
    seats: 32, demand: 1, priceMul: 1, service: 1, prep: 1, stay: 1, takeaway: 0, strict: 1, patience: 1, pV: 0.35, pD: 0.3, drinks: 1, drinkPrice: 3.9, energy: 1, rent: 1, theme: null,
    curve: null, // Standard-Tagesverlauf (GD.hourCurve)
    hours: HRS([[true, '11:30', '21:00'], [false, '11:30', '22:00', 1], [true, '11:30', '22:00', 1], [true, '11:30', '22:00', 1], [true, '11:30', '22:00', 1], [true, '11:30', '23:00', 1], [true, '11:30', '23:00']]) },
  fine: { name: 'Fine Dining', icon: '🥂', desc: 'Gehobene Küche, wenige Gäste, hohe Preise – und sehr hohe Ansprüche an Küche und Ambiente.',
    seats: 26, demand: 0.42, priceMul: 1.65, basics: 0.9, service: 0.6, prep: 1.4, stay: 1.8, takeaway: 0, strict: 1.2, patience: 1.3, pV: 0.8, pD: 0.7, drinks: 1.7, drinkPrice: 7.5, energy: 1.15, rent: 1.15, theme: 'franzoesisch',
    curve: H24({ 0: 0.03, 12: 0.25, 13: 0.2, 17: 0.1, 18: 0.55, 19: 1, 20: 1, 21: 0.65, 22: 0.25, 23: 0.1 }),
    hours: HRS([[false, '18:00', '23:00'], [false, '18:00', '23:00'], [false, '18:00', '23:00'], [true, '18:00', '23:00'], [true, '18:00', '23:00'], [true, '18:00', '23:30'], [true, '18:00', '23:30']]) },
  bistro: { name: 'Bistro & Café', icon: '☕', desc: 'Vom Frühstück bis zum Feierabend: viele kleine Besuche, Kaffee und Kuchen bringen Umsatz.',
    seats: 30, demand: 0.45, priceMul: 0.85, basics: 0.3, service: 1.15, prep: 0.8, stay: 0.85, takeaway: 0.15, strict: 0.95, patience: 0.9, pV: 0.12, pD: 0.4, drinks: 1.15, drinkPrice: 3.6, energy: 0.9, rent: 0.95, theme: null,
    curve: H24({ 7: 0.15, 8: 0.35, 9: 0.5, 10: 0.5, 11: 0.6, 12: 1, 13: 0.85, 14: 0.6, 15: 0.65, 16: 0.55, 17: 0.45, 18: 0.5, 19: 0.4, 20: 0.25, 21: 0.1 }),
    hours: HRS([[true, '09:00', '17:00'], [true, '08:00', '19:00'], [true, '08:00', '19:00'], [true, '08:00', '19:00'], [true, '08:00', '19:00'], [true, '08:00', '20:00'], [true, '09:00', '20:00']]) },
  fastfood: { name: 'Fast Food', icon: '🍟', desc: 'Bestellen an der Theke, schnelle Küche, viel Laufkundschaft und zum Mitnehmen. Günstige Preise, große Menge.',
    seats: 36, demand: 1.55, priceMul: 0.72, basics: 0.2, dishes: 0.5, service: 2.1, prep: 0.5, stay: 0.45, takeaway: 0.45, strict: 0.95, patience: 0.5, pV: 0.25, pD: 0.2, drinks: 0.8, drinkPrice: 2.9, energy: 1.1, rent: 1, theme: 'fastfood',
    curve: H24({ 0: 0.18, 1: 0.1, 2: 0.05, 10: 0.15, 11: 0.55, 12: 1, 13: 0.85, 14: 0.45, 15: 0.35, 16: 0.4, 17: 0.6, 18: 0.85, 19: 0.8, 20: 0.6, 21: 0.45, 22: 0.35, 23: 0.25 }),
    hours: HRS([[true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '24:00'], [true, '11:00', '24:00']]) },
  kalt: { name: 'Kalte Küche / Sandwichbar', icon: '🥪', desc: 'Sandwiches, Wraps und Salate – kaum Kochen, kleiner Laden, starkes Frühstücks- und Mittagsgeschäft, viel zum Mitnehmen.',
    seats: 16, demand: 1.25, priceMul: 0.62, basics: 0.15, dishes: 0.5, service: 2.5, prep: 0.35, stay: 0.5, takeaway: 0.6, strict: 0.97, patience: 0.5, pV: 0.1, pD: 0.25, drinks: 0.8, drinkPrice: 2.6, energy: 0.55, rent: 0.6, theme: 'kalt',
    curve: H24({ 6: 0.1, 7: 0.45, 8: 0.55, 9: 0.4, 10: 0.35, 11: 0.7, 12: 1, 13: 0.9, 14: 0.45, 15: 0.3, 16: 0.25, 17: 0.2, 18: 0.1 }),
    hours: HRS([[false, '08:00', '14:00'], [true, '07:00', '16:00'], [true, '07:00', '16:00'], [true, '07:00', '16:00'], [true, '07:00', '16:00'], [true, '07:00', '16:00'], [true, '08:00', '14:00']]) },
  imbiss: { name: 'Imbiss & Streetfood', icon: '🌯', desc: 'Kleiner Laden mit Theke und ein paar Stehtischen, fast alles zum Mitnehmen. Niedrige Miete, niedrige Preise, späte Kundschaft.',
    seats: 12, demand: 1.1, priceMul: 0.68, basics: 0.2, dishes: 0.5, service: 2.2, prep: 0.6, stay: 0.45, takeaway: 0.7, strict: 0.92, patience: 0.55, pV: 0.12, pD: 0.08, drinks: 0.8, drinkPrice: 2.7, energy: 0.8, rent: 0.5, theme: 'tuerkisch',
    curve: H24({ 0: 0.3, 1: 0.22, 2: 0.14, 3: 0.06, 11: 0.5, 12: 1, 13: 0.8, 14: 0.4, 15: 0.3, 16: 0.35, 17: 0.55, 18: 0.8, 19: 0.75, 20: 0.6, 21: 0.5, 22: 0.45, 23: 0.35 }),
    hours: HRS([[true, '12:00', '22:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '23:00'], [true, '11:00', '24:00'], [true, '11:00', '24:00']]) }
};

/* ---------- Lieferdienst (Plattform) ---------- */
GD.deliveryFee = 0.30;                                     // Provision der Plattform vom Bruttoumsatz
GD.deliveryShare = { stadt: 0.22, kueste: 0.11, dorf: 0.06 };   // zusätzliche Bestellungen relativ zur Laufkundschaft
GD.deliveryType = { restaurant: 1, fine: 0.15, bistro: 0.6, fastfood: 1.3, kalt: 0.8, imbiss: 1.4 };

GD.maxRecipes = 40;      // gespeicherte Rezepte
GD.maxOnMenu = 16;       // gleichzeitig auf der Karte
GD.catFactor = { H: 1, V: 0.5, D: 0.7 };
GD.catBase = { H: 4.0, V: 2.0, D: 1.5 };   // Grundpreis (Arbeit, Energie, Gedeck) für Gästeerwartung

/* ---------- Schwierigkeitsgrade ---------- */
GD.difficulties = {
  leicht: { name: 'Leicht', money: 120000, desc: 'Großzügiges Startkapital, nachsichtige Gäste, seltener Pech.',
            eventMul: 0.7, guestStrict: 0.85, costMul: 0.95 },
  mittel: { name: 'Mittel', money: 65000,  desc: 'Solides Startkapital. Fehler sind spürbar, aber verkraftbar.',
            eventMul: 1.0, guestStrict: 1.0,  costMul: 1.0 },
  schwer: { name: 'Schwer', money: 30000,  desc: 'Knappes Budget, anspruchsvolle Gäste, häufigere Zwischenfälle.',
            eventMul: 1.35, guestStrict: 1.15, costMul: 1.08 }
};

/* ---------- Standorte ---------- */
GD.locations = {
  stadt: {
    name: 'Stadt', icon: '🏙️',
    rent: 7200, peak: 30, priceTol: 1.15, wageMul: 1.08, ingredientMul: 1.0,
    seasons: [0.82, 0.88, 0.95, 1.0, 1.02, 1.0, 0.95, 0.92, 1.0, 1.02, 1.05, 1.22],
    weekday: [1.05, 0.72, 0.78, 0.88, 0.98, 1.25, 1.35], // So, Mo, ... Sa
    weatherSens: 0.6, competition: 1.0,
    pros: ['Viel Laufkundschaft, auch unter der Woche', 'Gäste zahlen höhere Preise', 'Firmenfeiern & Geschäftsessen'],
    cons: ['Sehr hohe Miete (7.200 €/Monat)', 'Starke Konkurrenz', 'Höhere Löhne']
  },
  dorf: {
    name: 'Dorf', icon: '🏡',
    rent: 1900, peak: 13, priceTol: 0.86, wageMul: 0.95, ingredientMul: 0.97,
    seasons: [0.9, 0.9, 0.95, 1.0, 1.05, 1.05, 1.05, 1.05, 1.0, 1.0, 0.95, 1.15],
    weekday: [1.6, 0.55, 0.65, 0.75, 0.85, 1.2, 1.35],
    weatherSens: 0.8, competition: 0.4,
    pros: ['Sehr niedrige Miete (1.900 €/Monat)', 'Treue Stammgäste – Ruf zählt doppelt', 'Wenig Konkurrenz, Vereinsfeiern & Dorffeste'],
    cons: ['Wenige Gäste unter der Woche', 'Geringe Preisbereitschaft', 'Schlechter Ruf spricht sich schnell herum']
  },
  kueste: {
    name: 'An der Küste', icon: '🏖️',
    rent: 4300, peak: 23, priceTol: 1.05, wageMul: 1.0, ingredientMul: 1.0,
    seasons: [0.42, 0.45, 0.6, 0.85, 1.15, 1.55, 1.9, 1.85, 1.2, 0.75, 0.48, 0.62],
    weekday: [1.2, 0.85, 0.85, 0.9, 0.95, 1.15, 1.3],
    weatherSens: 1.4, competition: 0.7,
    pros: ['Touristenansturm im Sommer', 'Fisch & Meeresfrüchte 30 % günstiger', 'Terrasse lohnt sich besonders'],
    cons: ['Sehr ruhiger Winter', 'Stark wetterabhängig', 'Stürme können Schäden verursachen']
  }
};

/* ---------- Personal ---------- */
GD.roles = {
  koch:     { name: 'Koch/Köchin',   icon: '👨‍🍳', baseWage: 17.5, wageRange: [14.5, 24] },
  kellner:  { name: 'Servicekraft',  icon: '🤵', baseWage: 14.5, wageRange: [13.9, 18] },
  spueler:  { name: 'Spülkraft',     icon: '🧽', baseWage: 13.9, wageRange: [13.9, 15.5] },
  chef:     { name: 'Küchenchef/in',  icon: '🧑‍🍳', baseWage: 23.5, wageRange: [19, 32], desc: 'Kocht mit und führt die Küche: bessere Qualität, schnellere Abläufe, motiviertere Köche.' },
  bar:      { name: 'Barkraft',       icon: '🍸', baseWage: 15.2, wageRange: [13.9, 19], desc: 'Nötig für Cocktails, verkauft mehr Getränke und entlastet den Service.' }
};
GD.vacationDays = 24;      // gesetzlicher Mindesturlaub bei 6-Tage-Woche ≈ 24 Werktage
GD.probationDays = 180;    // Probezeit 6 Monate

/* ---------- Gästetypen ---------- */
GD.segments = {
  paare:     { name: 'Paare',           icon: '💑', sizes: [2, 2, 2, 2, 3, 4], budget: 1.05, veg: .14, vegan: .05, pV: 1.2, pD: 1.2, patience: 1.0, drinks: { wein: 1.6, cocktail: 1.3 } },
  familie:   { name: 'Familien',        icon: '👨‍👩‍👧', sizes: [3, 4, 4, 5, 6], budget: 0.85, veg: .1, vegan: .03, pV: 0.6, pD: 1.5, patience: 0.8, drinks: { soft: 2, bier: .6, wein: .5, cocktail: .2 } },
  business:  { name: 'Geschäftsleute',  icon: '💼', sizes: [1, 1, 2, 2, 3, 4], budget: 1.25, veg: .12, vegan: .04, pV: 1.0, pD: 0.6, patience: 0.75, drinks: { kaffee: 1.8, wein: 1.2, bier: .6 } },
  touristen: { name: 'Touristen',       icon: '📸', sizes: [2, 2, 3, 4, 4], budget: 1.1, veg: .12, vegan: .04, pV: 1.0, pD: 1.1, patience: 1.1, drinks: { bier: 1.4, wein: 1.2 } },
  studis:    { name: 'Studierende',     icon: '🎓', sizes: [1, 2, 2, 3, 4], budget: 0.7, veg: .3, vegan: .12, pV: 0.5, pD: 0.7, patience: 0.9, drinks: { bier: 1.6, cocktail: 1.4, wein: .6, kaffee: 1.2 } },
  senioren:  { name: 'Senioren',        icon: '👵', sizes: [1, 2, 2, 3, 4], budget: 0.95, veg: .08, vegan: .01, pV: 1.1, pD: 1.5, patience: 1.25, drinks: { kaffee: 1.8, wein: 1.1, cocktail: .2, bier: .8 } }
};
GD.segmentMix = {
  stadt:  { paare: .24, familie: .12, business: .24, touristen: .1, studis: .2, senioren: .1 },
  dorf:   { paare: .24, familie: .3, business: .05, touristen: .05, studis: .05, senioren: .31 },
  kueste: { paare: .22, familie: .24, business: .03, touristen: .3, studis: .08, senioren: .13 }
};
GD.segmentType = {
  fine:     { paare: 1.8, business: 1.4, familie: .4, studis: .2 },
  bistro:   { senioren: 1.4, studis: 1.2 },
  fastfood: { studis: 1.8, familie: 1.6, senioren: .4, paare: .7 },
  kalt:     { business: 1.6, studis: 1.4, senioren: .6 },
  imbiss:   { studis: 1.8, senioren: .4, business: .8 }
};

/* ---------- Lieferanten ---------- */
GD.suppliers = {
  grossmarkt: { name: 'Großmarkt (C+C)',       icon: '🏬', price: 1.0,  q: 0,  shelf: 1.0,  demand: 0,    desc: 'Der Standard: solide Ware zu normalen Großhandelspreisen.' },
  discount:   { name: 'Discount-Großhandel',   icon: '🏷️', price: 0.88, q: -5, shelf: 0.85, demand: -0.01, desc: '12 % günstiger, aber spürbar schlechtere Qualität und kürzere Haltbarkeit.' },
  regional:   { name: 'Regionale Erzeuger',    icon: '🚜', price: 1.18, q: 4,  shelf: 1.2,  demand: 0.03, desc: 'Frisch vom Hof: bessere Qualität, hält länger, „regional“ zieht Gäste – besonders im Dorf.' },
  bio:        { name: 'Bio-Großhandel',        icon: '🌱', price: 1.35, q: 6,  shelf: 1.0,  demand: 0.04, desc: 'Bio-zertifiziert: beste Qualität und ein Plus bei Gästen – besonders in der Stadt.' }
};

/* ---------- Einrichtungsstile ---------- */
GD.decor = {
  rustikal:   { name: 'Rustikal',            icon: '🪵', desc: 'Holz, Stein, Kerzenlicht', fits: ['deutsch', 'italienisch', 'griechisch', 'tuerkisch'] },
  modern:     { name: 'Modern & klar',       icon: '⬜', desc: 'Helle Flächen, klare Linien', fits: ['japanisch', 'kalt', 'fastfood', 'franzoesisch'] },
  mediterran: { name: 'Mediterran',          icon: '🫒', desc: 'Terrakotta, Olivenholz, Blau', fits: ['italienisch', 'griechisch', 'tuerkisch', 'franzoesisch'] },
  industrial: { name: 'Industrial-Loft',     icon: '🏭', desc: 'Backstein, Stahl, Glühbirnen', fits: ['amerikanisch', 'fastfood', 'mexikanisch', 'kalt'] },
  asiatisch:  { name: 'Asiatisch',           icon: '🏮', desc: 'Lampions, Bambus, Papierwände', fits: ['chinesisch', 'japanisch', 'indisch'] },
  elegant:    { name: 'Elegant',             icon: '🕯️', desc: 'Weiße Tischdecken, Samt, Kristall', fits: ['franzoesisch', 'italienisch', 'japanisch'], fine: true },
  bunt:       { name: 'Bunt & Streetfood',   icon: '🎨', desc: 'Neon, Graffiti, Lichterketten', fits: ['mexikanisch', 'indisch', 'tuerkisch', 'amerikanisch', 'fastfood'] }
};

/* ---------- Ziele & Meilensteine ---------- */
GD.goals = [
  { id: 'g10',     icon: '👋', name: 'Die ersten Gäste',      desc: '10 Gäste bewirtet',                       check: S => S.stats.guests >= 10 },
  { id: 'g100',    icon: '🍽️', name: 'Gut besucht',           desc: '100 Gäste bewirtet',                      check: S => S.stats.guests >= 100 },
  { id: 'g1000',   icon: '🎉', name: 'Tausend Gäste',          desc: '1.000 Gäste bewirtet',                    check: S => S.stats.guests >= 1000 },
  { id: 'g10000',  icon: '🏟️', name: 'Institution',            desc: '10.000 Gäste bewirtet',                   check: S => S.stats.guests >= 10000 },
  { id: 'rep4',    icon: '⭐', name: 'Beliebt',                desc: 'Ruf ab 4,0 bei mindestens 50 Bewertungen', check: S => S.rep.value >= 4 && S.rep.count >= 50 },
  { id: 'rep45',   icon: '🌟', name: 'Geheimtipp',             desc: 'Ruf ab 4,5 bei mindestens 200 Bewertungen', check: S => S.rep.value >= 4.5 && S.rep.count >= 200 },
  { id: 'day1k',   icon: '💶', name: 'Starker Tag',            desc: 'Ein Tag mit über 1.000 € Gewinn',         check: S => S.history.some(h => h.rev - h.costs > 1000) },
  { id: 'm30',     icon: '📈', name: 'Schwarze Zahlen',        desc: '30 Tage am Stück zusammen im Plus',       check: S => S.history.length >= 30 && S.history.slice(-30).reduce((a, h) => a + h.rev - h.costs, 0) > 0 },
  { id: 'cash100', icon: '🏦', name: 'Polster',                desc: 'Kontostand über 100.000 €',               check: S => S.money >= 100000 },
  { id: 'team8',   icon: '👥', name: 'Echtes Team',            desc: '8 Mitarbeiter gleichzeitig',              check: S => S.staff.length >= 8 },
  { id: 'chef',    icon: '🧑‍🍳', name: 'Küchenchef an Bord',     desc: 'Eine Küchenchefin / einen Küchenchef einstellen', check: S => S.staff.some(s => s.role === 'chef') },
  { id: 'menu12',  icon: '📜', name: 'Große Karte',            desc: '12 Gerichte gleichzeitig auf der Karte',  check: S => S.recipes.filter(r => r.on).length >= 12 },
  { id: 'vegan',   icon: '🌱', name: 'Für alle etwas',         desc: 'Ein veganes und ein vegetarisches Hauptgericht auf der Karte', check: S => Engine.info.dietCoverage().vegan && Engine.info.dietCoverage().veg },
  { id: 'full',    icon: '🔥', name: 'Volles Haus',            desc: 'An einem Tag eine Stunde lang (fast) ausgebucht', check: S => (S.today.fullMin || 0) >= 60 },
  { id: 'social1k', icon: '📱', name: 'Influencer',            desc: '1.000 Follower auf Social Media',         check: S => S.social && S.social.followers >= 1000 },
  { id: 'fair',    icon: '🎪', name: 'Auf dem Fest',           desc: 'Den ersten Stand auf einem Fest betrieben', check: S => (S.fairLog || []).length > 0 },
  { id: 'build10', icon: '🛠️', name: 'Ausgebaut',              desc: '10 Ausbaustufen gekauft',                 check: S => Object.values(S.upgrades).reduce((a, b) => a + b, 0) >= 10 },
  { id: 'debtfree', icon: '🕊️', name: 'Schuldenfrei',          desc: 'Einen Kredit vollständig zurückgezahlt',  check: S => !!S.flags.repaid },
  { id: 'year1',   icon: '🎂', name: 'Ein Jahr',               desc: '365 Spieltage durchgehalten',             check: S => S.time - S.startTime >= 365 * 86400000 }
];
GD.minWage = 13.90;          // gesetzlicher Mindestlohn 2026
GD.employerShare = 0.21;     // Arbeitgeberanteil Sozialversicherung

GD.firstNames = ['Anna','Ben','Clara','David','Elif','Felix','Greta','Hannes','Ida','Jonas','Kemal','Lea','Mia','Noah','Ole','Paula','Quentin','Rosa','Sven','Tara','Uwe','Vera','Wiebke','Yusuf','Zoe','Marco','Giulia','Dimitri','Hiro','Priya','Lukas','Jana','Mehmet','Sophie','Tim','Lina','Erik','Nele','Karim','Svenja','Paul','Emma','Luis','Marie','Finn','Hanna','Can','Ayşe','Pierre','Chen'];
GD.lastNames = ['Müller','Schmidt','Schneider','Fischer','Weber','Meyer','Wagner','Becker','Schulz','Hoffmann','Koch','Richter','Klein','Wolf','Neumann','Schwarz','Braun','Zimmermann','Krüger','Hartmann','Lange','Werner','Krause','Lehmann','Köhler','Yılmaz','Rossi','Papadopoulos','Nguyen','Kaya','Sato','Dubois','Kowalski','Petersen','Jansen','Brandt'];

/* ---------- Verbesserungen ---------- */
GD.upgrades = {
  tische: {
    name: 'Zusätzliche Tische', icon: '🪑', cat: 'Gastraum',
    desc: '+8 Sitzplätze pro Stufe.',
    levels: [2800, 3600, 4800, 6500, 8500, 11000]
  },
  terrasse: {
    name: 'Terrasse', icon: '⛱️', cat: 'Gastraum',
    desc: '+24 Plätze bei schönem Wetter (ab 16 °C, kein Regen). Stufe 2: Markise & Heizstrahler (ab 11 °C, auch bei leichtem Regen).',
    levels: [9500, 7500]
  },
  ambiente: {
    name: 'Einrichtung & Ambiente', icon: '🕯️', cat: 'Gastraum',
    desc: 'Bessere Atmosphäre: höhere Zufriedenheit und Preisbereitschaft (+5 % je Stufe).',
    levels: [4500, 9500, 17000, 30000]
  },
  klima: {
    name: 'Klimaanlage', icon: '❄️', cat: 'Gastraum',
    desc: 'Keine Gästeverluste und Motivationseinbußen bei Hitze.',
    levels: [7800]
  },
  kueche: {
    name: 'Küchenausstattung', icon: '🔥', cat: 'Küche',
    desc: 'Profi-Geräte: +15 % Kochgeschwindigkeit und bessere Qualität je Stufe.',
    levels: [6500, 13500, 24000]
  },
  kuehlraum: {
    name: 'Kühlhaus', icon: '🧊', cat: 'Küche',
    desc: 'Mehr Lagerplatz, Kühlware hält 50 % länger, weniger Ausfälle.',
    levels: [5500, 12000]
  },
  spuelmaschine: {
    name: 'Profi-Spülstraße', icon: '🫧', cat: 'Küche',
    desc: '+60 % Spülleistung je Stufe, Sauberkeit bleibt stabiler.',
    levels: [3800, 8200]
  },
  kasse: {
    name: 'Digitales Kassensystem', icon: '📱', cat: 'Service',
    desc: 'Bestellungen per Tablet: Service arbeitet 25 % schneller.',
    levels: [3200]
  },
  website: {
    name: 'Website & Online-Reservierung', icon: '🌐', cat: 'Service',
    desc: '+8 % Gäste dauerhaft, bessere Sichtbarkeit.',
    levels: [2200]
  }
};

GD.services = {
  reinigung: { name: 'Reinigungsfirma (Abo)', icon: '🧹', monthly: 950,
               desc: 'Nächtliche Grundreinigung: Sauberkeit jeden Morgen auf 100 %.' },
  wartung:   { name: 'Wartungsvertrag Technik', icon: '🔧', monthly: 220,
               desc: 'Defekte an Kühlung & Geräten viel seltener, Reparaturen günstiger.' }
};

/* ---------- Monatliche Fixkosten (zusätzlich zur Miete) ---------- */
GD.fixedMonthly = [
  { name: 'Versicherungen', amount: 190 },
  { name: 'Steuerberatung & Buchhaltung', amount: 380 },
  { name: 'GEMA & Rundfunk', amount: 65 },
  { name: 'Müllentsorgung', amount: 140 },
  { name: 'Telefon & Internet', amount: 55 },
  { name: 'Instandhaltung & Kleinreparaturen', amount: 380 },
  { name: 'Kassensystem & Software-Lizenzen', amount: 69 }
];

/* ---------- Mehrwertsteuer (Gastronomie 2026) ---------- */
GD.vatFood = 0.07;
GD.vatDrinks = 0.19;

/* ---------- Tagesverlauf der Nachfrage (0–23 Uhr) ---------- */
GD.hourCurve = [0.04,0.01,0,0,0,0,0.01,0.04,0.08,0.12,0.22,0.62,1.0,0.82,0.36,0.22,0.26,0.5,0.86,1.0,0.76,0.42,0.2,0.08];

/* ---------- Feiertage (feste Daten, MM-TT) ---------- */
GD.holidays = {
  '01-01': { name: 'Neujahr', mul: 0.9 },
  '02-14': { name: 'Valentinstag', mul: 1.35, eveningOnly: true },
  '05-01': { name: 'Tag der Arbeit', mul: 1.25 },
  '10-03': { name: 'Tag der Deutschen Einheit', mul: 1.2 },
  '10-31': { name: 'Halloween', mul: 1.05, eveningOnly: true },
  '11-01': { name: 'Allerheiligen', mul: 1.05 },
  '11-11': { name: 'Martinstag (Gänsezeit)', mul: 1.1 },
  '12-24': { name: 'Heiligabend', mul: 0.55 },
  '12-25': { name: '1. Weihnachtstag', mul: 1.45 },
  '12-26': { name: '2. Weihnachtstag', mul: 1.4 },
  '12-31': { name: 'Silvester', mul: 1.3, eveningOnly: true }
};

/* ---------- Bewegliche Feiertage & besondere Tage ----------
   Ostern nach der Gaußschen Osterformel; Muttertag = 2. Sonntag im Mai. */
GD.easter = y => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
        g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
        l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mon = Math.floor((h + l - 7 * m + 114) / 31),
        day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mon - 1, day);
};
GD.movableHolidays = [
  { off: -2, name: 'Karfreitag', mul: 0.9 },
  { off: 0, name: 'Ostersonntag', mul: 1.35 },
  { off: 1, name: 'Ostermontag', mul: 1.3 },
  { off: 39, name: 'Christi Himmelfahrt (Vatertag)', mul: 1.3 },
  { off: 49, name: 'Pfingstsonntag', mul: 1.2 },
  { off: 50, name: 'Pfingstmontag', mul: 1.25 },
  { off: 60, name: 'Fronleichnam', mul: 1.1 }
];
GD._holCache = {};
GD.holidayOn = d => {
  const y = d.getFullYear(), key = (d.getMonth() + 1) * 100 + d.getDate();
  if (!GD._holCache[y]) {
    const m = {}, e = GD.easter(y);
    for (const h of GD.movableHolidays) { const x = new Date(y, e.getMonth(), e.getDate() + h.off); m[(x.getMonth() + 1) * 100 + x.getDate()] = h; }
    const may1 = new Date(y, 4, 1), firstSun = 1 + (7 - may1.getDay()) % 7;
    m[500 + firstSun + 7] = { name: 'Muttertag', mul: 1.7 };
    const adv4 = 24 - new Date(y, 11, 24).getDay();
    for (let w = 0; w < 4; w++) { const x = new Date(y, 11, adv4 - 7 * (3 - w)); m[(x.getMonth() + 1) * 100 + x.getDate()] = { name: `${w + 1}. Advent`, mul: 1.12 }; }
    for (const k in GD.holidays) { const [mm, dd] = k.split('-').map(Number); m[mm * 100 + dd] = GD.holidays[k]; }
    GD._holCache[y] = m;
  }
  return GD._holCache[y][key] || null;
};

/* ---------- Wetter-Klimatabelle (Monatsmittel °C, Regenwahrscheinlichkeit) ---------- */
GD.climate = [
  { t: 2,  rain: 0.45 }, { t: 3,  rain: 0.4 }, { t: 7,  rain: 0.4 }, { t: 11, rain: 0.38 },
  { t: 15, rain: 0.38 }, { t: 19, rain: 0.36 }, { t: 21, rain: 0.35 }, { t: 21, rain: 0.34 },
  { t: 17, rain: 0.35 }, { t: 12, rain: 0.4 }, { t: 7,  rain: 0.45 }, { t: 3,  rain: 0.47 }
];

/* ---------- Bewertungstexte ---------- */
GD.reviews = {
  5: ['Absolut fantastisch, wir kommen wieder!', 'Bestes Essen seit Langem.', 'Perfekter Abend, toller Service.', 'Ein echter Geheimtipp!'],
  4: ['Sehr lecker, gerne wieder.', 'Gutes Essen, angenehme Atmosphäre.', 'Hat uns gut gefallen.', 'Solide Küche, freundliches Personal.'],
  3: ['Ganz okay, aber nichts Besonderes.', 'Essen gut, Wartezeit etwas lang.', 'Preis-Leistung geht so.', 'Durchschnittlich.'],
  2: ['Lange gewartet, Essen lauwarm.', 'Für den Preis enttäuschend.', 'Service war überfordert.', 'Leider nicht empfehlenswert.'],
  1: ['Nie wieder!', 'Katastrophe – über eine Stunde gewartet.', 'Unfreundlich und schmutzig.', 'Wir sind ohne Essen gegangen.']
};

/* =========================================================
   Werbung
   ========================================================= */

/* Einwohner im Einzugsgebiet (für Reichweiten-Sättigung) */
GD.population = { stadt: 80000, dorf: 3200, kueste: 26000 };
/* Zielgruppe in Reichweite (Leute, die realistisch zum Essen vorbeikommen würden) */
GD.targetPop = { stadt: 25000, dorf: 3200, kueste: 12000 };

/* ---------- Zeitungswerbung ---------- */
GD.newspaper = {
  names: { stadt: 'Stadt-Anzeiger', dorf: 'Gemeindeblatt', kueste: 'Küstenkurier' },
  priceMul: { stadt: 1.6, dorf: 0.55, kueste: 1.0 },   // Anzeigenpreise je nach Auflage
  reachMul: { stadt: 0.7, dorf: 1.4, kueste: 1.0 },    // Wirkung: im Dorf liest jeder das Blatt
  formats: [
    { k: 'klein',   name: 'Kleinanzeige',  price: 150,  boost: 0.025, days: 7,  emp: 0 },
    { k: 'viertel', name: 'Viertelseite',  price: 520,  boost: 0.06,  days: 10, emp: 1 },
    { k: 'halb',    name: 'Halbe Seite',   price: 980,  boost: 0.095, days: 12, emp: 2 },
    { k: 'ganz',    name: 'Ganze Seite',   price: 1850, boost: 0.14,  days: 14, emp: 3 },
    { k: 'job',     name: 'Stellenanzeige', price: 380, boost: 0.0,   days: 14, emp: 9, job: true }
  ]
};

/* ---------- Social Media ---------- */
GD.social = {
  cpm: { stadt: 8.5, dorf: 7.0, kueste: 6.5 },   // Kosten pro 1.000 bezahlte Einblendungen
  agency: 750,                                   // Social-Media-Agentur pro Monat
  postTypes: [
    'Foto vom neuen Tagesgericht', 'Blick hinter die Kulissen der Küche', 'Team-Vorstellung',
    'Kurzvideo: So entsteht unser Klassiker', 'Gewinnspiel: 2× Essen für zwei', 'Stimmungsbild vom Abend',
    'Rezept-Tipp vom Küchenchef', 'Wochenkarte', 'Gästestimme der Woche', 'Saisonale Zutaten vom Markt'
  ]
};

/* ---------- Event-Stände ---------- */
GD.stands = {
  klein:   { name: 'Kleiner Stand',   desc: 'Tisch, Schirm, 3 m²',                base: 180,  staff: 1, attention: 1,   cap: 140 },
  mittel:  { name: 'Pavillon',        desc: 'Faltpavillon 3×6 m, Theke',          base: 650,  staff: 2, attention: 2.5, cap: 340 },
  gross:   { name: 'Großer Stand',    desc: 'Verkaufswagen mit Sitzbänken',       base: 1600, staff: 3, attention: 5,   cap: 700 },
  premium: { name: 'Premium-Platz',   desc: 'Hauptweg, großes Banner, Bühnennähe', base: 4200, staff: 4, attention: 9,   cap: 1150 }
};

/* Feste & Märkte je Standort (Monate 0–11, Besucher pro Tag, Konkurrenz-Stände) */
GD.fairs = {
  stadt: [
    { name: 'Stadtfest',              icon: '🎡', months: [5, 7, 8],   days: 3, visitors: 40000, comp: 45, perMonth: 0.35 },
    { name: 'Streetfood-Festival',    icon: '🌯', months: [3, 4, 5, 6, 7, 8, 9], days: 2, visitors: 12000, comp: 30, perMonth: 0.5 },
    { name: 'Weinfest',               icon: '🍷', months: [7, 8, 9],   days: 3, visitors: 15000, comp: 25, perMonth: 0.35 },
    { name: 'Frühlingsmarkt',         icon: '🌷', months: [2, 3, 4],   days: 2, visitors: 9000,  comp: 20, perMonth: 0.35 },
    { name: 'Weihnachtsmarkt',        icon: '🎄', months: [10, 11],    days: 3, visitors: 25000, comp: 50, perMonth: 1.6, gap: 6 },
    { name: 'Eiszauber am Rathaus',   icon: '⛸️', months: [0, 1],      days: 3, visitors: 6000,  comp: 15, perMonth: 0.5 },
    { name: 'Karnevalsumzug',         icon: '🎭', months: [1],         days: 1, visitors: 30000, comp: 30, perMonth: 0.9 }
  ],
  dorf: [
    { name: 'Kirmes',                 icon: '🎠', months: [4, 5, 6, 7, 8, 9], days: 3, visitors: 2600, comp: 8, perMonth: 0.25 },
    { name: 'Schützenfest',           icon: '🎯', months: [5, 6, 7],   days: 3, visitors: 1900, comp: 6, perMonth: 0.3 },
    { name: 'Maifest',                icon: '🌳', months: [3, 4],      days: 1, visitors: 1200, comp: 5, perMonth: 0.3 },
    { name: 'Erntedankfest',          icon: '🌾', months: [8, 9],      days: 2, visitors: 1500, comp: 6, perMonth: 0.35 },
    { name: 'Dorf-Weihnachtsmarkt',   icon: '🎄', months: [11],        days: 2, visitors: 1300, comp: 7, perMonth: 1.2, gap: 6 },
    { name: 'Glühweinfest der Feuerwehr', icon: '🔥', months: [0],     days: 1, visitors: 700,  comp: 3, perMonth: 0.6 },
    { name: 'Fastnachtsumzug',        icon: '🎭', months: [1],         days: 1, visitors: 1600, comp: 5, perMonth: 0.8 }
  ],
  kueste: [
    { name: 'Hafenfest',              icon: '⚓', months: [5, 6, 7],   days: 3, visitors: 20000, comp: 35, perMonth: 0.35 },
    { name: 'Strandfest',             icon: '🏐', months: [6, 7],      days: 2, visitors: 12000, comp: 25, perMonth: 0.45 },
    { name: 'Regattawoche',           icon: '⛵', months: [5, 6],      days: 5, visitors: 15000, comp: 30, perMonth: 0.25 },
    { name: 'Fischmarkt',             icon: '🐟', months: [3, 4, 5, 6, 7, 8, 9], days: 1, visitors: 5000, comp: 15, perMonth: 0.8, gap: 6 },
    { name: 'Winterzauber am Hafen',  icon: '❄️', months: [11],        days: 2, visitors: 4000,  comp: 12, perMonth: 1.2, gap: 6 },
    { name: 'Neujahrsschwimmen',      icon: '🥶', months: [0],         days: 1, visitors: 2500,  comp: 8,  perMonth: 0.6 },
    { name: 'Grünkohl- & Fischbrötchenfest', icon: '🥬', months: [0, 1, 2], days: 2, visitors: 1800, comp: 6, perMonth: 0.4 }
  ]
};
