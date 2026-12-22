/* =========================================================
   Restaurant Tycoon – Blick ins Restaurant
   Zeichnet den laufenden Betrieb als kleine Bühne: offene Küche
   mit Bonleiste, Theke, Fenster mit echtem Wetter, Gäste an ihren
   Tischen, Personal auf dem Weg. Alles, was du kaufst, ist zu sehen.
   Die Szene liest nur den Spielstand – sie verändert nichts.
   ========================================================= */
'use strict';

const Scene = (() => {
  /* ================= Farben je Einrichtungsstil ================= */
  const STYLE = {
    standard:   { floor: ['#b98a58', '#ad7f4e', '#c29462'], pat: 'planks', wall: '#e9dcc0', wall2: '#2f5d50', table: '#734627', chair: '#4d3019', lamp: 'schirm', lampC: '#f2c46b', cloth: 'laeufer' },
    rustikal:   { floor: ['#8a5f3a', '#7c5432', '#946843'], pat: 'planks', wall: '#d9c39a', wall2: '#6b4526', table: '#a06b3c', chair: '#5b3a1f', lamp: 'eisen', lampC: '#ffb95e', cloth: 'karo' },
    modern:     { floor: ['#c9cdcb', '#c0c5c3', '#d1d5d3'], pat: 'tiles', wall: '#f2f3f1', wall2: '#9fb0ab', table: '#f7f7f4', chair: '#39474a', lamp: 'kugel', lampC: '#fff2cf' },
    mediterran: { floor: ['#c9784e', '#bd6d45', '#d28459'], pat: 'terra', wall: '#f7efdf', wall2: '#2f7fa8', table: '#f0e2c4', chair: '#3f86a8', lamp: 'schirm', lampC: '#ffd98c' },
    industrial: { floor: ['#7f8482', '#777c7a', '#878c8a'], pat: 'beton', wall: '#a5553f', wall2: '#3b3f40', table: '#6e4b32', chair: '#2d3132', lamp: 'birne', lampC: '#ffb14a', brick: true },
    asiatisch:  { floor: ['#cdb67d', '#c4ac71', '#d5bf89'], pat: 'tatami', wall: '#f3ead4', wall2: '#7c2f28', table: '#4a2a1e', chair: '#8f2f26', lamp: 'lampion', lampC: '#ff8a5c', shoji: true },
    elegant:    { floor: ['#6d4530', '#633d2a', '#774d37'], pat: 'fisch', wall: '#5d2a35', wall2: '#40202a', table: '#fbf8f0', chair: '#8f7440', lamp: 'luester', lampC: '#ffe3a8', cloth: 'weiss' },
    bunt:       { floor: ['#2f9a8f', '#f3c84b', '#e9657b'], pat: 'schach', wall: '#f7c8a0', wall2: '#5a3f94', table: '#ffd75e', chair: '#e2506e', lamp: 'kette', lampC: '#ffe27a', neon: true }
  };
  const SKIN = ['#f3cfb0', '#e8b892', '#d49b70', '#b87a50', '#8d5a3a', '#6a4029'], HAIR = ['#2b1d15', '#4a2f1d', '#7a4c28', '#b9853f', '#d9b36a', '#8f3b22', '#1c1c22'];
  const GREY = ['#cfd0d2', '#b5b7ba', '#e6e5e0'], DARK = ['#1c1a1c', '#2b1d15'];
  const TOPS = { paare: ['#c9485b', '#2f6f8f', '#7a4b8c', '#d98b3a', '#3f7d5c', '#e4dfd2'], familie: ['#e2a83b', '#4d8fc4', '#d2604c', '#6aa86a', '#8f6bb5'], business: ['#2d3a4d', '#3b3f48', '#4b3a44', '#24303f'], touristen: ['#ff8b5a', '#33a6a0', '#f2c74a', '#e06a9a', '#58a4dd'], studis: ['#5c6bc0', '#43a28c', '#e57f3e', '#8d95a0', '#c2506a'], senioren: ['#8a7f9c', '#9aa88a', '#b08d73', '#7391a6'] };
  const FOOD = { H: ['#c8643c', '#e0b04a', '#8a5a34', '#c9402f', '#d98c4a'], V: ['#7db35a', '#e9c46a', '#d9684a'], D: ['#f2d8b0', '#7a4a2c', '#e58aa0'] };
  const RING = { seated: '#f2b33a', ordered: '#ff7455', paying: '#5fb4ee' };

  let cv = null, cx = null, vm = null, L = null, stat = null, raf = 0, lastT = 0, acc = 0, clock = 0, first = true, W = 0, HH = 0, dpr = 1, still = false, demo = false;
  const vis = new Map(), sprites = new Map(), floats = [], parts = [], paid = {};
  let waiters = [], cooks = [], boss = null, extras = [], passers = [], flash = 0, doorOpen = 0, glow = 0;

  /* ================= Kleine Helfer ================= */
  const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, t) => mix(c, '#101418', t), light = (c, t) => mix(c, '#ffffff', t);
  function rr(c, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const box = (c, col, x, y, w, h, r = 0) => { c.fillStyle = col; if (r) { rr(c, x, y, w, h, r); c.fill(); } else c.fillRect(x, y, w, h); };
  const dot = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const oval = (c, col, x, y, rx, ry) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

  /* ================= Aufteilung der Bühne ================= */
  const TW = { 2: 32, 4: 58, 6: 86 }, GAP = 24, SIDE = 30, BAND = 116, ROW = 100;
  function rowsOf(tables, w) {
    const max = w - SIDE * 2, tw = t => (TW[t.size] || 58) + GAP, fill = lim => { const rows = []; let r = [], x = 0; for (const t of tables) { if (r.length && x + tw(t) - GAP > lim) { rows.push(r); r = []; x = 0; } r.push(t); x += tw(t); } if (r.length) rows.push(r); return rows; };
    const base = fill(max); let lim = tables.reduce((a, t) => a + tw(t), 0) / base.length; for (let i = 0; i < 40; i++) { const R = fill(Math.min(max, lim)); if (R.length <= base.length) return R; lim += 6; } return base;
  }
  function buildLayout(cssW, maxH) {
    // größere und kleinere Tische mischen, damit der Raum lebendig wirkt
    const inner = vm.tables.filter(t => !t.terr), out = vm.tables.some(t => t.terr), terr = vm.terrOn ? vm.tables.filter(t => t.terr) : [];
    const by = [6, 4, 2].map(s => inner.filter(t => t.size === s)), mixd = []; let i = 0;
    while (by.some(a => a.length)) { const a = by[i++ % 3]; if (a.length) mixd.push(a.shift()); if (by[2].length > by[0].length + by[1].length) mixd.push(by[2].shift()); }
    let s, w, R, T, h; const foot = () => T.length ? 22 + T.length * ROW : out ? 26 : 0;
    for (s = 1.5; s >= 0.44; s -= 0.04) { w = cssW / s; R = rowsOf(mixd, w); T = terr.length ? rowsOf(terr, w) : []; h = BAND + 16 + R.length * ROW + 12 + foot(); if (h * s <= maxH && w > 330) break; }
    if (w <= 330) { s = cssW / 331; w = 331; R = rowsOf(mixd, w); T = terr.length ? rowsOf(terr, w) : []; h = BAND + 16 + R.length * ROW + 12 + foot(); }
    const lay = { s, w, h, spots: {}, lanes: [BAND + 9], gaps: [], kw: clamp(w * 0.42, 150, 340), terrY: null, rows: R.length };
    lay.bw = clamp(w * 0.2, 72, 170); lay.doorX = w - 40; let y = BAND + 16;
    const put = (rows, terrace) => rows.forEach(row => {
      const sum = row.reduce((a, t) => a + (TW[t.size] || 58), 0), free = w - SIDE * 2 - sum, g = Math.min(row.length > 1 ? free / (row.length - 1) : 0, 74), used = sum + g * (row.length - 1);
      let x = SIDE + (w - SIDE * 2 - used) / 2; const gaps = [13];
      row.forEach((t, k) => { const tw = TW[t.size] || 58; if (k) gaps.push(x - g / 2); lay.spots[t.id] = { x: x + tw / 2, y: y + 33, w: tw, size: t.size, terr: terrace, lane: lay.lanes.length }; x += tw + g; });
      gaps.push(w - 13); lay.gaps.push(gaps); y += ROW; lay.lanes.push(y - 5);
    });
    put(R, false); y += 12; if (T.length) { lay.terrY = y; y += 22; lay.lanes[lay.lanes.length - 1] = lay.terrY - 9; put(T, true); } else if (out) lay.terrY = y;
    return lay;
  }
  /** Laufweg zwischen zwei Punkten: Gang entlang, durch eine Lücke in der Tischreihe, weiter */
  function route(a, b) {
    const P = [{ x: a.x, y: a.y }]; let x = a.x, la = a.lane, down = b.lane > la;
    if (Math.abs(a.y - L.lanes[la]) > 2) P.push({ x, y: L.lanes[la] });
    while (la !== b.lane) {
      const g = L.gaps[down ? la : la - 1]; let best = g[0], bd = 1e9;
      for (const q of g) { const d = Math.abs(q - x) + Math.abs(q - b.x); if (d < bd) { bd = d; best = q; } }
      if (Math.abs(best - x) > 1) P.push({ x: best, y: L.lanes[la] }); la += down ? 1 : -1; x = best; P.push({ x, y: L.lanes[la] });
    }
    if (Math.abs(b.x - x) > 1) P.push({ x: b.x, y: L.lanes[la] }); if (Math.abs(b.y - L.lanes[la]) > 1) P.push({ x: b.x, y: b.y });
    return P;
  }
  const pathLen = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); return s; };
  function along(P, d) {
    for (let i = 1; i < P.length; i++) { const dx = P[i].x - P[i - 1].x, dy = P[i].y - P[i - 1].y, l = Math.hypot(dx, dy); if (d <= l || i === P.length - 1) { const k = l ? clamp(d / l, 0, 1) : 1; return { x: P[i - 1].x + dx * k, y: P[i - 1].y + dy * k, dir: Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'd' : 'u') : (dx > 0 ? 'r' : 'l') }; } d -= l; }
    return { x: P[0].x, y: P[0].y, dir: 'd' };
  }

  /* ================= Figuren ================= */
  function lookFor(seg, id, i, size) {
    const r = rng(hash(id + i)); r(); const kid = seg === 'familie' && i >= 2, old = seg === 'senioren', pick = a => a[Math.floor(r() * a.length)];
    const skin = pick(SKIN); return { skin, hair: old ? pick(GREY) : SKIN.indexOf(skin) > 2 ? pick(DARK) : pick(HAIR), hs: old ? pick(['kurz', 'glatze', 'dutt']) : pick(['kurz', 'kurz', 'lang', 'dutt', 'locken']), top: pick(TOPS[seg] || TOPS.paare), pants: pick(['#37415a', '#4b4640', '#2f3a3a', '#5b4a63']),
      k: kid ? 0.74 : 1, seg, acc: seg === 'business' ? 'tie' : seg === 'touristen' ? pick(['hut', 'cam', '']) : seg === 'studis' ? pick(['kapuze', 'brille', '']) : old ? pick(['brille', '']) : pick(['', '', 'brille', 'schal']) };
  }
  const CREW = { cook: { top: '#fbfaf6', pants: '#3a4046', apron: null, hat: 'koch' }, chef: { top: '#fbfaf6', pants: '#23282d', hat: 'chef' }, wait: { top: '#f4f1ea', vest: '#1f2a2c', pants: '#1f2a2c', apron: 'accent' }, wash: { top: '#7fb0c9', pants: '#3a4046', apron: '#2f5f7a' }, bar: { top: '#2a2f33', pants: '#1f2a2c', apron: '#7a4b2a' }, boss: { top: 'accent', pants: '#2a2f3a', apron: '#fbfaf6', me: true } };
  function crewLook(kind, i) { const r = rng(hash(kind + i + (vm.name || ''))); r(); const p = a => a[Math.floor(r() * a.length)]; const skin = p(SKIN); return Object.assign({ skin, hair: SKIN.indexOf(skin) > 2 ? p(DARK) : p(HAIR), hs: p(['kurz', 'dutt', 'kurz', 'lang']), k: 1, seg: kind }, CREW[kind], { id: kind + i }); }
  const col = c => c === 'accent' ? vm.accent : c;

  /** Zeichnet eine Figur; Ursprung = Füße. v: 'f' vorn, 'b' hinten, 's' seitlich · mode: 'steh' | 'sitz' */
  function drawPerson(c, lk, v, mode, ph) {
    const side = v === 's', back = v === 'b', sit = mode === 'sitz', st = Math.sin(ph) * (mode === 'geh' ? 1 : 0), hy = sit ? -20 : -27;
    if (!sit) {   // Beine
      box(c, lk.pants, -5 + (side ? st * 3 : 0), -10 + Math.max(0, st) * -2, 4.4, 10 - Math.max(0, -st) * 0, 2); box(c, dark(lk.pants, 0.15), 0.8 - (side ? st * 3 : 0), -10 + Math.max(0, -st) * -2, 4.4, 10, 2);
    }
    const ty = sit ? -14 : -22, tw = side ? 10.5 : 14;
    const top = col(lk.top);
    box(c, dark(top, 0.12), -tw / 2 - 2.6, ty + 2.4 + (mode === 'geh' ? st * 1.6 : 0), 4, 9.5, 2); box(c, dark(top, 0.12), tw / 2 - 1.4, ty + 2.4 - (mode === 'geh' ? st * 1.6 : 0), 4, 9.5, 2);
    box(c, top, -tw / 2, ty, tw, 14.5, 4.5);
    if (lk.vest) { box(c, lk.vest, -tw / 2, ty + 1, tw, 13.5, 4); if (!back && !side) { box(c, top, -2.4, ty, 4.8, 7, 1); box(c, lk.vest, -2, ty + 1.2, 4, 1.8, 0.8); } }
    if (lk.apron && !back) box(c, col(lk.apron), -tw / 2 + 1.4, ty + 7, tw - 2.8, 10, 2);
    if (lk.apron && back) { box(c, col(lk.apron), -tw / 2 + 1, ty + 7, tw - 2, 1.8); }
    if (lk.acc === 'tie' && !back) { box(c, '#f4f1ea', -2.2, ty, 4.4, 4.5, 1); box(c, '#b5402f', -0.9, ty + 1, 1.8, 7, 0.8); }
    if (lk.acc === 'schal') box(c, '#e3b04b', -5, ty - 1, 10, 3, 1.5);
    if (lk.acc === 'kapuze') box(c, dark(top, 0.22), -6, ty - 2.2, 12, 4, 2);
    if (lk.acc === 'cam' && !back) { box(c, '#24282c', -3, ty + 6, 6, 4, 1); dot(c, '#7fa6b8', 0, ty + 8, 1.2); }
    // Kopf
    const head = 6.4; dot(c, lk.skin, 0, hy, head);
    c.fillStyle = lk.hair;
    if (back) { c.beginPath(); c.arc(0, hy - 0.4, head + 0.5, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(5.2, hy + 3.4); c.lineTo(-5.2, hy + 3.4); c.fill(); if (lk.hs === 'lang') box(c, lk.hair, -6, hy, 12, 9, 3); if (lk.hs === 'glatze') { dot(c, lk.skin, 0, hy - 1.6, 4.8); } }
    else { c.beginPath(); c.arc(0, hy - 0.5, head + 0.5, Math.PI * 1.04, Math.PI * 1.96); c.quadraticCurveTo(side ? 1 : 2, hy - 3.6, -5.4, hy - 1.4); c.fill(); if (lk.hs === 'lang') { box(c, lk.hair, -7, hy - 2, 2.6, 9, 1.3); box(c, lk.hair, 4.4, hy - 2, 2.6, 9, 1.3); } if (lk.hs === 'glatze') dot(c, lk.skin, 0, hy - 3.2, 4.4); }
    if (lk.hs === 'dutt') dot(c, lk.hair, 0, hy - 7.2, 2.8); if (lk.hs === 'locken') for (const a of [-5, -2, 2, 5]) dot(c, lk.hair, a, hy - 5 + Math.abs(a) * 0.4, 2.4);
    if (!back) { const ex = side ? 2.6 : 0; dot(c, '#22262a', -2.2 + ex, hy + 0.7, 0.85); dot(c, '#22262a', 2.3 + ex, hy + 0.7, 0.85); if (lk.acc === 'brille') { c.strokeStyle = '#333'; c.lineWidth = 0.7; c.beginPath(); c.arc(-2.2 + ex, hy + 0.7, 1.9, 0, 7); c.arc(2.3 + ex, hy + 0.7, 1.9, 0, 7); c.stroke(); } }
    if (lk.hat === 'koch') { box(c, '#ffffff', -5.6, hy - 9.4, 11.2, 5, 2.4); box(c, '#eceae4', -5.6, hy - 5.8, 11.2, 2, 0.6); }
    if (lk.hat === 'chef') { box(c, '#ffffff', -5.4, hy - 15, 10.8, 11, 3.6); box(c, '#dcd8ce', -5.4, hy - 5.8, 10.8, 2, 0.6); if (!back) box(c, '#c9402f', -4, ty - 0.6, 8, 2.6, 1); }
    if (lk.acc === 'hut') { oval(c, '#ead9ae', 0, hy - 3.8, 9, 2.4); box(c, '#ead9ae', -4.6, hy - 8.4, 9.2, 5, 2.2); }
    if (lk.helm) { c.fillStyle = '#2fa7a0'; c.beginPath(); c.arc(0, hy - 0.8, 7, Math.PI, 0); c.fill(); if (!back) box(c, '#2fa7a0', -8.5, ty + 1, 3, 10); else box(c, '#238680', -7.5, ty - 2, 15, 14, 2); }
  }
  /** Figuren werden einmal vorgezeichnet und dann nur noch kopiert – das schont den Akku */
  function person(lk, v, mode, ph, x, y, flip) {
    const q = mode === 'geh' ? Math.floor(((ph / (Math.PI * 2)) % 1) * 6) : 0, key = lk.id + v + mode + q, k = L.s * dpr * (lk.k || 1);
    let sp = sprites.get(key);
    if (!sp) {
      if (sprites.size > 900) sprites.clear();
      const c = document.createElement('canvas'); c.width = Math.ceil(30 * k); c.height = Math.ceil(48 * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 15 * k, 45 * k); drawPerson(g, lk, v, mode, (q + 0.5) / 6 * Math.PI * 2); sp = c; sprites.set(key, sp);
    }
    const w = 30 * (lk.k || 1), h = 48 * (lk.k || 1);
    if (flip) { cx.save(); cx.translate(x, 0); cx.scale(-1, 1); cx.drawImage(sp, -w / 2, y - h * 45 / 48, w, h); cx.restore(); } else cx.drawImage(sp, x - w / 2, y - h * 45 / 48, w, h);
  }
  function walker(lk, p, ph) { oval(cx, 'rgba(0,0,0,.2)', p.x, p.y, 7 * (lk.k || 1), 2.4); person(lk, p.dir === 'u' ? 'b' : p.dir === 'd' ? 'f' : 's', 'geh', ph, p.x, p.y, p.dir === 'l'); }

  /* ================= Unbewegter Hintergrund ================= */
  function drawFloor(c, st) {
    const F = st.floor, y0 = BAND, y1 = L.terrY || L.h, r = rng(5); box(c, F[0], 0, y0, L.w, y1 - y0); c.save(); c.beginPath(); c.rect(0, y0, L.w, y1 - y0); c.clip();
    if (st.pat === 'planks') for (let y = y0, i = 0; y < y1; y += 13, i++) { let x = -r() * 80; while (x < L.w) { const w = 60 + r() * 70; box(c, F[Math.floor(r() * 3)], x, y, w - 0.8, 12.2); x += w; } }
    else if (st.pat === 'fisch') { for (let y = y0 - 20, i = 0; y < y1 + 20; y += 12, i++) for (let x = -20; x < L.w + 20; x += 24) { c.save(); c.translate(x + (i % 2) * 12, y); c.rotate(i % 2 ? 0.78 : -0.78); box(c, F[(i + Math.floor(x / 24)) % 3], 0, 0, 23, 7.4); c.restore(); } }
    else if (st.pat === 'schach') { for (let y = y0, i = 0; y < y1; y += 18, i++) for (let x = 0, k = 0; x < L.w; x += 18, k++) box(c, (i + k) % 2 ? '#f4efe2' : F[0], x, y, 18, 18); }
    else if (st.pat === 'beton') { for (let i = 0; i < 46; i++) oval(c, i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)', r() * L.w, y0 + r() * (y1 - y0), 16 + r() * 34, 6 + r() * 12); for (let x = 120; x < L.w; x += 150) box(c, 'rgba(0,0,0,.12)', x, y0, 0.8, y1 - y0); }
    else { const s = st.pat === 'terra' ? 22 : st.pat === 'tatami' ? 62 : 30, hh = st.pat === 'tatami' ? 31 : s; for (let y = y0, i = 0; y < y1; y += hh, i++) for (let x = (i % 2) * -s / 2; x < L.w; x += s) { box(c, F[Math.floor(r() * 3)], x, y, s - 1, hh - 1, st.pat === 'terra' ? 1.5 : 0); if (st.pat === 'tatami') { box(c, '#5e5a34', x, y, s - 1, 1.6); box(c, '#5e5a34', x, y + hh - 2.6, s - 1, 1.6); } } }
    const g = c.createLinearGradient(0, y0, 0, y0 + 26); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); box(c, g, 0, y0, L.w, 26); c.restore();
  }
  function drawWall(c, st) {
    box(c, st.wall, 0, 0, L.w, BAND);
    if (st.brick) for (let y = 0, i = 0; y < 96; y += 7, i++) for (let x = (i % 2) * -8; x < L.w; x += 16) box(c, (i * 7 + x) % 3 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)', x, y, 15, 6);
    if (st.shoji) for (let x = 0; x < L.w; x += 26) { box(c, '#6b4a33', x, 0, 1.6, 74); box(c, '#6b4a33', x, 24, 26, 1.2); box(c, '#6b4a33', x, 49, 26, 1.2); }
    box(c, st.wall2, 0, 74, L.w, BAND - 74); box(c, light(st.wall2, 0.18), 0, 73, L.w, 2.4); for (let x = 9; x < L.w; x += 26) box(c, 'rgba(255,255,255,.05)', x, 80, 18, 30, 1);
    box(c, dark(st.wall2, 0.35), 0, BAND - 4, L.w, 4);
  }
  function drawKitchen(c, st) {
    const w = L.kw, g = vm.gear, lv = vm.up.kueche || 0;
    box(c, '#f4f6f4', 0, 0, w, 92); for (let y = 0, i = 0; y < 92; y += 8, i++) for (let x = (i % 2) * -8; x < w; x += 16) box(c, 'rgba(60,90,85,.10)', Math.max(0, x), y, 15.4, 0.7) || box(c, 'rgba(60,90,85,.10)', Math.max(0, x), y, 0.7, 8);
    const hood = c.createLinearGradient(0, 4, 0, 24); hood.addColorStop(0, '#dfe5e6'); hood.addColorStop(1, '#8d999c'); c.fillStyle = hood; c.beginPath(); c.moveTo(w * 0.24, 0); c.lineTo(w * 0.72, 0); c.lineTo(w * 0.78, 22); c.lineTo(w * 0.18, 22); c.fill(); box(c, '#6e7b7e', w * 0.18, 21, w * 0.6, 3, 1);
    for (let i = 0; i < 3 + lv; i++) { const x = w * 0.22 + i * w * 0.13; box(c, '#b9c2c4', x, 27, 1, 5); oval(c, ['#c47a45', '#5d676a', '#d59a5a', '#7c878a'][i % 4], x + 0.5, 36, 5, 4.4); }
    box(c, '#aab5b7', 0, 62, w, 30); box(c, '#cfd7d8', 0, 60, w, 4); for (let x = 6; x < w - 10; x += 34) box(c, '#93a0a3', x, 67, 28, 20, 1.5) || box(c, '#dfe5e6', x + 9, 69, 10, 1.6, 0.8);
    if (g.steinofen) { c.fillStyle = '#c98a63'; c.beginPath(); c.arc(24, 62, 23, Math.PI, 0); c.fill(); for (let i = 0; i < 5; i++) line(c, 'rgba(90,40,20,.35)', 0.8, 24, 62, 24 + Math.cos(Math.PI + i * 0.63 + 0.3) * 22, 62 + Math.sin(Math.PI + i * 0.63 + 0.3) * 22); }
    if (g.smoker) { box(c, '#3c3230', w * 0.8, 30, 16, 32, 2); box(c, '#5b4b46', w * 0.8 + 2, 34, 12, 11, 1); }
    if (g.eismaschine) { box(c, '#f0e6ee', w * 0.86, 44, 15, 18, 3); box(c, '#d784a8', w * 0.86, 44, 15, 5, 2); }
    if (g.vakuum) box(c, '#dfe5e6', w * 0.6, 54, 16, 7, 2);
    if (vm.up.kuehlraum) { box(c, '#c9d3d6', w - 25, 8, 23, 54, 2); box(c, '#a7b4b8', w - 23, 10, 19, 50, 2); box(c, '#e9eef0', w - 9, 32, 2.4, 9, 1); box(c, '#6cb8ea', w - 19, 14, 8, 3, 1); }
  }
  function drawCounter(c, st) {
    const w = L.kw;   // Pass: Edelstahl mit Wärmelampen, davor Holz
    box(c, '#e8edee', 0, 84, w, 6, 1); box(c, '#a9b5b8', 0, 89, w, 3); box(c, dark(st.wall2, 0.08), 0, 92, w, BAND - 92); for (let x = 5; x < w - 8; x += 24) box(c, 'rgba(255,255,255,.07)', x, 96, 19, 14, 1.5);
    box(c, 'rgba(0,0,0,.25)', w, 84, 3, BAND - 84);
  }
  function drawBar(c, st) {
    const x = L.kw + 12, w = L.bw, g = vm.gear;
    box(c, dark(st.wall2, 0.2), x, 6, w, 62, 2); for (const y of [24, 43]) box(c, light(st.chair, 0.25), x + 2, y, w - 4, 2);
    const r = rng(11), B = ['#7a2f3a', '#3d6b4c', '#c9973c', '#e4ddcf', '#4f6f8f', '#8a4a2a']; for (const y of [24, 43]) for (let i = 0; i < (w - 10) / 6.4; i++) { const h = 9 + r() * 5, bx = x + 5 + i * 6.4; if (r() < 0.12) continue; box(c, B[Math.floor(r() * 6)], bx, y - h, 4, h, 1.2); box(c, 'rgba(255,255,255,.28)', bx + 0.7, y - h + 2, 0.9, h - 4); }
    if (g.weinschrank) { box(c, '#1b2023', x + w - 19, 8, 17, 58, 2); for (let i = 0; i < 6; i++) { box(c, '#4b1f2b', x + w - 16, 14 + i * 8, 11, 3.6, 1.8); } box(c, 'rgba(120,190,240,.22)', x + w - 18, 9, 15, 56, 2); }
  }
  function drawBarFront(c, st) {
    const x = L.kw + 12, w = L.bw, g = vm.gear, wood = light(st.chair, 0.12);
    box(c, wood, x - 3, 84, w + 6, 6, 2); box(c, dark(wood, 0.25), x, 90, w, BAND - 90); box(c, 'rgba(255,255,255,.07)', x + 4, 94, w - 8, 17, 2); box(c, 'rgba(0,0,0,.22)', x + w, 86, 3, BAND - 86);
    if (vm.name !== 'demo') { let fs = 12; c.textAlign = 'center'; c.textBaseline = 'middle'; do { fs -= 0.5; c.font = `800 ${fs}px Bitter, Georgia, serif`; } while (fs > 5 && c.measureText(vm.name).width > w - 14); c.fillStyle = '#f7e9c8'; c.fillText(vm.name, x + w / 2, 103); }
    const big = g.siebtraeger; box(c, big ? '#d8dee0' : '#3c4447', x + 6, big ? 66 : 72, big ? 25 : 13, big ? 18 : 12, 2); if (big) { box(c, '#b5402f', x + 6, 66, 25, 4, 2); box(c, '#5d676a', x + 11, 77, 4, 5); box(c, '#5d676a', x + 21, 77, 4, 5); }
    if (g.zapfanlage) { box(c, '#d9a441', x + w * 0.52, 66, 3, 18, 1); box(c, '#d9a441', x + w * 0.52 - 6, 65, 15, 4, 2); for (const k of [-5, 0, 5]) box(c, '#2a2f33', x + w * 0.52 + k + 0.4, 60, 2, 6, 1); }
    if (vm.up.kasse) { box(c, '#20272a', x + w - 17, 72, 12, 9, 1.5); box(c, '#8fd3c4', x + w - 15.6, 73.4, 9.2, 6, 0.8); box(c, '#20272a', x + w - 13, 81, 4, 4); }
  }
  function winds() {   // Fensterplätze zwischen Theke und Tür
    const a = L.kw + 12 + L.bw + 14, b = L.doorX - 26, out = []; let x = a; const kam = vm.gear.kamin && b - a > 58;
    if (kam) { out.push({ kamin: true, x: x, w: 44 }); x += 56; }
    while (x + 34 <= b) { const w = Math.min(96, b - x < 130 ? b - x : 96); out.push({ x, w }); x += w + 12; if (b - x < 40) break; } return out;
  }
  function drawDoorAndDecor(c, st) {
    for (const f of winds()) if (f.kamin) {
      box(c, '#8b8078', f.x, 34, f.w, BAND - 38, 2); for (let y = 36, i = 0; y < BAND - 8; y += 7, i++) for (let x = f.x + (i % 2) * 5; x < f.x + f.w - 6; x += 11) box(c, 'rgba(0,0,0,.10)', x, y, 9.4, 5.6, 1); box(c, '#5e3c22', f.x - 4, 30, f.w + 8, 6, 1.5); box(c, '#1a1512', f.x + 9, 62, f.w - 18, BAND - 68, 6);
      box(c, '#e6d7b8', f.x + 5, 20, 5, 10, 1); box(c, '#b5402f', f.x + f.w - 13, 17, 8, 13, 1);
    } else { box(c, light(st.chair, 0.35), f.x - 4, 6, f.w + 8, 62, 2); }
    const x = L.doorX; box(c, dark(st.chair, 0.1), x - 21, 8, 42, BAND - 8, 3);
    if (vm.up.klima) { const k = Math.min(L.w - 82, L.kw + L.bw + 30); box(c, '#f6f8f8', k, 1, 40, 10, 3); box(c, '#cdd6d8', k + 3, 7, 34, 1.4); }
    if (st.neon) { c.save(); c.shadowColor = '#ff5fa8'; c.shadowBlur = 8; c.strokeStyle = '#ff9ccb'; c.lineWidth = 2; c.beginPath(); c.arc(L.kw + L.bw + 40, 14, 6, 0, 7); c.stroke(); c.restore(); }
    // Bilder ab Ambiente-Stufe 2
    if (vm.amb >= 2) { const px = L.kw + 4; box(c, '#d9b45a', px, 26, 7, 12, 1); }
  }
  function drawTerrace(c) {
    if (!L.terrY) return; const y = L.terrY, r = rng(9);
    box(c, '#9aa39a', 0, y, L.w, L.h - y); for (let yy = y + 12, i = 0; yy < L.h; yy += 14, i++) for (let x = (i % 2) * -13; x < L.w; x += 26) box(c, ['#a5ada3', '#949d94', '#aeb6ab'][Math.floor(r() * 3)], x, yy, 25, 13, 1.5);
    box(c, '#6b4a30', 0, y, L.w, 5); for (let x = 0; x < L.w; x += 9) { const o = L.gaps[L.gaps.length - 1].some(q => Math.abs(q - x - 4) < 12) || x < 26 || x > L.w - 30; if (!o) { dot(c, x % 2 ? '#4c8a4f' : '#5a9b57', x + 4, y - 1 + r() * 3, 5.4); } }
    if (!vm.terrOn) { box(c, 'rgba(20,30,40,.35)', 0, y + 5, L.w, L.h - y); c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '500 8.5px "Fira Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Terrasse bei diesem Wetter geschlossen', L.w / 2, y + 17); }
  }
  function drawPlants(c, st) {
    const n = Math.min(4, 1 + vm.amb), end = (L.terrY || L.h) - 6, S = [[22, end], [L.w - 22, end], [L.kw + 5, BAND + 5], [L.doorX - 28, BAND + 5]];
    for (let i = 0; i < n; i++) if (!(i === 1 && ['weihnachten', 'herbst'].includes(vm.deko))) plant(c, S[i][0], S[i][1], i + (st === STYLE.mediterran ? 9 : 0));
    if (vm.gear.kinderecke) { const x = L.w > 480 ? 62 : 52, y = end; oval(c, '#f3c84b', x, y - 5, 25, 8); oval(c, '#5fb4ee', x, y - 5, 17, 5.4); box(c, '#e2506e', x - 13, y - 14, 8, 8, 1.4); box(c, '#4fa86a', x - 4, y - 12, 7, 7, 1.4); box(c, '#5c6bc0', x - 9, y - 20, 7, 7, 1.4); dot(c, '#ff8b5a', x + 11, y - 9, 4.4); }
  }
  function plant(c, x, y, k) {
    oval(c, 'rgba(0,0,0,.2)', x, y, 9, 3); box(c, k > 8 ? '#c9784e' : '#e6ddcc', x - 5.4, y - 11, 10.8, 11, 2.4); const G = ['#3f7d4c', '#5a9b57', '#2f6b45'];
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.36; c.save(); c.translate(x, y - 11); c.rotate(a + Math.PI / 2); oval(c, G[(i + k) % 3], 0, -9, 3, 9.6); c.restore(); }
  }
  function drawDeko(c) {
    const k = vm.deko; if (!k) return; const W2 = L.w, end = (L.terrY || L.h);
    const gar = (cols, step, r) => { for (let x = 0; x < W2; x += 74) { c.strokeStyle = '#3f6b45'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, 2); c.quadraticCurveTo(x + 37, 17, x + 74, 2); c.stroke(); for (let i = 1; i < 6; i++) { const t = i / 6; dot(c, cols[i % cols.length], x + t * 74, 2 + 4 * 7.5 * t * (1 - t) + 1, r); } } };
    if (k === 'weihnachten') {
      gar(['#d9402f', '#f2c14b'], 0, 2.2); const x = W2 - 26, y = end - 6; box(c, '#6b4526', x - 3, y - 8, 6, 8);
      for (let i = 0; i < 3; i++) { c.fillStyle = ['#2f6b45', '#377a4f', '#408a59'][i]; c.beginPath(); c.moveTo(x, y - 52 + i * 11); c.lineTo(x + 11 + i * 4, y - 30 + i * 11); c.lineTo(x - 11 - i * 4, y - 30 + i * 11); c.fill(); }
      for (const [a, b, q] of [[-6, -34, 0], [5, -30, 1], [-10, -20, 2], [9, -17, 0], [0, -22, 1], [-3, -12, 0]]) dot(c, ['#e2483a', '#f2c14b', '#7fc4f0'][q], x + a, y + b, 2.2); box(c, '#c9402f', x - 20, y - 8, 9, 8, 1); box(c, '#f4e3b0', x - 16.4, y - 8, 2, 8);
    } else if (k === 'fruehling') gar(['#f59ab5', '#f7d154', '#fff4f0'], 0, 2.6);
    else if (k === 'sommer') gar(['#f7d63b', '#f7d63b', '#ffffff'], 0, 3);
    else if (k === 'herbst') { gar(['#d9702f', '#b5402f', '#e0a83a'], 0, 2.8); for (const [x, s] of [[W2 - 24, 1], [W2 - 38, 0.7]]) { oval(c, '#e07b2f', x, end - 11, 10 * s, 7.4 * s); oval(c, '#ee9142', x, end - 11, 5 * s, 7.4 * s); box(c, '#4f7a3f', x - 1, end - 11 - 10 * s, 2.4, 4); } }
    else gar(['#fff2c9', '#e9f3ff'], 0, 1.8);
  }
  function renderStatic() {
    stat = document.createElement('canvas'); stat.width = cv.width; stat.height = cv.height; const c = stat.getContext('2d'), k = L.s * dpr, st = STYLE[vm.decor] || STYLE.standard; c.setTransform(k, 0, 0, k, 0, 0);
    drawFloor(c, st); drawTerrace(c); drawWall(c, st); drawKitchen(c, st); drawBar(c, st); drawDoorAndDecor(c, st); drawDeko(c); drawPlants(c, st);
    if (vm.clean < 62) { const r = rng(3); for (let i = 0; i < (62 - vm.clean) * 0.9; i++) oval(c, `rgba(70,48,28,${0.1 + r() * 0.14})`, 16 + r() * (L.w - 32), BAND + 14 + r() * (L.h - BAND - 24), 1.4 + r() * 3.4, 0.9 + r() * 1.6); }
  }

  /* ================= Fenster: Himmel, Wetter, Landschaft ================= */
  function skyAt(h) {   // h = Stunde mit Nachkommastellen
    const s = (vm.month >= 4 && vm.month <= 7) ? [5, 7, 20, 22.3] : (vm.month >= 10 || vm.month <= 1) ? [7, 8.6, 15.8, 17.4] : [6, 7.6, 18.2, 20];
    const n = h < s[0] || h > s[3] ? 1 : h < s[1] ? 1 - (h - s[0]) / (s[1] - s[0]) : h > s[2] ? (h - s[2]) / (s[3] - s[2]) : 0, dusk = n > 0 && n < 1 ? Math.sin(n * Math.PI) : 0, grey = { sonnig: 0, heiter: 0.12, bewoelkt: 0.5, regen: 0.68, gewitter: 0.85, schnee: 0.45, sturm: 0.75 }[vm.cond] || 0;
    let top = mix(mix('#6db3e8', '#93a4ad', grey), '#0f1b33', n), bot = mix(mix('#cfeaf7', '#c3ccd0', grey), '#22304d', n); if (dusk) { bot = mix(bot, '#ff9a62', dusk * 0.75 * (1 - grey * 0.6)); top = mix(top, '#7a5c9c', dusk * 0.4); } return { top, bot, n };
  }
  function drawWindows(sky) {
    const F = winds().filter(f => !f.kamin); if (!F.length) return; const c = cx, x = F[0].x, w = F[F.length - 1].x + F[F.length - 1].w - x; c.save(); c.beginPath(); for (const f of F) c.rect(f.x, 10, f.w, 54); c.clip(); const g = c.createLinearGradient(0, 10, 0, 64); g.addColorStop(0, sky.top); g.addColorStop(1, sky.bot); c.fillStyle = g; c.fillRect(x, 10, w, 54);
    const r = rng(77), nt = sky.n > 0.55, b = mix('#7f9aa0', '#141d2e', sky.n);
    if (nt && ['sonnig', 'heiter'].includes(vm.cond)) for (let i = 0; i < w / 7; i++) dot(c, `rgba(255,255,255,${0.4 + 0.4 * Math.sin(clock * 1.5 + i * 2)})`, x + r() * w, 12 + r() * 26, 0.6);
    if (!nt && vm.cond === 'sonnig') { dot(c, 'rgba(255,236,170,.4)', x + Math.min(w * 0.72, 66), 22, 10); dot(c, '#fff0b8', x + Math.min(w * 0.72, 66), 22, 5.6); }
    if (vm.loc === 'kueste') { box(c, mix('#4f96b8', '#13233a', sky.n), x, 46, w, 20); for (let i = 0; i < w / 14; i++) box(c, 'rgba(255,255,255,.25)', x + ((i * 17 + clock * 5) % (w + 10)) - 5, 49 + (i % 5) * 3, 7, 0.8); if (w > 40) { box(c, '#f4efe6', x + 8, 28, 5, 19); box(c, '#c9402f', x + 8, 33, 5, 4); box(c, '#c9402f', x + 8, 41, 5, 4); box(c, nt ? '#ffe9a0' : '#5d676a', x + 7.4, 25, 6.2, 3.6); if (nt) { c.save(); c.globalAlpha = 0.2; c.translate(x + 10.5, 27); c.rotate(clock * 0.7); c.fillStyle = '#fff3c0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(60, -8); c.lineTo(60, 8); c.fill(); c.restore(); } } }
    else if (vm.loc === 'dorf') { for (let i = 0; i * 74 < w + 40; i++) oval(c, mix(i % 2 ? '#7fae6c' : '#6b9c5c', i % 2 ? '#1a2b2a' : '#152422', sky.n), x + i * 74 + 10, 72, 58, 20 + (i * 7 % 9)); const q = x + Math.min(30, w * 0.4); box(c, b, q, 38, 8, 14); c.beginPath(); c.moveTo(q - 1, 38); c.lineTo(q + 4, 27); c.lineTo(q + 9, 38); c.fillStyle = b; c.fill(); for (let i = 0; i < 4; i++) { const hx = q + 10 + i * 19; box(c, i % 2 ? b : dark(b, 0.12), hx, 45 + (i % 2) * 2, 14, 10); if (nt) box(c, '#ffd98c', hx + 4, 48 + (i % 2) * 2, 2.4, 2.4); } }
    else { let q = x - 2; while (q < x + w) { const bw = 9 + r() * 9, bh = 16 + r() * 26; box(c, b, q, 66 - bh, bw, bh); for (let yy = 66 - bh + 3; yy < 60; yy += 5) for (let xx = q + 2; xx < q + bw - 2; xx += 4) if (nt ? r() < 0.45 : r() < 0.2) box(c, nt ? '#ffd98c' : 'rgba(255,255,255,.35)', xx, yy, 1.8, 2.4); q += bw + 1.5; } }
    for (const p of passers) { const px = p.x; if (px > x - 10 && px < x + w + 10) { c.globalAlpha = 0.85; box(c, mix(p.c, '#1a2336', sky.n * 0.7), px - 4.5, 50, 9, 18, 4); dot(c, mix(p.s, '#1a2336', sky.n * 0.6), px, 46, 4); if (vm.cond === 'regen' || vm.cond === 'gewitter') { c.fillStyle = p.u; c.beginPath(); c.arc(px, 41, 9, Math.PI, 0); c.fill(); } c.globalAlpha = 1; } }
    if (['regen', 'gewitter', 'sturm'].includes(vm.cond)) { c.strokeStyle = 'rgba(210,230,245,.6)'; c.lineWidth = 0.8; c.beginPath(); for (let i = 0; i < w / 2.6; i++) { const a = (r() * w + clock * 26) % w, yy = 10 + ((r() * 54 + clock * (95 + r() * 40)) % 56); c.moveTo(x + a, yy); c.lineTo(x + a - (vm.cond === 'sturm' ? 5 : 1.6), yy + 5); } c.stroke(); }
    if (vm.cond === 'schnee') for (let i = 0; i < w / 2.4; i++) dot(c, 'rgba(255,255,255,.9)', x + (r() * w + Math.sin(clock + i) * 4 + w) % w, 10 + ((r() * 54 + clock * (9 + r() * 9)) % 56), 0.7 + r() * 0.7);
    if (flash > 0) box(c, `rgba(255,255,255,${flash})`, x, 10, w, 54); for (const f of F) { c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(f.x + f.w * 0.15, 64); c.lineTo(f.x + f.w * 0.4, 10); c.lineTo(f.x + f.w * 0.52, 10); c.lineTo(f.x + f.w * 0.27, 64); c.fill(); } c.restore();
    const st = STYLE[vm.decor] || STYLE.standard, fr = light(st.chair, 0.55); for (const f of F) { const n = f.w > 70 ? 3 : 2; for (let i = 1; i < n; i++) box(c, fr, f.x + f.w * i / n - 1, 10, 2, 54); box(c, fr, f.x, 33, f.w, 1.8); box(c, light(st.chair, 0.45), f.x - 5, 63, f.w + 10, 4, 1); }
  }
  function drawDoor(sky) {
    const c = cx, x = L.doorX, o = doorOpen, st = STYLE[vm.decor] || STYLE.standard; box(c, sky.bot, x - 17, 12, 34, BAND - 12); box(c, mix('#8f988f', '#1a2336', sky.n), x - 17, 88, 34, BAND - 88);
    const w = 34 * (1 - o * 0.72); box(c, light(st.chair, 0.2), x - 17, 12, w, BAND - 13, 1); box(c, `rgba(190,225,240,${0.55 - sky.n * 0.3})`, x - 17 + w * 0.14, 18, w * 0.72, 48, 1); box(c, '#e0b04a', x - 17 + w * 0.82, 66, 2, 9, 1);
    if (w > 20) { c.save(); c.translate(x - 17 + w / 2, 42); c.rotate(Math.sin(clock * 1.3) * 0.03); box(c, vm.open ? '#2f8a57' : '#b5402f', -12, -5, 24, 11, 2); c.fillStyle = '#fff'; c.font = '700 6.6px "Fira Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(vm.open ? 'OFFEN' : 'ZU', 0, 0.8); c.restore(); }
  }

  /* ================= Tische und Gäste ================= */
  /** Sitzplätze eines Tisches: oben (Blick nach vorn) und unten (Rücken zu uns) */
  function seatsAt(sp) {
    const n = sp.size / 2, out = []; for (let i = 0; i < n; i++) { const x = sp.x + (i - (n - 1) / 2) * 27; out.push({ x, y: sp.y - 12, s: 'f' }, { x, y: sp.y + 33, s: 'b' }); } return out;
  }
  function drawChair(x, y, s, st, up) {
    const c = cx, k = st.chair; if (up) { box(c, k, x - 7, y - 26, 14, 9, 3); line(c, dark(k, 0.2), 1.6, x - 5, y - 26, x - 5, y - 34); line(c, dark(k, 0.2), 1.6, x + 5, y - 26, x + 5, y - 34); return; }
    if (s === 'f') { box(c, dark(k, 0.1), x - 9, y - 13, 18, 14, 4); box(c, light(k, 0.12), x - 9, y - 13, 18, 3.4, 1.7); } else { oval(c, 'rgba(0,0,0,.18)', x, y + 1, 9, 3); box(c, light(k, 0.1), x - 8, y - 12, 16, 13, 4); box(c, light(k, 0.22), x - 8, y - 12, 16, 3, 1.5); }
  }
  function drawTable(sp, st, g, held) {
    const c = cx, w = sp.w, x = sp.x - w / 2, y = sp.y - 12, T = sp.terr ? '#e9ece8' : st.table;
    oval(c, 'rgba(0,0,0,.22)', sp.x, y + 34, w / 2 + 3, 5); box(c, dark(T, 0.35), sp.x - 3, y + 24, 6, 10, 2);
    box(c, dark(T, 0.2), x, y + 5, w, 26, 6); box(c, T, x, y, w, 26, 6);
    if (st.cloth === 'weiss' && !sp.terr) { box(c, '#e9e3d3', x, y + 22, w, 8, 4); box(c, '#fdfbf5', x, y, w, 25, 6); }
    else if (st.cloth === 'karo' && !sp.terr) { c.save(); rr(c, sp.x - 9, y, 18, 26, 1); c.clip(); box(c, '#f4ece0', sp.x - 9, y, 18, 26); for (let i = 0; i < 6; i++) { box(c, 'rgba(190,60,45,.55)', sp.x - 9 + i * 6, y, 3, 26); box(c, 'rgba(190,60,45,.45)', sp.x - 9, y + i * 6, 18, 3); } c.restore(); }
    else if (st.cloth === 'laeufer' && !sp.terr) { box(c, '#e4d6b6', x + 2, y + 7, w - 4, 11, 1.5); box(c, '#f5ebd2', x + 2, y + 7, w - 4, 9.4, 1.5); box(c, vm.accent, x + 2, y + 8.4, w - 4, 0.9); box(c, vm.accent, x + 2, y + 14, w - 4, 0.9); }
    else { box(c, 'rgba(255,255,255,.12)', x + 4, y + 3, w - 8, 2, 1); }
    if (held) { box(c, '#fff', sp.x - 8, y + 6, 16, 9, 1.4); box(c, vm.accent, sp.x - 8, y + 6, 16, 2.6, 1.2); box(c, '#9aa39a', sp.x - 5, y + 11, 10, 1.2, 0.6); }
    else if (!g && vm.amb >= 1) candle(sp.x, y + 12, sp.terr && vm.day > 0.5);
  }
  function candle(x, y, off) { box(cx, '#f7efe0', x - 1.8, y - 3, 3.6, 5, 1); if (!off) { const f = Math.sin(clock * 9 + x) * 0.5; oval(cx, '#ffb84a', x, y - 5.6 - f * 0.3, 1.5, 2.6 + f * 0.4); oval(cx, '#fff0b8', x, y - 5, 0.7, 1.3); } }
  function drawMeal(s, g, i) {   // Teller, Glas und Dampf vor einem Gast
    const y = s.s === 'f' ? s.y + 7.5 : s.y - 25.5, x = s.x, c = cx; if (g.state !== 'seated') { box(c, ['#7a2f3a', '#e8b84a', '#cfe8f2', '#5a3a28'][(hash(g.id) + i) % 4], x + 7.4, y - 5.6, 3, 5, 1); box(c, 'rgba(255,255,255,.45)', x + 7.4, y - 6.4, 3, 1, 0.5); }
    if (!g.plates) return; oval(c, 'rgba(0,0,0,.16)', x, y + 1, 7, 4); oval(c, '#ffffff', x, y, 6.8, 4); oval(c, '#e8ece9', x, y, 5, 2.9);
    const left = g.state === 'paying' ? 0 : clamp(1 - g.ate, 0.12, 1), F = FOOD.H; if (left > 0) { oval(c, F[(hash(g.id) + i) % F.length], x - 0.8, y - 0.5, 3.6 * left + 0.5, 2.1 * left + 0.3); oval(c, FOOD.V[(i + 1) % 3], x + 1.8, y + 0.3, 1.7 * left, 1.1 * left); }
    if (left > 0.7 && !still) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.8; c.beginPath(); const t = clock * 2 + i; c.moveTo(x, y - 3); c.quadraticCurveTo(x + Math.sin(t) * 2, y - 7, x + Math.sin(t + 1) * 1.5, y - 11); c.stroke(); }
  }
  function bubble(x, y, g) {
    const c = cx, k = RING[g.state]; if (!k) return; const b = still ? 0 : Math.sin(clock * 2.4 + x) * 1.2, late = g.wait > 0.7; y += b;
    c.fillStyle = late && Math.sin(clock * 7) > 0 ? '#ffe1da' : '#ffffff'; c.beginPath(); c.arc(x, y, 8.6, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 3, y + 7.4); c.lineTo(x, y + 12); c.lineTo(x + 3, y + 7.4); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.1)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.strokeStyle = k; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (g.state === 'paying' ? 1 : clamp(g.wait, 0.04, 1))); c.stroke();
    if (g.state === 'paying') { c.fillStyle = '#1d5c88'; c.font = '700 9px "Fira Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('€', x, y + 0.6); }
    else if (g.state === 'ordered') { line(c, '#a33c22', 1.3, x - 2.4, y - 3.6, x - 2.4, y + 3.8); line(c, '#a33c22', 1, x - 3.8, y - 3.6, x - 3.8, y - 1.4); line(c, '#a33c22', 1, x - 1, y - 3.6, x - 1, y - 1.4); line(c, '#a33c22', 1.3, x + 2.4, y - 3.6, x + 2.4, y + 3.8); oval(c, '#a33c22', x + 2.8, y - 1.8, 1.1, 2.2); }
    else { line(c, '#8a5a00', 1.7, x, y - 3.6, x, y + 0.6); dot(c, '#8a5a00', x, y + 3.3, 1.05); }
  }
  function heart(x, y, s, col) { const c = cx; c.fillStyle = col; c.beginPath(); c.moveTo(x, y + 3.4 * s); c.bezierCurveTo(x - 5 * s, y - 0.6 * s, x - 2.6 * s, y - 4 * s, x, y - 1.4 * s); c.bezierCurveTo(x + 2.6 * s, y - 4 * s, x + 5 * s, y - 0.6 * s, x, y + 3.4 * s); c.fill(); }

  /* ================= Abgleich mit dem Spielstand ================= */
  const doorPos = () => ({ x: L.doorX, y: BAND + 5, lane: 0 });
  const passPos = () => ({ x: L.kw * (0.3 + Math.random() * 0.5), y: L.lanes[0], lane: 0 });
  function spotOf(g) { const sp = g.tables && L.spots[g.tables[0]]; return sp || null; }
  function placeGroup(v) {   // Sitzplätze auf die Mitglieder verteilen (bei zwei Tischen über beide)
    const seats = []; for (const id of v.g.tables || []) if (L.spots[id]) seats.push(...seatsAt(L.spots[id])); v.seats = seats.slice(0, v.g.size); v.sp = spotOf(v.g);
  }
  function sync(m) {
    const old = vm, relayout = !old || old.sig !== m.sig; vm = m;
    if (relayout || !L) { relay(); } else if (old.look !== m.look) renderStatic();
    const seen = new Set();
    for (const g of m.groups) {
      seen.add(g.id); let v = vis.get(g.id);
      if (!v) {
        v = { g, looks: Array.from({ length: Math.min(g.size, 8) }, (_, i) => Object.assign(lookFor(g.seg, g.id, i, g.size), { id: g.id + i })), mode: 'sit', t: 0, state: g.state, plates: g.state === 'eating' || g.state === 'paying' }; vis.set(g.id, v);
        if (g.takeaway) { v.looks.length = 1; if (g.delivery) { v.looks[0].helm = true; v.looks[0].acc = ''; v.looks[0].top = '#2fa7a0'; } }
        placeGroup(v); if (!first && !still) enter(v);
      }
      if (v.state !== g.state && v.mode !== 'out') {
        if (g.state === 'ordered' && v.sp) serve(v.sp, 'block', 2.4);
        if (g.state === 'eating' && v.sp) { if (first || still) v.plates = true; else { v.plates = false; serve(v.sp, 'teller', 1.4, () => { v.plates = true; }); setTimeout(() => { v.plates = true; }, 14000); } }
        if (g.state === 'paying' && v.sp) serve(v.sp, 'karte', 2);
        if (g.state === 'paying') v.plates = true; v.state = g.state;
      }
      const same = v.g.tables === g.tables || String(v.g.tables) === String(g.tables); v.g = g; if (!same || relayout) placeGroup(v);
    }
    for (const [id, v] of vis) if (!seen.has(id) && v.mode !== 'out') { if (still || first) vis.delete(id); else leave(v, paid[id]); delete paid[id]; }
    crewSync(m); first = false;
  }
  function enter(v) {
    const d = doorPos(), t = v.g.takeaway ? queuePos(v) : v.sp ? { x: v.sp.x + (hash(v.g.id) % 9 - 4), y: L.lanes[v.sp.lane], lane: v.sp.lane } : null; if (!t) return;
    v.mode = 'in'; v.t = 0; v.path = route(d, t); v.len = pathLen(v.path); doorOpen = 1;
  }
  function leave(v, p) {
    const d = doorPos(), s = v.g.takeaway ? queuePos(v) : v.sp ? { x: v.sp.x, y: L.lanes[v.sp.lane], lane: v.sp.lane } : null; if (!s) { vis.delete(v.g.id); return; }
    v.mode = 'out'; v.t = 0; v.path = route(s, d); v.len = pathLen(v.path); v.angry = p && p.angry; v.happy = p && !p.angry && p.score > 74;
    const at = v.sp ? { x: v.sp.x, y: v.sp.y - 34 } : { x: s.x, y: s.y - 36 };
    if (p && !p.angry && p.total > 0) floats.push({ x: at.x, y: at.y, t: 0, txt: '+' + Math.round(p.total) + ' €', c: '#ffffff', b: '#2f8a57' }); else if (p && p.angry) floats.push({ x: at.x, y: at.y, t: 0, txt: 'Verärgert', c: '#ffffff', b: '#c63d22' });
  }
  const queuePos = v => { const n = hash(v.g.id) % 4; return { x: L.kw + 22 + n * Math.min(20, L.bw / 4.6), y: L.lanes[0] + 5 + (n % 2) * 3, lane: 0 }; };
  function serve(sp, carry, stay, cb) {   // nächste freie Servicekraft losschicken
    if (!waiters.length || still) { if (cb) cb(); return; }
    const w = waiters.reduce((a, b) => (b.jobs.length < a.jobs.length ? b : a)), to = { x: sp.x + (Math.random() < 0.5 ? -1 : 1) * (sp.w / 2 + 4), y: L.lanes[sp.lane], lane: sp.lane };
    if (carry === 'teller') w.jobs.push({ to: passPos(), stay: 0.6, carry: null }); w.jobs.push({ to, stay, carry, cb }); if (carry === 'block') w.jobs.push({ to: passPos(), stay: 0.8, carry: 'block' });
  }
  function crewSync(m) {
    const n = Math.min(5, m.crew.wait + (m.crew.boss === 'service' ? 0 : 0)), home = i => ({ x: clamp(L.kw * 0.35 + i * 30, 20, L.w - 70), y: L.lanes[0], lane: 0 });
    while (waiters.length > n) waiters.pop();
    while (waiters.length < n) { const i = waiters.length, h = home(i); waiters.push({ lk: crewLook('wait', i), x: h.x, y: h.y, lane: 0, home: h, jobs: [], dir: 'd', ph: i * 2, idle: 2 + i * 3 }); }
    const want = Math.min(m.gear.kinder ? 5 : 5, m.crew.cook + m.crew.chef), W2 = L.kw - (m.crew.wash ? 34 : 0) - 14;
    cooks = Array.from({ length: want }, (_, i) => { const o = cooks[i] || { x: 0, ph: i * 1.7, t: 0 }; o.lk = i < m.crew.chef ? crewLook('chef', i) : crewLook('cook', i); o.a = 16 + W2 / Math.max(1, want) * i; o.b = o.a + W2 / Math.max(1, want) - 10; if (!o.x) o.x = (o.a + o.b) / 2; return o; });
    const bt = m.crew.boss;
    if (!bt) boss = null; else if (!boss || boss.task !== bt) { const h = { x: clamp(L.kw * 0.8, 30, L.w - 60), y: L.lanes[0], lane: 0 }; boss = { lk: Object.assign(crewLook('boss', 0), { hat: bt === 'kueche' ? 'chef' : null, hs: 'kurz' }), task: bt, x: h.x, y: h.y, lane: 0, home: h, jobs: [], dir: 'd', ph: 0, idle: 0.5, me: true }; }
  }

  /* ================= Bewegung ================= */
  function stepWalker(w, dt, speed) {
    if (!w.path) {
      if (w.stay > 0) { w.stay -= dt; w.dir = 'u'; if (w.stay <= 0 && w.job) { if (w.job.cb) w.job.cb(); w.job = null; w.carry = null; } return false; }
      const j = w.jobs.shift();
      if (j) { w.job = j; w.path = route(w, j.to); w.len = pathLen(w.path); w.d = 0; w.carry = j.carry; w.goal = j.to; }
      else if (Math.hypot(w.x - w.home.x, w.y - w.home.y) > 6 && !w.roam) { w.path = route(w, w.home); w.len = pathLen(w.path); w.d = 0; w.goal = w.home; w.carry = null; }
      else { w.dir = 'd'; w.idle -= dt; if (w.idle <= 0) { w.idle = 5 + Math.random() * 9; idleJob(w); } return false; }
    }
    w.d += dt * speed; w.ph += dt * 9; const p = along(w.path, w.d); w.x = p.x; w.y = p.y; w.dir = p.dir;
    if (w.d >= w.len) { w.path = null; w.lane = w.goal.lane; w.stay = w.job ? w.job.stay : 0.01; } return true;
  }
  function idleJob(w) {
    const busy = [...vis.values()].filter(v => v.mode === 'sit' && v.sp); if (w.me && w.task === 'putzen') { const ks = Object.values(L.spots); const s = ks[Math.floor(Math.random() * ks.length)]; if (s) w.jobs.push({ to: { x: clamp(s.x + 20, 16, L.w - 16), y: L.lanes[s.lane], lane: s.lane }, stay: 2.5, carry: 'besen' }); w.idle = 0.4; return; }
    if (!busy.length) return; const v = busy[Math.floor(Math.random() * busy.length)], j = { to: { x: v.sp.x + (Math.random() < 0.5 ? -1 : 1) * (v.sp.w / 2 + 4), y: L.lanes[v.sp.lane], lane: v.sp.lane }, stay: 1.6, carry: w.me && w.task === 'gaeste' ? 'gruss' : 'glas' };
    if (w.me && w.task === 'gaeste') { j.stay = 3; j.cb = () => floats.push({ x: v.sp.x, y: v.sp.y - 40, t: 0, heart: true }); w.idle = 1; } w.jobs.push(j);
  }
  function step(dt) {
    clock += dt; let busy = false; doorOpen = Math.max(0, doorOpen - dt * 0.7);
    for (const [id, v] of vis) if (v.mode !== 'sit') { v.t += dt; busy = true; const end = v.len / 62 + v.looks.length * 0.32 + 0.5; if (v.mode === 'in' && v.t < 1.4 || v.mode === 'out' && v.t > end - 1.6) doorOpen = Math.min(1, doorOpen + dt * 4); if (v.t > end) { if (v.mode === 'in') v.mode = 'sit'; else vis.delete(id); } }
    for (const w of waiters) if (stepWalker(w, dt, 72)) busy = true;
    if (boss && !['kueche', 'spuelen'].includes(boss.task) && stepWalker(boss, dt, 64)) busy = true;
    for (const c of cooks) { c.ph += dt * (vm.kq ? 7 : 1.4); c.t -= dt; if (c.t <= 0) { c.t = 2 + Math.random() * 4; c.to = c.a + Math.random() * Math.max(4, c.b - c.a); } if (c.to != null && vm.kq && Math.abs(c.to - c.x) > 1) { c.x += Math.sign(c.to - c.x) * dt * 22; busy = true; } }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; busy = true; if (floats[i].t > 2.4) floats.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.l) parts.splice(i, 1); }
    if (vm.kq && Math.random() < dt * (1.5 + Math.min(5, vm.kq * 0.4))) parts.push({ x: 14 + Math.random() * (L.kw - 40), y: 60, vx: (Math.random() - 0.5) * 4, vy: -9 - Math.random() * 6, t: 0, l: 1.8, r: 2 + Math.random() * 2.4 });
    if (vm.day > 0.15 && Math.random() < dt * 0.16 && passers.length < 3) { const r = Math.random() < 0.5; passers.push({ x: r ? L.w + 12 : L.kw + L.bw, v: r ? -16 : 16, c: ['#4d6f8f', '#a35a4a', '#6b7f5a', '#8a6a9a'][Math.floor(Math.random() * 4)], s: SKIN[Math.floor(Math.random() * 6)], u: ['#c9402f', '#2f6f8f', '#e0a83a'][Math.floor(Math.random() * 3)] }); }
    for (let i = passers.length - 1; i >= 0; i--) { const p = passers[i]; p.x += p.v * dt; if (p.x < L.kw + L.bw - 14 || p.x > L.w + 16) passers.splice(i, 1); else busy = busy || true; }
    if (vm.cond === 'gewitter') { if (flash > 0) flash = Math.max(0, flash - dt * 3); else if (Math.random() < dt * 0.12) flash = 0.9; }
    glow = 0.5 + Math.sin(clock * 11) * 0.12 + Math.sin(clock * 17.3) * 0.08; return busy || ['regen', 'schnee', 'gewitter', 'sturm'].includes(vm.cond);
  }

  /* ================= Bild zeichnen ================= */
  function carryItem(w) {
    const k = w.carry; if (!k) return; const s = w.dir === 'l' ? -1 : 1, x = w.x + 10 * s, y = w.y - 17; if (w.dir === 'u' && !w.stay) return;
    if (k === 'teller') { oval(cx, '#c9d0d2', x, y, 8, 2.6); oval(cx, '#fff', x - 2.4, y - 1.8, 4, 1.8); oval(cx, '#d2743c', x - 2.4, y - 2.4, 2.2, 1.1); oval(cx, '#fff', x + 3, y - 1.4, 3.6, 1.6); }
    if (k === 'glas') { oval(cx, '#c9d0d2', x, y, 7, 2.2); box(cx, 'rgba(230,240,250,.9)', x - 3, y - 7, 2.6, 6, 0.8); box(cx, '#b5402f', x + 1, y - 6, 2.6, 5, 0.8); }
    if (k === 'block') box(cx, '#fff8de', x - 3, y - 6, 5, 7, 0.8); if (k === 'karte') box(cx, '#22282b', x - 3, y - 6, 5, 7.6, 1);
    if (k === 'besen') { line(cx, '#b98a58', 1.6, x - 2 * s, y - 14, x + 4 * s, w.y - 2); box(cx, '#e0a83a', x + 4 * s - 5, w.y - 4, 10, 4, 1); }
  }
  function draw() {
    const c = cx, k = L.s * dpr, st = STYLE[vm.decor] || STYLE.standard, sky = skyAt(vm.hour); vm.day = 1 - sky.n;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(stat, 0, 0); c.setTransform(k, 0, 0, k, 0, 0);
    drawWindows(sky); for (const f of winds()) if (f.kamin && vm.cold && vm.open) { const fx = f.x + f.w / 2; for (let i = 0; i < 5; i++) oval(c, ['#ff7a2f', '#ffb84a', '#ffe08a'][i % 3], fx - 8 + i * 4, 104 - Math.abs(Math.sin(clock * 6 + i * 2)) * 7, 4.4, 8 + Math.sin(clock * 8 + i) * 2.4); line(c, '#5e3c22', 4, fx - 10, 109, fx + 10, 107); }
    drawDoor(sky);
    // Küche: Glut, Dampf, Köche hinter dem Pass
    if (vm.gear.steinofen) { c.fillStyle = `rgba(255,${120 + glow * 60},40,${0.75 + glow * 0.2})`; c.beginPath(); c.arc(24, 62, 10, Math.PI, 0); c.fill(); }
    if (vm.gear.holzgrill && vm.kq) for (let i = 0; i < 5; i++) oval(c, i % 2 ? '#ff7a2f' : '#ffc04a', L.kw * 0.44 + i * 5, 58 - Math.abs(Math.sin(clock * 7 + i)) * 3, 2.2, 4);
    for (const p of parts) dot(c, `rgba(255,255,255,${0.24 * (1 - p.t / p.l)})`, p.x, p.y, p.r * (1 + p.t));
    for (const q of cooks) { const act = vm.kq > 0, bob = act && !still ? Math.abs(Math.sin(q.ph)) * 1.2 : 0; person(q.lk, 'f', 'steh', 0, q.x, 97 - bob, false); if (act) { const a = Math.sin(q.ph); line(c, '#3a4046', 2, q.x + 7, 78 - a * 2, q.x + 15, 78 - a * 3); oval(c, '#2a2f33', q.x + 18, 78 - a * 3, 5.4, 2); if (a > 0.55) oval(c, '#e0912f', q.x + 18, 71 - a * 4, 3, 1.6); if (vm.gear.wokherd || a < -0.7) oval(c, 'rgba(255,150,50,.75)', q.x + 18, 82, 4.4, 2.4); } }
    if (boss && boss.task === 'kueche') { const b = Math.abs(Math.sin(clock * 5)); person(boss.lk, 'f', 'steh', 0, L.kw * 0.5, 97 - b, false); meMark(L.kw * 0.5, 47 - b); }
    if (vm.crew.wash || (boss && boss.task === 'spuelen')) { const wx = L.kw - 20, m = boss && boss.task === 'spuelen' && !vm.crew.wash; person(m ? boss.lk : crewLook('wash', 0), 'f', 'steh', 0, wx, 97 - Math.abs(Math.sin(clock * 3)) * 0.8, false); if (boss && boss.task === 'spuelen') { if (!m) person(boss.lk, 'f', 'steh', 0, wx - 20, 97, false); meMark(m ? wx : wx - 20, 47); } }
    c.drawImage(front, 0, 0, L.w, L.h);
    // Wärmelampen und Bons am Pass
    const nb = Math.min(Math.floor(L.kw / 15) - 1, vm.bons.length); box(c, '#8d999c', 4, 48, L.kw - 8, 2.2, 1); for (let i = 0; i < nb; i++) { const b = vm.bons[i], x = 9 + i * 15, sw = still ? 0 : Math.sin(clock * 1.7 + i) * 0.05; c.save(); c.translate(x + 5, 49); c.rotate(sw); box(c, b.late ? '#ffd9cf' : '#fffbea', -5.4, 0, 10.8, 15, 0.8); for (let q = 0; q < Math.min(4, b.n); q++) box(c, '#9aa39a', -3.6, 3 + q * 2.8, 5 + (q % 2) * 2, 1, 0.4); c.restore(); }
    const dn = Math.min(14, Math.round(vm.dirty / 7)); for (let i = 0; i < dn; i++) oval(c, i % 2 ? '#ffffff' : '#e3e7e4', L.kw - 14, 84 - i * 1.9, 7, 1.8);
    if (vm.crew.bar) { const bx = L.kw + 12 + L.bw * 0.5 + Math.sin(clock * 0.6) * L.bw * 0.2; c.save(); c.beginPath(); c.rect(L.kw + 9, 0, L.bw + 6, 84); c.clip(); person(crewLook('bar', 0), 'f', 'steh', 0, bx, 100, false); if (vm.gcount) box(c, '#cfd6d8', bx + 8, 66 + Math.sin(clock * 12) * 3, 4, 8, 1.4); c.restore(); }
    lightFloor(sky);
    // Alles auf dem Boden, von hinten nach vorn
    const D = []; const byT = {}; for (const v of vis.values()) if (v.mode === 'sit' && !v.g.takeaway) for (const id of v.g.tables || []) byT[id] = v;
    for (const id in L.spots) {
      const sp = L.spots[id], v = byT[id], shut = sp.terr && !vm.terrOn, up = !vm.open && !vm.gcount && !vm.staff, all = seatsAt(sp), my = v ? v.seats.filter(s => all.some(q => q.x === s.x && q.y === s.y)) : [];
      D.push([sp.y - 13, () => all.forEach(s => { if (s.s !== 'f') return; if (up || shut) return; drawChair(s.x, s.y + 1, 'f', st); const i = v ? v.seats.indexOf(my.find(q => q.x === s.x && q.y === s.y)) : -1; if (i >= 0 && v.looks[i]) guest(v, i, s); })]);
      D.push([sp.y + 14, () => { drawTable(sp, st, v, vm.held.has(id)); if (v) my.forEach(s => drawMeal(s, Object.assign(v.g, { plates: v.plates }), v.seats.indexOf(s))); if (up || shut) all.forEach(s => { if (s.s === 'f') drawChair(s.x, s.y + 16, 'f', st, true); }); }]);
      D.push([sp.y + 30, () => all.forEach(s => { if (s.s !== 'b' || up || shut) return; const i = v ? v.seats.indexOf(my.find(q => q.x === s.x && q.y === s.y)) : -1; if (i >= 0 && v.looks[i]) guest(v, i, s); drawChair(s.x, s.y + 1, 'b', st); })]);
    }
    for (const v of vis.values()) {
      if (v.mode !== 'sit') v.looks.forEach((lk, i) => { const d = (v.t - i * 0.32) * 62; if (d < 0 && v.mode === 'in') return; const p = along(v.path, clamp(d, 0, v.len)); if (v.mode === 'out' && d >= v.len) return; const mv = d > 0 && d < v.len; D.push([p.y, () => { if (mv) walker(lk, p, v.t * 9 + i); else person(lk, 'f', 'steh', 0, p.x + i * 7 - 6, p.y); if (v.mode === 'out' && v.g.takeaway && !v.angry) box(cx, '#c9a26b', p.x + 7, p.y - 12, 8, 9, 1); if (v.mode === 'out' && v.angry && i === 0) { box(cx, '#c63d22', p.x - 1.4, p.y - 44, 2.8, 6, 1); dot(cx, '#c63d22', p.x, p.y - 35, 1.6); } }]); });
      else if (v.g.takeaway) { const p = queuePos(v); D.push([p.y, () => { oval(cx, 'rgba(0,0,0,.2)', p.x, p.y, 7, 2.4); person(v.looks[0], 'b', 'steh', 0, p.x, p.y); }]); }
    }
    const crew = waiters.concat(boss && !['kueche', 'spuelen'].includes(boss.task) ? [boss] : []);
    for (const w of crew) D.push([w.y + 0.1, () => { if (w.path) walker(w.lk, w, w.ph); else { oval(cx, 'rgba(0,0,0,.2)', w.x, w.y, 7, 2.4); person(w.lk, w.stay > 0.02 ? 'b' : 'f', 'steh', 0, w.x, w.y); } carryItem(w); if (w.me) meMark(w.x, w.y - 44); }]);
    D.sort((a, b) => a[0] - b[0]); for (const d of D) d[1]();
    lighting(sky, st);
    // Sprechblasen zuletzt, damit nichts sie verdeckt
    for (const v of vis.values()) if (v.mode === 'sit' && v.sp) { bubble(v.sp.x, v.sp.y - 46, v.g); if (v.g.reg) heart(v.sp.x + (RING[v.g.state] ? 13 : 0), v.sp.y - 46, 1, '#ff5f7a'); if (v.g.critic || v.g.promi) { dot(cx, '#ffd75e', v.sp.x - 14, v.sp.y - 45, 4); } if (v.id === sel || v.g.id === sel) { cx.strokeStyle = vm.accent; cx.lineWidth = 2; rr(cx, v.sp.x - v.sp.w / 2 - 7, v.sp.y - 34, v.sp.w + 14, 70, 9); cx.stroke(); } }
    for (const f of floats) { const a = clamp(2.4 - f.t, 0, 1), y = f.y - f.t * 13; c.globalAlpha = a; if (f.heart) heart(f.x, y, 1.6, '#ff5f7a'); else { c.font = '700 11px "Fira Sans", sans-serif'; const w = c.measureText(f.txt).width + 10; box(c, f.b, f.x - w / 2, y - 8, w, 16, 8); c.fillStyle = f.c; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.txt, f.x, y + 0.6); } c.globalAlpha = 1; }
  }
  function guest(v, i, s) {
    const lk = v.looks[i], g = v.g, bob = still ? 0 : g.state === 'eating' && v.plates ? Math.max(0, Math.sin(clock * 2.6 + i * 1.9 + s.x)) * 1.6 : Math.sin(clock * 0.9 + i * 2 + s.x) * 0.5, y = s.s === 'f' ? s.y + 6 : s.y - 2; person(lk, s.s, 'sitz', 0, s.x, y + bob, false);
    if (g.state === 'eating' && v.plates && s.s === 'f' && !still) { const a = Math.sin(clock * 2.6 + i * 1.9 + s.x); dot(cx, lk.skin, s.x + 5.4 - Math.max(0, a) * 2.4, y - 4 - Math.max(0, a) * 9, 1.9); }
  }
  function meMark(x, y) { const c = cx; c.fillStyle = vm.accent; c.beginPath(); c.moveTo(x - 5, y - 6); c.lineTo(x + 5, y - 6); c.lineTo(x, y); c.fill(); }
  /** Abendlicht auf dem Boden: Der Raum wird dunkler, unter jeder Lampe liegt eine warme Lichtinsel (vor Tischen und Gästen gezeichnet) */
  function lightFloor(sky) {
    const c = cx, n = sky.n; if (n < 0.08 || !(vm.open || vm.gcount > 0 || vm.staff)) return; c.fillStyle = `rgba(44,16,24,${0.4 * n})`; c.fillRect(0, BAND, L.w, L.h - BAND);
    for (const id in L.spots) { const s = L.spots[id]; if (s.terr) continue; const R = 52 + s.w * 0.28; c.save(); c.translate(s.x, s.y + 6); c.scale(1, 0.72); const g = c.createRadialGradient(0, 0, 6, 0, 0, R); g.addColorStop(0, `rgba(255,206,122,${0.62 * n})`); g.addColorStop(0.55, `rgba(255,190,104,${0.3 * n})`); g.addColorStop(1, 'rgba(255,190,104,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.restore(); }
  }
  function lighting(sky, st) {   // Darüber nur ein Hauch Abendfarbe, damit Gäste und Tische klar bleiben
    const c = cx, n = sky.n, lit = vm.open || vm.gcount > 0 || vm.staff, a = lit ? n * 0.07 : 0.16 + n * 0.42;
    if (a > 0.01) { c.fillStyle = lit ? `rgba(52,20,34,${a})` : `rgba(14,20,44,${a})`; c.fillRect(0, BAND, L.w, L.h - BAND); if (!lit) c.fillRect(0, 0, L.w, BAND); }
    if (!n && vm.cond === 'sonnig') for (const f of winds()) if (!f.kamin) { c.fillStyle = 'rgba(255,240,190,.13)'; c.beginPath(); c.moveTo(f.x, BAND); c.lineTo(f.x + f.w, BAND); c.lineTo(f.x + f.w - 34, BAND + 92); c.lineTo(f.x - 40, BAND + 92); c.fill(); }
    if (vm.deko === 'weihnachten' || vm.deko === 'winter' || st.lamp === 'kette') for (let x = 0; x < L.w; x += 74) for (let i = 1; i < 6; i++) { const t = i / 6, on = Math.sin(clock * 2 + x + i * 1.7) > -0.3; if (on) dot(c, `rgba(255,226,140,${0.35 + n * 0.4})`, x + t * 74, 3 + 30 * t * (1 - t), 2.6); }
  }

  /* ================= Rahmen: Größe, Schleife, Klicks ================= */
  let front = null, sel = null, lastW = 0, lastBusy = true;
  function relay() {
    const w = Math.round(cv.parentElement.clientWidth) || 600; lastW = w; dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxH = w < 620 ? Math.min(430, Math.max(300, window.innerHeight * 0.47)) : Math.min(470, Math.max(320, window.innerHeight * 0.5));
    L = buildLayout(w, maxH); W = w; HH = Math.round(L.h * L.s); cv.width = Math.round(W * dpr); cv.height = Math.round(HH * dpr); cv.style.height = HH + 'px'; sprites.clear(); waiters = []; cooks = []; boss = null; passers = [];
    renderStatic(); renderFront();
    for (const v of vis.values()) { placeGroup(v); if (v.mode === 'in') v.mode = 'sit'; if (v.mode === 'out') vis.delete(v.g.id); }
  }
  function renderFront() { front = document.createElement('canvas'); front.width = cv.width; front.height = cv.height; const c = front.getContext('2d'), k = L.s * dpr, st = STYLE[vm.decor] || STYLE.standard; c.setTransform(k, 0, 0, k, 0, 0); drawCounter(c, st); drawBarFront(c, st); }
  // Die Schriften kommen oft erst nach dem ersten Bild an: dann Schild und Beschriftungen noch einmal zeichnen
  if (document.fonts && document.fonts.load) Promise.all(['800 12px Bitter', '700 12px "Fira Sans"', '500 12px "Fira Sans"'].map(f => document.fonts.load(f))).then(() => { if (cv && vm && L) { renderStatic(); renderFront(); draw(); } }, () => {});
  function loop(t) {
    raf = 0; if (!cv || !cv.isConnected || !vm) return; const dt = Math.min(0.1, (t - lastT) / 1000 || 0.016), need = still ? 1 : lastBusy ? 0.032 : 0.09; acc += dt; lastT = t;
    if (acc >= need && document.visibilityState === 'visible' && onScreen) { if (!still) lastBusy = step(Math.min(acc, 0.12)); acc = 0; draw(); } raf = requestAnimationFrame(loop);
  }
  let onScreen = true, io = null, ro = null;
  function mount(canvas) {
    if (cv === canvas) return; unmount(); cv = canvas; cx = cv.getContext('2d'); vis.clear(); floats.length = 0; first = true; L = null; vm = null; onScreen = true;
    if (window.IntersectionObserver) { io = new IntersectionObserver(e => { onScreen = e[0].isIntersecting; }); io.observe(cv); }
    if (window.ResizeObserver) { ro = new ResizeObserver(() => { if (vm && cv && Math.abs(cv.parentElement.clientWidth - lastW) > 2) { relay(); crewSync(vm); draw(); } }); ro.observe(cv.parentElement); }
  }
  function unmount() { if (raf) cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); if (ro) ro.disconnect(); io = ro = null; cv = null; vm = null; }
  function update(m) { if (!cv) return; still = !!m.still; sync(m); if (still) draw(); if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); } if (!stat) renderStatic(); }
  /** Was liegt unter dem Finger? → { kind: 'table'|'kitchen'|'bar'|'door'|'window', … } */
  function hit(px, py) {
    if (!L) return null; const x = px / L.s, y = py / L.s;
    if (y < BAND) return { kind: x < L.kw ? 'kitchen' : x < L.kw + L.bw + 14 ? 'bar' : x > L.doorX - 22 ? 'door' : 'window' };
    for (const id in L.spots) { const s = L.spots[id]; if (Math.abs(x - s.x) < s.w / 2 + 10 && y > s.y - 40 && y < s.y + 42) return { kind: 'table', id }; } return null;
  }

  /* ================= Daten aus dem Spielstand ================= */
  function fromGame(S, opt = {}) {
    const I = Engine.info, c = I.ctx(), t = S.time, d = new Date(t + (S.acc || 0)), tables = I.tables(), terrOn = I.terraceActive(), T = I.typ(), held = new Set();
    for (const r of S.res || []) if (r.state === 'held') (r.tables || []).forEach(i => held.add(i)); for (const b of S.scheduled || []) (b.tables || []).forEach(i => held.add(i));
    const wmax = { seated: 24, ordered: 55 }, groups = S.groups.filter(g => g.state !== 'wait').map(g => { const m = (t - g.stT) / 60000; return { id: g.id, size: g.size, seg: g.seg, state: g.state, tables: g.tables || [], takeaway: g.takeaway, delivery: g.delivery, reg: g.reg, critic: g.critic, promi: g.promi, wait: m / ((wmax[g.state] || 60) * T.patience * (g.takeaway ? 0.6 : 1)), ate: g.state === 'eating' ? m / Math.max(1, g.timer) : 0 }; });
    const bons = {}; for (const k of S.kq) bons[k.gid] = (bons[k.gid] || 0) + 1; const rd = v => v > 0.05 ? Math.max(1, Math.round(v)) : 0, bs = S.boss && S.boss.task && S.boss.until > t ? S.boss.task : null, up = S.upgrades;
    const crew = { chef: rd(c.chef), cook: Math.max(0, rd(c.cooks - (bs === 'kueche' ? 1 : 0) - c.chef)), wait: rd(c.waiters - (bs === 'service' ? 1 : 0)), wash: rd(c.washers - (bs === 'spuelen' ? 1 : 0)), bar: rd(c.bar), boss: bs }, gear = {}; for (const k in S.gear || {}) if (I.gear(k)) gear[k] = true;
    const deko = S.deko, w = S.weather || { cond: 'heiter', temp: 15 }, m = { name: S.name, tables, terrOn, groups, held, crew, kq: S.kq.length, bons: Object.entries(bons).map(([id, n]) => { const g = S.groups.find(x => x.id === id); return { n, late: g && (t - g.stT) / 60000 > 26 * T.patience }; }), dirty: S.dirty, clean: S.clean, open: I.isOpen(t), staff: !!c.staffTime, hour: d.getHours() + d.getMinutes() / 60, month: d.getMonth(), cond: w.cond, loc: S.location,
      decor: S.decor, amb: up.ambiente || 0, gear, deko, up, accent: opt.accent || '#f2a93b', gcount: groups.length, cold: [9, 10, 11, 0, 1, 2].includes(d.getMonth()), still: opt.still };
    m.sig = tables.map(x => x.id).join() + '|' + S.decor + '|' + terrOn; m.look = [m.amb, Object.keys(gear).join(), deko, JSON.stringify(up), terrOn, Math.round(S.clean / 8), m.accent].join('|'); return m;
  }
  /** Vorschau für den Startbildschirm: ein gut besuchter Abend, passend zur Auswahl */
  function fromSetup(o) {
    const T = GD.types[o.type] || GD.types.restaurant, seats = Math.min(T.seats, 36), tables = []; let left = seats, i = 0; while (left > 0) { const s = left >= 6 && i % 5 === 4 ? 6 : left >= 4 && i % 2 ? 4 : 2; tables.push({ id: 'd' + i++, size: s, terr: false }); left -= s; }
    const segs = { stadt: ['paare', 'business', 'studis'], dorf: ['familie', 'senioren', 'paare'], kueste: ['touristen', 'familie', 'paare'] }[o.location || 'stadt'], states = ['eating', 'eating', 'ordered', 'eating', 'seated', 'paying'], groups = tables.filter((_, k) => k % 4 !== 3).map((t, k) => ({ id: 'demo' + k, size: Math.max(1, t.size - (k % 3 === 0 ? 1 : 0)), seg: segs[k % 3], state: states[k % 6], tables: [t.id], wait: 0.3, ate: 0.3 }));
    const decor = Object.keys(GD.decor).find(k => GD.decor[k].fits.includes(o.theme)) || 'rustikal', h = new Date().getHours() + new Date().getMinutes() / 60;
    return { name: 'demo', tables, terrOn: false, groups, held: new Set(), crew: { chef: 1, cook: 2, wait: 2, wash: 1, bar: ['fine', 'restaurant', 'bistro'].includes(o.type) ? 1 : 0, boss: null }, kq: 6, bons: [{ n: 2 }, { n: 3 }, { n: 1 }, { n: 4 }], dirty: 20, clean: 100, open: true, staff: true, hour: h > 8 && h < 23 ? h : 19, month: new Date().getMonth(), cond: 'heiter', loc: o.location || 'stadt',
      decor, amb: o.type === 'fine' ? 3 : 2, gear: { siebtraeger: 1, steinofen: o.theme === 'italienisch' ? 1 : 0 }, deko: null, up: {}, accent: '#f2a93b', gcount: groups.length, cold: false, still: o.still, sig: o.type + decor + (o.location || ''), look: '' };
  }
  const note = (kind, d) => { if (kind === 'pay') paid[d.g.id] = d; if (kind === 'built' && cv && L) floats.push({ x: L.w / 2, y: L.h * 0.55, t: 0, txt: 'Neu im Restaurant!', c: '#231703', b: '#ffd75e' }); if (kind === 'regular' && cv && L) floats.push({ x: L.doorX - 20, y: BAND + 30, t: 0, heart: true }); };
  return { mount, unmount, update, hit, fromGame, fromSetup, note, STYLE, select: id => { sel = id; }, get canvas() { return cv; }, get size() { return L ? { w: W, h: HH, s: L.s, spots: L.spots } : null; } };
})();
