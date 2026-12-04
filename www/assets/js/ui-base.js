// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// ui-base.js — interface : outils, barre du haut, navigation, carte
'use strict';

/* =====================================================================
   === UI: helpers (toast, modal, fx) ===
   ===================================================================== */
function toast(msg) {
  if (G.silent) return;
  const box = $('#toasts'); if (!box) return;
  while (box.childElementCount > 2) box.firstChild.remove();
  const e = h('div', { class: 'toast' }, msg); box.append(e);
  setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 320); }, 2600);
}
const Modal = (() => {
  const stack = [];
  function open({ title, body, buttons, cls, locked }) {
    const root = $('#modals');
    const m = h('div', { class: 'modal ' + (cls || '') });
    if (title) m.append(h('h3', null, title));
    m.append(...[].concat(body || []).flat(Infinity).filter(x => x != null && x !== false));
    if (buttons && buttons.length) m.append(h('div', { class: 'btns' }, buttons.map(b => h('button', { class: 'btn ' + (b.cls || ''),
      onclick: () => { if (!b.keep) close(rec); b.onClick && b.onClick(); } }, b.label))));
    const bg = h('div', { class: 'modal-bg' }, m);
    bg.addEventListener('click', e => { if (e.target === bg && !locked) close(rec); });
    const rec = { bg, locked }; stack.push(rec); root.append(bg);
    return rec;
  }
  function close(rec) { const i = stack.indexOf(rec); if (i < 0) return; stack.splice(i, 1); rec.bg.remove(); }
  function closeTop() { const r = stack[stack.length - 1]; if (!r) return false; if (r.locked) return true; close(r); return true; }
  function closeAll() { while (stack.length) close(stack[stack.length - 1]); }
  return { open, close, closeTop, closeAll, count: () => stack.length, top: () => stack[stack.length - 1] };
})();
function confirmBox(msg, yes, danger) {
  Modal.open({ body: h('p', null, msg), buttons: [{ label: t('confirm'), cls: danger ? 'red' : '', onClick: yes }, { label: t('cancel'), cls: 'cy' }] });
}
function floatText(x, y, text, cls) {
  const fx = $('#fx'); while (fx.childElementCount > FX.floatMax) fx.firstChild.remove();
  const e = h('div', { class: 'float ' + (cls || ''), style: `left:${x}px;top:${y}px;--dx:${(Math.random() * 60 - 30) | 0}px` }, text);
  e.addEventListener('animationend', () => e.remove()); fx.append(e);
}
function particles(x, y, n, colors) {
  const fx = $('#fx');
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 70;
    const p = h('i', { class: 'pt', style: `left:${x}px;top:${y}px;background:${colors[i % colors.length]};--tx:${Math.cos(a) * d | 0}px;--ty:${Math.sin(a) * d | 0}px` });
    p.addEventListener('animationend', () => p.remove()); fx.append(p);
  }
}
// Quand la partie change d'un coup (Renaissance, retour avant la tempête, import, nouvelle partie) :
// on oublie ce qui appartenait à l'ancienne (revenu affiché, notifications, annonces, combo, analyses en cours)
function resetSession() {
  G.hist.fill(0); G.combo = 0; G.checkups = {}; G.disp.money = S.money; G.disp.followers = S.followers;
  anQ.length = 0; document.querySelectorAll('.announce, #rootshell').forEach(e => e.remove());
  const box = $('#toasts'); if (box) box.replaceChildren();
  if (typeof bulkCache !== 'undefined') bulkCache.clear();
}
// Annonces plein écran en file d'attente (v1.3.1) : une à la fois, plus courtes quand d'autres attendent,
// au plus 5 en attente (les plus anciennes en attente sont abandonnées)
const anQ = [];
function announce(icon, title, desc) {
  if (G.silent) return;
  anQ.push([icon, title, desc]); if (anQ.length > 5) anQ.splice(1, anQ.length - 5);
  if (anQ.length === 1) announceNext();
}
function announceNext() {
  const x = anQ[0]; if (!x) return;
  let done = false;
  const close = () => { if (done) return; done = true; el.remove(); anQ.shift(); announceNext(); };
  const el = h('div', { class: 'announce', onclick: close }, h('div', { class: 'an-box' }, h('div', { class: 'an-ic' }, x[0]), h('div', { class: 'an-t' }, x[1]), h('div', { class: 'an-d' }, x[2])));
  document.body.append(el);
  particles(innerWidth / 2, innerHeight / 2, FX.critParticles * 2, ['#ffd447', '#ff3df0', '#22e6ff', '#39ff88']);
  sfx('milestone'); vib(FX.vibCrit);
  setTimeout(close, anQ.length > 1 ? FX.announceMs * 0.6 : FX.announceMs);
}
function shake() { const a = $('#app'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); setTimeout(() => a.classList.remove('shake'), FX.shakeMs); }
function exportReminder() {
  Modal.open({ title: t('remind_title'), body: h('p', null, t('remind_desc')), buttons: [{ label: t('export'), onClick: openExport }, { label: t('later'), cls: 'cy' }] });
}

