/* =========================================================
   Restaurant Tycoon – Baukasten der Oberfläche
   DOM-Abgleich mit Ein-/Ausblenden, zählende Zahlen, kleine
   Bausteine (Balken, Sterne, Schalter, Felder) und Formate.
   ========================================================= */
'use strict';

/** Zustand der Oberfläche (nicht Teil des Spielstands) */
const st = { g: 'restaurant', p: {}, dir: 'r', menu: false, sheet: null, ask: null, inbox: false, sel: null, day: null, calDay: null, toasts: [], loan: { amount: 20000, months: 60 }, setup: { step: 1, name: '', type: 'restaurant', theme: 'italienisch', difficulty: 'mittel', location: null }, offline: null, motion: true, find: '' };

const Kit = (() => {
  /* ---------------- Formate ---------------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = U.eur, num = U.num, pct = v => num(v * 100, 0) + '\u00a0%';
  const signed = (v, d = 0) => { const s = num(Math.abs(v), d); return (/^[0,.]*$/.test(s) ? '±' : v > 0 ? '+' : '−') + s; };
  const pers = k => `${num(k)} ${k === 1 ? 'Person' : 'Personen'}`;
  const comma = v => String(v).replace('.', ',');
  /** Alte Einträge beginnen mit einem Emoji – im Ticker stehen eigene Symbole */
  const plain = s => String(s).replace(/^(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?(?:\u200D[\p{Extended_Pictographic}]\uFE0F?)*\s*)+/u, '');
  const parseDay = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function relDay(t) {
    const S = Engine.S, k = U.dkey(t);
    if (k === U.dkey(S.time)) return `heute ${hm(t)}`;
    if (k === U.dkey(U.day0(S.time, 1))) return `morgen ${hm(t)}`;
    if (k === U.dkey(U.day0(S.time, -1))) return `gestern ${hm(t)}`;
    const d = new Date(t); return `${U.dayShort[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}. ${hm(t)}`;
  }
  const dayName = k => { const d = parseDay(k); return `${U.dayShort[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`; };
  function dur(ms) {
    const m = Math.round(ms / 60000);
    if (m < 60) return `${m} Min.`;
    if (m < 1440) return `${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ''}`;
    return `${num(m / 1440, 1)} Tage`;
  }
  function amt(k, q) {
    const u = GD.products[k].unit;
    if (u === 'kg') return q < 1 ? `${num(q * 1000, q < 0.01 && q > 0 ? 1 : 0)} g` : `${num(q, q < 10 ? 1 : 0)} kg`;
    if (u === 'l') return q < 1 ? `${num(q * 1000, 0)} ml` : `${num(q, 1)} l`;
    return u === 'Getränk' ? `${num(q, 0)}` : `${num(q, 0)} Stk`;
  }

  /* ---------------- Bausteine ---------------- */
  const bar = (v, max = 100, cls = '') => { const p = U.clamp(v / (max || 1) * 100, 0, 100), a = cls || (p >= 66 ? 'ok' : p >= 40 ? 'mid' : 'low'); return `<div class="bar ${a}"><i style="width:${p.toFixed(1)}%"></i></div>`; };
  const stars = v => `<span class="stars" role="img" aria-label="${num(v, 1)} von 5 Sternen" style="--v:${(U.clamp(v, 0, 5) / 5 * 100).toFixed(1)}%"></span>`;
  const n = (v, fmt = 'int', cls = '') => `<span class="${cls}" data-num="${Math.round(v * 100) / 100}" data-fmt="${fmt}">${FMT[fmt](v)}</span>`;
  const FMT = { int: v => num(Math.round(v)), eur: v => eur(v, 0), eur2: v => eur(v, 2), n1: v => num(v, 1), pct: v => num(v) + '\u00a0%' };
  const sw = (act, on, label, data = '') => `<label class="sw"><input type="checkbox" data-act="${act}" ${data} ${on ? 'checked' : ''} aria-label="${esc(label || '')}"><span></span></label>`;
  const seg = (act, list, cur, cls = '') => `<div class="seg slide ${cls}" data-ind role="group">${list.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-k="${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
  const btn = (act, label, o = {}) => `<button class="btn ${o.cls || ''}" data-act="${act}" ${o.k !== undefined ? `data-k="${esc(o.k)}"` : ''} ${o.id !== undefined ? `data-id="${esc(o.id)}"` : ''} ${o.x || ''} ${o.off ? 'disabled' : ''} ${o.t ? `title="${esc(o.t)}"` : ''}>${o.i ? ic(o.i) : ''}${label ? `<span>${label}</span>` : ''}</button>`;
  const box = (title, body, o = {}) => `<section class="box ${o.cls || ''}" ${o.key ? `data-key="${o.key}"` : ''}>${title ? `<header class="bh"><h2>${o.i ? ic(o.i) : ''}${title}</h2>${o.r || ''}</header>` : ''}${body}</section>`;
  const head = (title, text = '', act = '') => `<div class="phead"><div><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>${act ? `<div class="pact">${act}</div>` : ''}</div>`;
  const stat = (label, val, sub = '', cls = '') => `<div class="stat ${cls}"><span>${label}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const kv = (a, b, cls = '') => `<div class="kv ${cls}"><span>${a}</span><b>${b}</b></div>`;
  const empty = (icon, text, act = '') => `<div class="empty">${ic(icon)}<p>${text}</p>${act}</div>`;
  /** Zahl mit − / + daneben */
  const stepper = (act, val, o = {}) => `<div class="stepper"><button data-act="${act}-step" data-d="-1" ${o.data || ''} aria-label="weniger">${ic('minus')}</button><input type="text" inputmode="decimal" autocomplete="off" value="${comma(val)}" data-act="${act}" ${o.data || ''} aria-label="${esc(o.label || '')}"><button data-act="${act}-step" data-d="1" ${o.data || ''} aria-label="mehr">${ic('plus')}</button>${o.unit ? `<em>${o.unit}</em>` : ''}</div>`;
  const times = (act, val, data = '') => { const L = []; for (let m = 0; m < 1440; m += 30) L.push(U.fmtHM(m)); const v = val === '24:00' ? '00:00' : val; if (!L.includes(v)) { L.push(v); L.sort(); } return `<select data-act="${act}" ${data}>${L.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>`; };
  /** Porträt im Stil der Restaurantszene. o: { role, seg, name, bg } – Paare und Familien werden zu zweit gezeigt */
  function face(id, o = {}) {
    let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const nm = String(o.name || ''), pair = /&|^Ehepaar|^Familie/.test(nm), two = nm.split(' & ');
    const bg = o.bg || ['#2f6a5a', '#7a5a2e', '#4a5f7d', '#7c4550', '#5a6b3c'][(h >>> 13) % 5], fem = nm ? GD.isFemale(nm) : (h >>> 5) % 2 === 0;
    const inner = pair ? `<g transform="translate(15.5 11) scale(.72)">${bust(h >>> 3, o, two[1] ? GD.isFemale(two[1]) : false)}</g><g transform="translate(-2.5 13) scale(.76)">${bust(h, o, two[1] ? GD.isFemale(two[0]) : true)}</g>` : bust(h, o, fem);
    return `<svg class="face" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${bg}"/>${inner}</svg>`;
  }
  function bust(h, o, fem) {
    const p = (a, k) => a[(h >>> k) % a.length], old = o.seg === 'senioren', si = (h >>> 3) % 6, skin = ['#f3cfb0', '#e8b892', '#d49b70', '#b87a50', '#8d5a3a', '#6a4029'][si], hair = old ? p(['#cfd0d2', '#e6e5e0', '#b5b7ba'], 7) : si >= 3 ? p(['#1c1a1c', '#2b1d15'], 7) : p(['#2b1d15', '#4a2f1d', '#7a4c28', '#b9853f', '#d9b36a', '#8f3b22'], 7);
    const role = o.role, top = role === 'koch' || role === 'chef' ? '#fbfaf6' : role === 'spueler' ? '#7fb0c9' : role === 'bar' ? '#2a2f33' : role === 'kellner' ? '#f4f1ea' : p(['#c9485b', '#2f6f8f', '#7a4b8c', '#d98b3a', '#3f7d5c', '#5c6bc0'], 11), hs = fem ? p(['lang', 'dutt', 'bob', 'lang'], 17) : p(['kurz', 'kurz', 'locken'], 17), beard = !fem && (h >>> 19) % 3 === 0;
    return `<path d="M7 48c0-10 7-15 17-15s17 5 17 15z" fill="${top}"/>${role === 'kellner' ? '<path d="M12 48V36l8-2 4 7 4-7 8 2v12z" fill="#1f2a2c"/><path d="M20 35l4 2.4 4-2.4v4.6L24 37.6 20 39.6z" fill="#1f2a2c"/>' : ''}${role === 'spueler' ? '<path d="M15 40h18v8H15z" fill="#2f5f7a"/>' : ''}${role === 'bar' ? '<path d="M15 40h18v8H15z" fill="#7a4b2a"/>' : ''}
      ${hs === 'lang' ? `<path d="M12 22c0 9 0 13 3 15h18c3-2 3-6 3-15z" fill="${hair}"/>` : hs === 'bob' ? `<path d="M12 21c-1 7 0 9 2 10h20c2-1 3-3 2-10z" fill="${hair}"/>` : ''}<circle cx="24" cy="22" r="10.5" fill="${skin}"/>${beard ? `<path d="M13.6 23.5C14 31 18 34 24 34s10-3 10.4-10.5C32.5 27 29 27.2 24 27.200s-8.5-.2-10.4-3.700z" fill="${hair}"/>` : ''}${hs === 'locken' ? [[14, 17], [17, 12.5], [21.5, 10], [26.5, 10], [31, 12.5], [34, 17]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="3.6" fill="${hair}"/>`).join('') : `<path d="M13 21c-1-9 5-13 11-13s12 4 11 13c-3-1-4-4-5-6-4 3-10 4-17 6z" fill="${hair}"/>`}${hs === 'dutt' ? `<circle cx="24" cy="7" r="4" fill="${hair}"/>` : ''}
      <circle cx="20" cy="23" r="1.3" fill="#22262a"/><circle cx="28" cy="23" r="1.3" fill="#22262a"/><path d="M20.4 27.6c2 1.8 5.2 1.8 7.2 0" stroke="${beard ? '#f4ece4' : '#22262a'}" stroke-width="1.2" fill="none" stroke-linecap="round"/>${old || (h >>> 21) % 5 === 0 ? '<g stroke="#333" fill="none"><circle cx="20" cy="23" r="3"/><circle cx="28" cy="23" r="3"/><path d="M23 23h2"/></g>' : ''}
      ${role === 'koch' ? '<path d="M14 15V7c0-3 5-5 10-5s10 2 10 5v8c-6-2-14-2-20 0z" fill="#fff"/><path d="M14 15v-3c6-2 14-2 20 0v3c-6-2-14-2-20 0z" fill="#e6e2d8"/>' : ''}${role === 'chef' ? '<path d="M14 15V3c0-4 5-3 10-3s10-1 10 3v12c-6-2-14-2-20 0z" fill="#fff"/><path d="M14 15v-3c6-2 14-2 20 0v3c-6-2-14-2-20 0z" fill="#e6e2d8"/><path d="M17 34c4 3 10 3 14 0l1 4c-5 3-11 3-16 0z" fill="#c9402f"/>' : ''}`;
  }
  const weatherIcon = (c, night) => `<span class="wx w-${c}">${ic(night && (c === 'sonnig' || c === 'heiter') ? 'mond' : c)}</span>`;

  /* ---------------- DOM-Abgleich ----------------
     data-key: Element wiedererkennen · data-static: nie anfassen (Leinwand)
     data-exit: beim Entfernen erst ausblenden · data-num: Zahl hochzählen */
  const keyOf = x => (x.nodeType === 1 ? x.getAttribute('data-key') : null);
  const live = x => { while (x && x._out) x = x.nextSibling; return x; };
  /** Zahl und Zeichen gehören zusammen: „20 %“ bricht nie um */
  const glue = h => h.replace(/(\d) (?=[%€])/g, '$1\u00a0');
  function patch(parent, html) { const t = document.createElement('template'); t.innerHTML = glue(html); kids(parent, t.content); }
  function kids(a, b) {
    const map = new Map(); for (let c = a.firstChild; c; c = c.nextSibling) { const k = !c._out && keyOf(c); if (k) map.set(k, c); }
    let cur = live(a.firstChild), nb = b.firstChild;
    while (nb) {
      const nn = nb.nextSibling, k = keyOf(nb); let na = null;
      if (k) { na = map.get(k) || null; if (na && na.nodeName !== nb.nodeName) na = null; if (na) map.delete(k); }
      else if (cur && !keyOf(cur) && cur.nodeType === nb.nodeType && cur.nodeName === nb.nodeName) na = cur;
      if (!na) a.insertBefore(nb, cur); else { if (na === cur) cur = live(cur.nextSibling); else a.insertBefore(na, cur); node(na, nb); }
      nb = nn;
    }
    while (cur) { const x = live(cur.nextSibling); drop(cur); cur = x; }
  }
  function drop(x) {
    if (x.nodeType === 1 && x.hasAttribute('data-exit') && st.motion && !document.hidden) { x._out = true; x.classList.add('leave'); setTimeout(() => x.remove(), 240); } else x.remove();
  }
  function node(na, nb) {
    if (na.nodeType !== 1) { if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue; return; }
    if (nb.hasAttribute('data-static')) return;
    const ind = na.hasAttribute('data-ind'), was = na.getAttribute('data-num');
    for (const at of Array.from(na.attributes)) if (!nb.hasAttribute(at.name) && !(ind && at.name === 'style')) na.removeAttribute(at.name);
    for (const at of Array.from(nb.attributes)) if (na.getAttribute(at.name) !== at.value) na.setAttribute(at.name, at.value);
    const now = nb.getAttribute('data-num'); if (now !== null) { if (was !== now) tween(na, was === null ? +now : +was, +now); return; }
    const foc = document.activeElement === na;
    if (na.tagName === 'INPUT' && !foc && !na.hasAttribute('data-keep')) { if (na.type === 'checkbox' || na.type === 'radio') na.checked = nb.hasAttribute('checked'); else { const v = nb.getAttribute('value') || ''; if (na.value !== v) na.value = v; } }
    if (na.tagName === 'TEXTAREA') return;
    kids(na, nb);
    if (na.tagName === 'SELECT' && !foc && !na.hasAttribute('data-keep')) { const s = nb.querySelector('option[selected]') || na.querySelector('option[selected]'); if (s && na.value !== s.value) na.value = s.value; }
  }
  function tween(el, a, b) {
    const f = FMT[el.getAttribute('data-fmt')] || FMT.int, id = el._tw = (el._tw || 0) + 1;
    if (!st.motion || document.hidden || !isFinite(a)) { el.textContent = f(b); return; }
    const t0 = performance.now(), d = 650; el.classList.remove('nup', 'ndn'); void el.offsetWidth; el.classList.add(b > a ? 'nup' : 'ndn');
    const go = t => { if (el._tw !== id) return; const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = f(a + (b - a) * e); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  /** Gleitende Markierung unter dem aktiven Reiter */
  function indicators(root) {
    for (const el of root.querySelectorAll('[data-ind]')) {
      const on = el.querySelector(':scope > .on'); if (!on) { el.style.setProperty('--w', '0px'); continue; }
      el.style.setProperty('--x', on.offsetLeft + 'px'); el.style.setProperty('--y', on.offsetTop + 'px'); el.style.setProperty('--w', on.offsetWidth + 'px'); el.style.setProperty('--h', on.offsetHeight + 'px'); if (!el._ind) { el._ind = true; requestAnimationFrame(() => el.classList.add('ready')); }
    }
  }
  /** Konfetti für besondere Momente */
  function confetti() {
    if (!st.motion) return; const c = document.createElement('div'); c.className = 'confetti'; const col = ['var(--accent)', '#ff7a5c', '#86d68f', '#74bdf0', '#fbf8ec'];
    c.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${col[i % 5]};animation-delay:${(Math.random() * 0.5).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--dx:${Math.round(Math.random() * 160 - 80)}px"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 3400);
  }
  return { esc, eur, num, pct, signed, pers, comma, plain, parseDay, hm, relDay, dayName, dur, amt, bar, stars, n, sw, seg, btn, box, head, stat, kv, empty, stepper, times, face, weatherIcon, patch, indicators, confetti };
})();
