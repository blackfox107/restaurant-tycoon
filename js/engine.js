/* =========================================================
   Restaurant Tycoon – Simulations-Engine
   Die Simulation läuft in Spielminuten. 1× = Echtzeit.
   ========================================================= */
'use strict';

const HM = Object.create(null);   // Zwischenspeicher für „HH:MM“ → Minuten
const U = {
  MIN: 60000, HOUR: 3600000, DAY: 86400000,
  /** Mitternacht des Tages von t (+ n Kalendertage) – auch über die Zeitumstellung hinweg richtig */
  day0(t, n = 0, min = 0) { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 0, min).getTime(); },
  rnd: (a, b) => a + Math.random() * (b - a),
  rint: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  chance: p => Math.random() < p,
  poisson(l) {
    if (l <= 0) return 0;
    if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * (Math.random() + Math.random() + Math.random() - 1.5) * 2));
    const L = Math.exp(-l); let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  },
  dkey(t) {
    const d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },
  mod(t) { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); },
  hm(s) { let v = HM[s]; if (v === undefined) { const [h, m] = String(s).split(':').map(Number); v = HM[s] = (h || 0) * 60 + (m || 0); } return v; },
  fmtHM(m) { m = Math.round(m); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); },
  eur(v, dec = 2) {
    return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' €';
  },
  num(v, dec = 0) { return v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }); },
  id: () => Math.random().toString(36).slice(2, 10),
  qty(k, q) {
    const p = GD.products[k]; const u = p ? p.unit : '';
    const dec = (u === 'Stk' || u === 'Getränk') ? 0 : q < 0.1 ? 3 : q < 10 ? 2 : 1;
    return U.num(q, dec) + ' ' + (u === 'Getränk' ? 'Getr.' : u);
  },
  dayNames: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  dayShort: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  monthNames: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
};

