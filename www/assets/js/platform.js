// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// platform.js — plateforme (Capacitor / navigateur), audio, sauvegarde, export, admin
'use strict';

/* =====================================================================
   === SYSTEM: platform (Capacitor / web) ===
   ===================================================================== */
const Native = (() => {
  const C = window.Capacitor;
  let isNative = false;
  try { isNative = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform()); } catch (e) {}
  const plugin = name => {
    if (!isNative) return null;
    try { return (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null); } catch (e) { return null; }
  };
  const call = async (name, method, arg) => {
    const p = plugin(name);
    if (!p || typeof p[method] !== 'function') return undefined;
    try { return await p[method](arg); } catch (e) { return undefined; }
  };
  return { isNative, plugin, call };
})();
let vibAt = 0;
function vib(ms) {
  if (!S.settings.vib || G.silent) return;
  const now = performance.now(); if (now - vibAt < 80) return; vibAt = now;   // pas de rafales de vibrations
  if (Native.isNative) Native.call('Haptics', 'impact', { style: ms >= FX.vibCrit ? 'MEDIUM' : 'LIGHT' });
  else try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {}
}
let wakeLock = null;
async function applyKeepAwake() {
  const on = S.settings.keepAwake;
  if (Native.isNative && Native.plugin('KeepAwake')) { await Native.call('KeepAwake', on ? 'keepAwake' : 'allowSleep'); return; }
  try {
    if (on && navigator.wakeLock && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
function nativeSetup() {
  if (!Native.isNative) return;
  Native.call('StatusBar', 'setBackgroundColor', { color: '#050807' });
  Native.call('StatusBar', 'setStyle', { style: 'DARK' });
  const app = Native.plugin('App');
  try {
    if (app && app.addListener) {
      app.addListener('backButton', () => {
        if (Modal.closeTop()) return;
        if (MORE_VIEWS.some(v => v.id === G.view)) { showView('more'); return; }
        if (G.view !== 'map') { showView('map'); return; }
        Save.now();
        if (typeof app.minimizeApp === 'function') app.minimizeApp(); else app.exitApp();
      });
      app.addListener('pause', () => Save.now());
    }
  } catch (e) {}
}

/* === SYSTEM: application installable (PWA) === */
// Version web en https uniquement (pas dans l'APK, ni en fichier local, ni dans un aperçu en cadre) :
// service worker (hors ligne + mises à jour) et invitation à installer l'application.
const Pwa = { prompt: null, standalone: false, ios: false, on: false };
function pwaSetup() {
  Pwa.standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  Pwa.ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let framed = true; try { framed = window.top !== window; } catch (e) {}
  if (Native.isNative || framed || !('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:') return;
  Pwa.on = true;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); Pwa.prompt = e; refreshKeep('settings'); });
  addEventListener('appinstalled', () => { Pwa.prompt = null; toast(t('pwa_done')); refreshKeep('settings'); });
  // une nouvelle version vient d'être installée : sauvegarde, puis rechargement unique
  const hadSw = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadSw || G.swReload) return; G.swReload = true; Save.now(); location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // application installée : on demande au navigateur de ne pas effacer la sauvegarde pour gagner de la place
  if (Pwa.standalone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
async function pwaInstall() {
  const p = Pwa.prompt; if (!p) return;
  Pwa.prompt = null; p.prompt();
  try { await p.userChoice; } catch (e) {}
  refreshKeep('settings');
}

/* === SYSTEM: audio === */
const Snd = (() => {
  let ctx = null, master = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  // Garde-fou (v1.3.1) : en temps accéléré ou en rafale (achats en lot, attaques en série), des centaines de sons
  // dans la même fraction de seconde saturaient le moteur audio et faisaient fermer l'onglet par le navigateur.
  // Un même son au plus toutes les 40 ms, au plus 10 sons par quart de seconde, rien en arrière-plan ni en auto-test.
  const last = {}; let winStart = 0, winN = 0;
  function play(name) {
    const vol = S.settings.volume / 100;
    if (vol <= 0 || !SFX[name] || G.silent || document.hidden) return;
    const now = performance.now();
    if (now - (last[name] || -1e9) < 40) return;
    if (now - winStart > 250) { winStart = now; winN = 0; }
    if (++winN > 10) return;
    last[name] = now;
    const c = ensure(); if (!c) return;
    master.gain.value = vol;
    const t0 = c.currentTime + 0.005;
    for (const n of SFX[name]) {
      const o = c.createOscillator(), g = c.createGain(), st = t0 + (n.at || 0);
      o.type = n.w || 'square'; o.frequency.setValueAtTime(n.f, st);
      if (n.f2) o.frequency.exponentialRampToValueAtTime(n.f2, st + n.d);
      g.gain.setValueAtTime(n.g, st); g.gain.exponentialRampToValueAtTime(0.0001, st + n.d);
      o.connect(g); g.connect(master); o.start(st); o.stop(st + n.d + 0.02);
    }
  }
  return { play, ensure };
})();
const sfx = name => { try { Snd.play(name); } catch (e) {} };

/* =====================================================================
   === SYSTEM: save ===
   ===================================================================== */
// Migrations : MIGRATIONS[n] transforme une sauvegarde version n en version n+1.
const MIGRATIONS = {
  // 14 → 15 (v1.5.0) : toutes les améliorations à 5 niveaux ; la progression est gardée en proportion (arrondi au-dessus :
  // rien ne baisse). Clavier et Neovim : le plus petit niveau qui donne au moins le bonus de clic d'avant. Proxmox : niveau 1 = la
  // fonction d'avant. Redondance : désormais par site, chaque site reçoit les niveaux que l'entreprise avait.
  14: d => {
    const up = d.upgrades || {}, oldMax = { alias:1, tmux:5, macro:4, awk:3, ed25519:1, ads:1, newsletter:3, donate:1, seo:5, statuspage:1, premium:1, sponsor:1, solar:3, green:1, freecool:3 };
    const out = {};
    for (const k in up) {
      const L = up[k] || 0; if (!L) continue;
      if (k === 'kb' || k === 'nvim') { const u = UPGRADES.find(x => x.id === k), old = L * (k === 'kb' ? 1 : 5); let n = 1; while (n < 5 && upEffAdd(u, n) < old) n++; out[k] = n; }
      else if (oldMax[k]) out[k] = Math.min(5, Math.ceil(L * 5 / oldMax[k]));
      else if (['corosync', 'ceph', 'pveha'].includes(k)) out[k] = Math.min(5, L);
    }
    const red = {}; for (const k of ['haproxy', 'keepalived', 'geodns']) if (up[k]) red[k] = 5;
    if (Object.keys(red).length) for (const p of d.places || []) p.red = Object.assign({}, red, p.red || {});
    d.upgrades = out;
    return d;
  },
  // 13 → 14 (v1.4.1) : Tier III 350 slots, hyperscale 500 (baies de 50) ; baies en trop remboursées au prix payé,
  // machines gardées même au-delà de la capacité ; noms de machines en double renommés (-2, -3…)
  13: d => {
    let refund = 0; const over = [];
    for (const p of d.places || []) {
      const pt = PLACE_TYPES[p.type]; if (!pt || !pt.rackSlots || !['tier3', 'hyper'].includes(p.type)) continue;
      const max = Math.ceil(pt.slots / pt.rackSlots) - (pt.racksIncl || 0), have = p.racks || 0;
      if (have > max) { let r = 0; for (let k = max; k < have; k++) r += Math.ceil(pt.rackCost * Math.pow(PLACE.rackGrowth, k)); p.racks = max; p.paid = Math.max(0, (p.paid || 0) - r); refund += r; }
      const used = (d.machines || []).filter(m => m.place === p.id).reduce((a, m) => a + (TIERS[m.tier] ? TIERS[m.tier].size : 0), 0);
      if (used > pt.slots) over.push(p.id);
    }
    if (refund) { d.money = (d.money || 0) + refund; }
    const seen = new Set(), ren = [];
    for (const m of (d.machines || []).slice().sort((a, b) => a.id - b.id)) {
      const base = String(m.host || ''); let v = base, k = 2;
      while (seen.has(v.toLowerCase())) v = base.slice(0, MACHINE.hostMax - 1 - String(k).length) + '-' + k++;
      if (v !== base) { ren.push(base + ' → ' + v); m.host = v; }
      seen.add(v.toLowerCase());
    }
    if (refund || over.length || ren.length) { d.flags = d.flags || {}; d.flags.v141 = { refund, over, ren: ren.slice(0, 6), n: ren.length }; }
    return d;
  },
  // 12 → 13 : arbre de compétences (une victoire déjà obtenue rapporte ses points)
  12: d => { d.skills = d.skills || { pts: d.storm && d.storm.done ? 5 : 0, own: {} }; return d; },
  // 11 → 12 : phase 9 (fin du jeu, Renaissance)
  11: d => { d.storm = d.storm || { done: false }; d.ngp = d.ngp || { n: 0, points: 0 }; d.legacyCompany = d.legacyCompany || null; return d; },
  // 10 → 11 : déblocages progressifs ; une partie en cours garde ce qu'elle a déjà atteint
  10: d => { const tiers = (d.machines || []).map(m => m.tier || 0), types = [...new Set((d.places || []).map(p => p.type).filter(x => x !== 'home'))];
    d.unlock = d.unlock || { tier: Math.max(0, ...tiers), places: types }; return d; },
  // 9 → 10 : phase 8 (succès, mini-tutos) — une partie déjà avancée ne revoit pas les tutos des onglets connus
  9: d => { d.ach = d.ach || {}; d.flags = d.flags || {}; d.flags.tips = d.flags.tips || {};
    if ((d.machines || []).length) for (const k of ['shop', 'security', 'ops', 'energy', 'place', 'team', 'vulnwatch', 'stats']) d.flags.tips[k] = true; return d; },
  // 8 → 9 : phase 7 (incidents, PRA, alimentation secourue)
  8: d => { d.incident = d.incident || null; d.links = d.links || []; d.nextLinkId = d.nextLinkId || 1; return d; },
  // 7 → 8 : les certifications deviennent propres à chaque datacenter (les anciennes sont recopiées dans chacun)
  7: d => { const old = d.certs || {}; for (const p of d.places || []) if (['microdc', 'tier3', 'hyper'].includes(p.type)) p.certs = p.certs || JSON.parse(JSON.stringify(old));
    delete d.certs; return d; },
  // 6 → 7 : phase 6 (entreprise, clients, certifications, VM Proxmox)
  6: d => { d.company = d.company || null; d.clients = d.clients || { offers: [], list: [], next: null, nextId: 1, lost: 0 }; d.certs = d.certs || {};
    for (const m of d.machines || []) if (m.tier === 6 && m.vms == null) m.vms = 2; return d; },
  0: d => { d.settings = d.settings || {}; return d; },
  1: d => { d.machines = d.machines || []; d.places = d.places || [{ id: 'home', type: 'home' }]; d.nextId = d.nextId || 1; return d; },
  2: d => { (d.places || []).forEach(p => { p.region = p.region || HOME_REGION; p.racks = p.racks || 0; p.off = !!p.off; p.paid = p.paid || 0; });
    d.bills = d.bills || []; d.debt = d.debt || { since: null }; return d; },
  3: d => { d.cves = d.cves || []; return d; },
  4: d => { d.staff = d.staff || []; d.patchN = d.patchN || 0; return d; },
  5: d => { d.tut = d.tut || { active: false, step: 0, c0: 0 }; return d; }
};
const Save = (() => {
  const store = (() => {
    try { const k = SAVE.prefix + '__test'; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; }
    catch (e) { return false; }
  })();
  const get = k => { try { return localStorage.getItem(SAVE.prefix + k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(SAVE.prefix + k, v); return true; } catch (e) { return false; } };
  const del = k => { try { localStorage.removeItem(SAVE.prefix + k); } catch (e) {} };
  let slot = parseInt(get('slot'), 10); if (!(slot >= 0 && slot < SAVE.slots)) slot = 0;
  let soonT = null;

  function wrap(data) {
    const json = JSON.stringify(data);
    return { game: GAME_ID, version: SAVE_VERSION, app: APP_VERSION, ts: Date.now(), sum: checksum(json), data: JSON.parse(json) };
  }
  function unwrap(w) {
    if (!isObj(w) || w.game !== GAME_ID || !isObj(w.data) || typeof w.version !== 'number') throw new Error('format');
    if (w.version > SAVE_VERSION) throw new Error('future');
    if (checksum(JSON.stringify(w.data)) !== w.sum) throw new Error('checksum');
    let d = w.data, v = w.version;
    while (v < SAVE_VERSION) { if (!MIGRATIONS[v]) throw new Error('migration'); d = MIGRATIONS[v](d); v++; }
    return mergeDefaults(defaultState(), d);
  }
  function mergeDefaults(def, src) {
    if (!isObj(src)) return def;
    for (const k in src) {
      if (isObj(def[k]) && isObj(src[k])) def[k] = mergeDefaults(def[k], src[k]);
      else if (src[k] !== undefined) def[k] = src[k];
    }
    return def;
  }
  function readSlot(n) {
    for (const key of ['slot' + n, 'slot' + n + '.bak']) {
      const raw = get(key); if (!raw) continue;
      try { return unwrap(JSON.parse(raw)); } catch (e) { /* on tente la sauvegarde de secours */ }
    }
    return null;
  }
  function now() {
    S.lastSeen = Date.now(); S.savedAt = Date.now();
    if (!store) return false;
    const prev = get('slot' + slot);
    if (prev) set('slot' + slot + '.bak', prev);
    return set('slot' + slot, JSON.stringify(wrap(S)));
  }
  function soon() { clearTimeout(soonT); soonT = setTimeout(now, 400); }
  function load() { S = readSlot(slot) || defaultState(); return S; }
  function switchTo(n) { now(); slot = n; set('slot', String(n)); load(); }
  function slotInfo(n) { if (n === slot) return S; return readSlot(n); }
  function exportString() { return b64enc(JSON.stringify(wrap(S))); }
  function parseImport(txt) {
    txt = (txt || '').trim(); if (!txt) throw new Error('empty');
    const json = txt[0] === '{' ? txt : b64dec(txt);
    return unwrap(JSON.parse(json));
  }
  function resetSlot() { const keep = { settings: S.settings, admin: S.admin }; S = defaultState(); Object.assign(S, deepClone(keep)); now(); }
  return { ok: store, get slot() { return slot; }, now, soon, load, switchTo, slotInfo, exportString, parseImport, wrap, unwrap, mergeDefaults, resetSlot, del };
})();

/* === SYSTEM: export / import === */
async function shareOrDownload(json) {
  const name = 'rack-and-root-save-' + new Date().toISOString().slice(0, 10) + '.json';
  if (Native.isNative && Native.plugin('Filesystem') && Native.plugin('Share')) {
    const r = await Native.call('Filesystem', 'writeFile', { path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
    if (r && r.uri) { await Native.call('Share', 'share', { title: 'Rack & Root', url: r.uri, dialogTitle: t('export_title') }); return; }
  }
  try {
    const a = h('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: name });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  } catch (e) { toast(t('copy_fail')); }
}
async function copyText(txt, ta) {
  try { await navigator.clipboard.writeText(txt); toast(t('copied')); return; } catch (e) {}
  try { ta.focus(); ta.select(); if (document.execCommand('copy')) { toast(t('copied')); return; } } catch (e) {}
  toast(t('copy_fail'));
}
function openExport() {
  const code = Save.exportString();
  const ta = h('textarea', { readonly: true }, code);
  S.lastExportPlay = S.playTime; Save.soon();
  Modal.open({ title: t('export_title'), body: [h('p', null, t('export_desc')), ta], buttons: [
    { label: t('copy'), cls: 'cy', keep: true, onClick: () => copyText(code, ta) },
    { label: Native.isNative ? t('share') : t('download'), keep: true, onClick: () => shareOrDownload(JSON.stringify(Save.wrap(S), null, 1)) },
    { label: t('close'), cls: 'sm' }
  ] });
}
function openImport() {
  const ta = h('textarea', { placeholder: '…' });
  const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', style: 'display:none' });
  file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { ta.value = rd.result; }; rd.readAsText(f); });
  Modal.open({ title: t('import_title'), body: [h('p', null, t('import_desc')), ta, file], buttons: [
    { label: t('import_file'), cls: 'cy', keep: true, onClick: () => file.click() },
    { label: t('import'), keep: true, onClick: () => {
      let st; try { st = Save.parseImport(ta.value); } catch (e) { sfx('error'); toast(t('import_bad')); return; }
      confirmBox(t('import_confirm'), () => { S = st; S.lastSeen = Date.now(); resetSession(); Save.now(); Modal.closeAll(); applySettings(); renderAll(); toast(t('import_ok')); setTimeout(() => releaseCheck(0), 800); });
    } },
    { label: t('cancel'), cls: 'sm' }
  ] });
}

/* =====================================================================
   === SYSTEM: sha256 ===
   ===================================================================== */
const SHA_K = [], SHA_H = [];
(() => { let n = 2, c = 0; const frac = x => ((x - Math.floor(x)) * 0x100000000) | 0;
  while (c < 64) { let p = true; for (let f = 2; f * f <= n; f++) if (n % f === 0) { p = false; break; }
    if (p) { if (c < 8) SHA_H[c] = frac(Math.pow(n, 1 / 2)); SHA_K[c] = frac(Math.pow(n, 1 / 3)); c++; } n++; } })();
function sha256js(msg) {
  const bytes = new TextEncoder().encode(msg), l = bytes.length, total = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total); buf.set(bytes); buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, (l * 8) >>> 0); dv.setUint32(total - 8, Math.floor(l * 8 / 0x100000000));
  const H = SHA_H.slice(), W = new Int32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15], b = W[i - 2];
      W[i] = (W[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + W[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, k] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[i] + W[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + k) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function sha256native(str) {
  if (!(window.crypto && crypto.subtle && crypto.subtle.digest)) return null;
  try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return null; }
}
async function sha256(str) { return (await sha256native(str)) || sha256js(str); }

/* =====================================================================
   === SYSTEM: admin sequence ===
   ===================================================================== */
// Chaque action des Paramètres émet un jeton. Aucun retour visuel ni sonore pendant la saisie.
function adminToken(tok) {
  const now = Date.now();
  G.tokens.push({ tok, at: now });
  if (G.tokens.length > ADMIN.bufferMax) G.tokens.splice(0, G.tokens.length - ADMIN.bufferMax);
  if (G.rec) { G.rec.cur.push({ tok, at: now }); renderRecBar(); return; }
  if (S.admin.unlocked && tok === 'logo:hold') { openAdmin(); return; }
  const len = S.admin.seqHash ? S.admin.seqLen : ADMIN.seqLen;
  const target = S.admin.seqHash || ADMIN_SEQ_SHA256;
  if (G.tokens.length < len) return;
  const last = G.tokens.slice(-len);
  if (last[last.length - 1].at - last[0].at > ADMIN.windowMs) return;
  const str = last.map(x => x.tok).join('|');
  sha256(str).then(hx => { if (hx === target) { G.tokens = []; unlockAdmin(); } });
}
function unlockAdmin() {
  S.admin.unlocked = true; Save.now();
  vib(FX.vibCrit); sfx('root');
  const lines = ['$ sudo -i', '[sudo] password for admin: ********', 'Linux rack 6.12.0-amd64 #1 SMP Debian x86_64', 'root@rack:~# ./admin-panel'];
  const el = h('div', { id: 'rootshell' }); document.body.append(el);
  lines.forEach((l, i) => setTimeout(() => { el.textContent += l + '\n'; }, 180 * i));
  setTimeout(() => { el.remove(); openAdmin(); }, 180 * lines.length + 450);
}
