// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// main.js — démarrage du jeu
'use strict';

/* =====================================================================
   === BOOT ===
   ===================================================================== */
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
  updateHud(dt);
  if (now - G.lastLive > 100) {
    G.lastLive = now;
    try { updateTutorial(); } catch (e) { if (S.tut) S.tut.active = false; }
    try { updateIncidentBar(); updateGolden(now); updateBuff(); updateStorm(now); } catch (e) {}
    if (!S.company && !G.companyOpen && !G.silent && !tutOn() && !Modal.count() && !$('.announce') && S.places.some(p => p.type === COMPANY.unlock)) openCompany();
    if (G.placeDirty && !Modal.count()) { G.placeDirty = false; refreshPlace(); }
    if (G.live) try { G.live(); } catch (e) { G.live = null; }
    const tm = Modal.top(); if (tm && tm.live) try { tm.live(); } catch (e) { tm.live = null; }
  }
  requestAnimationFrame(frame);
}
function boot() {
  Save.load();
  computeDefense(); computeProd(); G.bill = billEstimate();
  if (!S.settings.lang) S.settings.lang = detectLang();
  G.disp.money = S.money; G.disp.followers = S.followers;
  applySettings();
  renderAll();
  nativeSetup();
  pwaSetup();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.closeTop(); });
  startLoop();
  requestAnimationFrame(frame);
  if (S.tut && S.tut.active) startTutorialResume();
  if (!Save.ok) setTimeout(() => toast(t('storage_ko')), 800);
  setTimeout(() => releaseCheck(0), 1500);
  setTimeout(() => companyEggCheck(0), 2500);
}
boot();