const Engine = (() => {
  const { MIN, HOUR, DAY } = U;
  let S = null;            // aktueller Spielstand
  let silent = false;      // true während Offline-Aufholen
  let ctx = null;          // pro Minute berechnete Kennzahlen
  const listeners = [];

  /* ================= Hilfen ================= */
  const theme = () => GD.themes[S.theme];
  const loc = () => GD.locations[S.location];
  const diff = () => GD.difficulties[S.difficulty];
  const typ = () => GD.types[S.type || 'restaurant'];
  const dayCurve = () => typ().curve || GD.hourCurve;
  const P = k => GD.products[k];
  const recipe = id => S.recipes.find(r => r.id === id);
  const up = k => S.upgrades[k] || 0;
  const X = () => (typeof Extras !== 'undefined' ? Extras : null);
  /** Gerät/Extra vorhanden und gerade nicht defekt */
  const gear = k => !!(S.gear && S.gear[k]) && !(S.gearOff && S.gearOff[k] > S.time);
  const trait = (s, k) => !!s.traits && s.traits.includes(k);
  const skill = k => (S.boss && S.boss.skills && S.boss.skills[k]) || 0;
  function emit(kind, data) { if (!silent) listeners.forEach(fn => { try { fn(kind, data); } catch (e) { console.warn(e); } }); }

  function log(type, text, t) {
    S.log.unshift({ t: t || S.time, type, text });
    if (S.log.length > 160) S.log.length = 160;
    if (silent && S.offline) S.offline.events.push({ type, text });
    emit('log', { type, text });
  }

  function money(amount, cat, text, ledger = true) {
    S.money += amount;
    if (amount < 0 && cat) S.today.costs[cat] = (S.today.costs[cat] || 0) - amount;
    if (ledger && text) {
      S.ledger.unshift({ t: S.time, text, amount });
      if (S.ledger.length > 240) S.ledger.length = 240;
    }
  }

  function addEffect(e) {
    e.id = e.id || U.id();
    S.effects.push(e);
    return e;
  }
  function effectMul(kind, key) {
    let m = 1;
    for (const e of S.effects) if (e.kind === kind && e.until > S.time && (e.from || 0) <= S.time && (!key || !e.key || e.key === key)) m *= e.value;
    return m;
  }
  function hasEffect(kind) { return S.effects.some(e => e.kind === kind && e.until > S.time && (e.from || 0) <= S.time); }

  /* ================= Öffnungszeiten ================= */
  function windowsFor(dayIdx) {
    const c = S.hours[dayIdx];
    if (!c || !c.open) return [];
    const from = U.hm(c.from);
    let to = U.hm(c.to) || 1440;
    if (to <= from) { if (to <= 6 * 60) to += 1440; else return []; } // über Mitternacht (bis max. 6 Uhr)
    if (c.pause) {
      const pf = U.hm(c.pFrom), pt = U.hm(c.pTo);
      if (pf > from && pt > pf && pt < to) return [[from, pf], [pt, to]];
    }
    return [[from, to]];
  }
  function isClosedByEvent(t) {
    return S.effects.some(e => e.kind === 'closed' && e.until > t && (e.from || 0) <= t);
  }
  /** Fenster, in dem t liegt – auch der Teil nach Mitternacht vom Vortag. m = Minute relativ zum Tag des Fensters */
  function openWindowAt(t) {
    if (isClosedByEvent(t)) return null;
    const d = new Date(t).getDay(), m = U.mod(t);
    if (S.closedDay !== U.dkey(t)) { const w = windowsFor(d).find(x => m >= x[0] && m < x[1]); if (w) return { w, m }; }
    if (S.closedDay !== U.dkey(t - DAY)) { const w = windowsFor((d + 6) % 7).find(x => m + 1440 >= x[0] && m + 1440 < x[1]); if (w) return { w, m: m + 1440 }; }
    return null;
  }
  function isOpen(t) { return !!openWindowAt(t); }
  function acceptsGuests(t) {
    const o = openWindowAt(t);
    return !!o && o.m < o.w[1] - 30; // Küchenschluss 30 Min. vor Ende
  }
  function staffTimeAt(t) {
    const d = new Date(t).getDay(), m = U.mod(t);
    return windowsFor(d).some(w => m >= w[0] - 60 && m < w[1] + 30) ||
      windowsFor((d + 6) % 7).some(w => m + 1440 >= w[0] - 60 && m + 1440 < w[1] + 30) || S.groups.length > 0;
  }
  function weeklyHours() {
    let h = 0;
    for (let d = 0; d < 7; d++) for (const w of windowsFor(d)) h += (w[1] + 30 - (w[0] - 60)) / 60;
    return h;
  }
  /** Nächster Wechsel offen/geschlossen (für Statusanzeige) */
  let ncCache = null;
  function nextChange(t) {
    const sig = JSON.stringify(S.hours) + '|' + S.closedDay + '|' + S.effects.filter(e => e.kind === 'closed').map(e => e.until).join(',');
    if (ncCache && ncCache.sig === sig && t >= ncCache.from && (ncCache.res === null ? t - ncCache.from < HOUR : t < ncCache.res)) return ncCache.res;
    const res = nextChangeRaw(t);
    ncCache = { sig, from: t, res };
    return res;
  }
  function nextChangeRaw(t) {
    const open = isOpen(t);
    for (let i = 1; i <= 8 * 1440; i++) {
      const tt = t + i * MIN;
      if (isOpen(tt) !== open) return tt;
    }
    return null;
  }

  /* ================= Personal ================= */
  const CONTRACTS = {
    vollzeit: { name: 'Vollzeit', hours: 40, share: GD.employerShare },
    teilzeit: { name: 'Teilzeit', hours: 20, share: GD.employerShare },
    minijob:  { name: 'Minijob',  hours: 10, share: 0.30 },
    azubi:    { name: 'Ausbildung', hours: GD.azubi.hours, share: GD.employerShare }
  };
  // Im Spielstand steht bei Azubis „vollzeit“ und das Merkmal azubi: So kommt auch ein Gerät damit klar, auf dem noch eine ältere Version offen ist
  const contractOf = s => CONTRACTS[s.azubi ? 'azubi' : s.contract] || CONTRACTS.vollzeit;

  function marketWage(role, skill) {
    return GD.roles[role].baseWage * loc().wageMul * (0.82 + skill / 220);
  }
  function genApplicant(role, opt = {}) {
    if (!role) { const r = Math.random(); role = r < 0.36 ? 'koch' : r < 0.7 ? 'kellner' : r < 0.85 ? 'spueler' : r < 0.92 ? 'bar' : 'chef'; }
    const emp = typeof Marketing !== 'undefined' && S ? Marketing.employerScore(S) : 45;
    const azubi = opt.azubi !== undefined ? opt.azubi : ((role === 'koch' || role === 'kellner') && !opt.plain && Math.random() < 0.12);
    const sk = azubi ? U.rint(...GD.azubi.start) : Math.round(U.clamp(12 + (Math.random() + Math.random() + Math.random()) / 3 * 82 + (emp - 45) / 3 + (role === 'chef' ? 18 : 0), 8, 99));
    const traits = rollTraits(role, azubi);
    let f = 1; for (const k of traits) f *= GD.traits[k].wage;
    const wage = azubi ? GD.azubi.wage : Math.max(GD.minWage, Math.round((marketWage(role, sk) * f * (1 - (emp - 50) / 800) + U.rnd(-0.7, 0.9)) * 10) / 10);
    const a = {
      id: U.id(), name: U.pick(GD.firstNames) + ' ' + U.pick(GD.lastNames), role, skill: sk, wage, traits,
      mot: Math.round(U.clamp(U.rint(60, 86) + (emp - 45) / 5, 40, 98)), contract: 'vollzeit', expires: S.time + U.rint(2, 6) * DAY
    };
    if (azubi) a.azubi = true;
    return a;
  }
  /** 0–2 Eigenschaften, passend zur Rolle und ohne Widersprüche */
  function rollTraits(role, azubi) {
    const out = [], r = Math.random(), n = azubi ? 1 : r < 0.2 ? 0 : r < 0.8 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const pool = Object.keys(GD.traits).filter(k => GD.traits[k].roles.includes(role) && !out.includes(k) &&
        !(k === 'robust' && out.includes('anfaellig')) && !(k === 'anfaellig' && out.includes('robust')) && !(k === 'flink' && out.includes('spaet')));
      const good = pool.filter(k => GD.traits[k].good), bad = pool.filter(k => !GD.traits[k].good);
      const src = Math.random() < 0.72 || !bad.length ? good : bad;
      if (src.length) out.push(U.pick(src));
    }
    return out;
  }
  function staffHours(s) {
    const base = contractOf(s).hours;
    return S.overtime && !s.azubi ? Math.min(48, base * 1.2) : base;
  }
  /** Anteil der Öffnungszeit, den diese Person abdeckt (Schichtplan-Abstraktion) */
  function coverage(s) {
    const wh = weeklyHours();
    if (wh <= 0) return 0;
    return U.clamp(staffHours(s) / wh, 0, 1) * (trait(s, 'spaet') ? 0.92 : 1);
  }
  function isSick(s, t) { return s.sickUntil && s.sickUntil > t; }
  function onVacation(s, t) { return !!(s.vacUntil && s.vacUntil > t && (s.vacFrom || 0) <= t); }
  function isAway(s, t) { return isSick(s, t) || onVacation(s, t); }
  function inProbation(s) { return S.time - (s.hired || S.startTime) < GD.probationDays * DAY; }
  function vacProRata(t) { const d = new Date(t), end = new Date(d.getFullYear() + 1, 0, 1).getTime(); return Math.round(GD.vacationDays * (end - t) / (365 * DAY)); }

  /** Fällt ein ganzer Posten aus (krank, Urlaub, gekündigt), springt eine Aushilfe ein – abschaltbar, teurer als eigenes Personal */
  function tempsNow(t, helper) {
    if (S.tempOn === false || S.staff.length < 2 || !GD.temp) return [];
    return ['koch', 'kellner'].filter(r => !(helper && helper.role === r) && !S.staff.some(s => (s.role === r || (r === 'koch' && s.role === 'chef')) && !isAway(s, t)));
  }
  function computeCtx(t) {
    const c = { cooks: 0, cookSkill: 0, cookSlots: 0, cookSpeed: 0, waiters: 0, waiterSkill: 0, serviceCap: 0,
                washers: 0, washCap: 0, chef: 0, chefSkill: 0, chefBonus: 0, bar: 0, save: 0, sweet: 0, lang: 0, warm: 0, staffTime: staffTimeAt(t), wh: weeklyHours() };
    if (!c.staffTime) return c;
    let cw = 0, ww = 0;
    const helper = X() && Extras.helper(S, t), orga = 1 + 0.015 * skill('orga');
    c.temps = tempsNow(t, helper);
    const crew = helper || c.temps.length ? S.staff.concat(helper || [], c.temps.map(role => ({ temp: true, role, skill: GD.temp.skill, mot: 75, traits: [] }))) : S.staff;
    for (const s of crew) {
      if (isAway(s, t)) continue;
      const cov = s.boss || s.temp ? 1 : coverage(s);
      if (cov <= 0) continue;
      const mf = (0.72 + 0.28 * s.mot / 100) * (trait(s, 'flink') ? 1.12 : 1) * orga;
      const care = trait(s, 'sorgfalt') ? 10 : 0;
      if (s.role === 'koch' || s.role === 'chef') {
        c.cooks += cov; cw += cov; c.cookSkill += (s.skill + care) * cov;
        if (trait(s, 'sparsam')) c.save = Math.min(0.05, c.save + 0.04 * cov);
        if (trait(s, 'suess')) c.sweet = Math.min(9, c.sweet + 9 * cov);
        c.cookSlots += (4 + s.skill / 25) * cov * mf;
        c.cookSpeed += (0.75 + s.skill / 200) * cov * mf;
        if (s.role === 'chef') { c.chef += cov; c.chefSkill = Math.max(c.chefSkill, s.skill); }
      } else if (s.role === 'bar') {
        c.bar += cov; c.serviceCap += 4 * cov * mf;
        if (trait(s, 'sprachen')) c.lang = 1;
      } else if (s.role === 'kellner') {
        c.waiters += cov; ww += cov; c.waiterSkill += (s.skill + care + (trait(s, 'herzlich') ? 12 : 0)) * cov;
        if (trait(s, 'herzlich')) c.warm = Math.min(1, c.warm + cov); if (trait(s, 'sprachen')) c.lang = 1;
        c.serviceCap += (14 + s.skill / 8) * cov * mf;
      } else {
        c.washers += cov;
        c.washCap += (2.5 + s.skill / 40) * cov * mf;
      }
    }
    c.cookSkill = cw ? c.cookSkill / cw : 0;
    c.cookSpeed = cw ? c.cookSpeed / cw : 0;
    c.waiterSkill = ww ? c.waiterSkill / ww : 0;
    if (c.chef > 0) { const ch = Math.min(1, c.chef); c.cookSpeed *= 1 + 0.08 * ch; c.chefBonus = ch * (3 + c.chefSkill * 0.06); }
    const kitchenMul = 1 + 0.15 * up('kueche');
    c.cookSpeed *= kitchenMul;
    c.washCap *= 1 + 0.6 * up('spuelmaschine');
    if (c.washers < 0.3) { // ohne Spülkraft spült das restliche Team nebenbei
      c.washCap += 0.7 * (1 + 0.6 * up('spuelmaschine'));
      c.serviceCap *= 0.85; c.cookSpeed *= 0.9;
    }
    c.serviceCap *= typ().service;
    if (up('kasse')) c.serviceCap *= 1.25;
    if (gear('terminal') && GD.gear.terminal.types.includes(S.type)) c.serviceCap *= 1.4;
    if (S.dirty > 90) { c.serviceCap *= 0.8; }
    if (isHot() && !up('klima')) { c.cookSpeed *= 0.9; c.serviceCap *= 0.92; }
    return c;
  }

  /* ================= Wetter ================= */
  function genWeather(t) {
    const d = new Date(t), mon = d.getMonth(), cl = GD.climate[mon];
    let temp = Math.round(cl.t + U.rnd(-5, 6) + (S.location === 'kueste' ? -1 : 0));
    let cond;
    const r = Math.random();
    if (r < cl.rain) {
      cond = temp <= 1 ? 'schnee' : (mon >= 5 && mon <= 7 && Math.random() < 0.25) ? 'gewitter' : 'regen';
    } else cond = r < cl.rain + 0.25 ? 'bewoelkt' : (r < cl.rain + 0.4 ? 'heiter' : 'sonnig');
    if (S.location === 'kueste' && (mon >= 9 || mon <= 2) && Math.random() < 0.07) cond = 'sturm';
    if (cond === 'sonnig' && mon >= 5 && mon <= 7 && Math.random() < 0.18) temp += U.rint(5, 9);
    return { date: U.dkey(t), temp, cond };
  }
  const WEATHER_NAMES = { sonnig: '☀️ Sonnig', heiter: '🌤️ Heiter', bewoelkt: '☁️ Bewölkt', regen: '🌧️ Regen',
                          gewitter: '⛈️ Gewitter', schnee: '🌨️ Schnee', sturm: '🌪️ Sturm' };
  function isHot() { return S.weather && S.weather.temp >= 30; }
  function terraceActive() {
    const l = up('terrasse'); if (!l || !S.weather) return false;
    const w = S.weather;
    if (['gewitter', 'sturm', 'schnee'].includes(w.cond)) return false;
    if (l >= 2) return w.temp >= 11;
    return w.temp >= 16 && w.cond !== 'regen';
  }
  function weatherMul() {
    const w = S.weather; if (!w) return 1;
    const sens = loc().weatherSens;
    let m = 1;
    switch (w.cond) {
      case 'sonnig': m = w.temp >= 18 ? 1.12 : 1.03; break;
      case 'heiter': m = 1.05; break;
      case 'bewoelkt': m = 1; break;
      case 'regen': m = 0.85; break;
      case 'gewitter': m = 0.7; break;
      case 'schnee': m = 0.72; break;
      case 'sturm': m = 0.45; break;
    }
    m = 1 + (m - 1) * sens;
    if (isHot() && !up('klima')) m *= 0.9;
    if (terraceActive()) m *= 1.07;
    return m;
  }

  /* ================= Rezepte ================= */
  // Neue Rezeptfelder (ab Dez. 2026) – ältere Rezepte bekommen sinnvolle Standardwerte
  const rSize = r => (GD.sizes[r.size] || GD.sizes.M).mul;
  const rMethod = r => GD.methods[r.method] || GD.methods.standard;
  const rPlating = r => GD.platings[r.plating] || GD.platings.standard;
  const rMul = (r, k) => (r.mul && r.mul[k]) || 1;
  const isSweet = r => r.cat === 'D' || (P(r.main) && P(r.main).tag === 'dessert');
  /* Zwischenspeicher je Rezept: gilt, bis sich Rezepte, Geräte oder Einrichtung ändern (spart auf dem Handy viel Rechenzeit) */
  let cfgVer = 1, cfgSig = ''; const rCache = new WeakMap();
  function cached(r, key, fn) {
    if (!r.id) return fn();
    let c = rCache.get(r);
    if (!c || c.v !== cfgVer) { c = { v: cfgVer }; rCache.set(r, c); }
    return key in c ? c[key] : (c[key] = fn());
  }
  function checkCfg() {
    const s = [up('ambiente'), S.decor, S.supplier, Object.keys(S.gear || {}).filter(gear).join(), (S.award || {}).n, S.recipes.length, S.theme].join('|');
    if (s !== cfgSig) { cfgSig = s; cfgVer++; }
  }
  /** Alle Bestandteile mit Rolle und Menge pro Portion */
  function recipeParts(r) {
    const f = GD.catFactor[r.cat] || 1, z = rSize(r), out = [];
    const add = (k, role, base) => { if (k && P(k)) out.push({ k, role, q: base * rMul(r, k) * z }); };
    if (r.main && P(r.main)) add(r.main, 'main', (P(r.main).por.m || 0) * f);
    if (r.side && P(r.side)) add(r.side, 'side', (P(r.side).por.s || 0) * f);
    if (r.side2 && P(r.side2)) add(r.side2, 'side2', (P(r.side2).por.s || 0) * f);
    for (const e of r.extras || []) if (P(e)) add(e, 'extra', P(e).por.x || 0);
    return out;
  }
  function recipeIng(r) {
    return cached(r, 'ing', () => { const u = {}; for (const x of recipeParts(r)) u[x.k] = (u[x.k] || 0) + x.q; return u; });
  }
  function spiceCost(r) {
    const f = (GD.catFactor[r.cat] || 1) * rSize(r); let c = 0;
    for (const k in r.spices || {}) if (GD.spices[k]) c += GD.spices[k].cost * r.spices[k];
    return c * f;
  }
  // Sauce + Grundzutaten (Öl, Gewürze, Kräuter, Garnitur) + Gewürzregal + Garmethode + Anrichtung pro Portion
  function sauceCost(r) {
    const f = (GD.catFactor[r.cat] || 1) * rSize(r);
    const sa = GD.sauces[r.sauce] || GD.sauces.ohne;
    return (sa.cost + (typ().basics ?? 0.35) + (rMethod(r).cost || 0)) * f + spiceCost(r) + (rPlating(r).cost || 0);
  }
  function recipeCost(r) {
    let c = sauceCost(r); const u = recipeIng(r);
    for (const k in u) c += u[k] * ingPrice(k);
    return c;
  }
  function baseCost(r) { // Grundlage der Gästeerwartung: normale Marktpreise
    let c = sauceCost(r); const u = recipeIng(r);
    for (const k in u) c += u[k] * P(k).price;
    return c;
  }
  const recipeTime = r => cached(r, 'time', () => recipeTimeRaw(r));
  function recipeTimeRaw(r) {
    const m = P(r.main), sd = P(r.side), s2 = r.side2 && P(r.side2);
    const spN = Object.keys(r.spices || {}).length;
    return Math.max(2, ((m.t || 8) * (r.cat === 'H' ? 1 : 0.65) * (rMethod(r).time || 1) * (0.85 + rSize(r) * 0.15) + (sd ? (sd.t || 3) * 0.25 : 0) + (s2 ? (s2.t || 3) * 0.25 + 0.5 : 0) +
      2 + (r.extras || []).length + spN * 0.2 + (rPlating(r).time || 0)) * typ().prep * (X() ? Extras.timeMul(r) : 1));
  }
  function prestige(r) {
    let p = 0; for (const k of [r.main, ...(r.extras || [])]) p += (P(k) && P(k).prestige) || 0;
    for (const k in r.spices || {}) p += (GD.spices[k] && GD.spices[k].prestige) || 0;
    p += rMethod(r).prestige || 0;
    if (r.plating === 'modern' && (S.type === 'fine' || S.type === 'restaurant')) p += 1;
    return p;
  }
  /** Geschmacksprofil: Grundwürzung + Sauce + Zutaten + Garmethode + Gewürze */
  function tasteProfile(r) {
    const t = {}; for (const k in GD.tastes) t[k] = 0;
    const addT = (o, w = 1) => { for (const k in o || {}) if (k in t) t[k] += o[k] * w; };
    addT(isSweet(r) ? GD.baseTaste.sweet : GD.baseTaste.savory);
    addT((GD.sauces[r.sauce] || {}).taste);
    for (const x of recipeParts(r)) {
      const pt = GD.productTaste[x.k]; if (!pt) continue;
      const p = P(x.k), def = x.role === 'main' ? (p.por.m || 1) * (GD.catFactor[r.cat] || 1) : x.role === 'extra' ? (p.por.x || 1) : (p.por.s || 1) * (GD.catFactor[r.cat] || 1);
      addT(pt, U.clamp(x.q / (def || 1), 0.4, 2.5) * (x.role === 'main' ? 1 : 0.8));
    }
    if (P(r.main) && P(r.main).tag === 'dessert') t.suess += 1;
    addT(rMethod(r).taste);
    for (const k in r.spices || {}) if (GD.spices[k]) addT(GD.spices[k].t, r.spices[k]);
    for (const k in t) t[k] = Math.round(t[k] * 10) / 10;
    return t;
  }
  const tasteWord = v => v < 0.25 ? 'keine' : v < 1.5 ? 'dezent' : v < 3 ? 'mittel' : v < 4.5 ? 'kräftig' : 'sehr kräftig';
  /** Bewertung von Würzung, Zubereitung, Anrichtung und Aufbau – liefert Punkte und Hinweise */
  function seasoningHarmony(r, m, notes) {
    const t = tasteProfile(r), th = theme(), sweet = isSweet(r);
    const spices = Object.keys(r.spices || {}).filter(k => GD.spices[k]);
    let sc = 0;
    const plus = (v, txt) => { sc += v; notes.push(['+', txt]); }, minus = (v, txt) => { sc -= v; notes.push(['-', txt]); };
    const heat = th.heat ?? 2;
    if (!sweet) {
      if (t.salzig >= 6) minus(24, 'Ungenießbar versalzen');
      else if (t.salzig >= 4.5) minus(12, 'Versalzen – deutlich zu viel Salz');
      else if (t.salzig >= 3.5) minus(5, 'Recht salzig');
      if (t.scharf >= heat + 5) minus(26, 'Höllisch scharf – kaum ein Gast isst das auf');
      else if (t.scharf > heat + 1.5) minus(Math.min(18, Math.round((t.scharf - heat - 1) * 4)), `Für ${th.name} zu scharf – viele Gäste lassen es stehen`);
      else if (t.scharf >= 1 && heat >= 3) plus(4, 'Angenehme Schärfe, typisch für die Küchenrichtung');
      if (t.suess >= 3 && t.sauer < 1) minus(5, 'Zu süß für ein herzhaftes Gericht');
      else if (t.suess >= 1 && t.sauer >= 1) plus(3, 'Süß und sauer im Gleichgewicht');
      if (t.sauer >= 4) minus(6, 'Sehr sauer');
      else if (t.sauer >= 0.5 && (['fisch', 'meeres'].includes(m.tag) || (P(r.side) && P(r.side).kind === 'salat'))) plus(3, 'Säure gibt Frische');
      if (t.umami >= 1 && t.salzig < 3.5) plus(2, 'Herzhafte Tiefe (Umami)');
      if (t.rauch >= 1 && ['rind', 'schwein', 'gefluegel', 'fisch', 'wild', 'lamm'].includes(m.tag)) plus(3, 'Rauch- und Röstaromen passen');
      if (t.rauch >= 3.5) minus(4, 'Raucharoma überdeckt alles');
    } else {
      if (t.suess < 1.5) minus(8, 'Kaum süß – für ein Dessert zu wenig');
      else if (t.suess >= 7) minus(5, 'Extrem süß');
      if (t.salzig >= 2) minus(8, 'Salzig im Dessert');
      else if (t.salzig >= 0.4 && (spices.some(k => GD.spices[k].group === 'salz') || r.sauce === 'karamell')) plus(3, 'Eine Prise Salz hebt die Süße');
      const choc = r.sauce === 'schoko' || [r.main, ...(r.extras || [])].some(k => ['kuvertuere', 'brownie', 'schokoeis'].includes(k));
      if (t.scharf >= 2) minus(8, 'Scharfes Dessert – das mögen die wenigsten');
      else if (t.scharf >= 0.5 && choc) plus(4, 'Chili und Schokolade – ein Klassiker');
      else if (t.scharf >= 0.5) minus(3, 'Schärfe im Dessert ist gewöhnungsbedürftig');
      if (t.umami >= 1) minus(5, 'Herzhafte Würze passt nicht ins Dessert');
      if (t.rauch >= 1) minus(5, 'Rauchiges Dessert?');
      if (t.sauer >= 0.5 && t.sauer < 3 && t.suess >= 2) plus(2, 'Fruchtige Säure gegen die Süße');
    }
    if (t.aroma >= 7) minus(6, 'Überwürzt – die Gewürze erschlagen das Gericht');
    else if (t.aroma >= 1.5) plus(3, sweet ? 'Feine Gewürznoten' : 'Schön aromatisch gewürzt');
    const sum = Object.values(t).reduce((a, v) => a + v, 0);
    if (sum >= 16) minus(8, 'Zu viele Geschmäcker auf einmal');
    if (spices.length > 6) minus(4, 'Zu viele verschiedene Gewürze');
    const typical = spices.filter(k => (th.spices || []).includes(k));
    if (typical.length >= 2) plus(5, `Typische Würzung für ${th.name}`);
    else if (typical.length === 1) plus(3, `${GD.spices[typical[0]].name} ist typisch für ${th.name}`);
    if (sweet) for (const k of spices) if (['umami', 'rauch'].includes(GD.spices[k].group)) minus(5, `${GD.spices[k].name} hat im Dessert nichts verloren`);
    return { sc: U.clamp(sc, -40, 15), t };
  }
  function buildHarmony(r, m, notes) {
    let sc = 0;
    const plus = (v, txt) => { sc += v; notes.push(['+', txt]); }, minus = (v, txt) => { sc -= v; notes.push(['-', txt]); };
    const me = rMethod(r), tn = GD.tagNames[m.tag] || m.name;
    if (r.method && r.method !== 'standard' && me) {
      if (r.method === 'roh') {
        if (GD.rawOk.includes(r.main) || m.tag === 'veggie' || m.tag === 'dessert' || (m.t || 0) <= 2) plus(4, `${m.name} roh angerichtet – passt`);
        else if (['gefluegel', 'schwein', 'wild', 'lamm'].includes(m.tag)) minus(35, `${m.name} roh servieren? Gesundheitsgefahr!`);
        else minus(15, `${m.name} eignet sich nicht für roh`);
      } else if ((me.bad || []).includes(m.tag)) minus(12, `${me.name} passt nicht zu ${tn}`);
      else if (me.fits.includes('*') || me.fits.includes(m.tag)) plus(4, `${me.name} passt zu ${tn}`);
      if ((me.themes || []).includes(S.theme)) plus(3, `${me.name} ist typisch für ${theme().name}`);
      if (r.method === 'frittieren' && S.type === 'fine') minus(6, 'Frittiertes im Fine Dining wirkt billig');
    }
    const pl = rPlating(r);
    if (r.plating && r.plating !== 'standard') {
      if ((pl.bad || []).includes(S.type)) minus(8, `„${pl.name}“ passt nicht zu deinem Betrieb`);
      else if ((pl.fits || []).includes(S.type)) plus(3, `„${pl.name}“ passt zu deinem Betrieb`);
    }
    if (r.side2 && P(r.side2)) {
      const s1 = P(r.side), s2 = P(r.side2);
      if (r.side2 === r.side) minus(10, 'Zweimal dieselbe Beilage');
      else if (s1 && s1.kind === s2.kind && ['kartoffel', 'reis', 'nudel', 'brot'].includes(s2.kind)) minus(6, `Zwei Sättigungsbeilagen (${GD.kindNames[s2.kind]})`);
      else if ((GD.sideFits[m.tag] || []).includes(s2.kind)) plus(5, `${s2.name} ergänzt das Gericht`);
      else minus(8, `${s2.name} passt als zweite Beilage nicht`);
    }
    const mm = rMul(r, r.main);
    if (mm <= 0.5) minus(5, 'Sehr kleine Hauptkomponente');
    if (r.size === 'L' && S.type === 'fine') minus(4, 'Fine-Dining-Gäste erwarten feine, kleinere Portionen');
    if (r.size === 'S' && r.cat === 'H' && ['fastfood', 'imbiss'].includes(S.type)) minus(3, 'Kleine Hauptgerichte machen hier nicht satt');
    const n = recipeParts(r).length + Object.keys(r.spices || {}).length;
    if (n > 13) minus(6, 'Sehr viele Komponenten – wirkt überladen');
    return sc;
  }
  const recipeHarmony = r => cached(r, 'harm', () => recipeHarmonyRaw(r));
  function recipeHarmonyRaw(r) {
    const m = P(r.main), sd = P(r.side), sa = GD.sauces[r.sauce], notes = [];
    if (!m || !sd || !sa) return { score: 0, notes: [['-', 'Rezept unvollständig']], taste: null };
    const tn = GD.tagNames[m.tag] || m.name;
    let sc = 45;
    if (sa.none) {
      const dry = ['rind', 'schwein', 'gefluegel', 'lamm', 'wild', 'pasta'].includes(m.tag) && r.method !== 'schmoren';
      if (dry) { sc += 8; notes.push(['-', 'Ohne Sauce wirkt das schnell trocken']); }
      else { sc += 20; notes.push(['+', 'Kommt ohne Sauce gut aus']); }
    } else if (sa.fits.includes(m.tag)) { sc += 25; notes.push(['+', `${sa.name} passt zu ${tn}`]); }
    else { sc -= 20; notes.push(['-', `${sa.name} passt nicht zu ${tn}`]); }
    if (!sa.none && !!sa.sweet !== (m.tag === 'dessert')) { sc -= 25; notes.push(['-', m.tag === 'dessert' ? 'Herzhafte Sauce zu einer Süßspeise' : 'Süße Sauce zu einem herzhaften Gericht']); }
    if ((GD.sideFits[m.tag] || []).includes(sd.kind)) { sc += 15; notes.push(['+', `${sd.name} ist eine passende Beilage`]); }
    else { sc -= 20; notes.push(['-', `${sd.name} passt als Beilage nicht zu ${tn}`]); }
    if (r.side === r.main) { sc -= 15; notes.push(['-', 'Hauptbestandteil und Beilage sind dasselbe']); }
    if ((theme().sauces || []).includes(r.sauce)) { sc += 8; notes.push(['+', `Typisch für deine Küchenrichtung (${theme().name})`]); }
    if (r.cat === 'D' && m.tag !== 'dessert') { sc -= 20; notes.push(['-', 'Als Dessert ungewöhnlich']); }
    if (r.cat !== 'D' && m.tag === 'dessert') { sc -= 15; notes.push(['-', 'Süßspeise als herzhafter Gang']); }
    for (const e of r.extras || []) {
      const x = P(e); if (!x) continue;
      if (m.tag === 'dessert' && x.cat === 'fleisch') { sc -= 15; notes.push(['-', `${x.name} im Dessert?`]); }
      else if (x.prestige) { sc += 3; notes.push(['+', `${x.name} wertet das Gericht auf`]); }
      else sc += 1;
    }
    if ((r.extras || []).length > 3) sc -= ((r.extras || []).length - 3) * 1.5; // mehr als 3 Extras bringen kaum noch etwas
    const se = seasoningHarmony(r, m, notes);
    sc += se.sc + buildHarmony(r, m, notes);
    return { score: U.clamp(sc, 0, 100), notes, taste: se.t };
  }
  function expectedPrice(r) {
    if (typeof r === 'string') r = recipe(r);
    return cached(r, 'exp', () => expectedPriceRaw(r));
  }
  function expectedPriceRaw(r) {
    const h = recipeHarmony(r).score;
    return (GD.catBase[r.cat] * (0.7 + 0.3 * rSize(r)) + baseCost(r) * 2.6) * (0.8 + h / 100 * 0.2) * loc().priceTol * typ().priceMul * (1 + 0.05 * up('ambiente')) *
      (decorFit() ? 1.04 : 1) * ({ bio: 1.05, regional: 1.03, discount: 0.98 }[S.supplier] || 1) * (rMethod(r).price || 1) * (rPlating(r).price || 1) *
      (X() ? Extras.priceMul(r) : 1) * (1 + 0.03 * ((S.award || {}).n || 0));
  }
  /** Empfehlung des Tages */
  const isSpecial = id => !!(S.special && S.special.id === id && S.special.day === S.dayKey);
  /** Gästevorlieben je Gästetyp (Schärfe, Anrichtung …) */
  function segTaste(r, seg, t) {
    t = t || recipeHarmony(r).taste; if (!t) return 1;
    let v = 1;
    if (seg === 'familie') { if (t.scharf >= 3) v *= 0.55; if (r.method === 'frittieren') v *= 1.15; if (r.plating === 'modern') v *= 0.9; }
    if (seg === 'senioren') { if (t.scharf >= 2.5) v *= 0.6; if (r.method === 'schmoren') v *= 1.15; if (r.plating === 'bowl') v *= 0.85; }
    if (seg === 'studis') { if (t.scharf >= 2) v *= 1.15; if (r.plating === 'bowl') v *= 1.15; if (r.size === 'L') v *= 1.1; }
    if (seg === 'business') { if (r.plating === 'modern') v *= 1.1; if (t.scharf >= 4) v *= 0.85; }
    if (seg === 'paare') { if (r.plating === 'modern' || r.plating === 'sharing') v *= 1.1; }
    if (seg === 'touristen') { const sp = Object.keys(r.spices || {}).filter(k => (theme().spices || []).includes(k)).length; if (sp) v *= 1.1; }
    return v;
  }
  function activeRecipes() { return S.recipes.filter(r => r.on); }

  /* ================= Nachfrage ================= */
  function priceDemandMul() {
    const act = activeRecipes(); if (!act.length) return 0;
    let r = 0; for (const m of act) r += expectedPrice(m) / m.price;
    r /= act.length;
    const sh = drinkMixShares(); let de = 0, dp = 0;
    for (const k in sh) if (sh[k]) { de += sh[k] * drinkExp(k); dp += sh[k] * S.drinks[k].price; }
    const dr = dp > 0 ? de / dp : 1;
    r = r * 0.85 + dr * 0.15;
    return U.clamp(Math.pow(r, 1.3), 0.25, 1.45);
  }
  function menuMul() {
    const act = activeRecipes();
    const mains = act.filter(r => r.cat === 'H');
    if (!mains.length) return 0.3;
    const veggie = mains.some(r => P(r.main).tag === 'veggie' || P(r.main).tag === 'pasta' || P(r.main).tag === 'teig');
    const avgH = act.reduce((a, r) => a + recipeHarmony(r).score, 0) / act.length;
    return U.clamp(0.7 + mains.length * 0.05 + (act.length - mains.length) * 0.02 + (veggie ? 0.04 : 0), 0.7, 1.1) * (0.85 + avgH / 100 * 0.25);
  }
  function repMul() { return 0.45 + 0.18 * S.rep.value; }
  function seasonMul(t) {
    const d = new Date(t);
    return loc().seasons[d.getMonth()] * loc().weekday[d.getDay()];
  }
  function holidayMul(t) {
    const d = new Date(t);
    const h = GD.holidayOn(d); if (!h) return 1;
    if (h.eveningOnly && d.getHours() < 17) return 1;
    return h.mul;
  }
  function marketingMul() {
    let m = 1;
    if (typeof Marketing !== 'undefined') m += Marketing.boost(S);
    if (up('website')) m += 0.08;
    return m;
  }
  function noveltyMul() {
    const days = (S.time - S.startTime) / DAY;
    return days < 21 ? 1 + 0.3 * (1 - days / 21) : 1;
  }
  const crowd = () => (loc().crowd && loc().crowd[S.type]) || 1;
  /** erwartete Gäste pro Stunde (ohne Kapazitätsgrenze) */
  function demandPerHour(t) {
    const d = new Date(t), h = d.getHours(), m = d.getMinutes();
    const C = dayCurve(), c0 = C[h], c1 = C[(h + 1) % 24];
    const curve = c0 + (c1 - c0) * (m / 60);
    return loc().peak * crowd() * curve * seasonMul(t) * holidayMul(t) * weatherMul() * repMul() *
      priceDemandMul() * menuMul() * marketingMul() * noveltyMul() * effectMul('demand') * specialsMul(t) * supplierMul() * segGain(t) * (X() ? Extras.demand(S, t) : 1);
  }
  /** Mittagstisch und Happy Hour locken zusätzliche Gäste an */
  function specialsMul(t) {
    let m = 1;
    if (lunchActive(t)) m += lunchBoost();
    if (happyNow(t)) m += S.happy.disc * 0.35;
    return m;
  }

  /* ================= Sitzplätze ================= */
  function seatsTotal() { return typ().seats + 8 * up('tische') + (terraceActive() ? 24 : 0); }
  function seatsUsed() { let n = 0; for (const g of S.groups) if (g.state !== 'wait') n += g.seats; return n; }
  /** Tischplan: Innenraum nach gewählter Aufteilung, Terrasse mit Vierertischen */
  const TABLE_MIX = {
    paare:      { name: 'Viele Zweiertische', desc: 'Ideal für Paare und Einzelgäste – große Gruppen müssen Tische zusammenstellen.', s2: 0.55, s6: 0.0 },
    ausgewogen: { name: 'Ausgewogen', desc: 'Mischung aus Zweier-, Vierer- und Sechsertischen.', s2: 0.3, s6: 0.2 },
    gruppen:    { name: 'Große Tische', desc: 'Gut für Familien und Gruppen – Paare belegen oft Plätze, die frei bleiben.', s2: 0.12, s6: 0.45 }
  };
  let tblCache = null;
  function tables() {
    const inner = typ().seats + 8 * up('tische'), terr = up('terrasse') ? 24 : 0, mixK = S.tableMix || 'ausgewogen';
    const sig = inner + '|' + terr + '|' + mixK;
    if (tblCache && tblCache.sig === sig) return tblCache.list;
    const mix = TABLE_MIX[mixK] || TABLE_MIX.ausgewogen;
    let n6 = Math.round(inner * mix.s6 / 6), n2 = Math.round(inner * mix.s2 / 2);
    let rest = inner - 6 * n6 - 2 * n2;
    while (rest < 0) { if (n2 > 0) n2--; else n6--; rest = inner - 6 * n6 - 2 * n2; }
    const n4 = Math.floor(rest / 4); n2 += Math.round((rest - 4 * n4) / 2);
    const list = [];
    for (let i = 0; i < n2; i++) list.push({ id: 'i2-' + i, size: 2, terr: false });
    for (let i = 0; i < n4; i++) list.push({ id: 'i4-' + i, size: 4, terr: false });
    for (let i = 0; i < n6; i++) list.push({ id: 'i6-' + i, size: 6, terr: false });
    for (let i = 0; i < terr / 4; i++) list.push({ id: 't4-' + i, size: 4, terr: true });
    tblCache = { sig, list };
    return list;
  }
  function freeTables() {
    const used = new Set();
    for (const g of S.groups) if (g.tables) g.tables.forEach(id => used.add(id));
    for (const r of S.res || []) if (r.state === 'held' && r.tables) r.tables.forEach(id => used.add(id));
    for (const b of S.scheduled || []) if (b.tables) b.tables.forEach(id => used.add(id));
    const terrOn = terraceActive();
    return tables().filter(t => !used.has(t.id) && (!t.terr || terrOn));
  }
  /** passenden Tisch finden (kleinster freier, notfalls zwei zusammengestellt) */
  function assignTable(g) {
    if (g.takeaway) { g.tables = []; g.seats = 0; return true; }
    if (g.tables && g.tables.length) return true;   // Reservierung: Tisch steht schon bereit
    const free = freeTables();
    let best = null;
    for (const t of free) if (t.size >= g.size && (!best || t.size < best.size)) best = t;
    if (best) { g.tables = [best.id]; g.seats = best.size; return true; }
    let pair = null;
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
      const a = free[i], b = free[j];
      if (a.terr !== b.terr) continue;
      const sum = a.size + b.size;
      if (sum >= g.size && (!pair || sum < pair.sum)) pair = { ids: [a.id, b.id], sum };
    }
    if (pair) { g.tables = pair.ids; g.seats = pair.sum; return true; }
    return false;
  }
  /** Nach dem Umstellen der Tische: alle Gäste, die schon sitzen, bekommen passende neue Plätze */
  function reseat() {
    const sit = S.groups.filter(g => g.state !== 'wait' && !g.takeaway);
    for (const g of sit) g.tables = [];
    for (const r of S.res || []) if (r.state === 'held') { r.state = 'open'; r.tables = null; }
    for (const b of S.scheduled || []) b.tables = null;
    for (const g of sit.sort((a, b) => b.size - a.size)) if (!assignTable(g)) g.seats = seatsNeeded(g.size);
  }
  function seatsNeeded(size) { return size <= 2 ? 2 : size <= 4 ? 4 : size <= 6 ? 6 : Math.ceil(size / 2) * 2; }
  function randomGroupSize() {
    const r = Math.random();
    return r < 0.18 ? 1 : r < 0.6 ? 2 : r < 0.74 ? 3 : r < 0.91 ? 4 : r < 0.96 ? 5 : 6;
  }

  /* ================= Lager ================= */
  function ingPrice(k) {
    const p = P(k);
    let v = p.price * loc().ingredientMul * diff().costMul * effectMul('ingPrice', k);
    if (S.location === 'kueste' && (p.tag === 'fisch' || p.tag === 'meeres')) v *= 0.7;
    if (p.season && !p.season.includes(new Date(S.time).getMonth())) v *= p.off;
    if (p.cat !== 'drinks') v *= sup().price;
    else if (k === 'getr_bier' && gear('zapfanlage')) v *= 0.85;
    return v * (1 - 0.01 * skill('handel'));
  }
  function inSeason(k) { const p = P(k); return !p.season || p.season.includes(new Date(S.time).getMonth()); }
  function shelfDays(k) {
    const ig = P(k);
    return ig.shelf * (ig.cool && up('kuehlraum') ? 1.5 : 1) * (ig.cat === 'drinks' ? 1 : sup().shelf * (ig.cool && gear('vakuum') ? 1.25 : 1));
  }
  function stockQty(k) { let q = 0; for (const b of S.stock[k] || []) q += b.q; return q; }
  function pendingQty(k) { let q = 0; for (const o of S.orders) if (o.key === k) q += o.qty; return q; }
  function capacity(cool) { return cool ? 350 + 250 * up('kuehlraum') : 1200; } // kg
  function usedCapacity(cool) {
    let q = 0;
    for (const k in S.stock) if (P(k) && P(k).cool === cool) q += stockQty(k) * P(k).w;
    return q;
  }
  function addStock(k, qty, t) {
    (S.stock[k] = S.stock[k] || []).push({ q: qty, exp: t + shelfDays(k) * DAY, in: t });
    S.stock[k].sort((a, b) => a.exp - b.exp);
  }
  /** entnimmt FIFO, liefert Frische (0..1) zurück */
  function consume(k, qty) {
    let rest = qty, fresh = 0;
    const arr = S.stock[k] || [];
    const life = shelfDays(k) * DAY;
    while (rest > 1e-9 && arr.length) {
      const b = arr[0];
      const take = Math.min(b.q, rest);
      fresh += take * U.clamp((b.exp - S.time) / life, 0, 1);
      b.q -= take; rest -= take;
      if (b.q <= 1e-9) arr.shift();
    }
    S.usage[k] = (S.usage[k] || 0) + qty;
    return qty > 0 ? fresh / qty : 1;
  }
  function canCook(r) {
    if (typeof r === 'string') r = recipe(r);
    const ing = recipeIng(r);
    for (const k in ing) if (stockQty(k) < ing[k] - 1e-9) return false;
    return true;
  }
  function nextDelivery(t) {
    let n = 0;
    if (U.mod(t) >= 22 * 60 || t >= U.day0(t, 0, 420)) n++;
    while (new Date(U.day0(t, n, 420)).getDay() === 0) n++; // sonntags keine Lieferung
    return U.day0(t, n, 420);
  }
  function roundQty(k, q) { return P(k).unit === 'Stk' || P(k).unit === 'Getränk' ? Math.ceil(q - 1e-9) : Math.round(q * 1000) / 1000; }
  function orderStock(k, qty, express) {
    qty = roundQty(k, qty);
    if (!(qty > 0)) return { ok: false, msg: 'Menge muss größer 0 sein.' };
    const cool = P(k).cool;
    const free = capacity(cool) - usedCapacity(cool) - pendingCool(cool);
    if (qty * P(k).w > free + 1e-6) return { ok: false, msg: `Nicht genug Lagerplatz (${U.num(Math.max(0, free), 0)} kg frei im ${cool ? 'Kühllager' : 'Trockenlager'}).` };
    let cost = ingPrice(k) * qty * (express ? 1.35 : 1);
    if (cost >= 500) cost *= 0.97;
    if (S.money - cost < -15000) return { ok: false, msg: 'Kreditrahmen ausgeschöpft – Lieferant liefert nicht.' };
    let arrive;
    const m = U.mod(S.time);
    if (express) {
      if (m < 6 * 60 || m > 20 * 60) return { ok: false, msg: 'Express nur zwischen 6 und 20 Uhr möglich.' };
      arrive = S.time + 2 * HOUR;
    } else arrive = nextDelivery(S.time);
    S.orders.push({ id: U.id(), key: k, qty, cost, arrive, express: !!express });
    money(-cost, 'ingredients', `Bestellung ${U.qty(k, qty)} ${P(k).name}${express ? ' (Express)' : ''}`);
    return { ok: true, arrive, cost };
  }
  function pendingCool(cool) {
    let q = 0; for (const o of S.orders) if (P(o.key) && P(o.key).cool === cool) q += o.qty * P(o.key).w; return q;
  }
  function avgUsage(k) {
    const h = S.history.filter(d => d.guests > 0 && d.usage).slice(-7);
    if (!h.length) return null;
    let s = 0, w = 0; for (const d of h) { s += d.usage[k] || 0; w += d.w || 1; }   // auf einen durchschnittlichen Tag umgerechnet
    return s / Math.max(0.3, w);
  }
  /** Bedarf pro Gast je Produkt laut aktiver Karte */
  function usagePerGuest() {
    const act = activeRecipes(); const u = {};
    const add = (r, w) => { const ing = recipeIng(r); for (const k in ing) u[k] = (u[k] || 0) + ing[k] * w; };
    const by = c => act.filter(r => r.cat === c);
    const H = by('H'), V = by('V'), D = by('D');
    H.forEach(r => add(r, 1 / H.length));
    V.forEach(r => add(r, 0.35 / V.length));
    D.forEach(r => add(r, 0.3 / D.length));
    const sh = drinkMixShares(), per = 1.9 * typ().drinks;
    for (const k in sh) if (sh[k] > 0) u['getr_' + k] = per * sh[k];
    return u;
  }
  function estGuestsPerDay() {
    const sumCurve = dayCurve().reduce((a, b) => a + b, 0) * 0.85;
    const l = loc();
    const del = S.delivery && S.delivery.on ? 1 + (GD.deliveryShare[S.location] || 0.1) * (GD.deliveryType[S.type] ?? 1) * 0.7 : 1;
    return Math.min(seatsTotal() * 5 / Math.max(0.3, 1 - typ().takeaway) / typ().stay, l.peak * crowd() * typ().demand * sumCurve * l.seasons[new Date(S.time).getMonth()] * repMul() * noveltyMul() *
      U.clamp(menuMul() * priceDemandMul() * marketingMul() * (X() ? Extras.demand(S, S.time) : 1), 0.4, 2) * 1.02) * del;
  }
  /** Erwartete Gäste eines Kalendertags im Verhältnis zum Durchschnitt aller offenen Tage (1 = normaler Tag) */
  function dayWeight(t) {
    const d = new Date(t).getDay(); if (!windowsFor(d).length) return 0;
    let s = 0, n = 0; for (let i = 0; i < 7; i++) if (windowsFor(i).length) { s += loc().weekday[i]; n++; }
    const h = GD.holidayOn(new Date(t));
    return loc().weekday[d] / (s / n) * (h ? U.clamp(h.mul, 0.7, 1.6) : 1);
  }
  /** Anteil des heutigen Geschäfts, der ab t noch kommt */
  function restOfDay(t) {
    const C = dayCurve(), m0 = U.mod(t); let all = 0, rest = 0;
    for (const w of windowsFor(new Date(t).getDay())) for (let m = w[0]; m < w[1]; m += 30) { const v = C[Math.floor(m / 60) % 24]; all += v; if (m >= m0) rest += v; }
    return all ? rest / all : 0;
  }
  /** So viele Durchschnittstage muss der Bestand halten: bis zur übernächsten Lieferung (sonntags kommt keine!) */
  function coverDays(t) {
    const l1 = nextDelivery(t), l2 = nextDelivery(U.day0(l1, 0, 21 * 60));
    let sum = restOfDay(t) * dayWeight(t);
    for (let n = 1; U.day0(t, n) < U.day0(l2); n++) sum += dayWeight(U.day0(t, n, 720));
    return Math.max(1, sum);
  }
  function recommendTargets() {
    const upg = usagePerGuest(), est = estGuestsPerDay(), cover = coverDays(S.time);
    const t = {};
    for (const k in GD.products) {
      const hist = avgUsage(k);
      const plan = (upg[k] || 0) * est, n = Math.min(5, S.history.length);   // in den ersten Tagen zählt vor allem die Schätzung
      const daily = hist !== null && upg[k] ? Math.max((hist * n + plan * (5 - n)) / 5, plan * 0.45) : plan;
      if (!(daily > 0.0001)) continue;
      const ig = P(k), long = shelfDays(k) > 9;
      const days = Math.min(cover * 1.12 + 0.3 + (long ? 1.5 : 0), Math.max(1.4, shelfDays(k) * 1.05));
      t[k] = roundQty(k, Math.max(daily * days, ig.unit === 'Stk' ? 1 : 0.05));
    }
    return t;
  }
  function autoOrder() {
    if (!S.auto.on) return;
    if (S.auto.smart !== false) {   // Zielmengen nach tatsächlichem Verbrauch nachführen
      const rec = recommendTargets();
      for (const k in rec) S.auto.target[k] = rec[k];
      for (const k in S.auto.target) if (!(k in rec)) S.auto.target[k] = 0;
    }
    // Knappste Ware zuerst – ist das Lager fast voll, wird wenigstens ein Teil bestellt
    const list = Object.keys(S.auto.target).filter(P).map(k => { const have = stockQty(k) + pendingQty(k); return { k, need: roundQty(k, S.auto.target[k] - have), lvl: have / (S.auto.target[k] || 1) }; })
      .filter(x => x.need > (P(x.k).unit === 'Stk' ? 0 : 0.02)).sort((a, b) => a.lvl - b.lvl);
    let n = 0, sum = 0, tight = false;
    for (const x of list) {
      const p = P(x.k), free = capacity(p.cool) - usedCapacity(p.cool) - pendingCool(p.cool);
      let q = x.need;
      if (q * p.w > free) { tight = true; q = Math.floor(free / p.w * (p.unit === 'Stk' || p.unit === 'Getränk' ? 1 : 100)) / (p.unit === 'Stk' || p.unit === 'Getränk' ? 1 : 100); }
      if (!(q > 0)) continue;
      const r = orderStock(x.k, q, false);
      if (r.ok) { n++; sum += r.cost; }
    }
    S.auto.tight = tight ? S.time : 0;
    if (n) log('stock', `Nachbestellt: ${n} Produkt${n > 1 ? 'e' : ''} für ${U.eur(sum, 0)}${tight ? ' – das Lager ist fast voll, nicht alles passte hinein' : ''}.`);
  }

  /* ================= Getränke ================= */
  function drinkExp(k) { return GD.drinkCats[k].price * (typ().drinkPrice / 3.9) * loc().priceTol * (1 + 0.03 * up('ambiente')) *
    (k === 'kaffee' && gear('siebtraeger') ? 1.12 : k === 'wein' && gear('weinschrank') ? 1.1 : 1) * (k === 'bier' ? effectMul('beerPrice') : 1); }
  function happyNow(t) {
    const h = S.happy; if (!h || !h.on) return false;
    const m = U.mod(t), a = U.hm(h.from), b = U.hm(h.to) || 1440;
    return a < b ? m >= a && m < b : (m >= a || m < b);
  }
  function drinkPriceNow(k, t) { const d = S.drinks[k]; return d.price * (GD.drinkCats[k].alc && happyNow(t) ? 1 - S.happy.disc : 1); }
  function drinkWeights(t, seg) {
    const mix = GD.drinkMix[S.type] || GD.drinkMix.restaurant, h = new Date(t).getHours(), w = {};
    const sg = seg ? GD.segments[seg].drinks : {};
    for (const k in GD.drinkCats) {
      const dc = GD.drinkCats[k];
      if (!S.drinks[k] || !S.drinks[k].on) { w[k] = 0; continue; }
      let v = mix[k] || 0.02;
      if (h < 11) { if (k === 'kaffee') v *= 3; if (dc.alc) v *= 0.15; }
      else if (h >= 17) { if (dc.alc) v *= 1.4; if (k === 'kaffee') v *= 0.5; }
      if (sg[k]) v *= sg[k];
      if (dc.alc && happyNow(t)) v *= 1.5;
      if (X()) v *= Extras.drinkMul(S, k, t);
      // Preisgefühl: deutlich zu teure Getränke werden seltener bestellt
      v *= U.clamp(Math.pow(drinkExp(k) / Math.max(0.3, drinkPriceNow(k, t)), 1.5), 0.2, 1.6);
      if (dc.bar && (!ctx || ctx.bar < 0.2)) v = 0;   // ohne Barkraft keine Cocktails
      w[k] = v;
    }
    return w;
  }
  function drinkMixShares() {
    const mix = GD.drinkMix[S.type] || GD.drinkMix.restaurant; let tot = 0; const r = {};
    for (const k in GD.drinkCats) { r[k] = S.drinks[k] && S.drinks[k].on ? (mix[k] || 0.02) : 0; tot += r[k]; }
    for (const k in r) r[k] = tot ? r[k] / tot : 0;
    return r;
  }

  /* ================= Ernährung ================= */
  const dietOf = r => cached(r, 'diet', () => dietOfRaw(r));
  function dietOfRaw(r) {
    const parts = [P(r.main), P(r.side), r.side2 && P(r.side2), ...(r.extras || []).map(P)].filter(Boolean), sa = GD.sauces[r.sauce] || {};
    const sp = Object.keys(r.spices || {}).map(k => GD.spices[k]).filter(Boolean);
    const veg = !parts.some(GD.isMeat) && !sa.meat && !sp.some(x => x.meat);
    return { veg, vegan: veg && !parts.some(GD.isAnimal) && !sa.animal && !sp.some(x => x.animal) };
  }
  function dietCoverage() {
    const mains = activeRecipes().filter(r => r.cat === 'H');
    return { veg: mains.some(r => dietOf(r).veg), vegan: mains.some(r => dietOf(r).vegan) };
  }
  const dietOk = (r, diet) => !diet || (diet === 'vegan' ? dietOf(r).vegan : dietOf(r).veg);

  /* ================= Lieferant ================= */
  const sup = () => GD.suppliers[S.supplier] || GD.suppliers.grossmarkt;
  function supplierMul() {
    const s = sup(); let d = s.demand;
    if (S.supplier === 'bio' && S.location === 'stadt') d *= 1.4;
    if (S.supplier === 'regional' && S.location === 'dorf') d *= 1.6;
    return 1 + d;
  }

  /* ================= Mittagstisch & Happy Hour ================= */
  function lunchActive(t) {
    const L = S.lunch; if (!L || !L.on || !recipe(L.id)) return false;
    const d = new Date(t).getDay(), m = U.mod(t);
    return d >= 1 && d <= 5 && m >= U.hm(L.from) && m < U.hm(L.to);
  }
  function lunchExp() { const r = S.lunch && recipe(S.lunch.id); return r ? expectedPrice(r) * 0.85 : 0; }
  function lunchBoost() {
    const r = recipe(S.lunch.id); if (!r) return 0;
    const exp = lunchExp();
    return 0.06 + U.clamp((exp - S.lunch.price) / exp, -0.3, 0.4) * 0.6;
  }

  /* ================= Gästetypen ================= */
  /** Kinderecke, WLAN und Umbau bringen zusätzliche Gäste, nicht nur eine andere Mischung (halbe Wirkung auf die Gesamtzahl) */
  let gainC = null;
  function segGain(t) {
    if (!X() || !S.gear || !(S.gear.kinderecke || S.gear.wlan || S.gear.rampe)) return 1;
    const h = new Date(t).getHours(), key = U.dkey(t) + h + '|' + Object.keys(S.gear).length + '|' + Object.keys(S.gearOff || {}).length; if (gainC && gainC.key === key && gainC.S === S) return gainC.v;
    const w = segWeights(t, true); let a = 0, b = 0; for (const k in w) { a += w[k]; b += w[k] * Extras.gearSeg(k, h); }
    gainC = { S, key, v: a ? 1 + (b / a - 1) * 0.5 : 1 }; return gainC.v;
  }
  function segWeights(t, raw) {
    const d = new Date(t), h = d.getHours(), wd = d.getDay(), weekend = wd === 0 || wd === 6;
    const base = GD.segmentMix[S.location], tm = GD.segmentType[S.type] || {}, w = {};
    for (const k in GD.segments) {
      let v = (base[k] || 0) * (tm[k] || 1);
      if (k === 'business') v *= weekend ? 0.2 : (h >= 11 && h < 15 ? 2.2 : h >= 18 ? 0.6 : 1);
      if (k === 'familie') v *= (weekend ? 1.6 : 1) * (h >= 20 ? 0.5 : 1);
      if (k === 'studis' && h >= 20) v *= 1.5;
      if (k === 'senioren') v *= h < 17 ? 1.3 : h >= 20 ? 0.5 : 1;
      if (k === 'touristen' && S.location === 'kueste') v *= loc().seasons[d.getMonth()];
      if (k === 'business' && lunchActive(t)) v *= 1.3;
      if (!raw && X()) v *= Extras.segMul(S, k, t);
      w[k] = v;
    }
    return w;
  }
  function pickW(w) {
    let tot = 0; for (const k in w) tot += w[k];
    let x = Math.random() * tot;
    for (const k in w) { x -= w[k]; if (x <= 0) return k; }
    return Object.keys(w)[0];
  }

  /* ================= Gästeablauf ================= */
  function chooseDish(cat, exclude, diet, budget, seg) {
    const opts = activeRecipes().filter(r => r.cat === cat && !exclude.includes(r.id) && dietOk(r, diet));
    if (!opts.length) return null;
    let tot = 0;
    const w = opts.map(r => { const h = recipeHarmony(r); const v = Math.pow(expectedPrice(r) * budget / r.price, 2.2) * (0.55 + h.score / 110) * segTaste(r, seg, h.taste) * (isSpecial(r.id) ? 2.2 : 1); tot += v; return v; });
    let x = Math.random() * tot;
    for (let k = 0; k < opts.length; k++) { x -= w[k]; if (x <= 0) return opts[k]; }
    return opts[opts.length - 1];
  }
  function cook(g, r, price, exp) {
    const ing = recipeIng(r);
    let fresh = 0, n = 0;
    for (const k in ing) { fresh += consume(k, ing[k] * (1 - (ctx.save || 0))); n++; }
    const sc = sauceCost(r);
    S.money -= sc; S.today.costs.ingredients = (S.today.costs.ingredients || 0) + sc;
    const harm = recipeHarmony(r).score;
    const q = U.clamp(38 + ctx.cookSkill * 0.33 + up('kueche') * 5 + (fresh / Math.max(1, n)) * 8 + (harm - 50) * 0.3 + prestige(r) * 1.2 +
      ctx.chefBonus + sup().q + (X() ? Extras.quality(r, ctx) : 0) + U.rnd(-6, 6) - (S.kq.length > ctx.cookSlots * 2.2 ? 9 : 0) - (S.dirty > 90 ? 5 : 0), 5, 100);
    S.kq.push({ gid: g.id, d: r.id, rem: recipeTime(r) * U.rnd(0.85, 1.15), q });
    g.items.push({ d: r.id, price, exp });
    S.today.dishes[r.id] = (S.today.dishes[r.id] || 0) + 1;
    S.today.qs = (S.today.qs || 0) + q; S.today.qn = (S.today.qn || 0) + 1;
    if (isSpecial(r.id)) { S.today.special = (S.today.special || 0) + 1; S.stats.special = (S.stats.special || 0) + 1; }
  }
  function orderFor(g) {
    const mainCat = activeRecipes().some(r => r.cat === 'H') ? 'H' : 'V';
    const sg = GD.segments[g.seg] || GD.segments.paare, budget = sg.budget;
    const lunchR = lunchActive(S.time) && !g.delivery ? recipe(S.lunch.id) : null;
    for (let p = 0; p < g.size; p++) {
      const diet = (g.diets || [])[p] || null;
      const courses = [mainCat];
      if (!g.delivery && Math.random() < U.clamp(typ().pV * sg.pV, 0, 0.95)) courses.push('V');
      if (!g.delivery && Math.random() < U.clamp(typ().pD * sg.pD * (gear('eismaschine') ? 1.2 : 1), 0, 0.95)) courses.push('D');
      for (const cat of courses) {
        if (p === 0 && cat === mainCat && g.fav && Math.random() < 0.85) {   // Stammgast bestellt sein Lieblingsgericht
          const f = recipe(g.fav);
          if (f && f.on && canCook(f)) { cook(g, f, f.price, expectedPrice(f)); g.gotFav = 1; continue; }
          g.gotFav = f && f.on ? -1 : -2;                                  // −1 ausverkauft · −2 nicht mehr auf der Karte
        }
        if (cat === mainCat && lunchR && lunchR.cat === mainCat && dietOk(lunchR, diet) && canCook(lunchR) && Math.random() < (g.seg === 'business' ? 0.7 : 0.5)) {
          cook(g, lunchR, S.lunch.price, lunchExp()); S.today.lunch = (S.today.lunch || 0) + 1; continue;
        }
        const tried = [];
        let got = false, any = false;
        for (let tries = 0; tries < 12; tries++) {
          const r = chooseDish(cat, tried, diet, budget, g.seg);
          if (r === null) break;
          any = true;
          if (canCook(r)) { cook(g, r, r.price, expectedPrice(r)); got = true; break; }
          tried.push(r.id);
        }
        if (!got && cat === mainCat) {
          if (!any && diet) { g.dietMiss = (g.dietMiss || 0) + 1; S.today.dietMiss = (S.today.dietMiss || 0) + 1; }
          else g.stockout++;
        }
      }
      // Getränke
      let want = Math.max(1, Math.round((Math.random() < 0.25 ? 1 : Math.random() < 0.7 ? 2 : 3) * typ().drinks * U.rnd(0.8, 1.2)
        * (1 + 0.15 * Math.min(1, ctx.bar)) * (happyNow(S.time) ? 1.2 : 1)));
      if (g.delivery) want = Math.random() < 0.5 ? 1 : 0;
      for (let i = 0; i < want; i++) {
        const w = drinkWeights(S.time, g.seg);
        if (g.delivery) for (const k in w) if (k !== 'soft') w[k] = 0;
        for (const k in w) if (stockQty('getr_' + k) < 1) w[k] = 0;
        if (!Object.values(w).some(v => v > 0)) { g.noDrinks++; continue; }
        const k = pickW(w);
        consume('getr_' + k, 1);
        g.drinks++; g.dRev = (g.dRev || 0) + drinkPriceNow(k, S.time); g.dExp = (g.dExp || 0) + drinkExp(k);
        S.today.drinkN = S.today.drinkN || {}; S.today.drinkN[k] = (S.today.drinkN[k] || 0) + 1;
      }
    }
    if (g.stockout) S.today.stockouts += g.stockout;
  }

  const serviceNow = seated => U.clamp(35 + ctx.waiterSkill * 0.45 + 25 * Math.min(1, ctx.serviceCap / Math.max(1, seated)) + skill('gastgeber') * 1.5 - (ctx.waiters < 0.2 ? 45 : 0), 0, 100);
  /** timer = Minuten bei entspanntem Service. Wie schnell sie vergehen, hängt jede Minute davon ab, wer gerade da ist:
      So bringen neue Leute und dein Mithelfen auch den Gästen etwas, die schon sitzen. */
  function seatGroup(g) {
    g.state = 'seated'; g.stT = S.time;
    g.timer = U.rnd(2, 5); g.prog = 0;
    g.service = serviceNow(seatsUsed() + g.seats);
    if (!g.delivery) { const h = new Date(S.time).getHours(); (S.today.hr = S.today.hr || new Array(24).fill(0))[h] += g.size; }
    emit('seat', g);
  }

  function decorFit() { return !!(S.decor && GD.decor[S.decor] && GD.decor[S.decor].fits.includes(S.theme)); }
  function ambienceScore() {
    return U.clamp(45 + up('ambiente') * 12 + (S.clean - 70) * 0.6 + (terraceActive() ? 5 : 0) + (S.decor ? (decorFit() ? 10 : 3) : 0) + (X() ? Extras.ambience(S) : 0) -
      (isHot() && !up('klima') ? 15 : 0), 0, 100);
  }
  function rateGroup(g, angry) {
    let score;
    const sg = GD.segments[g.seg] || GD.segments.paare;
    const pat = 0.5 + 0.5 * sg.patience, bud = 0.5 + 0.5 * sg.budget;   // Gästetypen wirken abgeschwächt
    let parts = null;
    if (angry) score = U.rnd(0, 12);
    else {
      const foods = g.qs.length ? g.qs.reduce((a, b) => a + b, 0) / g.qs.length : 0;
      const wait = g.orderWait + g.foodWait;
      const waitScore = U.clamp(100 - Math.max(0, wait - 18 * pat) * 2.6, 0, 100);
      let exp = 0, act = 0;
      for (const it of g.items) { exp += it.exp; act += it.price; }
      exp += g.dExp || 0; act += g.dRev || 0;
      const ratio = act > 0 ? exp * bud / act : 1;
      const priceScore = U.clamp(70 + (ratio - 1) * 150, 0, 100);
      const amb = g.delivery ? 70 : ambienceScore();
      const svc = g.delivery ? 70 : g.service;
      score = 0.38 * foods + 0.27 * waitScore + 0.15 * svc + 0.12 * priceScore + 0.08 * amb;
      parts = { food: foods, wait: waitScore, service: svc, price: priceScore, amb };
      if (X()) score += Extras.mood(S, g, ctx);
      score -= (g.stockout / g.size) * 30 + ((g.dietMiss || 0) / g.size) * 15 + (g.noDrinks / g.size) * 8;
      if (S.type === 'fine' && !g.delivery) { const lv = up('ambiente') + (S.decor === 'elegant' ? 1 : 0); if (lv < 2) score -= 8 - lv * 4; }
      score = score / (diff().guestStrict * typ().strict) + U.rnd(-4, 4);
    }
    score = U.clamp(score, 0, 100);
    const val = U.clamp(1 + score / 23.5, 1, 5);
    S.today.ratingSum += val * g.size; S.today.ratingN += g.size;
    if (parts && !g.delivery) { const s = S.today.sub = S.today.sub || { food: 0, wait: 0, service: 0, price: 0, amb: 0, n: 0 }; for (const k in parts) s[k] += parts[k] * g.size; s.n += g.size; }
    const reviewP = angry ? 0.8 : g.critic ? 1 : g.delivery ? 0.25 : 0.42;
    if (Math.random() < reviewP) {
      const w = (g.critic ? 0.25 : (S.location === 'dorf' ? 0.05 : 0.03)) * (g.delivery ? 0.5 : 1);
      S.rep.value = U.clamp(S.rep.value + (val - S.rep.value) * w, 1, 5);
      S.rep.count++;
      // Geschmäcker sind verschieden: Einzelne vergeben mal einen Stern mehr oder weniger, der Schnitt bleibt gleich
      const stars = U.clamp(Math.round(val + (g.critic ? U.rnd(-0.3, 0.3) : (U.rnd(-1, 1) + U.rnd(-1, 1)) * 0.6)), 1, 5);
      const W = { food: 0.38, wait: 0.27, service: 0.15, price: 0.12, amb: 0.08 };   // was hat die meisten Punkte gekostet?
      const why = stars > 3 ? null : angry ? 'wait' : g.stockout ? 'stock' : g.dietMiss ? 'diet' : Object.keys(W).sort((a, b) => (95 - parts[b]) * W[b] - (95 - parts[a]) * W[a])[0];
      const text = g.critic ? (stars >= 4 ? 'Kritik in der Zeitung: „Eine Empfehlung wert!“' : 'Kritik in der Zeitung: „Leider enttäuschend.“') : X() ? Extras.reviewText(S, g, stars, why, parts) : U.pick(GD.reviews[stars]);
      S.reviews.unshift({ id: U.id(), t: S.time, stars, text, size: g.size, seg: g.seg, why, reg: g.reg || undefined, dl: g.delivery ? 1 : undefined });
      if (S.reviews.length > 60) S.reviews.length = 60;
      if (g.critic) {
        log(stars >= 4 ? 'good' : 'bad', `Der Restaurantkritiker vergibt ${stars} von 5 Sternen.`);
        if (stars >= 4) addEffect({ kind: 'demand', value: 1.15, until: S.time + 21 * DAY, label: 'Gute Restaurantkritik' });
        else addEffect({ kind: 'demand', value: 0.88, until: S.time + 21 * DAY, label: 'Schlechte Restaurantkritik' });
      }
    }
    return score;
  }

  function pay(g, angry) {
    let food = 0;
    if (!angry) for (const it of g.items) food += it.price;
    const drinks = g.dRev || 0;
    const netFood = food / (1 + GD.vatFood), netDrinks = drinks / (1 + GD.vatDrinks);
    S.money += food + drinks;
    S.vatOwed += (food - netFood) + (drinks - netDrinks);
    // Kartenzahlung (ca. 60 % der Gäste, 1,4 % Gebühr) und Verbrauchsmaterial (Servietten, Reinigungsmittel …)
    const fees = (food + drinks) * (g.delivery ? 0 : 0.6 * 0.014) + g.size * 0.4;
    S.money -= fees; S.today.costs.other = (S.today.costs.other || 0) + fees;
    if (g.delivery && !angry) {
      const prov = (food + drinks) * GD.deliveryFee + 0.7; // Provision der Plattform + Verpackung
      S.money -= prov; S.today.costs.delivery = (S.today.costs.delivery || 0) + prov;
      S.today.deliveries = (S.today.deliveries || 0) + 1;
    }
    S.today.revFood += netFood; S.today.revDrinks += netDrinks;
    const score = rateGroup(g, angry);
    if (!angry) {
      S.today.guests += g.size;
      S.stats.guests += g.size;
      if (g.seg) { S.today.seg = S.today.seg || {}; S.today.seg[g.seg] = (S.today.seg[g.seg] || 0) + g.size; }
      if (S.offline) S.offline.guests += g.size;
      const tip = g.delivery ? 0 : (food + drinks) * (score > 72 ? 0.09 : score > 55 ? 0.06 : 0.02) * (1 + 0.15 * (ctx.warm || 0));
      S.today.tips += tip;
      S.today.waitSum += (g.orderWait + g.foodWait) * g.size; S.today.waitN += g.size;
    } else {
      S.today.angry += g.size;
    }
    S.dirty += g.size * (g.takeaway ? 0.3 : 3 * (typ().dishes ?? 1));
    S.clean = Math.max(0, S.clean - 0.045 * g.size * (g.takeaway ? 0.3 : 1));
    if (X()) Extras.afterPay(S, g, score, food + drinks, angry);
    emit('pay', { g, total: food + drinks, score, angry });
  }

  function removeGroup(g) {
    S.groups = S.groups.filter(x => x !== g);
    if (S.kq.some(k => k.gid === g.id)) S.kq = S.kq.filter(k => k.gid !== g.id);
  }

  function spawnGroup(size, opts = {}) {
    const seg = opts.seg || pickW(segWeights(S.time));
    if (!size) size = opts.delivery ? U.pick([1, 1, 2, 2, 3]) : U.pick(GD.segments[seg].sizes);
    const g = { id: U.id(), size, seats: seatsNeeded(size), state: 'wait', t0: S.time, stT: S.time, timer: 0,
                items: [], qs: [], stockout: 0, drinks: 0, noDrinks: 0, dRev: 0, dExp: 0, orderWait: 0, foodWait: 0, service: 50,
                critic: !!opts.critic, bus: !!opts.bus, seg, res: !!opts.res };
    if (opts.reg) { g.reg = opts.reg; g.fav = opts.fav || null; }
    if (opts.promi) g.promi = true;
    if (opts.again) g.again = true;
    const sg = GD.segments[seg];
    g.diets = Array.from({ length: size }, () => { const r = Math.random(); return r < sg.vegan ? 'vegan' : r < sg.veg ? 'veg' : null; });
    if (opts.delivery) { g.delivery = true; g.takeaway = true; g.seats = 0; }
    else if (opts.tables) { g.tables = opts.tables; g.seats = opts.tables.reduce((a, id) => a + ((tables().find(x => x.id === id) || {}).size || 0), 0) || g.seats; }
    else if (!opts.bus && !opts.critic && !opts.res && !opts.reg && !opts.promi && !opts.again && Math.random() < typ().takeaway) { g.takeaway = true; g.size = Math.min(g.size, 2); g.diets.length = g.size; g.seats = 0; }
    S.groups.push(g);
    return g;
  }

  /* ================= Reservierungen ================= */
  const RES = { aus: { share: 0, noshow: 0 }, telefon: { share: 0.14, noshow: 0.09 }, gebuehr: { share: 0.1, noshow: 0.03 } };
  function resShare() { const p = RES[S.resPolicy || 'telefon']; return p.share ? p.share + (up('website') ? 0.08 : 0) : 0; }
  function genReservations(t) {
    S.res = (S.res || []).filter(r => r.t > t - DAY && (r.state === 'open' || r.state === 'held' || r.t > t - 6 * HOUR));
    const share = resShare(); if (!share) return;
    const day0 = new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
    const slots = []; let tot = 0;
    for (let m = 0; m < 1440; m += 15) {
      const tt = day0 + m * MIN;
      if (tt < t + 30 * MIN || !acceptsGuests(tt) || acceptsGuests(tt + 45 * MIN) === false) continue;
      if (S.effects.some(e => e.kind === 'demand' && e.value === 0 && (e.from || 0) <= tt && e.until > tt)) continue;   // geschlossene Gesellschaft
      const v = demandPerHour(tt) * 0.25 / 2.6; slots.push([tt, v]); tot += v;
    }
    const n = U.poisson(tot * share);
    for (let i = 0; i < n; i++) {
      let x = Math.random() * tot, tt = slots.length ? slots[0][0] : null;
      for (const [a, v] of slots) { x -= v; if (x <= 0) { tt = a; break; } }
      if (tt === null) break;
      const seg = pickW(segWeights(tt));
      const size = U.pick(GD.segments[seg].sizes);
      S.res.push({ id: U.id(), t: tt, size, seg, state: 'open', name: U.pick(GD.lastNames), web: up('website') && Math.random() < 0.5 });
    }
    S.res.sort((a, b) => a.t - b.t);
  }
  /** Für angemeldete Gruppen werden ab 75 Minuten vorher nach und nach Tische freigehalten */
  function holdForGroups(t) {
    for (const b of S.scheduled || []) {
      if (t < b.t - 75 * MIN || t > b.t + 5 * MIN) continue;
      b.tables = b.tables || [];
      const T = tables(), seats = () => b.tables.reduce((a, id) => a + ((T.find(x => x.id === id) || {}).size || 0), 0);
      let have = seats(); if (have >= b.size) continue;
      for (const x of freeTables().sort((p, q) => q.size - p.size)) { b.tables.push(x.id); have += x.size; if (have >= b.size) break; }
    }
  }
  function processReservations(t) {
    if (S.scheduled && S.scheduled.length) holdForGroups(t);
    if (!S.res || !S.res.length) return;
    for (const r of S.res) {
      if (r.state === 'open' && t >= r.t - (r.promi ? 40 : 10) * MIN) {
        const pseudo = { size: r.size, takeaway: false };
        if (assignTable(pseudo)) { r.tables = pseudo.tables; r.state = 'held'; }
      }
      if ((r.state === 'open' || r.state === 'held') && t >= r.t) {
        if (r.ns === undefined) r.ns = Math.random() < (RES[S.resPolicy || 'telefon'].noshow || 0.09) - (r.web ? 0.02 : 0);
        if (!r.ns) {
          if (!isOpen(t)) { r.state = 'done'; continue; }
          spawnGroup(r.size, { seg: r.seg, res: true, promi: r.promi, tables: r.state === 'held' ? r.tables : null });
          r.state = 'done';
        } else if (t >= r.t + 15 * MIN) {
          r.state = 'noshow';
          S.today.noShow = (S.today.noShow || 0) + r.size;
          if (S.resPolicy === 'gebuehr') { money(r.size * 15, null, `No-Show-Gebühr Reservierung ${r.name}`); log('money', `🪑 Reservierung ${r.name} (${r.size} Pers.) nicht erschienen – ${U.eur(r.size * 15, 0)} No-Show-Gebühr kassiert.`); }
          else log('bad', `🪑 Reservierung ${r.name} (${r.size} Pers., ${U.fmtHM(U.mod(r.t))}) ist nicht erschienen – der Tisch blieb 15 Min. frei.`);
        }
      }
    }
  }

  /** „In einer Stunde wird etwas frei“: Ein Teil der Gäste kommt später am selben Tag noch einmal vorbei */
  function comeLater(g) {
    if (g.again || g.bus || g.res || g.promi || g.reg || g.critic || g.delivery || Math.random() > 0.55) return false;
    const t = S.time + U.rint(45, 130) * MIN; if (U.dkey(t) !== U.dkey(S.time) || !acceptsGuests(t)) return false;
    (S.later = S.later || []).push({ t, size: g.size, seg: g.seg }); S.today.later = (S.today.later || 0) + g.size; return true;
  }
  function processGuests(t) {
    if (S.later && S.later.length) { const L = S.later.filter(x => x.t <= t); if (L.length) { S.later = S.later.filter(x => x.t > t); if (acceptsGuests(t)) for (const x of L) if (t - x.t < 30 * MIN) spawnGroup(x.size, { seg: x.seg, again: true }); } }
    // Ankünfte
    if (acceptsGuests(t)) {
      const lambda = demandPerHour(t) / 60 / 2.6 * (1 - resShare());
      const n = U.poisson(lambda);
      for (let k = 0; k < n; k++) spawnGroup(null);
      // Liefer-Plattform: bei voller Küche automatisch „ausgelastet“ (keine neuen Bestellungen)
      if (S.delivery && S.delivery.on && S.kq.length <= Math.max(1, Math.round(ctx.cookSlots)) * 1.3) {
        const ld = demandPerHour(t) / 60 / 2.2 * (GD.deliveryShare[S.location] || 0.1) * (GD.deliveryType[S.type] ?? 1);
        const nd = U.poisson(ld);
        for (let k = 0; k < nd; k++) spawnGroup(null, { delivery: true });
      }
    }
    processReservations(t);
    const load = ctx.serviceCap > 0 ? Math.max(1, seatsUsed() / ctx.serviceCap) : 0, takeSpeed = load ? 1 / Math.pow(load, 1.5) : 1 / 15, billSpeed = load ? 1 / load : 1 / 4;
    for (const g of S.groups.slice()) {
      const dt = (S.time - g.stT) / MIN;
      if (g.prog === undefined && (g.state === 'seated' || g.state === 'paying')) { g.prog = 0; g.timer = Math.min(g.timer || 3, 5); }
      const pat = (0.5 + 0.5 * ((GD.segments[g.seg] || {}).patience || 1)) * (X() ? Extras.patience(S, g) : 1);
      switch (g.state) {
        case 'wait': {
          if (assignTable(g)) seatGroup(g);
          else if (dt >= (g.bus || g.res || g.promi ? 25 : g.reg ? 14 : 8) && comeLater(g)) removeGroup(g);
          else if (dt >= (g.bus || g.res || g.promi ? 25 : g.reg ? 14 : 8)) { S.today.lost += g.size; removeGroup(g); if (X()) Extras.lost(S, g); emit('lost', g); }
          break;
        }
        case 'seated': {
          g.prog += takeSpeed;
          if (g.prog >= g.timer) {
            g.service = (g.service + serviceNow(seatsUsed())) / 2;
            g.orderWait = dt; g.state = 'ordered'; g.stT = S.time;
            S.today.owSum = (S.today.owSum || 0) + dt * g.size; S.today.owN = (S.today.owN || 0) + g.size;
            orderFor(g); emit('order', g);
            if (!g.items.length) { pay(g, false); removeGroup(g); }
          } else if (dt > 24 * typ().patience * pat / diff().guestStrict) { pay(g, true); removeGroup(g); log('bad', `Eine Gruppe (${g.size} Pers.) ist gegangen – niemand hat die Bestellung aufgenommen.`); }
          break;
        }
        case 'ordered': {
          const left = S.kq.some(k => k.gid === g.id);
          if (!left) {
            g.foodWait = dt; g.state = 'eating'; g.stT = S.time; emit('food', g);
            if (g.takeaway) { pay(g, false); removeGroup(g); break; }
            g.timer = (18 + g.items.length / g.size * 9 + U.rnd(0, 14) + (g.size > 3 ? 6 : 0)) * typ().stay * (g.seg === 'business' && U.mod(S.time) < 15 * 60 ? 0.75 : 1);
          } else if (dt > 55 * typ().patience * pat * (g.delivery ? 0.8 : g.takeaway ? 0.6 : 1) / diff().guestStrict) {
            pay(g, true); removeGroup(g);
            log('bad', g.delivery ? `🛵 Eine Lieferbestellung wurde nach ${Math.round(dt)} Min. storniert.` : `Gäste (${g.size} Pers.) sind nach ${Math.round(dt)} Min. ohne Essen gegangen.`);
          }
          break;
        }
        case 'eating': {
          if (dt >= g.timer) {
            g.state = 'paying'; g.stT = S.time;
            g.timer = U.rnd(2, 5); g.prog = 0;
          }
          break;
        }
        case 'paying': {
          g.prog += billSpeed;
          if (g.prog >= g.timer) { pay(g, false); removeGroup(g); }
          break;
        }
      }
    }
  }

  function processKitchen() {
    if (ctx.cooks < 0.05 || !S.kq.length) return;
    if (S.effects.some(e => e.kind === 'power' && e.until > S.time)) return;
    const slots = Math.max(1, Math.round(ctx.cookSlots));
    let n = 0;
    for (const tk of S.kq) {
      if (n >= slots) break;
      tk.rem -= ctx.cookSpeed;
      n++;
    }
    for (const tk of S.kq) if (tk.rem <= 0) {
      const g = S.groups.find(x => x.id === tk.gid);
      if (g) g.qs.push(tk.q);
    }
    S.kq = S.kq.filter(tk => tk.rem > 0);
  }

  function processCleaning(t) {
    if (ctx.staffTime) {
      S.dirty = Math.max(0, S.dirty - ctx.washCap);
      if (!isOpen(t) && !S.groups.length) S.clean = Math.min(100, S.clean + 0.75);
      else if (ctx.waiters > 0.2 && seatsUsed() < seatsTotal() * 0.35) S.clean = Math.min(100, S.clean + 0.05); // in ruhigen Zeiten wird nebenbei geputzt
    }
    // Schmutziges Geschirr drückt die Sauberkeit – nachts, wenn niemand kocht, kaum
    if (S.dirty > 30) S.clean = Math.max(0, S.clean - Math.min(0.065, 0.011 * S.dirty / 30) * (ctx.staffTime ? 1 : 0.12));
  }

  /* ================= Kosten pro Minute ================= */
  function minuteCosts() {
    if (!ctx.staffTime) return;
    let w = 0;
    for (const s of S.staff) {
      const c = contractOf(s);
      w += s.wage * (1 + c.share) * coverage(s) / 60;   // auch Kranke: Entgeltfortzahlung
    }
    if (ctx.temps && ctx.temps.length) {
      w += ctx.temps.length * GD.temp.wage * loc().wageMul / 60;
      const k = U.dkey(S.time) + ctx.temps.join(); if (S.tempKey !== k) { S.tempKey = k; log('info', `${ctx.temps.map(r => (r === 'koch' ? 'In der Küche' : 'Im Service')).join(' und ')} fehlt das eigene Team. Heute ${ctx.temps.length > 1 ? 'springen Aushilfen' : 'springt eine Aushilfe'} ein.`); }
    }
    S.money -= w; S.today.costs.wages = (S.today.costs.wages || 0) + w;
    const energy = (4.5 * typ().energy + seatsTotal() * 0.07 + (up('klima') && isHot() ? 3 : 0) + up('kueche') * 0.8) / 60 * (gear('solar') ? 0.65 : 1) * effectMul('energy');
    S.money -= energy; S.today.costs.energy = (S.today.costs.energy || 0) + energy;
  }

  /* ================= Tageswechsel ================= */
  function freshToday(t) {
    return { date: U.dkey(t), guests: 0, lost: 0, angry: 0, revFood: 0, revDrinks: 0, tips: 0, costs: {},
             ratingSum: 0, ratingN: 0, waitSum: 0, waitN: 0, dishes: {}, stockouts: 0, waste: 0 };
  }

  function startDay(t) {
    const d = new Date(t);
    S.dayKey = U.dkey(t);
    S.today = freshToday(t);
    S.usage = {};
    // Wetter
    S.forecast = (S.forecast || []).filter((w, i, a) => w.date >= S.dayKey && a.findIndex(x => x.date === w.date) === i);
    if (!S.forecast.length || S.forecast[0].date !== S.dayKey) S.forecast = [genWeather(t)];
    while (S.forecast.length < 5) S.forecast.push(genWeather(U.day0(t, S.forecast.length, 720)));
    S.weather = S.forecast[0];
    // Bewerber
    S.applicants = S.applicants.filter(a => a.expires > t);
    const emp = typeof Marketing !== 'undefined' ? Marketing.employerScore(S) : 45;
    const add = U.poisson(0.45 + emp / 45);
    for (let i = 0; i < add && S.applicants.length < 10; i++) S.applicants.push(genApplicant());
    // Jahreswechsel: Steuern, Urlaub
    if (S.yearAcc && S.yearAcc.y < d.getFullYear()) newYear(t);
    // Monatsanfang
    if (d.getDate() === 1 && !S.flags.noMonth) monthStart(t);
    if (d.getDate() === 10 && S.vatOwed > 0.5) {
      money(-S.vatOwed, null, 'Umsatzsteuer-Vorauszahlung an das Finanzamt');
      log('money', `Umsatzsteuer-Vorauszahlung: ${U.eur(S.vatOwed)} überwiesen.`);
      S.vatOwed = 0;
    }
    // abgelaufene Effekte & Kampagnen
    S.effects = S.effects.filter(e => e.until > t);
    S.campaigns = (S.campaigns || []).filter(c => c.until > t);
    if (typeof Marketing !== 'undefined') Marketing.daily(S, t, api);
    const hol = GD.holidayOn(d);
    if (hol) log('info', `Heute ist ${hol.name}.${hol.mul > 1.05 ? ' Rechne mit mehr Gästen!' : hol.mul < 0.95 ? ' Es dürfte ruhiger werden.' : ''}`);
    if (typeof Events !== 'undefined') Events.daily(S, t, api);
    if (X()) Extras.daily(S, t, api);
    genReservations(t);
  }

  /* ================= Jahresabschluss ================= */
  /** Einkommensteuer (Grundtarif, vereinfacht nach § 32a EStG 2025) */
  function incomeTax(x) {
    x = Math.floor(Math.max(0, x));
    if (x <= 12096) return 0;
    if (x <= 17443) { const y = (x - 12096) / 10000; return (932.3 * y + 1400) * y; }
    if (x <= 68480) { const z = (x - 17443) / 10000; return (176.64 * z + 2397) * z + 1015.13; }
    if (x <= 277825) return 0.42 * x - 10911.92;
    return 0.45 * x - 19246.67;
  }
  function taxFor(profit) {
    const p = Math.max(0, profit), mess = Math.max(0, p - 24500) * 0.035;
    const gew = mess * 4.0;                       // Hebesatz 400 %
    const est = incomeTax(p);
    const credit = Math.min(gew, est, mess * 3.8); // Anrechnung der Gewerbesteuer
    return { profit, gew, est, credit, tax: Math.max(0, est + gew - credit) };
  }
  function yearProfit(Y) { return Y.rev - Y.costs - Y.invest * 0.2; } // Investitionen: 5 Jahre Abschreibung
  function newYear(t) {
    const Y = S.yearAcc, tx = taxFor(yearProfit(Y));
    if (tx.tax > 0.5) money(-tx.tax, 'tax', `Steuern ${Y.y} (Einkommen- & Gewerbesteuer)`);
    S.yearReport = { ...Y, ...tx, seen: false };
    log('money', `🧾 Jahresabschluss ${Y.y}: Gewinn ${U.eur(tx.profit, 0)}, Steuern ${U.eur(tx.tax, 0)}.`);
    S.yearAcc = { y: new Date(t).getFullYear(), rev: 0, costs: 0, invest: 0, guests: 0 };
    // Urlaub: Resturlaub verfällt
    for (const s of S.staff) {
      if ((s.vac || 0) > 6) { s.mot = Math.max(0, s.mot - Math.min(20, s.vac * 0.8)); log('bad', `🏖️ ${s.name} konnte ${Math.round(s.vac)} Urlaubstage nicht nehmen und ist verärgert.`); }
      s.vac = GD.vacationDays;
    }
  }

  function monthStart(t) {
    const l = loc();
    money(-l.rent * typ().rent * diff().costMul, 'rent', `Miete ${U.monthNames[new Date(t).getMonth()]}`);
    let fixed = 0;
    for (const f of GD.fixedMonthly) fixed += f.amount;
    money(-fixed, 'fixed', 'Monatliche Fixkosten (Versicherung, Steuerberater, GEMA, Müll, Telefon)');
    for (const k in S.services) if (S.services[k]) money(-GD.services[k].monthly, 'fixed', GD.services[k].name);
    for (const ln of S.loans) {
      if (ln.monthsLeft <= 0) continue;
      const interest = ln.rest * ln.rate / 12;
      const rate = Math.min(ln.monthly, ln.rest + interest);
      ln.rest = Math.max(0, ln.rest - (rate - interest));
      ln.monthsLeft--;
      money(-rate, 'loans', `Kreditrate (${U.eur(ln.amount, 0)}-Kredit)`);
    }
    if (S.loans.some(l2 => !(l2.rest > 0.5 && l2.monthsLeft > 0))) S.flags.repaid = true;
    S.loans = S.loans.filter(l2 => l2.rest > 0.5 && l2.monthsLeft > 0);
    log('money', `Monatsanfang: Miete, Fixkosten und Raten wurden abgebucht.`);
  }

  function endDay() {
    const T = S.today;
    // Verbrauch festhalten
    T.usage = { ...S.usage };
    // Löhne / Energie ins Kassenbuch
    if (T.costs.wages) S.ledger.unshift({ t: S.time - 1, text: 'Personalkosten (inkl. Arbeitgeberanteil)', amount: -T.costs.wages });
    if (T.costs.energy) S.ledger.unshift({ t: S.time - 1, text: 'Strom, Gas & Wasser', amount: -T.costs.energy });
    if (T.revFood + T.revDrinks > 0) S.ledger.unshift({ t: S.time - 1, text: `Tagesumsatz (${T.guests} Gäste, netto)`, amount: T.revFood + T.revDrinks });
    // Dispozinsen
    if (S.money < 0) {
      const z = -S.money * 0.125 / 365;
      money(-z, 'other', 'Dispozinsen', false);
    }
    // Personal-Entwicklung
    staffDaily();
    if (X()) Extras.endDay(S, api);
    // Durchschnittliche Gästezahl je Wochentag und Stunde (für die Planung der Öffnungszeiten)
    if (T.openMin && T.hr) {
      const wd = new Date(S.time - HOUR).getDay(), H = S.hourAvg = S.hourAvg || {};
      H[wd] = H[wd] ? H[wd].map((v, h) => Math.round((v * 0.6 + T.hr[h] * 0.4) * 10) / 10) : T.hr.slice();
    }
    // Historie
    let costs = 0; for (const k in T.costs) if (k !== 'invest' && k !== 'tax') costs += T.costs[k];
    if (S.yearAcc) { const Y = S.yearAcc; Y.rev += T.revFood + T.revDrinks; Y.costs += costs; Y.invest += T.costs.invest || 0; Y.guests += T.guests; }
    S.history.push({ date: T.date, guests: T.guests, lost: T.lost, angry: T.angry, rev: T.revFood + T.revDrinks,
                     revFood: T.revFood, revDrinks: T.revDrinks, costs, costMap: { ...T.costs },
                     rating: T.ratingN ? T.ratingSum / T.ratingN : null, wait: T.waitN ? T.waitSum / T.waitN : null,
                     usage: T.usage, waste: T.waste, money: S.money, rep: S.rep.value, dishes: { ...T.dishes },
                     w: Math.round(dayWeight(S.time - HOUR) * (S.history.length ? 1 : Math.max(0.15, restOfDay(S.startTime))) * 100) / 100,
                     q: T.qn ? T.qs / T.qn : null, sub: T.sub || null, clean: S.clean });
    if (S.history.length > 400) S.history.shift();
    // Ältere Tage brauchen keine Einzelheiten mehr – das hält den Spielstand klein und spart beim Sync mobile Daten
    const old = S.history[S.history.length - 46];
    if (old) { delete old.usage; delete old.dishes; delete old.costMap; delete old.sub; }
    S.report = buildReport(T, costs);
    if (S.offline) S.offline.days++;
    // Insolvenz
    if (S.money < -15000) {
      S.bankruptDays = (S.bankruptDays || 0) + 1;
      log('bad', `⚠️ Kontostand unter dem Kreditrahmen von −15.000 €! (Tag ${S.bankruptDays} von 3)`);
      if (S.bankruptDays >= 3) S.over = { reason: 'Insolvenz: Die Bank hat den Kreditrahmen gekündigt.', t: S.time };
    } else S.bankruptDays = 0;
  }

  /** Tagesbericht mit konkreten Ratschlägen (Ziel-Reiter für einen Klick) */
  function buildReport(T, costs) {
    const rev = T.revFood + T.revDrinks, tips = [];
    const add = (sev, text, tab) => tips.push({ sev, text, tab });
    const served = T.guests, all = served + T.lost + T.angry;
    if (T.openMin) {
      if (T.lost > Math.max(3, all * 0.08)) add('warn', (T.fullMin || 0) > 30
        ? `${T.lost} Gäste abgewiesen – der Gastraum war ${U.num(T.fullMin / 60, 1)} Std. voll. Mehr Tische, eine Terrasse oder ein passenderer Tischplan helfen.`
        : `${T.lost} Gäste sind an der Tür wieder gegangen, weil kein passender Tisch frei war. Prüfe die Tischaufteilung.`, 'upgrades');
      if ((T.kOver || 0) > 45) add('bad', `Die Küche war ${Math.round(T.kOver)} Min. überlastet – ein weiterer Koch oder bessere Küchenausstattung verkürzt die Wartezeit.`, 'staff');
      const ow = T.owN ? T.owSum / T.owN : 0;
      if (ow > 9) add('bad', `Gäste warteten im Schnitt ${Math.round(ow)} Min., bis jemand die Bestellung aufnahm – mehr Service oder ein Kassensystem.`, 'staff');
      if (T.angry > Math.max(2, all * 0.05)) add('bad', `${T.angry} Gäste sind verärgert gegangen. Wartezeiten sind der häufigste Grund.`, 'status');
      if ((T.dietMiss || 0) > 0) add('warn', `${T.dietMiss} Gäste fanden kein passendes ${dietCoverage().veg ? 'veganes' : 'vegetarisches'} Hauptgericht – ein fleischloses Gericht auf der Karte hilft.`, 'menu');
      if ((T.noShow || 0) > 4 && S.resPolicy !== 'gebuehr') add('info', `${T.noShow} Gäste mit Reservierung sind nicht erschienen. Eine No-Show-Gebühr senkt das deutlich.`, 'hours');
      if (T.stockouts > 0) add('warn', `${T.stockouts}× war ein Gericht ausverkauft – Zielmengen im Lager erhöhen.`, 'stock');
      if (T.waste > Math.max(15, T.revFood * 0.03)) add('warn', `Ware für ${U.eur(T.waste, 0)} ist verdorben – Zielmengen für schnell verderbliche Produkte senken.`, 'stock');
    }
    const act = activeRecipes();
    if (act.length) {
      let q = 0; for (const r of act) q += recipeCost(r) / (r.price / (1 + GD.vatFood)); q /= act.length;
      if (q > 0.36) add('warn', `Wareneinsatz ${Math.round(q * 100)} % – das ist hoch (üblich 25–32 %). Preise anheben oder günstigere Zutaten wählen.`, 'menu');
      const pm = priceDemandMul();
      if (pm < 0.85) add('warn', 'Deine Preise liegen deutlich über den Erwartungen der Gäste – das kostet Nachfrage.', 'menu');
    }
    if (S.clean < 60) add('warn', `Sauberkeit nur ${Math.round(S.clean)} % – eine Spülkraft oder die Reinigungsfirma beugt Ärger bei Kontrollen vor.`, 'staff');
    const mots = S.staff.map(s => s.mot);
    if (mots.length && mots.reduce((a, b) => a + b, 0) / mots.length < 45) add('warn', 'Die Stimmung im Team ist schlecht – faire Löhne, Prämien oder weniger Überstunden helfen.', 'staff');
    if (T.openMin && served < 15 && !tips.length) add('info', 'Heute kamen nur wenige Gäste. Werbung, ein besserer Ruf oder andere Öffnungszeiten bringen mehr.', 'ads');
    if (!tips.length && T.openMin) add('good', 'Ein runder Tag – keine größeren Probleme. Weiter so!', null);
    return { date: T.date, guests: served, lost: T.lost, angry: T.angry, rev, profit: rev - costs,
             rating: T.ratingN ? T.ratingSum / T.ratingN : null, tips: tips.slice(0, 5), seen: false, closed: !T.openMin };
  }

  function staffDaily() {
    const T = S.today, wh = weeklyHours();
    const guestsPerStaff = T.guests / Math.max(1, S.staff.filter(s => !isSick(s, S.time)).length);
    const tipShare = S.staff.length ? T.tips / S.staff.length : 0;
    const spirit = Math.min(6, S.staff.filter(s => trait(s, 'teamgeist')).length * 2);
    for (const s of S.staff.slice()) {
      const mw = marketWage(s.role, s.skill);
      const pay = s.azubi ? s.wage / GD.azubi.wage : s.wage / mw;
      let target = 68 + (pay - 1) * 90 + skill('fuehrung') * 2 + (gear('pausenraum') ? 4 : 0) + spirit + (S.rep.value - 3) * 6 + Math.min(8, tipShare / 6);
      if (S.overtime) target -= 12;
      if (guestsPerStaff > 45) target -= (guestsPerStaff - 45) * 0.5;
      if (isHot() && !up('klima')) target -= 6;
      if (s.bonusUntil && s.bonusUntil > S.time) target += 10;
      if (s.role === 'koch' && S.staff.some(x => x.role === 'chef' && !isAway(x, S.time))) target += 4;
      if ((s.vac || 0) > 12 && new Date(S.time).getMonth() >= 8) target -= 6;          // urlaubsreif
      if (s.restedUntil && s.restedUntil > S.time) target += 8;
      if (s.vacUntil && s.vacUntil <= S.time && !s.vacBack) { s.vacBack = true; s.mot = Math.min(100, s.mot + 12); s.restedUntil = S.time + 21 * DAY; }
      target = U.clamp(target, 5, 100);
      s.mot = U.clamp(s.mot + (target - s.mot) * 0.12 + U.rnd(-2, 2) * (trait(s, 'launisch') ? 3 : 1), 0, 100);
      if (!isAway(s, S.time) && wh > 0) s.skill = Math.min(100, s.skill + 0.12 * (1 - s.skill / 105) * (trait(s, 'lernt') ? 2 : 1) * (X() ? Extras.learnMul(S, s) : 1));
      s.days = (s.days || 0) + 1;
      // Krankheit
      const health = (trait(s, 'robust') ? 0.4 : trait(s, 'anfaellig') ? 1.9 : 1) * (1 - 0.05 * skill('fuehrung')) * (gear('pausenraum') ? 0.8 : 1);
      const pSick = 0.009 + (S.overtime ? 0.008 : 0) + (s.mot < 40 ? 0.008 : 0) + ([11, 0, 1].includes(new Date(S.time).getMonth()) ? 0.006 : 0);
      if (!isAway(s, S.time) && Math.random() < pSick * health * diff().eventMul) {
        const days = U.rint(1, 6);
        s.sickUntil = S.time + days * DAY;
        log('bad', `${s.name} (${GD.roleName(s)}) ist für ${days} Tag${days > 1 ? 'e' : ''} krankgeschrieben.`);
      }
      // Kündigung
      if (s.mot < (inProbation(s) ? 35 : 28) && Math.random() < (inProbation(s) ? 0.08 : 0.05)) {
        S.staff = S.staff.filter(x => x !== s);
        log('bad', `${s.name} hat gekündigt – zu unzufrieden (Motivation ${Math.round(s.mot)} %).`);
      }
    }
  }

  function hourly(t) {
    // Verderb prüfen
    let wasted = 0; const names = [];
    for (const k in S.stock) {
      if (!P(k)) { delete S.stock[k]; continue; }
      const arr = S.stock[k];
      const before = stockQty(k);
      S.stock[k] = arr.filter(b => b.exp > t);
      const lost = before - stockQty(k);
      if (lost > 0.001) { wasted += lost * ingPrice(k); names.push(`${U.qty(k, lost)} ${P(k).name}`); }
    }
    if (wasted > 0) {
      S.today.waste += wasted;
      log('stock', `Verdorben und entsorgt: ${shortList(names)} (Warenwert ${U.eur(wasted)}).`);
    }
    if (typeof Events !== 'undefined') Events.hourly(S, t, api);
    if (typeof Marketing !== 'undefined') Marketing.hourly(S, t, api);
    if (X()) Extras.hourly(S, t, api);
    checkGoals();
  }
  const shortList = (a, n = 4) => a.length <= n ? a.join(', ') : a.slice(0, n - 1).join(', ') + ` und ${a.length - n + 1} weitere`;

  function checkGoals() {
    S.goalsDone = S.goalsDone || {};
    for (const g of GD.goals) {
      if (S.goalsDone[g.id]) continue;
      let ok = false; try { ok = g.check(S); } catch (e) { ok = false; }
      if (ok) { S.goalsDone[g.id] = S.time; log('good', `Ziel erreicht: ${g.name} – ${g.desc}.`); if (X()) Extras.goalDone(S, g, api); emit('goal', g); }
    }
  }

  function deliveries(t) {
    const due = S.orders.filter(o => o.arrive <= t);
    if (!due.length) return;
    // Lieferprobleme: jede Bestellung verspätet sich genau einmal um ein paar Stunden
    if (hasEffect('deliveryDelay')) { const late = U.rint(3, 9) * HOUR; for (const o of due) if (!o.express && !o.late) { o.late = true; o.arrive = t + late; } }
    const arrived = S.orders.filter(o => o.arrive <= t); if (!arrived.length) return;
    S.orders = S.orders.filter(o => o.arrive > t);
    const lines = [];
    for (const o of arrived) { if (!P(o.key)) continue; addStock(o.key, o.qty, t); lines.push(P(o.key).name); }
    log('stock', 'Lieferung eingetroffen: ' + shortList([...new Set(lines)]) + '.'); emit('delivery', lines.length);
  }

  /* ================= Haupt-Tick ================= */
  function tickMinute() {
    const t = S.time;
    checkCfg();
    if (S.dayKey !== U.dkey(t)) { endDay(); startDay(t); }
    const m = U.mod(t);
    if (m % 60 === 0) hourly(t);
    deliveries(t);
    if (m === 21 * 60) autoOrder();
    if (m === 3 * 60 && S.services.reinigung) S.clean = 100;
    for (const p of S.pending.slice()) if (p.deadline && p.deadline <= t) Events.resolve(S, p.id, null, api);
    if (X()) Extras.minute(S, t, api);
    ctx = computeCtx(t);
    minuteCosts();
    processGuests(t);
    processKitchen();
    processCleaning(t);
    // Spitzenwerte
    const used = seatsUsed();
    if (used > (S.today.peakSeats || 0)) S.today.peakSeats = used;
    if (isOpen(t)) {
      S.today.openMin = (S.today.openMin || 0) + 1;
      if (ctx.cooks > 0.05 && S.kq.length > Math.max(1, Math.round(ctx.cookSlots)) * 1.4) S.today.kOver = (S.today.kOver || 0) + 1;
      if (used >= seatsTotal() * 0.9) S.today.fullMin = (S.today.fullMin || 0) + 1;
    }
  }

  function advance(ms) {
    if (!S || S.over) return 0;
    S.acc = (S.acc || 0) + ms;
    let n = 0;
    while (S.acc >= MIN && !S.over) {
      S.acc -= MIN;
      S.time += MIN;
      tickMinute();
      n++;
    }
    return n;
  }

  /** Offline-Fortschritt: simuliert verpasste Zeit (max. 7 Tage) */
  function catchUp(realMs) {
    const max = 7 * DAY;
    const ms = Math.min(realMs, max);
    if (ms < MIN) return null;
    silent = true;
    S.offline = { start: S.time, money: S.money, rep: S.rep.value, events: [], days: 0, guests: 0 };
    let left = ms;
    while (left >= MIN && !S.over) {
      S.time += MIN; left -= MIN;
      tickMinute();
      // Entscheidungen automatisch treffen
      while (S.pending.length) Events.resolve(S, S.pending[0].id, null, api);
    }
    silent = false;
    if (realMs > max) skip(realMs - max);   // alles über 7 Tage hinaus wird übersprungen, nicht nachgespielt
    const guests = S.offline.guests;
    const res = { minutes: Math.round(ms / MIN), capped: realMs > max, money: S.money - S.offline.money,
                  rep: S.rep.value - S.offline.rep, events: S.offline.events.filter(e => e.type !== 'stock').slice(-60), guests: Math.max(0, guests), days: S.offline.days };
    delete S.offline;
    return res;
  }

  /** Zeit überspringen, ohne zu spielen (Betriebspause): Gäste sind gegangen, Ware, Fristen und Werbung rücken mit */
  function skip(ms) {
    ms = Math.floor(ms / MIN) * MIN; if (!(ms > 0) || !S) return;
    const mv = (o, ...ks) => { for (const k of ks) if (o && typeof o[k] === 'number' && o[k] > S.time - 400 * DAY) o[k] += ms; };
    S.groups = []; S.kq = [];
    for (const k in S.stock) for (const b of S.stock[k]) mv(b, 'exp', 'in');
    for (const o of S.orders) mv(o, 'arrive');
    for (const a of S.applicants) mv(a, 'expires');
    for (const e of S.effects) mv(e, 'until', 'from');
    for (const a of S.ads || []) mv(a, 'start', 'until', 'empUntil');
    for (const p of S.pending) mv(p, 'deadline');
    for (const s of S.staff) mv(s, 'sickUntil', 'trainedUntil', 'bonusUntil', 'azubiStart');
    for (const g of S.scheduled || []) if (g.t < S.time + ms && g.deposit) money(-g.deposit, null, `Rückzahlung Anzahlung ${g.label}`);
    S.scheduled = (S.scheduled || []).filter(g => g.t >= S.time + ms);
    S.time += ms; S.closedDay = null;
    S.res = (S.res || []).filter(r => r.t > S.time);
    if (X()) Extras.skipped(S, ms);
    if (S.dayKey !== U.dkey(S.time)) { S.flags.noMonth = true; startDay(S.time); delete S.flags.noMonth; }
  }

  /* ================= Neues Spiel ================= */
  function newGame(o) {
    const now = Date.now();
    S = {
      version: 1, name: o.name, type: o.type || 'restaurant', theme: o.theme, difficulty: o.difficulty, location: o.location,
      time: Math.floor(now / MIN) * MIN, startTime: now, speed: 1, acc: 0, savedAt: now,
      money: GD.difficulties[o.difficulty].money, vatOwed: 0,
      hours: GD.types[o.type || 'restaurant'].hours.map(h => ({ ...h })),
      staff: [], applicants: [], overtime: false,
      recipes: [],
      drinkPrice: Math.round(GD.types[o.type || 'restaurant'].drinkPrice * GD.locations[o.location].priceTol * 10) / 10,
      stock: {}, orders: [], usage: {}, auto: { on: true, target: {} },
      upgrades: {}, services: { reinigung: false, wartung: false }, campaigns: [], loans: [],
      rep: { value: 3.0, count: 0 }, reviews: [], clean: 100, dirty: 0,
      groups: [], kq: [], history: [], ledger: [], log: [], effects: [], pending: [],
      weather: null, forecast: null, closedDay: null, flags: { v6: 1 },
      tutorial: { step: 0 }, offlineOn: true
    };
    cfgVer++; tblCache = null; ncCache = null; ctx = null;
    ensureRound2();
    if (X()) Extras.ensure(S);
    // alle Gerichte aktiv
    S.recipes = starterRecipes();
    for (let i = 0; i < 12; i++) S.applicants.push(genApplicant(i < 4 ? 'koch' : i < 8 ? 'kellner' : i < 10 ? 'spueler' : i < 11 ? 'chef' : 'bar', { plain: true }));
    S.applicants.push(genApplicant(U.pick(['koch', 'kellner']), { azubi: true }));
    S.applicants.forEach(a => a.expires = S.time + U.rint(4, 9) * DAY);
    S.flags.noMonth = true;
    startDay(S.time);
    delete S.flags.noMonth;
    // Erstausstattung
    money(-450, 'other', 'Gewerbeanmeldung, Hygieneschulung & Genehmigungen');
    const d = new Date(S.time);
    const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const rentPart = loc().rent * typ().rent * diff().costMul * (daysInMonth - d.getDate() + 1) / daysInMonth;
    money(-rentPart, 'rent', 'Anteilige Miete für den Rest des Monats');
    S.auto.target = recommendTargets();
    const first = [];
    for (const k in S.auto.target) if (S.auto.target[k] > 0) {
      const q = S.auto.target[k];
      addStock(k, q, S.time);
      money(-q * ingPrice(k), 'ingredients', null, false);
      first.push(k);
    }
    S.ledger.unshift({ t: S.time, text: 'Erstausstattung Lager', amount: -first.reduce((a, k) => a + S.auto.target[k] * ingPrice(k), 0) });
    log('good', `${S.name} ist gegründet! Stelle Personal ein, prüfe Speisekarte und Öffnungszeiten.`);
    log('info', 'Noch kein Team? Bis dahin kannst du selbst mitkochen oder bedienen.');
    return S;
  }

  /* ================= Startrezepte & Migration ================= */
  function nicePrice(v) { return Math.max(1.9, Math.round(v * 2) / 2 - 0.1); }
  function starterRecipes() {
    return GD.themes[S.theme].recipes.map(([name, cat, main, side, sauce, extras]) => {
      const r = { id: U.id(), name, cat, main, side, sauce, extras: extras.slice(), on: true, price: 0 };
      r.price = nicePrice(expectedPrice(r));
      return r;
    });
  }
  /** Spielstände vor dem Produktkatalog umstellen */
  /** Neue Spielelemente (Runde 2) anlegen bzw. alte Spielstände umstellen */
  function ensureRound2() {
    const ty = S.type || 'restaurant';
    if (!S.drinks) {
      const oldExp = GD.types[ty].drinkPrice * GD.locations[S.location].priceTol;
      const scale = S.drinkPrice ? S.drinkPrice / oldExp : 1;
      const mix = GD.drinkMix[ty] || GD.drinkMix.restaurant;
      S.drinks = {};
      for (const k in GD.drinkCats) {
        const e = GD.drinkCats[k].price * (GD.types[ty].drinkPrice / 3.9) * GD.locations[S.location].priceTol;
        S.drinks[k] = { on: (mix[k] || 0) > 0 && !GD.drinkCats[k].bar, price: Math.max(1, Math.round(e * scale * 10) / 10) };
      }
      // alter Getränkebestand wird nach üblicher Mischung aufgeteilt
      const old = (S.stock || {}).getraenke || [];
      if (old.length) {
        const on = Object.keys(S.drinks).filter(k => S.drinks[k].on); let tot = 0; for (const k of on) tot += mix[k];
        for (const b of old) for (const k of on) { const q = Math.floor(b.q * mix[k] / tot); if (q > 0) (S.stock['getr_' + k] = S.stock['getr_' + k] || []).push({ q, exp: b.exp, in: b.in }); }
        delete S.stock.getraenke;
      }
      for (const o of S.orders || []) if (o.key === 'getraenke') o.key = 'getr_soft';
      if (S.auto && S.auto.target) delete S.auto.target.getraenke;
    }
    if (!S.supplier) S.supplier = 'grossmarkt';
    if (!S.lunch) S.lunch = { on: false, id: null, price: 0, from: '11:30', to: '14:30' };
    if (!S.happy) S.happy = { on: false, from: '17:00', to: '19:00', disc: 0.3 };
    if (!S.delivery) S.delivery = { on: false };
    if (!S.resPolicy) S.resPolicy = 'telefon';
    if (!S.res) S.res = [];
    if (S.decor === undefined) S.decor = null;
    if (!S.stats) S.stats = { guests: (S.history || []).reduce((a, h) => a + (h.guests || 0), 0) + ((S.today && S.today.guests) || 0) };
    if (!S.goalsDone) S.goalsDone = {};
    if (!S.yearAcc) {
      const y = new Date(S.time).getFullYear(), Y = { y, rev: 0, costs: 0, invest: 0, guests: 0 };
      for (const h of S.history || []) if (+h.date.slice(0, 4) === y) { Y.rev += h.rev; Y.costs += h.costs; Y.invest += (h.costMap && h.costMap.invest) || 0; Y.guests += h.guests; }
      S.yearAcc = Y;
    }
    for (const s of S.staff || []) {
      if (!s.hired) s.hired = S.startTime;
      if (s.vac === undefined) s.vac = vacProRata(S.time);
    }
    if (S.auto && S.auto.target && S.recipes) {
      const rec = recommendTargets();
      for (const k in rec) if (P(k).cat === 'drinks' && S.auto.target[k] === undefined) S.auto.target[k] = rec[k];
    }
  }
  function migrate() {
    if (!S.type) S.type = 'restaurant';
    S.flags = S.flags || {}; cfgVer++; tblCache = null; ncCache = null; ctx = null;
    ensureRound2();
    if (X()) Extras.ensure(S);
    if (S.recipes) for (const r of S.recipes) {
      if (!GD.sauces[r.sauce]) r.sauce = 'rahm';
      r.extras = (r.extras || []).filter(e => GD.products[e]);
      if (r.side2 && !GD.products[r.side2]) r.side2 = null;
      if (r.spices) for (const k in r.spices) if (!GD.spices[k]) delete r.spices[k];
    }
    if (S.recipes) return false;
    S.recipes = starterRecipes();
    delete S.menu;
    let refund = 0;
    S.orders = S.orders.filter(o => { if (o.key === 'getraenke') return true; refund += o.cost; return false; });
    if (refund) money(refund, null, 'Gutschrift offener Altbestellungen (neues Warensystem)');
    const drinks = S.stock.getraenke || [];
    S.stock = { getraenke: drinks };
    S.today.dishes = {};
    S.auto.target = recommendTargets();
    for (const k in S.auto.target) if (k !== 'getraenke') addStock(k, S.auto.target[k], S.time);
    log('info', '📦 Neues Warensystem: Einzelprodukte statt Zutatengruppen. Dein altes Lager wurde gegen passende Produkte für die neuen Startrezepte getauscht. Eigene Rezepte baust du unter „Speisekarte“.');
    return true;
  }

  /* ================= Bank: Bonität & Kreditangebot ================= */
  function creditLimit() {
    const H = S.history.filter(h => h.guests > 0).slice(-30);
    const days = H.length;
    const avgProfit = days ? H.reduce((a, h) => a + h.rev - h.costs, 0) / days : 0;
    let invest = 0;
    for (const k in S.upgrades) invest += GD.upgrades[k].levels.slice(0, S.upgrades[k]).reduce((a, b) => a + b, 0);
    for (const k in S.gear || {}) if (S.gear[k] && GD.gear[k]) invest += GD.gear[k].price;
    const debt = S.loans.reduce((a, l) => a + l.rest, 0);
    let lim = 25000                                   // Gründungsfinanzierung
      + Math.max(0, avgProfit) * 365 * 1.5 * Math.min(1, days / 30)   // Ertragskraft (anteilig nach Datenlage)
      + Math.max(0, S.money - S.vatOwed) * 0.5        // Eigenkapital
      + invest * 0.6;                                 // Sicherheiten (Einrichtung)
    lim *= U.clamp(S.rep.value / 3.5, 0.5, 1.3);
    if (S.money < 0) lim *= 0.6;
    lim -= debt;
    return { limit: U.clamp(Math.floor(lim / 1000) * 1000, 0, 500000), avgProfit, debt, days };
  }
  function loanOffer(amount, months) {
    amount = U.clamp(Math.round(amount / 1000) * 1000, 1000, 500000);
    const c = creditLimit();
    let rate = 0.052 + 0.03 * Math.min(1.5, amount / Math.max(1000, c.limit)) + (months / 12) * 0.0018
      + Math.max(0, 3.5 - S.rep.value) * 0.008 + (S.difficulty === 'schwer' ? 0.01 : S.difficulty === 'leicht' ? -0.005 : 0)
      + (c.days < 14 ? 0.008 : 0) - 0.0015 * skill('handel');
    rate = U.clamp(rate, 0.039, 0.149);
    const r = rate / 12;
    const monthly = amount * r / (1 - Math.pow(1 + r, -months));
    const res = { amount, months, rate, monthly, total: monthly * months, interest: monthly * months - amount, limit: c.limit, info: c, ok: true };
    if (amount > c.limit) { res.ok = false; res.msg = `Die Bank genehmigt derzeit höchstens ${U.eur(c.limit, 0)}.`; }
    if (S.rep.value < 2 && S.history.length > 14) { res.ok = false; res.msg = 'Die Bank lehnt ab – der Ruf des Restaurants ist zu schlecht.'; }
    return res;
  }

  /* ================= Spieleraktionen ================= */
  const actions = {
    hire(id, contract) {
      const a = S.applicants.find(x => x.id === id); if (!a) return;
      S.applicants = S.applicants.filter(x => x !== a);
      a.contract = !a.azubi && contract && contract !== 'azubi' ? contract : 'vollzeit';
      if (a.azubi) a.azubiStart = S.time;
      a.hired = S.time; a.days = 0; a.vac = vacProRata(S.time); delete a.expires;
      S.staff.push(a);
      log('good', `${a.name} ist jetzt im Team: ${GD.roleName(a)}, ${contractOf(a).name}.`);
      return { ok: true, name: a.name };
    },
    /** Startteam: stellt die vorgeschlagenen Leute auf einmal ein */
    hireAll(list) { let n = 0; for (const x of list) { const r = actions.hire(x.id, x.contract); if (r && r.ok) n++; } return { ok: n > 0, n }; },
    fire(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      const weeks = inProbation(s) ? 2 : 4;
      const pay = s.wage * staffHours(s) * weeks * (1 + contractOf(s).share);
      money(-pay, 'wages', `Kündigung ${s.name}: Lohn für ${weeks} Wochen Kündigungsfrist${weeks === 2 ? ' (Probezeit)' : ''}`);
      S.staff = S.staff.filter(x => x !== s);
      S.staff.forEach(o => o.mot = Math.max(0, o.mot - 4));
      log('info', `${s.name} wurde gekündigt (Restlohn ${U.eur(pay)}).`);
    },
    setWage(id, wage) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      wage = Math.max(s.azubi ? GD.azubi.wage : GD.minWage, Math.round(wage * 10) / 10);
      if (wage > s.wage) s.mot = Math.min(100, s.mot + (wage - s.wage) * 6);
      else if (wage < s.wage) s.mot = Math.max(0, s.mot - (s.wage - wage) * 15);
      s.wage = wage;
    },
    setContract(id, c) { const s = S.staff.find(x => x.id === id); if (s && CONTRACTS[c] && c !== 'azubi' && !s.azubi) s.contract = c; },
    bonus(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      money(-200, 'wages', `Prämie für ${s.name}`);
      s.mot = Math.min(100, s.mot + 14); s.bonusUntil = S.time + 14 * DAY;
    },
    train(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return { ok: false };
      if (s.trainedUntil && s.trainedUntil > S.time) return { ok: false, msg: 'Schulung erst in ein paar Tagen wieder möglich.' };
      const cost = trainCost(s.role);
      money(-cost, 'other', `Schulung für ${s.name}`);
      s.skill = Math.min(100, s.skill + 9 * (1 - s.skill / 115));
      s.trainedUntil = S.time + 30 * DAY;
      s.mot = Math.min(100, s.mot + 5);
      return { ok: true };
    },
    setOvertime(v) { S.overtime = !!v; },
    setTemp(v) { S.tempOn = !!v; ctx = null; cfgVer++; },
    setHours(day, cfg) { S.hours[day] = { ...S.hours[day], ...cfg }; },
    closeToday(v) { S.closedDay = v ? U.dkey(S.time) : null; },
    toggleDish(id, on) {
      const r = recipe(id); if (!r) return { ok: false };
      if (on && !r.on && activeRecipes().length >= GD.maxOnMenu) return { ok: false, msg: `Maximal ${GD.maxOnMenu} Gerichte gleichzeitig auf der Karte.` };
      r.on = !!on; return { ok: true };
    },
    setPrice(id, p) { const r = recipe(id); if (r) r.price = U.clamp(Math.round(p * 10) / 10, 0.5, 499); },
    priceToExpected(id) { const r = recipe(id); if (r) r.price = nicePrice(expectedPrice(r)); },
    allPricesToExpected() { for (const r of S.recipes) r.price = nicePrice(expectedPrice(r)); },
    refill(k) {
      const need = roundQty(k, (S.auto.target[k] || 0) - stockQty(k) - pendingQty(k));
      if (!(need > 0)) return { ok: false, msg: 'Bestand und offene Bestellungen erreichen die Zielmenge schon.' };
      const r = orderStock(k, need, false); if (r.ok) r.qty = need; return r;
    },
    setTableMix(k) { if (TABLE_MIX[k] && S.tableMix !== k) { S.tableMix = k; reseat(); } },
    setStyle(o) {
      S.style = Object.assign(S.style || {}, o);
      if (o.name !== undefined) { const n = String(o.name).trim().slice(0, 40); if (n) S.name = n; delete S.style.name; }
    },
    snooze(id) { const p = S.pending.find(x => x.id === id); if (p) p.seen = true; },
    saveRecipe(o) {
      const name = String(o.name || '').trim().slice(0, 50);
      if (!name) return { ok: false, msg: 'Bitte gib dem Rezept einen Namen.' };
      if (!['H', 'V', 'D'].includes(o.cat)) return { ok: false, msg: 'Bitte eine Kategorie wählen.' };
      if (!o.main || !P(o.main) || !P(o.main).por.m) return { ok: false, msg: 'Bitte einen Hauptbestandteil wählen.' };
      if (!o.side || !P(o.side) || !P(o.side).por.s) return { ok: false, msg: 'Bitte eine Beilage wählen.' };
      if (!GD.sauces[o.sauce]) return { ok: false, msg: 'Bitte eine Sauce wählen (oder „Ohne Sauce“).' };
      const side2 = o.side2 && P(o.side2) && P(o.side2).por.s ? o.side2 : null;
      const extras = [...new Set(o.extras || [])].filter(e => P(e) && P(e).por.x).slice(0, GD.maxExtras);
      const spices = {};
      for (const k of Object.keys(o.spices || {}).slice(0, GD.maxSpices)) if (GD.spices[k]) spices[k] = U.clamp(Math.round(o.spices[k]) || 1, 1, 3);
      const used = [o.main, o.side, side2, ...extras].filter(Boolean), mul = {};
      for (const k of used) { const v = o.mul && o.mul[k]; if (v && v !== 1 && GD.amountSteps.includes(v)) mul[k] = v; }
      const fields = { name, cat: o.cat, main: o.main, side: o.side, side2, sauce: o.sauce, extras, spices, mul,
        size: GD.sizes[o.size] ? o.size : 'M', method: GD.methods[o.method] ? o.method : 'standard', plating: GD.platings[o.plating] ? o.plating : 'standard' };
      let r = o.id && recipe(o.id);
      if (!r) {
        if (S.recipes.length >= GD.maxRecipes) return { ok: false, msg: `Maximal ${GD.maxRecipes} Rezepte. Lösche zuerst eines.` };
        r = { id: U.id(), on: activeRecipes().length < GD.maxOnMenu, price: 0 };
        S.recipes.push(r);
        Object.assign(r, fields);
        r.price = nicePrice(expectedPrice(r));
        log('good', `📝 Neues Rezept „${name}“ erstellt${r.on ? ' und auf die Karte gesetzt' : ''}.`);
      } else {
        Object.assign(r, fields);
      }
      return { ok: true, id: r.id };
    },
    deleteRecipe(id) {
      S.recipes = S.recipes.filter(r => r.id !== id);
      if (S.lunch && S.lunch.id === id) { S.lunch.id = null; S.lunch.on = false; }
      if (S.special && S.special.id === id) S.special = null;
    },
    setDrinkPrice(p) { S.drinkPrice = U.clamp(Math.round(p * 10) / 10, 0.5, 20); },
    order(k, q, express) { return orderStock(k, q, express); },
    setAuto(on) { S.auto.on = !!on; },
    setSmart(on) { S.auto.smart = !!on; if (on) S.auto.target = { ...S.auto.target, ...recommendTargets() }; },
    setTarget(k, v) { if (P(k)) S.auto.target[k] = Math.max(0, roundQty(k, v || 0)); },
    applyRecommended() { S.auto.target = recommendTargets(); },
    discard(k) {
      const q = stockQty(k); if (q <= 0) return;
      S.today.waste += q * ingPrice(k); S.stock[k] = [];
      log('stock', `${U.qty(k, q)} ${P(k).name} entsorgt.`);
    },
    buyUpgrade(k) {
      const def = GD.upgrades[k], lvl = up(k);
      if (lvl >= def.levels.length) return { ok: false, msg: 'Bereits maximal ausgebaut.' };
      const cost = def.levels[lvl];
      if (S.money - cost < -15000) return { ok: false, msg: 'Nicht genug Geld.' };
      money(-cost, 'invest', `Investition: ${def.name} (Stufe ${lvl + 1})`);
      S.upgrades[k] = lvl + 1;
      if (k === 'tische') reseat();
      log('good', `${def.name} auf Stufe ${lvl + 1} ausgebaut.`); emit('built', k);
      return { ok: true };
    },
    service(k, on) {
      S.services[k] = !!on;
      if (on) { const p = GD.services[k].monthly / 2; money(-p, 'fixed', `${GD.services[k].name}: Einrichtungsgebühr`); }
    },
    loan(amount, months) {
      const o = loanOffer(amount, months);
      if (!o.ok) return o;
      S.loans.push({ amount: o.amount, rate: o.rate, rest: o.amount, monthly: o.monthly, monthsLeft: months, t: S.time });
      money(o.amount, null, `Bankkredit ausgezahlt (${(o.rate * 100).toFixed(2).replace('.', ',')} % p. a., ${months} Monate)`);
      log('money', `Kredit über ${U.eur(o.amount, 0)} aufgenommen. Rate: ${U.eur(o.monthly)} / Monat.`);
      return { ok: true };
    },
    repay(i) {
      const ln = S.loans[i]; if (!ln) return { ok: false };
      const fee = ln.rest * 0.01;
      if (S.money < ln.rest + fee) return { ok: false, msg: 'Nicht genug Guthaben für die Sondertilgung.' };
      money(-(ln.rest + fee), 'loans', `Kredit vollständig getilgt (inkl. 1 % Vorfälligkeitsentschädigung)`);
      S.loans.splice(i, 1); S.flags.repaid = true;
      return { ok: true };
    },
    setSpeed() { S.speed = 1; },
    setDrink(k, o) {
      const d = S.drinks[k]; if (!d) return;
      if (o.on !== undefined) d.on = !!o.on;
      if (o.price !== undefined && o.price > 0) d.price = U.clamp(Math.round(o.price * 10) / 10, 0.5, 40);
    },
    drinksToExpected() { for (const k in S.drinks) S.drinks[k].price = Math.round(drinkExp(k) * 10) / 10; },
    setSupplier(k) { if (GD.suppliers[k]) { S.supplier = k; log('stock', `Neuer Lieferant: ${GD.suppliers[k].name}. Gilt ab der nächsten Bestellung.`); } },
    setLunch(o) {
      Object.assign(S.lunch, o);
      if (o.id !== undefined) { const r = recipe(o.id); if (r) S.lunch.price = nicePrice(expectedPrice(r) * 0.8); }
      if (o.price !== undefined) S.lunch.price = U.clamp(Math.round(o.price * 10) / 10, 1, 99);
      if (S.lunch.on && !recipe(S.lunch.id)) { S.lunch.on = false; return { ok: false, msg: 'Bitte zuerst ein Gericht für den Mittagstisch wählen.' }; }
      return { ok: true };
    },
    setHappy(o) { Object.assign(S.happy, o); S.happy.disc = U.clamp(+S.happy.disc || 0.3, 0.1, 0.5); },
    setDelivery(on) {
      if (on && !S.delivery.on && !S.delivery.setup) { money(-350, 'other', 'Lieferdienst: Anmeldung, Tablet & Verpackungsmaterial'); S.delivery.setup = true; }
      S.delivery.on = !!on;
      log('info', on ? 'Dein Restaurant ist jetzt auf der Liefer-Plattform bestellbar.' : 'Lieferdienst pausiert.');
    },
    setResPolicy(k) { if (RES[k]) S.resPolicy = k; },
    vacation(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return { ok: false };
      if (isAway(s, S.time) || (s.vacFrom && s.vacFrom > S.time)) return { ok: false, msg: `${s.name} ist gerade nicht da oder hat schon Urlaub geplant.` };
      if ((s.vac || 0) < 6) return { ok: false, msg: `${s.name} hat nur noch ${Math.round(s.vac || 0)} Urlaubstage.` };
      const start = U.day0(S.time, 1);
      s.vacFrom = start; s.vacUntil = U.day0(start, 7); s.vac -= 6; s.vacBack = false;
      log('info', `${s.name} hat ab morgen eine Woche Urlaub (noch ${Math.round(s.vac)} Tage übrig).`);
      return { ok: true };
    },
    setDecor(k) {
      if (!GD.decor[k] || S.decor === k) return { ok: false };
      const cost = decorCost();
      if (S.money - cost < -15000) return { ok: false, msg: 'Nicht genug Geld für die Umgestaltung.' };
      money(-cost, 'invest', `Umgestaltung: Einrichtungsstil „${GD.decor[k].name}“`);
      S.decor = k;
      log('good', `Neuer Einrichtungsstil: ${GD.decor[k].name}${decorFit() ? ' – passt perfekt zu deiner Küche!' : '.'}`); emit('built', 'decor');
      return { ok: true };
    },
    yearSeen() { if (S.yearReport) S.yearReport.seen = true; }
  };

  // Nach jeder Aktion gelten zwischengespeicherte Rezeptwerte nicht mehr
  for (const k in actions) { const f = actions[k]; actions[k] = (...a) => { const r = f(...a); cfgVer++; return r; }; }

  /** Empfohlene Besetzung (gleichzeitig anwesende Kräfte) aus erwarteten Gästen, Karte und Plätzen */
  function staffNeed() {
    const est = estGuestsPerDay(), open = [0, 1, 2, 3, 4, 5, 6].reduce((a, d) => a + windowsFor(d).reduce((b, w) => b + w[1] - w[0], 0), 0) / Math.max(1, [0, 1, 2, 3, 4, 5, 6].filter(d => windowsFor(d).length).length);
    if (!open) return { koch: 0, kellner: 0, spueler: 0 };
    const act = activeRecipes(), avgT = act.length ? act.reduce((a, r) => a + recipeTime(r), 0) / act.length : 10;
    const C = dayCurve(), hs = []; for (let d = 0; d < 7; d++) for (const w of windowsFor(d)) for (let m = w[0]; m < w[1]; m += 60) hs.push(C[Math.floor(m / 60) % 24]);
    const peak = U.clamp(Math.max(...hs) / (hs.reduce((a, b) => a + b, 0) / hs.length) * 1.12, 1.4, 2.6), perMin = est / open * peak;   // Stoßzeit im Verhältnis zum Schnitt
    const slots = 5.5 * (1 + 0.15 * up('kueche')), srv = 19 * typ().service * (up('kasse') ? 1.25 : 1) * (gear('terminal') && GD.gear.terminal.types.includes(S.type) ? 1.4 : 1);
    const seats = Math.min(seatsTotal(), perMin * 60 * typ().stay * (1 - typ().takeaway));
    return {
      koch: Math.max(1, perMin * (1 + typ().pV + typ().pD) * avgT / slots / 0.95),
      kellner: Math.max(1, seats / srv + perMin * 60 * typ().takeaway / (srv * 3)),
      spueler: est * 3 * (typ().dishes ?? 1) / open * 1.25 / (3.3 * (1 + 0.6 * up('spuelmaschine')))
    };
  }
  /** Vorschlag für ein passendes Team aus den vorliegenden Bewerbungen */
  function suggestTeam() {
    const need = staffNeed(), wh = Math.max(1, weeklyHours()), out = [];
    for (const role of ['koch', 'kellner', 'spueler']) {
      let miss = need[role] - S.staff.filter(s => s.role === role || (role === 'koch' && s.role === 'chef')).reduce((a, s) => a + coverage(s), 0);
      const pool = S.applicants.filter(a => a.role === role && !a.azubi).sort((a, b) => b.skill / Math.pow(b.wage, 1.6) - a.skill / Math.pow(a.wage, 1.6));
      while (miss > 0.12 && pool.length) {
        const a = pool.shift(), full = Math.min(1, 40 / wh), c = miss > full * 0.6 ? 'vollzeit' : miss > full * 0.3 ? 'teilzeit' : 'minijob';
        out.push({ id: a.id, name: a.name, role, contract: c, wage: a.wage, skill: a.skill });
        miss -= Math.min(1, CONTRACTS[c].hours / wh);
      }
    }
    return out;
  }
  const trainCost = role => role === 'koch' || role === 'chef' ? 650 : 400;
  function decorCost() { return Math.round(3000 * (1 + 0.5 * up('ambiente')) / 100) * 100; }

  /* ================= API für Ereignisse & UI ================= */
  const api = {
    log, money, addEffect, effectMul, hasEffect, spawnGroup, rollTraits, randomGroupSize, stockQty, ingPrice, isOpen, acceptsGuests,
    up, loc, diff, theme, recipe, seatsTotal, seatsUsed, computeCtx: t => computeCtx(t), get ctx() { return ctx; },
    get silent() { return silent; }, weeklyHours, isSick, isAway, genApplicant, terraceActive, isHot,
    gear, trait, skill, emit, recipeHarmony, expectedPrice, nicePrice, activeRecipes, dietOf, recipeIng, staffTimeAt, windowsFor, decorFit, isSpecial, dayWeight, bump() { cfgVer++; }
  };

  return {
    get S() { return S; }, set S(v) { S = v; cfgVer++; cfgSig = ''; ncCache = null; ctx = null; },
    newGame, advance, catchUp, skip, actions, api, migrate,
    on: fn => listeners.push(fn),
    info: {
      windowsFor, isOpen, acceptsGuests, nextChange, weeklyHours, coverage, staffHours, isSick, seatsTotal, seatsUsed,
      demandPerHour, expectedPrice, recipeIng, recipeParts, tasteProfile, tasteWord, spiceCost, segTaste, recipeCost, recipeTime, recipeHarmony, sauceCost, prestige, inSeason, activeRecipes, recipe, roundQty, stockQty, pendingQty, capacity, usedCapacity, ingPrice, shelfDays, avgUsage,
      recommendTargets, usagePerGuest, capacityKg: capacity, estGuestsPerDay, marketWage, terraceActive, weatherMul, priceDemandMul,
      repMul, marketingMul, noveltyMul, effectMul, canCook, CONTRACTS, WEATHER_NAMES, nextDelivery, pendingCool,
      ctx: () => ctx || computeCtx(S.time), isHot, theme, loc, diff, typ, curve: dayCurve, creditLimit, loanOffer,
      tables, freeTables, TABLE_MIX, nicePrice, holidayMul,
      drinkExp, drinkPriceNow, drinkMixShares, happyNow, lunchActive, lunchExp, lunchBoost, dietOf, dietCoverage, supplierMul,
      isAway, onVacation, inProbation, decorFit, decorCost, ambienceScore, taxFor, yearProfit, resShare, specialsMul, RES,
      gear, trait, skill, staffNeed, suggestTeam, trainCost, isSpecial, coverDays, dayWeight, menuMul, seasonMul, demandPerHour
    }
  };
})();
