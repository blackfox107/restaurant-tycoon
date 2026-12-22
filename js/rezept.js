/* =========================================================
   Restaurant Tycoon – Rezept-Baukasten und Produktkatalog
   ========================================================= */
'use strict';

const Rezept = (() => {
  const { esc, eur, num, pct, amt, bar, btn, seg, box } = Kit, I = Engine.info;
  const SLOT = { main: ['Hauptbestandteil', 'm'], side: ['Beilage', 's'], side2: ['Zweite Beilage', 's'], extra: ['Extra', 'x'] };
  const blank = () => ({ id: null, name: '', cat: 'H', size: 'M', main: null, side: null, side2: null, sauce: null, extras: [], mul: {}, method: 'standard', plating: 'standard', spices: {}, slot: 'main' });
  Object.assign(st, { b: blank(), bmod: 'komp', catTab: 'alle', catQ: '', catF: {}, catSort: 'name', spGroup: 'alle', menuQ: '' });
  const unitPrice = k => `${eur(I.ingPrice(k))}/${GD.products[k].unit === 'Getränk' ? 'Getränk' : GD.products[k].unit}`;
  function harm(h) {
    const [c, l] = h >= 80 ? ['ok', 'harmonisch'] : h >= 60 ? ['', 'stimmig'] : h >= 40 ? ['mid', 'gewagt'] : ['bad', 'passt nicht'];
    return `<span class="tag ${c}">${l} (${Math.round(h)})</span>`;
  }

  /* ---------- Suche: Groß/Klein, Umlaute und Akzente egal ---------- */
  const norm = v => String(v).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  const matchQ = (hay, q) => { const h = norm(hay); return norm(q).split(/\s+/).filter(Boolean).every(w => h.includes(w)); };
  const hayC = {};
  function prodHay(p) {
    if (hayC[p.id]) return hayC[p.id];
    const w = [p.name, (GD.productCats[p.cat] || {}).name, GD.tagNames[p.tag], GD.kindNames[p.kind], p.unit === 'Stk' ? 'stück' : ''];
    if (!GD.isMeat(p)) w.push('vegetarisch veggie'); if (!GD.isAnimal(p)) w.push('vegan');
    if (p.season) w.push('saison saisonal'); if (p.prestige) w.push('luxus premium');
    if (/TK/.test(p.name)) w.push('tiefkühl tiefkuhl'); if (p.por.m) w.push('hauptbestandteil'); if (p.por.s) w.push('beilage'); if (p.por.x) w.push('extra topping');
    for (const k in GD.productTaste[p.id] || {}) w.push(GD.tastes[k].name, k);
    return hayC[p.id] = w.filter(Boolean).join(' ');
  }
  function spiceHay(x) {
    const w = [x.name, 'gewürz würzen', GD.spiceGroups[x.group].name]; for (const k in x.t) w.push(GD.tastes[k].name, k);
    if (x.animal) w.push('tierisch'); else if (!x.meat) w.push('vegan'); return w.join(' ');
  }

  /* ---------- Beschreibungen ---------- */
  function line(r) {   // „Tagliatelle, Tomaten, Pesto, dazu Parmesan“
    const P = GD.products, sa = GD.sauces[r.sauce] || GD.sauces.ohne, L = [r.main, r.side, r.side2].filter(k => P[k]).map(k => esc(P[k].name)); if (!sa.none) L.push(esc(sa.name));
    return L.join(', ') + ((r.extras || []).length ? ', dazu ' + r.extras.filter(e => P[e]).map(e => esc(P[e].name)).join(', ') : '');
  }
  const icons = r => [r.main, r.side, r.side2, ...(r.extras || [])].filter(k => GD.products[k]).map(k => GD.products[k].icon).join('');
  function taste(t) {
    if (!t) return 'mild'; const W = { salzig: 'salzig', scharf: 'scharf', suess: 'süß', sauer: 'säuerlich', umami: 'herzhaft', aroma: 'würzig', rauch: 'rauchig' };
    const l = Object.keys(W).filter(k => t[k] >= 1.5 && !(k === 'salzig' && t[k] < 2.5)).sort((a, b) => t[b] - t[a]).slice(0, 4).map(k => (t[k] >= 4.5 ? 'sehr ' : t[k] >= 3 ? 'kräftig ' : 'leicht ') + W[k]);
    return l.length ? l.join(', ') : 'mild';
  }
  const diet = r => { const d = I.dietOf(r); return d.vegan ? '<span class="tag ok">vegan</span>' : d.veg ? '<span class="tag">vegetarisch</span>' : ''; };
  const tmp = b => ({ cat: b.cat, size: b.size, main: b.main, side: b.side, side2: b.side2, sauce: b.sauce || 'ohne', extras: b.extras, mul: b.mul, method: b.method, plating: b.plating, spices: b.spices });

  /** Teller mit den gewählten Zutaten */
  function plate(b) {
    const P = GD.products, e = (k, c) => (k && P[k] ? `<span class="${c}" data-key="pl-${c}-${k}">${P[k].icon}</span>` : ''), sa = b.sauce && b.sauce !== 'ohne' ? GD.sauces[b.sauce] : null;
    return `<div class="plate ${b.plating}">${sa ? `<i class="sauce" title="${esc(sa.name)}"></i>` : ''}${e(b.main, 'p-main')}${e(b.side, 'p-side')}${e(b.side2, 'p-side2')}${b.extras.map((k, i) => `<span class="p-x x${i}" data-key="pl-x-${k}">${P[k].icon}</span>`).join('')}${!b.main && !b.side ? '<em>Noch leer</em>' : ''}</div>`;
  }

  /* ---------- Baukasten ---------- */
  function builder() {
    const S = Engine.S, b = st.b, P = GD.products, T = tmp(b), full = b.main && b.side && b.sauce, tag = b.main ? P[b.main].tag : null, nSp = Object.keys(b.spices).length;
    const parts = b.main || b.side ? I.recipeParts(T) : [], q = (k, r) => (parts.find(x => x.k === k && x.role === r) || { q: 0 }).q;
    const chip = (k, slot) => { const v = q(k, slot), m = b.mul[k] || 1, A = GD.amountSteps; return `<div class="ing" data-key="ing-${slot}-${k}"><span class="em">${P[k].icon}</span><span class="grow"><b>${esc(P[k].name)}</b><small>${amt(k, v)} für ${eur(v * I.ingPrice(k))}</small></span>
      <span class="amtc"><button data-act="b-amt" data-k="${k}" data-d="-1" aria-label="weniger" ${m <= A[0] ? 'disabled' : ''}>${ic('minus')}</button><b>${Math.round(m * 100)} %</b><button data-act="b-amt" data-k="${k}" data-d="1" aria-label="mehr" ${m >= A[A.length - 1] ? 'disabled' : ''}>${ic('plus')}</button></span><button class="xb" data-act="b-clear" data-slot="${slot}" data-k="${k}" aria-label="${esc(P[k].name)} entfernen">${ic('kreuz')}</button></div>`; };
    const slot = (s, have, hint) => `<div class="slot ${b.slot === s ? 'on' : ''}" data-key="slot-${s}"><button class="slot-h" data-act="b-slot" data-k="${s}"><b>${SLOT[s][0]}</b><small>${hint}</small>${ic('plus')}</button>${have.map(k => chip(k, s)).join('')}</div>`;
    let body = '';
    if (st.bmod === 'komp') {
      const so = sweet => Object.entries(GD.sauces).filter(([, x]) => !x.none && !!x.sweet === sweet).sort((a, z) => (tag ? z[1].fits.includes(tag) - a[1].fits.includes(tag) : 0)).map(([k, x]) => `<option value="${k}" ${b.sauce === k ? 'selected' : ''}>${x.name} (${eur(x.cost)})${tag && x.fits.includes(tag) ? ' – passt' : ''}</option>`).join('');
      body = slot('main', b.main ? [b.main] : [], b.main ? 'tauschen' : 'zum Beispiel Lachs, Pasta oder Tofu') + slot('side', b.side ? [b.side] : [], b.side ? 'tauschen' : 'zum Beispiel Reis, Pommes oder Salat') +
        `<div class="slot"><div class="slot-h nob"><b>Sauce</b><select data-act="b-sauce" aria-label="Sauce"><option value="" ${b.sauce ? '' : 'selected'}>Sauce wählen</option><option value="ohne" ${b.sauce === 'ohne' ? 'selected' : ''}>Ohne Sauce</option><optgroup label="Herzhaft">${so(false)}</optgroup><optgroup label="Süß">${so(true)}</optgroup></select></div></div>` +
        slot('side2', b.side2 ? [b.side2] : [], b.side2 ? 'tauschen' : 'freiwillig') + slot('extra', b.extras, b.extras.length < GD.maxExtras ? `freiwillig, bis zu ${GD.maxExtras}` : 'voll');
    } else if (st.bmod === 'zub') {
      const m = b.main && P[b.main];
      body = `<p class="hint">Wie wird ${m ? esc(m.name) : 'der Hauptbestandteil'} gegart? Das ändert Geschmack, Dauer und Kosten.</p><div class="opts">${Object.entries(GD.methods).map(([k, x]) => {
        const fit = !m || k === 'standard' ? 0 : k === 'roh' ? (GD.rawOk.includes(b.main) || m.tag === 'veggie' || m.tag === 'dessert' || (m.t || 0) <= 2 ? 1 : -1) : (x.bad || []).includes(m.tag) ? -1 : (x.fits.includes('*') || x.fits.includes(m.tag)) ? 1 : 0;
        return `<button class="opt ${b.method === k ? 'on' : ''}" data-act="b-method" data-k="${k}"><b>${x.name}</b><small>${x.desc}</small><span class="tags">${x.time !== 1 ? `<span class="tag">Dauer ×${num(x.time, 2)}</span>` : ''}${x.price ? `<span class="tag">Preis +${Math.round((x.price - 1) * 100)} %</span>` : ''}${fit > 0 ? '<span class="tag ok">passt</span>' : fit < 0 ? '<span class="tag bad">ungeeignet</span>' : ''}${(x.themes || []).includes(S.theme) ? '<span class="tag mid">typisch</span>' : ''}</span></button>`; }).join('')}</div>`;
    } else if (st.bmod === 'wuerz') {
      const t = I.tasteProfile(T), sweet = b.cat === 'D' || tag === 'dessert', th = I.theme();
      body = `<p class="hint">${sweet ? 'Bei Desserts zählt vor allem die Süße.' : `Deine Gäste (${esc(th.name)}) mögen es ${['mild', 'mild', 'leicht scharf', 'mittelscharf', 'scharf', 'sehr scharf'][th.heat ?? 2]}.`} Mit + kommt das passende Gewürz dazu.</p><div class="tastes">${Object.entries(GD.tastes).map(([k, x]) => `<div class="ts"><span>${x.name}</span><div class="tb t-${k}"><i style="width:${U.clamp((t[k] || 0) / 8 * 100, 0, 100).toFixed(0)}%"></i></div><small>${I.tasteWord(t[k] || 0)}</small><button data-act="b-taste" data-k="${k}" data-d="-1" aria-label="${x.name} weniger">${ic('minus')}</button><button data-act="b-taste" data-k="${k}" data-d="1" aria-label="${x.name} mehr">${ic('plus')}</button></div>`).join('')}</div>
        ${nSp ? `<h3>Im Gericht <small>${nSp} von ${GD.maxSpices}</small></h3>${Object.keys(b.spices).filter(k => GD.spices[k]).map(k => { const x = GD.spices[k], l = b.spices[k]; return `<div class="ing" data-key="sp-${k}"><span class="em">${x.icon}</span><b class="grow">${esc(x.name)}</b><span class="lv">${[1, 2, 3].map(z => `<button class="${l === z ? 'on' : ''}" data-act="b-splvl" data-k="${k}" data-l="${z}">${GD.spiceLevels[z]}</button>`).join('')}</span><button class="xb" data-act="b-spdel" data-k="${k}" aria-label="${esc(x.name)} entfernen">${ic('kreuz')}</button></div>`; }).join('')}` : ''}
        <h3>Typisch für ${esc(th.name)}</h3><div class="chips">${(th.spices || []).filter(k => !b.spices[k]).map(k => `<button class="chip" data-act="b-spice" data-k="${k}">${GD.spices[k].icon} ${esc(GD.spices[k].name)}</button>`).join('')}<button class="chip more" data-act="cat-open" data-k="gewuerze">Alle ${Object.keys(GD.spices).length} Gewürze</button></div>`;
    } else body = `<p class="hint">Wie kommt das Gericht zum Gast? Das beeinflusst Dauer, Preis und wer es bestellt.</p><div class="opts">${Object.entries(GD.platings).map(([k, x]) => `<button class="opt ${b.plating === k ? 'on' : ''}" data-act="b-plating" data-k="${k}"><b>${x.name}</b><small>${x.desc}</small><span class="tags">${x.time ? `<span class="tag">${x.time > 0 ? '+' : '−'}${num(Math.abs(x.time), 1)} Min.</span>` : ''}${x.price !== 1 ? `<span class="tag">Preis ${x.price > 1 ? '+' : '−'}${Math.round(Math.abs(x.price - 1) * 100)} %</span>` : ''}${(x.bad || []).includes(S.type) ? '<span class="tag bad">passt nicht zu dir</span>' : (x.fits || []).includes(S.type) ? '<span class="tag ok">passt zu dir</span>' : ''}</span></button>`).join('')}</div>`;

    let calc = '<p class="hint">Wähle Hauptbestandteil, Beilage und Sauce. Dann siehst du hier Kosten, Preis und wie gut alles zusammenpasst.</p>';
    if (full) {
      const cost = I.recipeCost(T), exp = I.expectedPrice(T), h = I.recipeHarmony(T);
      calc = `<div class="calc"><div><small>Zutaten kosten</small><b>${eur(cost)}</b></div><div><small>Gäste zahlen gern</small><b>${eur(exp)}</b></div><div><small>Wareneinsatz</small><b>${pct(cost / (exp / (1 + GD.vatFood)))}</b></div><div><small>Dauer</small><b>${Math.round(I.recipeTime(T))} Min.</b></div></div>
        <div class="kv"><span>Wie gut passt alles zusammen?</span>${harm(h.score)}</div>${bar(h.score)}<div class="kv"><span>Schmeckt</span><b>${taste(h.taste)}</b></div>
        <ul class="notes">${h.notes.map(x => `<li class="${x[0] === '+' ? 'ok' : 'bad'}">${ic(x[0] === '+' ? 'haken' : 'kreuz')}${esc(x[1])}</li>`).join('')}</ul>`;
    }
    const mods = [['komp', 'Zutaten'], ['zub', 'Garen'], ['wuerz', 'Würzen' + (nSp ? ` (${nSp})` : '')], ['anr', 'Anrichten']];
    return `<div class="b-top">${plate(b)}<div class="grow"><input type="text" class="big" maxlength="50" placeholder="Name des Gerichts" value="${esc(b.name)}" data-act="b-name" aria-label="Name des Gerichts">
        ${seg('b-cat', [['V', 'Vorspeise'], ['H', 'Hauptgericht'], ['D', 'Dessert']], b.cat)}${seg('b-size', Object.entries(GD.sizes).map(([k, z]) => [k, z.name]), b.size)}</div></div>
      ${seg('b-mod', mods, st.bmod, 'full')}<div class="b-body">${body}</div>
      <div class="b-calc">${calc}</div>
      <div class="acts end">${btn('b-new', b.id ? 'Abbrechen' : 'Leeren')}${btn('b-save', b.id ? 'Änderungen speichern' : 'Rezept speichern', { cls: 'pri', off: !full })}</div>`;
  }

  /* ---------- Katalog ---------- */
  function spiceItem(x) {
    const has = !!st.b.spices[x.id], th = I.theme();
    return `<div class="prod" data-key="cs-${x.id}"><span class="em">${x.icon}</span><div class="grow"><b>${esc(x.name)}</b><small>${Object.entries(x.t).map(([k]) => GD.tastes[k].name).join(', ')}, ab ${eur(x.cost)} pro Portion</small><span class="tags">${(th.spices || []).includes(x.id) ? '<span class="tag mid">typisch</span>' : ''}${x.prestige ? '<span class="tag gold">edel</span>' : ''}${x.meat ? '<span class="tag">mit Fisch</span>' : x.animal ? '<span class="tag">tierisch</span>' : ''}</span></div>${has ? '<span class="tag ok">dabei</span>' : `<button class="btn sm" data-act="b-spice" data-k="${x.id}">Dazu</button>`}</div>`;
  }
  function catalog() {
    const S = Engine.S, b = st.b, P = GD.products, F = st.catF, por = SLOT[b.slot][1], f = b.slot === 'extra' ? 1 : GD.catFactor[b.cat], mon = new Date(S.time).getMonth(), q = st.catQ.trim(), tag = b.main ? P[b.main].tag : null, sp = st.catTab === 'gewuerze' && !q;
    let L = Object.values(P).filter(p => p.cat !== 'drinks' && !p.legacy && GD.productCats[p.cat] && (q || p.por[por]));
    if (q) L = L.filter(p => matchQ(prodHay(p), q)); else if (st.catTab !== 'alle') L = L.filter(p => p.cat === st.catTab);
    if (F.veg) L = L.filter(p => !GD.isMeat(p)); if (F.vegan) L = L.filter(p => !GD.isAnimal(p)); if (F.stock) L = L.filter(p => I.stockQty(p.id) > 0); if (F.season) L = L.filter(p => !p.season || p.season.includes(mon));
    if (F.fit && tag && (b.slot === 'side' || b.slot === 'side2')) L = L.filter(p => (GD.sideFits[tag] || []).includes(p.kind));
    const ppp = p => p.por[por] ? p.por[por] * f * I.ingPrice(p.id) : Infinity;
    if (st.catSort === 'preis') L.sort((x, y) => ppp(x) - ppp(y)); else if (st.catSort === 'preisab') L.sort((x, y) => (ppp(y) === Infinity ? -1 : ppp(y)) - (ppp(x) === Infinity ? -1 : ppp(x))); else L.sort((x, y) => x.name.localeCompare(y.name, 'de'));
    let G = Object.values(GD.spices); if (q) G = G.filter(x => matchQ(spiceHay(x), q)); else if (st.spGroup !== 'alle') G = G.filter(x => x.group === st.spGroup);
    if (F.vegan) G = G.filter(x => !x.animal && !x.meat); if (F.veg) G = G.filter(x => !x.meat); G.sort((x, y) => x.name.localeCompare(y.name, 'de'));
    const row = p => { const ok = !!p.por[por], sq = I.stockQty(p.id), inR = [b.main, b.side, b.side2, ...b.extras].includes(p.id), fits = tag && (b.slot === 'side' || b.slot === 'side2') && (GD.sideFits[tag] || []).includes(p.kind);
      return `<div class="prod ${ok ? '' : 'dim'}" data-key="cp-${p.id}"><span class="em">${p.icon}</span><div class="grow"><b>${esc(p.name)}</b><small>${ok ? `${eur(ppp(p))} pro Portion, ` : ''}${unitPrice(p.id)}, hält ${p.shelf >= 365 ? 'sehr lange' : p.shelf === 1 ? 'einen Tag' : p.shelf + ' Tage'}${sq > 0 ? `, ${amt(p.id, sq)} auf Lager` : ''}</small><span class="tags">${fits ? '<span class="tag ok">passt</span>' : ''}${!GD.isAnimal(p) ? '<span class="tag">vegan</span>' : !GD.isMeat(p) ? '<span class="tag">vegetarisch</span>' : ''}${p.prestige ? '<span class="tag gold">Luxus</span>' : ''}${p.season ? p.season.includes(mon) ? '<span class="tag ok">Saison</span>' : '<span class="tag bad">keine Saison, teurer</span>' : ''}</span></div>${inR ? '<span class="tag ok">dabei</span>' : ok ? `<button class="btn sm" data-act="b-pick" data-k="${p.id}">Wählen</button>` : ''}</div>`; };
    const chip = (k, l) => `<button class="chip ${F[k] ? 'on' : ''}" data-act="cat-f" data-k="${k}" aria-pressed="${!!F[k]}">${l}</button>`, tabs = [['alle', 'Alle'], ...Object.entries(GD.productCats).map(([k, c]) => [k, c.name]), ['gewuerze', 'Gewürze']];
    return `<div class="search">${ic('suche')}<input type="search" data-act="cat-search" value="${esc(st.catQ)}" placeholder="Lachs, Käse, vegan, scharf …" aria-label="Katalog durchsuchen">${q ? `<button data-act="cat-clear" aria-label="Suche löschen">${ic('kreuz')}</button>` : ''}</div>
      ${q ? '' : `<div class="hscroll">${tabs.map(([k, n]) => `<button class="chip ${st.catTab === k ? 'on' : ''}" data-act="cat-tab" data-k="${k}">${n}</button>`).join('')}</div>`}
      ${sp ? `<div class="hscroll sub">${[['alle', 'Alle Richtungen'], ...Object.entries(GD.spiceGroups).map(([k, g]) => [k, g.name])].map(([k, n]) => `<button class="chip ${st.spGroup === k ? 'on' : ''}" data-act="sp-group" data-k="${k}">${n}</button>`).join('')}</div>` : `<div class="chips tight">${chip('veg', 'vegetarisch')}${chip('vegan', 'vegan')}${chip('stock', 'auf Lager')}${chip('season', 'Saison')}${b.slot.startsWith('side') && tag ? chip('fit', 'passend') : ''}<select data-act="cat-sort" aria-label="Sortierung"><option value="name" ${st.catSort === 'name' ? 'selected' : ''}>A bis Z</option><option value="preis" ${st.catSort === 'preis' ? 'selected' : ''}>günstig zuerst</option><option value="preisab" ${st.catSort === 'preisab' ? 'selected' : ''}>teuer zuerst</option></select></div>`}
      <div class="catalog">${sp ? G.map(spiceItem).join('') : L.map(row).join('') + (q && G.length ? `<h3>Gewürze</h3>${G.map(spiceItem).join('')}` : '')}${(sp ? G : L.concat(q ? G : [])).length ? '' : '<p class="hint">Nichts gefunden. Probier es mit einem anderen Wort oder ohne Filter.</p>'}</div>`;
  }
  const catTitle = () => (st.catTab === 'gewuerze' && !st.catQ ? 'Gewürzregal' : SLOT[st.b.slot][0] + ' wählen');
  function edit(r, copy) {
    st.b = { id: copy ? null : r.id, name: copy ? (r.name + ' (Variante)').slice(0, 50) : r.name, cat: r.cat, size: r.size || 'M', main: r.main, side: r.side, side2: r.side2 || null, sauce: r.sauce, extras: (r.extras || []).slice(), mul: { ...r.mul }, method: r.method || 'standard', plating: r.plating || 'standard', spices: { ...r.spices }, slot: 'main' }; st.bmod = 'komp'; if (st.catTab === 'gewuerze') st.catTab = 'alle';
  }
  return { builder, catalog, catTitle, blank, edit, harm, line, icons, taste, diet, unitPrice, matchQ, SLOT, tmp };
})();
