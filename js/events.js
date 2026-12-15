/* =========================================================
   Restaurant Tycoon – Ereignisse
   daily(): einmal pro Tag (bei Tageswechsel)
   hourly(): jede volle Stunde
   Entscheidungen landen in S.pending und pausieren das Spiel.
   ========================================================= */
'use strict';

const Events = (() => {
  const { DAY, HOUR } = U;

  function endOfDay(t) { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); }
  function atHour(t, h, dayOffset = 0) {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOffset, h, 0, 0).getTime();
  }
  function ask(S, ev, title, text, choices, def, data) {
    S.pending.push({ id: U.id(), ev, title, text, choices, def, data: data || {}, deadline: S.time + 3 * HOUR });
  }
  const neg = (S, p) => p * GD.difficulties[S.difficulty].eventMul;
  const pos = (S, p) => p * (2 - GD.difficulties[S.difficulty].eventMul);
  const fmtDate = t => { const d = new Date(t); return `${U.dayNames[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };

  /* ---------------- Entscheidungs-Auflösungen ---------------- */
  const resolvers = {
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
      S.scheduled.push({ t: d.t, size: d.size, label: d.label, deposit: d.deposit });
      if (d.deposit) A.money(d.deposit, null, `Anzahlung ${d.label}`);
      A.log('good', `📅 ${d.label} mit ${d.size} Personen fest eingeplant: ${fmtDate(d.t)} um ${new Date(d.t).getHours()}:00 Uhr.`);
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
      for (const s of S.staff) if (s.wage < 14.6) { s.wage = 14.6; n++; }
      A.log('info', `⚖️ Der Mindestlohn steigt auf 14,60 €/Std.${n ? ` ${n} Löhne wurden angepasst.` : ''}`);
    }
    if (S.flags.mw27) GD.minWage = 14.60;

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
      A.addEffect({ kind: 'demand', value: 0.9, until: t + 60 * DAY, label: 'Neue Konkurrenz in der Nähe' });
      A.log('bad', '🏪 In der Nähe hat ein neues Restaurant eröffnet – die Gäste probieren es erst einmal aus (−10 % für ca. 2 Monate).');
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
        [{ k: 'notdienst', label: `Notdienst rufen (${U.eur(cost, 0)})` }, { k: 'warten', label: 'Bis morgen warten' }], 'notdienst', { cost });
    }
    // Wasserschaden
    if (Math.random() < neg(S, 0.0018)) {
      const c = U.rint(20, 60) * 100;
      A.money(-c * 0.3, 'other', 'Rohrbruch: Selbstbeteiligung (Versicherung zahlt 70 %)');
      A.addEffect({ kind: 'closed', value: 1, from: t, until: endOfDay(t), label: 'Rohrbruch – geschlossen' });
      A.log('bad', `💧 Rohrbruch in der Küche! Heute geschlossen. Selbstbeteiligung: ${U.eur(c * 0.3, 0)}.`);
    }
    // Gruppenreservierungen
    if ((L === 'kueste' || L === 'dorf') && mon >= 3 && mon <= 9 && Math.random() < 0.04) {
      const size = U.rint(24, 42), off = U.rint(1, 4), h = U.pick([12, 13, 18]);
      const tt = atHour(t, h, off);
      ask(S, 'group', 'Anfrage einer Reisegruppe',
        `Ein Busunternehmen möchte für ${fmtDate(tt)} um ${h}:00 Uhr mit ${size} Personen kommen. Das bringt viel Umsatz – aber Küche und Service müssen das stemmen (und der Tag muss geöffnet sein).`,
        [{ k: 'ja', label: 'Zusagen' }, { k: 'nein', label: 'Absagen' }], 'ja', { size, t: tt, label: 'Reisegruppe', deposit: 0 });
    }
    if (L === 'stadt' && Math.random() < (mon === 10 || mon === 11 ? 0.09 : 0.015)) {
      const size = U.rint(18, 34), off = U.rint(2, 6), h = 19;
      const tt = atHour(t, h, off);
      ask(S, 'group', 'Anfrage: Firmenfeier',
        `Eine Firma möchte am ${fmtDate(tt)} um 19:00 Uhr mit ${size} Personen feiern${mon >= 10 ? ' (Weihnachtsfeier)' : ''}. Sie leisten eine Anzahlung von ${U.eur(size * 10, 0)}.`,
        [{ k: 'ja', label: 'Zusagen' }, { k: 'nein', label: 'Absagen' }], 'ja', { size, t: tt, label: 'Firmenfeier', deposit: size * 10 });
    }
    if (L === 'dorf' && Math.random() < 0.025) {
      const size = U.rint(15, 30), off = U.rint(2, 7), h = U.pick([12, 18]);
      const tt = atHour(t, h, off);
      ask(S, 'group', 'Anfrage: Familienfeier',
        `Familie ${U.pick(GD.lastNames)} möchte am ${fmtDate(tt)} um ${h}:00 Uhr einen runden Geburtstag mit ${size} Gästen bei dir feiern.`,
        [{ k: 'ja', label: 'Zusagen' }, { k: 'nein', label: 'Absagen' }], 'ja', { size, t: tt, label: 'Familienfeier', deposit: size * 5 });
    }
    // Gehaltsforderung
    const cand = S.staff.filter(s => s.skill > 55 && s.mot < 62 && (s.days || 0) > 20);
    if (cand.length && Math.random() < 0.025) {
      const s = U.pick(cand), plus = Math.round(U.rnd(1, 2.2) * 10) / 10;
      ask(S, 'raise', 'Gehaltsverhandlung',
        `${s.name} (${GD.roles[s.role].name}, Können ${Math.round(s.skill)}) möchte ${U.eur(plus)} mehr pro Stunde (aktuell ${U.eur(s.wage)}). Bei Ablehnung sinkt die Motivation deutlich – im schlimmsten Fall kündigt ${s.name.split(' ')[0]}.`,
        [{ k: 'ja', label: `Erhöhen auf ${U.eur(s.wage + plus)}` }, { k: 'praemie', label: 'Einmalprämie 250 €' }, { k: 'nein', label: 'Ablehnen' }], 'praemie', { sid: s.id, plus });
    }
    // Urlaubsantrag
    const vc = S.staff.filter(s => (s.vac || 0) >= 6 && !A.isAway(s, t) && !(s.vacFrom > t) && (s.days || 0) > 30);
    if (vc.length && Math.random() < 0.012 * vc.length) {
      const s = U.pick(vc), from = atHour(t, 0, U.rint(4, 10));
      ask(S, 'vacreq', 'Urlaubsantrag',
        `${s.name} (${GD.roles[s.role].name}) möchte vom ${fmtDate(from)} an eine Woche Urlaub nehmen (noch ${Math.round(s.vac)} Urlaubstage). In der Zeit fehlt ${s.name.split(' ')[0]} im Team.`,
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
      A.addEffect({ kind: 'closed', value: 1, from: t, until: atHour(t, 0, 1), label: 'Lärmauflage: Schluss um 22 Uhr' });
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
      const seg = g.label === 'Firmenfeier' ? 'business' : g.label === 'Familienfeier' ? 'familie' : 'touristen';
      while (left > 0) { const n = Math.min(6, left); A.spawnGroup(n, { bus: true, seg }); left -= n; }
      A.log('info', `🚌 Die ${g.label} mit ${g.size} Personen ist eingetroffen.`);
    }
    if (!A.isOpen(t)) return;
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
    if (choice === null) A.log('info', `Keine Antwort – automatisch entschieden („${p.title}“): ${p.choices.find(x => x.k === c).label}`);
    resolvers[p.ev](S, p.data, c, A);
  }

  return { daily, hourly, resolve };
})();
