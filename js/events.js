/* =========================================================
   Restaurant Tycoon – Ereignisse
   daily(): einmal pro Tag (bei Tageswechsel)
   hourly(): jede volle Stunde
   Entscheidungen landen in S.pending; die Zeit läuft weiter.
   Ohne Antwort gilt nach Ablauf der Frist der Vorschlag (def).
   ========================================================= */
'use strict';

const Events = (() => {
  const { DAY, HOUR } = U;

  const endOfDay = t => U.day0(t, 1);
  function atHour(t, h, dayOffset = 0) {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOffset, h, 0, 0).getTime();
  }
  // Neue Alltagsgeschichten sind im Spielstand verpackt: Eine ältere Version, die sie nicht kennt, legt sie dann folgenlos ab, statt stehen zu bleiben
  const KNOWN = ['fridge', 'deal', 'group', 'raise', 'blogger', 'vacreq', 'noise'];
  const kind = p => (p.data && p.data.st) || p.ev;
  function ask(S, ev, title, text, choices, def, data, hours = 8) {
    const old = KNOWN.includes(ev);
    S.pending.push({ id: U.id(), ev: old ? ev : 'raise', title, text, choices, def, data: old ? data || {} : { st: ev, d: data || {} }, deadline: S.time + hours * HOUR });
    if (S.flags) (S.flags.seen = S.flags.seen || {})[ev] = S.time;
  }
  /** Anfrage einer Gruppe: nur an Tagen, an denen geöffnet ist, und nur so groß, wie Plätze da sind */
  function groupOffer(S, t, A, o) {
    const max = Math.floor(A.seatsTotal() * 0.85); if (max < o.min * 0.7) return;
    const size = Math.min(max, U.rint(o.min, o.max)), days = [];
    for (let n = o.from; n <= o.to; n++) for (const h of o.hours) {
      const tt = atHour(t, h, n), W = A.windowsFor(new Date(tt).getDay());
      if (W.some(w => w[0] <= h * 60 && w[1] >= h * 60 + 90) && !(S.scheduled || []).some(g => Math.abs(g.t - tt) < 5 * HOUR)) days.push(tt);
    }
    if (!days.length) return;
    const tt = U.pick(days), hh = new Date(tt).getHours();
    ask(S, 'group', o.title, o.text(size, `${fmtDate(tt)} um ${hh}:00 Uhr`), [{ k: 'ja', label: 'Zusagen' }, { k: 'nein', label: 'Absagen' }], 'ja', { size, t: tt, label: o.label, deposit: (o.deposit || 0) * size, flat: o.flat || 0, solo: !!o.solo });
  }
  const neg = (S, p) => p * GD.difficulties[S.difficulty].eventMul;
  const pos = (S, p) => p * (2 - GD.difficulties[S.difficulty].eventMul);
  const fmtDate = t => { const d = new Date(t); return `${U.dayNames[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };

  /* ---------------- Entscheidungs-Auflösungen ---------------- */
  const resolvers = {
    haar(S, d, c, A) {
      if (c === 'neu') { A.money(-8, 'other', 'Entschuldigung: neues Essen und Dessert'); S.rep.value = Math.min(5, S.rep.value + 0.01); A.log('good', 'Der Gast ist versöhnt und lobt, wie nett ihr reagiert habt.'); }
      else if (c === 'rabatt') { A.money(-d.c, 'other', 'Reklamation: Gericht erlassen'); A.log('info', 'Der Gast nimmt die Entschuldigung an.'); }
      else { S.rep.value = Math.max(1, S.rep.value - 0.04); A.log('bad', 'Der Gast erzählt am Nachbartisch laut von dem Haar.'); }
    },
    sponsor(S, d, c, A) {
      if (c === 'trikot') { A.money(-d.c, 'marketing', 'Trikots für den Sportverein'); A.addEffect({ kind: 'demand', value: S.location === 'dorf' ? 1.08 : 1.04, until: S.time + 60 * DAY, label: 'Trikotsponsor im Sportverein' }); A.log('good', 'Die Mannschaft läuft jetzt mit deinem Namen auf.'); }
      else if (c === 'klein') { A.money(-80, 'marketing', 'Tombola-Spende'); A.addEffect({ kind: 'demand', value: 1.02, until: S.time + 21 * DAY, label: 'Spende für die Tombola' }); A.log('info', 'Der Verein bedankt sich mit einem Aushang.'); }
      else A.log('info', 'Der Verein sucht sich einen anderen Sponsor.');
    },
    baustelle(S, d, c, A) {
      const t0 = U.day0(S.time, 1), ok = c === 'schilder'; if (ok) A.money(-180, 'marketing', 'Umleitungsschilder');
      A.addEffect({ kind: 'demand', value: ok ? 0.95 : 0.85, from: t0, until: t0 + 12 * DAY, label: 'Baustelle vor der Tür' });
      A.log(ok ? 'info' : 'bad', ok ? 'Die Schilder stehen. Es kommen nur etwas weniger Gäste.' : 'Ohne Schilder finden viele Gäste den Weg nicht.');
    },
    film(S, d, c, A) {
      if (c !== 'ja') { A.log('info', 'Das Filmteam dreht woanders.'); return; }
      A.money(1900, null, 'Drehgenehmigung Filmteam'); A.addEffect({ kind: 'closed', value: 1, from: U.day0(S.time, 1), until: atHour(S.time, 17, 1), label: 'Dreharbeiten bis 17 Uhr' });
      A.addEffect({ kind: 'demand', value: 1.06, from: U.day0(S.time, 2), until: S.time + 12 * DAY, label: 'Bekannt aus dem Film' }); A.log('good', 'Morgen wird bei dir gedreht. Ab 17 Uhr ist wieder geöffnet.');
    },
    falsch(S, d, c, A) {
      if (c !== 'ja') { A.log('info', 'Der Lieferant holt die Ware wieder ab.'); return; }
      A.money(-d.c, 'ingredients', `Falschlieferung behalten: ${GD.products[d.k].name}`);
      (S.stock[d.k] = S.stock[d.k] || []).push({ q: d.q, exp: S.time + Engine.info.shelfDays(d.k) * DAY, in: S.time }); S.stock[d.k].sort((a, b) => a.exp - b.exp);
      A.log('stock', `${U.qty(d.k, d.q)} ${GD.products[d.k].name} zum halben Preis eingelagert.`);
    },
    geldbeutel(S, d, c, A) {
      if (c === 'pfand') { A.log('info', 'Der Gast holt seinen Ausweis noch am Abend ab und zahlt, etwas verschnupft.'); return; }
      if (Math.random() < 0.85) { S.rep.value = Math.min(5, S.rep.value + 0.015); A.money(5, null, 'Trinkgeld fürs Vertrauen'); A.log('good', 'Der Gast kam wirklich zurück und erzählt überall, wie nett ihr wart.'); }
      else { A.money(-d.c, 'other', 'Offene Rechnung nicht bezahlt'); A.log('bad', `Der Gast kam nicht wieder. ${U.eur(d.c, 0)} sind weg.`); }
    },
    streit(S, d, c, A) {
      const P = [d.a, d.b].map(id => S.staff.find(s => s.id === id)).filter(Boolean), add = n => P.forEach(s => { s.mot = U.clamp(s.mot + n, 0, 100); });
      if (c === 'reden' && S.boss.energy >= 10) { S.boss.energy = Math.max(0, S.boss.energy - 25); add(5); A.log('good', 'Nach dem Gespräch lachen beide wieder miteinander.'); }
      else if (c === 'nichts') { add(-10); S.staff.forEach(s => { s.mot = Math.max(0, s.mot - 2); }); A.log('bad', 'Der Streit schwelt weiter und drückt die Stimmung.'); }
      else { add(-3); A.log('info', 'Beide arbeiten jetzt in getrennten Schichten.'); }
    },
    teamgeb(S, d, c, A) {
      const s = S.staff.find(x => x.id === d.sid); if (!s) return;
      if (c === 'torte') { A.money(-45, 'wages', `Geburtstag von ${s.name}`); s.mot = Math.min(100, s.mot + 12); S.staff.forEach(x => { x.mot = Math.min(100, x.mot + 2); }); A.log('good', `${s.name} strahlt. Das ganze Team hat mitgefeiert.`); }
      else { A.money(-5, 'wages', 'Geburtstagskarte', false); s.mot = Math.min(100, s.mot + 4); A.log('info', `${s.name} freut sich über die Karte.`); }
    },
    abwerben(S, d, c, A) {
      const s = S.staff.find(x => x.id === d.sid); if (!s) return;
      if (c === 'mit') { s.wage = Math.round((s.wage + 1.5) * 10) / 10; s.mot = Math.min(100, s.mot + 10); A.log('good', `${s.name} bleibt bei dir.`); }
      else if (c === 'bonus' && Math.random() < 0.75) { A.money(-300, 'wages', `Bleibeprämie ${s.name}`); s.mot = Math.min(100, s.mot + 5); A.log('good', `${s.name} bleibt und bekommt die Prämie.`); }
      else { S.staff = S.staff.filter(x => x !== s); A.log('bad', `${s.name} wechselt zu ${d.r}.`); }
    },
    strom(S, d, c, A) { if (c === 'ja') { A.money(-120, 'other', 'Wechsel des Stromtarifs'); A.addEffect({ kind: 'energy', value: 0.9, until: S.time + 182 * DAY, label: 'Günstiger Stromtarif' }); A.log('good', 'Der neue Tarif gilt ab sofort: 10 % weniger Energiekosten.'); } },
    brauerei(S, d, c, A) {
      if (c !== 'ja') return; const u = S.time + 182 * DAY;
      A.money(1500, null, 'Vertragsprämie der Brauerei'); A.addEffect({ kind: 'ingPrice', key: 'getr_bier', value: 0.9, until: u, label: 'Brauereivertrag' }); A.addEffect({ kind: 'beerPrice', value: 0.95, until: u }); A.log('money', 'Der Vertrag mit der Brauerei ist unterschrieben.');
    },
    promi(S, d, c, A) {
      if (c !== 'ja') { A.log('info', 'Die Schauspielerin isst heute woanders.'); return; }
      const tt = Math.max(atHour(S.time, 19), S.time + 30 * U.MIN); (S.res = S.res || []).push({ id: U.id(), t: tt, size: 4, seg: 'paare', state: 'open', name: 'VIP', promi: true, ns: false }); S.res.sort((a, b) => a.t - b.t);
      A.log('info', 'Der VIP-Tisch ist für 19 Uhr eingetragen. Jetzt muss alles klappen!');
    },
    kita(S, d, c, A) {
      if (c !== 'ja') return; A.money(-60, 'marketing', 'Kita-Besuch in der Küche'); S.boss.energy = Math.max(0, S.boss.energy - 20);
      A.addEffect({ kind: 'demand', value: 1.04, until: S.time + 21 * DAY, label: 'Eltern reden über den Kita-Besuch' }); A.log('good', 'Die Kinder waren begeistert. Die Eltern merken sich dein Restaurant.');
    },
    defekt(S, d, c, A) {
      if (c === 'sofort') { A.money(-d.a, 'other', `Notdienst: ${GD.gear[d.k].name}`); A.log('info', `${GD.gear[d.k].name} läuft wieder.`); }
      else { A.money(-d.b, 'other', `Reparatur: ${GD.gear[d.k].name}`); S.gearOff[d.k] = atHour(S.time, 12, 1); A.log('info', `${GD.gear[d.k].name} fällt bis morgen Mittag aus.`); }
    },
    allergie(S, d, c, A) {
      if (c === 'pruefen') { for (const k of S.kq.slice(0, 3)) k.rem += 2; S.rep.value = Math.min(5, S.rep.value + 0.01); A.log('good', 'Der Gast fühlt sich sicher und empfiehlt dich in seiner Allergie-Gruppe.'); }
      else A.log('info', 'Der Gast bedankt sich für die ehrliche Antwort und trinkt nur etwas.');
    },
    fridge(S, d, c, A) {
      if (c === 'notdienst') {
        A.money(-d.cost, 'other', 'Kälte-Notdienst: Reparatur Kühlanlage');
        A.log('info', `🔧 Der Notdienst hat die Kühlung repariert (${U.eur(d.cost)}). Keine Ware verloren.`);
      } else {
        let lost = 0;
        for (const k in S.stock) if (GD.products[k] && GD.products[k].cool) {
          for (const b of S.stock[k]) { const l = b.q * 0.6; lost += l * A.ingPrice(k); b.q -= l; }
        }
        S.today.waste += lost;
        A.money(-d.cost * 0.45, 'other', 'Reparatur Kühlanlage (regulärer Termin)');
        A.log('bad', `🧊 Kühlung erst am nächsten Tag repariert – 60 % der Kühlware verdorben (Warenwert ${U.eur(lost)}).`);
      }
    },
    deal(S, d, c, A) {
      if (c !== 'ja') { A.log('info', 'Angebot des Großhändlers abgelehnt.'); return; }
      const cost = d.qty * d.price;
      A.money(-cost, 'ingredients', `Sonderposten ${U.qty(d.key, d.qty)} ${GD.products[d.key].name}`);
      (S.stock[d.key] = S.stock[d.key] || []).push({ q: d.qty, exp: S.time + Engine.info.shelfDays(d.key) * DAY, in: S.time });
      S.stock[d.key].sort((a, b) => a.exp - b.exp);
      A.log('stock', `📦 Sonderposten eingelagert: ${U.qty(d.key, d.qty)} ${GD.products[d.key].name}.`);
    },
    group(S, d, c, A) {
      if (c !== 'ja') { A.log('info', `${d.label} abgesagt.`); return; }
      S.scheduled = S.scheduled || [];
      S.scheduled.push({ id: U.id(), t: d.t, size: d.size, label: d.label, deposit: d.deposit });
      if (d.deposit) A.money(d.deposit, null, `Anzahlung ${d.label}`);
      if (d.flat) A.money(d.flat, null, `Raummiete ${d.label}`);
      if (d.solo) A.addEffect({ kind: 'demand', value: 0, from: d.t - 90 * U.MIN, until: endOfDay(d.t), label: `Geschlossene Gesellschaft: ${d.label}` });
      A.log('good', `${d.label} mit ${d.size} Personen fest eingeplant: ${fmtDate(d.t)} um ${new Date(d.t).getHours()}:00 Uhr.`);
    },
    raise(S, d, c, A) {
      const s = S.staff.find(x => x.id === d.sid); if (!s) return;
      if (c === 'ja') { s.wage = Math.round((s.wage + d.plus) * 10) / 10; s.mot = Math.min(100, s.mot + 18); A.log('good', `${s.name} freut sich über die Gehaltserhöhung.`); }
      else if (c === 'praemie') { A.money(-250, 'wages', `Einmalprämie ${s.name}`); s.mot = Math.min(100, s.mot + 7); A.log('info', `${s.name} nimmt die Prämie an, ist aber nur mäßig zufrieden.`); }
      else { s.mot = Math.max(0, s.mot - 16); A.log('bad', `${s.name} ist enttäuscht über die Absage.`); }
    },
    blogger(S, d, c, A) {
      if (c !== 'ja') { A.log('info', 'Food-Bloggerin abgewiesen.'); return; }
      A.money(-d.cost, 'marketing', 'Gratis-Menü für Food-Bloggerin');
      const good = S.rep.value + U.rnd(-0.8, 0.8) >= 3.4 && S.clean > 55;
      if (good) {
        A.addEffect({ kind: 'demand', value: 1.14, until: S.time + 12 * DAY, label: 'Positiver Blogbeitrag' });
        A.log('good', '📸 Der Blogbeitrag ist begeistert – mehr Gäste in den nächsten Tagen!');
      } else {
        A.addEffect({ kind: 'demand', value: 0.92, until: S.time + 10 * DAY, label: 'Kritischer Blogbeitrag' });
        A.log('bad', '📸 Der Blogbeitrag fällt eher kritisch aus.');
      }
    },
    vacreq(S, d, c, A) {
      const s = S.staff.find(x => x.id === d.sid); if (!s) return;
      if (c === 'ja') { s.vacFrom = d.from; s.vacUntil = d.from + 7 * DAY; s.vac = Math.max(0, (s.vac || 0) - 6); s.vacBack = false; s.mot = Math.min(100, s.mot + 4); A.log('good', `🏖️ Urlaub für ${s.name} genehmigt (${fmtDate(d.from)} – ${fmtDate(d.from + 6 * DAY)}).`); }
      else { s.mot = Math.max(0, s.mot - 12); A.log('bad', `${s.name} ist enttäuscht – der Urlaubsantrag wurde abgelehnt.`); }
    },
    noise(S, d, c, A) {
      if (c === 'zahlen') { A.money(-d.cost, 'other', 'Schallschutzmaßnahmen nach Nachbarbeschwerde'); A.log('info', 'Schallschutz installiert – Ruhe mit den Nachbarn.'); }
      else { S.flags.noiseLimit = S.time + 30 * DAY; A.log('info', 'Auflage akzeptiert: 30 Tage Schluss spätestens um 22:00 Uhr.'); }
    }
  };

  /* ---------------- Tagesereignisse ---------------- */
  function daily(S, t, A) {
    S.scheduled = S.scheduled || [];
    const d = new Date(t), mon = d.getMonth(), wd = d.getDay(), L = S.location;
    const openToday = Engine.info.windowsFor(wd).length > 0;

    // Mindestlohn-Erhöhung 2027 (gesetzlich beschlossen: 14,60 €)
    if (d.getFullYear() >= 2027 && !S.flags.mw27) {
      S.flags.mw27 = true; GD.minWage = 14.60;
      let n = 0;
      for (const s of S.staff) if (s.wage < 14.6 && !s.azubi) { s.wage = 14.6; n++; }
      A.log('info', `⚖️ Der Mindestlohn steigt auf 14,60 €/Std.${n ? ` ${n} Löhne wurden angepasst.` : ''}`);
    }
    if (S.flags.mw27) GD.minWage = 14.60;
    // Die ersten zwei Tage gehören dir: keine Zwischenfälle, während du dich einrichtest
    if (t - S.startTime < 2 * DAY) return;

    // Lieferverzögerung
    if (Math.random() < neg(S, 0.025)) {
      A.addEffect({ kind: 'deliveryDelay', value: 1, until: endOfDay(t), label: 'Lieferprobleme beim Großhändler' });
      A.log('bad', '🚚 Der Großhändler meldet Lieferprobleme – Lieferungen kommen heute später.');
    }
    // Preiserhöhung Lieferant
    if (Math.random() < neg(S, 0.014)) {
      const used = Object.keys(Engine.info.usagePerGuest());
      const keys = used.length ? used : Object.keys(GD.products);
      const k = U.pick(keys), v = U.rnd(1.12, 1.3);
      A.addEffect({ kind: 'ingPrice', key: k, value: v, until: t + 30 * DAY, label: `${GD.ingredients[k].name} teurer` });
      A.log('bad', `📈 Lieferant erhöht die Preise für ${GD.ingredients[k].name} um ${Math.round((v - 1) * 100)} % (30 Tage).`);
    }
    // Sonderposten
    if (Math.random() < pos(S, 0.02)) {
      const upg = Engine.info.usagePerGuest();
      const keys = Object.keys(upg).filter(k => GD.products[k] && GD.products[k].cat !== 'drinks');
      const k = keys.length ? U.pick(keys) : 'kartoffeln';
      const est = Engine.info.estGuestsPerDay();
      const days = GD.products[k].cool ? Math.min(4, Engine.info.shelfDays(k) * 0.8) : 10;
      const qty = Engine.info.roundQty(k, Math.max(GD.products[k].unit === 'Stk' ? 10 : 1, (upg[k] || 0.05) * est * days));
      const price = A.ingPrice(k) * 0.72;
      ask(S, 'deal', 'Angebot vom Großhändler',
        `Der Großhändler bietet dir einen Sonderposten: ${U.qty(k, qty)} ${GD.products[k].name} für ${U.eur(price)} pro ${GD.products[k].unit} (28 % unter Normalpreis), Gesamt ${U.eur(qty * price)}. Haltbarkeit: ${Math.round(Engine.info.shelfDays(k))} Tage. Reicht für etwa ${Math.round(days)} Tage – achte auf Lagerplatz und Verderb.`,
        [{ k: 'ja', label: `Kaufen (${U.eur(qty * price, 0)})` }, { k: 'nein', label: 'Ablehnen' }], 'nein', { key: k, qty, price });
    }
    // Konkurrenz
    const pComp = { stadt: 0.008, kueste: 0.004, dorf: 0.0015 }[L];
    if (Math.random() < neg(S, pComp)) {
      const [nm, nt] = U.pick(GD.rivalNew.filter(x => !(S.rivals || []).some(r => r.n === x[0])).concat([['ein neues Restaurant']]));
      if (S.rivals && S.rivals.length < 11 && nm !== 'ein neues Restaurant') S.rivals.push({ n: nm, t: nt, base: U.rnd(3.4, 4.4), rep: 3.6 });
      A.addEffect({ kind: 'demand', value: 0.92, until: t + 35 * DAY, label: 'Neue Konkurrenz in der Nähe' });
      A.log('bad', `In der Nähe eröffnet ${nm}. Viele Gäste probieren es erst einmal aus (−8 % für gut einen Monat).`);
    }
    // Presse
    if (S.rep.value >= 4.2 && S.rep.count > 30 && Math.random() < pos(S, 0.01)) {
      A.addEffect({ kind: 'demand', value: 1.2, until: t + 14 * DAY, label: 'Zeitungsartikel' });
      A.log('good', '📰 Die Lokalzeitung berichtet begeistert über dein Restaurant!');
    }
    if (S.rep.value >= 4.5 && S.rep.count > 60 && Math.random() < pos(S, 0.005)) {
      A.addEffect({ kind: 'demand', value: 1.35, until: t + 7 * DAY, label: 'Viral auf Social Media' });
      A.log('good', '🚀 Ein Video über dein Restaurant geht viral!');
    }
    if (S.rep.value < 2.4 && S.rep.count > 20 && Math.random() < neg(S, 0.03)) {
      A.addEffect({ kind: 'demand', value: 0.85, until: t + 14 * DAY, label: 'Schlechte Online-Bewertungen' });
      A.log('bad', '👎 Eine Welle schlechter Online-Bewertungen schreckt Gäste ab.');
    }
    // Sturmschaden
    if (S.weather && S.weather.cond === 'sturm' && A.up('terrasse') && Math.random() < 0.4) {
      const c = U.rint(12, 40) * 100;
      A.money(-c, 'other', 'Sturmschaden an der Terrasse');
      A.log('bad', `🌪️ Der Sturm hat die Terrasse beschädigt. Reparatur: ${U.eur(c, 0)}.`);
    }
    // Kühlung defekt
    const pFridge = 0.012 * (S.services.wartung ? 0.3 : 1) * (A.up('kuehlraum') ? 0.8 : 1);
    if (openToday && Math.random() < neg(S, pFridge)) {
      const cost = U.rint(9, 17) * 100 * (S.services.wartung ? 0.6 : 1);
      ask(S, 'fridge', 'Kühlung ausgefallen!',
        `Die Kühlanlage ist heute Nacht ausgefallen. Der Kälte-Notdienst kann sofort kommen (${U.eur(cost, 0)}), ansonsten kommt der Techniker morgen günstiger – dann verdirbt aber ein Großteil der Kühlware.`,
        [{ k: 'notdienst', label: `Notdienst rufen (${U.eur(cost, 0)})` }, { k: 'warten', label: 'Bis morgen warten' }], 'notdienst', { cost }, 4);
    }
    // Wasserschaden
    if (Math.random() < neg(S, 0.0018)) {
      const c = U.rint(20, 60) * 100;
      A.money(-c * 0.3, 'other', 'Rohrbruch: Selbstbeteiligung (Versicherung zahlt 70 %)');
      A.addEffect({ kind: 'closed', value: 1, from: t, until: endOfDay(t), label: 'Rohrbruch – geschlossen' });
      A.log('bad', `💧 Rohrbruch in der Küche! Heute geschlossen. Selbstbeteiligung: ${U.eur(c * 0.3, 0)}.`);
    }
    // Gruppenreservierungen
    const note = 'Ab 75 Minuten vorher werden dafür nach und nach Tische freigehalten.';
    if ((L === 'kueste' || L === 'dorf') && mon >= 3 && mon <= 9 && Math.random() < 0.04)
      groupOffer(S, t, A, { title: 'Eine Reisegruppe fragt an', label: 'Reisegruppe', min: 20, max: 42, from: 1, to: 5, hours: [12, 13, 18], text: (n, w) => `Ein Busunternehmen möchte am ${w} mit ${n} Personen kommen. Viel Umsatz auf einmal, aber Küche und Service müssen das stemmen. ${note}` });
    if (L === 'stadt' && Math.random() < (mon === 10 || mon === 11 ? 0.09 : 0.02))
      groupOffer(S, t, A, { title: mon >= 10 ? 'Anfrage: Weihnachtsfeier' : 'Anfrage: Firmenfeier', label: 'Firmenfeier', min: 16, max: 34, from: 2, to: 7, hours: [18, 19], deposit: 10, text: (n, w) => `Eine Firma möchte am ${w} mit ${n} Personen feiern und zahlt ${U.eur(n * 10, 0)} an. ${note}` });
    if (L === 'dorf' && Math.random() < 0.03) {
      const fam = U.pick(GD.lastNames);
      groupOffer(S, t, A, { title: 'Anfrage: Familienfeier', label: 'Familienfeier', min: 14, max: 30, from: 2, to: 8, hours: [12, 18], deposit: 5, text: (n, w) => `Familie ${fam} möchte am ${w} einen runden Geburtstag mit ${n} Gästen bei dir feiern. ${note}` });
    }
    if (mon >= 3 && mon <= 9 && A.seatsTotal() >= 26 && Math.random() < 0.006)
      groupOffer(S, t, A, { title: 'Eine Hochzeit bei dir?', label: 'Hochzeit', min: 26, max: 60, from: 6, to: 16, hours: [17, 18], deposit: 15, flat: 900, solo: true, text: (n, w) => `Ein Brautpaar möchte dein ganzes Restaurant: ${w}, ${n} Gäste. Es zahlt 900 € Raummiete und ${U.eur(n * 15, 0)} Anzahlung, dazu kommt der Verzehr. An dem Abend kommen keine anderen Gäste.` });
    // Alltagsgeschichten: höchstens eine am Tag, zu einer Uhrzeit, zu der geöffnet ist
    S.flags.storyAt = openToday && Math.random() < 0.8 ? U.rint(11, 20) : null;
    // Gehaltsforderung
    const cand = S.staff.filter(s => s.skill > 55 && s.mot < 62 && (s.days || 0) > 20);
    if (cand.length && Math.random() < 0.025) {
      const s = U.pick(cand), plus = Math.round(U.rnd(1, 2.2) * 10) / 10;
      ask(S, 'raise', 'Gehaltsverhandlung',
        `${s.name} (${GD.roleName(s)}, Können ${Math.round(s.skill)}) möchte ${U.eur(plus)} mehr pro Stunde (aktuell ${U.eur(s.wage)}). Bei Ablehnung sinkt die Motivation deutlich – im schlimmsten Fall kündigt ${s.name.split(' ')[0]}.`,
        [{ k: 'ja', label: `Erhöhen auf ${U.eur(s.wage + plus)}` }, { k: 'praemie', label: 'Einmalprämie 250 €' }, { k: 'nein', label: 'Ablehnen' }], 'praemie', { sid: s.id, plus });
    }
    // Urlaubsantrag
    const vc = S.staff.filter(s => (s.vac || 0) >= 6 && !A.isAway(s, t) && !(s.vacFrom > t) && (s.days || 0) > 30);
    if (vc.length && Math.random() < 0.012 * vc.length) {
      const s = U.pick(vc), from = U.day0(t, U.rint(4, 10));
      ask(S, 'vacreq', 'Urlaubsantrag',
        `${s.name} (${GD.roleName(s)}) möchte vom ${fmtDate(from)} an eine Woche Urlaub nehmen (noch ${Math.round(s.vac)} Urlaubstage). In der Zeit fehlt ${s.name.split(' ')[0]} im Team.`,
        [{ k: 'ja', label: 'Genehmigen' }, { k: 'nein', label: 'Ablehnen' }], 'ja', { sid: s.id, from });
    }
    // Food-Bloggerin
    if (Math.random() < 0.012) {
      const cost = U.rint(60, 140);
      ask(S, 'blogger', 'Food-Bloggerin fragt an',
        `Eine Food-Bloggerin (42.000 Follower) bietet einen Beitrag an, wenn sie gratis essen darf (Warenwert ca. ${U.eur(cost, 0)}). Ob der Beitrag positiv wird, hängt von deinem Restaurant ab.`,
        [{ k: 'ja', label: 'Einladen' }, { k: 'nein', label: 'Ablehnen' }], 'nein', { cost });
    }
    // Restaurantkritiker (inkognito)
    if (!S.flags.critic && Math.random() < 0.007 * (L === 'stadt' ? 1.6 : 1)) S.flags.critic = true;
    // Lärmbeschwerde (Stadt, späte Öffnungszeiten)
    if (L === 'stadt' && !S.flags.noiseDone) {
      const late = [0, 1, 2, 3, 4, 5, 6].some(i => Engine.info.windowsFor(i).some(w => w[1] > 22 * 60 + 30));
      if (late && Math.random() < 0.01) {
        S.flags.noiseDone = true;
        const cost = U.rint(25, 45) * 100;
        ask(S, 'noise', 'Beschwerde der Nachbarn',
          `Anwohner haben sich beim Ordnungsamt über Lärm nach 22 Uhr beschwert. Du kannst in Schallschutz investieren (${U.eur(cost, 0)}) oder akzeptierst 30 Tage lang Schluss um 22:00 Uhr.`,
          [{ k: 'zahlen', label: `Schallschutz (${U.eur(cost, 0)})` }, { k: 'auflage', label: 'Auflage akzeptieren' }], 'zahlen', { cost });
      }
    }
    // Arbeitszeitkontrolle (Zoll)
    if (S.overtime && S.staff.length && Math.random() < neg(S, 0.006)) {
      const fine = U.rint(15, 40) * 100;
      A.money(-fine, 'other', 'Bußgeld: Verstoß gegen das Arbeitszeitgesetz');
      A.log('bad', `👮 Der Zoll hat die Arbeitszeiten geprüft – dauerhafte Überstunden kosten ein Bußgeld von ${U.eur(fine, 0)}.`);
    }
    // Hygiene-Beschwerde
    if (S.clean < 40 && Math.random() < neg(S, 0.06)) {
      S.rep.value = Math.max(1, S.rep.value - 0.25);
      A.log('bad', '🤢 Ein Gast klagt öffentlich über Magenprobleme nach dem Besuch. Der Ruf leidet.');
    }
  }

  /* ---------------- Stündliche Ereignisse ---------------- */
  function hourly(S, t, A) {
    S.scheduled = S.scheduled || [];
    // Lärmauflage durchsetzen
    if (S.flags.noiseLimit && S.flags.noiseLimit > t && new Date(t).getHours() === 22 && A.isOpen(t)) {
      A.addEffect({ kind: 'closed', value: 1, from: t, until: atHour(t, 6, 1), label: 'Lärmauflage: Schluss um 22 Uhr' });
    }
    // geplante Gruppen
    for (const g of S.scheduled.filter(x => x.t <= t)) {
      S.scheduled = S.scheduled.filter(x => x !== g);
      if (!A.isOpen(t)) {
        A.log('bad', `😠 Die ${g.label} (${g.size} Pers.) stand vor verschlossener Tür! Der Ruf leidet.`);
        S.rep.value = Math.max(1, S.rep.value - 0.2);
        if (g.deposit) A.money(-g.deposit, null, `Rückzahlung Anzahlung ${g.label}`);
        continue;
      }
      let left = g.size;
      const seg = { Firmenfeier: 'business', Familienfeier: 'familie', Hochzeit: 'paare' }[g.label] || 'touristen', T = Engine.info.tables();
      for (const id of g.tables || []) { const x = T.find(y => y.id === id); if (!x || left <= 0) continue; const n = Math.min(x.size, left); A.spawnGroup(n, { bus: true, seg, tables: [id] }); left -= n; }
      while (left > 0) { const n = Math.min(6, left); A.spawnGroup(n, { bus: true, seg }); left -= n; }
      A.log('info', `Die ${g.label} mit ${g.size} Personen ist eingetroffen.`);
    }
    if (!A.isOpen(t)) return;
    if (S.flags.storyAt === new Date(t).getHours()) { S.flags.storyAt = null; story(S, t, A); }
    // Kritiker
    if (S.flags.critic && A.acceptsGuests(t) && Math.random() < 0.25) {
      delete S.flags.critic;
      A.spawnGroup(2, { critic: true });
    }
    // Lebensmittelkontrolle
    const pInsp = (1 / 400) * (S.clean < 60 ? 2.5 : 1) * GD.difficulties[S.difficulty].eventMul;
    if (Math.random() < pInsp) inspection(S, t, A);
    // Stromausfall
    if (Math.random() < neg(S, 0.0012)) {
      const h = U.rint(1, 3);
      A.addEffect({ kind: 'closed', value: 1, from: t, until: t + h * HOUR, label: 'Stromausfall' });
      A.addEffect({ kind: 'power', value: 1, until: t + h * HOUR, label: 'Stromausfall' });
      A.log('bad', `⚡ Stromausfall! Die Küche steht für ca. ${h} Stunde${h > 1 ? 'n' : ''} still.`);
    }
    // Gast verschüttet / Kleinigkeiten
    if (Math.random() < 0.01) {
      const c = U.rint(40, 180);
      A.money(-c, 'other', 'Kleinschaden (Geschirrbruch, Reinigung)');
      A.log('info', `🍷 Ein Tablett ist heruntergefallen – Geschirrbruch für ${U.eur(c, 0)}.`);
    }
  }

  /* ---------------- Alltagsgeschichten ----------------
     Jede liefert eine Entscheidung mit spürbaren, aber überschaubaren Folgen.
     w: Gewicht · ok: Voraussetzung · go: stellt die Frage */
  const wait = (S, ev, days) => !((S.flags.seen || {})[ev] > S.time - days * DAY);
  const J = (k, label) => ({ k, label });
  const STORY = {
    haar: { w: 3, gap: 9, ok: S => S.groups.some(g => g.state === 'eating'), go(S, t, A) {
      const g = U.pick(S.groups.filter(x => x.state === 'eating')), c = Math.round(g.items.reduce((a, x) => a + x.price, 0) / Math.max(1, g.size));
      ask(S, 'haar', 'Ein Haar in der Suppe', `Ein Gast winkt verärgert: In seinem Essen liegt ein Haar. Die Nachbartische schauen schon.`, [J('neu', 'Neu kochen, Dessert aufs Haus (8 €)'), J('rabatt', `Gericht nicht berechnen (${U.eur(c, 0)})`), J('nichts', 'Kurz entschuldigen')], 'rabatt', { c }, 3); } },
    sponsor: { w: 2, gap: 45, ok: () => true, go(S, t, A) {
      const c = S.location === 'dorf' ? 250 : 400;
      ask(S, 'sponsor', 'Der Sportverein fragt an', `Die Jugendmannschaft braucht neue Trikots. Für ${U.eur(c, 0)} steht dein Restaurant groß drauf. Eine Spende für die Tombola kostet 80 €.`, [J('trikot', `Trikots sponsern (${U.eur(c, 0)})`), J('klein', 'Für die Tombola spenden (80 €)'), J('nein', 'Diesmal nicht')], 'klein', { c }); } },
    baustelle: { w: 1.4, gap: 60, ok: S => !S.effects.some(e => /Baustelle/.test(e.label || '')), go(S) {
      ask(S, 'baustelle', 'Baustelle vor der Tür', `Ab morgen wird vor deinem Restaurant für zwölf Tage die Straße aufgerissen. Mit gut sichtbaren Schildern finden die Gäste trotzdem zu dir.`, [J('schilder', 'Schilder aufstellen (180 €)'), J('nichts', 'Abwarten')], 'schilder', {}); } },
    film: { w: 1, gap: 90, ok: (S, A) => A.windowsFor(new Date(S.time + DAY).getDay()).some(w => w[0] < 960), go(S) {
      ask(S, 'film', 'Filmteam sucht Drehort', `Eine Produktionsfirma möchte morgen bis 17 Uhr bei dir drehen und zahlt 1.900 €. So lange bleibt das Restaurant für Gäste geschlossen.`, [J('ja', 'Zusagen (1.900 €)'), J('nein', 'Absagen')], 'nein', {}); } },
    falsch: { w: 1.6, gap: 20, ok: () => Object.keys(Engine.info.usagePerGuest()).length > 0, go(S, t, A) {
      const u = Engine.info.usagePerGuest(), ks = Object.keys(u).filter(k => GD.products[k].cat !== 'drinks' && GD.products[k].shelf >= 4); if (!ks.length) return;
      const k = U.pick(ks), q = Engine.info.roundQty(k, Math.max(1, u[k] * Engine.info.estGuestsPerDay() * 2)), c = Math.round(q * A.ingPrice(k) * 0.5);
      ask(S, 'falsch', 'Zu viel geliefert', `Der Lieferant hat versehentlich ${U.qty(k, q)} ${GD.products[k].name} zu viel gebracht. Behältst du die Ware, zahlst du nur die Hälfte. Sie hält etwa ${Math.round(Engine.info.shelfDays(k))} Tage.`, [J('ja', `Behalten (${U.eur(c, 0)})`), J('nein', 'Zurückgeben')], 'nein', { k, q, c }); } },
    geldbeutel: { w: 2, gap: 25, ok: () => true, go(S) {
      const c = U.rint(38, 95); ask(S, 'geldbeutel', 'Geldbeutel vergessen', `Ein Gast merkt beim Bezahlen, dass sein Geldbeutel zu Hause liegt. Es geht um ${U.eur(c, 0)}. Er verspricht, morgen wiederzukommen.`, [J('ja', 'Vertrauen'), J('pfand', 'Ausweis als Pfand behalten')], 'ja', { c }); } },
    streit: { w: 2, gap: 18, ok: S => S.staff.length >= 3, go(S) {
      const [a, b] = S.staff.slice().sort(() => Math.random() - 0.5);
      ask(S, 'streit', 'Dicke Luft im Team', `${a.name} und ${b.name} sind aneinandergeraten, es ging um den Dienstplan. Die anderen bekommen es mit.`, [J('reden', 'Gespräch mit beiden führen (25 Energie)'), J('trennen', 'Getrennt einteilen'), J('nichts', 'Raushalten')], S.boss.energy >= 25 ? 'reden' : 'trennen', { a: a.id, b: b.id }); } },
    teamgeb: { w: 2.4, gap: 14, ok: S => S.staff.length >= 2, go(S) {
      const s = U.pick(S.staff); ask(S, 'teamgeb', 'Geburtstag im Team', `${s.name} hat heute Geburtstag und arbeitet trotzdem. Die Kollegen fragen, ob es eine kleine Feier gibt.`, [J('torte', 'Torte und Geschenk (45 €)'), J('karte', 'Karte vom ganzen Team (5 €)')], 'karte', { sid: s.id }); } },
    abwerben: { w: 1.5, gap: 30, ok: S => S.staff.some(s => s.skill > 50 && !s.azubi && s.mot < 80), go(S) {
      const s = U.pick(S.staff.filter(x => x.skill > 50 && !x.azubi && x.mot < 80)), r = S.rivals && S.rivals.length ? U.pick(S.rivals).n : 'die Konkurrenz';
      ask(S, 'abwerben', 'Die Konkurrenz wirbt ab', `${r} hat ${s.name} (${GD.roleName(s)}, Können ${Math.round(s.skill)}) ein Angebot gemacht: 1,50 € mehr pro Stunde.`, [J('mit', `Mitziehen: ${U.eur(s.wage + 1.5)} pro Stunde`), J('bonus', 'Bleibeprämie zahlen (300 €)'), J('gehen', 'Ziehen lassen')], 'bonus', { sid: s.id, r }); } },
    strom: { w: 1, gap: 150, ok: () => true, go(S) {
      ask(S, 'strom', 'Neuer Stromtarif', `Dein Versorger bietet einen Tarif mit Festpreis: 120 € Wechselgebühr, dafür ein halbes Jahr lang 10 % weniger Energiekosten.`, [J('ja', 'Wechseln (120 €)'), J('nein', 'Alten Tarif behalten')], 'nein', {}); } },
    brauerei: { w: 1.1, gap: 180, ok: S => S.drinks.bier && S.drinks.bier.on, go(S) {
      ask(S, 'brauerei', 'Angebot einer Brauerei', `Die Brauerei zahlt dir 1.500 €, wenn du ein halbes Jahr lang nur ihr Bier ausschenkst. Einkauf 10 % günstiger, aber manche Gäste hätten gern mehr Auswahl und zahlen etwas weniger.`, [J('ja', 'Unterschreiben (+1.500 €)'), J('nein', 'Unabhängig bleiben')], 'nein', {}); } },
    promi: { w: 1.2, gap: 40, ok: (S, A) => new Date(S.time).getHours() <= 17 && A.windowsFor(new Date(S.time).getDay()).some(w => w[1] >= 1230) && S.rep.value >= 3.6, go(S) {
      ask(S, 'promi', 'Prominenter Besuch', `Das Büro einer bekannten Schauspielerin fragt, ob heute um 19 Uhr ein Tisch für vier frei ist. Läuft es gut, spricht sich das herum. Läuft es schlecht, leider auch.`, [J('ja', 'Tisch zusagen'), J('nein', 'Lieber nicht')], S.rep.value >= 4 ? 'ja' : 'nein', {}, 2); } },
    kita: { w: 1.6, gap: 50, ok: () => true, go(S) {
      ask(S, 'kita', 'Kinder in der Küche', `Die Kita nebenan möchte sehen, wie eine Restaurantküche arbeitet. Ein Vormittag mit Schürzen und Pizzateig kostet dich 60 € und etwas Kraft.`, [J('ja', 'Einladen (60 €, 20 Energie)'), J('nein', 'Keine Zeit')], S.boss.energy >= 20 ? 'ja' : 'nein', {}); } },
    defekt: { w: 1.5, gap: 25, ok: S => Object.keys(S.gear || {}).length > 0, go(S) {
      const k = U.pick(Object.keys(S.gear)), D = GD.gear[k], f = S.services.wartung ? 0.5 : 1, a = Math.round((90 + D.price * 0.05) * f / 10) * 10, b = Math.round((40 + D.price * 0.025) * f / 10) * 10;
      if (S.services.wartung && Math.random() < 0.6) return;
      ask(S, 'defekt', `${D.name}: Störung`, `Mitten im Betrieb fällt ein Gerät aus: ${D.name}. Der Notdienst kommt sofort, der normale Termin ist morgen Mittag. Bis dahin fehlt die Wirkung.`, [J('sofort', `Sofort reparieren (${U.eur(a, 0)})`), J('morgen', `Termin morgen (${U.eur(b, 0)})`)], 'sofort', { k, a, b }); } },
    allergie: { w: 2, gap: 16, ok: S => S.groups.length > 0, go(S) {
      ask(S, 'allergie', 'Gast mit Nussallergie', `Ein Gast fragt, welche Gerichte garantiert ohne Nüsse sind. Eine sichere Antwort heißt: Küche fragen, Bretter wechseln, etwas warten.`, [J('pruefen', 'Extra zubereiten (dauert etwas)'), J('abraten', 'Ehrlich abraten')], 'pruefen', {}, 2); } }
  };
  function story(S, t, A) {
    if (S.pending.length >= 2) return;
    const L = Object.entries(STORY).filter(([k, x]) => wait(S, k, x.gap) && x.ok(S, A)); if (!L.length) return;
    let n = L.reduce((a, [, x]) => a + x.w, 0) * Math.random();
    for (const [, x] of L) { n -= x.w; if (n <= 0) { x.go(S, t, A); return; } }
  }

  function inspection(S, t, A) {
    const c = S.clean - (S.dirty > 60 ? 10 : 0);
    if (c >= 75) {
      A.log('good', '🕵️ Lebensmittelkontrolle: keine Beanstandungen. Sehr gut!');
    } else if (c >= 55) {
      const f = U.rint(3, 9) * 100;
      A.money(-f, 'other', 'Lebensmittelkontrolle: Verwarngeld');
      A.log('bad', `🕵️ Lebensmittelkontrolle: kleinere Mängel. Verwarngeld ${U.eur(f, 0)}.`);
    } else if (c >= 35) {
      const f = U.rint(15, 30) * 100;
      A.money(-f, 'other', 'Lebensmittelkontrolle: Bußgeld');
      S.rep.value = Math.max(1, S.rep.value - 0.15);
      A.log('bad', `🕵️ Lebensmittelkontrolle: erhebliche Hygienemängel! Bußgeld ${U.eur(f, 0)}.`);
    } else {
      A.money(-4000, 'other', 'Lebensmittelkontrolle: Bußgeld & Betriebsschließung');
      S.rep.value = Math.max(1, S.rep.value - 0.4);
      A.addEffect({ kind: 'closed', value: 1, from: t, until: atHour(t, 12, 1), label: 'Behördliche Schließung' });
      A.addEffect({ kind: 'demand', value: 0.85, until: t + 14 * DAY, label: 'Schlagzeile: Hygieneskandal' });
      A.log('bad', '🚫 Lebensmittelkontrolle: Betrieb wegen gravierender Hygienemängel bis morgen Mittag geschlossen! Bußgeld 4.000 €.');
      for (const g of S.groups.slice()) if (g.state === 'wait' || g.state === 'seated') S.groups = S.groups.filter(x => x !== g);
    }
  }

  function resolve(S, pid, choice, A) {
    const p = S.pending.find(x => x.id === pid); if (!p) return;
    S.pending = S.pending.filter(x => x !== p);
    const c = choice || p.def;
    if (choice === null) A.log('info', `Ohne Antwort entschieden („${p.title}“): ${(p.choices.find(x => x.k === c) || {}).label || c}`);
    const k = kind(p); if (resolvers[k]) resolvers[k](S, p.data.st ? p.data.d : p.data, c, A);
  }

  return { daily, hourly, resolve, kind, STORY };
})();
