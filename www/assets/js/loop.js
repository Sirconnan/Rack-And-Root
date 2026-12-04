// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// loop.js — boucle de jeu (tick)
'use strict';

/* =====================================================================
   === SYSTEM: game loop ===
   ===================================================================== */
function tick(dtReal) {
  const dt = dtReal * G.speed;
  G.histIdx = (G.histIdx + 1) % G.hist.length; G.hist[G.histIdx] = 0;
  S.playTime += dtReal;
  const frozen = tutOn();   // tuto : le temps de jeu n'avance qu'avec les étapes
  if (!frozen) S.gameTime += dt;
  coffeeTick(dtReal, frozen);
  computeProd();
  if (!frozen) { advance(dt); clientsTick(dt); if (S.incident && S.gameTime >= S.incident.end) resolveIncident('wait', true); checkDays(); checkMonth(); launchAttacks(dt); sampleUptime(); }
  for (const pid in G.checkups) if (performance.now() - G.checkups[pid].start >= OPS.checkSec * 1000) {
    const pl = placeById(pid); if (!pl) { delete G.checkups[pid]; continue; }
    const f = finishCheckup(pl); sfx(f.length ? 'alarm' : 'buy');
    toast(f.length ? t('ops_found', { n: f.length, p: placeName(pl) }) : '✓ ' + t('ops_no_issue'));
    refreshOps();
  }
  G.bill = billEstimate();
  if (S.debt.since != null && S.money >= 0) { S.debt.since = null; toast(t('debt_cleared')); }
  if (performance.now() - G.lastClickAt > CLICK.comboGraceMs && G.combo > 0) G.combo = Math.max(0, G.combo - CLICK.comboDropPerSec * dtReal);
  G.achT = (G.achT || 0) + dtReal; if (G.achT >= ACH.checkEverySec) { G.achT = 0; checkAchievements(); }
  G.autosaveIn -= dtReal;
  if (G.autosaveIn <= 0) { G.autosaveIn = SAVE.autosaveSec; Save.now(); }
  if (!Native.isNative && S.playTime - S.lastExportPlay >= SAVE.exportReminderSec && !Modal.count()) {
    S.lastExportPlay = S.playTime; exportReminder();
  }
}
function checkMonth() {
  const m = Math.floor(S.gameTime / MONTH_SEC);
  if (S.monthIndex >= m) return;
  G.monthBatch = []; G.debtWarn = null; G.debtQuit = null;
  while (S.monthIndex < m) { S.monthIndex++; onNewMonth(); }
  notifyBills(G.monthBatch);
  if (G.clientReport && !G.silent) { const r = G.clientReport; G.clientReport = null;
    if (r.ok + r.viol) toast(t('cl_month', { ok: r.ok, v: r.viol }) + (r.credit ? ' · ' + t('cl_credit', { v: money(r.credit) }) : ''));
    r.renewed.forEach(n => toast(t('cl_renewed', { n }))); }
}
// Paiement des factures à la fin de chaque mois en jeu
function onNewMonth() {
  computeProd();
  clientsMonth();
  if (S.monthIndex <= BILLS.freeMonths) { G.monthBatch.push(0); G.freeMonth = true; S.patchN = 0; return; }
  const b = billEstimate();
  S.money -= b.total; S.stats.billsPaid += b.total;
  const rec = { m: S.monthIndex - 1, total: Math.round(b.total) };
  for (const k of BILLS.cats) rec[k] = Math.round(b[k]);
  S.bills.push(rec); if (S.bills.length > BILLS.history) S.bills.splice(0, S.bills.length - BILLS.history);
  G.monthBatch.push(b.total);
  S.patchN = 0;
  handleDebt();
}
// Découvert autorisé 1 mois, puis coupure du lieu le plus cher (jamais la maison), un par mois
function handleDebt() {
  if (S.money >= 0) { S.debt.since = null; return; }
  if (S.staff.length) {
    const x = S.staff.slice().sort((a, b) => staffSalary(b) - staffSalary(a))[0];
    S.staff.splice(S.staff.indexOf(x), 1); G.debtQuit = x; defChanged();
    S.stats.quits = (S.stats.quits || 0) + 1;
  }
  if (S.debt.since == null) { S.debt.since = S.monthIndex; G.debtWarn = G.debtWarn || 'overdraft'; return; }
  if (S.monthIndex - S.debt.since >= BILLS.overdraftMonths) {
    const cands = S.places.filter(p => p.type !== 'home' && !p.off).sort((a, b) => placeCosts(b).total - placeCosts(a).total);
    if (cands[0]) { cands[0].off = true; G.debtWarn = 'cut:' + cands[0].id; computeProd(); }
  }
}
function notifyBills(list) {
  if (!list.length || G.silent) return;
  if (G.freeMonth && list.every(v => v === 0)) {
    G.freeMonth = false; sfx('buy');
    const left = BILLS.freeMonths - S.monthIndex;
    toast(left > 0 ? t('bill_free', { n: left }) : t('bill_free_last'));
    return;
  }
  G.freeMonth = false;
  const sum = list.reduce((a, b) => a + b, 0);
  sfx('bill');
  if (!G.debtWarn && G.debtQuit) toast(t('staff_quit', { n: G.debtQuit.name, r: t('role_' + G.debtQuit.role) }));
  if (G.debtWarn) {
    const cut = G.debtWarn.startsWith('cut:') && placeById(G.debtWarn.slice(4));
    sfx('alarm'); vib(FX.vibCrit);
    const q = G.debtQuit;
    Modal.open({ title: cut ? t('cut_title') : t('overdraft_title'), body: [h('p', null, cut ? t('cut_desc', { p: placeName(cut) }) : t('overdraft_desc')),
      q ? h('p', { class: 'red' }, '💼 ' + t('debt_quit_line', { n: q.name, r: t('role_' + q.role) })) : null].filter(Boolean),
      buttons: [{ label: '⚡ ' + t('view_energy'), onClick: () => showView('energy') }, { label: t('ok'), cls: 'cy' }] });
  } else if (!S.flags.firstBill) {
    S.flags.firstBill = true;
    Modal.open({ title: '🧾 ' + t('bill_first_title'), body: [h('p', null, t('bill_first_desc')), kvRow(t('en_paid'), money(sum))],
      buttons: [{ label: t('ok') }, { label: '⚡ ' + t('view_energy'), cls: 'cy', onClick: () => showView('energy') }] });
  } else {
    toast(list.length === 1 ? t('bill_paid', { m: gameDate((S.monthIndex - 1) * MONTH_SEC, true), v: money(sum) }) : t('bills_paid', { n: list.length, v: money(sum) }));
  }
  if (G.view === 'energy') { const y = $('#view').scrollTop; showView('energy'); $('#view').scrollTop = y; }
}
function applyOffline(sec) {
  if (sec <= 0 || tutOn()) return;
  const s = Math.min(sec, offlineCapSec());
  const m0 = S.money, f0 = S.followers;
  G.offline = { inc: 0, paid: 0 };
  // hors ligne : on avance jour de jeu par jour de jeu (v1.6.0). Avant, un bloc d'un mois entier gardait la disponibilité
  // mesurée au début du bloc : un redémarrage de patch à ce moment-là coupait tout le mois (revenus nuls, visiteurs qui partent).
  let left = s;
  while (left > 0) {
    const step = Math.min(left, TIME.daySec - (S.gameTime % TIME.daySec) + 1e-6, MONTH_SEC - (S.gameTime % MONTH_SEC) + 1e-6);
    S.gameTime += step / 2; computeProd(); advance(step, true); S.gameTime += step / 2; left -= step;   // état mesuré au milieu du jour
    checkDays(); checkMonth();
  }
  const off = G.offline; G.offline = null;
  computeProd();
  if (sec >= TIME.offlineMinSec && (S.money !== m0 || S.followers !== f0)) {
    const sg = v => (v >= 0 ? '+' : '−');
    Modal.open({ title: t('offline_title'), body: [h('p', null, t('offline_desc', { t: fmtDur(s) })),
      h('div', { class: 'kv' }, '💵', h('b', { class: S.money >= m0 ? '' : 'red' }, sg(S.money - m0) + money(Math.abs(S.money - m0)))),
      h('div', { class: 'kv' }, '👥 ' + t('followers'), h('b', { class: S.followers >= f0 ? '' : 'red' }, sg(S.followers - f0) + fmt(Math.abs(S.followers - f0)))),
      off.inc ? h('p', { class: 'up-desc' }, '🧯 ' + t('offline_inc', { n: off.inc, v: money(off.paid) })) : null].filter(Boolean), buttons: [{ label: t('ok') }] });
  }
}
function startLoop() {
  if (G.running) return;
  G.running = true; G.lastTick = performance.now();
  const away = (Date.now() - S.lastSeen) / 1000;
  if (away > TIME.maxTickDt) applyOffline(away);
  S.lastSeen = Date.now();
  G.timer = setInterval(() => {
    const now = performance.now(); let dt = (now - G.lastTick) / 1000; G.lastTick = now;
    if (dt > TIME.maxTickDt) { applyOffline(dt); dt = TIME.tickMs / 1000; }
    tick(dt);
  }, TIME.tickMs);
}
function stopLoop() { if (!G.running) return; G.running = false; clearInterval(G.timer); Save.now(); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop(); else { startLoop(); applyKeepAwake(); }
});
window.addEventListener('pagehide', () => Save.now());
