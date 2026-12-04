// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// core.js — outils, formatage, état de la partie, économie, machines, lieux
'use strict';

/* =====================================================================
   === CORE: utils ===
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const deepClone = o => JSON.parse(JSON.stringify(o));
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }
// Briques d'interface communes
const closeBtns = () => [{ label: t('close'), cls: 'cy' }];   // fenêtre avec un seul bouton « Fermer »
const headRow = (label, right) => h('div', { class: 'row' }, h('span', { class: 'grow' }, label), right);   // titre à gauche, valeur à droite
const kvRow = (label, value) => h('div', { class: 'kv' }, h('span', null, label), h('b', null, value));   // ligne « libellé ……… valeur »
// carte d'achat : icône, nom (+ étiquette), lignes de texte, élément à droite (bouton)
const upRow = (icon, name, body, right) => h('div', { class: 'up' }, h('div', { class: 'up-ico' }, icon), h('div', { class: 'grow' }, h('div', { class: 'up-name' }, name), body), right);
const missTxt = c => S.money >= c ? '' : t('missing', { v: money(c - S.money) });   // « il manque X $ »
// rafraîchit les valeurs d'un écran 10 fois par seconde (sans le reconstruire)
function liveRows(rows) { G.live = () => rows.forEach(f => f()); G.live(); }
// machine dans une liste : icône du palier, nom d'hôte et sous-titre
const machineHead = (m, sub) => [h('span', { class: 'up-ico' }, TIERS[m.tier].icon), h('div', { class: 'grow' }, h('b', null, m.host), h('small', null, sub))];
// cyrb53 : checksum rapide (détection de corruption, pas anti-triche)
function checksum(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
function b64enc(s) { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); }
function b64dec(s) { const bin = atob(s.replace(/\s+/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }

/* === CORE: number formatting === */
const SUFFIXES = ['', 'K', 'M', 'B', 'T'];
function fmt(n, notation) {
  notation = notation || (S && S.settings.notation) || 'short';
  if (!isFinite(n)) return '∞';
  const neg = n < 0; n = Math.abs(n);
  let out;
  if (n > 0 && n < 1) out = String(parseFloat(n.toPrecision(2)));
  else if (n < 1000) out = n < 10 && n % 1 ? n.toFixed(1).replace(/\.0$/, '') : String(Math.floor(n));
  else if (notation === 'sci') out = n.toExponential(2).replace('e+', 'e');
  else {
    const g = Math.floor(Math.log10(n) / 3);
    const v = n / Math.pow(10, g * 3);
    let suf;
    if (g < SUFFIXES.length) suf = SUFFIXES[g];
    else { const i = g - SUFFIXES.length; suf = String.fromCharCode(97 + Math.floor(i / 26) % 26) + String.fromCharCode(97 + i % 26); }
    out = (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v).toString()) + suf;
  }
  return (neg ? '-' : '') + out;
}
const money = n => t('money', { v: fmt(n) });
function fmtDur(sec) {
  sec = Math.max(0, Math.floor(sec));
  const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60;
  if (hh) return t('dur_hms', { h: hh, m: String(mm).padStart(2, '0') });
  if (mm) return t('dur_ms', { m: mm, s: String(ss).padStart(2, '0') });
  return t('dur_s', { s: ss });
}
const fmtClock = sec => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

