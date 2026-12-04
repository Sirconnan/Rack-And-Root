// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// ui-menus.js — interface : tutoriel, menu Plus, paramètres, admin
'use strict';

/* =====================================================================
   === UI: tutorial ===
   ===================================================================== */
// Pendant le tuto, le temps est figé : chaque étape correspond à un jour en jeu (day),
// et le jeu avance d'un coup quand on change de jour. Après le tuto, le temps reprend normalement.
// target = élément mis en lumière (seul élément cliquable) · done = condition de passage · next = bouton « Suivant »
// need = argent nécessaire : s'il manque, le tuto renvoie d'abord au terminal · ready = condition pour afficher « Suivant »
const TUT_HOME = () => S.places[0];
// where = vue où se trouve la cible (le tuto y ramène tout seul) · tgt = élément à toucher dans cette vue
// modalOk = la cible est dans une fenêtre · need = argent nécessaire, vérifié AVANT d'envoyer vers l'onglet
const tutCost = {
  buy: () => tierCost(0),
  ram: () => S.machines[0] ? mupCost(S.machines[0], MACHINE_UPS[0]) : 0,
  sec: () => secItemCost(secItem('fail2ban')),
  fix: () => { const p = TUT_HOME(), is = (p.issues || [])[0]; return fixCost(is ? ISSUES.find(x => x.id === is.id) : { w: 14 }); }
};
const TUTORIAL = [
  { id:'goal', day:1, next:true },
  { id:'tap', day:1, where:'map', tgt:'.tap', done: () => S.clicks - S.tut.c0 >= 10 },
  { id:'shop', day:1, need: tutCost.buy, where:'shop', done: () => G.view === 'shop' },
  { id:'buy', day:1, need: tutCost.buy, where:'shop', tgt:'[data-tut=buy_rpi]', done: () => S.machines.length > 0 },
  { id:'followers', day:2, tgt:'#hud .hud-res.f', next:true },
  { id:'place', day:2, need: tutCost.ram, where:'place', done: () => G.view === 'place' },
  { id:'upgrade', day:3, need: tutCost.ram, where:'place', modalOk:true, tgt: () => Modal.count() ? '[data-tut=mup_ram]' : '.mach',
    done: () => S.machines.some(m => Object.keys(m.ups || {}).length) },
  { id:'security', day:4, need: tutCost.sec, where:'security', tgt: () => G.secTab !== 'def' ? '[data-tut=sectab_def]' : '[data-tut=sec_fail2ban]',
    done: () => hasSec('fail2ban') || S.sec.fw[0] > 0 },
  { id:'ops', day:5, need: tutCost.fix, where:'ops', tgt:'[data-tut=checkup]', done: () => !!G.checkups[TUT_HOME().id] || (S.stats.checkups || 0) > 0 },
  { id:'scan', day:5, where:'ops', tgt: () => G.checkups[TUT_HOME().id] ? '.term' : '[data-tut=issues]', next:true, ready: () => !G.checkups[TUT_HOME().id] },
  { id:'issues', day:5, need: tutCost.fix, where:'ops', tgt:'[data-tut=fix]', done: () => !(TUT_HOME().issues || []).length || (S.stats.issuesFixed || 0) > 0 },
  { id:'energy', day:5, where:'energy', done: () => G.view === 'energy' },
  { id:'energyinfo', day:5, where:'energy', tgt:'[data-tut=energy_card]', next:true },
  { id:'bills', day:5, tgt:'#h-bill', next:true },
  { id:'save', day:5, next:true },
  { id:'end', day:5, next:true }
];
const NAV_INDEX = { map:1, shop:2, security:3, ops:4, more:5 };
const CLOSE_SEL = '.modal-bg:last-child .modal > .btns .btn:last-child';
// Chemin vers une vue : bouton de navigation, ou l'élément intermédiaire (maison sur la carte, tuile dans « Plus »)
function tutPathTo(where) {
  if (Modal.count()) return CLOSE_SEL;
  if (where === 'place') return G.view === 'map' ? '.pin' : '#nav button:nth-child(1)';
  if (where === 'energy') return G.view === 'more' ? '[data-tut=tile_energy]' : '#nav button:nth-child(5)';
  return '#nav button:nth-child(' + NAV_INDEX[where] + ')';
}
function tutSelector(st, earn) {
  if (earn) return G.view === 'map' && !Modal.count() ? '.tap' : tutPathTo('map');
  if (st.where && G.view !== st.where) return tutPathTo(st.where);
  if (Modal.count() && !st.modalOk) return CLOSE_SEL;
  return typeof st.tgt === 'function' ? st.tgt() : st.tgt || null;
}
const tutOn = () => !!(S.tut && S.tut.active);
// Fait passer les jours du tuto : le temps de jeu saute au début du jour de l'étape (revenus passifs compris)
function tutGoDay(d) {
  const target = (d - 1) * TIME.daySec, delta = target - S.gameTime;
  if (delta <= 0) return;
  S.gameTime = target; computeProd(); advance(delta, true);
  S.dayIndex = Math.floor(S.gameTime / TIME.daySec);
}
function startTutorial() {
  Modal.closeAll();
  S.tut = { active: true, step: 0, c0: S.clicks };
  Save.soon();
  if (G.view !== 'map') showView('map');
}
function startTutorialResume() { if (S.tut.step === 0) S.tut.c0 = S.clicks; }
function endTutorial() { S.tut.active = false; G.tutAsk = false; for (const k of ['shop', 'security', 'ops', 'energy', 'place']) S.flags.tips[k] = true; Save.soon(); const o = $('#tut'); if (o) o.remove(); G.tutKey = null; G.tutTarget = null; toast(t('tut_time_on')); }
function tutNext() {
  const prev = TUTORIAL[S.tut.step];
  S.tut.step++; G.tutScrolled = null; G.tutAsk = false; G.tutLost = 0; sfx('upgrade');
  // petits événements scénarisés
  if (prev && prev.id === 'security' && installedMachines().length) { resolveAttack(ATTACKS.find(a => a.id === 'sshbrute'), 'blocked'); toast(t('tut_first_block')); }
  const st = TUTORIAL[S.tut.step];
  if (st) {
    tutGoDay(st.day);
    if (st.id === 'ops') { const p = TUT_HOME(); p.tech = Math.max(p.tech || 0, 26); }
  }
  if (S.tut.step >= TUTORIAL.length) endTutorial(); else Save.soon();
}
function updateTutorial() {
  if (!tutOn()) { G.tutTarget = null; return; }
  const st = TUTORIAL[S.tut.step]; if (!st) { endTutorial(); return; }
  if (st.done && st.done()) { tutNext(); return; }
  let o = $('#tut');
  if (!o) { o = h('div', { id: 'tut' }, h('div', { class: 'tut-spot' }), h('div', { class: 'tut-bubble' })); document.body.append(o); }
  const spot = o.firstChild, bub = o.lastChild;
  // pas assez d'argent pour la prochaine action : retour au terminal
  const need = st.need ? st.need() : 0, earn = need > 0 && S.money < need;
  const sel = tutSelector(st, earn);
  const el = sel ? document.querySelector(sel) : null, found = !!(el && el.getClientRects().length);
  // filet de sécurité : si la cible reste introuvable 3 s, on propose de passer l'étape
  if (found || st.next) G.tutLost = 0; else if (!G.tutLost) G.tutLost = performance.now();
  const lost = !!G.tutLost && performance.now() - G.tutLost > 3000;
  const showNext = (st.next && (!st.ready || st.ready())) || lost;
  const key = S.tut.step + ':' + lang() + ':' + earn + ':' + showNext + ':' + !!G.tutAsk;
  if (G.tutKey !== key) {
    G.tutKey = key;
    const id = earn ? 'earn' : st.id;
    // confirmation « passer le tuto » directement dans la bulle (pas de fenêtre cachée sous le voile)
    if (G.tutAsk) bub.replaceChildren(h('b', null, t('tut_skip')), h('p', { class: 'tut-txt' }, t('tut_skip_q')),
      h('div', { class: 'btns' }, h('button', { class: 'btn sm red', onclick: () => { G.tutAsk = false; endTutorial(); } }, t('tut_skip_yes')),
        h('button', { class: 'btn sm', onclick: () => { G.tutAsk = false; } }, t('tut_skip_no'))));
    else bub.replaceChildren(...[h('div', { class: 'tut-step' }, t('tut_step', { d: st.day, a: S.tut.step + 1, b: TUTORIAL.length })),
      h('b', null, t('tut_' + id + '_t')), h('p', { class: 'tut-txt' }, t('tut_' + id)),
      earn ? h('p', { class: 'tut-earn gold' }) : null,
      h('div', { class: 'btns' }, h('button', { class: 'btn sm cy', onclick: () => { G.tutAsk = true; } }, t('tut_skip')),
        showNext && (!earn || lost) ? h('button', { class: 'btn sm', onclick: tutNext }, lost && !st.next ? t('tut_skip_step') : S.tut.step === TUTORIAL.length - 1 ? t('tut_go') : t('tut_next')) : null)].filter(Boolean));
  }
  if (earn) setText(bub.querySelector('.tut-earn'), t('tut_earn_left', { v: money(need - S.money), n: money(need) }));
  const vh = innerHeight;
  if (found) {
    G.tutTarget = el;
    let r = tutRect(el);
    const bh = bub.offsetHeight + 24, scroller = el.closest('#view, .modal');
    // on fait défiler une fois par cible (sélecteur) pour l'amener au centre de l'écran
    if (G.tutScrolled !== sel && scroller) {
      G.tutScrolled = sel;
      if (r.top < 70 || r.bottom > vh - 90) { scroller.scrollTop += r.top + r.height / 2 - vh / 2; r = tutRect(el); }
    }
    // la bulle va du côté où il y a le plus de place ; si elle ne tient nulle part, on fait défiler la cible sous la bulle
    const above = r.top, below = vh - r.bottom;
    if (bh > above && bh > below && scroller) { scroller.scrollTop += r.top - bh; r = tutRect(el); }
    const pad = 6;
    Object.assign(spot.style, { display: 'block', left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    bub.style.top = (vh - r.bottom >= r.top ? Math.min(vh - bub.offsetHeight - 10, r.bottom + 14) : Math.max(10, r.top - bub.offsetHeight - 14)) + 'px';
    tutBubbleX(bub, r.left + r.width / 2);
  } else {
    G.tutTarget = null;
    spot.style.display = 'none';
    bub.style.top = Math.max(10, (vh - bub.offsetHeight) / 2) + 'px';
    tutBubbleX(bub, null);
  }
}
// Rectangle de la cible du tuto. Sur la carte, la maison a un anneau animé qui grossit jusqu'à ×2,4 : on l'ignore,
// sinon le cadre change de taille et se décale à chaque image (v1.6.0).
function tutRect(el) {
  if (!el.classList || !el.classList.contains('pin')) return el.getBoundingClientRect();
  let l = Infinity, tp = Infinity, rt = -Infinity, b = -Infinity;
  for (const k of el.children) { if (k.classList.contains('pulse')) continue; const q = k.getBoundingClientRect(); if (!q.width && !q.height) continue; l = Math.min(l, q.left); tp = Math.min(tp, q.top); rt = Math.max(rt, q.right); b = Math.max(b, q.bottom); }
  return l === Infinity ? el.getBoundingClientRect() : { left: l, top: tp, right: rt, bottom: b, width: rt - l, height: b - tp };
}
// Grand écran : bulle centrée horizontalement sur la cible. Téléphone : pleine largeur (réglée par le CSS).
function tutBubbleX(bub, cx) {
  if (cx == null || !isWide()) { bub.style.left = bub.style.right = bub.style.margin = ''; return; }
  const w = bub.offsetWidth, x = clamp(cx - w / 2, 12, innerWidth - w - 12);
  Object.assign(bub.style, { left: x + 'px', right: 'auto', margin: '0' });
}
// Pendant le tuto, seuls l'élément mis en lumière, la bulle et les fenêtres ouvertes réagissent
function tutBlocks(target) {
  if (!tutOn() || !target || !target.closest) return false;
  if (target.closest('.tut-bubble') || target.closest('.modal-bg')) return false;
  const el = G.tutTarget;
  return !(el && (el === target || el.contains(target)));
}
['pointerdown', 'click'].forEach(ev => document.addEventListener(ev, e => {
  if (tutBlocks(e.target)) { e.preventDefault(); e.stopPropagation(); if (ev === 'click') { const b = $('.tut-bubble'); if (b) { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); } } }
}, true));

/* === UI: plus === */
function backBtn() { return h('button', { class: 'back', onclick: () => showView('more') }, '← ' + t('tab_more')); }
VIEWS.more = () => h('div', null, S.company ? h('div', { class: 'card co-banner' }, companyLogo(34), h('b', { style: 'color:' + S.company.color }, S.company.name),
  h('span', { class: 'up-desc grow', style: 'text-align:right' }, S.clients.list.length ? '🤝 ' + S.clients.list.length : '')) : null, h('div', { class: 'more-grid' }, MORE_VIEWS.map(v => h('button', { class: 'tile', 'data-tut': 'tile_' + v.id, onclick: () => { sfx('blip'); G.placeBack = 'more'; showView(v.id); } },
  h('span', { class: 'ic' }, v.icon), h('span', null, t(v.key)), v.id === 'clients' && !clientsOn() ? h('small', { class: 'dim' }, '🔒') : null,
  v.id === 'coffee' ? h('small', { class: teamStrike() ? 'red' : 'dim' }, teamStrike() ? t('cof_strike_short') : Math.round(focusLevel() * 100) + ' %') : null,
  null))));
VIEWS.stats = () => {
  const box = h('div', { class: 'card' });
  G.live = () => box.replaceChildren(...[
    ['st_money', money(S.money)], ['st_total', money(S.totalMoney)], ['st_clicks', fmt(S.clicks)], ['st_crits', fmt(S.crits)],
    ['st_combo', '×' + (1 + S.bestCombo * CLICK.comboStep).toFixed(2)], ['st_play', fmtDur(S.playTime)], ['st_date', gameDate(S.gameTime)],
    ['st_company', S.company ? S.company.name : '—'], ['st_clients', S.clients.list.length + ' / ' + (S.stats.clients || 0)], ['st_cl_income', t('pl_month', { v: money(clientsIncomeSec() * MONTH_SEC) })],
    ['st_ach', achCount() + ' / ' + ACHIEVEMENTS.length], ['st_golden', fmt(S.stats.golden || 0)],
    ['st_incidents', (S.stats.incidents || 0) + ' (' + (S.stats.incAuto || 0) + ')'], ['st_failovers', (S.stats.failovers || 0) + ' / ' + (S.stats.drills || 0)],
    ['st_certs', CERTS.map(c => [c, dcPlaces().filter(p => hasCert(c.id, p)).length]).filter(x => x[1]).map(x => t('cert_' + x[0].id) + (x[1] > 1 ? ' ×' + x[1] : '')).join(', ') || '—']
  ].map(([k, v]) => kvRow(t(k), v)));
  G.live();
  return h('div', null, backBtn(), h('div', { class: 'h2' }, '📊 ' + t('view_stats')), box);
};

/* =====================================================================
   === UI: settings ===
   ===================================================================== */
function logoSvg() {
  const w = h('div');
  w.innerHTML = '<svg viewBox="0 0 96 96" aria-hidden="true"><rect x="6" y="6" width="84" height="84" rx="18" fill="#08140f" stroke="#39ff88" stroke-width="3"/>' +
    '<rect x="20" y="22" width="56" height="12" rx="3" fill="#0f2a1f" stroke="#22e6ff" stroke-width="1.5"/><rect x="20" y="40" width="56" height="12" rx="3" fill="#0f2a1f" stroke="#22e6ff" stroke-width="1.5"/>' +
    '<circle cx="68" cy="28" r="2.5" fill="#39ff88"/><circle cx="68" cy="46" r="2.5" fill="#ffd447"/>' +
    '<text x="48" y="80" text-anchor="middle" font-family="monospace" font-weight="800" font-size="20" fill="#39ff88">#_</text></svg>';
  return w.firstChild;
}
function applySettings() {
  document.body.classList.toggle('hc', !!S.settings.contrast);
  document.documentElement.lang = lang();
  applyKeepAwake();
}
function seg(options, current, onPick) {
  return h('div', { class: 'seg' }, options.map(([val, label]) => h('button', { class: val === current ? 'on' : '', onclick: () => onPick(val) }, label)));
}
function sw(on, onToggle, label) { return h('button', { class: 'sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: onToggle }); }
VIEWS.settings = () => {
  const st = S.settings;
  const rerender = () => { const y = $('#view').scrollTop; showView('settings'); $('#view').scrollTop = y; };
  // logo : appui long 3 s
  const logo = h('div', { class: 'logo-box', oncontextmenu: e => e.preventDefault() }, logoSvg(), h('div', { class: 'logo-name' }, 'RACK & ROOT'));
  let holdT = null;
  const endHold = () => { clearTimeout(holdT); holdT = null; };
  logo.addEventListener('pointerdown', () => { endHold(); holdT = setTimeout(() => { holdT = null; adminToken('logo:hold'); }, ADMIN.holdMs); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => logo.addEventListener(ev, endHold));
  // volume
  const volVal = h('b', null, String(st.volume));
  const range = h('input', { type: 'range', min: 0, max: 100, step: 1, value: st.volume, 'aria-label': t('set_volume') });
  range.addEventListener('input', () => { st.volume = +range.value; setText(volVal, String(st.volume)); });
  range.addEventListener('change', () => { st.volume = +range.value; Save.soon(); adminToken('vol:' + st.volume); sfx('blip'); });
  const x = fn => () => { adminToken('x'); fn(); };
  const saveAgo = h('div', { class: 'dim', style: 'font-size:12px; margin-top:6px' });
  G.live = () => setText(saveAgo, t('saved_ago', { v: S.savedAt ? fmtDur((Date.now() - S.savedAt) / 1000) : t('never') }));
  const slots = [];
  for (let n = 0; n < SAVE.slots; n++) {
    const info = Save.slotInfo(n), active = n === Save.slot;
    slots.push(h('div', { class: 'slot' }, h('div', { class: 'grow' }, h('b', null, t('slot', { n: n + 1 })),
      h('div', { class: 'dim', style: 'font-size:12px' }, active ? t('slot_active') + ' · ' + money(S.money) + ' · ' + fmtDur(S.playTime)
        : info ? money(info.money) + ' · ' + fmtDur(info.playTime) : t('slot_empty'))),
      active ? null : h('button', { class: 'btn sm cy', onclick: x(() => { Save.switchTo(n); applySettings(); G.view = 'settings'; renderAll(); toast(t('slot_loaded', { n: n + 1 })); }) },
        info ? t('slot_load') : t('slot_new'))));
  }
  return h('div', null, backBtn(), logo,
    Save.ok ? null : h('div', { class: 'card warn' }, t('storage_ko')),
    S.company ? [h('div', { class: 'h2' }, t('co_section')), h('div', { class: 'card' }, h('div', { class: 'set-row' }, h('span', { class: 'row', style: 'gap:8px' }, companyLogo(28), h('b', { style: 'color:' + S.company.color }, S.company.name)),
      h('button', { class: 'btn sm cy', onclick: x(() => openCompany(true)) }, '✏️ ' + t('co_edit'))))] : null,
    h('div', { class: 'h2' }, t('set_display')),
    h('div', { class: 'card' },
      h('div', { class: 'set-row' }, h('span', null, '🌐 ' + t('set_lang')), seg([['fr', 'FR'], ['en', 'EN']], lang(), v => {
        if (v === lang()) return; st.lang = v; Save.soon(); adminToken('lang'); applySettings(); renderAll(); })),
      h('div', { class: 'set-row col' }, h('span', null, '🔢 ' + t('set_notation')), seg([['short', t('not_short')], ['sci', t('not_sci')]], st.notation, v => {
        if (v === st.notation) return; st.notation = v; Save.soon(); adminToken('fmt:' + v); rerender(); })),
      h('div', { class: 'set-row' }, h('span', null, '🌞 ' + t('set_contrast')), sw(st.contrast, x(() => { st.contrast = !st.contrast; Save.soon(); applySettings(); rerender(); }), t('set_contrast'))),
      h('div', { class: 'set-row' }, h('span', null, '💡 ' + t('set_awake')), sw(st.keepAwake, x(() => { st.keepAwake = !st.keepAwake; Save.soon(); applySettings(); rerender(); }), t('set_awake')))),
    h('div', { class: 'h2' }, t('set_sound')),
    h('div', { class: 'card' },
      h('div', { class: 'set-row' }, h('div', { class: 'vol' }, h('span', null, '🔊'), range, volVal)),
      h('div', { class: 'set-row' }, h('span', null, '📳 ' + t('set_vib')), sw(st.vib, () => { st.vib = !st.vib; Save.soon(); adminToken('vib'); if (st.vib) vib(FX.vibBuy); rerender(); }, t('set_vib')))),
    h('div', { class: 'h2' }, t('set_save')),
    h('div', { class: 'card' }, slots,
      h('div', { class: 'btns', style: 'margin-top:10px' },
        h('button', { class: 'btn cy', onclick: x(openExport) }, '⬆ ' + t('export')),
        h('button', { class: 'btn cy', onclick: x(openImport) }, '⬇ ' + t('import')),
        h('button', { class: 'btn red', onclick: x(() => confirmBox(t('reset_q1'), () => confirmBox(t('reset_q2'), () => {
          Save.resetSlot(); resetSession(); G.view = 'map'; renderAll(); startTutorial(); toast(t('reset_done')); }, true), true)) }, '🗑 ' + t('reset'))),
      saveAgo),
    // version web : installer le jeu comme une application (Android/PC : bouton ; iPhone : marche à suivre)
    Pwa.on && !Pwa.standalone && (Pwa.prompt || Pwa.ios) ? [h('div', { class: 'h2' }, t('pwa_section')),
      h('div', { class: 'card' }, h('p', { class: 'up-desc' }, t(Pwa.prompt ? 'pwa_desc' : 'pwa_ios')),
        Pwa.prompt ? h('button', { class: 'btn', style: 'margin-top:8px', onclick: x(pwaInstall) }, '📲 ' + t('pwa_install')) : null)] : null,
    h('div', { class: 'h2' }, t('set_misc')),
    h('div', { class: 'card' }, h('button', { class: 'btn sm', onclick: x(startTutorial) }, '🎓 ' + t('set_intro'))),
    h('button', { class: 'ver', onclick: () => adminToken('ver') }, t('version', { v: APP_VERSION }) + ' · ' + (Native.isNative ? 'APK' : Pwa.standalone ? 'app' : 'web')));
};

/* =====================================================================
   === UI: admin ===
   ===================================================================== */
function openAdmin() {
  if (!S.admin.unlocked) return;
  Modal.closeAll();
  const results = h('div');
  const internals = h('div');
  const fillInternals = async () => internals.replaceChildren(...[
    ['int_click', money(clickValue())], ['int_crit', Math.round(critChance() * 100) + ' %'], ['int_critmult', '×' + critMult()],
    ['int_combo', comboMaxSteps()], ['int_speed', '×' + G.speed], ['int_platform', t(Native.isNative ? 'plat_native' : 'plat_web')],
    ['int_storage', t(Save.ok ? 'yes' : 'no')], ['int_crypto', t((await sha256native('')) ? 'yes' : 'no')]
  ].map(([k, v]) => kvRow(t(k), String(v))),
    h('div', { class: 'up-desc', style: 'margin-top:8px' }, t('adm_probas')),
    ...(() => { const m = installedMachines()[0]; return m ? ATTACKS.filter(A => A.era <= curEra()).map(A => kvRow(t('atk_' + A.id), Math.round(successChance(A, m) * 100) + ' %')) : [h('div', { class: 'dim' }, '—')]; })());
  fillInternals();
  const balance = h('div');
  const fillBalance = () => {
    const passive = incomePerSec(), clicks = Math.max(0, moneyRate() - passive - clientsIncomeSec());
    const next = Object.keys(PLACE_TYPES).filter(k => k !== 'home' && regionsFor(k).length).map(k => ({ k, c: placeCost(k) })).filter(x => x.c > S.money).sort((a, b) => a.c - b.c)[0];
    const rate = moneyRate() - G.bill.total / MONTH_SEC;
    balance.replaceChildren(...[
      ['bal_click', t('per_sec', { v: money(clicks) })], ['bal_follow', t('per_sec', { v: money(passive) })], ['bal_clients', t('per_sec', { v: money(clientsIncomeSec()) })],
      ['bal_tier', S.unlock.tier + 1 < TIERS.length ? tierName(S.unlock.tier + 1) + ' · ' + t('locked_evolve', { p: tierName(S.unlock.tier) }) : '—'],
      ['bal_bill', t('pl_month', { v: money(G.bill.total) })], ['bal_net', t('per_sec', { v: money(rate) })],
      ['bal_next', next ? t('place_' + next.k) + ' · ' + (rate > 0 ? fmtDur((next.c - S.money) / rate) : '∞') : '—']
    ].map(([k, v]) => kvRow(t(k), v)));
  };
  fillBalance();
  const cheat = (label, fn) => h('button', { class: 'btn sm gold', onclick: () => { fn(); sfx('buy'); fillInternals(); } }, label);
  const speedSeg = () => seg(ADMIN.speeds.map(s => [s, '×' + s]), G.speed, v => { G.speed = v; speedBox.replaceChildren(speedSeg()); fillInternals(); });
  const speedBox = h('div', null, speedSeg());
  const admRec = Modal.open({ cls: 'admin', title: t('adm_title'), body: [
    h('button', { class: 'btn', style: 'width:100%', onclick: async () => renderTests(results, await runSelfTest()) }, '🧪 ' + t('adm_selftest')), results,
    h('div', { class: 'h2' }, t('adm_cheats')),
    h('div', { class: 'btns' }, ADMIN.cheatMoney.map(v => cheat('+' + money(v), () => earn(v))),
      cheat('+' + fmt(ADMIN.cheatFollowers) + ' 👥', () => { S.followers += ADMIN.cheatFollowers; }),
      cheat('+' + ADMIN.cheatTI + ' TI', () => { S.ti += ADMIN.cheatTI; }),
      cheat('⏭ ' + t('adm_month'), () => { S.gameTime += MONTH_SEC; checkMonth(); })),
    h('div', { class: 'btns', style: 'margin-top:8px' },
      h('button', { class: 'btn sm ' + (G.godmode ? 'gold' : 'cy'), onclick: e => { G.godmode = !G.godmode; e.target.textContent = (G.godmode ? '☑ ' : '☐ ') + t('adm_god'); } }, (G.godmode ? '☑ ' : '☐ ') + t('adm_god')),
      h('select', { class: 'txt', id: 'adm-atk' }, ATTACKS.map(A => h('option', { value: A.id }, t('atk_' + A.id)))),
      h('button', { class: 'btn sm red', onclick: () => { const A = ATTACKS.find(x => x.id === $('#adm-atk').value); if (!resolveAttack(A, 'success')) toast(t('sec_no_machine')); } }, '🚨 ' + t('adm_attack')),
      h('button', { class: 'btn sm cy', onclick: () => { const c = publishCve(); toast(c.id); } }, '🐞 ' + t('adm_cve')),
      h('select', { class: 'txt', id: 'adm-inc' }, INCIDENTS.map(I => h('option', { value: I.id }, incTitle(I)))),
      h('button', { class: 'btn sm red', onclick: () => { S.incident = null; const i = newIncident($('#adm-inc').value); Modal.closeAll(); G.incOpen = false; if (!i) toast(t('sec_no_machine')); } }, '🔥 ' + t('adm_incident')),
      h('button', { class: 'btn sm cy', onclick: () => { const L = LEGENDS[Math.floor(Math.random() * LEGENDS.length)]; S.legends[L.id] = true; const c = publishCve({ pkg: L.pkg, kind: L.kind, cvss: L.cvss, legend: L.id }); Modal.closeAll(); legendAlert(c); } }, '☠️ ' + t('adm_cve_legend'))),
    h('div', { class: 'h2' }, t('adm_speed')), speedBox,
    h('div', { class: 'h2' }, t('adm_internal')), internals,
    h('div', { class: 'h2' }, '⚖️ ' + t('adm_balance')), balance,
    h('div', { class: 'h2' }, t('adm_seq')),
    h('p', { class: 'dim' }, S.admin.seqHash ? t('adm_seq_custom', { n: S.admin.seqLen }) : t('adm_seq_def')),
    h('div', { class: 'btns' },
      h('button', { class: 'btn sm cy', onclick: startRecording }, '⏺ ' + t('adm_rec')),
      S.admin.seqHash ? h('button', { class: 'btn sm cy', onclick: () => { S.admin.seqHash = null; S.admin.seqLen = 0; Save.now(); toast(t('adm_seq_restored')); Modal.closeAll(); } }, t('adm_seq_default')) : null,
      h('button', { class: 'btn sm red', onclick: () => { S.admin.unlocked = false; Save.now(); Modal.closeAll(); toast(t('adm_locked')); } }, '🔒 ' + t('adm_lock'))),
    h('div', { class: 'h2' }, '🧰 ' + t('adm_tools')),
    h('div', { class: 'btns' },
      h('button', { class: 'btn sm gold', onclick: () => confirmBox(t('adm_unlock_q'), () => { adminUnlockAll(); toast(t('con_unlocked')); }) }, '🔓 ' + t('adm_unlock_all')),
      h('button', { class: 'btn sm cy', onclick: () => { ACHIEVEMENTS.forEach(x => unlockAch(x.id, true)); toast(t('con_ach_all')); } }, '🏆 ' + t('adm_ach_all')),
      h('button', { class: 'btn sm red', onclick: () => { S.ach = {}; computeProd(); toast(t('con_ach_reset')); } }, '🗑 ' + t('adm_ach_reset')),
      h('button', { class: 'btn sm cy', onclick: () => { Modal.closeAll(); startTutorial(); } }, '🎓 ' + t('adm_tuto')),
      h('button', { class: 'btn sm gold', onclick: () => { Modal.closeAll(); spawnGolden(true); } }, '✨ ' + t('adm_golden')),
      h('button', { class: 'btn sm red', onclick: () => { Modal.closeAll(); startStorm(true); } }, '🌪️ ' + t('adm_end')),
      h('button', { class: 'btn sm gold', onclick: () => { Modal.closeAll(); showVictory(); } }, '🎬 ' + t('adm_victory')))
  ], buttons: closeBtns() });
  let at = 0; admRec.live = () => { if (++at % 10 === 0) fillBalance(); };
}
function startRecording() {
  Modal.closeAll();
  G.rec = { stage: 1, first: null, cur: [] };
  if (G.view !== 'settings') showView('settings');
  renderRecBar();
}
function renderRecBar() {
  let bar = $('#recbar');
  if (!G.rec) { if (bar) bar.remove(); return; }
  if (!bar) { bar = h('div', { id: 'recbar' }); document.body.append(bar); }
  bar.replaceChildren(h('span', { class: 'dot' }), h('div', { class: 'grow' }, h('div', null, t(G.rec.stage === 1 ? 'rec_step1' : 'rec_step2')),
    h('b', { class: 'cyan' }, t('rec_count', { n: G.rec.cur.length }))),
    h('button', { class: 'btn sm', onclick: finishRecording }, t('rec_finish')),
    h('button', { class: 'btn sm red', onclick: () => { G.rec = null; renderRecBar(); } }, '✕'));
}
async function finishRecording() {
  const r = G.rec, seq = r.cur;
  const okLen = seq.length >= ADMIN.recMin && seq.length <= ADMIN.recMax && seq[seq.length - 1].at - seq[0].at <= ADMIN.windowMs;
  if (!okLen) { sfx('error'); toast(t('rec_badlen', { a: ADMIN.recMin, b: ADMIN.recMax })); r.cur = []; renderRecBar(); return; }
  const str = seq.map(x => x.tok).join('|');
  if (r.stage === 1) { r.first = str; r.stage = 2; r.cur = []; renderRecBar(); return; }
  if (str !== r.first) { sfx('error'); toast(t('rec_mismatch')); G.rec = { stage: 1, first: null, cur: [] }; renderRecBar(); return; }
  S.admin.seqHash = await sha256(str); S.admin.seqLen = seq.length; Save.now();
  G.rec = null; G.tokens = []; renderRecBar(); sfx('root'); toast(t('rec_done'));
}

/* =====================================================================
   === UI: café (v1.2.0) ===
   ===================================================================== */
// Bandeau d'alerte dans l'équipe quand l'humeur baisse ou en grève
function coffeeTeamBanner() {
  const c = S.coffee; if (!S.staff.length || (!c.strike && c.mood >= 0.5)) return null;
  return h('div', { class: 'card warn' }, h('div', null, c.strike ? '🪧 ' + t('cof_strike') : '☕ ' + t('cof_team_grumpy')),
    h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: () => showView('coffee') }, '☕ ' + t('view_coffee')));
}
VIEWS.coffee = () => {
  const c = coffeeState(), rows = [];
  // toi : concentration
  const fTxt = h('b'), fBar = h('i'), fBox = h('div', { class: 'bar' }, fBar), state = h('div', { class: 'up-desc', style: 'margin-top:6px' }), mul = h('div', { class: 'up-desc' });
  const drink = h('button', { class: 'btn gold', style: 'width:100%; margin-top:10px', onclick: () => {
    const r = drinkCoffee(); if (r) toast('☕ ' + t(r === 'ok' ? 'cof_drunk' : 'cof_jitter')); G.live && G.live(); } });
  const drunk = h('div', { class: 'dim', style: 'font-size:12px; margin-top:6px' });
  rows.push(() => {
    const f = focusLevel(), cd = coffeeCooldown();
    setText(fTxt, Math.round(f * 100) + ' %'); fBar.style.width = (f * 100) + '%';
    fBar.style.background = f < COFFEE.lowAt ? 'var(--red)' : '';
    setText(state, coffeeJitter() ? t('cof_st_jitter', { s: Math.ceil(c.jitterUntil - S.playTime) })
      : coffeeBuff() ? t('cof_st_buff', { m: COFFEE.buffMul, s: Math.ceil(c.buffUntil - S.playTime) })
      : f < COFFEE.lowAt ? t('cof_st_tired') : t('cof_st_ok'));
    setText(mul, t('cof_click_mul', { v: '×' + focusMul().toFixed(2) }));
    setText(drink, cd > 0 ? '☕ ' + t('cof_hot', { s: Math.ceil(cd) }) : '☕ ' + t('cof_drink', { v: money(COFFEE.price) }));
    drink.disabled = cd > 0 || S.money < COFFEE.price;
    setText(drunk, t('cof_count', { n: c.drunk || 0 }));
  });
  const me = h('div', { class: 'card' }, headRow('🧠 ' + t('cof_focus'), fTxt), fBox, state, mul, drink, drunk,
    h('p', { class: 'dim', style: 'font-size:12px; margin:8px 0 0' }, t('cof_focus_help', { m: Math.round(COFFEE.decaySec / 60), b: COFFEE.buffMul, s: COFFEE.buffSec, n: COFFEE.maxStreak })));
  // équipe : réserve, humeur, abonnement
  let team;
  if (!S.staff.length) team = h('div', { class: 'card dim' }, '👥 ' + t('cof_team_none'));
  else {
    const mTxt = h('b'), mBar = h('i'), mood = h('div', { class: 'up-desc', style: 'margin-top:6px' }), stock = h('div', { class: 'up-desc' });
    const pack = h('button', { class: 'btn sm', style: 'width:100%; margin-top:10px', onclick: () => { if (buyCoffeePack()) toast('📦 ' + t('cof_pack_ok', { n: COFFEE.packCups })); G.live && G.live(); } });
    const subCost = h('div', { class: 'up-desc' });
    const subRow = h('div', { class: 'set-row' }, h('div', { class: 'grow' }, h('div', null, '🚚 ' + t('cof_sub')), subCost),
      sw(c.sub, () => { setCoffeeSub(!c.sub); showView('coffee'); }, t('cof_sub')));
    rows.push(() => {
      const need = teamCupsDay();
      setText(mTxt, c.strike ? t('cof_strike_short') : Math.round(c.mood * 100) + ' %'); mTxt.className = c.strike ? 'red' : c.mood < 0.5 ? 'gold' : 'green';
      mBar.style.width = (c.mood * 100) + '%'; mBar.style.background = c.strike || c.mood < 0.5 ? 'var(--red)' : '';
      setText(mood, c.strike ? t('cof_strike') : c.mood < 0.5 ? t('cof_team_grumpy') : t('cof_team_ok'));
      setText(stock, t('cof_stock', { n: fmt(c.stock), d: need ? Math.floor(c.stock / need) : 0, c: need }) + (c.sub ? ' · ' + t('cof_sub_on') : ''));
      setText(pack, '📦 ' + t('cof_pack', { n: COFFEE.packCups, v: money(packCost()) })); pack.disabled = S.money < packCost();
      setText(subCost, t('cof_sub_desc', { v: money(need * TIME.monthDays * COFFEE.cupPrice * COFFEE.subMul) }));
    });
    team = h('div', { class: 'card' }, headRow('👥 ' + t('cof_team', { n: S.staff.length }), mTxt), h('div', { class: 'bar' }, mBar), mood, stock, pack, subRow,
      h('p', { class: 'dim', style: 'font-size:12px; margin:8px 0 0' }, t('cof_team_help', { c: COFFEE.cupsPerDay })));
  }
  const el = h('div', null, backBtn(), h('div', { class: 'h2' }, '☕ ' + t('cof_me')), me, h('div', { class: 'h2' }, '👥 ' + t('cof_team_title')), team);
  G.live = () => rows.forEach(f => f()); G.live();
  return el;
};

/* =====================================================================
   === UI: shell (v1.2.0) ===
   ===================================================================== */
const SHELL_CHIPS = ['help', 'ping 8.8.8.8', 'nslookup google.fr', 'neofetch', 'coffee', 'clear'];
VIEWS.shell = () => {
  const sh = G.shell || (G.shell = { out: null, hist: [], idx: -1, busy: false });
  if (sh.out == null) sh.out = t('sh_welcome');
  const out = h('pre', { class: 'term shell-out' }); out.textContent = sh.out;
  const ps = h('span', { class: 'shell-ps' }, shellPrompt());
  const inp = h('input', { class: 'txt', placeholder: 'help', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': t('view_shell') });
  const scroll = () => { out.scrollTop = out.scrollHeight; };
  const print = txt => { sh.out += txt; if (sh.out.length > 20000) sh.out = sh.out.slice(-15000); if (out.isConnected) { out.textContent = sh.out; scroll(); } };
  const run = line => {
    const v = line != null ? line : inp.value; inp.value = ''; sh.idx = -1;
    if (sh.busy) return;   // une commande longue (ping) tourne encore
    const cmd = v.trim();
    print((sh.out ? '\n' : '') + shellPrompt() + v);
    if (!cmd) return;
    sh.hist.push(cmd); if (sh.hist.length > 50) sh.hist.shift();
    if (cmd === 'clear') { sh.out = ''; out.textContent = ''; return; }
    if (cmd === 'history') { print('\n' + sh.hist.map((x, i) => String(i + 1).padStart(4) + '  ' + x).join('\n')); return; }
    const r = shellCmd(cmd); setText(ps, shellPrompt());
    if (Array.isArray(r)) {
      sh.busy = true; let k = 0;
      const next = () => { if (k >= r.length) { sh.busy = false; return; } const x = r[k++]; setTimeout(() => { print('\n' + x.text); next(); }, x.wait); };
      next();
    } else if (r) print('\n' + r);
    Save.soon();
  };
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); run(); return; }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && sh.hist.length) {
      e.preventDefault();
      sh.idx = e.key === 'ArrowUp' ? (sh.idx < 0 ? sh.hist.length - 1 : Math.max(0, sh.idx - 1)) : (sh.idx < 0 ? -1 : sh.idx + 1);
      if (sh.idx >= sh.hist.length) sh.idx = -1;
      inp.value = sh.idx < 0 ? '' : sh.hist[sh.idx];
    }
  });
  setTimeout(scroll, 0);
  return h('div', null, backBtn(),
    h('div', { class: 'card' }, out, h('div', { class: 'shell-in' }, ps, inp, h('button', { class: 'btn sm', onclick: () => { run(); inp.focus(); } }, '⏎')),
      h('div', { class: 'chips', style: 'margin-top:8px' }, SHELL_CHIPS.map(x => h('button', { onclick: () => run(x) }, x)))));
};

