/* =========================================================
   Restaurant Tycoon – Oberfläche
   Rahmen (Kopf, Navigation, Menü), Startbildschirm, Dialoge
   und alle Klicks. Die Seiten selbst stehen in pages.js.
   ========================================================= */
'use strict';

const UI = (() => {
  const { esc, eur, num, pct, pers, hm, relDay, dayName, dur, amt, stars, n, bar, btn, sw, seg, stat, kv, face, weatherIcon, plain } = Kit;
  const I = Engine.info, X = Extras, P = Pages;

  /* ================= Navigation ================= */
  const NAV = {
    restaurant: ['Restaurant', { live: 'Live', zeiten: 'Öffnungszeiten', kalender: 'Kalender', ziele: 'Ziele' }],
    kueche: ['Küche', { karte: 'Speisekarte', rezept: 'Rezepte', getraenke: 'Getränke', lager: 'Lager' }],
    team: ['Team', { team: 'Mitarbeiter', bewerber: 'Bewerbungen', chef: 'Du' }],
    gaeste: ['Gäste', { stimmung: 'Stimmung', stamm: 'Stammgäste', angebote: 'Angebote', werbung: 'Werbung' }],
    geld: ['Geld', { finanzen: 'Übersicht', bank: 'Bank', buch: 'Kassenbuch' }],
    ausbau: ['Ausbau', { raum: 'Räume & Technik', geraete: 'Geräte', stil: 'Einrichtung' }]
  };
  const FIND = [
    ['Preise ändern', 'kueche/karte', 'preis teuer billig gericht'], ['Neues Gericht erstellen', 'kueche/rezept', 'rezept baukasten kochen zutaten'], ['Empfehlung des Tages', 'kueche/karte', 'tagesgericht reste empfehlen'], ['Getränkepreise und Happy Hour', 'kueche/getraenke', 'bier wein kaffee cocktail rabatt'], ['Ware bestellen', 'kueche/lager', 'einkauf express lieferung zutaten nachbestellung'], ['Lieferant wechseln', 'kueche/lager', 'bio regional discount großmarkt'],
    ['Personal einstellen', 'team/bewerber', 'koch kellner bewerbung azubi ausbildung'], ['Löhne und Verträge', 'team/team', 'gehalt lohn vollzeit teilzeit minijob'], ['Urlaub, Prämien, Schulungen', 'team/team', 'motivation stimmung bonus'], ['Überstunden', 'team/team', 'arbeitszeit'], ['Fähigkeiten verbessern', 'team/chef', 'stufe level erfahrung punkte du'],
    ['Öffnungszeiten und Ruhetag', 'restaurant/zeiten', 'geöffnet schließen pause'], ['Veranstaltung planen', 'restaurant/kalender', 'event quiz musik brunch weinabend feier'], ['Reservierungen', 'restaurant/kalender', 'tisch no-show gebühr'], ['Ziele, Rangliste, Auszeichnung', 'restaurant/ziele', 'kapitel belohnung löffel konkurrenz'],
    ['Bewertungen beantworten', 'gaeste/stimmung', 'ruf sterne kritik'], ['Warum kommen wenige Gäste?', 'gaeste/stimmung', 'nachfrage faktoren wetter'], ['Stammgäste', 'gaeste/stamm', 'treue geburtstag'], ['Mittagstisch', 'gaeste/angebote', 'mittag günstig'], ['Lieferdienst', 'gaeste/angebote', 'plattform liefern'], ['Gutscheine und Retter-Tüten', 'gaeste/angebote', 'reste weihnachten'], ['Social Media', 'gaeste/werbung', 'follower posten account'], ['Zeitungsanzeige', 'gaeste/werbung', 'anzeige stelle'], ['Stand auf einem Fest', 'gaeste/werbung', 'markt kirmes'],
    ['Kredit aufnehmen', 'geld/bank', 'geld leihen zinsen schulden'], ['Gewinn und Kosten', 'geld/finanzen', 'umsatz verlust'], ['Steuern', 'geld/buch', 'finanzamt umsatzsteuer'], ['Miete und Fixkosten', 'geld/buch', 'monat'],
    ['Mehr Tische', 'ausbau/raum', 'plätze sitzplätze terrasse'], ['Küche ausbauen', 'ausbau/raum', 'kühlhaus spülmaschine'], ['Reinigungsfirma und Wartung', 'ausbau/raum', 'sauberkeit vertrag'], ['Geräte kaufen', 'ausbau/geraete', 'steinofen grill kaffeemaschine kamin'], ['Einrichtungsstil und Deko', 'ausbau/stil', 'ambiente weihnachten saison'], ['Tischplan', 'ausbau/stil', 'zweiertisch vierertisch umstellen']
  ];
  const path = () => st.g + '/' + (st.p[st.g] || Object.keys(NAV[st.g][1])[0]);
  function go(to, silent) {
    const [g, p] = String(to).split('/'); if (!NAV[g]) return; const o = Object.keys(NAV), from = path(), a = o.indexOf(st.g), b = o.indexOf(g), T = Object.keys(NAV[g][1]), q = p && NAV[g][1][p] ? p : st.p[g] || T[0];
    st.dir = a !== b ? (b > a ? 'r' : 'l') : T.indexOf(q) >= T.indexOf(st.p[g] || T[0]) ? 'r' : 'l'; st.g = g; st.p[g] = q; st.menu = false; st.sheet = null; st.sel = null; Scene.select(null);
    if (path() !== from) { if (!silent) push('page'); try { window.scrollTo(0, 0); } catch (e) { /* egal */ } }
  }
  /* Zurück-Taste auf dem Handy: schließt erst Blätter, dann geht es zur vorigen Seite.
     Die Scrollposition verwaltet das Spiel selbst: „Zurück“ findet die alte Stelle wieder, nach dem Neuladen geht es oben los. */
  let depth = 0;
  try { history.scrollRestoration = 'manual'; history.replaceState(null, ''); } catch (e) { /* egal */ }
  function push(kind) { try { history.replaceState({ ...history.state, y: Math.round(window.scrollY) }, ''); history.pushState({ rt: ++depth, kind, path: path() }, ''); } catch (e) { /* in manchen Umgebungen gesperrt */ } }
  function closeTop() {
    if (st.ask) st.ask = null; else if (st.syncOpen) st.syncOpen = false; else if (st.importOpen) st.importOpen = false; else if (st.inbox) { Engine.actions.snooze(st.inbox); st.inbox = false; } else if (st.styleOpen) st.styleOpen = false; else if (st.party) st.party = null; else if (st.offline) st.offline = null; else if (st.sheet) st.sheet = null; else if (st.menu) st.menu = false; else return false;
    return true;
  }
  function onPop(e) {
    if (closeTop()) { render(); return; }
    const s = e.state || {}, from = path(); if (s.path) go(s.path, true); else if (Engine.S) go('restaurant/live', true);
    render(); if (s.y && path() !== from) try { window.scrollTo(0, s.y); } catch (x) { /* egal */ }
  }
  const openSheet = (k, id) => { st.sheet = { k, id }; push('sheet'); };

  /* ================= Meldungen ================= */
  let tid = 0;
  function toast(msg, bad, extra) { const t = { id: ++tid, msg, bad, extra }; st.toasts = st.toasts.slice(-2).concat(t); setTimeout(() => { st.toasts = st.toasts.filter(x => x !== t); overlays(); }, extra ? 6000 : 3400); }
  const ask = (text, fn, yes, title) => { st.ask = { text, fn, yes: yes || 'Ja', title: title || 'Bist du sicher?' }; };

  /* ================= Gestaltung: Akzentfarbe, Hell/Dunkel ================= */
  const LOGOS = ['🍝', '🍕', '🥨', '🍔', '🍣', '🥡', '🍛', '🌮', '🥙', '🫒', '🥐', '🥪', '☕', '🍟', '🥂', '🍷', '🍺', '🦞', '🐟', '🥩', '🌿', '🔥', '⭐', '🏠'];
  const ACCENTS = { safran: ['Safran', '#f2a93b'], tomate: ['Tomate', '#f0694c'], basilikum: ['Basilikum', '#7cc98a'], meer: ['Meer', '#62b0e4'], pflaume: ['Pflaume', '#c094ea'], rose: ['Rosé', '#f093b6'], senf: ['Senf', '#dcc650'] };
  const accent = () => { const S = Engine.S; return ((S && S.style && ACCENTS[S.style.accent]) || ACCENTS.safran)[1]; };
  const logo = () => { const S = Engine.S; return (S.style && S.style.logo) || GD.themes[S.theme].icon; };
  let styleSig = '';
  function applyStyle() {
    const S = Engine.S, li = !!(S && S.style && S.style.light), a = accent(), sig = a + li + st.motion; if (sig === styleSig) return; styleSig = sig;
    const r = document.documentElement; r.classList.toggle('light', li); r.classList.toggle('calm', !st.motion); r.style.setProperty('--accent', a); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', li ? '#dfe9e2' : '#0f2622');
  }
  function motionPref() { let v = null; try { v = localStorage.getItem('restaurantTycoon.motion'); } catch (e) { /* egal */ } st.motion = v !== null ? v === '1' : !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ================= Kopf ================= */
  function headHtml() {
    const S = Engine.S, t = S.time + (S.acc || 0), d = new Date(t), open = I.isOpen(S.time), nc = I.nextChange(S.time), w = S.weather || { cond: 'heiter', temp: 0 }, pc = S.pending.length, night = d.getHours() < 7 || d.getHours() >= 19;
    return `<div class="hd"><button class="hlogo" data-act="style-open" aria-label="Restaurant gestalten">${logo()}</button>
      <button class="sign ${open ? '' : 'zu'}" data-act="go" data-k="restaurant/zeiten" aria-label="${open ? 'Geöffnet' : 'Geschlossen'}, Öffnungszeiten ansehen"><span class="sf a">Geöffnet</span><span class="sf b">Geschlossen</span></button>
      <div class="hclock"><b>${hm(t)}<i>:${String(d.getSeconds()).padStart(2, '0')}</i></b><small>${nc ? `${open ? 'schließt' : 'öffnet'} ${relDay(nc).replace('heute ', '')}` : 'keine Zeiten'}</small></div>
      <div class="hwx">${weatherIcon(w.cond, night)}<div><b>${w.temp}°</b><small>${U.dayShort[d.getDay()]}, ${d.getDate()}. ${U.monthNames[d.getMonth()].slice(0, 3)}</small></div></div><span class="grow"></span>
      <button class="hnum" data-act="go" data-k="geld/finanzen"><small>Kasse</small>${n(S.money, 'eur', S.money < 0 ? 'neg-t' : '')}</button>
      <button class="hnum rep" data-act="go" data-k="gaeste/stimmung"><small>Ruf</small><span>${stars(S.rep.value)}${n(S.rep.value, 'n1')}</span></button>
      <button class="hnum lvl" data-act="go" data-k="team/chef"><small>Stufe</small><span class="ring" style="--p:${(S.boss.xp / X.need(S.boss.lvl) * 100).toFixed(0)}%">${S.boss.lvl}</span></button>
      <button class="hic ${pc ? 'has' : ''}" data-act="inbox" aria-label="${pc} offene Entscheidungen">${ic('glocke')}${pc ? `<em data-key="pc${pc}">${pc}</em>` : ''}</button><button class="hic" data-act="menu" aria-label="Menü" aria-expanded="${st.menu}">${ic('menue')}</button></div>`;
  }
  function badges() {
    const S = Engine.S, T = P.todos(), b = {}, G = { restaurant: 0, kueche: 0, team: 0, gaeste: 0, geld: 0, ausbau: 0 };
    for (const x of T) { if (x.sev !== 'bad' && x.sev !== 'warn') continue; const m = /data-k="(\w+)\//.exec(x.b || ''); const g = m ? m[1] : /fix-stock/.test(x.b) ? 'kueche' : null; if (g && G[g] !== undefined) G[g]++; } b.g = G; b.new = S.applicants.filter(a => (st.seenAp || (st.seenAp = {})) && !st.seenAp[a.id]).length; return b;
  }
  function navHtml() {
    const S = Engine.S, B = badges(), hl = tutHl(); return `<div class="brand"><button class="hlogo" data-act="style-open" aria-label="Restaurant gestalten">${logo()}</button><div><b>${esc(S.name)}</b><small>${GD.locations[S.location].name}, Tag ${Math.max(1, Math.floor((S.time - S.startTime) / U.DAY) + 1)}</small></div></div>
      <div class="nav-in" data-ind>${Object.entries(NAV).map(([k, [l]]) => `<button class="${st.g === k ? 'on' : ''} ${hl === k ? 'tut-hl' : ''}" data-act="go" data-k="${k}" ${st.g === k ? 'aria-current="page"' : ''}>${ic(k)}<span>${l}</span>${B.g[k] ? `<em data-key="b">${B.g[k]}</em>` : ''}</button>`).join('')}</div>`;
  }
  const subHtml = () => { const cur = path().split('/')[1], hl = tutHl(); return `<div class="sub-in" data-ind data-key="sub-${st.g}">${Object.entries(NAV[st.g][1]).map(([k, l]) => `<button class="${cur === k ? 'on' : ''} ${hl === st.g + '/' + k ? 'tut-hl' : ''}" data-act="go" data-k="${st.g}/${k}" ${cur === k ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</div>`; };
  function menuHtml() {
    const S = Engine.S, q = st.find.trim(), L = q ? FIND.filter(f => Rezept.matchQ(f[0] + ' ' + f[2] + ' ' + f[1], q)).slice(0, 7) : [];
    return `<div class="scrim" data-act="menu-close" data-key="mscrim" data-exit></div><aside class="drawer" data-key="drawer" data-exit role="dialog" aria-label="Menü"><header><h2>Menü</h2><button class="xb" data-act="menu-close" aria-label="Menü schließen">${ic('kreuz')}</button></header>
      <div class="search">${ic('suche')}<input type="search" data-act="find" value="${esc(st.find)}" placeholder="Wo finde ich …?" aria-label="Bereich suchen"></div>${q ? `<div class="finds">${L.map(f => `<button data-act="go" data-k="${f[1]}">${ic(f[1].split('/')[0])}<span>${f[0]}</span></button>`).join('') || '<p class="hint">Dazu gibt es nichts. Probier ein anderes Wort.</p>'}</div>` : ''}
      <div class="mlist"><button data-act="style-open">${ic('rolle')}<span>Restaurant gestalten</span></button><button data-act="sync-open">${ic('sync')}<span>Geräte-Sync</span>${Cloud.on ? '<em class="tag ok">aktiv</em>' : ''}</button><button data-act="export">${ic('sichern')}<span>Spielstand sichern</span></button><button data-act="import-open">${ic('laden')}<span>Spielstand laden</span></button><button data-act="tut-restart">${ic('azubi')}<span>Einführung starten</span></button></div>
      <div class="mlist set"><label><span>Animationen</span>${sw('motion', st.motion, 'Animationen')}</label><label><span>Heller Modus</span>${sw('light', !!(S.style && S.style.light), 'Heller Modus')}</label><label><span>Weiterlaufen, wenn das Spiel zu ist<small>Bis zu 7 Tage. Ausgeschaltet macht das Restaurant so lange Pause.</small></span>${sw('offline-toggle', S.offlineOn !== false, 'Offline weiterlaufen')}</label></div>
      <button class="btn dng" data-act="newgame">${ic('loeschen')}<span>Neues Spiel</span></button><p class="hint">Version 6. Das Spiel läuft in Echtzeit.</p></aside>`;
  }

  /* ================= Start: in vier Schritten zum eigenen Restaurant ================= */
  function setupHtml() {
    const s = st.setup, T = GD.types[s.type], preview = `<div class="stage intro" data-key="stage"><div class="stage-c" data-static data-key="stagec"><canvas id="scene" role="img" aria-label="Vorschau deines Restaurants"></canvas></div></div>`;
    const steps = ['Betrieb', 'Küche', 'Ort', 'Name'], top = `<ol class="steps">${steps.map((x, i) => `<li class="${s.step === i + 1 ? 'on' : s.step > i + 1 ? 'done' : ''}">${x}</li>`).join('')}</ol>`, foot = (back, next) => `<div class="acts end">${back ? btn('setup-back', 'Zurück') : ''}${next}</div>`;
    let b;
    if (s.step === 0) b = `<div class="set-in" data-key="s0"><h1>Willkommen zurück</h1><p>Dein Restaurant wartet schon auf dich.</p><div class="acts">${btn('continue', 'Weiterspielen', { cls: 'pri big' })}${btn('setup-new', 'Neues Restaurant', { cls: 'big' })}</div><button class="link" data-act="sync-open">Spielstand von einem anderen Gerät laden</button></div>`;
    else if (s.step === 1) b = `<div class="set-in" data-key="s1">${top}<h1>Was möchtest du eröffnen?</h1><div class="opts">${Object.entries(GD.types).map(([k, t]) => `<button class="opt ${s.type === k ? 'on' : ''}" data-act="set-type" data-k="${k}"><span class="em">${t.icon}</span><b>${t.name}</b><small>${t.desc}</small></button>`).join('')}</div>${foot(0, btn('setup-next', 'Weiter', { cls: 'pri big' }))}<button class="link" data-act="sync-open">Schon gespielt? Spielstand von einem anderen Gerät laden</button></div>`;
    else if (s.step === 2) b = `<div class="set-in" data-key="s2">${top}<h1>Welche Küche soll es sein?</h1><div class="opts small">${Object.entries(GD.themes).map(([k, t]) => `<button class="opt ${s.theme === k ? 'on' : ''}" data-act="set-theme" data-k="${k}"><span class="em">${t.icon}</span><b>${t.name.replace(/ \(.*/, '')}</b><small>${t.recipes.slice(0, 2).map(r => r[0]).join(', ')}</small></button>`).join('')}</div>${foot(1, btn('setup-next', 'Weiter', { cls: 'pri big' }))}</div>`;
    else if (s.step === 3) b = `<div class="set-in" data-key="s3">${top}<h1>Wo eröffnest du?</h1><div class="opts three">${Object.entries(GD.locations).map(([k, l]) => `<button class="opt ${s.location === k ? 'on' : ''}" data-act="set-loc" data-k="${k}"><span class="em">${l.icon}</span><b>${l.name}</b><small>Miete ${eur(l.rent * T.rent, 0)} im Monat</small><ul class="pc">${l.pros.map(p => `<li class="ok">${ic('plus')}${p.replace(/ \(.*/, '')}</li>`).join('')}${l.cons.slice(0, 2).map(p => `<li class="bad">${ic('minus')}${p.replace(/ \(.*/, '')}</li>`).join('')}</ul></button>`).join('')}</div>${foot(1, btn('setup-next', 'Weiter', { cls: 'pri big', off: !s.location }))}</div>`;
    else b = `<div class="set-in" data-key="s4">${top}<h1>Wie soll es heißen?</h1><input id="setup-name" class="big" type="text" maxlength="40" placeholder="zum Beispiel Trattoria Sole" value="${esc(s.name)}" data-act="set-name" aria-label="Name des Restaurants"><h2>Wie schwer soll es sein?</h2><div class="opts three">${Object.entries(GD.difficulties).map(([k, d]) => `<button class="opt ${s.difficulty === k ? 'on' : ''}" data-act="set-diff" data-k="${k}"><b>${d.name}</b><small>${eur(d.money, 0)} Startgeld. ${d.desc}</small></button>`).join('')}</div>${foot(1, btn('setup-go', 'Restaurant eröffnen', { cls: 'pri big' }))}</div>`;
    return `<div class="setup"><div class="wordmark">Restaurant <span>Tycoon</span></div>${preview}${b}</div>`;
  }

  /* ================= Einführung ================= */
  const TUT = [
    { t: 'Willkommen, Chef!', x: 'Dein Restaurant läuft in Echtzeit, auch wenn du nicht hinschaust. In einer Minute kennst du die wichtigsten Stellen.' },
    { to: 'restaurant/live', hl: 'restaurant', t: 'Das ist dein Laden', x: 'Hier siehst du live, was passiert: Gäste, Küche, Personal. Tippe auf einen Tisch, um mehr zu erfahren. Darunter steht, was gerade zu tun ist.' },
    { to: 'team/bewerber', hl: 'team', t: 'Zuerst brauchst du ein Team', x: 'Mit „Alle einstellen“ hast du sofort ein passendes Startteam. Oder du suchst dir die Leute einzeln aus.', ok: S => S.staff.some(s => s.role === 'koch') && S.staff.some(s => s.role === 'kellner'), y: 'Küche und Service sind besetzt.', no: 'Noch fehlt jemand in Küche oder Service.' },
    { to: 'kueche/karte', hl: 'kueche', t: 'Deine Speisekarte', x: 'Tippe auf ein Gericht, um den Preis zu ändern. Unter „Rezepte“ erfindest du eigene Gerichte. Das Lager füllt sich jeden Abend von selbst auf.' },
    { to: 'gaeste/stimmung', hl: 'gaeste', t: 'Was Gäste denken', x: 'Hier liest du Bewertungen und siehst, warum Gäste kommen oder wegbleiben. Unter „Angebote“ und „Werbung“ holst du mehr davon.' },
    { to: 'ausbau/raum', hl: 'ausbau', t: 'Später wird ausgebaut', x: 'Mehr Tische, eine Terrasse, ein Steinofen: Alles, was du kaufst, taucht sofort in deinem Restaurant auf.' },
    { to: 'restaurant/live', hl: 'restaurant', t: 'Los geht’s!', x: 'Wird es eng, pack mit an: „Mitkochen“ oder „Bedienen“ hilft sofort. Im Menü oben rechts findest du alles über die Suche. Viel Erfolg!' }
  ];
  const tutOn = () => { const S = Engine.S; return S && S.tutorial && !S.tutorial.done; };
  const tutHl = () => (tutOn() ? (TUT[Math.min(TUT.length - 1, Engine.S.tutorial.step)] || {}).hl : null);
  function tutHtml() {
    if (!tutOn()) return ''; const S = Engine.S, i = Math.min(TUT.length - 1, S.tutorial.step), T = TUT[i], ok = T.ok && T.ok(S);
    return `<div class="tut" data-key="tut" data-exit role="dialog" aria-label="Einführung"><div class="tp">${TUT.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><h2>${T.t}</h2><p>${T.x}</p>${T.ok ? `<p class="tag ${ok ? 'ok' : 'mid'}">${ok ? T.y : T.no}</p>` : ''}<div class="acts">${i < TUT.length - 1 ? `<button class="link" data-act="tut-skip">Überspringen</button>` : ''}<span class="grow"></span>${i ? btn('tut-prev', 'Zurück') : ''}${btn('tut-next', i === TUT.length - 1 ? 'Loslegen' : 'Weiter', { cls: 'pri' })}</div></div>`;
  }
  function tutGo(i) { const S = Engine.S; if (i < 0) return; if (i >= TUT.length) { S.tutorial.done = true; return; } S.tutorial.step = i; if (TUT[i].to) go(TUT[i].to); }

  /* ================= Neuigkeiten für bestehende Spielstände ================= */
  const NEU = [
    ['restaurant', 'Live-Blick ins Restaurant', 'Tippe auf einen Tisch, dann siehst du, wer dort sitzt und worauf die Gäste warten.'],
    ['haube', 'Selbst mit anpacken', 'Mitkochen, bedienen, spülen, putzen oder Gäste begrüßen, wenn es eng wird.'],
    ['konfetti', 'Kalender mit Veranstaltungen', 'Quizabend, Live-Musik, Brunch und mehr, dazu Feiertage und Reservierungen.'],
    ['herz', 'Stammgäste und Bewertungen', 'Gäste kommen wieder, haben ein Lieblingsgericht und freuen sich über Antworten.'],
    ['pizza', 'Geräte, Deko, Ausbildung', 'Vom Steinofen bis zum Weihnachtsschmuck. Azubis lernen bei deinen Fachkräften.'],
    ['pokal', 'Ziele, Rangliste, Genussführer', 'Fünf Kapitel mit Belohnungen und bis zu drei Goldene Löffel.']
  ];

  /* ================= Dialoge und Blätter ================= */
  const EV = { fridge: 'frost', deal: 'etikett', group: 'gruppe', raise: 'geld', blogger: 'handy', vacreq: 'urlaub', noise: 'stumm', haar: 'teller', sponsor: 'handschlag', baustelle: 'schild', film: 'film', falsch: 'kiste', geldbeutel: 'geld', streit: 'team', teamgeb: 'geschenk', abwerben: 'einstellen', strom: 'strom', brauerei: 'bier', promi: 'stern', kita: 'kind', defekt: 'werkzeug', allergie: 'warnung' };
  const dialog = (key, inner, o = {}) => `<div class="modal ${o.cls || ''}" data-key="m-${key}" data-exit ${o.close ? `data-act="${o.close}" data-self` : ''}><div class="dlg" role="dialog" aria-modal="true">${inner}</div></div>`;
  function modalHtml() {
    const S = Engine.S; if (st.ask) return dialog('ask', `<h2>${esc(st.ask.title)}</h2><p>${esc(st.ask.text)}</p><div class="acts end">${btn('ask-no', 'Abbrechen')}${btn('ask-yes', esc(st.ask.yes), { cls: 'pri' })}</div>`, { close: 'ask-no' });
    if (st.syncOpen) return syncHtml(); if (!S) return '';
    if (st.importOpen) return dialog('imp', `<h2>Spielstand laden</h2><p>Füge einen gesicherten Spielstand ein oder wähle die Datei aus.</p><textarea id="import-text" rows="5" placeholder="Spielstand hier einfügen" aria-label="Spielstand"></textarea><div class="acts end wrap">${btn('import-close', 'Abbrechen')}${btn('import-file', 'Datei wählen')}${btn('import-paste', 'Laden', { cls: 'pri' })}</div>`, { close: 'import-close' });
    if (S.over) return dialog('over', `<div class="dico bad">${ic('alarm')}</div><h2>Das Restaurant ist pleite</h2><p>${esc(S.over.reason)}</p><p>${esc(S.name)} hat ${Math.floor((S.over.t - S.startTime) / U.DAY)} Tage durchgehalten und ${num(S.stats.guests)} Gäste bewirtet.</p>${btn('newgame-force', 'Neues Restaurant gründen', { cls: 'pri full' })}`);
    const p = st.inbox ? S.pending.find(x => x.id === st.inbox) || S.pending[0] : S.pending.find(x => !x.seen && !tutOn() && S.flags.v6); if (!p && st.inbox) st.inbox = false;
    if (p) return dialog('p' + p.id, `<div class="dico">${ic(EV[Events.kind(p)] || 'glocke')}</div><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p><div class="choices">${p.choices.map(c => `<button class="btn" data-act="decide" data-id="${p.id}" data-k="${c.k}"><span>${esc(c.label)}</span></button>`).join('')}</div><p class="hint">Ohne Antwort bis ${relDay(p.deadline)} Uhr gilt: „${esc((p.choices.find(c => c.k === p.def) || {}).label || '')}“. <button class="link" data-act="snooze" data-id="${p.id}">Später entscheiden</button></p>`);
    if (st.styleOpen) return styleHtml();
    if (st.party) return dialog('party', `<div class="dico gold">${ic(st.party.i)}</div><h2>${esc(st.party.t)}</h2><p>${esc(st.party.x)}</p>${btn('party-ok', 'Wunderbar', { cls: 'pri full' })}`, { cls: 'gold' });
    if (S.yearReport && !S.yearReport.seen) { const Y = S.yearReport; return dialog('year', `<div class="dico gold">${ic('konfetti')}</div><h2>Dein Jahr ${Y.y}</h2><div class="stats three">${stat('Gäste', num(Y.guests))}${stat('Umsatz', eur(Y.rev, 0))}${stat('Gewinn', eur(Y.profit, 0), '', Y.profit < 0 ? 'neg' : 'pos')}</div>${kv('Einkommensteuer', eur(Y.est, 0))}${kv('Gewerbesteuer', eur(Y.gew - Y.credit, 0))}${kv('Abgebucht', eur(Y.tax, 0), 'sum')}<p class="hint">Dein Team hat wieder ${GD.vacationDays} Urlaubstage.</p>${btn('year-ok', 'Auf ins neue Jahr', { cls: 'pri full' })}`); }
    if (st.offline) { const o = st.offline, E = o.events.map(e => (typeof e === 'string' ? { type: 'info', text: e } : e)), big = E.filter(e => e.type === 'bad' || e.type === 'good').slice(-7).reverse(); return dialog('off', `<h2>Willkommen zurück</h2><p>${o.minutes < 100 ? `In den letzten ${Math.round(o.minutes)} Minuten` : o.minutes < 2880 ? `In den letzten ${Math.round(o.minutes / 60)} Stunden` : `In den letzten ${Math.round(o.minutes / 1440)} Tagen`} lief dein Restaurant ohne dich weiter.${o.capped ? ' Alles über 7 Tage hinaus war Betriebspause.' : ''}</p><div class="stats three">${stat('Gäste', n(o.guests))}${stat('Konto', Math.abs(o.money) < 1 ? '±0 €' : (o.money > 0 ? '+' : '') + eur(o.money, 0), '', o.money < -1 ? 'neg' : o.money > 1 ? 'pos' : '')}${stat('Ruf', Kit.signed(o.rep, 2), 'Sterne')}</div>${big.length ? `<ul class="feed">${big.map((e, i) => `<li class="${e.type}" data-key="o${i}">${ic(e.type === 'bad' ? 'warnung' : 'haken')}<span>${esc(plain(e.text))}</span></li>`).join('')}</ul>` : '<p class="hint">Nichts Besonderes passiert.</p>'}${btn('close-offline', 'Weiter', { cls: 'pri full' })}`); }
    if (!S.flags.v6) return dialog('neu', `<h2>Dein Restaurant wurde renoviert</h2><p>Dein Spielstand läuft einfach weiter. Alles ist neu sortiert, und es gibt einiges zu entdecken:</p><ul class="news6">${NEU.map(x => `<li>${ic(x[0])}<div><b>${x[1]}</b><small>${x[2]}</small></div></li>`).join('')}</ul><div class="acts end">${btn('neu-tour', 'Kurzer Rundgang')}${btn('neu-ok', 'Loslegen', { cls: 'pri' })}</div>`);
    return '';
  }
  function sheetHtml() {
    const f = st.sheet && P.SHEETS[st.sheet.k], d = f && f(st.sheet.id); if (!d) { if (st.sheet) st.sheet = null; return ''; }
    return `<div class="scrim" data-act="sheet-close" data-key="sscrim" data-exit></div><aside class="sheet ${d.cls || ''}" data-key="sheet-${st.sheet.k}" data-exit role="dialog" aria-label="${esc(d.title.replace(/<[^>]+>/g, ''))}"><header>${d.face || ''}<div class="grow"><h2>${d.title}</h2>${d.sub ? `<p>${d.sub}</p>` : ''}</div><button class="xb" data-act="sheet-close" aria-label="Schließen">${ic('kreuz')}</button></header><div class="sheet-b">${d.body}</div></aside>`;
  }
  function styleHtml() {
    const S = Engine.S, y = S.style || {}, cur = y.logo || GD.themes[S.theme].icon, a = y.accent || 'safran';
    return dialog('style', `<h2>Restaurant gestalten</h2><label class="fld"><span>Name</span><input type="text" id="style-name" maxlength="40" value="${esc(S.name)}" data-keep></label><h3>Logo</h3><div class="logos">${LOGOS.map(l => `<button class="${cur === l ? 'on' : ''}" data-act="style-logo" data-k="${l}" aria-label="Logo ${l}">${l}</button>`).join('')}</div><h3>Farbe</h3><div class="accs">${Object.entries(ACCENTS).map(([k, [nm, c]]) => `<button class="${a === k ? 'on' : ''}" data-act="style-accent" data-k="${k}" style="--c:${c}"><i></i>${nm}</button>`).join('')}</div><p class="hint">Einrichtungsstil, Deko und Tische findest du unter Ausbau, Einrichtung.</p><div class="acts end">${btn('style-close', 'Fertig', { cls: 'pri' })}</div>`, { close: 'style-close' });
  }
  const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'gerade eben' : s < 3600 ? `vor ${Math.floor(s / 60)} Min.` : `vor ${Math.floor(s / 3600)} Std.`; };
  function syncHtml() {
    const c = Cloud.status, S = Engine.S;
    if (Cloud.on) return dialog('sync', `<h2>Geräte-Sync ist aktiv</h2><p>Gib diesen Code auf dem anderen Gerät ein:</p><div class="code">${esc(Cloud.pretty)}</div><p class="${c.error ? 'bad-t' : 'ok-t'}">${c.error ? (c.error === 'offline' ? 'Kein Internet. Der Abgleich wird nachgeholt.' : 'Abgleich fehlgeschlagen, es wird erneut versucht.') : c.lastOk ? `Abgeglichen ${ago(c.lastOk)}` : 'Noch nicht abgeglichen'}</p><p class="hint">Der Code ist wie ein Passwort: Wer ihn kennt, kann deinen Spielstand laden und ändern.</p><div class="acts end wrap">${btn('sync-off', 'Sync beenden', { cls: 'dng' })}${btn('sync-copy', 'Code kopieren', { i: 'kopie' })}${btn('sync-close', 'Schließen', { cls: 'pri' })}</div>`, { close: 'sync-close' });
    return dialog('sync', `<h2>Geräte-Sync</h2><p>Spiele auf Handy, Tablet oder PC weiter. Du brauchst nur einen Code, keine Anmeldung.</p>${S ? btn('sync-create', c.busy ? 'Wird eingerichtet' : 'Code für dieses Restaurant erstellen', { cls: 'pri full', off: c.busy }) : ''}<h3>Code von einem anderen Gerät</h3><div class="frow"><input id="sync-code" type="text" maxlength="11" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC-DEF-GHJ" data-keep aria-label="Sync-Code">${btn('sync-join', c.busy ? 'Lädt' : 'Verbinden', { off: c.busy, cls: S ? '' : 'pri' })}</div>${S ? '<p class="hint">Der Spielstand auf diesem Gerät wird dabei ersetzt.</p>' : ''}<div class="acts end">${btn('sync-close', 'Schließen')}</div>`, { close: 'sync-close' });
  }
  const toastHtml = () => `<div class="toasts" aria-live="polite">${st.toasts.map(t => `<div class="toast ${t.bad ? 'bad' : ''}" data-key="t${t.id}" data-exit>${ic(t.bad ? 'warnung' : 'haken')}<span>${esc(t.msg)}</span>${t.extra || ''}</div>`).join('')}</div>`;

  /* ================= Zeichnen ================= */
  let root = null, R = {}, lastMain = 0, lastPath = '';
  function frame() {
    if (!root) root = document.getElementById('app'); const mode = Engine.S ? 'game' : 'setup'; if (R.mode === mode) return;
    root.innerHTML = mode === 'game' ? '<header id="hd"></header><nav id="nv" aria-label="Bereiche"></nav><main id="main"><div id="sub"></div><div id="pg"></div></main><div id="tu"></div><div id="ov"></div>' : '<div id="pg" class="pg-setup"></div><div id="ov"></div>'; root.className = mode; R = { mode }; for (const k of ['hd', 'nv', 'sub', 'pg', 'tu', 'ov']) R[k] = document.getElementById(k); lastPath = '';
  }
  function overlays() { if (!R.ov) return; Kit.patch(R.ov, (Engine.S ? (st.menu ? menuHtml() : '') + sheetHtml() : '') + modalHtml() + toastHtml()); Kit.indicators(R.ov); document.documentElement.classList.toggle('lock', !!(st.menu || st.sheet || R.ov.querySelector('.modal:not(.leave)'))); }
  /** tick = sekündliches Auffrischen: Seiten ohne Live-Inhalt nur alle paar Sekunden neu zeichnen */
  function render(tick) {
    frame(); applyStyle(); const now = Date.now();
    if (!Engine.S) { Kit.patch(R.pg, setupHtml()); overlays(); sceneSync(); return; }
    const p = path(); Kit.patch(R.hd, headHtml()); Kit.patch(R.nv, navHtml()); Kit.patch(R.sub, subHtml());
    if (!tick || p === 'restaurant/live' || now - lastMain > 5000) {
      lastMain = now; if (p === 'team/bewerber') { st.seenAp = st.seenAp || {}; for (const a of Engine.S.applicants) st.seenAp[a.id] = 1; }
      Kit.patch(R.pg, `<div class="page from-${st.dir}" data-key="pg-${p}">${P.PAGES[p]()}</div>`); if (p !== lastPath) { lastPath = p; const s = R.sub.querySelector('.on'); if (s && s.scrollIntoView) try { s.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); } catch (e) { /* egal */ } }
    }
    Kit.patch(R.tu, tutHtml()); overlays(); Kit.indicators(R.nv); Kit.indicators(R.sub); Kit.indicators(R.pg); sceneSync();
  }
  function sceneSync() {
    const c = document.getElementById('scene'); if (!c) { if (Scene.canvas) Scene.unmount(); return; } Scene.mount(c); const o = { accent: accent(), still: !st.motion };
    try { Scene.update(Engine.S ? Scene.fromGame(Engine.S, o) : Scene.fromSetup({ ...st.setup, still: !st.motion })); } catch (e) { console.warn('Szene', e); }
  }
  function onEngine(kind, d) {
    Scene.note(kind, d);
    if (kind === 'goal') { toast(`Ziel erreicht: ${d.name} (+${d.xp || 0} EP)`); Kit.confetti(); }
    if (kind === 'level') { toast(`Stufe ${d} erreicht!`, false, btn('go', 'Punkt verteilen', { k: 'team/chef', cls: 'sm' })); Kit.confetti(); }
    if (kind === 'chapter') { const c = GD.chapters[d]; st.party = { i: c.icon, t: `Kapitel „${c.name}“ geschafft`, x: `Belohnung: ${c.reward.text}.` }; Kit.confetti(); }
    if (kind === 'award') { st.party = { i: 'medaille', t: `${d} Goldene${d === 1 ? 'r' : ''} Löffel!`, x: 'Der Genussführer zeichnet dein Restaurant aus. Das bringt mehr Gäste und höhere Preise.' }; Kit.confetti(); }
    if (kind === 'azubi') { st.party = { i: 'azubi', t: 'Ausbildung bestanden!', x: `${d.name} gehört jetzt als Fachkraft fest zum Team.` }; Kit.confetti(); }
    if (kind === 'daygoal') toast(`Tagesziel geschafft: ${GD.dayGoals[d.k].name(d.n)}`);
    if (kind === 'built' && path() !== 'restaurant/live') toast('Fertig! Schau es dir an.', false, btn('go', 'Ansehen', { k: 'restaurant/live', cls: 'sm' }));
  }

  /* ================= Hilfen für Aktionen ================= */
  const val = el => parseFloat(String(el.value).replace(',', '.'));
  /** Ausverkauftes sofort nachbestellen: per Express, außerhalb der Expresszeiten normal */
  function fixStock() {
    const S = Engine.S, A = Engine.actions, up = I.usagePerGuest(), est = I.estGuestsPerDay(), need = {}; let cnt = 0, sum = 0, at = 0, msg = '';
    for (const r of I.activeRecipes()) if (!I.canCook(r)) { const g = I.recipeIng(r); for (const k in g) if (I.stockQty(k) < g[k] * 3) need[k] = Math.max(need[k] || 0, (up[k] || 0) * est * 0.6, g[k] * 12); }
    for (const k in GD.drinkCats) if (S.drinks[k].on && I.stockQty('getr_' + k) < 12 && !(GD.drinkCats[k].bar && !S.staff.some(s => s.role === 'bar'))) need['getr_' + k] = Math.max(24, (up['getr_' + k] || 0) * est * 0.8);
    for (const k in need) { if (S.orders.some(o => o.key === k && o.express)) { cnt++; continue; } let r = A.order(k, need[k], true); if (!r.ok && /Express/.test(r.msg)) r = A.order(k, need[k], false); if (r.ok) { cnt++; sum += r.cost; at = Math.max(at, r.arrive); } else msg = r.msg; }
    if (sum) toast(`Für ${eur(sum, 0)} bestellt, Ankunft ${relDay(at)} Uhr.`); else toast(msg || 'Ist schon unterwegs.', !!msg);
  }
  function fillAll() {
    const S = Engine.S, A = Engine.actions; let c = 0, sum = 0, at = 0, msg = ''; for (const k in S.auto.target) { if (!GD.products[k] || !(I.roundQty(k, S.auto.target[k] - I.stockQty(k) - I.pendingQty(k)) > (GD.products[k].unit === 'Stk' ? 0 : 0.02))) continue; const r = A.refill(k); if (r.ok) { c++; sum += r.cost; at = r.arrive; } else msg = r.msg; }
    toast(c ? `${c} ${c === 1 ? 'Produkt' : 'Produkte'} für ${eur(sum, 0)} bestellt, Ankunft ${relDay(at)} Uhr.` : msg || 'Alles ist aufgefüllt.', !c && !!msg);
  }
  function sceneClick(e) {
    const c = e.target, r = c.getBoundingClientRect(), h = Scene.hit(e.clientX - r.left, e.clientY - r.top), S = Engine.S; if (!h) { st.sel = null; Scene.select(null); return; }
    if (h.kind === 'table') { const g = S.groups.find(x => x.state !== 'wait' && (x.tables || []).includes(h.id)); st.sel = g ? g.id : null; Scene.select(st.sel); const rs = !g && (S.res || []).find(x => x.state === 'held' && (x.tables || []).includes(h.id)); if (rs) toast(`Reserviert für ${rs.name}, ${pers(rs.size)} um ${hm(rs.t)} Uhr.`); return; }
    if (h.kind === 'kitchen') go('kueche/karte'); else if (h.kind === 'bar') go('kueche/getraenke'); else if (h.kind === 'door') go('restaurant/zeiten');
  }

  /* ================= Interaktion ================= */
  const LIVEIN = ['loan-amount', 'sm-posts', 'sm-budget', 'cat-search', 'menu-search', 'find'];
  function handle(e) {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName), act = el.dataset.act;
    if (field ? !(e.type === 'change' || (e.type === 'input' && LIVEIN.includes(act))) : e.type !== 'click') return;
    if (e.type === 'change' && LIVEIN.includes(act) && el.type === 'search') return;
    if (el.dataset.self !== undefined && e.target !== el) return;   // Klick in den Dialog, nicht daneben
    const S = Engine.S, A = Engine.actions, D = X.actions, k = el.dataset.k, id = el.dataset.id, b = st.b, step = +el.dataset.d || 0;
    const r = (res, ok) => { if (res && res.ok === false) toast(res.msg || 'Das geht gerade nicht.', true); else if (ok) toast(ok); return res; };
    switch (act) {
      /* Wege */
      case 'go': go(k); break;
      case 'sheet': openSheet(k, id); break;
      case 'sheet-close': st.sheet = null; break;
      case 'menu': st.menu = !st.menu; st.find = ''; if (st.menu) push('menu'); break;
      case 'menu-close': st.menu = false; break;
      case 'find': st.find = el.value; break;
      case 'inbox': if (S.pending.length) st.inbox = S.pending[0].id; else toast('Gerade gibt es nichts zu entscheiden.'); break;
      case 'decide-open': st.inbox = id; break;
      case 'decide': { const p = S.pending.find(x => x.id === id); Events.resolve(S, id, k, Engine.api); st.inbox = false; Engine.api.bump(); const l = S.log[0]; if (p && l && S.time - l.t < 60000) toast(plain(l.text), l.type === 'bad'); break; }
      case 'snooze': A.snooze(id); st.inbox = false; toast('Liegt unter „Zu erledigen“ bereit.'); break;
      case 'party-ok': st.party = null; break;
      case 'neu-ok': S.flags.v6 = 1; break;
      case 'neu-tour': S.flags.v6 = 1; S.tutorial = { step: 0 }; go('restaurant/live'); break;
      /* Start */
      case 'set-name': st.setup.name = el.value.trim(); break;
      case 'set-type': st.setup.type = k; if (GD.types[k].theme) st.setup.theme = GD.types[k].theme; break;
      case 'set-theme': st.setup.theme = k; break;
      case 'set-loc': st.setup.location = k; break;
      case 'set-diff': { const i = document.getElementById('setup-name'); if (i) st.setup.name = i.value.trim(); st.setup.difficulty = k; break; }
      case 'setup-new': st.setup.step = 1; break;
      case 'setup-back': st.setup.step = Math.max(1, st.setup.step - 1); top0(); break;
      case 'setup-next': st.setup.step = Math.min(4, st.setup.step + 1); top0(); break;
      case 'setup-go': { const i = document.getElementById('setup-name'); if (i) st.setup.name = i.value.trim(); if (!st.setup.name) { toast('Gib deinem Restaurant noch einen Namen.', true); if (i) i.focus(); break; } Main.startNew(st.setup); st.seenAp = {}; for (const a of Engine.S.applicants) st.seenAp[a.id] = 1; go('restaurant/live', true); top0(); break; }
      case 'continue': Main.loadGame(); go('restaurant/live', true); break;
      /* Menü */
      case 'motion': st.motion = el.checked; try { localStorage.setItem('restaurantTycoon.motion', el.checked ? '1' : '0'); } catch (x) { /* egal */ } break;
      case 'light': A.setStyle({ light: el.checked }); break;
      case 'offline-toggle': S.offlineOn = el.checked; break;
      case 'export': Main.exportSave(); st.menu = false; break;
      case 'newgame': ask('Der aktuelle Spielstand wird auf diesem Gerät gelöscht.', () => { Main.reset(); st.menu = false; }, 'Neues Spiel starten', 'Wirklich neu anfangen?'); break;
      case 'newgame-force': Main.reset(); break;
      case 'import-open': st.importOpen = true; st.menu = false; break;
      case 'import-close': st.importOpen = false; break;
      case 'import-paste': { const t = document.getElementById('import-text'); if (t && Main.importText(t.value)) st.importOpen = false; break; }
      case 'import-file': Main.importSave(); st.importOpen = false; break;
      case 'sync-open': st.syncOpen = true; st.menu = false; break;
      case 'sync-close': st.syncOpen = false; break;
      case 'sync-create': Main.syncCreate().then(render, render); break;
      case 'sync-join': { const i = document.getElementById('sync-code'), c = i ? i.value : ''; if (S) ask('Der Spielstand auf diesem Gerät wird durch den online gespeicherten ersetzt.', () => Main.syncJoin(c), 'Ersetzen'); else Main.syncJoin(c); break; }
      case 'sync-copy': try { navigator.clipboard.writeText(Cloud.pretty).then(() => { toast('Code kopiert.'); overlays(); }, () => { toast('Kopieren klappt hier nicht. Schreib den Code ab.', true); overlays(); }); } catch (x) { toast('Kopieren klappt hier nicht. Schreib den Code ab.', true); } break;
      case 'sync-off': ask('Der Online-Spielstand bleibt erhalten. Mit dem Code kannst du ihn später wieder laden.', () => Main.syncOff(), 'Sync beenden'); break;
      case 'style-open': st.styleOpen = true; st.menu = false; break;
      case 'style-logo': A.setStyle({ logo: k }); break;
      case 'style-accent': A.setStyle({ accent: k }); break;
      case 'style-close': { const i = document.getElementById('style-name'); if (i) A.setStyle({ name: i.value }); st.styleOpen = false; break; }
      case 'tut-next': tutGo(S.tutorial.step + 1); break;
      case 'tut-prev': tutGo(S.tutorial.step - 1); break;
      case 'tut-skip': S.tutorial.done = true; break;
      case 'tut-restart': S.tutorial = { step: 0 }; st.menu = false; go('restaurant/live'); break;
      case 'ask-yes': { const f = st.ask && st.ask.fn; st.ask = null; if (f) f(); break; }
      case 'ask-no': st.ask = null; break;
      case 'close-offline': st.offline = null; break;
      case 'year-ok': A.yearSeen(); break;
      /* Live */
      case 'scene': sceneClick(e); break;
      case 'sel-close': st.sel = null; Scene.select(null); break;
      case 'legend-off': st.legend = false; try { localStorage.setItem('restaurantTycoon.legend', '0'); } catch (x) { /* egal */ } break;
      case 'treat': { const q = r(D.treat(id)); if (q.ok) toast(`Eine Runde aufs Haus für ${eur(q.cost)}. Die Gäste freuen sich.`); break; }
      case 'task': if (S.boss.task === k && S.boss.until > S.time) D.stop(); else r(D.task(k, 60), `Du hilfst jetzt mit: ${GD.tasks[k].name}.`); break;
      case 'report-ok': if (S.report) S.report.seen = true; break;
      case 'todo-all': st.allTodo = !st.allTodo; break;
      case 'log-all': st.allLog = !st.allLog; break;
      case 'fix-stock': fixStock(); break;
      case 'clean-now': r(D.cleanNow(), 'Die Reinigungsfirma war da. Alles glänzt.'); break;
      case 'gift': r(D.gift(id), 'Glückwunsch verschickt!'); break;
      case 'special': { const q = D.special(id), x = I.recipe(id); toast(q.on ? `„${x.name}“ ist heute deine Empfehlung.` : 'Empfehlung aufgehoben.'); break; }
      case 'special-auto': D.specialAuto(el.checked); break;
      /* Zeiten und Kalender */
      case 'close-today': { const zu = S.closedDay === U.dkey(S.time); if (zu) { A.closeToday(false); toast('Heute ist wieder geöffnet.'); } else ask('Heute kommen keine neuen Gäste mehr. Angemeldete Gruppen stehen dann vor verschlossener Tür.', () => A.closeToday(true), 'Heute schließen', 'Für heute schließen?'); break; }
      case 'day-edit': st.day = st.day === +k ? null : +k; break;
      case 'hours': { const d = +el.dataset.day, f = el.dataset.f, v = el.type === 'checkbox' ? el.checked : el.value; A.setHours(d, { [f]: v }); if (f === 'open' && v) st.day = d; const h = S.hours[d], to = U.hm(h.to) || 1440; if (h.open && to <= U.hm(h.from)) { if (to <= 360) toast(`${U.dayNames[d]}: geöffnet bis ${h.to} Uhr nachts.`); else toast('Das passt noch nicht: „Bis“ muss nach „Von“ liegen.', true); } break; }
      case 'hours-copy': { const h = S.hours[+k]; for (let d = 0; d < 7; d++) if (S.hours[d].open) A.setHours(d, { from: h.from, to: h.to, pause: h.pause, pFrom: h.pFrom, pTo: h.pTo }); toast('Für alle offenen Tage übernommen.'); break; }
      case 'hours-pre': { const p = P.PRE[k]; for (let d = 0; d < 7; d++) if (S.hours[d].open) A.setHours(d, { from: p[1], to: p[2], pause: p[3], pFrom: '14:30', pTo: '17:00' }); toast(`Vorlage „${p[0]}“ übernommen.`); break; }
      case 'cal': st.calDay = k; break;
      case 'res-policy': A.setResPolicy(k); break;
      case 'show-plan': r(D.planShow(k, el.dataset.date), `${GD.shows[k].name} ist geplant.`); break;
      case 'show-cancel': { const x = S.shows.find(y => y.id === id); if (x) ask(x.date === U.dkey(S.time) ? 'So kurzfristig bekommst du die Kosten nicht zurück.' : `Du bekommst ${eur(x.cost, 0)} zurück.`, () => { D.cancelShow(id); toast('Abgesagt.'); }, 'Absagen', `${GD.shows[x.k].name} absagen?`); break; }
      case 'ch': st.ch = st.ch === +k ? -1 : +k; break;
      /* Speisekarte */
      case 'dish': r(A.toggleDish(id, el.checked)); break;
      case 'price': if (val(el) > 0) A.setPrice(id, val(el)); break;
      case 'price-step': { const x = I.recipe(id); if (x) A.setPrice(id, x.price + step * 0.5); break; }
      case 'price-exp': A.priceToExpected(id); break;
      case 'price-all': ask('Alle Gerichte bekommen den Preis, den Gäste erwarten. Deine eigenen Preise werden überschrieben.', () => { A.allPricesToExpected(); toast('Alle Preise angepasst.'); }, 'Anpassen', 'Alle Preise anpassen?'); break;
      case 'menu-search': st.menuQ = el.value; break;
      case 'menu-clear': st.menuQ = ''; break;
      case 'r-edit': case 'r-copy': { const x = I.recipe(id); if (x) { Rezept.edit(x, act === 'r-copy'); go('kueche/rezept'); if (act === 'r-copy') toast('Als Vorlage geöffnet. Ändere etwas und speichere es als neues Gericht.'); } break; }
      case 'r-del': { const x = I.recipe(id); if (x) ask(`„${x.name}“ wird dauerhaft gelöscht.`, () => { A.deleteRecipe(id); st.sheet = null; if (st.b.id === id) st.b = Rezept.blank(); }, 'Löschen', 'Rezept löschen?'); break; }
      /* Baukasten */
      case 'b-name': b.name = el.value.trim(); break;
      case 'b-cat': b.cat = k; break;
      case 'b-size': b.size = k; break;
      case 'b-mod': st.bmod = k; if (k === 'wuerz') { if (!st.catQ) st.catTab = 'gewuerze'; } else if (st.catTab === 'gewuerze') st.catTab = 'alle'; break;
      case 'b-slot': b.slot = k; if (st.catTab === 'gewuerze') st.catTab = 'alle'; if (innerWidth < 1000) openSheet('catalog'); break;
      case 'cat-open': st.catTab = k; st.catQ = ''; if (innerWidth < 1000) openSheet('catalog'); break;
      case 'b-sauce': b.sauce = el.value || null; break;
      case 'b-method': b.method = k; break;
      case 'b-plating': b.plating = k; break;
      case 'b-pick': {
        const p = GD.products[k]; let shut = true;
        if (b.slot === 'extra') { if (b.extras.includes(k)) { toast('Ist schon dabei.', true); break; } if (b.extras.length >= GD.maxExtras) { toast(`Höchstens ${GD.maxExtras} Extras.`, true); break; } b.extras.push(k); shut = b.extras.length >= GD.maxExtras; }
        else if (b.slot === 'side') { b.side = k; b.slot = b.main ? 'extra' : 'main'; }
        else if (b.slot === 'side2') { if (k === b.side) { toast('Das ist schon die erste Beilage.', true); break; } b.side2 = k; b.slot = 'extra'; }
        else { b.main = k; b.slot = b.side ? 'extra' : 'side'; if (!b.name) b.name = p.name.replace(/ \(.*/, ''); shut = !!b.side; }
        if (shut && st.sheet && st.sheet.k === 'catalog') st.sheet = null; break;
      }
      case 'b-clear': { const s = el.dataset.slot; if (s === 'extra') b.extras = b.extras.filter(x => x !== k); else b[s] = null; if (![b.main, b.side, b.side2, ...b.extras].includes(k)) delete b.mul[k]; b.slot = s; break; }
      case 'b-amt': { const Z = GD.amountSteps, i = U.clamp(Z.indexOf(b.mul[k] || 1) + step, 0, Z.length - 1); if (Z[i] === 1) delete b.mul[k]; else b.mul[k] = Z[i]; break; }
      case 'b-spice': if (!GD.spices[k]) break; if (b.spices[k]) { toast('Ist schon im Gericht.', true); break; } if (Object.keys(b.spices).length >= GD.maxSpices) { toast(`Höchstens ${GD.maxSpices} Gewürze pro Gericht.`, true); break; } b.spices[k] = 2; toast(`${GD.spices[k].name} kommt dazu.`); break;
      case 'b-splvl': if (b.spices[k]) b.spices[k] = +el.dataset.l; break;
      case 'b-spdel': delete b.spices[k]; break;
      case 'b-taste': {
        const T = GD.tastes[k], sweet = b.cat === 'D' || (b.main && GD.products[b.main].tag === 'dessert');
        if (step > 0) {
          const own = Object.keys(b.spices).filter(x => GD.spices[x] && (GD.spices[x].t[k] || 0) >= 0.5 && b.spices[x] < 3).sort((x, y) => GD.spices[y].t[k] - GD.spices[x].t[k])[0], def = (sweet && T.dd) || T.def;
          if (b.spices[def] && b.spices[def] < 3) b.spices[def]++; else if (own) b.spices[own]++;
          else if (!b.spices[def]) { if (Object.keys(b.spices).length >= GD.maxSpices) { toast(`Höchstens ${GD.maxSpices} Gewürze pro Gericht.`, true); break; } b.spices[def] = 1; }
          else toast('Mehr geht damit nicht. Wähle im Gewürzregal ein stärkeres Gewürz.', true);
        } else { const x = Object.keys(b.spices).filter(q => GD.spices[q] && GD.spices[q].t[k]).sort((x1, y) => GD.spices[y].t[k] * b.spices[y] - GD.spices[x1].t[k] * b.spices[x1])[0]; if (!x) { toast(`${T.name} kommt hier von Sauce oder Zutaten. Tausche dort etwas aus.`, true); break; } if (--b.spices[x] <= 0) delete b.spices[x]; }
        break;
      }
      case 'b-new': st.b = Rezept.blank(); st.bmod = 'komp'; break;
      case 'b-save': { const i = document.querySelector('[data-act="b-name"]'); if (i) b.name = i.value.trim(); const neu = !b.id, q = A.saveRecipe(b); if (q.ok) { const x = I.recipe(q.id); toast(neu ? `„${x.name}“ ist gespeichert${x.on ? ' und steht auf der Karte' : ''}.` : 'Änderungen gespeichert.'); st.b = Rezept.blank(); st.bmod = 'komp'; if (neu) { if (S.auto.smart !== false) A.applyRecommended(); } go('kueche/karte'); } else toast(q.msg, true); break; }
      case 'cat-search': st.catQ = el.value; break;
      case 'cat-clear': st.catQ = ''; break;
      case 'cat-tab': st.catTab = k; st.catQ = ''; break;
      case 'cat-f': st.catF[k] = !st.catF[k]; if (k === 'vegan' && st.catF.vegan) st.catF.veg = false; if (k === 'veg' && st.catF.veg) st.catF.vegan = false; break;
      case 'cat-sort': st.catSort = el.value; break;
      case 'sp-group': st.spGroup = k; break;
      /* Getränke und Angebote */
      case 'drink-on': A.setDrink(k, { on: el.checked }); break;
      case 'drink-price': A.setDrink(k, { price: val(el) }); break;
      case 'drink-price-step': A.setDrink(k, { price: S.drinks[k].price + step * 0.1 }); break;
      case 'drinks-exp': A.drinksToExpected(); toast('Getränkepreise angepasst.'); break;
      case 'happy-on': A.setHappy({ on: el.checked }); break;
      case 'happy-from': A.setHappy({ from: el.value }); break;
      case 'happy-to': A.setHappy({ to: el.value }); break;
      case 'happy-disc': A.setHappy({ disc: +el.value }); break;
      case 'lunch-on': r(A.setLunch({ on: el.checked }), el.checked ? 'Der Mittagstisch läuft ab jetzt montags bis freitags.' : ''); break;
      case 'lunch-dish': A.setLunch({ id: el.value || null }); break;
      case 'lunch-price': if (val(el) > 0) A.setLunch({ price: val(el) }); break;
      case 'lunch-price-step': A.setLunch({ price: S.lunch.price + step * 0.5 }); break;
      case 'lunch-from': A.setLunch({ from: el.value }); break;
      case 'lunch-to': A.setLunch({ to: el.value }); break;
      case 'delivery': A.setDelivery(el.checked); break;
      case 'rescue': D.rescue(el.checked); break;
      case 'vouchers': D.vouchers(el.checked); break;
      /* Lager */
      case 'fill-all': fillAll(); break;
      case 'refill': { const q = A.refill(k); if (q.ok) toast(`${amt(k, q.qty)} ${GD.products[k].name} bestellt, Ankunft ${relDay(q.arrive)} Uhr.`); else toast(q.msg, true); break; }
      case 'order': case 'express': { const i = document.getElementById('oq'), q = i ? val(i) : 0; if (!(q > 0)) { toast('Gib zuerst eine Menge ein.', true); if (i) i.focus(); break; } const o = A.order(k, q, act === 'express'); if (o.ok) { i.value = ''; toast(`Bestellt für ${eur(o.cost, 0)}, Ankunft ${relDay(o.arrive)} Uhr.`); } else toast(o.msg, true); break; }
      case 'order-any': { const s = document.getElementById('oq-any-k').value, i = document.getElementById('oq-any'), q = val(i); if (!(q > 0)) { toast('Gib zuerst eine Menge ein.', true); i.focus(); break; } const o = A.order(s, q, false); if (o.ok) { i.value = ''; toast(`Bestellt für ${eur(o.cost, 0)}, Ankunft ${relDay(o.arrive)} Uhr.`); } else toast(o.msg, true); break; }
      case 'target': A.setTarget(k, val(el) || 0); break;
      case 'target-step': { const p = GD.products[k], t = S.auto.target[k] || 0; A.setTarget(k, t + step * (p.unit === 'Stk' || p.unit === 'Getränk' ? Math.max(1, Math.round(t * 0.1)) : Math.max(0.1, Math.round(t) / 10))); break; }
      case 'auto': A.setAuto(el.checked); break;
      case 'smart': A.setSmart(el.checked); break;
      case 'supplier': A.setSupplier(k); toast(`Ab jetzt liefert: ${GD.suppliers[k].name}.`); break;
      case 'discard': ask(`${amt(k, I.stockQty(k))} ${GD.products[k].name} landen im Müll.`, () => A.discard(k), 'Entsorgen', 'Bestand entsorgen?'); break;
      /* Team */
      case 'hire': { const s = document.getElementById('ap-' + id), q = A.hire(id, s ? s.value : 'vollzeit'); if (q && q.ok) toast(`${q.name} gehört jetzt zum Team.`); break; }
      case 'hire-all': { const q = A.hireAll(I.suggestTeam()); toast(q.ok ? `${q.n} ${q.n === 1 ? 'Person' : 'Leute'} eingestellt. Willkommen im Team!` : 'Gerade passt niemand.', !q.ok); if (q.ok) Kit.confetti(); break; }
      case 'ap-f': st.apF = k; break;
      case 'wage': A.setWage(id, val(el) || GD.minWage); break;
      case 'wage-step': { const s = S.staff.find(x => x.id === id); if (s) A.setWage(id, s.wage + step * 0.5); break; }
      case 'contract': A.setContract(id, k); break;
      case 'bonus': A.bonus(id); toast('Prämie ausgezahlt. Die Motivation steigt.'); break;
      case 'train': r(A.train(id), 'Schulung absolviert. Das Können ist gestiegen.'); break;
      case 'vacation': r(A.vacation(id), 'Ab morgen eine Woche Urlaub.'); break;
      case 'fire': { const s = S.staff.find(x => x.id === id); if (s) ask(`Es fallen noch ${I.inProbation(s) ? 'zwei' : 'vier'} Wochen Lohn an, und das Team ist kurz verunsichert.`, () => { A.fire(id); st.sheet = null; }, 'Kündigen', `${s.name} kündigen?`); break; }
      case 'overtime': A.setOvertime(el.checked); break;
      case 'temp': A.setTemp(el.checked); break;
      case 'learn': if (r(D.learn(k)).ok) toast(`${GD.skills[k].name} verbessert.`); break;
      /* Gäste */
      case 'reply': { const q = r(D.reply(id, k)); if (q.ok) toast(k === 'danke' ? 'Die Gäste freuen sich über deine Antwort.' : q.up ? 'Der Gast hat seine Bewertung verbessert.' : 'Antwort veröffentlicht.'); break; }
      case 'reply-all': { const q = r(D.replyAll()); if (q.ok) toast(`${q.n === 1 ? 'Eine Antwort' : `${q.n} Antworten`} veröffentlicht${q.up ? `, ${q.up === 1 ? 'ein Gast hat' : `${q.up} Gäste haben`} die Bewertung verbessert` : ''}.`); break; }
      case 'rev-all': st.allRev = !st.allRev; break;
      case 'sm-create': { const i = document.getElementById('sm-handle'); r(Marketing.actions.createSocial(i && (i.value || i.placeholder)), 'Account erstellt.'); break; }
      case 'sm-posts': Marketing.actions.setPosts(+el.value); break;
      case 'sm-budget': Marketing.actions.setBudget(+el.value); break;
      case 'sm-agency': Marketing.actions.setAgency(el.checked); break;
      case 'sm-post': r(Marketing.actions.postNow(), 'Beitrag veröffentlicht.'); break;
      case 'news': r(Marketing.actions.news(k), 'Die Anzeige erscheint heute.'); break;
      case 'fair-book': { const s = document.getElementById('fair-' + id); r(Marketing.actions.book(id, s ? s.value : 'klein'), 'Stand gebucht.'); break; }
      /* Geld */
      case 'loan-amount': st.loan.amount = Math.round(Math.exp(Math.log(1000) + el.value / 1000 * (Math.log(500000) - Math.log(1000))) / 1000) * 1000; break;
      case 'loan-months': st.loan.months = +k; break;
      case 'loan': r(A.loan(st.loan.amount, st.loan.months), 'Das Geld ist auf deinem Konto.'); break;
      case 'repay': ask('Dafür fällt 1 % Gebühr auf die Restschuld an.', () => r(A.repay(+k), 'Kredit zurückgezahlt.'), 'Zurückzahlen', 'Kredit ganz zurückzahlen?'); break;
      case 'lg-f': st.lgF = k; break;
      case 'led-all': st.allLed = !st.allLed; break;
      /* Ausbau */
      case 'upgrade': r(A.buyUpgrade(k)); break;
      case 'gear': r(D.buyGear(k)); break;
      case 'service': A.service(k, el.checked); break;
      case 'decor': if (S.decor !== k) ask(`Die Umgestaltung im Stil „${GD.decor[k].name}“ kostet ${eur(I.decorCost(), 0)}.`, () => r(A.setDecor(k)), 'Umgestalten', 'Neuer Look?'); break;
      case 'deko': r(D.deko(k), 'Die Deko hängt.'); break;
      case 'table-mix': A.setTableMix(k); toast('Die Tische sind umgestellt.'); break;
      default: return;
    }
    if (Engine.S && e.type !== 'input') Main.save(); render();
  }
  const top0 = () => { try { window.scrollTo(0, 0); } catch (e) { /* egal */ } };

  function init() {
    motionPref(); try { if (localStorage.getItem('restaurantTycoon.legend') === '0') st.legend = false; } catch (e) { /* egal */ }
    root = document.getElementById('app'); for (const t of ['click', 'change', 'input']) root.addEventListener(t, handle);
    window.addEventListener('popstate', onPop); Engine.on(onEngine);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (closeTop()) render(); return; }
      if (e.key !== 'Enter') return; const go2 = a => { const b = root.querySelector(`[data-act="${a}"]`); if (b) { e.preventDefault(); b.click(); } };
      if (e.target.id === 'sync-code') go2('sync-join'); else if (e.target.id === 'setup-name') go2('setup-go'); else if (e.target.id === 'sm-handle') go2('sm-create'); else if (e.target.id === 'oq') go2('order');
    });
    window.addEventListener('resize', () => Kit.indicators(root));
  }
  return { init, render, st, toast, go };
})();
