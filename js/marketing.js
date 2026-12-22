/* =========================================================
   Restaurant Tycoon – Werbung
   Social Media, Zeitungsanzeigen, Stände auf Festen und die
   daraus folgende Arbeitgeberattraktivität.
   ========================================================= */
'use strict';

const Marketing = (() => {
  const { DAY, HOUR } = U;

  /* ---------------- Grundlagen ---------------- */
  function ensure(S) {
    S.ads = S.ads || [];
    S.fairs = S.fairs || [];
    S.fairLog = S.fairLog || [];
    if (S.social === undefined) S.social = null;
  }
  const popBase = S => GD.population[S.location];
  function popNow(S) {
    const p = popBase(S);
    return S.location === 'kueste' ? p * GD.locations.kueste.seasons[new Date(S.time).getMonth()] : p;
  }
  const followerCap = S => popBase(S) * (S.location === 'kueste' ? 0.5 : 0.35);
  const midnight = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const dayDiff = (a, b) => Math.round((midnight(a) - midnight(b)) / DAY);
  const decay = (a, t) => U.clamp(1 - (t - a.start) / (a.until - a.start), 0, 1);

  /* ---------------- Social Media ---------------- */
  function postQuality(S) {
    const up = k => S.upgrades[k] || 0;
    return U.clamp(38 + (S.rep.value - 3) * 9 + up('ambiente') * 4 + up('kueche') * 2 +
      (S.social.agency ? 22 : 0) + U.rnd(-12, 12), 5, 100);
  }
  const fatigue = ppw => ppw <= 7 ? 1 : Math.pow(7 / ppw, 0.6);
  function engagement(S) {
    const P = (S.social && S.social.posts || []).slice(0, 8);
    if (!P.length) return 0.03;
    return P.reduce((a, p) => a + p.eng, 0) / P.length;
  }
  function sums7(S) {
    const sm = S.social; if (!sm) return { org: 0, paid: 0, spend: 0 };
    const h = sm.hist.slice(-6);
    return {
      org: h.reduce((a, x) => a + x.org, 0) + sm.todayOrg,
      paid: h.reduce((a, x) => a + x.paid, 0) + sm.todayPaid,
      spend: h.reduce((a, x) => a + x.spend, 0) + sm.todaySpend
    };
  }
  function socialBoost(S) {
    const sm = S.social; if (!sm) return 0;
    const s7 = sums7(S);
    const pop = GD.targetPop[S.location] * (S.location === 'kueste' ? GD.locations.kueste.seasons[new Date(S.time).getMonth()] : 1);
    const engF = U.clamp(engagement(S) / 0.045, 0.5, 1.4);
    return 0.2 * Math.sqrt(sm.followers / followerCap(S)) * engF +
           0.12 * (1 - Math.exp(-s7.paid / pop / 4)) +
           0.05 * (1 - Math.exp(-s7.org / pop / 2));
  }
  function doPost(S, A) {
    const sm = S.social;
    const q = postQuality(S), qf = q / 60, fat = fatigue(sm.ppw);
    const scale = Math.sqrt(popBase(S) / 80000);
    const free = 1 - sm.followers / followerCap(S);
    let reach = sm.followers * U.rnd(0.08, 0.18) * qf * fat + 420 * scale * qf * fat * U.rnd(0.6, 1.4);
    let viral = false;
    if (Math.random() < 0.012 * Math.max(0, (q - 55) / 30)) { viral = true; reach *= U.rnd(8, 25); }
    const gain = Math.max(0, (reach - sm.followers * 0.13) * 0.03 * qf * Math.max(0, free));
    sm.followers = Math.min(followerCap(S), sm.followers + gain);
    const eng = U.clamp(0.045 * qf * fat * U.rnd(0.8, 1.2) * (viral ? 1.8 : 1), 0.004, 0.2);
    const post = { t: S.time, type: U.pick(GD.social.postTypes), reach: Math.round(reach), likes: Math.round(reach * eng), eng, q: Math.round(q), viral, gain: Math.round(gain) };
    sm.posts.unshift(post); if (sm.posts.length > 12) sm.posts.length = 12;
    sm.todayOrg += reach; sm.postCount++;
    if (viral) A.log('good', `🚀 Dein Post „${post.type}“ geht viral: ${U.num(reach, 0)} Menschen erreicht, +${U.num(gain, 0)} Follower!`);
    if (S.rep.value < 2.5 && Math.random() < 0.02) {
      sm.followers *= 0.94;
      A.addEffect({ kind: 'demand', value: 0.93, until: S.time + 7 * DAY, label: 'Shitstorm in den Kommentaren' });
      A.log('bad', '💬 Unter deinem letzten Post sammeln sich wütende Kommentare über schlechte Erfahrungen – ein kleiner Shitstorm.');
    }
  }
  function socialDaily(S, A) {
    const sm = S.social; if (!sm) return;
    sm.hist.push({ d: U.dkey(S.time - HOUR), f: Math.round(sm.followers), org: sm.todayOrg, paid: sm.todayPaid, spend: sm.todaySpend });
    if (sm.hist.length > 120) sm.hist.shift();
    sm.todayOrg = 0; sm.todayPaid = 0; sm.todaySpend = 0;
    // Agentur & Werbebudget (Tagesanteil)
    if (sm.agency) { A.money(-GD.social.agency / 30, 'marketing', null, false); sm.todaySpend += GD.social.agency / 30; }
    const spend = sm.budget / 7;
    if (spend > 0 && S.money - spend > -15000) {
      A.money(-spend, 'marketing', null, false);
      sm.todaySpend += spend;
      const impressions = spend / GD.social.cpm[S.location] * 1000;
      const q = postQuality(S);
      const free = Math.max(0, 1 - sm.followers / followerCap(S));
      // Sättigung: wer die Anzeige schon zigmal gesehen hat, folgt nicht mehr
      const freq = impressions / Math.max(1, popNow(S));
      const eff = impressions * Math.exp(-freq * 0.8);
      sm.followers = Math.min(followerCap(S), sm.followers + eff * 0.0022 * (q / 60) * free);
      sm.todayPaid += impressions;
    }
    if (sm.todaySpend > 0.5) S.ledger.unshift({ t: S.time, text: 'Social Media (Werbebudget/Agentur, Tagesanteil)', amount: -sm.todaySpend });
    // Follower verlieren das Interesse, wenn nichts kommt
    const recent = sm.posts.filter(p => S.time - p.t < 7 * DAY).length;
    sm.followers *= recent ? 0.9995 : 0.996;
  }

  /* ---------------- Zeitung ---------------- */
  function newsPrice(S, f) { return Math.round(f.price * GD.newspaper.priceMul[S.location] / 10) * 10; }
  function newsFatigue(S) {
    const n = S.ads.filter(a => a.kind === 'news' && !a.job && S.time - a.start < 21 * DAY).length;
    return Math.pow(0.7, n);
  }

  /* ---------------- Feste & Stände ---------------- */
  function generateFairs(S) {
    const defs = GD.fairs[S.location];
    const today = midnight(S.time);
    let d = Math.max(S.fairGen || today, today);
    const until = today + 62 * DAY;
    while (d <= until) {
      const dt = new Date(d);
      for (const f of defs) {
        if (!f.months.includes(dt.getMonth())) continue;
        const startDay = f.days === 1 ? 6 : 5; // eintägige Feste samstags, sonst ab Freitag
        if (dt.getDay() !== startDay) continue;
        if (/Weihnacht|Winterzauber/.test(f.name) &&
            ((dt.getMonth() === 11 && dt.getDate() + f.days > 23) || (dt.getMonth() === 10 && dt.getDate() < 21))) continue;
        const gap = (f.gap || 25) * DAY;
        if (S.fairs.some(x => x.name === f.name && Math.abs(x.startT - d) < gap)) continue;
        if (Math.random() < f.perMonth / 4.3) {
          S.fairs.push({ id: U.id(), name: f.name, icon: f.icon, startT: d, days: f.days,
                         visitors: Math.round(f.visitors * U.rnd(0.85, 1.2) / 100) * 100, comp: f.comp,
                         premium: Math.random() < 0.7, stand: null, res: null });
        }
      }
      d = midnight(d + DAY + 3 * HOUR);
    }
    S.fairGen = until;
    S.fairs.sort((a, b) => a.startT - b.startT);
  }
  function fairFee(f, tier) {
    const T = GD.stands[tier];
    return Math.round(T.base * Math.pow(f.visitors / 10000, 0.6) * Math.pow(f.days, 0.7) / 10) * 10;
  }
  function fairActive(S, f) { const i = dayDiff(S.time, f.startT); return i >= 0 && i < f.days; }
  function standPrice(S) {
    const mains = (S.recipes || []).filter(r => r.on && r.cat === 'H');
    const avg = mains.length ? mains.reduce((a, r) => a + r.price, 0) / mains.length : 12;
    return Math.max(5, Math.round(avg * 0.55 * 2) / 2);
  }
  function weatherFactor(S, f) {
    const w = S.weather; if (!w) return 1;
    const winter = /Weihnacht|Winter/.test(f.name);
    let m = { sonnig: 1.15, heiter: 1.08, bewoelkt: 1, regen: 0.55, gewitter: 0.4, schnee: winter ? 1.05 : 0.6, sturm: 0.3 }[w.cond] || 1;
    if (!winter && w.temp < 8) m *= 0.8;
    return m;
  }
  function runStand(S, f, A) {
    const T = GD.stands[f.stand];
    const wf = weatherFactor(S, f);
    const share = T.attention / (T.attention + f.comp);
    const repF = 0.8 + 0.1 * (S.rep.value - 3);
    const visitors = f.visitors * U.rnd(0.85, 1.15) * wf;
    const sold = Math.min(T.cap, Math.round(visitors * share * 0.28 * repF));
    const price = standPrice(S);
    const gross = sold * price, net = gross / (1 + GD.vatFood);
    S.money += gross; S.vatOwed += gross - net; S.today.revFood += net;
    const ing = net * 0.33;
    const helpers = T.staff * 10 * Math.max(GD.minWage, 14.5) * 1.3;
    A.money(-ing, 'ingredients', `Ware für Stand (${f.name})`);
    A.money(-helpers, 'wages', `Aushilfen am Stand (${f.name})`);
    S.ledger.unshift({ t: S.time, text: `Standverkauf ${f.name} (netto)`, amount: net });
    f.res = f.res || { sold: 0, net: 0, cost: 0, noticed: 0 };
    f.res.sold += sold; f.res.net += net; f.res.cost += ing + helpers;
    f.res.noticed += visitors * Math.min(1, share * 2.5);
    A.log('money', `${f.icon} Stand auf dem ${f.name}: ${sold} Portionen à ${U.eur(price)} verkauft (Umsatz netto ${U.eur(net, 0)}, Ware & Aushilfen ${U.eur(ing + helpers, 0)}).`);
  }
  function finishFair(S, f, A) {
    const T = GD.stands[f.stand], r = f.res; if (!r) return;
    const boost = 0.25 * (1 - Math.exp(-r.noticed / popBase(S)));
    S.ads.push({ kind: 'fair', label: `Bekanntheit durch Stand (${f.name})`, boost, emp: 3 + T.attention * 1.2,
                 start: S.time, until: S.time + 21 * DAY, empUntil: S.time + 45 * DAY });
    let gain = 0;
    if (S.social) {
      gain = r.noticed * 0.015 * Math.max(0, 1 - S.social.followers / followerCap(S));
      S.social.followers += gain;
    }
    const profit = r.net - r.cost - f.fee;
    S.fairLog.unshift({ name: f.name, icon: f.icon, t: f.startT, stand: f.stand, sold: r.sold, profit, boost, gain: Math.round(gain) });
    if (S.fairLog.length > 20) S.fairLog.length = 20;
    A.log(profit >= 0 ? 'good' : 'info', `${f.icon} ${f.name} vorbei: ${r.sold} Portionen, Ergebnis inkl. Standgebühr ${U.eur(profit, 0)}. ` +
      `Etwa ${U.num(r.noticed, 0)} Leute haben deinen Stand bemerkt → +${U.num(boost * 100, 1)} % Gäste in den nächsten Wochen${gain >= 1 ? `, +${U.num(gain, 0)} Follower` : ''}.`);
  }

  /* ---------------- Tages- & Stundenablauf ---------------- */
  function daily(S, t, A) {
    ensure(S);
    socialDaily(S, A);
    generateFairs(S);
    S.ads = S.ads.filter(a => (a.empUntil || a.until) > t);
    // Feste in der Nähe bringen auch dem Restaurant Laufkundschaft
    for (const f of S.fairs) {
      if (!fairActive(S, f)) continue;
      const add = Math.min(0.2, f.visitors / popBase(S) * 0.25);
      A.addEffect({ kind: 'demand', value: 1 + add, until: midnight(t) + DAY, label: `${f.name} – mehr Leute unterwegs` });
      if (dayDiff(t, f.startT) === 0) A.log('info', `${f.icon} Heute beginnt das ${f.name} (${f.days} Tag${f.days > 1 ? 'e' : ''}, ca. ${U.num(f.visitors)} Besucher/Tag).`);
    }
    S.fairs = S.fairs.filter(f => f.startT + (f.days + 1) * DAY > t);
  }
  function hourly(S, t, A) {
    ensure(S);
    const h = new Date(t).getHours();
    if (S.social && h >= 9 && h <= 21 && Math.random() < S.social.ppw / (7 * 13)) doPost(S, A);
    if (h === 20) for (const f of S.fairs) {
      if (!f.stand || !fairActive(S, f)) continue;
      const key = U.dkey(t);
      if (f.lastRun === key) continue;
      f.lastRun = key;
      runStand(S, f, A);
      if (dayDiff(t, f.startT) === f.days - 1) finishFair(S, f, A);
    }
  }

  /* ---------------- Wirkung ---------------- */
  function parts(S) {
    ensure(S);
    const t = S.time;
    let news = 0, fair = 0;
    for (const a of S.ads) {
      if (a.until <= t) continue;
      if (a.kind === 'news') news += a.boost * decay(a, t);
      if (a.kind === 'fair') fair += a.boost * decay(a, t);
    }
    const social = socialBoost(S);
    return { social, news, fair, total: Math.min(0.8, social + news + fair) };
  }
  function boost(S) { return parts(S).total; }

  function employerParts(S) {
    ensure(S);
    const up = k => S.upgrades[k] || 0;
    const t = S.time;
    let wage = 0;
    if (S.staff.length) {
      wage = S.staff.reduce((a, s) => a + s.wage / (s.azubi ? GD.azubi.wage : Engine.info.marketWage(s.role, s.skill)) - 1, 0) / S.staff.length * 120;
    }
    let ads = 0;
    for (const a of S.ads) if (a.emp) { const end = a.empUntil || a.until; if (end > t) ads += a.emp * U.clamp(1 - (t - a.start) / (end - a.start), 0, 1); }
    const P = {
      Basis: 35,
      Ruf: (S.rep.value - 3) * 10,
      Bezahlung: U.clamp(wage, -15, 15),
      'Social Media': S.social ? Math.min(18, Math.sqrt(S.social.followers) * 0.25) : 0,
      'Anzeigen & Stände': Math.min(20, ads),
      Arbeitsplatz: up('ambiente') * 1.5 + up('klima') * 2 + up('kueche') * 1.5 + up('spuelmaschine') + (up('website') ? 3 : 0),
      Überstunden: S.overtime ? -8 : 0
    };
    return P;
  }
  function employerScore(S) {
    let v = 0; const P = employerParts(S); for (const k in P) v += P[k];
    return U.clamp(v, 0, 100);
  }

  /* ---------------- Aktionen ---------------- */
  const actions = {
    createSocial(handle) {
      const S = Engine.S; ensure(S);
      handle = String(handle || '').trim().replace(/^@/, '').replace(/\s+/g, '').slice(0, 30);
      if (!handle) return { ok: false, msg: 'Bitte einen Account-Namen eingeben.' };
      S.social = { handle, created: S.time, followers: 25 + Math.round(Math.random() * 30), ppw: 3, budget: 0, agency: false,
                   posts: [], hist: [], todayOrg: 0, todayPaid: 0, todaySpend: 0, postCount: 0 };
      Engine.api.log('good', `📱 Social-Media-Account @${handle} erstellt. Freunde und Familie folgen als Erste.`);
      return { ok: true };
    },
    setPosts(n) { const sm = Engine.S.social; if (sm) sm.ppw = U.clamp(Math.round(n), 0, 21); },
    setBudget(b) { const sm = Engine.S.social; if (sm) sm.budget = U.clamp(Math.round(b / 10) * 10, 0, 5000); },
    setAgency(on) {
      const sm = Engine.S.social; if (!sm) return;
      sm.agency = !!on;
      Engine.api.log('info', on ? '🧑‍💻 Eine Social-Media-Agentur kümmert sich jetzt um deine Beiträge (750 €/Monat).' : 'Agentur gekündigt – du postest wieder selbst.');
    },
    postNow() {
      const S = Engine.S; if (!S.social) return { ok: false };
      if (S.social.posts[0] && S.time - S.social.posts[0].t < 2 * HOUR) return { ok: false, msg: 'Zu viele Posts hintereinander wirken aufdringlich – warte etwas.' };
      doPost(S, Engine.api); return { ok: true };
    },
    news(k) {
      const S = Engine.S; ensure(S);
      const f = GD.newspaper.formats.find(x => x.k === k); if (!f) return { ok: false };
      if (S.ads.some(a => a.kind === 'news' && a.fmt === k && S.time - a.start < 2 * DAY)) return { ok: false, msg: 'Diese Anzeige ist gerade erst erschienen.' };
      const price = newsPrice(S, f);
      if (S.money - price < -15000) return { ok: false, msg: 'Nicht genug Geld.' };
      Engine.api.money(-price, 'marketing', `Zeitung: ${f.name} im ${GD.newspaper.names[S.location]}`);
      const boost = f.boost * GD.newspaper.reachMul[S.location] * newsFatigue(S);
      S.ads.push({ kind: 'news', fmt: k, job: !!f.job, label: `${f.name} (${GD.newspaper.names[S.location]})`, boost, emp: f.emp,
                   start: S.time, until: S.time + f.days * DAY });
      if (f.job) {
        const n = U.rint(2, 4);
        for (let i = 0; i < n; i++) S.applicants.push(Engine.api.genApplicant());
        Engine.api.log('good', `📰 Stellenanzeige erschienen – ${n} neue Bewerbungen sind eingegangen.`);
      } else Engine.api.log('good', `📰 ${f.name} im ${GD.newspaper.names[S.location]} geschaltet.`);
      return { ok: true };
    },
    book(id, tier) {
      const S = Engine.S; ensure(S);
      const f = S.fairs.find(x => x.id === id); const T = GD.stands[tier];
      if (!f || !T) return { ok: false };
      if (f.stand) return { ok: false, msg: 'Hier hast du bereits einen Stand.' };
      if (midnight(S.time) >= f.startT) return { ok: false, msg: 'Anmeldeschluss verpasst – das Fest hat schon begonnen.' };
      if (tier === 'premium' && !f.premium) return { ok: false, msg: 'Die Premium-Plätze sind bereits vergeben.' };
      const fee = fairFee(f, tier);
      if (S.money - fee < -15000) return { ok: false, msg: 'Nicht genug Geld.' };
      Engine.api.money(-fee, 'marketing', `Standgebühr ${T.name} – ${f.name}`);
      f.stand = tier; f.fee = fee;
      Engine.api.log('good', `${f.icon} ${T.name} auf dem ${f.name} gebucht (${U.eur(fee, 0)}). ${T.staff} Aushilfe${T.staff > 1 ? 'n' : ''} werden für die Festtage eingestellt.`);
      return { ok: true };
    }
  };

  return {
    ensure, daily, hourly, boost, parts, employerScore, employerParts, actions,
    info: { sums7, engagement, followerCap, popNow, popBase, fairFee, fairActive, standPrice, newsPrice, newsFatigue, fatigue, midnight, dayDiff }
  };
})();