/* =====================================================================
   === UI: nouveautés (notes de version) ===
   ===================================================================== */
const verNum = v => String(v || '0').split('.').map(x => parseInt(x, 10) || 0);
function verCmp(a, b) { const A = verNum(a), B = verNum(b); for (let i = 0; i < 3; i++) if ((A[i] || 0) !== (B[i] || 0)) return (A[i] || 0) - (B[i] || 0); return 0; }
function releaseBlock(r, open) {
  const items = h('ul', null, (r[lang()] || r.fr).map(x => h('li', null, x)));
  const head = [h('span', null, 'v' + r.v + ' — ' + (r.t[lang()] || r.t.fr)), r.d ? h('small', null, r.d) : null, r.v === APP_VERSION ? h('span', { class: 'rel-cur' }, t('rel_current')) : null];
  return h('div', { class: 'card rel' }, open ? [h('h4', null, head), items] : h('details', null, h('summary', null, head), items));
}
VIEWS.releases = () => h('div', null, backBtn(),
  h('div', { class: 'card' }, h('p', { class: 'up-desc' }, t('rel_intro', { v: APP_VERSION }))),
  RELEASES.map((r, i) => releaseBlock(r, i === 0)));
// À la mise à jour : une fenêtre avec les nouveautés depuis la dernière version vue (une fois par version)
function releaseCheck(tries) {
  const st = S.settings;
  if (!st.seenVer) {   // première fois : nouvelle partie → rien à montrer ; ancienne sauvegarde → on montre la dernière version
    st.seenVer = (S.tut && S.tut.active) || S.playTime < 30 ? APP_VERSION : '1.3.1'; Save.soon();
  }
  if (verCmp(st.seenVer, APP_VERSION) >= 0) return;
  if (G.silent || tutOn() || Modal.count() || $('.announce') || G.storm) { if ((tries || 0) < 30) setTimeout(() => releaseCheck((tries || 0) + 1), 4000); return; }
  const news = RELEASES.filter(r => verCmp(r.v, st.seenVer) > 0 && verCmp(r.v, APP_VERSION) <= 0).slice(0, 3);
  st.seenVer = APP_VERSION; Save.soon();
  if (!news.length) return;
  // ce que la mise à jour de la sauvegarde a changé dans CETTE partie (1.4.1 : baies remboursées, lieux trop pleins, noms en double)
  const mg = S.flags.v141; delete S.flags.v141;
  const mine = mg ? h('div', { class: 'card warn' }, h('b', null, '🔧 ' + t('mig_title')),
    mg.refund ? h('p', { class: 'up-desc' }, t('mig_refund', { v: money(mg.refund) })) : null,
    mg.over && mg.over.length ? h('p', { class: 'up-desc' }, t('mig_over', { p: mg.over.map(id => placeById(id)).filter(Boolean).map(placeName).join(', ') })) : null,
    mg.n ? h('p', { class: 'up-desc' }, t('mig_ren', { n: mg.n, l: mg.ren.join(' · ') })) : null) : null;
  Modal.open({ cls: 'rel-modal', title: '🆕 ' + t('rel_new_title', { v: APP_VERSION }), body: [mine, ...news.map(r => releaseBlock(r, true))].filter(Boolean),
    buttons: [{ label: t('ok') }, { label: '📰 ' + t('rel_all'), cls: 'cy', onClick: () => { G.placeBack = 'more'; showView('releases'); } }] });
}