/* === CORE: i18n === */
const I18N_MISSING = new Set();
function lang() { return (S && S.settings.lang) || detectLang(); }
function detectLang() { try { return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'; } catch (e) { return 'fr'; } }
function t(key, p) {
  const L = lang();
  let s = I18N[L] && I18N[L][key];
  if (s == null) { I18N_MISSING.add(L + ':' + key); s = (I18N.fr[key] != null ? I18N.fr[key] : key); }
  return p ? s.replace(/\{(\w+)\}/g, (m, k) => (p[k] != null ? p[k] : m)) : s;
}

/* =====================================================================
   === CORE: state ===
   ===================================================================== */
function defaultState() {
  return {
    money: START_MONEY, followers: 0, ti: 0, tut: { active: true, step: 0, c0: 0 },
    totalMoney: 0, clicks: 0, crits: 0, bestCombo: 0,
    gameTime: 0, playTime: 0, monthIndex: 0,
    upgrades: {},
    machines: [], nextId: 1, places: [{ id: 'home', type: 'home', region: HOME_REGION, racks: 0, off: false, paid: 0 }], milestones: {},
    nextPlaceId: 1, bills: [], debt: { since: null }, mapMax: 0,
    sec: { fw: [0, 0, 0, 0], items: {}, research: {}, debian: 0, rep: SECURITY.repStart, log: [], lastSuccess: 0 },
    company: null, clients: { offers: [], list: [], next: null, nextId: 1, lost: 0 }, incident: null, links: [], nextLinkId: 1,
    cves: [], legends: {}, dayIndex: null, vulnAlert: false, patchN: 0, staff: [], nextStaffId: 1,
    stats: { bought: 0, evolved: 0, sold: 0, upgradesBought: 0, placesBought: 0, billsPaid: 0, moves: 0,
      attacks: { blocked: 0, partial: 0, success: 0 }, attackTypes: {}, cvePatched: 0, patchDelaySum: 0, legendsSurvived: 0 },
    settings: { lang: null, volume: 60, vib: true, notation: 'short', contrast: false, keepAwake: false, seenVer: null },
    admin: { unlocked: false, seqHash: null, seqLen: 0 },
    coffee: { at: null, buffUntil: 0, jitterUntil: 0, recent: [], drunk: 0, stock: 0, mood: 1, strike: false, sub: false, low: false, dry: false },
    flags: { firstBill: false, tips: {} }, ach: {}, unlock: { tier: 0, places: [] }, storm: { done: false }, ngp: { n: 0, points: 0 }, legacyCompany: null, skills: { pts: 0, own: {} },
    lastExportPlay: 0, lastSeen: Date.now(), created: Date.now(), savedAt: 0
  };
}
let S = defaultState();
// État volatile (non sauvegardé)
const G = { speed: 1, combo: 0, lastClickAt: 0, hist: new Float64Array(CLICK.rateWindowS * 1000 / TIME.tickMs), histIdx: 0,
  disp: { money: 0, followers: 0 }, autosaveIn: SAVE.autosaveSec, running: false, timer: null, lastTick: 0,
  view: 'map', live: null, lastLive: 0, cmdIdx: 0, tokens: [], rec: null, recBuf: null,
  prod: { fps: 0, cnt: [], mul: [] }, silent: false, placeBack: 'more', placeId: 'home', mapLevel: null,
  bill: { total: 0 }, monthBatch: [], debtWarn: null,
  checkups: {}, opsPlace: 'home', def: {}, detect: 0, godmode: false, atkHist: [], uptime: [], mapPins: {}, mapFxLive: 0, secTab: 'over', logFilter: 'all', logType: '', vw: null };

/* === CORE: economy === */
const lvl = id => S.upgrades[id] || 0;
function upCost(u, n) { return u.costs ? (u.costs[Math.min(n, u.costs.length - 1)] || 0) : Math.ceil(u.base * Math.pow(u.growth, n)); }
// effet d'une amélioration au niveau L : somme des paliers (steps) ou val × L
const upEffAdd = (u, L) => u.steps ? u.steps.slice(0, L).reduce((a, x) => a + x, 0) : (u.val || 0) * L;
// les améliorations de redondance sont par site (redSum), jamais globales
function effSum(eff) { let s = 0; for (const u of UPGRADES) if (u.eff === eff && u.cat !== 'redund') s += upEffAdd(u, lvl(u.id)); return s; }
function effMul(eff) { let m = 1; for (const u of UPGRADES) if (u.eff === eff && u.cat !== 'redund') m *= Math.pow(u.val, lvl(u.id)); return m; }
// Redondance par site (v1.5.0) : niveaux dans p.red, prix × OPS.scale du site
const REDUND = () => UPGRADES.filter(u => u.cat === 'redund');
const redLvl = (p, id) => (p && p.red && p.red[id]) || 0;
const redSum = p => REDUND().reduce((a, u) => a + u.val * redLvl(p, u.id), 0);
const redCost = (p, u) => Math.ceil(upCost(u, redLvl(p, u.id)) * (OPS.scale[p.type] || 1));
function redPrevMissing(p, u) { const L = REDUND(), i = L.indexOf(u); return !G.noLocks && i > 0 && redLvl(p, L[i - 1].id) < 1 ? L[i - 1] : null; }
function buyRed(p, id) {
  const u = UPGRADES.find(x => x.id === id && x.cat === 'redund'), L = redLvl(p, id);
  if (!u || L >= u.max || redPrevMissing(p, u)) { sfx('error'); return false; }
  if (!pay(redCost(p, u))) return false;
  p.red = p.red || {}; p.red[id] = L + 1; S.stats.upgradesBought++;
  sfx('buy'); vib(FX.vibBuy); machinesChanged(); return true;
}
function clickValue() { return focusMul() * (CLICK.base + effSum('clickAdd')) * effMul('clickMul') * (eggMachine('founder') ? 1 + EGGS.founder.click : 1) * clickFrenzyMul() * (1 + LEGACY.click * legacyPts()) * (hasSkill('fibre') ? skillVal('fibre') : 1); }
function critChance() { return clamp(CLICK.critChance + effSum('critChance'), 0, 1); }
function critMult() { return CLICK.critMult + effSum('critMult'); }
function comboMaxSteps() { return CLICK.comboMax + effSum('comboMax'); }
function comboMult() { return 1 + Math.floor(G.combo) * CLICK.comboStep; }
function arpu() { return ECONOMY.arpu * effMul('arpuMul') * repMul() * (hasSkill('unicorn') ? skillVal('unicorn') : 1); }
function churnRate() { return ECONOMY.churn * effMul('churnMul') * (hasSkill('loyal') ? skillVal('loyal') : 1); }
function incomePerSec() { return S.followers * arpu() * (G.avail == null ? 1 : G.avail); }
// Départs de visiteurs : coupure non couverte par la redondance, et solde négatif
function extraChurn() { return (1 - (G.avail == null ? 1 : G.avail)) * OPS.outageChurn + (S.money < 0 ? BILLS.debtChurn : 0); }
function followersPerSec() { return G.prod.fps; }
function audienceMax() { return followersPerSec() / churnRate(); }
// Audience : dF/dt = P − c·F  →  F(t) = Feq + (F0 − Feq)·e^(−ct) ; argent = a·∫F dt (formule exacte)
function flowStep(F0, P, c, a, dt) {
  const Feq = P / c, e = Math.exp(-c * dt);
  return { F: Feq + (F0 - Feq) * e, money: a * (Feq * dt + (F0 - Feq) * (1 - e) / c) };
}
function advance(dt, offline) {
  const ci = clientsIncomeSec() * dt;
  if (ci > 0) { if (offline) { S.money += ci; S.totalMoney += ci; } else earn(ci); }
  const r = flowStep(S.followers, followersPerSec(), churnRate() + extraChurn(), arpu() * (G.avail == null ? 1 : G.avail) * (offline ? 1 : frenzyMul()), dt);
  S.followers = Math.max(0, r.F);
  if (r.money > 0) { if (offline) { S.money += r.money; S.totalMoney += r.money; } else earn(r.money); }
}
function offlineCapSec() { return TIME.offlineCapH * 3600; }
// Paye `cost` si `ok` et si l'argent suffit, sinon son d'erreur ; renvoie true si c'est payé
function pay(cost, ok = true) { if (!ok || !(S.money >= cost)) { sfx('error'); return false; } S.money -= cost; return true; }
function earn(v) { S.money += v; S.totalMoney += v; G.hist[G.histIdx] += v; }
function moneyRate() { let s = 0; for (const v of G.hist) s += v; return s / CLICK.rateWindowS; }
// Achats progressifs : chaque élément exige le précédent de sa liste (G.noLocks : auto-tests, outils)
const PLACE_ORDER = ['room', 'local', 'microdc', 'tier3', 'hyper'];
const tierUnlocked = k => G.noLocks || k <= S.unlock.tier;
const placePrev = type => PLACE_ORDER[PLACE_ORDER.indexOf(type) - 1] || null;
// Un lieu exige de POSSÉDER (aujourd'hui, n'importe où) au moins un lieu du type précédent : pas d'hyperscale sans Tier III, etc.
// (ou un lieu plus grand : qui a revendu ses locaux mais possède un Tier III peut toujours acheter un micro-datacenter)
const placeUnlocked = type => G.noLocks || !placePrev(type) || S.places.some(p => PLACE_ORDER.indexOf(p.type) >= PLACE_ORDER.indexOf(placePrev(type)));
function upPrev(u) { const L = UPGRADES.filter(x => x.cat === u.cat), i = L.indexOf(u); return i > 0 ? L[i - 1] : null; }
function secPrev(it) { const L = SEC_ITEMS.filter(x => x.grp === it.grp), i = L.indexOf(it); return i > 0 ? L[i - 1] : null; }
const upPrevMissing = u => { const q = upPrev(u); return !G.noLocks && q && lvl(q.id) < 1 ? q : null; };
const secPrevMissing = it => { const q = secPrev(it); return !G.noLocks && q && !hasSec(q.id) ? q : null; };
const upLocked = u => !!upPrevMissing(u) || (u.nodes && pveNodes().length < u.nodes) || (u.req && !hasUp(u.req));
function canBuy(u) { return !(u.max && lvl(u.id) >= u.max) && !upLocked(u) && S.money >= upCost(u, lvl(u.id)); }
function buyUpgrade(id) {
  const u = UPGRADES.find(x => x.id === id);
  if (!u || u.cat === 'redund' || !canBuy(u)) { sfx('error'); return false; }   // redondance : buyRed(site, id)
  S.money -= upCost(u, lvl(u.id));
  S.upgrades[id] = lvl(id) + 1;
  if (u.cat === 'pve') machinesChanged();
  sfx('buy'); vib(FX.vibBuy);
  toast(t('toast_bought', { name: t('up_' + id) }));
  S.stats.upgradesBought++;
  Save.soon();
  return true;
}

/* === CORE: machines === */
const tierName = i => t('tier_' + TIERS[i].id);
/* === CORE: places === */
const regionById = id => REGIONS.find(r => r.id === id);
const regionName = id => t('reg_' + id);
const placeCont = p => (regionById(p.region) || {}).cont;
// Index des lieux par id, reconstruit quand la liste change (achat, fermeture, chargement)
function placeById(id) {
  let ix = G.pIdx;
  if (!ix || ix.arr !== S.places || ix.n !== S.places.length) ix = G.pIdx = { arr: S.places, n: S.places.length, map: new Map(S.places.map(p => [p.id, p])) };
  return ix.map.get(id);
}
const placeType = p => PLACE_TYPES[p.type];
const placeDefName = p => p.type === 'home' ? t('place_home') : t('place_' + p.type) + ' · ' + regionName(p.region);
const placeName = p => p.name || placeDefName(p);
// Nom court pour les puces : nom perso, sinon la ville
const placeShort = p => p.name || (p.type === 'home' ? t('place_home') : regionName(p.region));
// Lieux achetés (pas la maison ni la salle louée) : boutons « tout améliorer / tout faire évoluer / toutes les VM »
const boughtPlace = p => p.type !== 'home' && !placeType(p).rent;
// Ordre choisi par le joueur (p.ord), sans toucher à S.places (la maison reste S.places[0])
function placesOrdered() {
  return S.places.map((p, i) => [p.ord != null ? p.ord : i, i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
function movePlace(p, dir) {
  const L = placesOrdered(), i = L.indexOf(p), j = i + dir;
  if (i < 0 || j < 0 || j >= L.length) return false;
  [L[i], L[j]] = [L[j], L[i]]; L.forEach((x, k) => { x.ord = k; });
  Save.soon(); return true;
}
function renamePlace(p, name) {
  const v = String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, PLACE.nameMax);
  if (v && v !== placeDefName(p)) p.name = v; else delete p.name;
  Save.soon(); return true;
}
const machinesIn = pid => S.machines.filter(m => m.place === pid);
const placeUsed = pid => machinesIn(pid).reduce((a, m) => a + TIERS[m.tier].size, 0);
function placeCap(p) { const pt = placeType(p); return pt.rackSlots ? Math.min(pt.slots, pt.rackSlots * ((pt.racksIncl || 0) + (p.racks || 0))) : pt.slots; }
const placeFree = p => placeCap(p) - placeUsed(p.id);
// Lieu plus rempli que sa capacité (Tier III / hyperscale réduits en 1.4.1) : on garde les machines, on ne peut plus en ajouter
const placeOver = p => Math.max(0, -placeFree(p));
const fitsIn = (p, tier) => !p.off && tier <= placeType(p).maxTier && placeFree(p) >= TIERS[tier].size;
const maxTierAvailable = () => Math.max(...S.places.map(p => placeType(p).maxTier));
const racksLeft = p => { const pt = placeType(p); return pt.rackSlots ? Math.ceil(pt.slots / pt.rackSlots) - (pt.racksIncl || 0) - (p.racks || 0) : 0; };
const rackCost = p => Math.ceil(placeType(p).rackCost * Math.pow(PLACE.rackGrowth, p.racks || 0));
const placesOfType = type => S.places.filter(p => p.type === type);
const placeCost = type => Math.ceil(PLACE_TYPES[type].cost * Math.pow(PLACE.costGrowth, placesOfType(type).length) * (hasSkill('turnkey') ? skillVal('turnkey') : 1));
function regionsFor(type) {
  const pt = PLACE_TYPES[type], z = pt.zone;
  return REGIONS.filter(r => z === 'world' || (z === 'eu' && r.zone !== 'world') || (z === 'fr' && r.zone === 'fr'))
    .filter(r => !(pt.perRegion && S.places.filter(p => p.type === type && p.region === r.id).length >= pt.perRegion));
}
function placeLevel(p) {
  if (p.type === 'home') return 0;
  if (p.region === HOME_REGION) return 1;
  const z = regionById(p.region).zone;
  return z === 'fr' ? 2 : z === 'eu' ? 3 : 4;
}
const mapUnlocked = () => Math.max(0, ...S.places.map(placeLevel));
function checkMapLevel() {
  const l = mapUnlocked();
  if (l > (S.mapMax || 0)) { S.mapMax = l; G.mapLevel = null; announce('🗺️', t('map_unlock_title'), t('map_unlock_desc', { l: t('map_level_' + l) })); }
}
function buyPlace(type, region) {
  const c = placeCost(type);
  if (!pay(c, placeUnlocked(type) && regionsFor(type).some(r => r.id === region))) return null;
  if (!S.unlock.places.includes(type)) S.unlock.places.push(type);
  const p = { id: 'p' + S.nextPlaceId++, type, region, racks: 0, off: false, paid: c, ord: Math.max(0, ...placesOrdered().map((x, i) => x.ord != null ? x.ord : i)) + 1 };
  S.places.push(p); S.stats.placesBought++;
  sfx('evolve'); vib(FX.vibCrit);
  if (!G.silent) toast(t('pl_bought', { p: t('place_' + type), r: regionName(region) }));
  checkMapLevel(); machinesChanged();
  return p;
}
function buyRack(p) {
  if (racksLeft(p) <= 0) return false;
  const c = rackCost(p);
  if (!pay(c)) return false;
  p.paid = (p.paid || 0) + c; p.racks = (p.racks || 0) + 1;
  sfx('install'); machinesChanged();
  return true;
}
const placeRefund = p => placeType(p).rent ? 0 : Math.floor((p.paid || 0) * PLACE.sellRatio);
function closePlace(p) {
  if (p.type === 'home') return 0;
  const v = placeRefund(p);
  for (const m of machinesIn(p.id)) { m.place = null; m.moveUntil = 0; }
  S.places.splice(S.places.indexOf(p), 1); G.pIdx = null;
  if (v) earn(v);
  if (G.placeId === p.id) G.placeId = 'home';
  machinesChanged();
  return v;
}
function restorePlace(p) {
  if (S.money < 0) { sfx('error'); toast(t('pl_restore_need')); return false; }
  p.off = false; sfx('install'); machinesChanged();
  return true;
}
function placePue(p) { const pt = placeType(p); return pt.rackSlots ? Math.max(PLACE.pueMin, pt.pue + effSum('pueAdd')) : pt.pue; }
function kwhPrice(p) { const r = regionById(p.region); return certKwhMul(p) * placeType(p).kwh * (r ? r.kwh : 1) * effMul('kwhMul') * (p.type === 'home' ? effMul('homeElecMul') : 1); }
// Coûts mensuels d'un lieu (un lieu coupé ne coûte rien)
function placeCosts(p, ms) {
  const z = { elec: 0, water: 0, rent: 0, net: 0, netBase: 0, netTransit: 0, ins: 0, secu: 0, ops: 0, salary: 0, coffee: 0, audit: 0, total: 0, kw: 0, fps: 0 };
  if (p.off) return z;
  const pt = placeType(p); ms = ms || machinesIn(p.id);
  const W = ms.reduce((a, m) => a + machineW(m), 0), kwhIT = W * PLACE.hoursPerMonth / 1000;
  const fps = ms.reduce((a, m) => a + machineFps(m), 0);
  z.kw = W / 1000; z.fps = fps;
  z.elec = kwhIT * placePue(p) * kwhPrice(p);
  z.water = kwhIT * pt.water;
  z.rent = pt.rent; z.ins = pt.ins;
  // forfait au prorata du remplissage (au moins PLACE.netMin) + transit selon la production
  const cap = placeCap(p), fill = Math.max(PLACE.netMin, cap ? Math.min(1, placeUsed(p.id) / cap) : 0);
  z.netBase = pt.net * fill; z.netTransit = pt.netPerFps * fps; z.net = z.netBase + z.netTransit;
  const oc = placeOpsCosts(p); z.ops = oc.backup + oc.maint; z.secu = oc.phys;
  z.total = z.elec + z.water + z.rent + z.net + z.ins + z.ops + z.secu;
  return z;
}
function billEstimate() {
  const b = { total: 0 }; for (const k of BILLS.cats) b[k] = 0;
  const by = {}; for (const m of S.machines) if (m.place) (by[m.place] = by[m.place] || []).push(m);   // un seul passage sur les machines
  for (const p of S.places) { const c = placeCosts(p, by[p.id] || []); for (const k of BILLS.cats) b[k] += c[k]; b.total += c.total; }
  const sm = secMonthly(); b.secu += sm; b.total += sm;
  b.salary = salaryTotal(); b.total += b.salary;
  b.coffee = coffeeMonthly(); b.total += b.coffee;
  b.audit = certMonthly(); b.total += b.audit;
  const lk = S.links.reduce((a, l) => a + linkMonthly(l), 0); b.net += lk; b.total += lk;
  if (companyEgg()) { for (const k of BILLS.cats) b[k] *= COMPANY_EGG.bill; b.total *= COMPANY_EGG.bill; }
  return b;
}
/* === CORE: moves === */
const moveCost = m => Math.ceil(TIERS[m.tier].base * MOVE.costFactor + MOVE.perSlot * TIERS[m.tier].size);
const inTransit = m => !!m.moveUntil && S.gameTime < m.moveUntil;
function moveMachine(m, pid) {
  const p = placeById(pid);
  if (!p || p.id === m.place || !fitsIn(p, m.tier)) return false;
  const c = moveCost(m);
  if (!pay(c)) return false;
  installMachine(m, pid);
  m.moveUntil = S.gameTime + MOVE.downtimeDays * TIME.daySec;
  S.stats.moves++; sfx('install');
  machinesChanged();
  return true;
}
const ownedOfTier = i => S.machines.reduce((a, m) => a + (m.tier === i), 0);
// prix d'une machine : exponentiel au début, puis linéaire (sinon le 100e nœud Proxmox coûtait des milliards de milliards)
const tierCostAt = (i, n) => Math.ceil(TIERS[i].base * Math.pow(MACHINE.costGrowth, Math.min(n, MACHINE.costSoftAt)) * (1 + MACHINE.costLinear * Math.max(0, n - MACHINE.costSoftAt)));
const tierCost = i => tierCostAt(i, ownedOfTier(i));
const mupLvl = (m, id) => (m.ups && m.ups[id]) || 0;
const mupCost = (m, u) => Math.ceil(TIERS[m.tier].base * u.costFactor * Math.pow(u.growth, mupLvl(m, u.id)));
const machineBonus = m => MACHINE_UPS.reduce((a, u) => a + mupLvl(m, u.id) * u.bonus, 0);
const allMaxed = m => MACHINE_UPS.every(u => mupLvl(m, u.id) >= u.max);
const sellValue = m => Math.floor((m.spent || 0) * MACHINE.sellRatio);
const machineW = m => TIERS[m.tier].w + (isPve(m) ? (m.vms || 0) * PVE.vmW : 0);
// production de base : un nœud Proxmox produit via ses VM libres (non louées à des clients)
const baseFps = m => isPve(m) ? (m.vms || 0) * PVE.vmFps * (G.vmFree == null ? 1 : G.vmFree) * cephFpsMul() * (isEgg(m, 'pve') ? 1 + EGGS.pve.fps : 1) : TIERS[m.tier].fps;
const companyEgg = () => !!(S.company && String(S.company.name).trim().toLowerCase() === COMPANY_EGG.name);
function globalFpsMul() { return (companyEgg() ? 1 + COMPANY_EGG.fps : 1) * (1 + ACH.bonus * achCount()) * (1 + LEGACY.prod * legacyPts()) * (hasSkill('rootworld') ? skillVal('rootworld') : 1); }
// production brute d'une machine installée (sans pannes ni bridage) ; G.prod.gmul = bonus globaux, calculés une fois par computeProd
const rawFps = (m, mul) => baseFps(m) * (1 + machineBonus(m)) * (mul[m.tier] || 1) * G.prod.gmul;
function machineFps(m) {
  if (!m.place || inTransit(m) || isDown(m)) return 0;
  const p = placeById(m.place); if (!p || p.off) return 0;
  return rawFps(m, G.prod.mul) * (p.throttleUntil > S.gameTime ? INCIDENT.throttle : 1);
}
function computeProd() {
  const cnt = TIERS.map(() => 0);
  for (const m of S.machines) if (m.place) cnt[m.tier]++;
  const mul = cnt.map(n => Math.pow(MILESTONES.mult, MILESTONES.counts.filter(c => n >= c).length));
  G.prod = { cnt, mul, fps: 0, gmul: globalFpsMul() };
  const vs = vmState(); G.vmFree = vs.all ? 1 - vs.used / vs.all : 1;
  G.vmMap = S.clients.list.length ? placeClientVms() : {};
  // disponibilité par site : la redondance d'un site couvre les machines coupées de CE site
  let fps = 0, cap = 0; const per = {};
  for (const m of S.machines) {
    const f = machineFps(m); fps += f;
    const p = m.place && placeById(m.place);
    if (p && !p.off) { const r = rawFps(m, mul), x = per[p.id] || (per[p.id] = { fps: 0, cap: 0 }); x.fps += f; x.cap += r; cap += r; }
  }
  G.prod.fps = fps; G.prod.cap = cap;
  let served = 0; G.availP = {};
  for (const id in per) { const p = placeById(id), x = per[id], a = x.cap > 0 ? clamp(x.fps * (1 + redSum(p)) / x.cap, 0, 1) : 1; G.availP[id] = a; served += a * x.cap; }
  G.avail = cap > 0 ? clamp(served / cap, 0, 1) : 1;
}
function hostDefault(tier, n) { return 'deb-' + TIERS[tier].prefix + '-' + String(n).padStart(MACHINE.hostDigits, '0'); }
// Noms de machines uniques (comme sur un vrai réseau) : un nom déjà pris est refusé, un nom par défaut pris reçoit un suffixe
const hostTaken = (name, except) => S.machines.some(x => x !== except && (x.host || '').toLowerCase() === String(name).toLowerCase());
function uniqueHost(base, except) { if (!hostTaken(base, except)) return base; let k = 2, v; do { v = (base.slice(0, MACHINE.hostMax - 1 - String(k).length) + '-' + k).replace(/--+/g, '-'); k++; } while (hostTaken(v, except)); return v; }
function machinesChanged() { computeProd(); checkMilestones(); Save.soon(); }
function checkMilestones() {
  G.prod.cnt.forEach((n, i) => {
    const lv = MILESTONES.counts.filter(c => n >= c).length;
    if (lv > (S.milestones[i] || 0)) {
      S.milestones[i] = lv;
      announce('🎉', t('milestone_title'), t('milestone_desc', { n: MILESTONES.counts[lv - 1], tier: tierName(i), m: fmt(Math.pow(MILESTONES.mult, lv)) }));
    }
  });
}
function installMachine(m, pid) {
  const p = placeById(pid);
  if (!p || !fitsIn(p, m.tier)) return false;
  S.machines.splice(S.machines.indexOf(m), 1); S.machines.push(m); // l'installation la plus récente va en bas de la baie
  m.place = pid; m.moveUntil = 0;
  return true;
}
function buyMachine(tier, pid) {
  if (tier > maxTierAvailable() || !tierUnlocked(tier)) return null;
  const cost = tierCost(tier);
  if (!pay(cost)) return null;
  const n = S.nextId++;
  const m = { id: n, tier, host: uniqueHost(hostDefault(tier, n)), place: null, ups: {}, spent: cost };
  if (isPve(m)) m.vms = PVE.vmStart;
  if (hasSkill('ansible')) m.ups.ram = Math.max(m.ups.ram || 0, skillVal('ansible'));
  S.machines.push(m); S.stats.bought++; freshInstall(m);
  const target = pid ? placeById(pid) : S.places.find(p => fitsIn(p, tier));
  const ok = target && installMachine(m, target.id);
  sfx('install'); vib(FX.vibBuy);
  if (!G.silent) toast(ok ? t('toast_installed', { host: m.host, place: placeName(target) }) : t('toast_stocked', { host: m.host }));
  if (S.stats.bought === 1 && !G.silent) setTimeout(() => toast(t('first_machine')), 900);
  machinesChanged();
  return m;
}
function buyMachineUp(m, uid) {
  const u = MACHINE_UPS.find(x => x.id === uid);
  if (!u || mupLvl(m, uid) >= u.max) return false;
  const c = mupCost(m, u);
  if (!pay(c)) return false;
  m.spent = (m.spent || 0) + c;
  m.ups[uid] = mupLvl(m, uid) + 1; S.stats.upgradesBought++;
  sfx('upgrade'); vib(FX.vibTap);
  machinesChanged();
  return true;
}
// Améliorations en lot d'un lieu (v1.1.8) : toutes les étapes restantes (machine × amélioration × niveau),
// triées par prix. Le coût d'une amélioration monte à chaque niveau, donc l'ordre croissant respecte les niveaux.
// Cache par lieu, refait seulement quand les machines ou leurs niveaux changent.
const bulkCache = new Map();
function bulkSteps(pid) {
  const ms = machinesIn(pid);
  let key = ms.length + ':' + S.stats.upgradesBought;
  for (const m of ms) key += ',' + m.id + '.' + m.tier;
  const hit = bulkCache.get(pid); if (hit && hit.key === key) return hit;
  const steps = [];
  for (const m of ms) for (const u of MACHINE_UPS) {
    const base = TIERS[m.tier].base * u.costFactor;
    for (let L = mupLvl(m, u.id); L < u.max; L++) steps.push({ m, u, L, c: Math.ceil(base * Math.pow(u.growth, L)) });
  }
  steps.sort((x, y) => x.c - y.c);
  const sum = []; let acc = 0; for (const st of steps) sum.push(acc += st.c);
  const r = { key, steps, sum }; bulkCache.set(pid, r); return r;
}
// Ce que l'argent actuel permet : n améliorations pour cost $ (le plus grand préfixe abordable)
function bulkPlan(pid) {
  const { steps, sum } = bulkSteps(pid), money = S.money;
  let lo = 0, hi = sum.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sum[mid] <= money) lo = mid + 1; else hi = mid; }
  return { n: lo, cost: lo ? sum[lo - 1] : 0, left: steps.length, next: steps.length ? steps[0].c : 0 };
}
function bulkUpgrade(pid) {
  const plan = bulkPlan(pid); if (!plan.n) { sfx('error'); return null; }
  const { steps } = bulkSteps(pid); let n = 0, cost = 0;
  for (let i = 0; i < plan.n; i++) {
    const { m, u, L, c } = steps[i];
    if (mupLvl(m, u.id) !== L || !(S.money >= c)) break;
    S.money -= c; m.spent = (m.spent || 0) + c;
    m.ups[u.id] = L + 1; S.stats.upgradesBought++; n++; cost += c;
  }
  if (!n) return null;
  sfx('upgrade'); vib(FX.vibTap); machinesChanged();
  return { n, cost };
}
function evolveCheck(m) { return evolveCheckRoom(m, null); }
// room = null : place réelle du lieu ; un nombre : place supposée (Infinity = ne pas vérifier, pour évaluer un lot)
function evolveCheckRoom(m, room) {
  const next = m.tier + 1;
  if (next >= TIERS.length) return { ok: false, msg: t('m_evolve_top') };
  if (!allMaxed(m)) return { ok: false, msg: t('m_evolve_need') };
  if (!m.place) return { ok: false, msg: t('m_evolve_install') };
  const p = placeById(m.place);
  if (next > placeType(p).maxTier) return { ok: false, msg: t('m_evolve_place', { place: placeName(p), t: tierName(next) }) };
  const extra = TIERS[next].size - TIERS[m.tier].size;
  if ((room == null ? placeFree(p) : room) < extra) return { ok: false, msg: t('m_evolve_room', { n: extra - placeFree(p), t: tierName(next) }) };
  return { ok: true, next, cost: Math.ceil(TIERS[next].base * EVOLVE.costFactor * (hasSkill('evofast') ? skillVal('evofast') : 1)) };
}
function evolveMachine(m) {
  const ch = evolveCheck(m);
  if (!pay(ch.cost, ch.ok)) return false;
  m.spent = (m.spent || 0) + ch.cost;
  if (m.host === hostDefault(m.tier, m.id)) m.host = uniqueHost(hostDefault(ch.next, m.id), m);
  m.tier = ch.next; m.ups = {}; S.stats.evolved++; freshInstall(m);
  if (m.tier > S.unlock.tier) { S.unlock.tier = m.tier; if (!G.silent) setTimeout(() => announce(TIERS[m.tier].icon, t('unlock_tier_t'), t('unlock_tier', { t: tierName(m.tier) })), 300); }
  if (isPve(m)) m.vms = Math.max(m.vms || 0, PVE.vmStart);
  sfx('evolve'); vib(FX.vibCrit);
  if (!G.silent && !G.bulkEvo) { toast(t('m_evolved', { host: m.host, t: tierName(m.tier) })); particles(innerWidth / 2, innerHeight / 2, FX.critParticles, ['#ffd447', '#22e6ff', '#39ff88']); }
  machinesChanged();
  return true;
}
// Tout faire évoluer : les évolutions possibles du lieu, les moins chères d'abord, tant que l'argent et la place suffisent
function evoPlan(pid) {
  const p = placeById(pid); if (!p) return { n: 0, cost: 0, ready: 0, next: 0 };
  const cand = machinesIn(pid).map(m => ({ m, ch: evolveCheckRoom(m, Infinity) })).filter(x => x.ch.ok).sort((a, b) => a.ch.cost - b.ch.cost);
  let free = placeFree(p), money = S.money, n = 0, cost = 0;
  const list = [];
  for (const { m, ch } of cand) {
    const extra = TIERS[ch.next].size - TIERS[m.tier].size;
    if (extra > free || ch.cost > money) continue;
    free -= extra; money -= ch.cost; cost += ch.cost; n++; list.push(m);
  }
  return { n, cost, ready: cand.length, next: cand.length ? cand[0].ch.cost : 0, list };
}
function evolveAll(pid) {
  const plan = evoPlan(pid); if (!plan.n) { sfx('error'); return null; }
  let n = 0, cost = 0;
  G.bulkEvo = true;
  try { for (const m of plan.list) { const ch = evolveCheck(m); if (ch.ok && S.money >= ch.cost && evolveMachine(m)) { n++; cost += ch.cost; } } }
  finally { G.bulkEvo = false; }
  if (!n) return null;
  if (!G.silent) particles(innerWidth / 2, innerHeight / 2, FX.critParticles, ['#ffd447', '#22e6ff', '#39ff88']);
  return { n, cost };
}
function sellMachine(m) {
  const v = sellValue(m);
  S.machines.splice(S.machines.indexOf(m), 1);
  earn(v); S.stats.sold++;
  sfx('buy');
  machinesChanged();
  return v;
}
function stockMachine(m) { m.place = null; m.moveUntil = 0; machinesChanged(); }
function renameMachine(m, name) {
  const v = String(name || '').trim().toLowerCase();
  if (!new RegExp('^[a-z0-9]([a-z0-9-]{0,' + (MACHINE.hostMax - 2) + '}[a-z0-9])?$').test(v) || hostTaken(v, m)) return false;
  const before = eggOf(m); m.host = v; Save.soon(); eggCheck(m, before);
  return true;
}
