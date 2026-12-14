/* =========================================================
   Restaurant Tycoon – Simulations-Engine
   Die Simulation läuft in Spielminuten. 1× = Echtzeit.
   ========================================================= */
'use strict';

const U = {
  MIN: 60000, HOUR: 3600000, DAY: 86400000,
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
  hm(s) { const [h, m] = String(s).split(':').map(Number); return (h || 0) * 60 + (m || 0); },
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

  function log(type, text, t) {
    S.log.unshift({ t: t || S.time, type, text });
    if (S.log.length > 250) S.log.length = 250;
    if (silent && S.offline) S.offline.events.push(text);
    listeners.forEach(fn => fn('log', { type, text }));
  }

  function money(amount, cat, text, ledger = true) {
    S.money += amount;
    if (amount < 0 && cat) S.today.costs[cat] = (S.today.costs[cat] || 0) - amount;
    if (ledger && text) {
      S.ledger.unshift({ t: S.time, text, amount });
      if (S.ledger.length > 300) S.ledger.length = 300;
    }
  }

  function addEffect(e) {
    e.id = e.id || U.id();
    S.effects.push(e);
    return e;
  }
  function effectMul(kind, key) {
    let m = 1;
    for (const e of S.effects) if (e.kind === kind && e.until > S.time && (!key || !e.key || e.key === key)) m *= e.value;
    return m;
  }
  function hasEffect(kind) { return S.effects.some(e => e.kind === kind && e.until > S.time); }

  /* ================= Öffnungszeiten ================= */
  function windowsFor(dayIdx) {
    const c = S.hours[dayIdx];
    if (!c || !c.open) return [];
    const from = U.hm(c.from), to = Math.min(1440, U.hm(c.to) || 1440);
    if (to <= from) return [];
    if (c.pause) {
      const pf = U.hm(c.pFrom), pt = U.hm(c.pTo);
      if (pf > from && pt > pf && pt < to) return [[from, pf], [pt, to]];
    }
    return [[from, to]];
  }
  function isClosedByEvent(t) {
    return S.closedDay === U.dkey(t) || S.effects.some(e => e.kind === 'closed' && e.until > t && (e.from || 0) <= t);
  }
  function openWindowAt(t) {
    if (isClosedByEvent(t)) return null;
    const d = new Date(t).getDay(), m = U.mod(t);
    return windowsFor(d).find(w => m >= w[0] && m < w[1]) || null;
  }
  function isOpen(t) { return !!openWindowAt(t); }
  function acceptsGuests(t) {
    const w = openWindowAt(t);
    return !!w && U.mod(t) < w[1] - 30; // Küchenschluss 30 Min. vor Ende
  }
  function staffTimeAt(t) {
    const d = new Date(t).getDay(), m = U.mod(t);
    if (S.closedDay === U.dkey(t)) return S.groups.length > 0;
    return windowsFor(d).some(w => m >= w[0] - 60 && m < Math.min(1440, w[1] + 30)) || S.groups.length > 0;
  }
  function weeklyHours() {
    let h = 0;
    for (let d = 0; d < 7; d++) for (const w of windowsFor(d)) h += (Math.min(1440, w[1] + 30) - (w[0] - 60)) / 60;
    return h;
  }
  /** Nächster Wechsel offen/geschlossen (für Statusanzeige) */
  function nextChange(t) {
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
    minijob:  { name: 'Minijob',  hours: 10, share: 0.30 }
  };

  function marketWage(role, skill) {
    return GD.roles[role].baseWage * loc().wageMul * (0.82 + skill / 220);
  }
  function genApplicant(role) {
    if (!role) { const r = Math.random(); role = r < 0.42 ? 'koch' : r < 0.82 ? 'kellner' : 'spueler'; }
    const emp = typeof Marketing !== 'undefined' && S ? Marketing.employerScore(S) : 45;
    const skill = Math.round(U.clamp(12 + (Math.random() + Math.random() + Math.random()) / 3 * 82 + (emp - 45) / 3, 8, 97));
    const wage = Math.max(GD.minWage, Math.round((marketWage(role, skill) * (1 - (emp - 50) / 800) + U.rnd(-0.7, 0.9)) * 10) / 10);
    return {
      id: U.id(), name: U.pick(GD.firstNames) + ' ' + U.pick(GD.lastNames), role, skill, wage,
      mot: Math.round(U.clamp(U.rint(60, 86) + (emp - 45) / 5, 40, 98)), contract: 'vollzeit', expires: S.time + U.rint(2, 6) * DAY
    };
  }
  function staffHours(s) {
    const base = CONTRACTS[s.contract || 'vollzeit'].hours;
    return S.overtime ? Math.min(48, base * 1.2) : base;
  }
  /** Anteil der Öffnungszeit, den diese Person abdeckt (Schichtplan-Abstraktion) */
  function coverage(s) {
    const wh = weeklyHours();
    if (wh <= 0) return 0;
    return U.clamp(staffHours(s) / wh, 0, 1);
  }
  function isSick(s, t) { return s.sickUntil && s.sickUntil > t; }

  function computeCtx(t) {
    const c = { cooks: 0, cookSkill: 0, cookSlots: 0, cookSpeed: 0, waiters: 0, waiterSkill: 0, serviceCap: 0,
                washers: 0, washCap: 0, staffTime: staffTimeAt(t), wh: weeklyHours() };
    if (!c.staffTime) return c;
    let cw = 0, ww = 0;
    for (const s of S.staff) {
      if (isSick(s, t)) continue;
      const cov = coverage(s);
      if (cov <= 0) continue;
      const mf = 0.72 + 0.28 * s.mot / 100;
      if (s.role === 'koch') {
        c.cooks += cov; cw += cov; c.cookSkill += s.skill * cov;
        c.cookSlots += (4 + s.skill / 25) * cov * mf;
        c.cookSpeed += (0.75 + s.skill / 200) * cov * mf;
      } else if (s.role === 'kellner') {
        c.waiters += cov; ww += cov; c.waiterSkill += s.skill * cov;
        c.serviceCap += (14 + s.skill / 8) * cov * mf;
      } else {
        c.washers += cov;
        c.washCap += (2.5 + s.skill / 40) * cov * mf;
      }
    }
    c.cookSkill = cw ? c.cookSkill / cw : 0;
    c.cookSpeed = cw ? c.cookSpeed / cw : 0;
    c.waiterSkill = ww ? c.waiterSkill / ww : 0;
    const kitchenMul = 1 + 0.15 * up('kueche');
    c.cookSpeed *= kitchenMul;
    c.washCap *= 1 + 0.6 * up('spuelmaschine');
    if (c.washers < 0.3) { // ohne Spülkraft spült das restliche Team nebenbei
      c.washCap += 0.7 * (1 + 0.6 * up('spuelmaschine'));
      c.serviceCap *= 0.85; c.cookSpeed *= 0.9;
    }
    c.serviceCap *= typ().service;
    if (up('kasse')) c.serviceCap *= 1.25;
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
  function recipeIng(r) {
    const f = GD.catFactor[r.cat] || 1, u = {};
    const add = (k, q) => { if (k && P(k)) u[k] = (u[k] || 0) + q; };
    add(r.main, (P(r.main).por.m || 0) * f);
    add(r.side, (P(r.side).por.s || 0) * f);
    for (const e of r.extras || []) add(e, P(e).por.x || 0);
    return u;
  }
  // Sauce + Grundzutaten (Öl, Gewürze, Kräuter, Garnitur) pro Portion
  function sauceCost(r) { return (GD.sauces[r.sauce].cost + (typ().basics ?? 0.35)) * (GD.catFactor[r.cat] || 1); }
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
  function recipeTime(r) {
    const m = P(r.main), sd = P(r.side);
    return Math.max(2, ((m.t || 8) * (r.cat === 'H' ? 1 : 0.65) + (sd.t || 3) * 0.25 + 2 + (r.extras || []).length) * typ().prep);
  }
  function prestige(r) { let p = 0; for (const k of [r.main, ...(r.extras || [])]) p += P(k).prestige || 0; return p; }
  function recipeHarmony(r) {
    const m = P(r.main), sd = P(r.side), sa = GD.sauces[r.sauce], notes = [];
    if (!m || !sd || !sa) return { score: 0, notes: [['-', 'Rezept unvollständig']] };
    const tn = GD.tagNames[m.tag] || m.name;
    let sc = 45;
    if (sa.fits.includes(m.tag)) { sc += 25; notes.push(['+', `${sa.name} passt zu ${tn}`]); }
    else { sc -= 20; notes.push(['-', `${sa.name} passt nicht zu ${tn}`]); }
    if (!!sa.sweet !== (m.tag === 'dessert')) { sc -= 25; notes.push(['-', m.tag === 'dessert' ? 'Herzhafte Sauce zu einer Süßspeise' : 'Süße Sauce zu einem herzhaften Gericht']); }
    if ((GD.sideFits[m.tag] || []).includes(sd.kind)) { sc += 15; notes.push(['+', `${sd.name} ist eine passende Beilage`]); }
    else { sc -= 20; notes.push(['-', `${sd.name} passt als Beilage nicht zu ${tn}`]); }
    if (r.side === r.main) { sc -= 15; notes.push(['-', 'Hauptbestandteil und Beilage sind dasselbe']); }
    if ((theme().sauces || []).includes(r.sauce)) { sc += 8; notes.push(['+', `Typisch für deine Küchenrichtung (${theme().name})`]); }
    if (r.cat === 'D' && m.tag !== 'dessert') { sc -= 20; notes.push(['-', 'Als Dessert ungewöhnlich']); }
    if (r.cat !== 'D' && m.tag === 'dessert') { sc -= 15; notes.push(['-', 'Süßspeise als herzhafter Gang']); }
    for (const e of r.extras || []) {
      const x = P(e);
      if (m.tag === 'dessert' && x.cat === 'fleisch') { sc -= 15; notes.push(['-', `${x.name} im Dessert?`]); }
      else if (x.prestige) { sc += 3; notes.push(['+', `${x.name} wertet das Gericht auf`]); }
      else sc += 1;
    }
    return { score: U.clamp(sc, 0, 100), notes };
  }
  function expectedPrice(r) {
    if (typeof r === 'string') r = recipe(r);
    const h = recipeHarmony(r).score;
    return (GD.catBase[r.cat] + baseCost(r) * 2.6) * (0.8 + h / 100 * 0.2) * loc().priceTol * typ().priceMul * (1 + 0.05 * up('ambiente'));
  }
  function activeRecipes() { return S.recipes.filter(r => r.on); }

  /* ================= Nachfrage ================= */
  function priceDemandMul() {
    const act = activeRecipes(); if (!act.length) return 0;
    let r = 0; for (const m of act) r += expectedPrice(m) / m.price;
    r /= act.length;
    const dr = (typ().drinkPrice * loc().priceTol) / S.drinkPrice;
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
    const k = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const h = GD.holidays[k]; if (!h) return 1;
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
  /** erwartete Gäste pro Stunde (ohne Kapazitätsgrenze) */
  function demandPerHour(t) {
    const d = new Date(t), h = d.getHours(), m = d.getMinutes();
    const C = dayCurve(), c0 = C[h], c1 = C[(h + 1) % 24];
    const curve = c0 + (c1 - c0) * (m / 60);
    return loc().peak * curve * seasonMul(t) * holidayMul(t) * weatherMul() * repMul() *
      priceDemandMul() * menuMul() * marketingMul() * noveltyMul() * effectMul('demand');
  }

  /* ================= Sitzplätze ================= */
  function seatsTotal() { return typ().seats + 8 * up('tische') + (terraceActive() ? 24 : 0); }
  function seatsUsed() { let n = 0; for (const g of S.groups) if (g.state !== 'wait') n += g.seats; return n; }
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
    return v;
  }
  function inSeason(k) { const p = P(k); return !p.season || p.season.includes(new Date(S.time).getMonth()); }
  function shelfDays(k) {
    const ig = P(k);
    return ig.shelf * (ig.cool && up('kuehlraum') ? 1.5 : 1);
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
    const d = new Date(t);
    let day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 7, 0, 0).getTime();
    if (U.mod(t) >= 22 * 60 || t >= day) day += DAY;
    while (new Date(day).getDay() === 0) day += DAY; // sonntags keine Lieferung
    return day;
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
    const h = S.history.filter(d => d.guests > 0).slice(-7);
    if (!h.length) return null;
    let s = 0; for (const d of h) s += (d.usage && d.usage[k]) || 0;
    return s / h.length;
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
    u.getraenke = 1.9;
    return u;
  }
  function estGuestsPerDay() {
    const sumCurve = dayCurve().reduce((a, b) => a + b, 0) * 0.85;
    const l = loc();
    return Math.min(seatsTotal() * 5 / Math.max(0.3, 1 - typ().takeaway) / typ().stay, l.peak * typ().demand * sumCurve * l.seasons[new Date(S.time).getMonth()] * repMul() * 1.05);
  }
  function recommendTargets() {
    const upg = usagePerGuest(), est = estGuestsPerDay();
    const t = {};
    for (const k in GD.products) {
      const hist = avgUsage(k);
      const daily = hist !== null && S.history.length >= 3 && upg[k] ? Math.max(hist, (upg[k] || 0) * est * 0.5) : (upg[k] || 0) * est;
      const ig = P(k);
      const days = Math.min(ig.cool ? 2 : 4, shelfDays(k) * 0.6);
      if (daily > 0.0001) t[k] = roundQty(k, Math.max(daily * days * 1.15, ig.unit === 'Stk' ? 1 : 0.05));
    }
    return t;
  }
  function autoOrder() {
    if (!S.auto.on) return;
    const lines = [];
    for (const k in S.auto.target) {
      if (!P(k)) continue;
      const target = S.auto.target[k] || 0;
      const need = roundQty(k, target - stockQty(k) - pendingQty(k));
      if (need > (P(k).unit === 'Stk' ? 0 : 0.02)) {
        const r = orderStock(k, need, false);
        if (r.ok) lines.push(`${U.qty(k, need)} ${P(k).name}`);
      }
    }
    if (lines.length) log('stock', 'Automatische Nachbestellung: ' + lines.join(', '));
  }

  /* ================= Gästeablauf ================= */
  function chooseDish(cat, exclude) {
    const opts = activeRecipes().filter(r => r.cat === cat && !exclude.includes(r.id));
    if (!opts.length) return null;
    let tot = 0;
    const w = opts.map(r => { const v = Math.pow(expectedPrice(r) / r.price, 2.2) * (0.55 + recipeHarmony(r).score / 110); tot += v; return v; });
    let x = Math.random() * tot;
    for (let k = 0; k < opts.length; k++) { x -= w[k]; if (x <= 0) return opts[k]; }
    return opts[opts.length - 1];
  }
  function orderFor(g) {
    const mainCat = activeRecipes().some(r => r.cat === 'H') ? 'H' : 'V';
    for (let p = 0; p < g.size; p++) {
      const courses = [mainCat];
      if (Math.random() < typ().pV) courses.push('V');
      if (Math.random() < typ().pD) courses.push('D');
      for (const cat of courses) {
        const tried = [];
        let got = false;
        for (let tries = 0; tries < 12; tries++) {
          const r = chooseDish(cat, tried);
          if (r === null) break;
          if (canCook(r)) {
            const ing = recipeIng(r);
            let fresh = 0, n = 0;
            for (const k in ing) { fresh += consume(k, ing[k]); n++; }
            const sc = sauceCost(r);
            S.money -= sc; S.today.costs.ingredients = (S.today.costs.ingredients || 0) + sc;
            const harm = recipeHarmony(r).score;
            const q = U.clamp(38 + ctx.cookSkill * 0.33 + up('kueche') * 5 + (fresh / n) * 8 + (harm - 50) * 0.3 + prestige(r) * 1.2 + U.rnd(-6, 6) -
              (S.kq.length > ctx.cookSlots * 2.2 ? 9 : 0) - (S.dirty > 90 ? 5 : 0), 5, 100);
            S.kq.push({ gid: g.id, d: r.id, rem: recipeTime(r) * U.rnd(0.85, 1.15), q });
            g.items.push({ d: r.id, price: r.price, exp: expectedPrice(r) });
            S.today.dishes[r.id] = (S.today.dishes[r.id] || 0) + 1;
            got = true; break;
          }
          tried.push(r.id);
        }
        if (!got && cat === mainCat) g.stockout++;
      }
      // Getränke
      const want = Math.max(1, Math.round((Math.random() < 0.25 ? 1 : Math.random() < 0.7 ? 2 : 3) * typ().drinks * U.rnd(0.8, 1.2)));
      const have = Math.floor(stockQty('getraenke'));
      const n = Math.min(want, have);
      if (n > 0) consume('getraenke', n);
      g.drinks += n;
      if (n < want) g.noDrinks++;
    }
    if (g.stockout) S.today.stockouts += g.stockout;
  }

  function seatGroup(g) {
    g.state = 'seated'; g.stT = S.time;
    const seated = seatsUsed() + g.seats;
    const load = ctx.serviceCap > 0 ? Math.max(1, seated / ctx.serviceCap) : 6;
    g.timer = U.rnd(2, 5) * Math.pow(load, 1.5) * (ctx.serviceCap > 0 ? 1 : 1);
    g.service = U.clamp(35 + ctx.waiterSkill * 0.45 + 25 * Math.min(1, ctx.serviceCap / Math.max(1, seated)) -
      (ctx.waiters < 0.2 ? 45 : 0), 0, 100);
  }

  function rateGroup(g, angry) {
    let score;
    if (angry) score = U.rnd(0, 12);
    else {
      const foods = g.qs.length ? g.qs.reduce((a, b) => a + b, 0) / g.qs.length : 0;
      const wait = g.orderWait + g.foodWait;
      const waitScore = U.clamp(100 - Math.max(0, wait - 18) * 2.6, 0, 100);
      let exp = 0, act = 0;
      for (const it of g.items) { exp += it.exp; act += it.price; }
      exp += g.drinks * typ().drinkPrice * loc().priceTol; act += g.drinks * S.drinkPrice;
      const ratio = act > 0 ? exp / act : 1;
      const priceScore = U.clamp(70 + (ratio - 1) * 150, 0, 100);
      const amb = U.clamp(45 + up('ambiente') * 12 + (S.clean - 70) * 0.6 + (terraceActive() ? 5 : 0) -
        (isHot() && !up('klima') ? 15 : 0), 0, 100);
      score = 0.38 * foods + 0.27 * waitScore + 0.15 * g.service + 0.12 * priceScore + 0.08 * amb;
      score -= (g.stockout / g.size) * 30 + (g.noDrinks / g.size) * 8;
      if (S.type === 'fine' && up('ambiente') < 2) score -= 8 - up('ambiente') * 4; // Fine Dining verlangt Ambiente
      score = score / (diff().guestStrict * typ().strict) + U.rnd(-4, 4);
    }
    score = U.clamp(score, 0, 100);
    const val = U.clamp(1 + score / 22, 1, 5);
    S.today.ratingSum += val * g.size; S.today.ratingN += g.size;
    const reviewP = angry ? 0.8 : g.critic ? 1 : 0.42;
    if (Math.random() < reviewP) {
      const w = g.critic ? 0.25 : (S.location === 'dorf' ? 0.05 : 0.03);
      S.rep.value = U.clamp(S.rep.value + (val - S.rep.value) * w, 1, 5);
      S.rep.count++;
      const stars = U.clamp(Math.round(val + U.rnd(-0.3, 0.3)), 1, 5);
      const text = g.critic ? (stars >= 4 ? 'Kritik in der Zeitung: „Eine Empfehlung wert!“' : 'Kritik in der Zeitung: „Leider enttäuschend.“') : U.pick(GD.reviews[stars]);
      S.reviews.unshift({ t: S.time, stars, text, size: g.size });
      if (S.reviews.length > 60) S.reviews.length = 60;
      if (g.critic) {
        log(stars >= 4 ? 'good' : 'bad', `📰 Der Restaurantkritiker vergibt ${stars} von 5 Sternen.`);
        if (stars >= 4) addEffect({ kind: 'demand', value: 1.15, until: S.time + 21 * DAY, label: 'Gute Restaurantkritik' });
        else addEffect({ kind: 'demand', value: 0.88, until: S.time + 21 * DAY, label: 'Schlechte Restaurantkritik' });
      }
    }
    return score;
  }

  function pay(g, angry) {
    let food = 0;
    if (!angry) for (const it of g.items) food += it.price;
    const drinks = g.drinks * S.drinkPrice * (angry ? 1 : 1);
    const netFood = food / (1 + GD.vatFood), netDrinks = drinks / (1 + GD.vatDrinks);
    S.money += food + drinks;
    S.vatOwed += (food - netFood) + (drinks - netDrinks);
    // Kartenzahlung (ca. 60 % der Gäste, 1,4 % Gebühr) und Verbrauchsmaterial (Servietten, Reinigungsmittel …)
    const fees = (food + drinks) * 0.6 * 0.014 + g.size * 0.4;
    S.money -= fees; S.today.costs.other = (S.today.costs.other || 0) + fees;
    S.today.revFood += netFood; S.today.revDrinks += netDrinks;
    const score = rateGroup(g, angry);
    if (!angry) {
      S.today.guests += g.size;
      if (S.offline) S.offline.guests += g.size;
      const tip = (food + drinks) * (score > 72 ? 0.09 : score > 55 ? 0.06 : 0.02);
      S.today.tips += tip;
      S.today.waitSum += (g.orderWait + g.foodWait) * g.size; S.today.waitN += g.size;
    } else {
      S.today.angry += g.size;
    }
    S.dirty += g.size * (g.takeaway ? 0.3 : 3 * (typ().dishes ?? 1));
    S.clean = Math.max(0, S.clean - 0.045 * g.size * (g.takeaway ? 0.3 : 1));
  }

  function removeGroup(g) {
    S.groups = S.groups.filter(x => x !== g);
    if (S.kq.some(k => k.gid === g.id)) S.kq = S.kq.filter(k => k.gid !== g.id);
  }

  function spawnGroup(size, opts = {}) {
    const g = { id: U.id(), size, seats: seatsNeeded(size), state: 'wait', t0: S.time, stT: S.time, timer: 0,
                items: [], qs: [], stockout: 0, drinks: 0, noDrinks: 0, orderWait: 0, foodWait: 0, service: 50,
                critic: !!opts.critic, bus: !!opts.bus };
    if (!opts.bus && !opts.critic && Math.random() < typ().takeaway) { g.takeaway = true; g.size = Math.min(g.size, 2); g.seats = 0; }
    S.groups.push(g);
    return g;
  }

  function processGuests(t) {
    // Ankünfte
    if (acceptsGuests(t)) {
      const lambda = demandPerHour(t) / 60 / 2.6;
      const n = U.poisson(lambda);
      for (let k = 0; k < n; k++) spawnGroup(randomGroupSize());
    }
    const total = seatsTotal();
    for (const g of S.groups.slice()) {
      const dt = (S.time - g.stT) / MIN;
      switch (g.state) {
        case 'wait': {
          if (seatsUsed() + g.seats <= total) seatGroup(g);
          else if (dt >= (g.bus ? 25 : 8)) { S.today.lost += g.size; removeGroup(g); }
          break;
        }
        case 'seated': {
          if (dt >= g.timer) {
            g.orderWait = dt; g.state = 'ordered'; g.stT = S.time;
            orderFor(g);
            if (!g.items.length) { pay(g, false); removeGroup(g); }
          } else if (dt > 24 * typ().patience / diff().guestStrict) { pay(g, true); removeGroup(g); log('bad', `Eine Gruppe (${g.size} Pers.) ist gegangen – niemand hat die Bestellung aufgenommen.`); }
          break;
        }
        case 'ordered': {
          const left = S.kq.some(k => k.gid === g.id);
          if (!left) {
            g.foodWait = dt; g.state = 'eating'; g.stT = S.time;
            if (g.takeaway) { pay(g, false); removeGroup(g); break; }
            g.timer = (18 + g.items.length / g.size * 9 + U.rnd(0, 14) + (g.size > 3 ? 6 : 0)) * typ().stay;
          } else if (dt > 55 * typ().patience * (g.takeaway ? 0.6 : 1) / diff().guestStrict) {
            pay(g, true); removeGroup(g);
            log('bad', `Gäste (${g.size} Pers.) sind nach ${Math.round(dt)} Min. ohne Essen gegangen.`);
          }
          break;
        }
        case 'eating': {
          if (dt >= g.timer) {
            g.state = 'paying'; g.stT = S.time;
            const load = ctx.serviceCap > 0 ? Math.max(1, seatsUsed() / ctx.serviceCap) : 4;
            g.timer = U.rnd(2, 5) * load;
          }
          break;
        }
        case 'paying': {
          if (dt >= g.timer) { pay(g, false); removeGroup(g); }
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
      if (!isOpen(t) && !S.groups.length) S.clean = Math.min(100, S.clean + 0.35);
    }
    if (S.dirty > 30) S.clean = Math.max(0, S.clean - Math.min(0.12, 0.02 * S.dirty / 30));
  }

  /* ================= Kosten pro Minute ================= */
  function minuteCosts() {
    if (!ctx.staffTime) return;
    let w = 0;
    for (const s of S.staff) {
      const c = CONTRACTS[s.contract || 'vollzeit'];
      w += s.wage * (1 + c.share) * coverage(s) / 60;   // auch Kranke: Entgeltfortzahlung
    }
    S.money -= w; S.today.costs.wages = (S.today.costs.wages || 0) + w;
    const energy = (4.5 * typ().energy + seatsTotal() * 0.07 + (up('klima') && isHot() ? 3 : 0) + up('kueche') * 0.8) / 60;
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
    if (!S.forecast || !S.forecast.length) S.forecast = [genWeather(t), genWeather(t + DAY), genWeather(t + 2 * DAY)];
    while (S.forecast.length && S.forecast[0].date < S.dayKey) S.forecast.shift();
    if (!S.forecast.length || S.forecast[0].date !== S.dayKey) S.forecast.unshift(genWeather(t));
    while (S.forecast.length < 4) S.forecast.push(genWeather(t + S.forecast.length * DAY));
    S.weather = S.forecast[0];
    // Bewerber
    S.applicants = S.applicants.filter(a => a.expires > t);
    const emp = typeof Marketing !== 'undefined' ? Marketing.employerScore(S) : 45;
    const add = U.poisson(0.45 + emp / 45);
    for (let i = 0; i < add && S.applicants.length < 10; i++) S.applicants.push(genApplicant());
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
    const hk = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (GD.holidays[hk]) log('info', `📅 Heute ist ${GD.holidays[hk].name}.`);
    if (typeof Events !== 'undefined') Events.daily(S, t, api);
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
    // Historie
    let costs = 0; for (const k in T.costs) if (k !== 'invest') costs += T.costs[k];
    S.history.push({ date: T.date, guests: T.guests, lost: T.lost, angry: T.angry, rev: T.revFood + T.revDrinks,
                     revFood: T.revFood, revDrinks: T.revDrinks, costs, costMap: { ...T.costs },
                     rating: T.ratingN ? T.ratingSum / T.ratingN : null, wait: T.waitN ? T.waitSum / T.waitN : null,
                     usage: T.usage, waste: T.waste, money: S.money, rep: S.rep.value, dishes: { ...T.dishes } });
    if (S.history.length > 400) S.history.shift();
    if (S.offline) S.offline.days++;
    // Insolvenz
    if (S.money < -15000) {
      S.bankruptDays = (S.bankruptDays || 0) + 1;
      log('bad', `⚠️ Kontostand unter dem Kreditrahmen von −15.000 €! (Tag ${S.bankruptDays} von 3)`);
      if (S.bankruptDays >= 3) S.over = { reason: 'Insolvenz: Die Bank hat den Kreditrahmen gekündigt.', t: S.time };
    } else S.bankruptDays = 0;
  }

  function staffDaily() {
    const T = S.today, wh = weeklyHours();
    const guestsPerStaff = T.guests / Math.max(1, S.staff.filter(s => !isSick(s, S.time)).length);
    const tipShare = S.staff.length ? T.tips / S.staff.length : 0;
    for (const s of S.staff.slice()) {
      const mw = marketWage(s.role, s.skill);
      let target = 68 + (s.wage / mw - 1) * 90 + (S.rep.value - 3) * 6 + Math.min(8, tipShare / 6);
      if (S.overtime) target -= 12;
      if (guestsPerStaff > 45) target -= (guestsPerStaff - 45) * 0.5;
      if (isHot() && !up('klima')) target -= 6;
      if (s.bonusUntil && s.bonusUntil > S.time) target += 10;
      target = U.clamp(target, 5, 100);
      s.mot = U.clamp(s.mot + (target - s.mot) * 0.12 + U.rnd(-2, 2), 0, 100);
      if (!isSick(s, S.time) && wh > 0) s.skill = Math.min(100, s.skill + 0.12 * (1 - s.skill / 105));
      s.days = (s.days || 0) + 1;
      // Krankheit
      const pSick = 0.009 + (S.overtime ? 0.008 : 0) + (s.mot < 40 ? 0.008 : 0) + ([11, 0, 1].includes(new Date(S.time).getMonth()) ? 0.006 : 0);
      if (!isSick(s, S.time) && Math.random() < pSick * diff().eventMul) {
        const days = U.rint(1, 6);
        s.sickUntil = S.time + days * DAY;
        log('bad', `🤒 ${s.name} (${GD.roles[s.role].name}) ist für ${days} Tag${days > 1 ? 'e' : ''} krankgeschrieben.`);
      }
      // Kündigung
      if (s.mot < 28 && Math.random() < 0.05) {
        S.staff = S.staff.filter(x => x !== s);
        log('bad', `🚪 ${s.name} hat gekündigt – zu unzufrieden (Motivation ${Math.round(s.mot)} %).`);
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
      log('stock', `🗑️ Verdorben und entsorgt: ${names.join(', ')} (Warenwert ${U.eur(wasted)}).`);
    }
    if (typeof Events !== 'undefined') Events.hourly(S, t, api);
    if (typeof Marketing !== 'undefined') Marketing.hourly(S, t, api);
  }

  function deliveries(t) {
    const due = S.orders.filter(o => o.arrive <= t);
    if (!due.length) return;
    if (hasEffect('deliveryDelay')) {
      for (const o of due) if (!o.express) o.arrive = t + U.rint(3, 9) * HOUR;
      const exp = due.filter(o => o.express);
      if (exp.length === 0) return;
    }
    const arrived = S.orders.filter(o => o.arrive <= t);
    S.orders = S.orders.filter(o => o.arrive > t);
    const lines = [];
    for (const o of arrived) { if (!P(o.key)) continue; addStock(o.key, o.qty, t); lines.push(`${U.qty(o.key, o.qty)} ${P(o.key).name}`); }
    log('stock', '🚚 Lieferung eingetroffen: ' + lines.join(', '));
  }

  /* ================= Haupt-Tick ================= */
  function tickMinute() {
    const t = S.time;
    if (S.dayKey !== U.dkey(t)) { endDay(); startDay(t); }
    const m = U.mod(t);
    if (m % 60 === 0) hourly(t);
    deliveries(t);
    if (m === 21 * 60) autoOrder();
    if (m === 3 * 60 && S.services.reinigung) S.clean = 100;
    for (const p of S.pending.slice()) if (p.deadline && p.deadline <= t) Events.resolve(S, p.id, null, api);
    ctx = computeCtx(t);
    minuteCosts();
    processGuests(t);
    processKitchen();
    processCleaning(t);
    // Spitzenwerte
    const used = seatsUsed();
    if (used > (S.today.peakSeats || 0)) S.today.peakSeats = used;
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
    const guests = S.offline.guests;
    const res = { minutes: Math.round(ms / MIN), capped: realMs > max, money: S.money - S.offline.money,
                  rep: S.rep.value - S.offline.rep, events: S.offline.events.slice(0, 40), guests: Math.max(0, guests) };
    delete S.offline;
    return res;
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
      weather: null, forecast: null, closedDay: null, flags: {},
      tutorial: { step: 0 }, offlineOn: true
    };
    // alle Gerichte aktiv
    S.recipes = starterRecipes();
    for (let i = 0; i < 10; i++) S.applicants.push(genApplicant(i < 4 ? 'koch' : i < 8 ? 'kellner' : 'spueler'));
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
    log('good', `🎉 ${S.name} ist gegründet! Stelle Personal ein, prüfe Speisekarte und Öffnungszeiten.`);
    log('info', 'Tipp: Du brauchst mindestens eine Köchin/einen Koch und eine Servicekraft, sonst kann niemand bedient werden.');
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
  function migrate() {
    if (!S.type) S.type = 'restaurant';
    if (S.recipes) for (const r of S.recipes) {
      if (!GD.sauces[r.sauce]) r.sauce = 'rahm';
      r.extras = (r.extras || []).filter(e => GD.products[e]);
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
      + (c.days < 14 ? 0.008 : 0);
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
      a.contract = contract || a.contract || 'vollzeit';
      a.hired = S.time; a.days = 0; delete a.expires;
      S.staff.push(a);
      log('good', `🤝 ${a.name} ist jetzt als ${GD.roles[a.role].name} (${CONTRACTS[a.contract].name}) im Team.`);
    },
    fire(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      const pay = s.wage * staffHours(s) * 2 * (1 + CONTRACTS[s.contract].share);
      money(-pay, 'wages', `Kündigung ${s.name}: Lohn für 2 Wochen Kündigungsfrist`);
      S.staff = S.staff.filter(x => x !== s);
      S.staff.forEach(o => o.mot = Math.max(0, o.mot - 4));
      log('info', `${s.name} wurde gekündigt (Restlohn ${U.eur(pay)}).`);
    },
    setWage(id, wage) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      wage = Math.max(GD.minWage, Math.round(wage * 10) / 10);
      if (wage > s.wage) s.mot = Math.min(100, s.mot + (wage - s.wage) * 6);
      else if (wage < s.wage) s.mot = Math.max(0, s.mot - (s.wage - wage) * 15);
      s.wage = wage;
    },
    setContract(id, c) { const s = S.staff.find(x => x.id === id); if (s && CONTRACTS[c]) s.contract = c; },
    bonus(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return;
      money(-200, 'wages', `Prämie für ${s.name}`);
      s.mot = Math.min(100, s.mot + 14); s.bonusUntil = S.time + 14 * DAY;
    },
    train(id) {
      const s = S.staff.find(x => x.id === id); if (!s) return { ok: false };
      if (s.trainedUntil && s.trainedUntil > S.time) return { ok: false, msg: 'Schulung erst in ein paar Tagen wieder möglich.' };
      const cost = s.role === 'koch' ? 650 : 400;
      money(-cost, 'other', `Schulung für ${s.name}`);
      s.skill = Math.min(100, s.skill + 9 * (1 - s.skill / 115));
      s.trainedUntil = S.time + 30 * DAY;
      s.mot = Math.min(100, s.mot + 5);
      return { ok: true };
    },
    setOvertime(v) { S.overtime = !!v; },
    setHours(day, cfg) { S.hours[day] = { ...S.hours[day], ...cfg }; },
    closeToday(v) { S.closedDay = v ? U.dkey(S.time) : null; },
    toggleDish(id, on) {
      const r = recipe(id); if (!r) return { ok: false };
      if (on && !r.on && activeRecipes().length >= GD.maxOnMenu) return { ok: false, msg: `Maximal ${GD.maxOnMenu} Gerichte gleichzeitig auf der Karte.` };
      r.on = !!on; return { ok: true };
    },
    setPrice(id, p) { const r = recipe(id); if (r) r.price = U.clamp(Math.round(p * 10) / 10, 0.5, 499); },
    saveRecipe(o) {
      const name = String(o.name || '').trim().slice(0, 50);
      if (!name) return { ok: false, msg: 'Bitte gib dem Rezept einen Namen.' };
      if (!['H', 'V', 'D'].includes(o.cat)) return { ok: false, msg: 'Bitte eine Kategorie wählen.' };
      if (!o.main || !P(o.main) || !P(o.main).por.m) return { ok: false, msg: 'Bitte einen Hauptbestandteil wählen.' };
      if (!o.side || !P(o.side) || !P(o.side).por.s) return { ok: false, msg: 'Bitte eine Beilage wählen.' };
      if (!GD.sauces[o.sauce]) return { ok: false, msg: 'Bitte eine Sauce wählen.' };
      const extras = (o.extras || []).filter(e => P(e) && P(e).por.x).slice(0, 3);
      let r = o.id && recipe(o.id);
      if (!r) {
        if (S.recipes.length >= GD.maxRecipes) return { ok: false, msg: `Maximal ${GD.maxRecipes} Rezepte. Lösche zuerst eines.` };
        r = { id: U.id(), on: activeRecipes().length < GD.maxOnMenu, price: 0 };
        S.recipes.push(r);
        Object.assign(r, { name, cat: o.cat, main: o.main, side: o.side, sauce: o.sauce, extras });
        r.price = nicePrice(expectedPrice(r));
        log('good', `📝 Neues Rezept „${name}“ erstellt${r.on ? ' und auf die Karte gesetzt' : ''}.`);
      } else {
        Object.assign(r, { name, cat: o.cat, main: o.main, side: o.side, sauce: o.sauce, extras });
      }
      return { ok: true, id: r.id };
    },
    deleteRecipe(id) { S.recipes = S.recipes.filter(r => r.id !== id); },
    setDrinkPrice(p) { S.drinkPrice = U.clamp(Math.round(p * 10) / 10, 0.5, 20); },
    order(k, q, express) { return orderStock(k, q, express); },
    setAuto(on) { S.auto.on = !!on; },
    setTarget(k, v) { S.auto.target[k] = Math.max(0, Math.round(v)); },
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
      log('good', `🔨 ${def.name} auf Stufe ${lvl + 1} ausgebaut.`);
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
      log('money', `🏦 Kredit über ${U.eur(o.amount, 0)} aufgenommen. Rate: ${U.eur(o.monthly)} / Monat.`);
      return { ok: true };
    },
    repay(i) {
      const ln = S.loans[i]; if (!ln) return { ok: false };
      const fee = ln.rest * 0.01;
      if (S.money < ln.rest + fee) return { ok: false, msg: 'Nicht genug Guthaben für die Sondertilgung.' };
      money(-(ln.rest + fee), 'loans', `Kredit vollständig getilgt (inkl. 1 % Vorfälligkeitsentschädigung)`);
      S.loans.splice(i, 1);
      return { ok: true };
    },
    setSpeed() { S.speed = 1; }
  };

  /* ================= API für Ereignisse & UI ================= */
  const api = {
    log, money, addEffect, effectMul, hasEffect, spawnGroup, randomGroupSize, stockQty, ingPrice, isOpen, acceptsGuests,
    up, loc, diff, theme, recipe, seatsTotal, seatsUsed, computeCtx: t => computeCtx(t), get ctx() { return ctx; },
    get silent() { return silent; }, weeklyHours, isSick, genApplicant, terraceActive, isHot
  };

  return {
    get S() { return S; }, set S(v) { S = v; },
    newGame, advance, catchUp, actions, api, migrate,
    on: fn => listeners.push(fn),
    info: {
      windowsFor, isOpen, acceptsGuests, nextChange, weeklyHours, coverage, staffHours, isSick, seatsTotal, seatsUsed,
      demandPerHour, expectedPrice, recipeIng, recipeCost, recipeTime, recipeHarmony, sauceCost, prestige, inSeason, activeRecipes, recipe, roundQty, stockQty, pendingQty, capacity, usedCapacity, ingPrice, shelfDays, avgUsage,
      recommendTargets, usagePerGuest, capacityKg: capacity, estGuestsPerDay, marketWage, terraceActive, weatherMul, priceDemandMul,
      repMul, marketingMul, noveltyMul, effectMul, canCook, CONTRACTS, WEATHER_NAMES, nextDelivery, pendingCool,
      ctx: () => ctx || computeCtx(S.time), isHot, theme, loc, diff, typ, curve: dayCurve, creditLimit, loanOffer
    }
  };
})();