/* =====================================================================
   === UI: hud ===
   ===================================================================== */
function gameDate(sec, monthOnly) {
  const day = Math.floor(sec / TIME.daySec), months = t('months').split(',');
  const mi = Math.floor(day / TIME.monthDays), y = TIME.startYear + Math.floor(mi / TIME.yearMonths);
  const m = months[mi % TIME.yearMonths];
  return monthOnly ? m + ' ' + y : t('date_fmt', { d: day % TIME.monthDays + 1, m, y });
}
function renderHud() {
  $('#hud').replaceChildren(
    h('div', { class: 'hud-row' },
      h('div', { class: 'hud-res' }, h('b', { id: 'h-money' }), h('small', { id: 'h-mrate' })),
      h('div', { class: 'hud-res f' }, h('span', null, '👥'), h('b', { id: 'h-fol' }), h('small', { id: 'h-frate' }))),
    h('div', { class: 'hud-row hud-sub' },
      h('span', { id: 'h-date' }), h('span', { id: 'h-bill' }),
      h('span', { class: 'threat', id: 'h-threat' })));
}
function updateHud(dt) {
  const k = Math.min(1, dt * FX.counterLerp);
  for (const key of ['money', 'followers']) {
    const target = S[key]; let d = G.disp[key];
    d += (target - d) * k; if (Math.abs(target - d) < Math.max(0.5, Math.abs(target) * 1e-4)) d = target;
    G.disp[key] = d;
  }
  setText($('#h-money'), money(G.disp.money)); $('#h-money').classList.toggle('neg', S.money < 0);
  setText($('#h-fol'), fmt(G.disp.followers));
  // le reste ne bouge qu'au rythme du jeu : 10 fois par seconde suffit (au lieu de 60)
  G.hudT = (G.hudT || 0) + dt; if (G.hudT < 0.1) return; G.hudT = 0;
  setText($('#h-mrate'), '+' + t('per_sec', { v: fmt(moneyRate()) }));
  setText($('#h-frate'), '+' + t('per_sec', { v: fmt(followersPerSec()) }));
  setText($('#h-date'), '📅 ' + gameDate(S.gameTime));
  const clk = untilBill();
  setText($('#h-bill'), S.monthIndex < BILLS.freeMonths ? t('hud_bill_free', { v: clk }) : t('hud_bill', { a: money(G.bill.total), v: clk }));
  if (!G.thrN || ++G.thrN % 3 === 0) { G.thr = threatLevel(); G.thrN = G.thrN || 1; }
  const th = $('#h-threat'); setText(th, '🛡 ' + t('threat_' + G.thr)); th.className = 'threat thr' + G.thr;
}

/* =====================================================================
   === UI: nav ===
   ===================================================================== */
