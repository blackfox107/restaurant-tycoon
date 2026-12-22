/* =========================================================
   Restaurant Tycoon – Leben im Restaurant (Version 6)
   Mithelfen & Fähigkeiten, Stammgäste, Veranstaltungen, Geräte,
   Bewertungen beantworten, Rangliste & Auszeichnung, Kapitel,
   Tagesziele, Empfehlung des Tages, Retter-Tüten, Gutscheine.
   ========================================================= */
'use strict';

const Extras = (() => {
  const { MIN, HOUR, DAY } = U;
  const has = k => Engine.api.gear(k);
  const lvl = k => Engine.api.skill(k);
  const FRIED = ['pommes', 'kroketten', 'wedges', 'skpommes', 'roesti', 'nuggets', 'vegnuggets', 'falafel', 'backfisch', 'calamari'];

  /* ================= Spielstand vorbereiten ================= */
  function ensure(S) {
    const old = !S.boss;
    S.stats = Object.assign({ guests: 0, replies: 0, special: 0, shows: 0, azubis: 0, rank1: 0 }, S.stats);
    S.regs = S.regs || []; S.shows = S.shows || []; S.showLog = S.showLog || [];
    S.gear = S.gear || {}; S.gearOff = S.gearOff || {};
    S.rescue = S.rescue || { on: false, bags: 0, rev: 0 };
    S.vouchers = S.vouchers || { on: false, open: 0, sold: 0 };
    S.award = S.award || { n: 0 };
    S.chDone = S.chDone || {};
    S.scheduled = S.scheduled || [];
    if (S.deko === undefined) S.deko = null;
    if (S.special === undefined) S.special = null;
    if (!S.rivals) S.rivals = GD.rivals[S.location].map(([n, t, b]) => ({ n, t, base: b, rep: Math.round((b + U.rnd(-0.1, 0.1)) * 100) / 100 }));
    for (const s of S.staff.concat(S.applicants)) {
      if (!s.traits) s.traits = Engine.api.rollTraits(s.role, false);
      if (s.contract === 'azubi') { s.contract = 'vollzeit'; s.azubi = true; }
      if (s.azubi && s.wage >= 12) s.wage = GD.azubi.wage;   // eine ältere Version hat auf Mindestlohn angehoben
    }
    for (const r of S.reviews) if (!r.id) r.id = U.id();
    if (old) {
      S.boss = { xp: 0, lvl: 1, pts: 1, skills: {}, energy: 100, task: null, until: 0, mins: 0, today: 0 };
      // Bisherige Erfolge zählen: ältere Spielstände starten mit passender Stufe
      let n = Math.min(1500, S.stats.guests * 0.15);
      for (const g of GD.goals) if ((S.goalsDone || {})[g.id]) n += g.xp || 0;
      S.boss.xp = n; while (S.boss.xp >= need(S.boss.lvl)) { S.boss.xp -= need(S.boss.lvl); S.boss.lvl++; S.boss.pts++; }
    }
    if (!S.dg || !S.dg.list) S.dg = { day: null, list: [] };
  }

  /* ================= Du: mithelfen, Erfahrung, Fähigkeiten ================= */
  const need = l => Math.round(8 * Math.pow(l, 1.5)) * 10;
  function xp(S, n, A) {
    const b = S.boss; b.xp += n;
    while (b.xp >= need(b.lvl)) {
      b.xp -= need(b.lvl); b.lvl++; b.pts++;
      A.log('good', `Du bist jetzt Stufe ${b.lvl}. Ein Fähigkeitspunkt wartet auf dich.`); A.emit('level', b.lvl);
    }
  }
  /** Mithelfende Chefin / mithelfender Chef als zusätzliche Kraft im Dienst */
  function helper(S, t) {
    const b = S.boss; if (!b || !b.task || b.until <= t || b.energy <= 0) return null;
    const role = { kueche: 'koch', service: 'kellner', spuelen: 'spueler' }[b.task]; if (!role) return null;
    const sk = role === 'koch' ? 36 + (b.skills.kochen || 0) * 11 : role === 'kellner' ? 40 + (b.skills.gastgeber || 0) * 11 : 60;
    return { boss: true, role, skill: Math.min(100, sk + b.lvl), mot: 100, traits: [] };
  }
  const greeting = S => !!(S.boss && S.boss.task === 'gaeste' && S.boss.until > S.time);
  function stopTask(S, A, why) {
    const b = S.boss; if (!b.task) return;
    A.log('info', `${GD.tasks[b.task].name} beendet${why ? ' – ' + why : ''}.`); b.task = null; b.until = 0;
  }

  /* ================= Wirkungen auf das Restaurant ================= */
  const month = S => new Date(S.time).getMonth();
  const cold = S => [9, 10, 11, 0, 1, 2].includes(month(S));
  const dekoFits = S => !!S.deko && S.deko === GD.seasonOn(new Date(S.time));
  function showNow(S, t) {
    if (!S.shows || !S.shows.length) return null;
    const h = new Date(t).getHours(), k = U.dkey(t);
    return S.shows.find(x => x.date === k && h >= GD.shows[x.k].from && h < GD.shows[x.k].to) || null;
  }
  const lerp = (v, s) => 1 + (v - 1) * s;
  function rank(S) {
    const list = S.rivals.map(r => ({ n: r.n, t: r.t, rep: r.rep }));
    const listed = S.rep.count >= 15;
    if (listed) list.push({ n: S.name, t: S.theme, rep: S.rep.value, me: true });
    list.sort((a, b) => b.rep - a.rep);
    return { list, place: listed ? list.findIndex(x => x.me) + 1 : 0 };
  }
  function replyRate(S) {
    const L = S.reviews.filter(r => S.time - r.t < 14 * DAY && S.time - r.t > 2 * HOUR);
    return L.length ? L.filter(r => r.reply).length / L.length : 0;
  }
  const buzz = S => Math.min(0.08, S.regs.filter(r => r.love >= 70).length * 0.006);
  function demandParts(S) {
    const p = {}, pl = S.stats.place || 0;
    p['Stammgäste erzählen es weiter'] = 1 + buzz(S);
    p['Platz in der Rangliste'] = pl === 1 ? 1.06 : pl === 2 || pl === 3 ? 1.03 : 1;
    p['Genussführer'] = 1 + 0.05 * (S.award.n || 0);
    p['Antworten auf Bewertungen'] = 1 + 0.03 * replyRate(S);
    p['Saisondeko'] = dekoFits(S) ? 1.02 : 1;
    p['Geräte & Extras'] = (has('parkplatz') ? { dorf: 1.08, kueste: 1.05, stadt: 1.02 }[S.location] : 1) * (has('kamin') && cold(S) ? 1.03 : 1);
    return p;
  }
  let dCache = null;
  function demand(S, t) {
    if (!S.boss) return 1;   // Spielstand wird gerade erst angelegt
    const key = Math.floor(S.time / HOUR);
    if (!dCache || dCache.S !== S || dCache.key !== key) { let m = 1; const p = demandParts(S); for (const k in p) m *= p[k]; dCache = { S, key, m }; }
    const s = showNow(S, t);
    return dCache.m * (s ? lerp(GD.shows[s.k].demand, s.str) : 1);
  }
  /** Welche Gästetypen durch deine Ausstattung öfter kommen */
  function gearSeg(k, h) {
    let v = 1;
    if (k === 'familie') v *= (has('kinderecke') ? 1.3 : 1) * (has('rampe') ? 1.1 : 1);
    if (k === 'senioren' && has('rampe')) v *= 1.25;
    if ((k === 'studis' || k === 'business') && has('wlan')) v *= h >= 9 && h < 17 ? 1.3 : 1.1;
    return v;
  }
  function segMul(S, k, t) {
    let v = gearSeg(k, new Date(t).getHours());
    const s = showNow(S, t); if (s) v *= lerp(GD.shows[s.k].seg[k] || 1, s.str);
    return v;
  }
  function drinkMul(S, k, t) {
    let v = 1;
    if (k === 'kaffee' && has('siebtraeger')) v *= 1.35;
    if (k === 'bier' && has('zapfanlage')) v *= 1.2;
    if (k === 'wein' && has('weinschrank')) v *= 1.25;
    const s = showNow(S, t); if (s) v *= lerp(GD.shows[s.k].drinks[k] || 1, s.str);
    return v;
  }
  const isOven = r => (GD.products[r.main] || {}).tag === 'teig' || r.method === 'ofen';
  const isFried = r => r.method === 'frittieren' || FRIED.includes(r.main);
  function quality(r, ctx) {
    let q = lvl('kochen') * 0.6;
    if (has('steinofen') && isOven(r)) q += 8;
    if (has('holzgrill') && r.method === 'grillen') q += 8;
    if (has('fritteuse') && isFried(r)) q += 6;
    if (has('wokherd') && r.method === 'wok') q += 7;
    if (has('smoker') && r.method === 'raeuchern') q += 9;
    if (has('vakuum') && r.method === 'sousvide') q += 7;
    if (r.cat === 'D') q += (has('eismaschine') ? 8 : 0) + (ctx.sweet || 0);
    return q;
  }
  function timeMul(r) {
    let v = 1;
    if (has('steinofen') && isOven(r)) v *= 0.8;
    if (has('fritteuse')) v *= isFried(r) ? 0.75 : FRIED.includes(r.side) || FRIED.includes(r.side2) ? 0.9 : 1;
    if (has('wokherd') && r.method === 'wok') v *= 0.75;
    return v;
  }
  function priceMul(r) {
    return (has('steinofen') && isOven(r) ? 1.05 : 1) * (has('holzgrill') && r.method === 'grillen' ? 1.05 : 1) * (has('smoker') && r.method === 'raeuchern' ? 1.06 : 1);
  }
  const ambience = S => (has('kamin') && cold(S) ? 8 : 0) + (S.deko ? (dekoFits(S) ? 6 : -4) : 0);
  const patience = (S, g) => (greeting(S) ? 1.25 : 1) * (g.seg === 'familie' && has('kinderecke') ? 1.25 : 1) * (g.treat ? 1.2 : 1) * (g.reg ? 1.2 : 1);
  function mood(S, g, ctx) {
    let v = 0;
    if (g.treat) v += 8;
    if (g.gotFav === 1) v += 4;
    if (!g.delivery && greeting(S)) v += 5 + lvl('gastgeber');
    if (g.seg === 'familie' && has('kinderecke')) v += 5;
    if (g.seg === 'senioren' && has('rampe')) v += 3;
    if (ctx.lang && (g.seg === 'touristen' || g.seg === 'business')) v += 4;
    const s = !g.delivery && showNow(S, S.time); if (s) v += GD.shows[s.k].mood * s.str;
    return v;
  }

  /* ================= Bewertungstexte ================= */
  /** Passender Satz zur Bewertung: Gericht, stärkste oder schwächste Seite, Gästetyp – ohne ständige Wiederholung */
  function reviewText(S, g, stars, why, parts) {
    const B = GD.reviewBits, last = S.reviews.slice(0, 14).map(r => r.text), lv = Math.max(2, Math.min(5, stars)), quick = g.takeaway || g.delivery || ['imbiss', 'fastfood', 'kalt'].includes(S.type);
    if (!parts) return pickNew(B.angry, last);
    if (g.gotFav === 1 && stars >= 4) return pickNew(['Mein Lieblingsgericht, wie immer wunderbar!', 'Wir kommen seit Wochen, und es wird nie langweilig.', 'Wie immer bestens. Bis zum nächsten Mal!'], last);
    if (g.dietMiss && stars <= 3) return (g.diets || []).includes('vegan') ? 'Leider nichts Veganes auf der Karte.' : 'Kein einziges vegetarisches Hauptgericht, schade.';
    const L = [], mains = g.items.map(x => Engine.info.recipe(x.d)).filter(r => r && r.name.length < 34), d = mains.length ? U.pick(mains).name : null;
    const dish = () => { if (d) L.push(...B.dish[lv].map(t => t.replace('{d}', d))); };
    if (stars >= 4) {
      const best = Object.keys(parts).filter(k => !quick || k !== 'amb').sort((a, b) => parts[b] - parts[a]).slice(0, 2), z = Math.random();
      if (z < 0.36) dish(); else if (z < 0.68) L.push(...B.good[U.pick(best)]); else if (z < 0.86) L.push(...(quick ? B.togo : B.seg[g.seg] || [])); else L.push(...GD.reviews[stars]);
    } else if (why && why !== 'diet' && B.bad[why] && (why === 'stock' || parts[why] < 88)) { if (why === 'food' && Math.random() < 0.55) dish(); else L.push(...B.bad[why][lv]); }
    else L.push(...(lv === 3 ? B.okay : GD.reviews[lv]));
    return pickNew(L.length ? L : GD.reviews[stars], last);
  }
  function pickNew(L, last) { const f = L.filter(t => !last.includes(t)); return U.pick(f.length ? f : L); }

  /* ================= Stammgäste ================= */
  const REG_MAX = 24;
  function regName(seg, size) {
    const F = GD.firstNames, L = U.pick(GD.lastNames);
    if (seg === 'familie') return 'Familie ' + L;
    if (seg === 'senioren') return size >= 2 ? 'Ehepaar ' + L : (Math.random() < 0.5 ? 'Frau ' : 'Herr ') + L;
    if (seg === 'paare') return U.pick(F) + ' & ' + U.pick(F);
    if (seg === 'business') return (Math.random() < 0.5 ? 'Frau ' : 'Herr ') + L;
    return U.pick(F) + ' ' + L;
  }
  function planVisit(S, r, t, A) {
    const gap = Math.max(1, Math.round(U.rnd(3, 11) * (1.5 - r.love / 100))), C = Engine.info.curve();
    for (let i = 0; i < 14; i++) {
      const day = U.day0(t, gap + i, 720), W = A.windowsFor(new Date(day).getDay()).filter(w => w[1] - w[0] > 90);
      if (!W.length) continue;
      const w = U.pick(W); let best = null;
      for (let k = 0; k < 4; k++) { const m = U.rint(w[0] + 15, w[1] - 60), v = C[Math.floor(m / 60) % 24] * U.rnd(0.5, 1); if (!best || v > best.v) best = { m, v }; }
      return U.day0(day, 0, best.m);
    }
    return U.day0(t, 7, 1080);
  }
  function visit(S, r, t, A) {
    if (!A.acceptsGuests(t)) { r.love = Math.max(0, r.love - 4); r.next = planVisit(S, r, t, A); return; }
    A.spawnGroup(r.size, { seg: r.seg, reg: r.id, fav: r.fav });
    r.next = 0; r.here = true;
  }
  function regAfter(S, g, score, total, angry, A) {
    const r = S.regs.find(x => x.id === g.reg); if (!r) return;
    const before = r.love;
    let d = angry ? -14 : (score - 60) / 5;
    if (d > 0) d *= 1 + 0.12 * lvl('gastgeber');
    d += g.gotFav === 1 ? 2 : g.gotFav === -1 ? -4 : g.gotFav === -2 ? -3 : 0;
    r.love = U.clamp(r.love + d, 0, 100); r.visits++; r.last = S.time; r.spent = (r.spent || 0) + total; r.here = false; r.d = Math.round(d);
    if (g.gotFav === -2) { const it = g.items.find(x => { const q = A.recipe(x.d); return q && q.cat === 'H'; }); if (it) r.fav = it.d; }
    r.next = planVisit(S, r, S.time, A);
    if (r.love <= 4) { S.regs = S.regs.filter(x => x !== r); A.log('bad', `${r.name} kommt nicht mehr – zu oft enttäuscht.`); }
    else if (before < 70 && r.love >= 70) A.log('good', `${r.name} empfiehlt dich jetzt weiter.`);
  }
  function maybeRegular(S, g, score, A) {
    if (g.bus || g.critic || g.delivery || g.promi || g.takeaway && S.type === 'restaurant' || score < 72 || S.regs.length >= REG_MAX) return;
    const day = { stadt: 0.4, kueste: 0.42, dorf: 0.55 }[S.location], H = S.history.filter(h => h.guests > 0).slice(-7);   // etwa so viele neue Stammgäste pro Tag
    const groups = Math.max(12, (H.length ? H.reduce((a, h) => a + h.guests, 0) / H.length : 60) / 2.4);
    const p = day / groups * (1 + 0.15 * lvl('gastgeber')) * (score > 84 ? 1.5 : 1) * (S.regs.length < 3 ? 3 : 1);
    if (Math.random() > p) return;
    const it = g.items.find(x => { const q = A.recipe(x.d); return q && q.cat === 'H'; }) || g.items[0]; if (!it) return;
    const size = Math.min(g.size, 4), r = { id: U.id(), name: regName(g.seg, size), seg: g.seg, size, fav: it.d, love: Math.round(U.rnd(28, 42)), visits: 1, since: S.time, last: S.time, spent: 0,
      bday: String(U.rint(1, 12)).padStart(2, '0') + '-' + String(U.rint(1, 28)).padStart(2, '0') };
    r.next = planVisit(S, r, S.time, A); S.regs.push(r);
    A.log('good', `${r.name} will wiederkommen – ein neuer Stammgast!`); A.emit('regular', r);
  }

  function afterPay(S, g, score, total, angry) {
    const A = Engine.api;
    if (!angry) xp(S, g.size * 0.15, A);
    const sh = showNow(S, S.time); if (sh && !g.delivery && !angry) { sh.guests = (sh.guests || 0) + g.size; sh.rev = (sh.rev || 0) + total; }
    if (g.reg) regAfter(S, g, score, total, angry, A); else if (!angry) maybeRegular(S, g, score, A);
    if (g.promi) {
      const val = 1 + score / 23.5;
      if (val >= 4.1) { A.addEffect({ kind: 'demand', value: 1.18, until: S.time + 10 * DAY, label: 'Prominenter Besuch' }); A.log('good', 'Der prominente Gast schwärmt öffentlich von deinem Restaurant.'); }
      else if (val < 3) { A.addEffect({ kind: 'demand', value: 0.93, until: S.time + 7 * DAY, label: 'Enttäuschter Promi' }); A.log('bad', 'Der prominente Gast war enttäuscht und erzählt es weiter.'); }
      else A.log('info', 'Der prominente Gast ging zufrieden, aber ohne großes Lob.');
    }
  }
  function lost(S, g) {
    const A = Engine.api;
    if (g.reg) { const r = S.regs.find(x => x.id === g.reg); if (r) { r.love = Math.max(0, r.love - 7); r.here = false; r.next = planVisit(S, r, S.time, A); A.log('bad', `Für ${r.name} war kein Tisch frei.`); } }
    if (g.promi) A.log('bad', 'Für den prominenten Gast war kein Tisch frei – schade!');
  }

  /* ================= Veranstaltungen ================= */
  function showCheck(S, k, dateKey) {
    const D = GD.shows[k], [y, m, d] = dateKey.split('-').map(Number), day = new Date(y, m - 1, d), A = Engine.api;
    if ((D.not || []).includes(S.type)) return { ok: false, msg: 'Passt nicht zu deiner Betriebsart.' };
    if (!D.days.includes(day.getDay())) return { ok: false, msg: `Geht nur ${D.days.map(x => U.dayShort[x]).join(', ')}.` };
    if (D.amb && (S.upgrades.ambiente || 0) < D.amb) return { ok: false, msg: 'Braucht mindestens Ambiente Stufe 1.' };
    if (U.day0(day.getTime(), 0, D.from * 60) <= S.time) return { ok: false, msg: 'Dafür ist es an diesem Tag zu spät.' };
    if (!A.windowsFor(day.getDay()).some(w => w[0] <= D.from * 60 + 60 && w[1] >= Math.min(D.to * 60 - 60, w[0] + 9999))) return { ok: false, msg: `Dein Restaurant ist zwischen ${D.from} und ${D.to} Uhr nicht geöffnet.` };
    if (S.shows.some(x => x.date === dateKey)) return { ok: false, msg: 'An diesem Tag ist schon etwas geplant.' };
    const lead = Math.round((U.day0(day.getTime()) - U.day0(S.time)) / DAY);
    let str = lead >= 3 ? 1 : lead >= 1 ? 0.8 : 0.55; const why = [];
    if (lead < 3) why.push(lead ? 'kurzfristig angekündigt' : 'erst heute angekündigt');
    const near = S.shows.concat(S.showLog).some(x => x.k === k && Math.abs(new Date(x.date + 'T12:00').getTime() - day.getTime()) < GD.showGap * DAY);
    if (near) { str *= 0.6; why.push('gab es erst vor Kurzem'); }
    if (S.social) str += Math.min(0.15, S.social.followers / Marketing.info.followerCap(S) * 0.4);
    return { ok: true, str: Math.round(Math.min(1.15, str) * 100) / 100, why, cost: D.cost };
  }
  function finishShow(S, x, A) {
    S.shows = S.shows.filter(y => y !== x);
    const D = GD.shows[x.k], wd = new Date(x.date + 'T12:00').getDay(), H = (S.hourAvg || {})[wd];
    x.usual = H ? Math.round(H.slice(D.from, D.to).reduce((a, b) => a + b, 0)) : null;
    x.guests = x.guests || 0; x.rev = Math.round(x.rev || 0);
    S.showLog.unshift(x); S.showLog.length = Math.min(S.showLog.length, 12);
    if (!x.guests) { A.log('bad', `${D.name}: Es kam niemand. War geöffnet?`); return; }
    S.stats.shows++; xp(S, 30, A);
    if (S.social) S.social.followers += x.guests * 0.4;
    for (const r of S.regs) if (Math.random() < 0.3) r.love = Math.min(100, r.love + 2);
    A.log('good', `${D.name} vorbei: ${x.guests} Gäste${x.usual ? ` (sonst etwa ${x.usual})` : ''} und ${U.eur(x.rev, 0)} Umsatz.`);
  }

  /* ================= Empfehlung des Tages ================= */
  function soonValue(S, r) {
    const ing = Engine.api.recipeIng(r); let v = 0, top = null;
    for (const k in ing) {
      const q = (S.stock[k] || []).filter(b => b.exp - S.time < 30 * HOUR).reduce((a, b) => a + b.q, 0);
      const x = Math.min(q, ing[k] * 25) * GD.products[k].price; v += x; if (x > 0.5 && (!top || x > top.x)) top = { k, x, q };
    }
    return { v, top };
  }
  function suggestSpecial(S) {
    let best = null;
    for (const r of Engine.api.activeRecipes()) {
      if (r.cat !== 'H' && r.cat !== 'V') continue;
      const s = soonValue(S, r), net = r.price / (1 + GD.vatFood) - Engine.info.recipeCost(r), sc = s.v * 1.2 + net * 0.35 + Engine.api.recipeHarmony(r).score / 40;
      if (!best || sc > best.sc) best = { id: r.id, name: r.name, sc, top: s.v > 2 ? s.top : null };
    }
    return best;
  }

  /* ================= Retter-Tüten: Reste kurz vor Ladenschluss günstig verkaufen ================= */
  function rescueRun(S, t, A) {
    S.rescue.day = S.dayKey;
    let val = 0; const L = [];   // Ware, die sonst bis morgen verdirbt
    for (const k in S.stock) { const p = GD.products[k]; if (!p || p.cat === 'drinks') continue; for (const b of S.stock[k]) if (b.exp - t < 15 * HOUR && b.q > 0) { const v = b.q * p.price; val += v; L.push([b, v]); } }
    // Dazu kommt, was jeden Abend vorbereitet übrig ist: Beilagen, Suppe, Gebackenes
    const max = Math.max(2, Math.round({ stadt: 14, kueste: 9, dorf: 5 }[S.location] * U.rnd(0.6, 1.1))), rest = Math.min(max, U.poisson(Math.min(6, S.today.guests * 0.028))), old = Math.min(max - rest, Math.floor(val / 2.6)), n = rest + old;
    if (n < 1) return;
    if (old) { const share = Math.min(1, old * 2.6 / val); for (const [b] of L) b.q *= 1 - share; for (const k in S.stock) S.stock[k] = S.stock[k].filter(b => b.q > 1e-6); }
    const gross = n * (S.type === 'fine' ? 9 : 4.5), net = gross / (1 + GD.vatFood), fee = n * 1.19;
    S.money += gross; S.vatOwed += gross - net; S.today.revFood += net; A.money(-fee, 'other', null, false);
    S.ledger.unshift({ t, text: n === 1 ? 'Eine Retter-Tüte verkauft' : `${n} Retter-Tüten verkauft`, amount: gross - fee });
    S.rescue.bags += n; S.rescue.rev += gross - fee; S.today.bags = n;
    S.rep.value = Math.min(5, S.rep.value + 0.001 * n);
    A.log('money', `${n === 1 ? 'Eine Retter-Tüte' : `${n} Retter-Tüten`} verkauft: ${U.eur(gross - fee, 0)} statt Abfall.`);
  }

  /* ================= Tagesziele ================= */
  function newDayGoals(S, t, A) {
    const wd = new Date(t).getDay(), open = A.windowsFor(wd).length && S.closedDay !== U.dkey(t);
    const H = S.history.filter(h => h.guests > 0).slice(-7), avg = f => H.length ? H.reduce((a, h) => a + (h[f] || 0), 0) / H.length : 0;
    const w = open ? A.dayWeight(t) : 0, G0 = Math.max(20, Math.round((H.length ? avg('guests') * w : Engine.info.estGuestsPerDay() * 0.5) * 1.04 / 5) * 5);
    const free = S.reviews.filter(r => !r.reply && t - r.t < 3 * DAY).length, pool = [];
    if (open) {
      pool.push(['gaeste', G0], ['getraenk', Math.round(G0 * 1.4 / 5) * 5], ['dessert', Math.max(5, Math.round(G0 * 0.25 / 5) * 5)], ['rating', Math.min(4.6, Math.round((Math.max(3.4, S.rep.value) + 0.05) * 10) / 10)], ['voll', 1]);
      if (H.length) pool.push(['umsatz', Math.round(avg('rev') * w * 1.05 / 50) * 50]);
      pool.push(['empfehl', Math.max(8, Math.round(G0 * 0.18))], ['helfen', 30]);
    }
    pool.push(['sauber', S.clean < 70 ? 75 : 88]); if (free >= 2) pool.push(['antwort', Math.min(3, free)]);
    const list = [], last = (S.dg.list || []).map(x => x.k);
    while (list.length < Math.min(3, open ? 3 : 1) && pool.length) {
      const i = Math.floor(Math.random() * pool.length), [k, n] = pool.splice(i, 1)[0];
      if (last.includes(k) && pool.length > 3 - list.length) continue;
      list.push({ k, n, done: false });
    }
    S.dg = { day: U.dkey(t), list, all: false };
  }
  function checkDayGoals(S, A, end) {
    if (!S.dg.list.length) return;
    for (const g of S.dg.list) {
      const D = GD.dayGoals[g.k]; if (g.done || !D || (D.end && !end)) continue;
      if (D.now(S) >= g.n) { g.done = true; xp(S, 15, A); A.emit('daygoal', g); }
    }
    if (!S.dg.all && S.dg.list.length >= 3 && S.dg.list.every(g => g.done)) {
      S.dg.all = true; xp(S, 20, A); for (const s of S.staff) s.mot = Math.min(100, s.mot + 3);
      A.log('good', 'Alle Tagesziele geschafft! Das Team ist stolz (+3 Motivation).');
    }
  }

  /* ================= Auszeichnung: Genussführer (jeden Monatsersten) ================= */
  const SPOON = [{ q: 76, r: 4.2, a: 68, c: 75 }, { q: 86, r: 4.5, a: 82, c: 82 }, { q: 95, r: 4.75, a: 96, c: 90 }];
  function awardValues(S) {
    const H = S.history.slice(-31).filter(h => h.guests > 0), av = f => { const L = H.filter(h => h[f] != null); return L.length ? L.reduce((a, h) => a + h[f], 0) / L.length : 0; };
    return { days: H.length, q: av('q'), r: av('rating'), c: av('clean'), a: Engine.info.ambienceScore() };
  }
  function awardCheck(S, A) {
    const v = awardValues(S); if (v.days < 14) return;
    let n = 0; for (const s of SPOON) if (v.q >= s.q && v.r >= s.r && v.a >= s.a && v.c >= s.c) n++; else break;
    const old = S.award.n || 0; S.award = { n, last: U.dkey(S.time) }; A.bump();
    if (n > old) { A.log('good', `Der Genussführer zeichnet dich aus: ${n} Goldene${n === 1 ? 'r' : ''} Löffel!`); A.emit('award', n); xp(S, 100 * n, A); }
    else if (n < old) A.log('bad', `Der Genussführer stuft dich herab: noch ${n} Goldene Löffel.`);
  }

  /* ================= Kapitel ================= */
  function goalDone(S, g, A) {
    xp(S, g.xp || 0, A);
    const ch = GD.chapters[g.ch]; if (!ch || S.chDone[g.ch]) return;
    if (!GD.goals.filter(x => x.ch === g.ch).every(x => S.goalsDone[x.id])) return;
    S.chDone[g.ch] = S.time; const R = ch.reward;
    if (R.cash) A.money(R.cash, null, `Belohnung Kapitel „${ch.name}“`);
    if (R.demand) A.addEffect({ kind: 'demand', value: R.demand, until: S.time + R.days * DAY, label: R.label });
    if (R.ing) A.addEffect({ kind: 'ingPrice', value: R.ing, until: S.time + R.days * DAY, label: R.label });
    A.log('good', `Kapitel „${ch.name}“ geschafft! Belohnung: ${R.text}.`); A.emit('chapter', g.ch);
  }

  /* ================= Zeitablauf ================= */
  function minute(S, t, A) {
    const b = S.boss;
    if (b.task) {
      if (b.energy <= 0) stopTask(S, A, 'du brauchst eine Pause');
      else if (b.until <= t) stopTask(S, A);
      else if (b.task !== 'putzen' && !A.staffTimeAt(t)) stopTask(S, A, 'Feierabend');
      else { b.energy = Math.max(0, b.energy - GD.bossDrain / 60); b.mins++; b.today++; xp(S, 1, A); if (b.task === 'putzen') S.clean = Math.min(100, S.clean + 0.55); }
    } else if (b.energy < 100) b.energy = Math.min(100, b.energy + GD.bossRest * (1 + 0.1 * lvl('orga')) / 60);
    for (const r of S.regs) if (r.next && r.next <= t) visit(S, r, t, A);
    const m = U.mod(t);
    if (m % 5 === 0) checkDayGoals(S, A, false);
    if (S.rescue.on && S.rescue.day !== S.dayKey && A.isOpen(t) && !A.acceptsGuests(t) && !A.windowsFor(new Date(t).getDay()).some(w => w[0] > m)) rescueRun(S, t, A);
  }
  function hourly(S, t, A) {
    for (const x of S.shows.slice()) if (U.day0(new Date(x.date + 'T12:00').getTime(), 0, GD.shows[x.k].to * 60) <= t) finishShow(S, x, A);
  }
  function daily(S, t, A) {
    S.boss.today = 0;
    for (const r of S.rivals) r.rep = Math.round(U.clamp(r.rep + (r.base - r.rep) * 0.05 + U.rnd(-0.035, 0.035), 2.4, 4.85) * 1000) / 1000;
    const R = rank(S); S.stats.place = R.place; if (R.place === 1) S.stats.rank1++;
    if (new Date(t).getDate() === 1 && !S.flags.noMonth) awardCheck(S, A);
    for (const k in S.gearOff) if (S.gearOff[k] <= t) { delete S.gearOff[k]; A.log('info', `${GD.gear[k].name} läuft wieder.`); }
    if (S.deko && !dekoFits(S) && S.flags.deko !== S.deko) { S.flags.deko = S.deko; A.log('info', `Die Deko „${GD.season[S.deko].name}“ passt nicht mehr zur Jahreszeit.`); }
    if (S.specialAuto) { const s = suggestSpecial(S); S.special = s ? { id: s.id, day: U.dkey(t) } : null; }
    for (const r of S.regs) r.gift = false;
    newDayGoals(S, t, A); dCache = null;
  }
  const birthdays = S => { const d = new Date(S.time), k = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return S.regs.filter(r => r.bday === k); };
  function endDay(S, A) {
    checkDayGoals(S, A, true);
    // Gutscheine: vor Weihnachten, Valentins- und Muttertag am beliebtesten
    const V = S.vouchers;
    if (V.on) {
      const f = [0.7, 1.8, 0.9, 1, 1.8, 0.8, 0.7, 0.7, 0.8, 0.9, 1.6, 4][new Date(S.time - HOUR).getMonth()], n = U.poisson(0.55 * f * Engine.info.loc().peak / 20 * (0.4 + 0.2 * S.rep.value));
      let a = 0; for (let i = 0; i < n; i++) a += U.pick([25, 30, 40, 50, 50, 75, 100]);
      if (a) { A.money(a, null, `${n} Gutschein${n > 1 ? 'e' : ''} verkauft`); V.open += a; V.sold += a; }
    }
    if (V.open > 1) { const r = Math.min(V.open, V.open * U.rnd(0.008, 0.02) + 1); V.open = Math.max(0, V.open - r * 1.08); A.money(-r, null, 'Eingelöste Gutscheine'); }
    // Ausbildung beendet?
    for (const s of S.staff) if (s.azubi && S.time - (s.azubiStart || s.hired) >= GD.azubi.days * DAY) {
      s.contract = 'vollzeit'; delete s.azubi; s.skill = Math.max(48, s.skill); s.mot = Math.min(100, s.mot + 15);
      s.wage = Math.max(GD.minWage, Math.round(Engine.info.marketWage(s.role, s.skill) * 9.5) / 10); S.stats.azubis++;
      A.log('good', `${s.name} hat die Ausbildung bestanden und bleibt als ${GD.roleName(s)} im Team.`); A.emit('azubi', s);
    }
  }
  /** Azubis lernen viel schneller, wenn eine erfahrene Kraft (oder du) sie anleitet */
  function mentor(S, s) { return S.staff.find(x => x !== s && !x.azubi && x.skill >= 50 && (x.role === s.role || (s.role === 'koch' && x.role === 'chef'))) || (lvl(s.role === 'koch' ? 'kochen' : 'gastgeber') >= 2 ? { name: 'du selbst' } : null); }
  const learnMul = (S, s) => !s.azubi ? 1 : mentor(S, s) ? GD.azubi.learn : 1.5;
  function skipped(S, ms) {
    S.boss.task = null; S.boss.energy = 100;
    for (const r of S.regs) { if (r.next) r.next += ms; else r.next = S.time + DAY; r.here = false; }
    for (const k in S.gearOff) S.gearOff[k] += ms;
    for (const x of S.shows.slice()) if (new Date(x.date + 'T12:00').getTime() < U.day0(S.time)) { S.shows = S.shows.filter(y => y !== x); Engine.api.money(x.cost, null, `Abgesagt: ${GD.shows[x.k].name}`); }
  }

  /* ================= Aktionen ================= */
  const no = msg => ({ ok: false, msg });
  const canPay = (S, c) => S.money - c >= -15000;
  const actions = {
    task(k, min) {
      const S = Engine.S, b = S.boss, A = Engine.api; if (!GD.tasks[k]) return no('Unbekannte Aufgabe.');
      if (b.energy < 5) return no('Du bist zu erschöpft. Gönn dir eine Pause.');
      if (k !== 'putzen' && !A.staffTimeAt(S.time)) return no('Gerade ist niemand im Restaurant. Putzen geht immer.');
      b.task = k; b.until = S.time + (min || 60) * MIN; return { ok: true };
    },
    stop() { stopTask(Engine.S, Engine.api); return { ok: true }; },
    learn(k) { const b = Engine.S.boss; if (!GD.skills[k] || b.pts < 1) return no('Kein Fähigkeitspunkt frei.'); if ((b.skills[k] || 0) >= GD.skillMax) return no('Schon voll ausgebaut.'); b.pts--; b.skills[k] = (b.skills[k] || 0) + 1; Engine.api.bump(); return { ok: true }; },
    treat(gid) {
      const S = Engine.S, g = S.groups.find(x => x.id === gid); if (!g || g.takeaway || g.state === 'wait') return no('Die Gäste sind schon weg.');
      if (g.treat) return no('Hier ging schon eine Runde aufs Haus.');
      if (S.boss.energy < 3) return no('Dafür fehlt dir gerade die Energie.');
      const c = Math.round((0.6 + g.size * 1.2) * 10) / 10; S.boss.energy -= 3; Engine.api.money(-c, 'other', 'Runde aufs Haus', false); g.treat = 1; S.stats.treats = (S.stats.treats || 0) + 1;
      const r = g.reg && S.regs.find(x => x.id === g.reg); if (r) r.love = Math.min(100, r.love + 4);
      return { ok: true, cost: c };
    },
    gift(id) { const S = Engine.S, r = S.regs.find(x => x.id === id); if (!r || r.gift) return no('Schon gratuliert.'); Engine.api.money(-12, 'other', `Geburtstagsgruß für ${r.name}`); r.gift = true; r.love = Math.min(100, r.love + 12); return { ok: true }; },
    reply(id, kind) {
      const S = Engine.S, r = S.reviews.find(x => x.id === id); if (!r || r.reply) return no('Schon beantwortet.');
      if (S.time - r.t > 3 * DAY) return no('Nach drei Tagen liest das niemand mehr.');
      let up = 0;
      if (kind === 'gutschein') { if (!canPay(S, 20)) return no('Nicht genug Geld.'); Engine.api.money(-20, 'marketing', 'Gutschein als Entschuldigung'); up = Math.random() < 0.85 ? (r.stars <= 2 && Math.random() < 0.5 ? 2 : 1) : 0; }
      else if (kind === 'sorry') up = Math.random() < 0.45 ? 1 : 0;
      else S.rep.value = Math.min(5, S.rep.value + 0.003);
      r.reply = kind; if (up) { r.old = r.stars; r.stars = Math.min(5, r.stars + up); S.rep.value = U.clamp(S.rep.value + 0.015 * up, 1, 5); }
      S.stats.replies++; S.today.replies = (S.today.replies || 0) + 1; xp(S, 3, Engine.api); dCache = null;
      return { ok: true, up };
    },
    /** Alle offenen Bewertungen auf einmal: Dank für gute, Entschuldigung für schlechte */
    replyAll() {
      const S = Engine.S; let n = 0, up = 0; for (const r of S.reviews) if (!r.reply && S.time - r.t <= 3 * DAY) { const q = actions.reply(r.id, r.stars >= 4 ? 'danke' : 'sorry'); if (q.ok) { n++; if (q.up) up++; } }
      return n ? { ok: true, n, up } : no('Alles ist schon beantwortet.');
    },
    planShow(k, date) {
      const S = Engine.S, c = showCheck(S, k, date); if (!c.ok) return c;
      if (!canPay(S, c.cost)) return no('Nicht genug Geld.');
      Engine.api.money(-c.cost, 'marketing', `Veranstaltung: ${GD.shows[k].name}`);
      S.shows.push({ id: U.id(), k, date, cost: c.cost, str: c.str }); S.shows.sort((a, b) => a.date < b.date ? -1 : 1);
      Engine.api.log('good', `Geplant: ${GD.shows[k].name} am ${date.slice(8)}.${date.slice(5, 7)}.`); return { ok: true };
    },
    cancelShow(id) {
      const S = Engine.S, x = S.shows.find(y => y.id === id); if (!x) return no('Nicht gefunden.');
      const today = x.date === U.dkey(S.time), back = today ? 0 : x.cost; S.shows = S.shows.filter(y => y !== x);
      if (back) Engine.api.money(back, null, `Abgesagt: ${GD.shows[x.k].name}`); return { ok: true, back };
    },
    buyGear(k) {
      const S = Engine.S, D = GD.gear[k]; if (!D || S.gear[k]) return no('Schon vorhanden.');
      if (!canPay(S, D.price)) return no('Nicht genug Geld.');
      Engine.api.money(-D.price, 'invest', `Anschaffung: ${D.name}`); S.gear[k] = S.time; Engine.api.bump(); dCache = null;
      Engine.api.log('good', `${D.name} ist da und einsatzbereit.`); Engine.api.emit('built', k); return { ok: true };
    },
    special(id) { const S = Engine.S; S.special = id && !(S.special && S.special.id === id && S.special.day === S.dayKey) ? { id, day: S.dayKey } : null; return { ok: true, on: !!S.special }; },
    specialAuto(on) { const S = Engine.S; S.specialAuto = !!on; if (on) { const s = suggestSpecial(S); if (s) S.special = { id: s.id, day: S.dayKey }; } return { ok: true }; },
    rescue(on) { Engine.S.rescue.on = !!on; return { ok: true }; },
    vouchers(on) { Engine.S.vouchers.on = !!on; return { ok: true }; },
    deko(k) {
      const S = Engine.S, D = GD.season[k]; if (!D || S.deko === k) return no('Hängt schon.');
      if (!canPay(S, D.cost)) return no('Nicht genug Geld.');
      Engine.api.money(-D.cost, 'other', `Saisondeko: ${D.name}`); S.deko = k; dCache = null; Engine.api.emit('built', 'deko'); return { ok: true };
    },
    cleanNow() {   // einmalige Grundreinigung durch eine Firma
      const S = Engine.S; if (S.clean > 90) return no('Es ist schon sauber.'); if (!canPay(S, 160)) return no('Nicht genug Geld.');
      Engine.api.money(-160, 'other', 'Einmalige Grundreinigung'); S.clean = 98; return { ok: true };
    }
  };

  return { gearSeg, reviewText, ensure, helper, greeting, need, demand, demandParts, segMul, drinkMul, quality, timeMul, priceMul, ambience, patience, mood, afterPay, lost, minute, hourly, daily, endDay, learnMul, mentor,
    skipped, goalDone, actions, showNow, showCheck, rank, replyRate, suggestSpecial, awardValues, SPOON, birthdays, dekoFits, xp };
})();
