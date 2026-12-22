/* =========================================================
   Restaurant Tycoon – Spielschleife, Speichern & Laden
   ========================================================= */
'use strict';

const Main = (() => {
  const KEY = 'restaurantTycoon.save.v1';
  let lastReal = Date.now(), lastSave = 0, lastRender = 0;
  let lastPush = 0, pushing = false, pulling = false;
  const PUSH_EVERY = 60 * 1000; // Online-Abgleich jede Minute (und immer beim Verlassen) – schont das Datenvolumen

  function save() {
    const S = Engine.S; if (!S) return;
    S.savedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(S)); lastSave = Date.now(); }
    catch (e) { console.warn('Speichern fehlgeschlagen', e); }
  }
  function hasSave() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }

  /** Spieluhr an die echte Uhr koppeln: holt jeden Rückstand nach, egal wodurch er entstand
      (Handy im Standby, gedrosselter Hintergrund-Tab, Spielstand von einem anderen Gerät). */
  function syncClock(summaryFrom) {
    const S = Engine.S; if (!S || S.over) return;
    const lag = Date.now() - (S.time + (S.acc || 0));
    if (lag <= 0) return;
    if (lag <= 10 * 60 * 1000) {
      Engine.advance(lag);
    } else if (S.offlineOn === false) {
      Engine.skip(lag);            // Betriebspause: Zeit springt weiter, ohne dass etwas passiert
      S.acc = Math.max(0, Math.min(Date.now() - S.time, 60 * 1000));
    } else {
      const res = Engine.catchUp(lag);
      S.acc = Math.max(0, Math.min(Date.now() - S.time, 60 * 1000));
      if (res && summaryFrom != null && res.minutes >= summaryFrom) UI.st.offline = res;
    }
    lastReal = Date.now();
  }

  function applyLoaded(S) {
    Engine.S = S;
    if (S.flags && S.flags.mw27) GD.minWage = 14.60;
    S.pending = S.pending || [];
    S.speed = 1;
    for (const p of S.pending) if (!p.deadline) p.deadline = S.time + 3 * U.HOUR;
    Marketing.ensure(S);
    Engine.migrate();
    syncClock(5);
    save();
  }
  function loadGame() {
    try {
      const S = JSON.parse(localStorage.getItem(KEY));
      if (!S || !S.version) throw new Error('kein Spielstand');
      applyLoaded(S);
    } catch (e) {
      console.error(e);
      UI.toast('Der Spielstand konnte nicht geladen werden.', true);
      UI.st.setup.step = 1;
    }
  }
  function startNew(setup) {
    Engine.newGame({ name: setup.name, type: setup.type, theme: setup.theme, difficulty: setup.difficulty, location: setup.location });
    Engine.S.offlineOn = true;
    lastReal = Date.now();
    save();
  }
  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* egal */ }
    Cloud.off(); // ein neues Restaurant überschreibt nicht den Online-Spielstand
    Engine.S = null;
    UI.st.setup = { step: 1, name: '', type: 'restaurant', theme: 'italienisch', difficulty: 'mittel', location: null };
    UI.st.offline = null;
  }
  function exportSave() {
    save();
    const S = Engine.S, json = JSON.stringify(S);
    const done = () => { UI.toast('Kopiert. Füge den Spielstand zum Beispiel in eine Notiz ein.'); UI.render(); };
    const download = () => {
      try {
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${S.name.replace(/[^\wäöüÄÖÜß -]/g, '').trim() || 'restaurant'}-${U.dkey(S.time)}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        UI.toast('Spielstand als Datei gespeichert.'); UI.render();
      } catch (e) { UI.toast('Sichern hier nicht möglich.', true); }
    };
    try { navigator.clipboard.writeText(json).then(done, download); } catch (e) { download(); }
  }
  function importText(txt) {
    try {
      const S = JSON.parse(String(txt).trim());
      if (!S.version || !S.theme) throw new Error();
      S.savedAt = Date.now();
      applyLoaded(S);
      UI.toast('Spielstand geladen.');
      return true;
    } catch (e) { UI.toast('Das ist kein gültiger Spielstand.', true); return false; }
  }
  function importSave() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const S = JSON.parse(rd.result);
          if (!S.version || !S.theme) throw new Error();
          S.savedAt = Date.now();
          applyLoaded(S);
          UI.toast('Spielstand importiert.');
          UI.render();
        } catch (e) { UI.toast('Ungültige Spielstand-Datei.', true); UI.render(); }
      };
      rd.readAsText(f);
    };
    inp.click();
  }

  /* ---------- Geräte-Sync ---------- */
  async function cloudPush(keepalive) {
    if (!Cloud.on || !Engine.S || pushing || pulling) return;
    pushing = true; lastPush = Date.now();
    try {
      save();
      const r = await Cloud.push(Engine.S, { keepalive });
      if (r === 'conflict') { pushing = false; await cloudPull(); }
    } catch (e) { console.warn('Sync fehlgeschlagen', e); }
    finally { pushing = false; }
  }
  // Holt einen neueren Online-Stand (z. B. vom Handy) und übernimmt ihn
  async function cloudPull() {
    if (!Cloud.on || pulling) return;
    pulling = true;
    try {
      const data = await Cloud.pullIfNewer();
      if (data && data.version) {
        if (Engine.S) {
          applyLoaded(data);
          UI.toast('Neuerer Spielstand von einem anderen Gerät übernommen.');
        } else {
          try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* egal */ }
          if (UI.st.setup.step === 1) UI.st.setup.step = 0;
        }
      }
    } catch (e) { console.warn('Abruf fehlgeschlagen', e); }
    finally { pulling = false; lastPush = Date.now(); }
  }
  async function syncCreate() {
    if (!Engine.S) return;
    save();
    try { await Cloud.create(Engine.S); lastPush = Date.now(); UI.toast('Sync aktiv – dein Spielstand ist jetzt online.'); }
    catch (e) { UI.toast('Sync konnte nicht aktiviert werden. Internet prüfen.', true); }
  }
  async function syncJoin(code) {
    try {
      const data = await Cloud.join(code);
      applyLoaded(data);
      lastPush = Date.now();
      UI.go('restaurant/live', true); UI.st.syncOpen = false;
      UI.toast('Spielstand geladen – Sync ist aktiv.');
    } catch (e) {
      UI.toast(Cloud.status.error === 'offline' ? 'Keine Internetverbindung.' : (e.message || 'Verbinden fehlgeschlagen.'), true);
    }
  }
  function syncOff() { Cloud.off(); UI.toast('Sync auf diesem Gerät beendet.'); }

  function loop() {
    const now = Date.now();
    const S = Engine.S;
    if (S && !S.over) syncClock(30); // immer Echtzeit, gekoppelt an die echte Uhr
    // Oberfläche einmal pro Sekunde auffrischen (nach Klicks sofort) – schont Akku und Eingaben
    if (document.visibilityState === 'visible' && now - lastRender >= 1000) { lastRender = now; UI.render(true); }
    if (S && now - lastSave > 10000) save();
    // Nur das Gerät, auf dem gerade gespielt wird, lädt hoch
    if (S && Cloud.on && document.visibilityState === 'visible' && now - lastPush > PUSH_EVERY) cloudPush();
  }

  function boot() {
    // „Zum Startbildschirm hinzufügen“ gibt es nur im Netz – beim Öffnen per Doppelklick wäre es ein Fehler in der Konsole
    if (/^https?:$/.test(location.protocol)) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l); }
    UI.init();
    if (hasSave()) UI.st.setup.step = 0;
    // Gibt es einen Spielstand, geht es direkt weiter. Mit Geräte-Sync erst kurz nachsehen,
    // ob auf einem anderen Gerät weitergespielt wurde (höchstens zweieinhalb Sekunden).
    const resume = () => { if (!Engine.S && hasSave() && UI.st.setup.step === 0) { loadGame(); UI.render(); } };
    if (Cloud.on) Promise.race([cloudPull(), new Promise(r => setTimeout(r, 2500))]).then(resume); else resume();
    UI.render();
    setInterval(loop, 250);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { save(); lastPush = 0; cloudPush(true); }
      else if (Engine.S) syncClock(30); // nach dem Aufwecken die fehlende Zeit nachholen
      if (document.visibilityState === 'visible') cloudPull();
    });
    window.addEventListener('beforeunload', save);
  }

  return { boot, save, loadGame, startNew, reset, exportSave, importSave, importText, syncCreate, syncJoin, syncOff };
})();

document.addEventListener('DOMContentLoaded', Main.boot);