function renderNav() {
  const parent = MORE_VIEWS.some(v => v.id === G.view) ? 'more' : G.view;
  $('#nav').replaceChildren(...TABS.map(tb => h('button', { class: tb.id === parent ? 'on' : '', 'aria-label': t(tb.key),
    onclick: () => { sfx('blip'); showView(tb.id); } }, h('span', { class: 'ic' }, tb.icon), h('span', null, t(tb.key)),
    null)));
}
function showView(id) {
  G.view = id; G.live = null;
  const v = $('#view'); v.replaceChildren(VIEWS[id] ? VIEWS[id]() : VIEWS.map()); v.scrollTop = 0;
  renderNav(); tipOnce(id); if (id === 'ops' && isDc(placeById(G.opsPlace))) tipOnce('pra');
}
function renderAll() { computeDefense(); computeProd(); document.documentElement.lang = lang(); renderHud(); showView(G.view); }

/* =====================================================================
   === UI: map / tap ===
   ===================================================================== */
function neighborhoodSvg() {
  const svg = sv('svg', { viewBox: '0 0 360 190', role: 'img', 'aria-label': t('map_level_0') });
  svg.append(sv('rect', { width: 360, height: 190, fill: '#04100b' }));
  // rues
  const road = { fill: '#0c2219' };
  [60, 140].forEach(y => svg.append(sv('rect', Object.assign({ x: 0, y: y - 6, width: 360, height: 12 }, road))));
  [90, 230, 320].forEach(x => svg.append(sv('rect', Object.assign({ x: x - 6, y: 0, width: 12, height: 190 }, road))));
  // pâtés de maisons (pseudo-aléatoire déterministe)
  const blocks = [[0, 84, 0, 54], [96, 224, 0, 54], [236, 314, 0, 54], [326, 360, 0, 54], [0, 84, 66, 134], [96, 224, 66, 134],
    [326, 360, 66, 134], [0, 84, 146, 190], [96, 224, 146, 190], [236, 314, 146, 190], [326, 360, 146, 190]];
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const homeX = 160, homeY = 100;
  for (const [x0, x1, y0, y1] of blocks) for (let x = x0 + 5; x + 12 < x1; x += 18) for (let y = y0 + 6; y + 12 < y1; y += 20) {
    if (Math.abs(x - homeX) < 26 && Math.abs(y - homeY) < 26) continue;
    if (rnd() < .3) continue;
    const w = 9 + rnd() * 5, hh = 8 + rnd() * 4;
    svg.append(sv('rect', { x, y: y + 4, width: w, height: hh, rx: 1.2, fill: '#0f251c', stroke: '#17402f', 'stroke-width': .6 }));
    svg.append(sv('path', { d: `M${x - 1} ${y + 4.5}L${x + w / 2} ${y}L${x + w + 1} ${y + 4.5}Z`, fill: '#123326' }));
    if (rnd() < .25) svg.append(sv('rect', { x: x + w / 2 - 1, y: y + 7, width: 2, height: 2, fill: '#ffd44766' }));
  }
  // parc
  svg.append(sv('rect', { x: 238, y: 68, width: 76, height: 64, rx: 6, fill: '#062014' }));
  for (let i = 0; i < 9; i++) svg.append(sv('circle', { cx: 248 + (i % 3) * 26 + rnd() * 6, cy: 80 + Math.floor(i / 3) * 18 + rnd() * 4, r: 5 + rnd() * 2, fill: '#0d3a22' }));
  // NRO + fibre
  const fiberD = `M${homeX} ${homeY}L${homeX} 140L230 140L230 60L320 60L320 22`;
  svg.append(sv('path', { d: fiberD, fill: 'none', stroke: '#22e6ff33', 'stroke-width': 3 }));
  svg.append(sv('path', { d: fiberD, fill: 'none', stroke: '#22e6ff', 'stroke-width': 1.2, class: 'fiber' }));
  svg.append(sv('rect', { x: 310, y: 8, width: 20, height: 14, rx: 2, fill: '#0b1612', stroke: '#22e6ff' }));
  svg.append(sv('text', { x: 300, y: 32, 'font-size': 8, fill: '#6f9e86', 'font-family': 'monospace', 'text-anchor': 'end' }, t('map_nro')));
  // paquets de données : plus de production = plus de paquets
  const fps = followersPerSec(), np = fps > 0 ? clamp(1 + Math.floor(Math.log10(fps + 1) * 2), 1, 8) : 0;
  for (let i = 0; i < np; i++) {
    const c = sv('circle', { r: 2.2, fill: '#39ff88' });
    c.append(sv('animateMotion', { path: fiberD, dur: '2.4s', begin: (i * 2.4 / np).toFixed(2) + 's', repeatCount: 'indefinite' }));
    svg.append(c);
  }
  // la maison (pin)
  const p = S.places[0], n = machinesIn(p.id).length;
  const pin = sv('g', { class: 'pin', transform: `translate(${homeX} ${homeY})` },
    sv('circle', { class: 'pulse', r: 15, fill: 'none', stroke: '#39ff88', 'stroke-width': 2 }),
    sv('circle', { r: 15, fill: '#0b1612', stroke: '#39ff88', 'stroke-width': 2 }),
    sv('text', { 'text-anchor': 'middle', y: 5, 'font-size': 15 }, '🏠'),
    sv('text', { 'text-anchor': 'middle', y: 31, 'font-size': 10, fill: '#c9ffe1', 'font-family': 'monospace' }, placeName(p)));
  if (n) pin.append(sv('circle', { cx: 12, cy: -12, r: 8, fill: '#39ff88' }), sv('text', { x: 12, y: -9, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#02110a', 'font-family': 'monospace' }, String(n)));
  pin.addEventListener('click', () => { sfx('blip'); openPlace('home', 'map'); });
  svg.append(pin);
  return svg;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, a, ...k) { const e = document.createElementNS(SVGNS, tag); for (const n in a) e.setAttribute(n, a[n]); e.append(...k); return e; }
function openPlace(pid, back) { G.placeId = pid; G.placeBack = back || 'more'; showView('place'); }
function pinState(places) {
  if (places.some(p => p.off)) return '#ff4d5e';
  if (places.some(p => machinesIn(p.id).some(inTransit))) return '#ffa53d';
  return '#39ff88';
}
function regionPin(x, y, places, label, W = 360, H = 200) {
  // l'étiquette est décalée pour ne jamais sortir du cadre (bords gauche/droit, bas)
  const lw = String(label).length * 4.6, lx = clamp(0, 3 + lw / 2 - x, W - 3 - lw / 2 - x), ly = y + 22 > H ? -13 : 19;
  const col = pinState(places), big = places.reduce((a, p) => Object.keys(PLACE_TYPES).indexOf(p.type) > Object.keys(PLACE_TYPES).indexOf(a.type) ? p : a, places[0]);
  const g = sv('g', { class: 'pin', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` },
    sv('circle', { class: 'pulse', r: 9, fill: 'none', stroke: col, 'stroke-width': 1.6 }),
    sv('circle', { r: 9, fill: '#0b1612', stroke: col, 'stroke-width': 1.6 }),
    sv('text', { 'text-anchor': 'middle', y: 3.5, 'font-size': 9 }, placeType(big).icon),
    sv('text', { 'text-anchor': 'middle', x: lx.toFixed(1), y: ly, 'font-size': 7.5, fill: '#c9ffe1', 'font-family': 'monospace', stroke: '#04100b', 'stroke-width': 2.5, 'paint-order': 'stroke' }, label));
  if (places.length > 1) g.append(sv('circle', { cx: 7, cy: -7, r: 5, fill: col }), sv('text', { x: 7, y: -4.8, 'text-anchor': 'middle', 'font-size': 6.5, 'font-weight': 700, fill: '#02110a', 'font-family': 'monospace' }, String(places.length)));
  g.addEventListener('click', () => { sfx('blip'); pickPlace(places); });
  for (const p of places) G.mapPins[p.id] = [x, y];
  return g;
}
function pickPlace(places) {
  if (places.length === 1) { openPlace(places[0].id, 'map'); return; }
  Modal.open({ title: t('map_pick_place'), body: places.map(p => h('button', { class: 'pick', onclick: () => { Modal.closeAll(); openPlace(p.id, 'map'); } },
    h('span', { class: 'up-ico' }, placeType(p).icon), h('div', { class: 'grow' }, h('b', null, placeName(p)), h('small', null, t('machines_n', { n: machinesIn(p.id).length }))))),
    buttons: closeBtns() });
}
function citySvg() {
  const svg = sv('svg', { viewBox: '0 0 360 200', role: 'img', 'aria-label': regionName(HOME_REGION) });
  svg.append(sv('rect', { width: 360, height: 200, fill: '#04100b' }));
  let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 260; i++) { const x = rnd() * 360, y = rnd() * 200; svg.append(sv('rect', { x, y, width: 3 + rnd() * 5, height: 3 + rnd() * 4, fill: '#0e241b' })); }
  svg.append(sv('path', { d: 'M-10 150 C 60 120, 110 185, 180 150 S 300 95, 370 125', fill: 'none', stroke: '#0a3140', 'stroke-width': 13 }));
  svg.append(sv('circle', { cx: 180, cy: 100, r: 72, fill: 'none', stroke: '#123326', 'stroke-width': 5 }));
  for (let a = 0; a < 6; a++) { const r = a * Math.PI / 3 + .3; svg.append(sv('line', { x1: 180, y1: 100, x2: 180 + Math.cos(r) * 200, y2: 100 + Math.sin(r) * 200, stroke: '#0f2a20', 'stroke-width': 3 })); }
  const here = S.places.filter(p => p.region === HOME_REGION);
  // maison au centre ; un emplacement fixe par type de lieu autour du périphérique (plusieurs lieux du même type = 1 épingle avec compteur)
  const CITY_SPOT = { room: [180, 34], local: [262, 66], microdc: [262, 140], tier3: [98, 140], hyper: [98, 66] };
  const home = here.filter(p => p.type === 'home');
  if (home.length) svg.append(regionPin(180, 104, home, t('place_home')));
  for (const ty in CITY_SPOT) { const ps = here.filter(p => p.type === ty); if (ps.length) svg.append(regionPin(...CITY_SPOT[ty], ps, t('place_' + ty))); }
  return svg;
}
const GEO_CACHE = {};
function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const xi = P[i], yi = P[i + 1], xj = P[j], yj = P[j + 1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
  }
  return c;
}
function geoView(key) {
  if (GEO_CACHE[key]) return GEO_CACHE[key];
  const v = GEO_VIEWS[key], [l0, b0, l1, b1] = v.bbox, k = v.cos ? Math.cos((b0 + b1) / 2 * Math.PI / 180) : 1;
  // marge intérieure : épingles et étiquettes près des bords restent visibles ; ys étire la vue monde (sinon trop plate)
  const ys = v.ys || 1, pad = 12, padB = 18, W = 360, H = clamp(Math.round((W - 2 * pad) * (b1 - b0) * ys / ((l1 - l0) * k)) + pad + padB, 150, 280);
  const sc = Math.min((W - 2 * pad) / ((l1 - l0) * k), (H - pad - padB) / ((b1 - b0) * ys)), ox = (W - (l1 - l0) * k * sc) / 2, oy = pad + (H - pad - padB - (b1 - b0) * sc * ys) / 2;
  const f = (lon, lat) => [ox + (lon - l0) * k * sc, oy + (b1 - lat) * sc * ys];
  let land = '', hl = '';
  // la grille couvre tout le cadre, pas seulement la bbox : pas de terres coupées net sur les côtés
  const L0 = l0 - Math.ceil(ox / (k * sc) / v.step) * v.step, L1 = l0 + (W - ox) / (k * sc);
  const B1 = b1 + Math.ceil(oy / (sc * ys) / v.step) * v.step, B0 = b1 - (H - oy) / (sc * ys);
  for (let lat = B1; lat >= B0; lat -= v.step) for (let lon = L0; lon <= L1; lon += v.step) {
    if (!v.polys.some(n => inPoly(lon, lat, GEO_POLYS[n])) && !v.hl.some(n => inPoly(lon, lat, GEO_POLYS[n]))) continue;
    const [x, y] = f(lon, lat), d = 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h0';
    if (v.hl.some(n => inPoly(lon, lat, GEO_POLYS[n]))) hl += d; else land += d;
  }
  return (GEO_CACHE[key] = { W, H, f, land, hl, r: v.step * k * sc * 0.6, bbox: v.bbox });
}
function geoSvg(key) {
  const g = geoView(key), [l0, b0, l1, b1] = g.bbox;
  const svg = geoBase(g, { role: 'img', 'aria-label': t('map_level_' + ({ france: 2, europe: 3, world: 4 })[key]) }, '#174d36', '#23794f');
  svg.prepend(sv('rect', { width: g.W, height: g.H, fill: '#04100b' }));
  const vis = REGIONS.filter(r => r.lon >= l0 && r.lon <= l1 && r.lat >= b0 && r.lat <= b1);
  // villes disponibles (points discrets)
  for (const r of vis) { const [x, y] = g.f(r.lon, r.lat); svg.append(sv('circle', { cx: x, cy: y, r: 1.8, fill: '#3c6b55' })); }
  // liens de trafic vers la maison
  const home = regionById(HOME_REGION), [hx, hy] = g.f(home.lon, home.lat);
  const byReg = {};
  for (const p of S.places) (byReg[p.region] = byReg[p.region] || []).push(p);
  for (const id in byReg) {
    const r = regionById(id); if (!vis.includes(r) || id === HOME_REGION) continue;
    const [x, y] = g.f(r.lon, r.lat);
    svg.append(sv('path', { d: `M${hx} ${hy}L${x} ${y}`, stroke: '#22e6ff88', 'stroke-width': 1, fill: 'none', class: 'fiber' }));
  }
  // liens PRA entre datacenters
  for (const l of S.links) {
    const a = placeById(l.a), b = placeById(l.b), ra = a && regionById(a.region), rb = b && regionById(b.region);
    if (!ra || !rb || ra === rb || !vis.includes(ra) || !vis.includes(rb)) continue;
    const [x1, y1] = g.f(ra.lon, ra.lat), [x2, y2] = g.f(rb.lon, rb.lat), cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - Math.hypot(x2 - x1, y2 - y1) * 0.2;
    svg.append(sv('path', { d: `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`, stroke: '#ff3df0', 'stroke-width': 1.4, 'stroke-dasharray': '2 3', fill: 'none', class: 'pralink' }));
  }
  // regroupe les épingles trop proches (lisibilité au dézoom)
  const pins = [];
  for (const id in byReg) {
    const r = regionById(id); if (!vis.includes(r)) continue;
    const [x, y] = g.f(r.lon, r.lat);
    const near = pins.find(q => Math.hypot(q.x - x, q.y - y) < MAP.clusterPx);
    if (near) { near.places.push(...byReg[id]); near.n++; } else pins.push({ x, y, places: byReg[id].slice(), label: regionName(id), n: 1 });
  }
  for (const q of pins) svg.append(regionPin(q.x, q.y, q.places, q.n > 1 ? q.label + ' +' + (q.n - 1) : q.label, g.W, g.H));
  return svg;
}
function mapSvg(level) {
  G.mapPins = { home: [160, 100] };
  if (level === 1) return citySvg();
  if (level >= 2) return geoSvg(['france', 'europe', 'world'][level - 2]);
  return neighborhoodSvg();
}
function mapBox() {
  const wrap = h('div', { class: 'map-wrap' });
  const draw = () => {
    const u = mapUnlocked(), lv = G.mapLevel == null ? u : clamp(G.mapLevel, 0, u);
    const name = lv === 1 ? regionName(HOME_REGION) : t('map_level_' + lv);
    const svg = mapSvg(lv), vb = svg.viewBox.baseVal;
    if (vb && vb.height) wrap.style.setProperty('--ar', vb.width / vb.height);   // sur PC, la carte garde ses proportions et tient dans l'écran
    wrap.replaceChildren(...[svg, h('div', { class: 'map-label' }, ...(S.company ? [companyLogo(14), ' ' + S.company.name + ' · ' + name] : ['◉ ' + name])),
      u > 0 ? h('div', { class: 'map-zoom' },
        h('button', { 'aria-label': t('map_zoom_in'), disabled: lv <= 0, onclick: () => { G.mapLevel = lv - 1; sfx('blip'); draw(); } }, '+'),
        h('button', { 'aria-label': t('map_zoom_out'), disabled: lv >= u, onclick: () => { G.mapLevel = lv + 1; sfx('blip'); draw(); } }, '−')) : null].filter(Boolean));
  };
  draw();
  return wrap;
}
function onTap(e) {
  e.preventDefault();
  Snd.ensure();
  const btn = e.currentTarget, now = performance.now();
  if (now - G.lastClickAt <= CLICK.comboWindowMs) G.combo = Math.min(Math.floor(G.combo) + 1, comboMaxSteps());
  G.lastClickAt = now;
  S.bestCombo = Math.max(S.bestCombo, Math.floor(G.combo));
  const crit = Math.random() < critChance();
  const v = clickValue() * comboMult() * (crit ? critMult() : 1);
  earn(v); S.clicks++;
  const x = e.clientX || (btn.getBoundingClientRect().left + btn.offsetWidth / 2), y = e.clientY || btn.getBoundingClientRect().top;
  if (crit) {
    S.crits++;
    floatText(x, y - 10, t('crit_word') + ' +' + money(v), 'crit');
    particles(x, y, FX.critParticles, ['#ffd447', '#ff3df0', '#22e6ff']);
    shake(); sfx('crit'); vib(FX.vibCrit);
    btn.classList.remove('critflash'); void btn.offsetWidth; btn.classList.add('critflash');
  } else {
    floatText(x, y - 10, '+' + money(v));
    particles(x, y, FX.particles, ['#39ff88', '#22e6ff']);
    sfx('click'); vib(FX.vibTap);
  }
  btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 70);
  G.cmdIdx = (G.cmdIdx + 1) % TERM_CMDS.length;
  setText($('#tap-cmd-txt', btn), TERM_CMDS[G.cmdIdx]);
  const leds = btn.querySelectorAll('.tap-leds i'); leds.forEach((l, i) => l.classList.toggle('on', Math.random() < .5 || i === S.clicks % 3));
}
const VIEWS = {};
// écran large (PC, tablette en paysage) : même requête que la mise en page « grand écran » du CSS
const WIDE_MQ = '(min-width:900px) and (min-height:520px), (min-width:700px) and (min-height:480px) and (orientation:landscape)';
const isWide = () => matchMedia(WIDE_MQ).matches;
VIEWS.map = () => {
  const tap = h('button', { class: 'tap', 'aria-label': t('tap_hint'), onpointerdown: onTap, oncontextmenu: e => e.preventDefault() },
    h('div', { class: 'tap-screen' },
      h('div', { class: 'tap-cmd' }, h('b', null, 'root@' + companySlug()), ':~$ ', h('span', { id: 'tap-cmd-txt' }, TERM_CMDS[G.cmdIdx])),
      h('div', { class: 'tap-big' }, '$', h('span', { class: 'cursor' }, '_')),
      h('div', { class: 'tap-foot' }, h('span', { id: 'tap-val' }), h('span', { id: 'tap-crit' }))),
    h('div', { class: 'tap-leds' }, h('i'), h('i'), h('i')));
  const comboBar = h('i'), comboTxt = h('b');
  const el = h('div', { class: 'mapview' },
    h('div', { class: 'map-cell' }, mapBox()), newsTicker(),
    h('div', { class: 'tap-zone' }, tap,
      h('div', { class: 'combo' }, h('div', { class: 'combo-txt' }, h('span', null, t('combo')), comboTxt), h('div', { class: 'bar' }, comboBar)),
      h('div', { class: 'tap-info dim' }, S.machines.length ? t('map_tap_home') : t('tap_hint'))));
  G.live = () => {
    setText($('#tap-val'), t('per_click', { v: money(clickValue() * comboMult()) }));
    setText($('#tap-crit'), t('crit_chance', { v: Math.round(critChance() * 100) }));
    comboBar.style.width = (Math.floor(G.combo) / comboMaxSteps() * 100) + '%';
    setText(comboTxt, '×' + comboMult().toFixed(2));
  };
  return el;
};
