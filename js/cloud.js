/* =========================================================
   Restaurant Tycoon – Geräte-Sync über einen Sync-Code
   Der Spielstand liegt online (Supabase). Wer den Code kennt,
   kann ihn auf jedem Gerät laden und weiterspielen.
   ========================================================= */
'use strict';

const Cloud = (() => {
  const URL_ = 'https://zugyydegqlsyerxpfxqt.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_HV0aR7tVfpj2_IucIxRO1Q_6jaiBHqi';
  const LS = 'restaurantTycoon.sync.v1';

  // Verbindung dieses Geräts: { code, rev }
  let link = null;
  try { link = JSON.parse(localStorage.getItem(LS)) || null; } catch (e) { link = null; }
  const status = { busy: false, lastOk: 0, error: null };

  function persist() { try { link ? localStorage.setItem(LS, JSON.stringify(link)) : localStorage.removeItem(LS); } catch (e) { /* egal */ } }
  const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pretty = c => c ? `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6)}` : '';

  async function rpc(fn, body, keepalive) {
    const json = JSON.stringify(body);
    const res = await fetch(URL_ + fn, {
      method: 'POST', keepalive: !!keepalive && json.length < 60000, // Browser-Grenze für keepalive
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: json
    });
    if (!res.ok) {
      let msg = 'Server-Fehler ' + res.status;
      try { const j = await res.json(); if (j.message) msg = j.message; } catch (e) { /* egal */ }
      throw new Error(msg);
    }
    return res.json();
  }
  async function wrap(p) {
    status.busy = true;
    try { const r = await p; status.error = null; status.lastOk = Date.now(); return r; }
    catch (e) { status.error = navigator.onLine === false ? 'offline' : (e.message || 'Fehler'); throw e; }
    finally { status.busy = false; }
  }

  // Neuen Code für den aktuellen Spielstand anlegen
  async function create(S) {
    const rows = await wrap(rpc('sync_create', { p_data: S }));
    const r = rows[0];
    link = { code: r.code, rev: r.rev }; persist();
    return r.code;
  }
  // Spielstand zu einem Code holen → { data, rev } oder null
  async function fetchSave(code) {
    const rows = await wrap(rpc('sync_get', { p_code: norm(code) }));
    return rows && rows[0] ? rows[0] : null;
  }
  // Mit vorhandenem Code verbinden; gibt den Spielstand zurück
  async function join(code) {
    const c = norm(code);
    if (c.length !== 9) throw new Error('Der Code hat 9 Zeichen.');
    const row = await fetchSave(c);
    if (!row) throw new Error('Zu diesem Code gibt es keinen Spielstand.');
    link = { code: c, rev: row.rev }; persist();
    return row.data;
  }
  // Hochladen. Rückgabe: 'ok' | 'conflict' (anderes Gerät hat inzwischen gespeichert)
  async function push(S, opts = {}) {
    if (!link) return 'off';
    const rev = await wrap(rpc('sync_put', { p_code: link.code, p_data: S, p_base_rev: opts.force ? null : link.rev }, opts.keepalive));
    if (rev === -1) return 'conflict';
    link.rev = rev; persist();
    return 'ok';
  }
  // Prüfen, ob online ein neuerer Stand liegt → Spielstand oder null
  async function pullIfNewer() {
    if (!link) return null;
    const row = await fetchSave(link.code);
    if (!row) return null;
    if (row.rev === link.rev) return null;
    link.rev = row.rev; persist();
    return row.data;
  }
  function off() { link = null; persist(); }

  return {
    create, join, push, pullIfNewer, off, status,
    get code() { return link ? link.code : null; },
    get pretty() { return link ? pretty(link.code) : ''; },
    get on() { return !!link; }
  };
})();
