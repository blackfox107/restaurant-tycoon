/* =========================================================
   Restaurant Tycoon – Dashboard-Oberfläche
   Jede Ansicht ist eine Funktion, die HTML liefert. patch()
   gleicht das DOM ab, damit Eingabefelder ihren Fokus behalten.
   ========================================================= */
'use strict';

const UI = (() => {
  const I = Engine.info;
  const st = { tab: 'status', menuOpen: false, loan: { amount: 20000, months: 60 }, setup: { step: 1, name: '', type: 'restaurant', theme: 'italienisch', difficulty: 'mittel', location: null },
               toast: null, toastUntil: 0, offline: null, hasSave: false };

  /* ---------------- DOM-Abgleich ---------------- */
  function patch(parent, html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    patchChildren(parent, tpl.content);
  }
  function patchChildren(a, b) {
    const an = a.childNodes, bn = b.childNodes;
    for (let i = 0; i < bn.length; i++) {
      const nb = bn[i], na = an[i];
      if (!na) { a.appendChild(nb.cloneNode(true)); continue; }
      if (na.nodeType !== nb.nodeType || na.nodeName !== nb.nodeName ||
          (na.nodeType === 1 && na.getAttribute('data-key') !== nb.getAttribute('data-key'))) {
        a.replaceChild(nb.cloneNode(true), na); continue;
      }
      if (na.nodeType !== 1) { if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue; continue; }
      for (const at of Array.from(na.attributes)) if (!nb.hasAttribute(at.name) && at.name !== 'data-l') na.removeAttribute(at.name);
      for (const at of Array.from(nb.attributes)) if (na.getAttribute(at.name) !== at.value) na.setAttribute(at.name, at.value);
      const focused = document.activeElement === na;
      if (na.tagName === 'INPUT' && !focused && !na.hasAttribute('data-keep')) {
        if (na.type === 'checkbox' || na.type === 'radio') na.checked = nb.hasAttribute('checked');
        else { const v = nb.getAttribute('value') || ''; if (na.value !== v) na.value = v; }
      }
      patchChildren(na, nb);
      if (na.tagName === 'SELECT' && !focused) {
        const sel = nb.querySelector('option[selected]');
        if (sel && na.value !== sel.value) na.value = sel.value;
      }
    }
    while (an.length > bn.length) a.removeChild(a.lastChild);
  }

  /* ---------------- Hilfen ---------------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = U.eur, num = U.num;
  const pct = v => num(v * 100, 0) + ' %';
  const mul = v => '×' + num(v, 2);
  function bar(v, max = 100, cls = '') {
    const p = U.clamp(v / max * 100, 0, 100);
    const auto = cls || (p >= 66 ? 'ok' : p >= 40 ? 'mid' : 'low');
    return `<div class="bar ${auto}"><span style="width:${p.toFixed(1)}%"></span></div>`;
  }
  function stars(v) {
    const p = U.clamp(Math.round(v * 2) / 2, 0, 5) / 5 * 100;
    return `<span class="stars" role="img" aria-label="${num(v, 1)} von 5 Sternen"><span class="st-bg">★★★★★</span><span class="st-fg" style="width:${p}%">★★★★★</span></span>`;
  }
  const parseDay = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const LOGOS = ['🍝', '🍕', '🥨', '🍔', '🍣', '🥡', '🍛', '🌮', '🥙', '🫒', '🥐', '🥪', '☕', '🍟', '🥂', '🍷', '🍺', '🦞', '🐟', '🥩', '🌿', '🔥', '⭐', '🏠'];
  const ACCENTS = { safran: ['Safran', '#f2a93b'], tomate: ['Tomate', '#ef6a4f'], basilikum: ['Basilikum', '#6dbb78'], meer: ['Meer', '#5fa8d8'], pflaume: ['Pflaume', '#b98ae0'], rose: ['Rosé', '#ec8fb0'], senf: ['Senf', '#d9c34a'] };
  const pendingCount = () => (Engine.S && Engine.S.pending) ? Engine.S.pending.length : 0;
  let appliedAccent = null;
  function applyStyle() {
    const S = Engine.S, a = (S && S.style && ACCENTS[S.style.accent]) ? ACCENTS[S.style.accent][1] : ACCENTS.safran[1];
    const light = !!(S && S.style && S.style.light);
    document.documentElement.classList.toggle('light', light);
    if (a + light === appliedAccent) return;
    appliedAccent = a + light;
    document.documentElement.style.setProperty('--saffron', a);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', light ? '#f4efe4' : '#14120e');
  }
  function dateTime(t, withSec) {
    const d = new Date(t);
    return `${U.dayShort[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}${withSec ? ':' + String(d.getSeconds()).padStart(2, '0') : ''}`;
  }
  const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function relDay(t) {
    const S = Engine.S;
    if (U.dkey(t) === U.dkey(S.time)) return `heute ${hm(t)}`;
    if (U.dkey(t) === U.dkey(S.time + U.DAY)) return `morgen ${hm(t)}`;
    const d = new Date(t); return `${U.dayShort[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}. ${hm(t)}`;
  }
  function dur(ms) {
    const m = Math.round(ms / 60000);
    if (m < 60) return `${m} Min.`;
    if (m < 1440) return `${Math.floor(m / 60)} Std. ${m % 60 ? (m % 60) + ' Min.' : ''}`;
    return `${num(m / 1440, 1)} Tage`;
  }
  function ask(text, fn, yes) { st.ask = { text, fn, yes: yes || 'Ja' }; }
  function toast(msg, bad) { st.toast = { msg, bad }; st.toastUntil = Date.now() + 3500; }
  const card = (title, body, extra = '') => `<section class="card ${extra}"><h3>${title}</h3>${body}</section>`;
  const kpi = (label, value, sub = '', cls = '') => `<div class="kpi ${cls}"><div class="kpi-l">${label}</div><div class="kpi-v">${value}</div><div class="kpi-s">${sub}</div></div>`;
  const CAT = { H: 'Hauptgericht', V: 'Vorspeise', D: 'Dessert' };
  const ORDER_DAYS = [1, 2, 3, 4, 5, 6, 0];

  /* ================= Setup ================= */
  function renderSetup() {
    const s = st.setup;
    if (s.step === 0) {
      return `<div class="setup"><div class="setup-box">
        <div class="brand">🍽️ <b>Restaurant Tycoon</b></div>
        <h1>Willkommen zurück</h1>
        <p class="muted">Es gibt einen gespeicherten Spielstand.</p>
        <div class="row gap"><button class="btn primary big" data-act="continue">Weiterspielen</button>
        <button class="btn big" data-act="setup-new">Neues Restaurant</button></div>
        <p style="margin-top:14px"><button class="btn ghost sm" data-act="sync-open">☁️ Spielstand von einem anderen Gerät laden</button></p>
      </div></div>`;
    }
    if (s.step === 1) {
      const themes = Object.entries(GD.themes).map(([k, t]) =>
        `<button class="choice ${s.theme === k ? 'sel' : ''}" data-act="set-theme" data-k="${k}"><span class="ci">${t.icon}</span><span>${t.name}</span></button>`).join('');
      const types = Object.entries(GD.types).map(([k, t]) =>
        `<button class="choice type ${s.type === k ? 'sel' : ''}" data-act="set-type" data-k="${k}"><span class="ci">${t.icon}</span><b>${t.name}</b><small>${t.desc}</small>
          <span class="tags"><i>${t.seats} Plätze</i><i>Preise ×${num(t.priceMul, 2)}</i>${t.takeaway ? `<i>${Math.round(t.takeaway * 100)} % to go</i>` : '<i>Bedienung am Tisch</i>'}${t.rent !== 1 ? `<i>Miete ×${num(t.rent, 2)}</i>` : ''}</span></button>`).join('');
      const diffs = Object.entries(GD.difficulties).map(([k, d]) =>
        `<button class="choice diff ${s.difficulty === k ? 'sel' : ''}" data-act="set-diff" data-k="${k}"><b>${d.name}</b><span class="money">${eur(d.money, 0)} Startkapital</span><small>${d.desc}</small></button>`).join('');
      return `<div class="setup"><div class="setup-box wide">
        <div class="brand">🍽️ <b>Restaurant Tycoon</b> <span class="muted">· Schritt 1 von 2</span></div>
        <h1>Dein Restaurant gründen</h1>
        <p><button class="btn ghost sm" data-act="sync-open">☁️ Schon gespielt? Spielstand von einem anderen Gerät laden</button></p>
        <label class="field"><span>Name des Restaurants</span>
          <input id="setup-name" type="text" maxlength="40" placeholder="z. B. Trattoria Sole" value="${esc(s.name)}" data-act="set-name"></label>
        <h4>Betriebsart</h4><div class="grid3">${types}</div>
        <h4>Küchenrichtung</h4><div class="grid5">${themes}</div>
        <h4>Schwierigkeitsgrad</h4><div class="grid3">${diffs}</div>
        <div class="row end"><button class="btn primary big" data-act="setup-next">Weiter zur Standortwahl →</button></div>
      </div></div>`;
    }
    const locs = Object.entries(GD.locations).map(([k, l]) => `
      <button class="choice loc ${s.location === k ? 'sel' : ''}" data-act="set-loc" data-k="${k}">
        <span class="ci big">${l.icon}</span><b>${l.name}</b>
        <span class="money">Miete ${eur(l.rent * GD.types[s.type].rent, 0)} / Monat</span>
        <ul class="pros">${l.pros.map(p => `<li>${p}</li>`).join('')}</ul>
        <ul class="cons">${l.cons.map(p => `<li>${p}</li>`).join('')}</ul>
      </button>`).join('');
    return `<div class="setup"><div class="setup-box wide">
      <div class="brand">🍽️ <b>${esc(s.name || 'Restaurant')}</b> <span class="muted">· ${GD.types[s.type].icon} ${GD.types[s.type].name} · ${GD.themes[s.theme].icon} ${GD.themes[s.theme].name} · ${GD.difficulties[s.difficulty].name} · Schritt 2 von 2</span></div>
      <h1>Wo eröffnest du?</h1>
      <div class="grid3">${locs}</div>
      <div class="row between"><button class="btn" data-act="setup-back">← Zurück</button>
      <button class="btn primary big" data-act="setup-go" ${s.location ? '' : 'disabled'}>Restaurant eröffnen 🎉</button></div>
    </div></div>`;
  }

  /* ================= Kopfzeile ================= */
  function renderHeader() {
    const S = Engine.S, th = GD.themes[S.theme], l = GD.locations[S.location];
    const w = S.weather;
    const open = I.isOpen(S.time), pc = pendingCount();
    return `<header class="top ${tutHl() === 'top' ? 'tut-hl' : ''}">
      <div class="title"><button class="logo" data-act="style-open" title="Restaurant gestalten">${(S.style && S.style.logo) || th.icon}</button><div><b>${esc(S.name)}</b>
        <small>${I.typ().name} · ${th.name} · ${l.icon} ${l.name} · ${GD.difficulties[S.difficulty].name}</small></div></div>
      <div class="clock"><div class="time">${dateTime(S.time + (S.acc || 0), true)}</div>
        <small>${w ? I.WEATHER_NAMES[w.cond] + ' · ' + w.temp + ' °C' : ''} · <span class="pill ${open ? 'green' : 'red'}">${open ? 'Geöffnet' : 'Geschlossen'}</span></small></div>
      <div class="hstats">
        <div><small>Kontostand</small><b class="${S.money < 0 ? 'neg' : ''}">${eur(S.money, 0)}</b></div>
        <div><small>Ruf (${S.rep.count})</small><b>${stars(S.rep.value)} ${num(S.rep.value, 1)}</b></div>
      </div>
      <div class="speed"><span class="rt" title="Das Spiel läuft immer in Echtzeit"><i></i>Echtzeit</span>
        <button data-act="inbox" class="bell ${pc ? 'has' : ''}" title="Entscheidungen" aria-label="${pc} offene Entscheidungen">🔔${pc ? `<em>${pc}</em>` : ''}</button>
        <button data-act="menu" title="Menü" aria-label="Menü">☰</button></div>
      ${st.menuOpen ? `<div class="dropdown">
        <button data-act="style-open">🎨 Restaurant gestalten</button>
        <button data-act="sync-open">☁️ Geräte-Sync${Cloud.on ? ' · aktiv' : ''}</button>
        <button data-act="export">💾 Spielstand sichern (kopieren)</button>
        <button data-act="import-open">📂 Spielstand laden</button>
        <button data-act="tut-restart">🎓 Tutorial starten</button>
        <label class="chk"><input type="checkbox" data-act="offline-toggle" ${S.offlineOn !== false ? 'checked' : ''}> Offline-Fortschritt (Zeit läuft weiter, wenn das Spiel geschlossen ist)</label>
        <button data-act="newgame" class="danger">🗑️ Neues Spiel starten</button>
      </div>` : ''}
    </header>
    <div class="ministat" aria-hidden="true"><span class="mono">${hm(S.time)}</span><span class="pill ${open ? 'green' : 'red'}">${open ? 'offen' : 'zu'}</span>
      <b class="mono ${S.money < 0 ? 'neg' : ''}">${eur(S.money, 0)}</b><span class="stars-mini">★ ${num(S.rep.value, 1)}</span>
      <span class="ms-g">👥 ${S.groups.filter(g => g.state !== 'wait').reduce((a, g) => a + g.size, 0)}</span>
      ${pc ? `<button data-act="inbox" class="bell has">🔔<em>${pc}</em></button>` : ''}</div>`;
  }

  /* ================= Navigation ================= */
  function warnings() {
    const S = Engine.S, c = I.ctx(), W = [];
    const has = r => S.staff.some(s => s.role === r);
    if (S.pending.length) W.push(['warn', `🔔 ${S.pending.length} offene Entscheidung${S.pending.length > 1 ? 'en' : ''} – hier antworten, bevor automatisch entschieden wird.`, 'inbox']);
    if (!has('koch') && !has('chef')) W.push(['bad', 'Keine Köchin/kein Koch eingestellt – es kann nichts gekocht werden.', 'staff']);
    if (!has('kellner')) W.push(['bad', 'Keine Servicekraft – Gäste werden kaum bedient.', 'staff']);
    const cooksAll = S.staff.filter(s => s.role === 'koch' || s.role === 'chef');
    if (cooksAll.length && cooksAll.every(s => I.isAway(s, S.time))) W.push(['bad', 'Alle Köche sind krank oder im Urlaub!', 'staff']);
    if (!S.recipes.some(r => r.on && r.cat === 'H')) W.push(['bad', 'Kein Hauptgericht auf der Karte.', 'menu']);
    const out = I.activeRecipes().filter(r => !I.canCook(r));
    if (out.length) W.push(['warn', `Ausverkauft: ${out.map(r => esc(r.name)).join(', ')}`, 'stock']);
    const lowD = Object.keys(GD.drinkCats).filter(k => S.drinks[k].on && I.stockQty('getr_' + k) < 15);
    if (lowD.length) W.push(['warn', `Fast leer: ${lowD.map(k => GD.drinkCats[k].name).join(', ')}`, 'stock']);
    if (S.drinks.cocktail && S.drinks.cocktail.on && !has('bar')) W.push(['warn', 'Cocktails stehen auf der Karte, aber es gibt keine Barkraft – sie werden nicht verkauft.', 'staff']);
    if (S.money < 0) W.push(['bad', `Konto im Minus – Dispozinsen 12,5 % p. a. Kreditrahmen: −15.000 €.`, 'finance']);
    if (S.clean < 50) W.push(['warn', `Sauberkeit nur ${Math.round(S.clean)} % – Gefahr bei Lebensmittelkontrollen.`, 'status']);
    if (I.weeklyHours() > 0 && has('koch')) {
      const cov = S.staff.filter(s => s.role === 'koch').reduce((a, s) => a + I.coverage(s), 0);
      if (cov < 1) W.push(['warn', `Küche nur zu ${pct(cov)} der Öffnungszeit besetzt – mehr Köche nötig.`, 'staff']);
    }
    return W;
  }
  function renderNav() {
    const S = Engine.S, W = warnings();
    const cnt = t => W.filter(w => w[2] === t).length;
    // (Entscheidungen zählen über die Glocke, nicht im Reiter)
    const tabs = [['status', '📊', 'Status', 'Status'], ['hours', '🕒', 'Öffnungszeiten', 'Zeiten'], ['staff', '👥', 'Mitarbeiter', 'Team'], ['menu', '📜', 'Speisekarte', 'Karte'],
                  ['finance', '💶', 'Finanzen', 'Geld'], ['stock', '📦', 'Lagerbestand', 'Lager'], ['ads', '📣', 'Werben', 'Werben'], ['upgrades', '🛠️', 'Verbesserungen', 'Ausbau']];
    return `<nav class="side" aria-label="Bereiche">${tabs.map(([k, ic, n, sn]) => `<button class="${st.tab === k ? 'on' : ''} ${tutHl() === 'tab-' + k ? 'tut-hl' : ''}" data-act="tab" data-k="${k}" ${st.tab === k ? 'aria-current="page"' : ''}>
      <span class="ic">${ic}</span><span class="tl">${n}</span><span class="sl">${sn}</span>${cnt(k) ? `<em>${cnt(k)}</em>` : ''}</button>`).join('')}
      <div class="navfoot muted">Spieltag ${Math.max(1, Math.floor((S.time - S.startTime) / U.DAY) + 1)}</div></nav>`;
  }

  /* ================= Status ================= */
  function tabStatus() {
    const S = Engine.S, c = I.ctx(), t = S.time, T = S.today;
    const open = I.isOpen(t), nc = I.nextChange(t);
    const total = I.seatsTotal(), used = I.seatsUsed();
    const waiting = S.groups.filter(g => g.state === 'wait');
    const W = warnings();
    // Tischplan: jede Gruppe sitzt an einem (oder zwei zusammengestellten) Tisch(en)
    const byTable = {};
    for (const g of S.groups) if (g.state !== 'wait' && g.tables) {
      let left = g.size;
      for (const id of g.tables) { byTable[id] = { g, n: left }; left -= (I.tables().find(x => x.id === id) || { size: 0 }).size; }
    }
    const terrOn = I.terraceActive();
    const STL = { seated: 'wartet auf Bedienung', ordered: 'wartet aufs Essen', eating: 'isst', paying: 'zahlt' };
    const held = {};
    for (const r of S.res || []) if (r.state === 'held' && r.tables) for (const id of r.tables) held[id] = r;
    const tableHtml = tb => {
      const o = byTable[tb.id], closed = tb.terr && !terrOn, hr = !o && held[tb.id];
      if (hr) return `<div class="table t${tb.size} held" title="Reserviert: ${esc(hr.name)}, ${hr.size} Pers. um ${U.fmtHM(U.mod(hr.t))}">${Array.from({ length: tb.size }, () => '<i></i>').join('')}</div>`;
      const chairs = Array.from({ length: tb.size }, (_, k) => `<i class="${o && k < o.n ? 'on' : ''}"></i>`).join('');
      const sgn = o && GD.segments[o.g.seg] ? GD.segments[o.g.seg] : null;
      const tip = closed ? 'Terrasse geschlossen' : o ? `${sgn ? sgn.icon + ' ' + sgn.name + ', ' : ''}${o.g.size} Pers. · ${STL[o.g.state]}${o.g.res ? ' · reserviert' : ''}${o.g.critic ? ' · 🕵️' : ''}` : `${tb.size}er-Tisch frei`;
      return `<div class="table t${tb.size} ${o ? 'st-' + o.g.state : ''} ${closed ? 'shut' : ''}" title="${tip}">${chairs}</div>`;
    };
    const inner = I.tables().filter(x => !x.terr), terrT = I.tables().filter(x => x.terr);
    const tableMap = `<div class="floor">${inner.map(tableHtml).join('')}</div>${terrT.length ? `<div class="floor-l">⛱️ Terrasse${terrOn ? '' : ' (heute geschlossen)'}</div><div class="floor terr">${terrT.map(tableHtml).join('')}</div>` : ''}`;
    const rp = S.report && !S.report.seen ? S.report : null;
    const kitchenLoad = c.cookSlots > 0 ? S.kq.length / Math.max(1, Math.round(c.cookSlots)) : (S.kq.length ? 9 : 0);
    const demand = I.demandPerHour(t);
    const effects = S.effects.filter(e => e.until > t && e.label);
    const camps = [];
    const dateNow = new Date(t);
    const factors = [
      ['Saison & Wochentag', I.loc().seasons[dateNow.getMonth()] * I.loc().weekday[dateNow.getDay()]],
      ...(I.holidayMul(t) !== 1 ? [[GD.holidayOn(dateNow).name, I.holidayMul(t)]] : []),
      ['Wetter', I.weatherMul()], ['Ruf', I.repMul()], ['Preise', I.priceDemandMul()],
      ['Werbung', I.marketingMul()], ['Neueröffnung', I.noveltyMul()], ['Ereignisse', I.effectMul('demand')]
    ];
    const rating = T.ratingN ? T.ratingSum / T.ratingN : null;
    const wait = T.waitN ? T.waitSum / T.waitN : null;

    return `
    ${W.length ? `<div class="alerts">${W.map(w => `<div class="alert ${w[0]}" data-act="${w[2] === 'inbox' ? 'inbox' : 'tab'}" data-k="${w[2]}" role="button" tabindex="0">${w[2] === 'inbox' ? '' : w[0] === 'bad' ? '⛔ ' : '⚠️ '}${w[1]}</div>`).join('')}</div>` : ''}
    ${rp ? `<section class="card report"><div class="row between nomt"><h3>📋 Tagesbericht ${parseDay(rp.date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })}</h3>
        <button class="btn sm ghost" data-act="report-ok" aria-label="Bericht schließen">✕</button></div>
      ${rp.closed ? '<p class="muted">Ruhetag – das Restaurant war geschlossen.</p>' : `<div class="rp-kpis"><span>👥 <b>${rp.guests}</b> Gäste</span><span>💶 <b>${eur(rp.rev, 0)}</b> Umsatz</span>
        <span class="${rp.profit < 0 ? 'red-t' : 'green-t'}">${rp.profit < 0 ? '📉' : '📈'} <b>${eur(rp.profit, 0)}</b> Ergebnis</span>${rp.rating ? `<span>⭐ <b>${num(rp.rating, 1)}</b></span>` : ''}</div>`}
      <ul class="advice">${rp.tips.map(x => `<li class="${x.sev}" ${x.tab ? `data-act="tab" data-k="${x.tab}" role="button" tabindex="0"` : ''}>${{ bad: '⛔', warn: '💡', info: 'ℹ️', good: '✅' }[x.sev]} ${esc(x.text)}${x.tab ? ' <span class="go">→</span>' : ''}</li>`).join('')}</ul></section>` : ''}
    <div class="kpis">
      ${kpi('Status', open ? '<span class="green-t">Geöffnet</span>' : '<span class="red-t">Geschlossen</span>',
            nc ? (open ? 'schließt ' : 'öffnet ') + relDay(nc) : 'keine Öffnungszeiten', '')}
      ${kpi('Gäste im Haus', `${S.groups.filter(g => g.state !== 'wait' && !g.takeaway).reduce((a, g) => a + g.size, 0)}${S.groups.some(g => g.takeaway) ? ` <small class="inl">+ ${S.groups.filter(g => g.takeaway).reduce((a, g) => a + g.size, 0)} to go</small>` : ''}`, `${used} / ${total} Plätze belegt` + (waiting.length ? ` · <b class="red-t">${waiting.reduce((a, g) => a + g.size, 0)} warten an der Tür</b>` : ''))}
      ${kpi('Küche', `${S.kq.length} Bon${S.kq.length === 1 ? '' : 's'}`, c.cooks > 0.05 ? `Auslastung ${pct(Math.min(9.99, kitchenLoad))}` : 'nicht besetzt', kitchenLoad > 1.6 ? 'hot' : '')}
      ${kpi('Gäste bedient heute', num(T.guests), `${T.lost} abgewiesen · ${T.angry} verärgert gegangen${T.deliveries ? ` · 🛵 ${T.deliveries} Lieferungen` : ''}${T.noShow ? ` · ${T.noShow} No-Shows` : ''}`)}
      ${kpi('Umsatz heute (netto)', eur(T.revFood + T.revDrinks, 0), `Trinkgeld fürs Team: ${eur(T.tips, 0)}`)}
      ${kpi('Bewertung heute', rating ? `${num(rating, 1)} ★` : '–', wait ? `Ø Wartezeit ${num(wait, 0)} Min.` : 'noch keine Gäste')}
    </div>
    <div class="cols">
      <div class="col">
        ${card('Gastraum', `
          ${tableMap}
          <div class="legend"><span><i class="seat"></i>frei</span><span><i class="seat st-seated"></i>wartet auf Bedienung</span>
          <span><i class="seat st-ordered"></i>wartet aufs Essen</span><span><i class="seat st-eating"></i>isst</span><span><i class="seat st-paying"></i>zahlt</span><span><i class="seat held"></i>reserviert</span></div>
          ${(() => { const up2 = (S.res || []).filter(r => (r.state === 'open' || r.state === 'held') && r.t > t - 15 * U.MIN).slice(0, 4); return up2.length ? `<p class="small mt8">📒 Nächste Reservierungen: ${up2.map(r => `<b>${U.fmtHM(U.mod(r.t))}</b> ${esc(r.name)} (${r.size})`).join(' · ')}</p>` : ''; })()}
          <p class="muted small">Erwartete Nachfrage gerade: <b>${num(I.acceptsGuests(t) ? demand : 0, 0)} Gäste/Std.</b>${!I.acceptsGuests(t) && open ? ' (Küchenschluss – keine neuen Gäste)' : ''}</p>`)}
        ${card('Team im Dienst', c.staffTime ? `
          <div class="team3">
            <div><span>👨‍🍳</span><b>${num(c.cooks, 1)}</b><small>Köche · Können ${num(c.cookSkill, 0)}</small></div>
            <div><span>🤵</span><b>${num(c.waiters, 1)}</b><small>Service · ${num(c.serviceCap, 0)} Gäste Kapazität</small></div>
            <div><span>🧽</span><b>${num(c.washers, 1)}</b><small>Spülen · ${num(c.washCap, 1)}/Min.</small></div>
            ${c.chef > 0.01 ? `<div><span>🧑‍🍳</span><b>${num(c.chef, 1)}</b><small>Küchenchef · +${num(c.chefBonus, 0)} Qualität</small></div>` : ''}
            ${c.bar > 0.01 ? `<div><span>🍸</span><b>${num(c.bar, 1)}</b><small>Bar · Cocktails ${c.bar >= 0.2 ? 'verfügbar' : 'kaum'}</small></div>` : ''}
          </div>
          <p class="muted small">Werte = durchschnittlich gleichzeitig anwesende Kräfte laut Schichtplan.${S.staff.filter(s => I.isSick(s, t)).length ? ` Krank: ${S.staff.filter(s => I.isSick(s, t)).map(s => esc(s.name)).join(', ')}.` : ''}${S.staff.filter(s => I.onVacation(s, t)).length ? ` Im Urlaub: ${S.staff.filter(s => I.onVacation(s, t)).map(s => esc(s.name)).join(', ')}.` : ''}</p>`
          : '<p class="muted">Gerade ist niemand im Dienst.</p>')}
        ${card('Hygiene & Geschirr', `
          <div class="kv"><span>Sauberkeit</span><b>${Math.round(S.clean)} %</b></div>${bar(S.clean)}
          <div class="kv"><span>Schmutziges Geschirr</span><b>${Math.round(S.dirty)} Teile</b></div>${bar(Math.max(0, 120 - S.dirty), 120)}
          <p class="muted small">${S.services.reinigung ? 'Reinigungsfirma reinigt jede Nacht.' : 'Gereinigt wird vor und nach der Öffnung. Spülkräfte halten den Geschirrberg klein.'}</p>`)}
      </div>
      <div class="col">
        ${card('Lage & Nachfrage', `
          <div class="weather">${S.forecast.slice(0, 4).map((w, k) => { const hol = GD.holidayOn(parseDay(w.date)); return `<div class="${k === 0 ? 'today' : ''}" ${hol ? `title="${esc(hol.name)}"` : ''}><small>${k === 0 ? 'Heute' : U.dayShort[parseDay(w.date).getDay()]}${hol ? ' 📅' : ''}</small><span>${I.WEATHER_NAMES[w.cond].split(' ')[0]}</span><b>${w.temp}°</b></div>`; }).join('')}</div>
          <div class="factors">${factors.map(([n, v]) => `<span class="${v > 1.02 ? 'up' : v < 0.98 ? 'down' : ''}">${n} <b>${mul(v)}</b></span>`).join('')}</div>
          ${effects.length || camps.length ? `<ul class="effects">${effects.map(e => `<li>${e.label} – bis ${relDay(e.until)}</li>`).join('')}</ul>` : ''}`)}
        ${card('Live-Ticker', `<ul class="feed">${S.log.slice(0, 40).map(l => `<li class="${l.type}"><time>${relDay(l.t).replace('heute ', '')}</time>${esc(l.text)}</li>`).join('')}</ul>`, 'feedcard')}
        ${(() => { const sg = T.seg || {}, tot = Object.values(sg).reduce((a, b) => a + b, 0);
          return card('Wer kommt heute?', tot ? `<div class="segbars">${Object.entries(GD.segments).map(([k, x]) => { const v = sg[k] || 0; return `<div title="${esc(x.name)}: ${v} Gäste"><span>${x.icon} ${x.name}</span>${bar(v, tot, 'mid')}<b>${pct(v / tot)}</b></div>`; }).join('')}</div>
            <p class="muted small">Familien und Studierende achten aufs Geld, Geschäftsleute haben wenig Zeit, Senioren lieben Kaffee & Kuchen, Studierende essen oft vegetarisch.</p>` : '<p class="muted">Heute noch keine Gäste.</p>'); })()}
        ${card(`🏆 Ziele <small class="inl">${Object.keys(S.goalsDone || {}).length} / ${GD.goals.length}</small>`, `<ul class="goals">${GD.goals.slice().sort((a, b) => !!(S.goalsDone || {})[a.id] - !!(S.goalsDone || {})[b.id]).slice(0, st.allGoals ? 99 : 5).map(g => { const d = (S.goalsDone || {})[g.id]; return `<li class="${d ? 'done' : ''}"><span>${g.icon}</span><div><b>${g.name}</b><small>${g.desc}${d ? ' · ✓ ' + relDay(d) : ''}</small></div></li>`; }).join('')}</ul>
          <button class="btn sm ghost" data-act="goals-all">${st.allGoals ? 'Weniger anzeigen' : 'Alle Ziele anzeigen'}</button>`)}
        ${card('Neueste Bewertungen', S.reviews.length ? `<ul class="reviews">${S.reviews.slice(0, 6).map(r => `<li>${stars(r.stars)} <span>${r.seg && GD.segments[r.seg] ? `<i title="${GD.segments[r.seg].name}">${GD.segments[r.seg].icon}</i> ` : ''}„${esc(r.text)}“</span><time>${relDay(r.t)}</time></li>`).join('')}</ul>` : '<p class="muted">Noch keine Bewertungen.</p>')}
      </div>
    </div>`;
  }

  /* ================= Öffnungszeiten ================= */
  function tabHours() {
    const S = Engine.S, wh = I.weeklyHours();
    const rows = ORDER_DAYS.map(d => {
      const h = S.hours[d];
      const ws = I.windowsFor(d);
      return `<tr class="${h.open ? '' : 'closed'}">
        <td><b>${U.dayNames[d]}</b></td>
        <td><label class="switch"><input type="checkbox" data-act="hours" data-day="${d}" data-f="open" ${h.open ? 'checked' : ''}><span></span></label></td>
        <td><input type="time" step="900" value="${h.from}" data-act="hours" data-day="${d}" data-f="from" ${h.open ? '' : 'disabled'}></td>
        <td><input type="time" step="900" value="${h.to === '24:00' ? '00:00' : h.to}" data-act="hours" data-day="${d}" data-f="to" ${h.open ? '' : 'disabled'}></td>
        <td><label class="chk"><input type="checkbox" data-act="hours" data-day="${d}" data-f="pause" ${h.pause ? 'checked' : ''} ${h.open ? '' : 'disabled'}> Pause</label></td>
        <td class="pz"><input type="time" step="900" value="${h.pFrom}" data-act="hours" data-day="${d}" data-f="pFrom" ${h.open && h.pause ? '' : 'disabled'}> – <input type="time" step="900" value="${h.pTo}" data-act="hours" data-day="${d}" data-f="pTo" ${h.open && h.pause ? '' : 'disabled'}></td>
        <td class="muted">${ws.length ? ws.map(w => U.fmtHM(w[0]) + '–' + U.fmtHM(w[1])).join(', ') : 'Ruhetag'}</td>
      </tr>`;
    }).join('');
    const openH = [0, 1, 2, 3, 4, 5, 6].reduce((a, d) => a + I.windowsFor(d).reduce((b, w) => b + (w[1] - w[0]) / 60, 0), 0);
    const closedToday = S.closedDay === U.dkey(S.time);
    return `
    <div class="kpis">
      ${kpi('Öffnungszeit pro Woche', num(openH, 1) + ' Std.', 'für Gäste geöffnet')}
      ${kpi('Arbeitszeit pro Woche', num(wh, 1) + ' Std.', 'inkl. 1 Std. Vorbereitung & 30 Min. Abschluss je Schicht')}
      ${kpi('Vollzeitkräfte pro Posten', num(wh / 40, 2), 'um einen Posten durchgehend zu besetzen')}
    </div>
    ${card('Wochenplan', `<table class="tbl stack hours"><thead><tr><th>Tag</th><th>Offen</th><th>Von</th><th>Bis</th><th></th><th>Pause</th><th>Ergebnis</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted small">„Bis 00:00“ bedeutet Schluss um Mitternacht. Ein früheres „Bis“ als „Von“ (z. B. 18:00–02:00) heißt: geöffnet über Mitternacht, bis höchstens 6 Uhr. Neue Gäste werden bis 30 Minuten vor Schluss eingelassen (Küchenschluss). Wer schon sitzt, wird zu Ende bedient – das Personal bleibt so lange (und wird bezahlt).</p>`)}
    ${card('Ausnahmen', `<div class="row gap"><button class="btn ${closedToday ? 'primary' : ''}" data-act="close-today">${closedToday ? '✅ Heute geschlossen – wieder öffnen' : '🚫 Heute ausnahmsweise schließen'}</button>
      <span class="muted small">Z. B. bei Personalmangel. Eingeplante Gruppen stehen dann vor verschlossener Tür!</span></div>
      ${(S.scheduled || []).length ? `<h4>Reservierungen</h4><ul class="effects">${S.scheduled.map(g => `<li>🚌 ${g.label}: ${g.size} Personen – ${relDay(g.t)}</li>`).join('')}</ul>` : ''}`)}
    ${card('📒 Reservierungen', `<div class="seg">${Object.entries({ aus: 'Keine Reservierungen', telefon: 'Reservierung möglich', gebuehr: 'Mit No-Show-Gebühr (15 €/Pers.)' }).map(([k, n]) => `<button class="${(S.resPolicy || 'telefon') === k ? 'on' : ''}" data-act="res-policy" data-k="${k}">${n}</button>`).join('')}</div>
      <p class="muted small">Etwa ${pct(I.resShare())} der Gäste reservieren${Engine.api.up('website') ? ' (mit Online-Reservierung über die Website)' : ' – mit „Website & Online-Reservierung“ (Verbesserungen) mehr'}. Ihr Tisch wird 10 Minuten vorher freigehalten. Rund ${pct(I.RES[S.resPolicy || 'telefon'].noshow)} erscheinen nicht – mit Gebühr kommen fast alle, es reservieren aber weniger.</p>
      ${(() => { const L = (S.res || []).filter(r => r.t > S.time - 2 * U.HOUR).slice(0, 14); return L.length ? `<table class="tbl slim"><tbody>${L.map(r => `<tr class="${r.state === 'noshow' ? 'off' : ''}"><td>${relDay(r.t)}</td><td>${esc(r.name)}${r.web ? ' 🌐' : ''}</td><td>${GD.segments[r.seg].icon} ${r.size} Pers.</td><td>${{ open: 'erwartet', held: '<span class="pill warn">Tisch bereit</span>', done: '<span class="pill green">da</span>', noshow: '<span class="pill red">nicht erschienen</span>' }[r.state]}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">Für heute liegen keine Reservierungen vor.</p>'; })()}`)}
    ${card('Tipps', `<ul class="tips"><li>Die meisten Gäste kommen mittags (12–13:30 Uhr) und abends (18–20:30 Uhr).</li>
      <li>Ein Ruhetag senkt die Wochenarbeitszeit – du brauchst dann weniger Personal pro Posten.</li>
      <li>Eine Mittagspause (geteilter Dienst) spart Personalstunden in ruhigen Nachmittagsstunden.</li>
      <li>Das Arbeitszeitgesetz erlaubt maximal 48 Std./Woche pro Person – Überstunden sind riskant.</li></ul>`)}`;
  }

  /* ================= Mitarbeiter ================= */
  function tabStaff() {
    const S = Engine.S, wh = I.weeklyHours(), C = I.CONTRACTS;
    const roleCov = r => S.staff.filter(s => (r === 'koch' ? (s.role === 'koch' || s.role === 'chef') : s.role === r) && !I.isAway(s, S.time)).reduce((a, s) => a + I.coverage(s), 0);
    let monthly = 0;
    for (const s of S.staff) monthly += s.wage * I.staffHours(s) * 4.33 * (1 + C[s.contract].share);
    const team = S.staff.map(s => {
      const sick = I.isSick(s, S.time), vac = I.onVacation(s, S.time), planned = s.vacFrom && s.vacFrom > S.time;
      const mw = I.marketWage(s.role, s.skill);
      return `<tr data-key="${s.id}">
        <td><b>${GD.roles[s.role].icon} ${esc(s.name)}</b><small>${GD.roles[s.role].name} · seit ${s.days || 0} Tagen${I.inProbation(s) ? ` · Probezeit bis ${new Date((s.hired || S.startTime) + GD.probationDays * U.DAY).toLocaleDateString('de-DE')}` : ''}</small></td>
        <td><select data-act="contract" data-id="${s.id}">${Object.entries(C).map(([k, c]) => `<option value="${k}" ${s.contract === k ? 'selected' : ''}>${c.name} (${c.hours} h)</option>`).join('')}</select>
          <small>deckt ${pct(I.coverage(s))} ab</small></td>
        <td>${bar(s.skill)}<small>Können ${Math.round(s.skill)}</small></td>
        <td>${bar(s.mot)}<small>Motivation ${Math.round(s.mot)} %</small></td>
        <td><input type="number" step="0.1" min="${GD.minWage}" value="${s.wage.toFixed(2)}" data-act="wage" data-id="${s.id}" class="w80"> €/h
          <small class="${s.wage < mw - 0.3 ? 'red-t' : s.wage > mw + 0.5 ? 'green-t' : ''}">Markt: ${eur(mw)}</small></td>
        <td>${sick ? `<span class="pill red">krank bis ${relDay(s.sickUntil)}</span>` : vac ? `<span class="pill warn">🏖️ Urlaub bis ${relDay(s.vacUntil)}</span>` : '<span class="pill green">einsatzbereit</span>'}
          <small>🏖️ ${Math.round(s.vac || 0)} Urlaubstage übrig${planned ? ` · Urlaub ab ${relDay(s.vacFrom)}` : ''}${(s.vac || 0) > 12 && new Date(S.time).getMonth() >= 8 ? ' · <span class="red-t">urlaubsreif</span>' : ''}</small></td>
        <td class="acts"><button class="btn sm" data-act="bonus" data-id="${s.id}" title="Motivation +14">Prämie 200 €</button>
          <button class="btn sm" data-act="train" data-id="${s.id}" ${s.trainedUntil > S.time ? 'disabled' : ''} title="Können verbessern">Schulung ${s.role === 'koch' ? '650' : '400'} €</button>
          <button class="btn sm" data-act="vacation" data-id="${s.id}" ${(s.vac || 0) < 6 || vac || sick || planned ? 'disabled' : ''} title="Ab morgen eine Woche Urlaub (6 Tage)">🏖️ Urlaub</button>
          <button class="btn sm danger" data-act="fire" data-id="${s.id}">Kündigen</button></td>
      </tr>`;
    }).join('');
    const apps = S.applicants.map(a => `<tr data-key="${a.id}">
        <td><b>${GD.roles[a.role].icon} ${esc(a.name)}</b><small>${GD.roles[a.role].name}${GD.roles[a.role].desc ? ' – ' + GD.roles[a.role].desc : ''}</small></td>
        <td>${bar(a.skill)}<small>Können ${a.skill}</small></td>
        <td>${eur(a.wage)} / h<small>≈ ${eur(a.wage * 40 * 4.33, 0)} brutto/Monat (Vollzeit)</small></td>
        <td><select id="ap-${a.id}">${Object.entries(C).map(([k, c]) => `<option value="${k}">${c.name} (${c.hours} h/Woche)</option>`).join('')}</select></td>
        <td class="muted small">verfügbar bis ${relDay(a.expires)}</td>
        <td><button class="btn sm primary" data-act="hire" data-id="${a.id}">Einstellen</button></td>
      </tr>`).join('');
    return `
    <div class="kpis">
      ${kpi('Team', S.staff.length + ' Personen', `${S.staff.filter(s => s.role === 'koch' || s.role === 'chef').length} Küche · ${S.staff.filter(s => s.role === 'kellner').length} Service · ${S.staff.filter(s => s.role === 'spueler').length} Spülen${S.staff.some(s => s.role === 'bar') ? ` · ${S.staff.filter(s => s.role === 'bar').length} Bar` : ''}`)}
      ${kpi('Küche besetzt', num(roleCov('koch'), 2), 'Köche gleichzeitig (Ø)', roleCov('koch') < 1 ? 'hot' : '')}
      ${kpi('Service besetzt', num(roleCov('kellner'), 2), 'Servicekräfte gleichzeitig (Ø)', roleCov('kellner') < 1 ? 'hot' : '')}
      ${kpi('Spüle besetzt', num(roleCov('spueler'), 2), 'Spülkräfte gleichzeitig (Ø)')}
      ${kpi('Personalkosten', eur(monthly, 0), 'pro Monat inkl. Arbeitgeberanteil')}
      ${kpi('Arbeitgeberattraktivität', Math.round(Marketing.employerScore(S)) + ' / 100', 'steigern über „Werben“ & faire Löhne')}
    </div>
    ${card('Schichtplanung', `<p>Dein Restaurant braucht <b>${num(wh, 1)} Arbeitsstunden pro Woche</b> und Posten. Eine Vollzeitkraft arbeitet ${S.overtime ? '48' : '40'} Std. –
      sie deckt also ${pct(Math.min(1, (S.overtime ? 48 : 40) / Math.max(1, wh)))} der Zeit ab. Das Spiel plant die Schichten automatisch.</p>
      <p class="muted small">Faustregel: Pro ~25–30 Plätzen 1 Koch und 1 Servicekraft gleichzeitig, ab ~40 Plätzen eine Spülkraft. Eine Küchenchefin hebt Qualität und Tempo, eine Barkraft verkauft mehr Getränke und macht Cocktails möglich. Kranke und Urlauber bekommen ihren Lohn weiter.</p>
      <p class="muted small">Jede Person hat ${GD.vacationDays} Urlaubstage im Jahr. Wer im Herbst noch viele Tage übrig hat, wird unzufrieden – Resturlaub verfällt zum Jahreswechsel. In den ersten ${GD.probationDays / 30} Monaten (Probezeit) gilt eine Kündigungsfrist von 2 statt 4 Wochen.</p>
      <label class="chk"><input type="checkbox" data-act="overtime" ${S.overtime ? 'checked' : ''}> Überstunden anordnen (+20 % Arbeitszeit, aber Motivation sinkt, mehr Krankheit, Risiko Zollkontrolle)</label>`)}
    ${card('Dein Team', S.staff.length ? `<div class="tscroll"><table class="tbl stack staff"><thead><tr><th>Name</th><th>Vertrag</th><th>Können</th><th>Motivation</th><th>Stundenlohn</th><th>Status</th><th></th></tr></thead><tbody>${team}</tbody></table></div>` : '<p class="muted">Noch niemand eingestellt. Wähle unten aus den Bewerbungen.</p>')}
    ${card('Bewerbungen', apps ? `<div class="tscroll"><table class="tbl stack"><thead><tr><th>Name</th><th>Können</th><th>Gehaltswunsch</th><th>Vertrag</th><th></th><th></th></tr></thead><tbody>${apps}</tbody></table></div>
      <p class="muted small">Neue Bewerbungen kommen fast täglich. Gesetzlicher Mindestlohn: ${eur(GD.minWage)} / Std. Minijobs haben 30 % pauschale Abgaben.</p>` : '<p class="muted">Gerade keine Bewerbungen. Morgen kommen bestimmt neue.</p>')}`;
  }

  /* ================= Speisekarte, Rezept-Baukasten & Katalog ================= */
  function amt(k, q) {
    const u = GD.products[k].unit;
    if (u === 'kg') return q < 1 ? `${num(q * 1000, q < 0.01 ? 1 : 0)} g` : `${num(q, 2)} kg`;
    if (u === 'l') return q < 1 ? `${num(q * 1000, 0)} ml` : `${num(q, 2)} l`;
    return `${num(q, 0)} ${u}`;
  }
  const unitPrice = k => `${eur(I.ingPrice(k))}/${GD.products[k].unit}`;
  function harmBadge(h) {
    const [cls, lab] = h >= 80 ? ['green', 'harmonisch'] : h >= 60 ? ['', 'stimmig'] : h >= 40 ? ['warn', 'gewagt'] : ['red', 'passt nicht'];
    return `<span class="pill ${cls}" title="Stimmigkeit ${Math.round(h)}/100">${lab} · ${Math.round(h)}</span>`;
  }
  const SLOT_NAMES = { main: 'Hauptbestandteil', side: 'Beilage', side2: '2. Beilage', extra: 'Extra / Topping' };
  const SLOT_POR = { main: 'm', side: 's', side2: 's', extra: 'x' };
  function emptyBuilder() { return { id: null, name: '', cat: 'H', size: 'M', main: null, side: null, side2: null, sauce: null, extras: [], mul: {}, method: 'standard', plating: 'standard', spices: {}, slot: 'main' }; }
  if (!st.builder) st.builder = emptyBuilder();
  st.catTab = st.catTab || 'alle';
  st.bmod = st.bmod || 'komp';
  st.catQ = st.catQ || '';
  st.catF = st.catF || {};
  st.catSort = st.catSort || 'name';
  st.spGroup = st.spGroup || 'alle';
  st.menuQ = st.menuQ || '';

  /* ---------- Suche: Groß/Klein, Umlaute und Akzente egal ---------- */
  const norm = v => String(v).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  const matchQ = (hay, q) => { const h = norm(hay); return norm(q).split(/\s+/).filter(Boolean).every(w => h.includes(w)); };
  function prodHay(p) {
    const w = [p.name, (GD.productCats[p.cat] || {}).name, GD.tagNames[p.tag], GD.kindNames[p.kind], p.unit === 'Stk' ? 'stück' : ''];
    if (!GD.isMeat(p)) w.push('vegetarisch veggie'); if (!GD.isAnimal(p)) w.push('vegan');
    if (p.season) w.push('saison saisonal'); if (p.prestige) w.push('luxus premium');
    if (/TK/.test(p.name)) w.push('tiefkühl tiefkuhl'); if (p.por.m) w.push('hauptbestandteil'); if (p.por.s) w.push('beilage'); if (p.por.x) w.push('extra topping');
    for (const k in GD.productTaste[p.id] || {}) w.push(GD.tastes[k].name, k);
    return w.filter(Boolean).join(' ');
  }
  function spiceHay(x) {
    const w = [x.name, 'gewürz würzen', GD.spiceGroups[x.group].name];
    for (const k in x.t) w.push(GD.tastes[k].name, k);
    if (x.animal) w.push('tierisch'); else if (!x.meat) w.push('vegan');
    return w.join(' ');
  }

  /* ---------- Beschreibung eines Rezepts ---------- */
  function recipeLine(r, plain) {
    const P = GD.products, e2 = plain ? (v => esc(v)) : (v => esc(v));
    const ic = k => plain ? '' : P[k].icon + ' ';
    const parts = [`${ic(r.main)}${e2(P[r.main].name)}`, `${ic(r.side)}${e2(P[r.side].name)}`];
    if (r.side2 && P[r.side2]) parts.push(`${ic(r.side2)}${e2(P[r.side2].name)}`);
    const sa = GD.sauces[r.sauce] || GD.sauces.ohne;
    parts.push(`${plain ? '' : sa.icon + ' '}${esc(sa.name)}`);
    let out = parts.join(' · ');
    if ((r.extras || []).length) out += ' · + ' + r.extras.map(e => ic(e) + e2(P[e].name)).join(', ');
    const sp = Object.keys(r.spices || {}).filter(k => GD.spices[k]);
    if (sp.length) out += ` · ${plain ? 'gewürzt mit' : '🧂'} ${sp.map(k => esc(GD.spices[k].name)).join(', ')}`;
    if (!plain) {
      const tags = [];
      if (r.method && r.method !== 'standard' && GD.methods[r.method]) tags.push(GD.methods[r.method].icon + ' ' + GD.methods[r.method].name);
      if (r.plating && r.plating !== 'standard' && GD.platings[r.plating]) tags.push(GD.platings[r.plating].icon + ' ' + GD.platings[r.plating].name);
      if (r.size && r.size !== 'M') tags.push(GD.sizes[r.size].name + 'e Portion');
      if (tags.length) out += ' · ' + tags.join(' · ');
    }
    return out;
  }
  function tasteSummary(t) {
    const W = { salzig: 'salzig', scharf: 'scharf', suess: 'süß', sauer: 'säuerlich', umami: 'herzhaft', aroma: 'würzig', rauch: 'rauchig' };
    const l = Object.keys(W).filter(k => t[k] >= 1.5 && !(k === 'salzig' && t[k] < 2.5)).sort((a, b) => t[b] - t[a]).slice(0, 4)
      .map(k => (t[k] >= 4.5 ? 'sehr ' : t[k] >= 3 ? 'kräftig ' : 'leicht ') + W[k]);
    return l.length ? l.join(', ') : 'mild';
  }

  /* ---------- Baukasten ---------- */
  function builderTmp(b) {
    return { cat: b.cat, size: b.size, main: b.main, side: b.side, side2: b.side2, sauce: b.sauce || 'ohne', extras: b.extras, mul: b.mul, method: b.method, plating: b.plating, spices: b.spices };
  }
  function builderHtml() {
    const S = Engine.S, b = st.builder, P = GD.products;
    const complete = b.main && b.side && b.sauce;
    const tmp = builderTmp(b);
    const qOf = (k, role) => { const x = I.recipeParts(tmp).find(y => y.k === k && y.role === role); return x ? x.q : 0; };
    const mainTag = b.main ? P[b.main].tag : null;
    const nSp = Object.keys(b.spices).length;
    const mods = [['komp', '🧩', 'Zutaten', [b.main, b.side, b.side2].filter(Boolean).length + b.extras.length],
      ['zub', '🔥', 'Zubereitung', b.method !== 'standard' ? 1 : 0], ['wuerz', '🧂', 'Würzung', nSp], ['anr', '🍽️', 'Anrichten', b.plating !== 'standard' ? 1 : 0]];

    const slotRow = (slot, content, opt) => `<div class="slot ${b.slot === slot ? 'active' : ''}" data-act="b-slot" data-k="${slot}">
        <div class="slabel">${SLOT_NAMES[slot]}${opt ? ' <small>(optional)</small>' : ''}</div><div class="scontent">${content}</div></div>`;
    const chip = (k, slot) => {
      const q = qOf(k, slot), m = (b.mul || {})[k] || 1;
      return `<span class="chip">${P[k].icon} ${esc(P[k].name)} <small>${amt(k, q)} · ${eur(q * I.ingPrice(k))}</small>
        <span class="amt"><button data-act="b-amt" data-k="${k}" data-d="-1" title="Weniger" ${m <= GD.amountSteps[0] ? 'disabled' : ''}>−</button><b>${Math.round(m * 100)} %</b><button data-act="b-amt" data-k="${k}" data-d="1" title="Mehr" ${m >= GD.amountSteps[GD.amountSteps.length - 1] ? 'disabled' : ''}>+</button></span>
        <button class="x" data-act="b-clear" data-slot="${slot}" data-k="${k}" title="Entfernen">×</button></span>`;
    };
    const empty = '<span class="muted">– aus dem Katalog wählen –</span>';
    const sauceOpts = (sweet) => Object.entries(GD.sauces).filter(([, x]) => !x.none && !!x.sweet === sweet).map(([k, x]) =>
      `<option value="${k}" ${b.sauce === k ? 'selected' : ''}>${x.icon} ${x.name} (${eur(x.cost)})${mainTag ? (x.fits.includes(mainTag) ? ' ✓' : '') : ''}</option>`).join('');

    let body = '';
    if (st.bmod === 'komp') {
      body = `
      ${slotRow('main', b.main ? chip(b.main, 'main') : empty)}
      ${slotRow('side', b.side ? chip(b.side, 'side') : empty)}
      ${slotRow('side2', b.side2 ? chip(b.side2, 'side2') : '<span class="muted small">z. B. Gemüse oder Salat zusätzlich zur Sättigungsbeilage</span>', true)}
      <div class="slot"><div class="slabel">Sauce</div><div class="scontent"><select data-act="b-sauce"><option value="" ${b.sauce ? '' : 'selected'}>– Sauce wählen (${Object.keys(GD.sauces).length - 1}) –</option>
        <option value="ohne" ${b.sauce === 'ohne' ? 'selected' : ''}>⭕ Ohne Sauce</option>
        <optgroup label="Herzhaft">${sauceOpts(false)}</optgroup><optgroup label="Süß">${sauceOpts(true)}</optgroup></select>
        ${mainTag ? '<small>✓ = passt zum gewählten Hauptbestandteil</small>' : ''}</div></div>
      ${slotRow('extra', (b.extras.length ? b.extras.map(e => chip(e, 'extra')).join('') : '') + (b.extras.length < GD.maxExtras ? `<span class="muted small">optional, bis zu ${GD.maxExtras} (z. B. Trüffel, Parmesan, Nüsse)</span>` : ''), true)}
      <p class="muted small">Mit <b>− / +</b> an jeder Zutat änderst du die Menge (50–200 %). Klicke einen Platz an und wähle rechts im Katalog ein Produkt.</p>`;
    } else if (st.bmod === 'zub') {
      const m = b.main && P[b.main];
      body = `<p class="muted small">Wie wird ${m ? `<b>${esc(m.name)}</b>` : 'der Hauptbestandteil'} gegart? Das verändert Geschmack, Zubereitungszeit und Kosten.</p>
      <div class="mgrid">${Object.entries(GD.methods).map(([k, x]) => {
        let fit = '';
        if (m && k !== 'standard') {
          if (k === 'roh') fit = (GD.rawOk.includes(b.main) || m.tag === 'veggie' || m.tag === 'dessert' || (m.t || 0) <= 2) ? '<span class="pill green">✓ passt</span>' : '<span class="pill red">✗ ungeeignet</span>';
          else fit = (x.bad || []).includes(m.tag) ? '<span class="pill red">✗ ungeeignet</span>' : (x.fits.includes('*') || x.fits.includes(m.tag)) ? '<span class="pill green">✓ passt</span>' : '';
        }
        const typ2 = (x.themes || []).includes(S.theme) ? '<span class="pill warn">typisch</span>' : '';
        return `<button class="choice mc ${b.method === k ? 'sel' : ''}" data-act="b-method" data-k="${k}"><b>${x.icon} ${x.name}</b><small>${x.desc}</small>
          <span class="mt">${x.time !== 1 ? `Zeit ×${num(x.time, 2)}` : 'Zeit normal'}${x.cost ? ` · +${eur(x.cost)}` : ''}${x.price ? ` · Preis +${Math.round((x.price - 1) * 100)} %` : ''}</span><span>${fit} ${typ2}</span></button>`;
      }).join('')}</div>`;
    } else if (st.bmod === 'wuerz') {
      const t = I.tasteProfile(tmp), sweet = b.cat === 'D' || (b.main && P[b.main].tag === 'dessert');
      const th = I.theme();
      const rows = Object.entries(GD.tastes).map(([k, x]) => {
        const v = t[k] || 0;
        return `<div class="trow"><span class="tl">${x.icon} ${x.name}</span><div class="tbar ${k}"><span style="width:${U.clamp(v / 8 * 100, 0, 100).toFixed(0)}%"></span></div>
          <span class="tw">${I.tasteWord(v)}</span><button class="btn sm" data-act="b-taste" data-k="${k}" data-d="-1" aria-label="${x.name} weniger">−</button><button class="btn sm" data-act="b-taste" data-k="${k}" data-d="1" aria-label="${x.name} mehr">+</button></div>`;
      }).join('');
      const chosen = Object.keys(b.spices).filter(k => GD.spices[k]).map(k => { const x = GD.spices[k], l = b.spices[k];
        return `<span class="chip">${x.icon} ${esc(x.name)} <span class="lvl">${[1, 2, 3].map(n => `<button class="${l === n ? 'on' : ''}" data-act="b-splvl" data-k="${k}" data-l="${n}" title="${GD.spiceLevels[n]}">${GD.spiceLevels[n]}</button>`).join('')}</span>
          <button class="x" data-act="b-spdel" data-k="${k}" title="Entfernen">×</button></span>`; }).join('');
      const typical = (th.spices || []).filter(k => !b.spices[k]).map(k => `<button class="btn xs" data-act="b-spice" data-k="${k}">+ ${GD.spices[k].icon} ${esc(GD.spices[k].name)}</button>`).join(' ');
      body = `<p class="muted small">Schnellregler: <b>+</b> gibt das passende Gewürz dazu (z. B. Chili für Schärfe, Zucker zum Süßen, Salz), <b>−</b> nimmt es zurück. Die Grundwürzung (Salz, Pfeffer, Öl) ist immer dabei. ${sweet ? 'Bei Desserts zählt vor allem die Süße.' : `Schärfe-Toleranz deiner Gäste (${esc(th.name)}): ${['mild', 'mild', 'leicht scharf', 'mittel', 'scharf', 'sehr scharf'][th.heat ?? 2]}.`}</p>
      <div class="taste">${rows}</div>
      <h4 class="sub">Gewürze im Gericht <small class="muted">(${Object.keys(b.spices).length}/${GD.maxSpices})</small></h4>
      <div>${chosen || '<span class="muted small">Noch keine – nutze die Regler oder das Gewürzregal rechts.</span>'}</div>
      ${typical ? `<h4 class="sub">Typisch ${esc(th.name)}</h4><div class="row gap wrap">${typical}</div>` : ''}
      <p class="muted small mt8">Gewürze kommen aus dem Grundvorrat – kein Lagerplatz nötig, die Kosten werden pro Portion verbucht.</p>`;
    } else {
      body = `<p class="muted small">Wie kommt das Gericht zum Gast? Die Anrichtung beeinflusst Zubereitungszeit, Preiserwartung und welche Gäste es bestellen.</p>
      <div class="mgrid">${Object.entries(GD.platings).map(([k, x]) => {
        const fit = (x.bad || []).includes(S.type) ? '<span class="pill red">passt nicht zu deinem Betrieb</span>' : (x.fits || []).includes(S.type) ? '<span class="pill green">✓ passt zu deinem Betrieb</span>' : '';
        return `<button class="choice mc ${b.plating === k ? 'sel' : ''}" data-act="b-plating" data-k="${k}"><b>${x.icon} ${x.name}</b><small>${x.desc}</small>
          <span class="mt">${x.time ? `${x.time > 0 ? '+' : ''}${num(x.time, 1)} Min.` : 'keine Extrazeit'}${x.cost ? ` · +${eur(x.cost)}` : ''}${x.price !== 1 ? ` · Preis ${x.price > 1 ? '+' : ''}${Math.round((x.price - 1) * 100)} %` : ''}</span><span>${fit}</span></button>`;
      }).join('')}</div>`;
    }

    let calc = '<p class="muted small">Wähle Hauptbestandteil, Beilage und Sauce – dann siehst du hier Kosten, Preisvorschlag, Geschmack und Stimmigkeit.</p>';
    if (complete) {
      const cost = I.recipeCost(tmp), exp = I.expectedPrice(tmp), h = I.recipeHarmony(tmp);
      calc = `<div class="calc">
        <div><small>Wareneinsatz</small><b>${eur(cost)}</b></div>
        <div><small>Gäste erwarten</small><b>${eur(exp)}</b></div>
        <div><small>Quote bei diesem Preis</small><b>${pct(cost / (exp / (1 + GD.vatFood)))}</b></div>
        <div><small>Zubereitung</small><b>${Math.round(I.recipeTime(tmp))} Min.</b></div>
      </div>
      <div class="kv"><span>Stimmigkeit</span>${harmBadge(h.score)}</div>${bar(h.score)}
      <div class="kv"><span>Geschmack</span><b>${tasteSummary(h.taste)}</b></div>
      <div class="kv"><span>Ernährung</span>${(() => { const d = I.dietOf(tmp); return d.vegan ? '<span class="pill green">🌱 vegan</span>' : d.veg ? '<span class="pill">🥕 vegetarisch</span>' : '<span class="pill">mit Fleisch/Fisch</span>'; })()}</div>
      <ul class="notes">${h.notes.map(n => `<li class="${n[0] === '+' ? 'green-t' : 'red-t'}">${n[0] === '+' ? '✓' : '✗'} ${esc(n[1])}</li>`).join('')}</ul>`;
    }
    return `
      <div class="row gap wrap"><input type="text" class="grow" maxlength="50" placeholder="Name des Gerichts, z. B. Rinderfilet mit Trüffel" value="${esc(b.name)}" data-act="b-name"></div>
      <div class="row gap wrap mt8">
        <div class="seg">${[['V', 'Vorspeise'], ['H', 'Hauptgericht'], ['D', 'Dessert']].map(([k, n]) => `<button class="${b.cat === k ? 'on' : ''}" data-act="b-cat" data-k="${k}">${n}</button>`).join('')}</div>
        <div class="seg" title="Portionsgröße">${Object.entries(GD.sizes).map(([k, z]) => `<button class="${b.size === k ? 'on' : ''}" data-act="b-size" data-k="${k}">${z.name}</button>`).join('')}</div></div>
      <div class="seg wide bmods mt8">${mods.map(([k, ic, n, c]) => `<button class="${st.bmod === k ? 'on' : ''}" data-act="b-mod" data-k="${k}">${ic} ${n}${c ? ` <i>${c}</i>` : ''}</button>`).join('')}</div>
      <div class="bmod">${body}</div>
      ${calc}
      <div class="row gap end2">
        <button class="btn" data-act="b-new">${b.id ? 'Bearbeitung abbrechen' : 'Leeren'}</button>
        <button class="btn primary" data-act="b-save" ${complete && b.name ? '' : 'disabled'}>${b.id ? 'Änderungen speichern' : 'Rezept speichern'}</button>
      </div>`;
  }

  /* ---------- Katalog mit Suche, Filtern und Gewürzregal ---------- */
  function spiceItem(x) {
    const b = st.builder, th = I.theme(), has = !!b.spices[x.id];
    const tt = Object.entries(x.t).map(([k, v]) => `<span class="role">${GD.tastes[k].icon} ${GD.tastes[k].name}${v >= 1.5 ? ' ++' : ''}</span>`).join('');
    return `<div class="prod" data-key="sp-${x.id}">
      <div class="pi">${x.icon}</div>
      <div class="pn"><b>${esc(x.name)}</b> ${(th.spices || []).includes(x.id) ? '<span class="pill warn">typisch</span>' : ''}${x.prestige ? ' <span class="pill gold">edel</span>' : ''}${x.animal ? ' <span class="pill" title="nicht vegan">tierisch</span>' : ''}${x.meat ? ' <span class="pill" title="nicht vegetarisch">mit Fisch</span>' : ''}
        <small>${GD.spiceGroups[x.group].icon} ${GD.spiceGroups[x.group].name} · ab ${eur(x.cost)}/Portion</small><div class="roles">${tt}</div></div>
      <div class="pb">${has ? '<span class="pill green">✓ im Gericht</span>' : `<button class="btn sm primary" data-act="b-spice" data-k="${x.id}">Hinzufügen</button>`}</div></div>`;
  }
  function catalogHtml() {
    const S = Engine.S, b = st.builder, P = GD.products, F = st.catF;
    const por = SLOT_POR[b.slot] || 'm';
    const f = b.slot === 'extra' ? 1 : GD.catFactor[b.cat];
    const month = new Date(S.time).getMonth();
    const q = st.catQ.trim();
    const mainTag = b.main ? P[b.main].tag : null;
    const spiceMode = st.catTab === 'gewuerze' && !q;
    let items = Object.values(P).filter(p => p.cat !== 'drinks' && !p.legacy && GD.productCats[p.cat]);
    if (q) items = items.filter(p => matchQ(prodHay(p), q));
    else if (st.catTab !== 'alle') items = items.filter(p => p.cat === st.catTab);
    if (F.fit) items = items.filter(p => p.por[por]);
    if (F.veg) items = items.filter(p => !GD.isMeat(p));
    if (F.vegan) items = items.filter(p => !GD.isAnimal(p));
    if (F.stock) items = items.filter(p => I.stockQty(p.id) > 0);
    if (F.season) items = items.filter(p => !p.season || p.season.includes(month));
    const ppp = p => p.por[por] ? p.por[por] * f * I.ingPrice(p.id) : Infinity;
    if (st.catSort === 'preis') items.sort((x, y) => ppp(x) - ppp(y));
    else if (st.catSort === 'preisab') items.sort((x, y) => (ppp(y) === Infinity ? -1 : ppp(y)) - (ppp(x) === Infinity ? -1 : ppp(x)));
    else if (st.catSort === 'name') items.sort((x, y) => x.name.localeCompare(y.name, 'de'));
    let spices = Object.values(GD.spices);
    if (q) spices = spices.filter(x => matchQ(spiceHay(x), q));
    else if (st.spGroup !== 'alle') spices = spices.filter(x => x.group === st.spGroup);
    if (F.vegan) spices = spices.filter(x => !x.animal && !x.meat);
    if (F.veg) spices = spices.filter(x => !x.meat);
    if (st.catSort === 'name') spices.sort((x, y) => x.name.localeCompare(y.name, 'de'));
    else if (st.catSort === 'preis') spices.sort((x, y) => x.cost - y.cost);
    else if (st.catSort === 'preisab') spices.sort((x, y) => y.cost - x.cost);

    const prodRow = p => {
      const usable = !!p.por[por];
      const roles = [['m', 'H'], ['s', 'B'], ['x', 'E']].filter(([r]) => p.por[r]).map(([r, l]) => `<span class="role" title="${{ m: 'Hauptbestandteil', s: 'Beilage', x: 'Extra' }[r]}">${l} ${amt(p.id, p.por[r] * (r === 'x' ? 1 : GD.catFactor[b.cat]))}</span>`).join('');
      const season = p.season ? (p.season.includes(month) ? '<span class="pill green">Saison</span>' : `<span class="pill red">außer Saison ×${num(p.off, 1)}</span>`) : '';
      const fits = (b.slot === 'side' || b.slot === 'side2') && mainTag && p.kind && (GD.sideFits[mainTag] || []).includes(p.kind) ? ' <span class="pill green">passt</span>' : '';
      const diet = !GD.isAnimal(p) ? ' <span class="dot" title="vegan">🌱</span>' : !GD.isMeat(p) ? ' <span class="dot" title="vegetarisch">🥕</span>' : '';
      const stockQ = I.stockQty(p.id);
      const inRecipe = [b.main, b.side, b.side2, ...b.extras].includes(p.id);
      return `<div class="prod ${usable ? '' : 'dim'}" data-key="${p.id}">
        <div class="pi">${p.icon}</div>
        <div class="pn"><b>${esc(p.name)}</b>${diet} ${season}${p.prestige ? ' <span class="pill gold">Luxus</span>' : ''}${fits}${inRecipe ? ' <span class="pill warn">im Gericht</span>' : ''}
          <small>${q || st.catTab === 'alle' ? `${GD.productCats[p.cat].icon} ${GD.productCats[p.cat].name} · ` : ''}${unitPrice(p.id)} · ${p.cool ? '❄️' : '📦'} ${p.shelf >= 365 ? 'lange haltbar' : p.shelf + ' Tage'}${stockQ > 0 ? ` · Lager: ${amt(p.id, stockQ)}` : ''}</small>
          <div class="roles">${roles}</div></div>
        <div class="pb">${usable ? `<small>${eur(p.por[por] * f * I.ingPrice(p.id))}/Portion</small><button class="btn sm primary" data-act="b-pick" data-k="${p.id}">Wählen</button>` : `<small class="muted">nicht als ${SLOT_NAMES[b.slot]}</small>`}</div>
      </div>`;
    };
    const fchip = (k, label) => `<button class="fchip ${F[k] ? 'on' : ''}" data-act="cat-f" data-k="${k}" aria-pressed="${F[k] ? 'true' : 'false'}">${label}</button>`;
    let list;
    if (spiceMode) {
      list = `<div class="seg wide sgroups">${[['alle', '✳️', 'Alle'], ...Object.entries(GD.spiceGroups).map(([k, g]) => [k, g.icon, g.name])].map(([k, ic, n]) => `<button class="${st.spGroup === k ? 'on' : ''}" data-act="sp-group" data-k="${k}">${ic} ${n}</button>`).join('')}</div>
        <p class="muted small">${spices.length} Gewürze · Stufe (dezent/normal/kräftig) stellst du links unter „Würzung“ ein.</p>
        <div class="catalog">${spices.map(spiceItem).join('') || '<p class="muted">Nichts gefunden.</p>'}</div>`;
    } else {
      const sp = q ? spices : [];
      list = `<p class="muted small">Aktiver Platz: <b>${SLOT_NAMES[b.slot] || 'Hauptbestandteil'}</b> · ${items.length} Produkt${items.length === 1 ? '' : 'e'}${q ? ` und ${sp.length} Gewürz${sp.length === 1 ? '' : 'e'} zu „${esc(q)}“` : ''} · Preise netto im Großhandel${S.location === 'kueste' ? ' (Fisch & Meeresfrüchte an der Küste 30 % günstiger)' : ''}.</p>
        <div class="catalog">${items.map(prodRow).join('')}
          ${sp.length ? `<h4 class="sub cat-h">🧂 Gewürzregal</h4>${sp.map(spiceItem).join('')}` : ''}
          ${!items.length && !sp.length ? `<p class="muted">Nichts gefunden${Object.values(F).some(Boolean) ? ' – probier es ohne Filter' : ''}.</p>` : ''}</div>`;
    }
    return `<div class="searchbox"><span aria-hidden="true">🔍</span><input type="search" data-act="cat-search" value="${esc(st.catQ)}" placeholder="Suchen: z. B. Lachs, Käse, vegan, scharf, Beilage …" aria-label="Katalog durchsuchen">${q ? '<button class="x" data-act="cat-clear" title="Suche löschen">×</button>' : ''}</div>
      <div class="seg wide ctabs">${[['alle', '✳️', 'Alle'], ...Object.entries(GD.productCats).map(([k, c]) => [k, c.icon, c.name]), ['gewuerze', '🧂', 'Gewürzregal']].map(([k, ic, n]) => `<button class="${st.catTab === k && !q ? 'on' : ''}" data-act="cat-tab" data-k="${k}">${ic} ${n}</button>`).join('')}</div>
      <div class="row gap wrap fbar">${spiceMode ? '' : fchip('fit', '✓ passt zum Platz')}${fchip('veg', '🥕 vegetarisch')}${fchip('vegan', '🌱 vegan')}${spiceMode ? '' : fchip('stock', '📦 auf Lager') + fchip('season', '🗓️ Saison')}
        <select data-act="cat-sort" aria-label="Sortierung"><option value="name" ${st.catSort === 'name' ? 'selected' : ''}>A–Z</option><option value="preis" ${st.catSort === 'preis' ? 'selected' : ''}>Preis ↑</option><option value="preisab" ${st.catSort === 'preisab' ? 'selected' : ''}>Preis ↓</option><option value="katalog" ${st.catSort === 'katalog' ? 'selected' : ''}>Katalog-Reihenfolge</option></select></div>
      ${list}`;
  }

  function tabMenu() {
    const S = Engine.S;
    const sold7 = {};
    for (const h of S.history.slice(-7)) for (const k in (h.dishes || {})) sold7[k] = (sold7[k] || 0) + h.dishes[k];
    const act = I.activeRecipes();
    const mq = st.menuQ.trim();
    const rowsFor = cat => S.recipes.filter(r => r.cat === cat && (!mq || matchQ(r.name + ' ' + recipeLine(r, true), mq))).map(r => {
      const cost = I.recipeCost(r), net = r.price / (1 + GD.vatFood), exp = I.expectedPrice(r), ratio = r.price / exp;
      const h = I.recipeHarmony(r).score, can = I.canCook(r);
      return `<tr class="${r.on ? '' : 'off'} ${st.builder.id === r.id ? 'editing' : ''}" data-key="${r.id}">
        <td><label class="switch"><input type="checkbox" data-act="dish" data-id="${r.id}" ${r.on ? 'checked' : ''}><span></span></label></td>
        <td><b>${esc(r.name)}</b>${(() => { const d = I.dietOf(r); return d.vegan ? ' <span class="pill green" title="vegan">🌱 vegan</span>' : d.veg ? ' <span class="pill" title="vegetarisch">🥕 veggie</span>' : ''; })()}${S.lunch.on && S.lunch.id === r.id ? ' <span class="pill warn">Mittagstisch</span>' : ''}<small>${recipeLine(r)}</small></td>
        <td>${harmBadge(h)}</td>
        <td>${eur(cost)}<small>${pct(cost / net)} vom Netto</small></td>
        <td class="nowrap"><input type="number" step="0.1" min="0.5" value="${r.price.toFixed(2)}" data-act="price" data-id="${r.id}" class="w80" aria-label="Preis ${esc(r.name)}"> €
          ${Math.abs(r.price - I.nicePrice(exp)) > 0.15 ? `<button class="btn xs" data-act="price-exp" data-id="${r.id}" title="Auf Gästeerwartung setzen (${eur(I.nicePrice(exp))})">≈ ${num(I.nicePrice(exp), 2)}</button>` : ''}</td>
        <td><span class="${ratio > 1.12 ? 'red-t' : ratio < 0.92 ? 'green-t' : ''}">${eur(exp)}</span><small>${ratio > 1.12 ? 'zu teuer' : ratio < 0.92 ? 'günstig' : 'angemessen'}</small></td>
        <td>${S.today.dishes[r.id] || 0} / ${sold7[r.id] || 0}</td>
        <td>${!r.on ? '<span class="muted small">nicht auf Karte</span>' : can ? '<span class="pill green">lieferbar</span>' : '<span class="pill red">ausverkauft</span>'}</td>
        <td class="acts"><button class="btn sm" data-act="r-edit" data-id="${r.id}" title="Im Baukasten bearbeiten">✏️</button><button class="btn sm" data-act="r-copy" data-id="${r.id}" title="Als Vorlage für ein neues Rezept nutzen">📄</button><button class="btn sm ghost" data-act="r-del" data-id="${r.id}" title="Rezept löschen">🗑️</button></td>
      </tr>`;
    }).join('');
    const section = (cat, title) => {
      const rows = rowsFor(cat);
      return rows ? `<tr class="grp"><td colspan="9">${title}</td></tr>${rows}` : '';
    };
    const avgH = act.length ? act.reduce((a, r) => a + I.recipeHarmony(r).score, 0) / act.length : 0;
    const avgQ = act.length ? act.reduce((a, r) => a + I.recipeCost(r) / (r.price / (1 + GD.vatFood)), 0) / act.length : 0;
    const dc = I.dietCoverage();
    return `
    <div class="kpis">
      ${kpi('Auf der Karte', `${act.length} / ${GD.maxOnMenu}`, `${S.recipes.length} Rezepte gespeichert (max. ${GD.maxRecipes})`)}
      ${kpi('Ø Stimmigkeit', act.length ? Math.round(avgH) + ' / 100' : '–', 'gute Kombinationen schmecken besser & verkaufen sich')}
      ${kpi('Ø Wareneinsatzquote', act.length ? pct(avgQ) : '–', 'üblich: 25–32 % (ohne Getränke)')}
      ${kpi('Preiswirkung auf Nachfrage', mul(I.priceDemandMul()), 'unter ×1 = Gäste finden es teuer')}
      ${kpi('Für alle etwas?', `${dc.veg ? '🥕✓' : '🥕✗'} ${dc.vegan ? '🌱✓' : '🌱✗'}`, `vegetarisches ${dc.veg ? 'vorhanden' : 'fehlt'} · veganes ${dc.vegan ? 'vorhanden' : 'fehlt'} (Hauptgericht)`, dc.veg ? '' : 'hot')}
    </div>
    ${card('📜 Deine Speisekarte', S.recipes.length ? `${S.recipes.length > 5 ? `<div class="searchbox sm"><span aria-hidden="true">🔍</span><input type="search" data-act="menu-search" value="${esc(st.menuQ)}" placeholder="Gerichte suchen (Name oder Zutat) …" aria-label="Gerichte suchen">${mq ? '<button class="x" data-act="menu-clear" title="Suche löschen">×</button>' : ''}</div>` : ''}
      ${mq && !['V', 'H', 'D'].some(c => rowsFor(c)) ? `<p class="muted">Kein Gericht passt zu „${esc(mq)}“.</p>` : ''}<div class="tscroll"><table class="tbl stack menu"><thead><tr><th>Karte</th><th>Gericht</th><th>Stimmigkeit</th><th>Wareneinsatz</th><th>Preis (brutto)</th><th>Gäste erwarten</th><th>Verkauft heute / 7 T.</th><th>Lager</th><th></th></tr></thead>
      <tbody>${section('V', 'Vorspeisen')}${section('H', 'Hauptgerichte')}${section('D', 'Desserts')}</tbody></table></div>
      <div class="row gap wrap mt8"><button class="btn sm" data-act="price-all">Alle Preise auf Gästeerwartung setzen</button><button class="btn sm" data-act="menu-preview">🖨️ Speisekarte ansehen</button></div>
      <p class="muted small">Gäste erwarten einen Preis, der zu den Zutaten passt (7 % MwSt. inklusive). Stimmige Gerichte werden besser bewertet, öfter bestellt und dürfen etwas mehr kosten. Ein vegetarisches Hauptgericht auf der Karte bringt zusätzliche Gäste.</p>`
      : '<p class="muted">Noch keine Rezepte – erstelle unten dein erstes Gericht.</p>')}
    <div class="cols builder">
      <div class="col">${card(st.builder.id ? '✏️ Rezept bearbeiten' : '🧑‍🍳 Rezept-Baukasten', builderHtml())}</div>
      <div class="col">${card('🛒 Produktkatalog', catalogHtml())}</div>
    </div>
    ${card('🥤 Getränkekarte', `<div class="tscroll"><table class="tbl stack drinks"><thead><tr><th>Karte</th><th>Getränk</th><th>Preis (brutto)</th><th>Gäste erwarten</th><th>Einkauf / Marge</th><th>Heute verkauft</th></tr></thead><tbody>
      ${Object.entries(GD.drinkCats).map(([k, d]) => { const x = S.drinks[k], e = I.drinkExp(k), cost = I.ingPrice('getr_' + k), net = x.price / (1 + GD.vatDrinks), ratio = x.price / e;
        return `<tr class="${x.on ? '' : 'off'}" data-key="d-${k}"><td><label class="switch"><input type="checkbox" data-act="drink-on" data-k="${k}" ${x.on ? 'checked' : ''}><span></span></label></td>
          <td><b>${d.icon} ${d.name}</b>${d.bar ? `<small>${S.staff.some(s2 => s2.role === 'bar') ? 'Barkraft vorhanden ✓' : '<span class="red-t">braucht eine Barkraft</span>'}</small>` : ''}</td>
          <td class="nowrap"><input type="number" step="0.1" min="0.5" value="${x.price.toFixed(2)}" data-act="drink-price" data-k="${k}" class="w80" aria-label="Preis ${d.name}"> €</td>
          <td><span class="${ratio > 1.12 ? 'red-t' : ratio < 0.92 ? 'green-t' : ''}">${eur(e)}</span><small>${ratio > 1.12 ? 'zu teuer' : ratio < 0.92 ? 'günstig' : 'angemessen'}</small></td>
          <td>${eur(cost)}<small>${pct(1 - cost / net)} Rohertrag</small></td>
          <td>${(S.today.drinkN || {})[k] || 0}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="row gap wrap mt8"><button class="btn sm" data-act="drinks-exp">Getränkepreise auf Gästeerwartung setzen</button><span class="muted small">19 % MwSt. · Getränke bringen meist die höchste Marge. Morgens wird Kaffee getrunken, abends Bier, Wein und Cocktails.</span></div>`)}
    <div class="cols">
      <div class="col">${card('🍽️ Mittagstisch', (() => { const L = S.lunch, mains = S.recipes.filter(r => r.cat === 'H'), r = I.recipe(L.id); return `
        <div class="row gap wrap"><label class="switch"><input type="checkbox" data-act="lunch-on" ${L.on ? 'checked' : ''}><span></span></label><span>Montag bis Freitag ein günstiges Tagesgericht</span></div>
        <div class="row gap wrap mt8"><select data-act="lunch-dish"><option value="">– Gericht wählen –</option>${mains.map(x => `<option value="${x.id}" ${L.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
          <input type="number" step="0.1" min="1" value="${(L.price || 0).toFixed(2)}" data-act="lunch-price" class="w80" aria-label="Preis Mittagstisch"> €</div>
        <div class="row gap wrap mt8"><span class="small">von</span><input type="time" step="900" value="${L.from}" data-act="lunch-from"><span class="small">bis</span><input type="time" step="900" value="${L.to}" data-act="lunch-to"></div>
        <p class="muted small">${r ? `Gäste erwarten für den Mittagstisch etwa ${eur(I.lunchExp())} (15 % unter Karte). Wirkung: ${I.lunchBoost() >= 0 ? '+' : ''}${pct(I.lunchBoost())} Gäste mittags.` : 'Ein günstiges Mittagsgericht lockt Berufstätige – besonders in der Stadt.'}${L.on && I.lunchActive(S.time) ? ' <b class="green-t">Läuft gerade.</b>' : ''}</p>`; })())}</div>
      <div class="col">${card('🍹 Happy Hour', (() => { const H = S.happy; return `
        <div class="row gap wrap"><label class="switch"><input type="checkbox" data-act="happy-on" ${H.on ? 'checked' : ''}><span></span></label><span>Rabatt auf alkoholische Getränke</span></div>
        <div class="row gap wrap mt8"><span class="small">von</span><input type="time" step="900" value="${H.from}" data-act="happy-from"><span class="small">bis</span><input type="time" step="900" value="${H.to}" data-act="happy-to">
          <select data-act="happy-disc">${[0.2, 0.3, 0.4, 0.5].map(v => `<option value="${v}" ${Math.abs(H.disc - v) < 0.01 ? 'selected' : ''}>−${v * 100} %</option>`).join('')}</select></div>
        <p class="muted small">Lockt in der Zeit ca. +${pct(H.disc * 0.35)} Gäste an, die mehr und häufiger Alkohol bestellen – aber zum kleineren Preis.${H.on && I.happyNow(S.time) ? ' <b class="green-t">Läuft gerade.</b>' : ''}</p>`; })())}</div>
    </div>`;
  }

  /* ================= Lager ================= */
  function tabStock() {
    const S = Engine.S, P = GD.products;
    const upg = I.usagePerGuest();
    const relevant = new Set([...Object.keys(upg), ...Object.keys(S.stock).filter(k => I.stockQty(k) > 0.0005), ...S.orders.map(o => o.key)]);
    const keys = [...relevant].filter(k => P[k]).sort((a, b) => (P[a].cat > P[b].cat ? 1 : P[a].cat < P[b].cat ? -1 : P[a].name.localeCompare(P[b].name)));
    const rows = keys.map(k => {
      const ig = P[k], q = I.stockQty(k), pend = I.pendingQty(k);
      const soon = (S.stock[k] || []).filter(b => b.exp - S.time < U.DAY).reduce((a, b) => a + b.q, 0);
      const avg = I.avgUsage(k), today = S.usage[k] || 0;
      const reach = avg ? q / avg : null;
      const need = I.roundQty(k, (S.auto.target[k] || 0) - q - pend);
      const step = ig.unit === 'Stk' || ig.unit === 'Getränk' ? 1 : ig.price > 100 ? 0.01 : 0.05;
      return `<tr class="${upg[k] ? '' : 'off'}" data-key="${k}">
        <td><b>${ig.icon} ${esc(ig.name)}</b><small>${ig.cool ? '❄️ Kühlware' : '📦 Trockenlager'} · hält ${num(I.shelfDays(k), 0)} Tage${I.inSeason(k) ? '' : ' · außer Saison'}</small></td>
        <td><b class="${upg[k] && avg && q < avg ? 'red-t' : ''}">${amt(k, q)}</b>${soon > 0.0005 ? `<small class="red-t">${amt(k, soon)} verderben in &lt;24 h</small>` : ''}</td>
        <td>${avg !== null ? amt(k, avg) : '–'}<small>heute ${amt(k, today)}</small></td>
        <td>${reach !== null ? num(reach, 1) + ' Tage' : '–'}</td>
        <td>${unitPrice(k)}</td>
        <td>${pend ? `<span class="pill">${amt(k, pend)} unterwegs</span>` : (need > 0 ? '' : '–')}${need > 0 ? `<button class="btn xs refill" data-act="refill" data-k="${k}" title="Bis zur Zielmenge nachbestellen (Lieferung ${relDay(I.nextDelivery(S.time))})">＋ ${amt(k, need)} auffüllen</button>` : ''}</td>
        <td><input type="number" min="0" step="${step}" value="${+(S.auto.target[k] || 0).toFixed(3)}" data-act="target" data-k="${k}" class="w80"><small>${ig.unit}</small></td>
        <td class="order"><input type="number" min="0" step="${step}" placeholder="${ig.unit}" id="oq-${k}" class="w70" data-keep aria-label="Menge ${esc(ig.name)}">
          <button class="btn sm primary" data-act="order" data-k="${k}">Bestellen</button>
          <button class="btn sm" data-act="express" data-k="${k}" title="Lieferung in 2 Std., +35 %">Express</button>
          ${q > 0 ? `<button class="btn sm ghost" data-act="discard" data-k="${k}" title="Bestand entsorgen">🗑️</button>` : ''}</td>
      </tr>`;
    }).join('');
    const cc = I.capacity(true), dc = I.capacity(false), cu = I.usedCapacity(true), du = I.usedCapacity(false);
    const nd = I.nextDelivery(S.time);
    const drinkOpts = `<optgroup label="Getränke">${Object.keys(GD.drinkCats).map(k => `<option value="getr_${k}">${GD.drinkCats[k].icon} ${GD.drinkCats[k].name} (${unitPrice('getr_' + k)})</option>`).join('')}</optgroup>`;
    const allOpts = drinkOpts + Object.entries(GD.productCats).map(([c, cc2]) => `<optgroup label="${cc2.name}">${Object.values(P).filter(p => p.cat === c).map(p => `<option value="${p.id}">${p.icon} ${p.name} (${unitPrice(p.id)})</option>`).join('')}</optgroup>`).join('');
    return `
    <div class="kpis">
      ${kpi('Kühlung & TK', `${num(cu, 0)} / ${num(cc, 0)} kg`, bar(cu, cc, cu > cc * 0.9 ? 'low' : 'mid'), cu > cc * 0.9 ? 'hot' : '')}
      ${kpi('Trockenlager', `${num(du, 0)} / ${num(dc, 0)} kg`, bar(du, dc, du > dc * 0.9 ? 'low' : 'mid'))}
      ${kpi('Nächste Lieferung', relDay(nd), 'Bestellungen bis 22 Uhr · sonntags keine Lieferung')}
      ${kpi('Verderb heute', eur(S.today.waste, 0), 'Warenwert entsorgt')}
    </div>
    ${card('🚚 Lieferant', `<div class="supgrid">${Object.entries(GD.suppliers).map(([k, x]) => `<button class="choice ${(S.supplier || 'grossmarkt') === k ? 'sel' : ''}" data-act="supplier" data-k="${k}">
        <b>${x.icon} ${x.name}</b><small>${x.desc}</small>
        <span class="tags"><i>Preise ${x.price === 1 ? '±0' : (x.price > 1 ? '+' : '−') + Math.round(Math.abs(x.price - 1) * 100)} %</i><i>Qualität ${x.q > 0 ? '+' : ''}${x.q}</i>${x.shelf !== 1 ? `<i>Haltbarkeit ${x.shelf > 1 ? '+' : '−'}${Math.round(Math.abs(x.shelf - 1) * 100)} %</i>` : ''}${x.demand ? `<i>Gäste ${x.demand > 0 ? '+' : '−'}${num(Math.abs(x.demand) * 100, 0)} %</i>` : ''}</span></button>`).join('')}</div>
      <p class="muted small">Gilt für Lebensmittel (nicht für Getränke) ab der nächsten Bestellung. Bio und regional heben auch die Preise, die Gäste akzeptieren.</p>`)}
    ${card('Automatische Nachbestellung', `<div class="row gap center wrap">
      <label class="switch"><input type="checkbox" data-act="auto" ${S.auto.on ? 'checked' : ''}><span></span></label>
      <span>Jeden Abend um 21:00 Uhr wird auf die <b>Zielmenge</b> aufgefüllt (Bestand + unterwegs).</span>
      <label class="chk"><input type="checkbox" data-act="smart" ${S.auto.smart !== false ? 'checked' : ''}> Zielmengen automatisch an den Verbrauch anpassen</label>
      <button class="btn sm" data-act="recommend">Zielmengen für aktuelle Karte berechnen</button></div>
      <p class="muted small">Nach dem Ändern der Speisekarte solltest du die Zielmengen neu berechnen lassen. Kühlware verdirbt schnell – zu viel erzeugt Abfall, zu wenig „ausverkauft“. Ab 500 € Bestellwert gibt es 3 % Rabatt.</p>`)}
    ${card('Bestand', `<div class="tscroll"><table class="tbl stack stock"><thead><tr><th>Produkt</th><th>Bestand</th><th>Ø Verbrauch/Tag</th><th>Reicht</th><th>Einkaufspreis</th><th>Bestellt</th><th>Zielmenge</th><th>Bestellen</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="row gap wrap orderany"><span>Anderes Produkt bestellen:</span><select id="oq-any-k">${allOpts}</select>
        <input type="number" min="0" step="0.1" placeholder="Menge" id="oq-any" class="w80" data-keep>
        <button class="btn sm primary" data-act="order-any">Bestellen</button></div>
      <p class="muted small">Ausgegraute Produkte braucht deine aktuelle Karte nicht. Entnahme nach dem FIFO-Prinzip (älteste Ware zuerst).</p>`)}
    ${S.orders.length ? card('Offene Bestellungen', `<ul class="effects">${S.orders.slice().sort((a, b) => a.arrive - b.arrive).map(o => `<li>${o.express ? '⚡' : '🚚'} ${amt(o.key, o.qty)} ${GD.products[o.key].name} – Ankunft ${relDay(o.arrive)} (${eur(o.cost)})</li>`).join('')}</ul>`) : ''}`;
  }

  /* ================= Finanzen ================= */
  function chart(hist) {
    const W = 640, H = 190, pad = 28;
    if (hist.length < 1) return '<p class="muted">Noch keine abgeschlossenen Tage. Das Diagramm erscheint nach dem ersten Tageswechsel.</p>';
    const max = Math.max(100, ...hist.map(h => Math.max(h.rev, h.costs)));
    const bw = (W - pad * 2) / Math.max(hist.length, 14);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" preserveAspectRatio="none">`;
    for (let k = 0; k <= 4; k++) {
      const y = H - pad - (H - pad * 1.5) * k / 4;
      s += `<line x1="${pad}" x2="${W - 4}" y1="${y}" y2="${y}" class="grid"/><text x="2" y="${y + 3}" class="ax">${num(max * k / 4 / 1000, 1)}k</text>`;
    }
    hist.forEach((h, k) => {
      const x = pad + k * bw;
      const hr = (H - pad * 1.5) * h.rev / max, hc = (H - pad * 1.5) * h.costs / max;
      s += `<rect x="${x + bw * 0.1}" y="${H - pad - hr}" width="${bw * 0.38}" height="${hr}" class="rev"><title>${h.date}: Umsatz ${eur(h.rev, 0)}</title></rect>`;
      s += `<rect x="${x + bw * 0.5}" y="${H - pad - hc}" width="${bw * 0.38}" height="${hc}" class="cost"><title>${h.date}: Kosten ${eur(h.costs, 0)}</title></rect>`;
      if (hist.length <= 31 && (k % Math.ceil(hist.length / 10) === 0)) s += `<text x="${x + bw / 2}" y="${H - 8}" class="ax" text-anchor="middle">${h.date.slice(8)}.${h.date.slice(5, 7)}.</text>`;
    });
    return s + '</svg><div class="legend"><span><i class="sw rev"></i>Umsatz netto</span><span><i class="sw cost"></i>Betriebskosten</span></div>';
  }
  function tabFinance() {
    const S = Engine.S, T = S.today, H = S.history;
    let todayCost = 0; for (const k in T.costs) if (k !== 'invest') todayCost += T.costs[k];
    const todayRev = T.revFood + T.revDrinks;
    const last30 = H.slice(-30);
    const sumR = last30.reduce((a, h) => a + h.rev, 0), sumC = last30.reduce((a, h) => a + h.costs, 0);
    const CN = { wages: 'Personal', ingredients: 'Wareneinkauf', rent: 'Miete', fixed: 'Fixkosten', energy: 'Energie', marketing: 'Marketing', loans: 'Kreditraten', other: 'Sonstiges', invest: 'Investitionen', delivery: 'Lieferdienst-Provision', tax: 'Steuern' };
    const costMap = {};
    for (const h of last30) for (const k in h.costMap) costMap[k] = (costMap[k] || 0) + h.costMap[k];
    const fixed = GD.fixedMonthly.reduce((a, f) => a + f.amount, 0);
    const d = new Date(S.time), nextFirst = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const svc = Object.keys(S.services).filter(k => S.services[k]).reduce((a, k) => a + GD.services[k].monthly, 0);
    const loanRates = S.loans.reduce((a, l) => a + l.monthly, 0);
    return `
    <div class="kpis">
      ${kpi('Kontostand', `<span class="${S.money < 0 ? 'red-t' : ''}">${eur(S.money, 0)}</span>`, `davon USt-Rücklage ${eur(S.vatOwed, 0)} (fällig am 10.)`)}
      ${kpi('Heute', `<span class="${todayRev - todayCost < 0 ? 'red-t' : 'green-t'}">${eur(todayRev - todayCost, 0)}</span>`, `Umsatz ${eur(todayRev, 0)} · Kosten ${eur(todayCost, 0)}`)}
      ${kpi(`Letzte ${last30.length} Tage`, `<span class="${sumR - sumC < 0 ? 'red-t' : 'green-t'}">${eur(sumR - sumC, 0)}</span>`, `Umsatz ${eur(sumR, 0)} · Kosten ${eur(sumC, 0)}`)}
      ${kpi('Nächste Monatsabbuchung', eur(I.loc().rent * I.typ().rent * I.diff().costMul + fixed + svc + loanRates, 0), `am ${new Date(nextFirst).toLocaleDateString('de-DE')}`)}
    </div>
    <div class="cols">
      <div class="col">
        ${card('Umsatz & Kosten (letzte 30 Tage)', chart(last30))}
        ${card('Kostenstruktur (30 Tage)', Object.keys(costMap).length ? `<table class="tbl slim">${Object.entries(costMap).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
          `<tr><td>${CN[k] || k}</td><td class="r">${eur(v, 0)}</td><td class="r muted">${k === 'invest' || sumR < 500 ? '' : pct(v / sumR) + ' vom Umsatz'}</td></tr>`).join('')}</table>` : '<p class="muted">Noch keine Daten.</p>')}
        ${card('Tagesabschlüsse', H.length ? `<div class="tscroll"><table class="tbl slim"><thead><tr><th>Datum</th><th>Gäste</th><th>Umsatz</th><th>Kosten</th><th>Ergebnis</th><th>Ø ★</th></tr></thead><tbody>
          ${H.slice(-14).reverse().map(h => `<tr><td>${parseDay(h.date).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</td><td>${h.guests}${h.lost ? ` <small class="muted">(−${h.lost})</small>` : ''}</td><td>${eur(h.rev, 0)}</td><td>${eur(h.costs, 0)}</td><td class="${h.rev - h.costs < 0 ? 'red-t' : 'green-t'}">${eur(h.rev - h.costs, 0)}</td><td>${h.rating ? num(h.rating, 1) : '–'}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Noch kein Tag abgeschlossen.</p>')}
      </div>
      <div class="col">
        ${(() => { const Y = S.yearAcc, todayCostsY = Object.entries(T.costs).filter(([k]) => k !== 'invest' && k !== 'tax').reduce((a, [, v]) => a + v, 0);
          const Yn = { ...Y, rev: Y.rev + todayRev, costs: Y.costs + todayCostsY, invest: Y.invest + (T.costs.invest || 0) }, tx = I.taxFor(I.yearProfit(Yn));
          return card(`🧾 Jahr ${Y.y} bisher`, `<table class="tbl slim">
            <tr><td>Umsatz (netto)</td><td class="r">${eur(Yn.rev, 0)}</td></tr>
            <tr><td>Betriebskosten</td><td class="r">−${eur(Yn.costs, 0)}</td></tr>
            <tr><td>Abschreibung (Investitionen ÷ 5)</td><td class="r">−${eur(Yn.invest * 0.2, 0)}</td></tr>
            <tr><td><b>Gewinn vor Steuern</b></td><td class="r"><b class="${tx.profit < 0 ? 'red-t' : 'green-t'}">${eur(tx.profit, 0)}</b></td></tr>
            <tr><td>Einkommensteuer (geschätzt)</td><td class="r">${eur(tx.est, 0)}</td></tr>
            <tr><td>Gewerbesteuer (Hebesatz 400 %)</td><td class="r">${eur(tx.gew, 0)}</td></tr>
            <tr><td>Anrechnung Gewerbesteuer</td><td class="r">−${eur(tx.credit, 0)}</td></tr>
            <tr><td><b>Steuern fällig im Januar</b></td><td class="r"><b>${eur(tx.tax, 0)}</b></td></tr></table>
            <p class="muted small">Vereinfacht: Du führst das Restaurant als Einzelunternehmen. Leg genug zur Seite – die Steuer wird am Jahresanfang auf einmal abgebucht.</p>`); })()}
        ${card('Monatliche Fixkosten', `<table class="tbl slim">
          <tr><td>Miete (${I.loc().name}, ${I.typ().name})</td><td class="r">${eur(I.loc().rent * I.typ().rent * I.diff().costMul, 0)}</td></tr>
          ${GD.fixedMonthly.map(f => `<tr><td>${f.name}</td><td class="r">${eur(f.amount, 0)}</td></tr>`).join('')}
          ${Object.keys(S.services).filter(k => S.services[k]).map(k => `<tr><td>${GD.services[k].name}</td><td class="r">${eur(GD.services[k].monthly, 0)}</td></tr>`).join('')}
          ${S.loans.map(l => `<tr><td>Kreditrate</td><td class="r">${eur(l.monthly, 0)}</td></tr>`).join('')}
          </table><p class="muted small">Abbuchung jeweils am 1. des Monats. Löhne, Energie und Ware werden laufend gebucht.</p>`)}
        ${card('Bank', `
          ${S.loans.length ? `<h4>Laufende Kredite</h4>${S.loans.map((l, k) => `<div class="loan"><div><b>${eur(l.amount, 0)}</b> · ${num(l.rate * 100, 1)} % · Rate ${eur(l.monthly, 0)}<small>Restschuld ${eur(l.rest, 0)} · noch ${l.monthsLeft} Raten</small></div><button class="btn sm" data-act="repay" data-i="${k}">Sondertilgung</button></div>`).join('')}` : ''}
          <h4>Kredit beantragen</h4>
          ${(() => {
            const o = I.loanOffer(st.loan.amount, st.loan.months), c = o.info;
            const pctOfMax = 100 * (Math.log(o.amount) - Math.log(1000)) / (Math.log(500000) - Math.log(1000));
            return `<div class="loanbox">
              <div class="loanamt">${eur(o.amount, 0)}</div>
              <input type="range" min="0" max="1000" step="1" value="${Math.round(pctOfMax * 10)}" data-act="loan-amount" class="${o.amount > c.limit ? 'over' : ''}">
              <div class="legend"><span>1.000 €</span><span style="margin-left:auto">500.000 €</span></div>
              <div class="row gap wrap"><span>Laufzeit</span><select data-act="loan-months">${[12, 24, 36, 60, 84, 120].map(m => `<option value="${m}" ${st.loan.months === m ? 'selected' : ''}>${m / 12} Jahr${m > 12 ? 'e' : ''}</option>`).join('')}</select>
                <span class="muted small">Betrag genau: </span><input type="number" min="1000" max="500000" step="1000" value="${o.amount}" data-act="loan-exact" class="w100"> €</div>
              <table class="tbl slim">
                <tr><td>Zinssatz (effektiv)</td><td class="r"><b>${num(o.rate * 100, 2)} % p. a.</b></td></tr>
                <tr><td>Monatliche Rate</td><td class="r"><b>${eur(o.monthly, 0)}</b></td></tr>
                <tr><td>Zinsen gesamt</td><td class="r">${eur(o.interest, 0)}</td></tr>
                <tr><td>Bank-Limit (Bonität)</td><td class="r ${o.amount > c.limit ? 'red-t' : 'green-t'}">${eur(c.limit, 0)}</td></tr>
              </table>
              ${o.ok ? '' : `<p class="red-t small">${esc(o.msg)}</p>`}
              <button class="btn primary" data-act="loan" ${o.ok ? '' : 'disabled'}>Kredit über ${eur(o.amount, 0)} aufnehmen</button>
              <p class="muted small">Die Bank bewertet Ertragskraft der letzten 30 Tage (${c.days ? 'Ø ' + eur(c.avgProfit, 0) + ' Gewinn/Tag' : 'noch keine Zahlen'}), Eigenkapital, Einrichtung als Sicherheit, deinen Ruf und bestehende Schulden (${eur(c.debt, 0)}). Je größer der Kredit im Verhältnis zur Bonität und je länger die Laufzeit, desto höher der Zins.</p>
            </div>`; })()}
          <p class="muted small">Dispokredit bis −15.000 € (12,5 % Zinsen). Liegt der Kontostand drei Tage in Folge darunter, ist das Restaurant insolvent.</p>`)}
        ${card('Kassenbuch', `<ul class="ledger">${S.ledger.slice(0, 40).map(l => `<li><time>${relDay(l.t)}</time><span>${esc(l.text)}</span><b class="${l.amount < 0 ? 'red-t' : 'green-t'}">${eur(l.amount)}</b></li>`).join('')}</ul>`)}
      </div>
    </div>`;
  }

  /* ================= Verbesserungen ================= */
  function tabUpgrades() {
    const S = Engine.S;
    const cats = {};
    for (const [k, u] of Object.entries(GD.upgrades)) (cats[u.cat] = cats[u.cat] || []).push([k, u]);
    const ups = Object.entries(cats).map(([cat, list]) => `<h4 class="cat">${cat}</h4><div class="ugrid">${list.map(([k, u]) => {
      const lvl = S.upgrades[k] || 0, max = u.levels.length, next = u.levels[lvl];
      return `<div class="ucard ${lvl ? 'owned' : ''}"><div class="uh"><span>${u.icon}</span><b>${u.name}</b></div>
        <p>${u.desc}</p>
        <div class="pips">${u.levels.map((_, j) => `<i class="${j < lvl ? 'on' : ''}"></i>`).join('')}<small>Stufe ${lvl} / ${max}</small></div>
        ${lvl < max ? `<button class="btn primary" data-act="upgrade" data-k="${k}">Ausbauen · ${eur(next, 0)}</button>` : '<span class="pill green">voll ausgebaut</span>'}
      </div>`; }).join('')}</div>`).join('');
    const sv = Object.entries(GD.services).map(([k, s]) => `<div class="ucard ${S.services[k] ? 'owned' : ''}"><div class="uh"><span>${s.icon}</span><b>${s.name}</b></div>
      <p>${s.desc}</p><p class="muted small">${eur(s.monthly, 0)} pro Monat${S.services[k] ? '' : ' · einmalig 50 % Einrichtung'}</p>
      <label class="switch"><input type="checkbox" data-act="service" data-k="${k}" ${S.services[k] ? 'checked' : ''}><span></span></label></div>`).join('');
    return `
    <div class="kpis">
      ${kpi('Sitzplätze', I.seatsTotal(), I.terraceActive() ? 'inkl. 24 auf der Terrasse' : (Engine.api.up('terrasse') ? 'Terrasse heute zu (Wetter)' : ''))}
      ${kpi('Investiert gesamt', eur(Object.entries(S.upgrades).reduce((a, [k, l]) => a + GD.upgrades[k].levels.slice(0, l).reduce((x, y) => x + y, 0), 0), 0), '')}
      ${kpi('Werbewirkung', mul(I.marketingMul()), 'Details unter „Werben“')}
    </div>
    ${card('🪑 Tischplan', `<p class="muted small">Wie du deine ${I.typ().seats + 8 * Engine.api.up('tische')} Innenplätze auf Tische verteilst, entscheidet, wie gut sie genutzt werden: Ein Paar am Sechsertisch blockiert vier Plätze, eine Sechsergruppe braucht zwei zusammengestellte Tische. Umstellen ist kostenlos.</p>
      <div class="mixgrid">${Object.entries(I.TABLE_MIX).map(([k, m]) => `<button class="choice ${(S.tableMix || 'ausgewogen') === k ? 'sel' : ''}" data-act="table-mix" data-k="${k}"><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>
      <p class="small">Aktuell: ${(() => { const c = {}; for (const t of I.tables()) if (!t.terr) c[t.size] = (c[t.size] || 0) + 1; return Object.keys(c).sort().map(k => `${c[k]}× ${k}er-Tisch`).join(' · '); })()}${Engine.api.up('terrasse') ? ' · Terrasse: 6× 4er-Tisch' : ''}</p>`)}
    ${card('🎨 Einrichtungsstil', `<p class="muted small">Passt der Stil zu deiner Küchenrichtung (${esc(I.theme().name)}), fühlen sich die Gäste wohler (+10 Ambiente) und akzeptieren etwas höhere Preise (+4 %). ${S.type === 'fine' ? 'Im Fine Dining zählt „Elegant“ wie eine zusätzliche Ambiente-Stufe. ' : ''}Umgestalten kostet ${eur(I.decorCost(), 0)}.</p>
      <div class="decogrid">${Object.entries(GD.decor).map(([k, d]) => { const fit = d.fits.includes(S.theme); return `<button class="choice ${S.decor === k ? 'sel' : ''}" data-act="decor" data-k="${k}"><b>${d.icon} ${d.name}</b><small>${d.desc}</small>${fit ? '<span class="pill green">passt zu deiner Küche</span>' : ''}</button>`; }).join('')}</div>
      <p class="small">Aktuell: ${S.decor ? `${GD.decor[S.decor].icon} ${GD.decor[S.decor].name}${I.decorFit() ? ' ✓ passend' : ''}` : 'Standard-Einrichtung'} · Ambiente-Wert ${Math.round(I.ambienceScore())} / 100</p>`)}
    ${card('Ausbau', ups)}
    ${card('Dienstleister', `<div class="ugrid">${sv}</div>`)}`;
  }

  /* ================= Werben ================= */
  function followerChart(hist) {
    if (hist.length < 2) return '<p class="muted small">Der Follower-Verlauf erscheint nach ein paar Tagen.</p>';
    const W = 420, H = 90, h = hist.slice(-60);
    const max = Math.max(10, ...h.map(x => x.f)), min = Math.min(...h.map(x => x.f));
    const pts = h.map((x, i) => `${(i / (h.length - 1) * (W - 10) + 5).toFixed(1)},${(H - 8 - (x.f - min) / Math.max(1, max - min) * (H - 20)).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" class="spark" preserveAspectRatio="none"><polyline points="${pts}" /></svg>
      <div class="legend"><span>${h[0].d.slice(8)}.${h[0].d.slice(5, 7)}.: ${num(h[0].f)}</span><span style="margin-left:auto">heute: ${num(h[h.length - 1].f)}</span></div>`;
  }
  function tabAds() {
    const S = Engine.S, M = Marketing, MI = M.info;
    M.ensure(S);
    const P = M.parts(S), emp = M.employerScore(S), EP = M.employerParts(S);
    const guests = S.history.slice(-7).filter(h => h.guests > 0);
    const avgG = guests.length ? guests.reduce((a, h) => a + h.guests, 0) / guests.length : 0;
    const extra = avgG * P.total / (1 + P.total);
    const spend30 = S.history.slice(-30).reduce((a, h) => a + (h.costMap.marketing || 0), 0) + (S.today.costs.marketing || 0);
    const empLabel = emp >= 75 ? 'Top-Arbeitgeber' : emp >= 55 ? 'Beliebt' : emp >= 35 ? 'Durchschnittlich' : 'Unattraktiv';
    const sm = S.social;

    // Social Media
    let social;
    if (!sm) {
      social = `<p>Mit einem eigenen Account erreichst du Gäste aus der Umgebung – kostenlos über regelmäßige Beiträge, schneller über bezahlte Kampagnen.
        Follower wachsen langsam, bleiben aber dauerhaft. Ein aktiver Account macht dich auch als Arbeitgeber sichtbarer.</p>
        <div class="row gap wrap"><span class="muted">@</span><input type="text" id="sm-handle" placeholder="${esc(S.name.toLowerCase().replace(/[^a-z0-9äöüß]/g, ''))}" data-keep maxlength="30">
        <button class="btn primary" data-act="sm-create">Account erstellen</button></div>`;
    } else {
      const s7 = MI.sums7(S), cap = MI.followerCap(S), eng = MI.engagement(S);
      const cpm = GD.social.cpm[S.location];
      const impr = sm.budget / cpm * 1000;
      const fat = MI.fatigue(sm.ppw);
      social = `
        <div class="kpis inner">
          ${kpi('Follower', num(sm.followers), `@${esc(sm.handle)} · ${pct(sm.followers / cap)} der erreichbaren Leute`)}
          ${kpi('Engagement', num(eng * 100, 1) + ' %', 'Likes & Kommentare pro Einblendung')}
          ${kpi('Reichweite 7 Tage', num(s7.org + s7.paid), `${num(s7.org)} organisch · ${num(s7.paid)} bezahlt`)}
          ${kpi('Wirkung', '+' + pct(P.social), 'mehr Gäste')}
        </div>
        <div class="sliders">
          <label><span>Beiträge pro Woche <b>${sm.ppw}</b></span>
            <input type="range" min="0" max="21" step="1" value="${sm.ppw}" data-act="sm-posts">
            <small>${sm.ppw === 0 ? 'Keine Beiträge – Follower verlieren langsam das Interesse.' : sm.ppw <= 7 ? 'Gute Frequenz – jeder Beitrag wirkt voll.' : `Viele Beiträge – Wirkung pro Beitrag nur noch ${pct(fat)} (Ermüdung).`}
            ${sm.agency ? ' Die Agentur postet für dich.' : ' Du postest selbst (kostet nur Zeit).'}</small></label>
          <label><span>Werbebudget pro Woche <b>${eur(sm.budget, 0)}</b></span>
            <input type="range" min="0" max="2000" step="10" value="${sm.budget}" data-act="sm-budget">
            <small>≈ ${num(impr)} bezahlte Einblendungen/Woche (${eur(cpm)} pro 1.000) · ${eur(sm.budget * 4.33, 0)} im Monat. Wer die Anzeige schon oft gesehen hat, reagiert kaum noch.</small></label>
        </div>
        <div class="row gap wrap">
          <label class="chk"><input type="checkbox" data-act="sm-agency" ${sm.agency ? 'checked' : ''}> Social-Media-Agentur beauftragen (${eur(GD.social.agency, 0)}/Monat · deutlich bessere Beiträge)</label>
          <button class="btn sm" data-act="sm-post">Jetzt einen Beitrag posten</button>
        </div>
        <div class="cols tight">
          <div>${followerChart(sm.hist.concat([{ d: U.dkey(S.time), f: Math.round(sm.followers) }]))}</div>
          <div><ul class="posts">${sm.posts.slice(0, 5).map(p => `<li><b>${esc(p.type)}</b>${p.viral ? ' <span class="pill green">viral</span>' : ''}<small>${relDay(p.t)} · ${num(p.reach)} erreicht · ${num(p.likes)} Likes · +${p.gain} Follower</small></li>`).join('') || '<li class="muted">Noch keine Beiträge.</li>'}</ul></div>
        </div>`;
    }

    // Zeitung
    const nf = MI.newsFatigue(S);
    const news = GD.newspaper.formats.map(f => {
      const price = MI.newsPrice(S, f);
      const eff = f.boost * GD.newspaper.reachMul[S.location] * nf;
      return `<div class="ucard"><div class="uh"><span>📰</span><b>${f.name}</b></div>
        <p>${f.job ? 'Sucht neues Personal: sofort 2–4 zusätzliche Bewerbungen, Arbeitgeberattraktivität steigt.' : `ca. +${num(eff * 100, 1)} % Gäste, klingt über ${f.days} Tage ab.`}</p>
        <button class="btn" data-act="news" data-k="${f.k}">Schalten · ${eur(price, 0)}</button></div>`;
    }).join('');
    const runningNews = S.ads.filter(a => a.kind === 'news' && a.until > S.time);

    // Feste
    const fairs = S.fairs.filter(f => f.startT + f.days * U.DAY > S.time).slice(0, 10);
    const fairRows = fairs.map(f => {
      const d0 = new Date(f.startT), d1 = new Date(f.startT + (f.days - 1) * U.DAY);
      const active = MI.fairActive(S, f), started = MI.midnight(S.time) >= f.startT;
      const when = `${U.dayShort[d0.getDay()]} ${d0.getDate()}.${d0.getMonth() + 1}.${f.days > 1 ? ` – ${U.dayShort[d1.getDay()]} ${d1.getDate()}.${d1.getMonth() + 1}.` : ''}`;
      let action;
      if (f.stand) action = `<span class="pill green">${GD.stands[f.stand].name} gebucht</span>${f.res ? `<small>bisher ${f.res.sold} Portionen</small>` : ''}`;
      else if (started) action = `<span class="muted small">${active ? 'läuft gerade' : 'vorbei'} – Anmeldung geschlossen</span>`;
      else action = `<select id="fair-${f.id}">${Object.entries(GD.stands).map(([k, T]) => `<option value="${k}" ${k === 'premium' && !f.premium ? 'disabled' : ''}>${T.name} – ${eur(MI.fairFee(f, k), 0)}${k === 'premium' && !f.premium ? ' (ausgebucht)' : ''}</option>`).join('')}</select>
          <button class="btn sm primary" data-act="fair-book" data-id="${f.id}">Stand buchen</button>`;
      return `<tr data-key="${f.id}" class="${active ? 'live' : ''}"><td><b>${f.icon} ${esc(f.name)}</b><small>${f.days} Tag${f.days > 1 ? 'e' : ''} · ${f.comp} andere Stände</small></td>
        <td>${when}</td><td>${num(f.visitors)}</td><td class="order">${action}</td></tr>`;
    }).join('');
    const stands = Object.values(GD.stands).map(T => `<div class="stand"><b>${T.name}</b><small>${T.desc}</small><small>${T.staff} Aushilfe${T.staff > 1 ? 'n' : ''} · bis ${T.cap} Portionen/Tag · Aufmerksamkeit ×${num(T.attention, 1)}</small></div>`).join('');

    return `
    <div class="kpis">
      ${kpi('Werbewirkung gesamt', '+' + pct(P.total), `Social ${pct(P.social)} · Zeitung ${pct(P.news)} · Feste ${pct(P.fair)}`)}
      ${kpi('Gäste durch Werbung', avgG ? '≈ ' + num(extra, 0) + ' / Tag' : '–', 'geschätzt aus den letzten 7 Tagen')}
      ${kpi('Arbeitgeberattraktivität', `${Math.round(emp)} / 100`, empLabel + ' · mehr & bessere Bewerbungen', emp < 35 ? 'hot' : '')}
      ${kpi('Werbeausgaben 30 Tage', eur(spend30, 0), 'inkl. Standgebühren')}
    </div>
    ${card('📱 Social Media', social)}
    ${card('🛵 Lieferdienst', `<div class="row gap wrap"><label class="switch"><input type="checkbox" data-act="delivery" ${S.delivery.on ? 'checked' : ''}><span></span></label>
      <span>Auf einer Liefer-Plattform bestellbar sein${S.delivery.setup ? '' : ' (einmalig 350 € für Anmeldung, Tablet & Verpackung)'}</span></div>
      <p class="muted small">Zusätzliche Bestellungen – in der Stadt viele, im Dorf wenige. Die Plattform behält ${pct(GD.deliveryFee)} vom Umsatz, dazu Verpackung. Lieferungen belegen keine Tische, aber deine Küche. Wird es zu voll, werden Bestellungen storniert.</p>
      ${S.delivery.on ? `<p class="small">Heute: <b>${S.today.deliveries || 0}</b> Lieferungen · Provision ${eur(S.today.costs.delivery || 0, 0)}</p>` : ''}`)}
    <div class="cols">
      <div class="col">
        ${card(`📰 Zeitungswerbung – ${GD.newspaper.names[S.location]}`, `<div class="ugrid">${news}</div>
          ${nf < 0.99 ? `<p class="muted small">Mehrere Anzeigen kurz hintereinander nutzen sich ab: neue Anzeigen wirken gerade nur zu ${pct(nf)}.</p>` : ''}
          ${runningNews.length ? `<ul class="effects">${runningNews.map(a => `<li>${esc(a.label)} – wirkt bis ${relDay(a.until)}</li>`).join('')}</ul>` : ''}
          <p class="muted small">${S.location === 'dorf' ? 'Im Dorf liest fast jeder das Gemeindeblatt – Anzeigen sind günstig und wirken stark.' : S.location === 'stadt' ? 'Die Stadtzeitung ist teuer und erreicht viele, die nie zu dir kommen würden.' : 'An der Küste lesen im Sommer auch viele Urlauber den Küstenkurier.'}</p>`)}
      </div>
      <div class="col">
        ${card('🧑‍🍳 Arbeitgeberattraktivität', `${bar(emp)}
          <table class="tbl slim">${Object.entries(EP).map(([k, v]) => `<tr><td>${k}</td><td class="r ${v < 0 ? 'red-t' : v > 0 && k !== 'Basis' ? 'green-t' : ''}">${v >= 0 ? '+' : ''}${num(v, 1)}</td></tr>`).join('')}</table>
          <p class="muted small">Je attraktiver dein Restaurant, desto mehr Bewerbungen kommen – mit höherem Können, besserer Anfangsmotivation und etwas geringeren Gehaltswünschen.</p>`)}
      </div>
    </div>
    ${card('🎪 Feste & Märkte – Stand buchen', `
      <p>Auf Festen verkaufst du Streetfood-Portionen (ca. ${eur(MI.standPrice(S))} pro Portion) und machst dein Restaurant bekannt. Je größer der Stand, desto mehr Leute bemerken dich – danach kommen für einige Wochen mehr Gäste.
      Die Aushilfen werden extra bezahlt, dein Restaurant-Team bleibt im Laden. Regen hält Besucher fern.</p>
      <div class="standgrid">${stands}</div>
      ${fairRows ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Fest</th><th>Wann</th><th>Besucher/Tag</th><th>Stand</th></tr></thead><tbody>${fairRows}</tbody></table></div>`
        : '<p class="muted">In den nächsten Wochen stehen keine Feste an. Die Saison für Feste ist vor allem Frühling bis Herbst (und die Adventszeit).</p>'}
      ${S.fairLog.length ? `<h4>Bisherige Stände</h4><table class="tbl slim">${S.fairLog.slice(0, 6).map(r => `<tr><td>${r.icon} ${esc(r.name)}</td><td>${GD.stands[r.stand].name}</td><td>${r.sold} Portionen</td><td class="${r.profit < 0 ? 'red-t' : 'green-t'}">${eur(r.profit, 0)}</td><td class="muted">+${num(r.boost * 100, 1)} % Gäste</td></tr>`).join('')}</table>` : ''}`)}`;
  }

  /* ================= Tutorial ================= */
  const TUT = [
    { title: 'Willkommen, Chef! 👋', text: 'Ich zeige dir kurz, wie du dein Restaurant führst. Alles läuft in <b>Echtzeit</b> – auch wenn das Spiel geschlossen ist. Du kannst das Tutorial jederzeit über ☰ neu starten.' },
    { hl: 'top', title: 'Die Kopfzeile', text: 'Oben siehst du Datum, Uhrzeit und Wetter, ob gerade geöffnet ist, deinen <b>Kontostand</b> und deinen <b>Ruf</b> (Sterne aus den Gästebewertungen). Der Ruf entscheidet, wie viele Gäste kommen.' },
    { tab: 'status', title: 'Status', text: 'Dein Cockpit: Im <b>Gastraum</b> siehst du jeden Tisch live – gelb wartet auf Bedienung, rot aufs Essen, grün isst, blau zahlt. Hinweise oben sind anklickbar und führen direkt zum Problem. Jeden Morgen erscheint hier ein <b>Tagesbericht</b> mit Tipps. Entscheidungen kannst du mit „Später“ in die <b>🔔 Glocke</b> legen.' },
    { tab: 'staff', title: 'Mitarbeiter', text: 'Ohne Team läuft nichts! Stelle mindestens <b>einen Koch</b> und <b>eine Servicekraft</b> ein – besser je zwei, denn eine Vollzeitkraft deckt nur einen Teil deiner Öffnungszeit ab. Achte auf Können, Lohn und Motivation.',
      check: S => S.staff.some(s => s.role === 'koch') && S.staff.some(s => s.role === 'kellner'), checkOk: 'Koch und Service sind an Bord.', checkTodo: 'Stelle unten bei „Bewerbungen“ Personal ein.' },
    { tab: 'hours', title: 'Öffnungszeiten', text: 'Lege für jeden Tag fest, wann geöffnet ist – auch mit Mittagspause. Mehr Stunden bringen mehr Gäste, brauchen aber mehr Personal. Ein Ruhetag entlastet dein Team.' },
    { tab: 'menu', title: 'Speisekarte', text: 'Du startest mit ein paar typischen Gerichten. Im <b>Rezept-Baukasten</b> kombinierst du eigene Gerichte aus <b>Hauptbestandteil, bis zu zwei Beilagen und über 30 Saucen</b> – plus Extras wie Trüffel. Dazu wählst du <b>Garmethode, Würzung</b> (scharf, süß, salzig …) und <b>Anrichtung</b>. Die Produkte findest du im durchsuchbaren <b>Katalog</b> mit über 200 Zutaten zu echten Großhandelspreisen. Passt alles zusammen, steigt die Stimmigkeit. Denk an ein <b>vegetarisches/veganes</b> Gericht, pflege die <b>Getränkekarte</b> (höchste Marge!) und probier Mittagstisch oder Happy Hour.' },
    { tab: 'stock', title: 'Lagerbestand', text: 'Jedes Produkt hat seine eigene Haltbarkeit – Fisch nur 2 Tage, Reis ein Jahr. Die <b>automatische Nachbestellung</b> füllt jeden Abend um 21 Uhr auf die Zielmenge auf; nach Änderungen an der Karte einfach neu berechnen lassen. Lieferung kommt morgens um 7 Uhr – sonntags gar nicht.' },
    { tab: 'finance', title: 'Finanzen', text: 'Umsatz, Kosten und Kassenbuch. Miete und Fixkosten gehen am 1. ab, die Umsatzsteuer am 10. Brauchst du Geld, kannst du unten per <b>Schieberegler einen Kredit</b> zwischen 1.000 und 500.000 € beantragen – die Bank prüft deine Bonität.' },
    { tab: 'ads', title: 'Werben', text: 'Erstelle einen <b>Social-Media-Account</b> und bestimme, wie oft gepostet wird und wie viel Werbebudget fließt. Dazu Zeitungsanzeigen und <b>Stände auf Festen</b> wie Kirmes oder Stadtfest. Werbung bringt Gäste – und macht dich als Arbeitgeber attraktiver.' },
    { tab: 'upgrades', title: 'Verbesserungen', text: 'Investiere in mehr Tische, Terrasse, Küche oder Kühlhaus und wähle deinen <b>Tischplan</b> (viele Zweier- oder große Tische). Mehr Werbung nützt nur, wenn Platz, Küche und Service mithalten! Logo, Name und Farbe änderst du über ☰ → „Restaurant gestalten“.' },
    { title: 'Los geht’s! 🎉', text: 'Das war’s. Tipp für den Start: Personal einstellen, Öffnungszeiten prüfen, und dann zur Mittags- oder Abendzeit im Status zuschauen, wie die ersten Gäste kommen. Viel Erfolg!' }
  ];
  function tutorialHtml() {
    const S = Engine.S;
    if (!S || !S.tutorial || S.tutorial.done) return '';
    const i = S.tutorial.step, T = TUT[i];
    const chk = T.check ? (T.check(S) ? `<div class="tchk ok">✅ ${T.checkOk}</div>` : `<div class="tchk">⏳ ${T.checkTodo}</div>`) : '';
    return `<div class="tutcard"><div class="tprog">${TUT.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="mtag">Tutorial · ${i + 1} / ${TUT.length}</div><h3>${T.title}</h3><p>${T.text}</p>${chk}
      <div class="row between">${i > 0 ? '<button class="btn sm" data-act="tut-prev">← Zurück</button>' : '<button class="btn sm ghost" data-act="tut-skip">Überspringen</button>'}
      <button class="btn sm primary" data-act="tut-next">${i === TUT.length - 1 ? 'Fertig' : 'Weiter →'}</button></div>
      ${i > 0 && i < TUT.length - 1 ? '<button class="tskip" data-act="tut-skip">Tutorial beenden</button>' : ''}</div>`;
  }
  function tutHl() { const S = Engine.S; if (!S || !S.tutorial || S.tutorial.done) return null; const T = TUT[S.tutorial.step]; return T.hl || (T.tab ? 'tab-' + T.tab : null); }
  function tutGo(step) {
    const S = Engine.S;
    if (step >= TUT.length || step < 0) { S.tutorial.done = true; return; }
    S.tutorial.step = step;
    if (TUT[step].tab) st.tab = TUT[step].tab;
  }

  /* ================= Modale Fenster ================= */
  function renderModal() {
    const S = Engine.S;
    if (st.ask) return `<div class="modal"><div class="mbox"><h2>Bist du sicher?</h2><p>${esc(st.ask.text)}</p>
      <div class="row gap"><button class="btn" data-act="ask-no">Abbrechen</button><button class="btn primary" data-act="ask-yes">${esc(st.ask.yes)}</button></div></div></div>`;
    if (st.importOpen) return `<div class="modal"><div class="mbox"><h2>Spielstand laden</h2>
      <p class="muted">Füge hier einen gesicherten Spielstand ein (über ☰ → „Spielstand sichern“ kopiert) oder wähle eine Datei.</p>
      <textarea id="import-text" rows="6" placeholder="Spielstand hier einfügen …" data-keep></textarea>
      <div class="row gap wrap" style="margin-top:12px"><button class="btn" data-act="import-close">Abbrechen</button><button class="btn" data-act="import-file">Datei wählen</button><button class="btn primary" data-act="import-paste">Laden</button></div></div></div>`;
    if (S.over) return `<div class="modal"><div class="mbox"><h2>💸 Game Over</h2><p>${esc(S.over.reason)}</p>
      <p class="muted">${esc(S.name)} hat ${Math.floor((S.over.t - S.startTime) / U.DAY)} Tage durchgehalten.</p>
      <button class="btn primary" data-act="newgame-force">Neues Restaurant gründen</button></div></div>`;
    const showP = st.inbox ? S.pending[0] : S.pending.find(x => !x.seen);
    if (!showP && st.inbox) st.inbox = false;
    if (showP) {
      const p = showP, idx = S.pending.indexOf(p);
      const defLabel = (p.choices.find(c => c.k === p.def) || {}).label || '';
      return `<div class="modal" role="dialog" aria-modal="true"><div class="mbox"><div class="mtag">Entscheidung${S.pending.length > 1 ? ` ${idx + 1} von ${S.pending.length}` : ''} · die Zeit läuft weiter</div><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>
        ${p.deadline ? `<p class="muted small">⏳ Antwort bis ${relDay(p.deadline)} – sonst wird automatisch „${esc(defLabel)}“ gewählt.</p>` : ''}
        <div class="row gap wrap">${p.choices.map(c => `<button class="btn ${c.k === p.def ? 'primary' : ''}" data-act="decide" data-id="${p.id}" data-k="${c.k}">${esc(c.label)}</button>`).join('')}</div>
        <div class="row end"><button class="btn ghost sm" data-act="snooze" data-id="${p.id}">Später entscheiden (🔔 oben)</button></div></div></div>`;
    }
    if (st.styleOpen) return styleModal();
    if (S.yearReport && !S.yearReport.seen) { const Y = S.yearReport; return `<div class="modal" role="dialog" aria-modal="true"><div class="mbox"><div class="mtag">Jahresabschluss</div><h2>🧾 Dein Jahr ${Y.y}</h2>
      <div class="kpis two">${kpi('Gäste', num(Y.guests))}${kpi('Gewinn vor Steuern', `<span class="${Y.profit < 0 ? 'red-t' : 'green-t'}">${eur(Y.profit, 0)}</span>`)}${kpi('Steuern', eur(Y.tax, 0))}</div>
      <table class="tbl slim"><tr><td>Umsatz (netto)</td><td class="r">${eur(Y.rev, 0)}</td></tr><tr><td>Betriebskosten</td><td class="r">−${eur(Y.costs, 0)}</td></tr><tr><td>Abschreibungen</td><td class="r">−${eur(Y.invest * 0.2, 0)}</td></tr>
        <tr><td>Einkommensteuer</td><td class="r">${eur(Y.est, 0)}</td></tr><tr><td>Gewerbesteuer</td><td class="r">${eur(Y.gew, 0)}</td></tr><tr><td>Anrechnung</td><td class="r">−${eur(Y.credit, 0)}</td></tr></table>
      <p class="muted small">${Y.tax > 0 ? 'Die Steuern wurden vom Konto abgebucht.' : 'Kein steuerpflichtiger Gewinn – keine Steuern fällig.'} Resturlaub deines Teams ist verfallen, alle haben wieder ${GD.vacationDays} Tage.</p>
      <div class="row end"><button class="btn primary" data-act="year-ok">Auf ins neue Jahr!</button></div></div></div>`; }
    if (st.menuPreview) return menuPreview();
    if (st.offline) {
      const o = st.offline;
      return `<div class="modal"><div class="mbox"><div class="mtag">Während du weg warst</div>
        <h2>${dur(o.minutes * 60000)} sind vergangen</h2>
        ${o.capped ? '<p class="muted small">Offline-Fortschritt ist auf 7 Tage begrenzt.</p>' : ''}
        <div class="kpis two">${kpi('Gäste', num(o.guests))}${kpi('Kontostand', `<span class="${o.money < 0 ? 'red-t' : 'green-t'}">${o.money >= 0 ? '+' : ''}${eur(o.money, 0)}</span>`)}${kpi('Ruf', (o.rep >= 0 ? '+' : '') + num(o.rep, 2) + ' ★')}</div>
        ${o.events.length ? `<ul class="feed short">${o.events.slice(0, 15).map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p class="muted">Keine besonderen Vorkommnisse.</p>'}
        <button class="btn primary" data-act="close-offline">Weiter</button></div></div>`;
    }
    return '';
  }

  /* ================= Restaurant gestalten ================= */
  function styleModal() {
    const S = Engine.S, sy = S.style || {}, cur = sy.logo || GD.themes[S.theme].icon, acc = sy.accent || 'safran';
    return `<div class="modal" role="dialog" aria-modal="true"><div class="mbox"><h2>🎨 Restaurant gestalten</h2>
      <label class="field"><span>Name</span><input type="text" id="style-name" maxlength="40" value="${esc(S.name)}" data-keep></label>
      <h4>Logo</h4><div class="logogrid">${LOGOS.map(l => `<button class="${cur === l ? 'sel' : ''}" data-act="style-logo" data-k="${l}" aria-label="Logo ${l}">${l}</button>`).join('')}</div>
      <h4>Akzentfarbe</h4><div class="accgrid">${Object.entries(ACCENTS).map(([k, [n, c]]) => `<button class="${acc === k ? 'sel' : ''}" data-act="style-accent" data-k="${k}" style="--c:${c}"><i></i>${n}</button>`).join('')}</div>
      <h4>Darstellung</h4><div class="seg"><button class="${sy.light ? '' : 'on'}" data-act="style-light" data-k="0">🌙 Dunkel</button><button class="${sy.light ? 'on' : ''}" data-act="style-light" data-k="1">☀️ Hell</button></div>
      <p class="muted small">Tischplan und Einrichtungsstil stellst du unter „Verbesserungen“ ein.</p>
      <div class="row gap end"><button class="btn primary" data-act="style-close">Fertig</button></div></div></div>`;
  }
  /* ================= Speisekarte als gedruckte Karte ================= */
  function menuPreview() {
    const S = Engine.S, act = I.activeRecipes();
    const sec = (c, t) => { const r = act.filter(x => x.cat === c); return r.length ? `<h4>${t}</h4>${r.map(x => `<div class="mp-item"><span><b>${esc(x.name)}</b>${I.dietOf(x).vegan ? ' 🌱' : I.dietOf(x).veg ? ' 🥕' : ''}<small>${recipeLine(x, true)}</small></span><i></i><b>${num(x.price, 2)} €</b></div>`).join('')}` : ''; };
    return `<div class="modal" role="dialog" aria-modal="true"><div class="mbox menucard"><div class="mp-head">${(S.style && S.style.logo) || GD.themes[S.theme].icon}<h2>${esc(S.name)}</h2><small>${esc(I.theme().name)} · ${esc(I.typ().name)}</small></div>
      ${act.length ? sec('V', 'Vorspeisen') + sec('H', 'Hauptgerichte') + sec('D', 'Desserts') : '<p class="muted">Keine Gerichte auf der Karte.</p>'}
      ${S.lunch.on && I.recipe(S.lunch.id) ? `<h4>Mittagstisch (Mo–Fr ${S.lunch.from}–${S.lunch.to})</h4><div class="mp-item"><span><b>${esc(I.recipe(S.lunch.id).name)}</b></span><i></i><b>${num(S.lunch.price, 2)} €</b></div>` : ''}
      <h4>Getränke</h4>${Object.entries(GD.drinkCats).filter(([k]) => S.drinks[k].on).map(([k, d]) => `<div class="mp-item"><span><b>${d.name}</b></span><i></i><b>${num(S.drinks[k].price, 2)} €</b></div>`).join('')}
      ${S.happy.on ? `<p class="mp-foot">Happy Hour ${S.happy.from}–${S.happy.to}: alle alkoholischen Getränke −${S.happy.disc * 100} %</p>` : ''}
      <p class="mp-foot">Alle Preise inkl. MwSt.</p>
      <div class="row gap end"><button class="btn primary" data-act="menu-preview-close">Schließen</button></div></div></div>`;
  }

  /* ================= Geräte-Sync ================= */
  function ago(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'gerade eben';
    if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
    return `vor ${Math.floor(s / 3600)} Std.`;
  }
  function syncModal() {
    if (!st.syncOpen) return '';
    const cs = Cloud.status, dis = cs.busy ? 'disabled' : '';
    if (Cloud.on) {
      const state = cs.error ? `<span class="red-t">${cs.error === 'offline' ? 'Keine Internetverbindung – wird nachgeholt.' : 'Abgleich fehlgeschlagen – wird erneut versucht.'}</span>`
        : cs.lastOk ? `<span class="green-t">Abgeglichen ${ago(cs.lastOk)}</span>` : 'Noch nicht abgeglichen';
      return `<div class="modal"><div class="mbox"><h2>☁️ Geräte-Sync ist aktiv</h2>
        <p class="muted">Dein Sync-Code:</p>
        <div class="sync-code">${esc(Cloud.pretty)}</div>
        <p class="small">${state}</p>
        <p class="muted small">Auf dem anderen Gerät das Spiel öffnen, ☰ → „Geräte-Sync“ (oder auf dem Startbildschirm „Spielstand von einem anderen Gerät laden“) und diesen Code eingeben. Gespielt wird immer der neueste Stand.</p>
        <p class="muted small">Behandle den Code wie ein Passwort: Wer ihn kennt, kann deinen Spielstand laden und verändern.</p>
        <div class="row gap wrap" style="margin-top:12px"><button class="btn" data-act="sync-close">Schließen</button><button class="btn" data-act="sync-copy">Code kopieren</button><button class="btn danger" data-act="sync-off">Sync auf diesem Gerät beenden</button></div></div></div>`;
    }
    return `<div class="modal"><div class="mbox"><h2>☁️ Geräte-Sync</h2>
      <p class="muted">Speichere dein Restaurant online und spiele auf dem Handy, Tablet oder PC weiter – mit einem Code, ohne Anmeldung.</p>
      ${Engine.S ? `<button class="btn primary" data-act="sync-create" ${dis}>${cs.busy ? 'Wird eingerichtet …' : 'Sync-Code für dieses Restaurant erstellen'}</button><hr class="sync-hr">` : ''}
      <h4>Code von einem anderen Gerät eingeben</h4>
      <div class="row gap wrap"><input id="sync-code" type="text" maxlength="11" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC-DEF-GHJ" data-keep class="sync-input">
        <button class="btn ${Engine.S ? '' : 'primary'}" data-act="sync-join" ${dis}>${cs.busy ? 'Lädt …' : 'Verbinden'}</button></div>
      ${Engine.S ? '<p class="muted small">Achtung: Der Spielstand auf diesem Gerät wird dabei durch den online gespeicherten ersetzt.</p>' : ''}
      <div class="row gap" style="margin-top:12px"><button class="btn" data-act="sync-close">Schließen</button></div></div></div>`;
  }

  /* ================= Gesamt-Render ================= */
  const TABS = { status: tabStatus, hours: tabHours, staff: tabStaff, menu: tabMenu, finance: tabFinance, stock: tabStock, ads: tabAds, upgrades: tabUpgrades };
  function render() {
    const root = document.getElementById('app');
    applyStyle();
    if (!Engine.S) { patch(root, renderSetup() + syncModal() + toastHtml()); return; }
    const S = Engine.S;
    patch(root, `${renderHeader()}<div class="layout">${renderNav()}<main id="main" class="${S.tutorial && !S.tutorial.done ? 'with-tut' : ''}">${TABS[st.tab]()}</main></div>${tutorialHtml()}${st.syncOpen && !st.ask ? syncModal() : renderModal()}${toastHtml()}`);
  }
  function toastHtml() {
    if (!st.toast || Date.now() > st.toastUntil) return '';
    return `<div class="toast ${st.toast.bad ? 'bad' : ''}">${esc(st.toast.msg)}</div>`;
  }

  /* ================= Interaktion ================= */
  function handle(e) {
    const el = e.target.closest('[data-act]');
    if (!el) { if (st.menuOpen && e.type === 'click' && !e.target.closest('.dropdown')) { st.menuOpen = false; render(); } return; }
    const act = el.dataset.act, A = Engine.actions, S = Engine.S;
    const isChange = e.type === 'change';
    const changeActs = ['smart', 'drink-on', 'drink-price', 'lunch-on', 'lunch-dish', 'lunch-price', 'lunch-from', 'lunch-to', 'happy-on', 'happy-from', 'happy-to', 'happy-disc', 'delivery', 'hours', 'wage', 'contract', 'overtime', 'dish', 'price', 'drinkprice', 'target', 'auto', 'service', 'offline-toggle', 'set-name',
                        'loan-months', 'loan-exact', 'sm-agency', 'b-name', 'b-sauce', 'cat-sort'];
    const inputActs = ['loan-amount', 'sm-posts', 'sm-budget', 'cat-search', 'menu-search'];
    if (e.type === 'input') { if (!inputActs.includes(act)) return; }
    else if (inputActs.includes(act)) { if (!isChange) return; }
    else if (isChange !== changeActs.includes(act)) return;
    const r = (res, okMsg) => { if (res && res.ok === false) toast(res.msg || 'Nicht möglich.', true); else if (okMsg) toast(okMsg); };
    switch (act) {
      // Setup
      case 'set-name': st.setup.name = el.value.trim(); break;
      case 'set-theme': st.setup.theme = el.dataset.k; break;
      case 'set-type': st.setup.type = el.dataset.k; if (GD.types[el.dataset.k].theme) st.setup.theme = GD.types[el.dataset.k].theme; break;
      case 'set-diff': st.setup.difficulty = el.dataset.k; break;
      case 'set-loc': st.setup.location = el.dataset.k; break;
      case 'setup-next': {
        const n = document.getElementById('setup-name');
        st.setup.name = (n ? n.value : st.setup.name).trim();
        if (!st.setup.name) { toast('Bitte gib deinem Restaurant einen Namen.', true); break; }
        st.setup.step = 2; break;
      }
      case 'setup-back': st.setup.step = 1; break;
      case 'setup-new': st.setup.step = 1; break;
      case 'continue': Main.loadGame(); break;
      case 'setup-go': if (st.setup.location) { Main.startNew(st.setup); try { window.scrollTo(0, 0); } catch (e) { /* egal */ } } break;
      // Kopf
      case 'menu': st.menuOpen = !st.menuOpen; break;
      case 'export': Main.exportSave(); st.menuOpen = false; break;
      case 'offline-toggle': S.offlineOn = el.checked; break;
      case 'newgame': ask('Wirklich ein neues Spiel starten? Der aktuelle Spielstand wird gelöscht.', () => Main.reset(), 'Neues Spiel'); st.menuOpen = false; break;
      case 'newgame-force': Main.reset(); break;
      case 'tab': st.tab = el.dataset.k; try { window.scrollTo(0, 0); } catch (e) { /* egal */ } break;
      // Öffnungszeiten
      case 'hours': {
        const f = el.dataset.f, d = +el.dataset.day;
        const v = el.type === 'checkbox' ? el.checked : el.value;
        if (el.type !== 'checkbox' && !/^\d\d:\d\d$/.test(v)) break;
        A.setHours(d, { [f]: v });
        const h = S.hours[d];
        if (h.open && U.hm(h.to || '00:00') % 1440 !== 0 && U.hm(h.to) <= U.hm(h.from)) {
          if (U.hm(h.to) <= 6 * 60) toast(`${U.dayNames[d]}: geöffnet über Mitternacht bis ${h.to} Uhr.`);
          else toast('„Bis“ muss nach „Von“ liegen – über Mitternacht geht es bis höchstens 06:00.', true);
        }
        break;
      }
      case 'close-today': A.closeToday(S.closedDay !== U.dkey(S.time)); break;
      // Personal
      case 'hire': { const sel = document.getElementById('ap-' + el.dataset.id); A.hire(el.dataset.id, sel ? sel.value : 'vollzeit'); toast('Neue Person eingestellt.'); break; }
      case 'fire': { const s = S.staff.find(x => x.id === el.dataset.id);
        if (s) ask(`${s.name} wirklich kündigen? Es fallen ${I.inProbation(s) ? '2 Wochen (Probezeit)' : '4 Wochen'} Lohn an und das Team ist kurz verunsichert.`, () => A.fire(s.id), 'Kündigen'); break; }
      case 'wage': A.setWage(el.dataset.id, parseFloat(el.value.replace(',', '.')) || GD.minWage); break;
      case 'contract': A.setContract(el.dataset.id, el.value); break;
      case 'bonus': A.bonus(el.dataset.id); toast('Prämie ausgezahlt – Motivation steigt.'); break;
      case 'train': r(A.train(el.dataset.id), 'Schulung absolviert – Können verbessert.'); break;
      case 'overtime': A.setOvertime(el.checked); break;
      // Karte
      case 'dish': r(A.toggleDish(el.dataset.id, el.checked)); break;
      case 'price': { const rc = I.recipe(el.dataset.id); if (rc) A.setPrice(rc.id, parseFloat(el.value.replace(',', '.')) || rc.price); break; }
      case 'r-edit': case 'r-copy': { const rc = I.recipe(el.dataset.id); if (rc) {
        const copy = act === 'r-copy';
        st.builder = { id: copy ? null : rc.id, name: copy ? (rc.name + ' (Variante)').slice(0, 50) : rc.name, cat: rc.cat, size: rc.size || 'M', main: rc.main, side: rc.side, side2: rc.side2 || null, sauce: rc.sauce,
          extras: (rc.extras || []).slice(), mul: Object.assign({}, rc.mul), method: rc.method || 'standard', plating: rc.plating || 'standard', spices: Object.assign({}, rc.spices), slot: 'main' };
        st.bmod = 'komp'; if (st.catTab === 'gewuerze') st.catTab = 'alle';
        if (copy) toast('Kopie im Baukasten – ändern und als neues Rezept speichern.');
        setTimeout(() => { const b = document.querySelector('.builder'); b && b.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); } break; }
      case 'r-del': { const rc = I.recipe(el.dataset.id); if (rc) ask(`Rezept „${rc.name}“ löschen?`, () => { A.deleteRecipe(rc.id); if (st.builder.id === rc.id) st.builder = emptyBuilder(); }, 'Löschen'); break; }
      case 'b-name': st.builder.name = el.value.trim(); break;
      case 'b-cat': st.builder.cat = el.dataset.k; break;
      case 'b-size': st.builder.size = el.dataset.k; break;
      case 'b-mod': st.bmod = el.dataset.k;
        if (st.bmod === 'wuerz') { if (!st.catQ) st.catTab = 'gewuerze'; }
        else if (st.catTab === 'gewuerze') st.catTab = 'alle';
        break;
      case 'b-slot': if (!e.target.closest('button,select')) { st.builder.slot = el.dataset.k; if (st.catTab === 'gewuerze') st.catTab = 'alle'; } break;
      case 'b-sauce': st.builder.sauce = el.value || null; break;
      case 'b-method': st.builder.method = el.dataset.k; break;
      case 'b-plating': st.builder.plating = el.dataset.k; break;
      case 'b-pick': {
        const b = st.builder, k = el.dataset.k, p = GD.products[k];
        if (b.slot === 'extra') {
          if (b.extras.includes(k)) { toast('Ist schon als Extra dabei.', true); break; }
          if (b.extras.length >= GD.maxExtras) { toast(`Maximal ${GD.maxExtras} Extras.`, true); break; }
          b.extras.push(k);
        } else if (b.slot === 'side') { b.side = k; b.slot = b.main ? 'extra' : 'main'; }
        else if (b.slot === 'side2') { if (k === b.side) { toast('Das ist schon die erste Beilage.', true); break; } b.side2 = k; b.slot = 'extra'; }
        else { b.main = k; b.slot = b.side ? 'extra' : 'side'; if (!b.name) b.name = p.name; }
        break;
      }
      case 'b-clear': { const b = st.builder, sl = el.dataset.slot;
        if (sl === 'extra') b.extras = b.extras.filter(x => x !== el.dataset.k); else b[sl] = null;
        if (b.mul && ![b.main, b.side, b.side2, ...b.extras].includes(el.dataset.k)) delete b.mul[el.dataset.k];
        b.slot = sl; break; }
      case 'b-amt': { const b = st.builder, k = el.dataset.k, steps = GD.amountSteps;
        b.mul = b.mul || {};
        const i = steps.indexOf(b.mul[k] || 1), ni = U.clamp(i + (+el.dataset.d), 0, steps.length - 1);
        if (steps[ni] === 1) delete b.mul[k]; else b.mul[k] = steps[ni];
        break; }
      case 'b-spice': { const b = st.builder, k = el.dataset.k;
        if (!GD.spices[k]) break;
        if (b.spices[k]) { toast('Ist schon im Gericht – Stufe unter „Würzung“ ändern.', true); break; }
        if (Object.keys(b.spices).length >= GD.maxSpices) { toast(`Maximal ${GD.maxSpices} Gewürze pro Gericht.`, true); break; }
        b.spices[k] = 2; toast(`${GD.spices[k].name} hinzugefügt (normal).`); break; }
      case 'b-splvl': if (st.builder.spices[el.dataset.k]) st.builder.spices[el.dataset.k] = +el.dataset.l; break;
      case 'b-spdel': delete st.builder.spices[el.dataset.k]; break;
      case 'b-taste': {
        const b = st.builder, dim = el.dataset.k, up2 = +el.dataset.d > 0, T = GD.tastes[dim];
        const sweet = b.cat === 'D' || (b.main && GD.products[b.main].tag === 'dessert');
        if (up2) {
          // vorhandenes Gewürz dieser Richtung verstärken, sonst Standardgewürz hinzufügen
          const own = Object.keys(b.spices).filter(k => GD.spices[k] && (GD.spices[k].t[dim] || 0) >= 0.5 && b.spices[k] < 3)
            .sort((x, y) => GD.spices[y].t[dim] - GD.spices[x].t[dim])[0];
          const def = (sweet && T.dd) || T.def;
          if (b.spices[def] && b.spices[def] < 3) b.spices[def]++;
          else if (own) b.spices[own]++;
          else if (!b.spices[def]) {
            if (Object.keys(b.spices).length >= GD.maxSpices) { toast(`Maximal ${GD.maxSpices} Gewürze pro Gericht.`, true); break; }
            b.spices[def] = 1;
          } else { toast(`${T.name} ist schon auf „kräftig“ – für mehr wähle ein stärkeres Gewürz im Gewürzregal.`, true); break; }
        } else {
          const k = Object.keys(b.spices).filter(x => GD.spices[x] && GD.spices[x].t[dim]).sort((x, y) => GD.spices[y].t[dim] * b.spices[y] - GD.spices[x].t[dim] * b.spices[x])[0];
          if (!k) { toast(`Die ${T.name.toLowerCase()} kommt von Sauce, Zutaten oder der Grundwürzung – tausche dort, um sie zu verringern.`, true); break; }
          if (--b.spices[k] <= 0) delete b.spices[k];
        }
        break;
      }
      case 'b-new': st.builder = emptyBuilder(); st.bmod = 'komp'; break;
      case 'b-save': {
        const nameInp = document.querySelector('[data-act="b-name"]'); if (nameInp) st.builder.name = nameInp.value.trim();
        const res = A.saveRecipe(st.builder);
        if (res.ok) { toast(st.builder.id ? 'Rezept aktualisiert.' : 'Rezept gespeichert – denk an die Zielmengen im Lager!'); st.builder = emptyBuilder(); st.bmod = 'komp'; }
        else toast(res.msg, true);
        break;
      }
      case 'cat-search': st.catQ = el.value; break;
      case 'cat-clear': st.catQ = ''; break;
      case 'cat-f': st.catF[el.dataset.k] = !st.catF[el.dataset.k]; if (el.dataset.k === 'vegan' && st.catF.vegan) st.catF.veg = false; if (el.dataset.k === 'veg' && st.catF.veg) st.catF.vegan = false; break;
      case 'cat-sort': st.catSort = el.value; break;
      case 'sp-group': st.spGroup = el.dataset.k; break;
      case 'menu-search': st.menuQ = el.value; break;
      case 'menu-clear': st.menuQ = ''; break;
      case 'cat-tab': st.catTab = el.dataset.k; st.catQ = ''; break;
      case 'order-any': {
        const k = document.getElementById('oq-any-k').value, inp = document.getElementById('oq-any');
        const q = parseFloat(String(inp.value).replace(',', '.'));
        if (!q) { toast('Bitte eine Menge eingeben.', true); break; }
        const res = A.order(k, q, false);
        if (res.ok) { inp.value = ''; toast(`Bestellt – Ankunft ${relDay(res.arrive)}.`); } else toast(res.msg, true);
        break;
      }
      case 'drink-on': A.setDrink(el.dataset.k, { on: el.checked }); break;
      case 'drink-price': A.setDrink(el.dataset.k, { price: parseFloat(el.value.replace(',', '.')) }); break;
      case 'drinks-exp': A.drinksToExpected(); toast('Getränkepreise angepasst.'); break;
      case 'lunch-on': r(A.setLunch({ on: el.checked }), el.checked ? 'Mittagstisch aktiv (Mo–Fr).' : ''); break;
      case 'lunch-dish': A.setLunch({ id: el.value || null }); break;
      case 'lunch-price': A.setLunch({ price: parseFloat(el.value.replace(',', '.')) || S.lunch.price }); break;
      case 'lunch-from': case 'lunch-to': if (/^\d\d:\d\d$/.test(el.value)) A.setLunch({ [act === 'lunch-from' ? 'from' : 'to']: el.value }); break;
      case 'happy-on': A.setHappy({ on: el.checked }); break;
      case 'happy-from': case 'happy-to': if (/^\d\d:\d\d$/.test(el.value)) A.setHappy({ [act === 'happy-from' ? 'from' : 'to']: el.value }); break;
      case 'happy-disc': A.setHappy({ disc: +el.value }); break;
      case 'supplier': A.setSupplier(el.dataset.k); toast(`Lieferant gewechselt: ${GD.suppliers[el.dataset.k].name}`); break;
      case 'delivery': A.setDelivery(el.checked); break;
      case 'res-policy': A.setResPolicy(el.dataset.k); break;
      case 'vacation': r(A.vacation(el.dataset.id), 'Urlaub eingetragen – ab morgen eine Woche.'); break;
      case 'decor': { const k = el.dataset.k; if (S.decor !== k) ask(`Restaurant im Stil „${GD.decor[k].name}“ umgestalten? Kosten: ${eur(I.decorCost(), 0)}.`, () => r(A.setDecor(k), 'Umgestaltung abgeschlossen!'), 'Umgestalten'); break; }
      case 'goals-all': st.allGoals = !st.allGoals; break;
      case 'year-ok': A.yearSeen(); break;
      case 'style-light': A.setStyle({ light: el.dataset.k === '1' }); break;
      // Lager
      case 'order': case 'express': {
        const inp = document.getElementById('oq-' + el.dataset.k);
        const q = parseFloat(String(inp && inp.value).replace(',', '.'));
        if (!q) { toast('Bitte eine Menge eingeben.', true); break; }
        const res = A.order(el.dataset.k, q, act === 'express');
        if (res.ok) { inp.value = ''; toast(`Bestellt – Ankunft ${relDay(res.arrive)}.`); } else toast(res.msg, true);
        break;
      }
      case 'target': A.setTarget(el.dataset.k, parseFloat(el.value) || 0); break;
      case 'auto': A.setAuto(el.checked); break;
      case 'smart': A.setSmart(el.checked); break;
      case 'recommend': A.applyRecommended(); toast('Zielmengen neu berechnet.'); break;
      case 'discard': { const k = el.dataset.k; ask(`Gesamten Bestand „${GD.products[k].name}“ entsorgen?`, () => A.discard(k), 'Entsorgen'); break; }
      // Ausbau
      case 'upgrade': r(A.buyUpgrade(el.dataset.k), 'Ausbau abgeschlossen!'); break;
      case 'service': A.service(el.dataset.k, el.checked); break;
      // Finanzen
      case 'loan': r(A.loan(st.loan.amount, st.loan.months), 'Kredit ausgezahlt.'); break;
      case 'loan-amount': { const v = +el.value / 1000; st.loan.amount = Math.round(Math.exp(Math.log(1000) + v * (Math.log(500000) - Math.log(1000))) / 1000) * 1000; break; }
      case 'loan-exact': st.loan.amount = U.clamp(Math.round((parseFloat(el.value) || 1000) / 1000) * 1000, 1000, 500000); break;
      case 'loan-months': st.loan.months = +el.value; break;
      // Werben
      case 'sm-create': { const inp = document.getElementById('sm-handle'); r(Marketing.actions.createSocial(inp && (inp.value || inp.placeholder)), 'Account erstellt!'); break; }
      case 'sm-posts': Marketing.actions.setPosts(+el.value); break;
      case 'sm-budget': Marketing.actions.setBudget(+el.value); break;
      case 'sm-agency': Marketing.actions.setAgency(el.checked); break;
      case 'sm-post': r(Marketing.actions.postNow(), 'Beitrag veröffentlicht.'); break;
      case 'news': r(Marketing.actions.news(el.dataset.k), 'Anzeige geschaltet.'); break;
      case 'fair-book': { const sel = document.getElementById('fair-' + el.dataset.id); r(Marketing.actions.book(el.dataset.id, sel ? sel.value : 'klein'), 'Stand gebucht!'); break; }
      // Tutorial
      case 'tut-next': tutGo(S.tutorial.step + 1); break;
      case 'tut-prev': tutGo(S.tutorial.step - 1); break;
      case 'tut-skip': S.tutorial.done = true; break;
      case 'tut-restart': S.tutorial = { step: 0 }; tutGo(0); st.menuOpen = false; break;
      case 'repay': { const i = +el.dataset.i; ask('Kredit vollständig zurückzahlen (1 % Vorfälligkeitsentschädigung)?', () => r(A.repay(i), 'Kredit getilgt.'), 'Zurückzahlen'); break; }
      case 'ask-yes': { const f = st.ask && st.ask.fn; st.ask = null; if (f) f(); break; }
      case 'ask-no': st.ask = null; break;
      case 'import-open': st.importOpen = true; st.menuOpen = false; break;
      case 'sync-open': st.syncOpen = true; st.menuOpen = false; break;
      case 'sync-close': st.syncOpen = false; break;
      case 'sync-create': Main.syncCreate(); break;
      case 'sync-join': {
        const inp = document.getElementById('sync-code'), code = inp ? inp.value : '';
        if (Engine.S) ask('Den Spielstand auf diesem Gerät durch den online gespeicherten ersetzen?', () => Main.syncJoin(code), 'Ersetzen');
        else Main.syncJoin(code);
        break;
      }
      case 'sync-copy': try { navigator.clipboard.writeText(Cloud.pretty).then(() => { toast('Code kopiert.'); render(); }); } catch (e) { toast('Kopieren nicht möglich.', true); } break;
      case 'sync-off': ask('Sync auf diesem Gerät beenden? Der Online-Spielstand bleibt erhalten und kann später wieder mit dem Code geladen werden.', () => Main.syncOff(), 'Beenden'); break;
      case 'import-close': st.importOpen = false; break;
      case 'import-paste': { const ta = document.getElementById('import-text'); if (ta && Main.importText(ta.value)) st.importOpen = false; break; }
      case 'import-file': Main.importSave(); st.importOpen = false; break;
      // Modale
      case 'decide': Events.resolve(S, el.dataset.id, el.dataset.k, Engine.api); if (!S.pending.length) st.inbox = false; break;
      case 'close-offline': st.offline = null; break;
      case 'snooze': A.snooze(el.dataset.id); st.inbox = false; toast('Später – die Glocke 🔔 oben erinnert dich.'); break;
      case 'inbox': if (S.pending.length) st.inbox = true; else toast('Keine offenen Entscheidungen.'); st.menuOpen = false; break;
      case 'report-ok': if (S.report) S.report.seen = true; break;
      case 'price-exp': A.priceToExpected(el.dataset.id); break;
      case 'price-all': ask('Alle Preise auf die Gästeerwartung setzen? Eigene Preisanpassungen gehen dabei verloren.', () => A.allPricesToExpected(), 'Anpassen'); break;
      case 'menu-preview': st.menuPreview = true; break;
      case 'menu-preview-close': st.menuPreview = false; break;
      case 'refill': { const res = A.refill(el.dataset.k); if (res.ok) toast(`${amt(el.dataset.k, res.qty)} ${GD.products[el.dataset.k].name} bestellt – Ankunft ${relDay(res.arrive)}.`); else toast(res.msg, true); break; }
      case 'table-mix': A.setTableMix(el.dataset.k); toast('Tische umgestellt.'); break;
      case 'style-open': st.styleOpen = true; st.menuOpen = false; break;
      case 'style-logo': A.setStyle({ logo: el.dataset.k }); break;
      case 'style-accent': A.setStyle({ accent: el.dataset.k }); break;
      case 'style-close': { const n = document.getElementById('style-name'); if (n) A.setStyle({ name: n.value }); st.styleOpen = false; break; }
    }
    if (Engine.S && e.type !== 'input') Main.save();
    render();
  }

  function init() {
    const root = document.getElementById('app');
    root.addEventListener('click', handle);
    root.addEventListener('change', handle);
    root.addEventListener('input', handle);
    root.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('role') === 'button') { e.preventDefault(); handle({ type: 'click', target: e.target }); return; }
      if (e.key === 'Escape') { if (st.ask) st.ask = null; else if (st.styleOpen) st.styleOpen = false; else if (st.menuPreview) st.menuPreview = false; else if (st.inbox) st.inbox = false; else if (st.menuOpen) st.menuOpen = false; else return; render(); return; }
      if (e.key === 'Enter' && e.target.id === 'sync-code') { e.preventDefault(); handle({ type: 'click', target: root.querySelector('[data-act="sync-join"]') }); return; }
      if (e.key === 'Enter' && e.target.id === 'setup-name') { e.preventDefault(); handle({ type: 'click', target: root.querySelector('[data-act="setup-next"]') }); }
    });
  }

  return { init, render, st, toast };
})();
