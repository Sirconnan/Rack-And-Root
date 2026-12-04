// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// ui-infra.js — interface : boutique, lieux, machines, sécurité, VulnWatch, ops, équipe
'use strict';

/* =====================================================================
   === UI: shop ===
   ===================================================================== */
// effet du PROCHAIN niveau (L = niveau actuel), « par niveau »
function effText(u, L) {
  if (u.eff === 'pve') return t('effd_' + u.id);
  const tot = u.steps && (L || 0) >= u.max, val = u.steps ? (tot ? upEffAdd(u, u.max) : u.steps[L || 0]) : u.val;
  const v = u.eff === 'critChance' ? Math.round(val * 100) : ['churnMul', 'homeElecMul', 'kwhMul'].includes(u.eff) ? (Math.round((1 - val) * 1000) / 10).toString().replace('.', lang() === 'fr' ? ',' : '.')
    : u.eff === 'pueAdd' ? (val < 0 ? '−' : '+') + Math.abs(val) : u.eff === 'redundancy' ? Math.round(val * 100) : u.eff === 'arpuMul' || u.eff === 'clickMul' ? fmtMul(val) : fmt(val);
  return t('eff_' + u.eff, { v }) + ' ' + t(u.steps ? (tot ? 'in_total' : 'next_lvl') : 'per_lvl');
}
const fmtMul = x => (Math.round(x * 1000) / 1000).toString().replace('.', lang() === 'fr' ? ',' : '.');
// Barre de progression d'achat : se remplit tant qu'on ne peut pas payer, disparaît quand c'est achetable (le bouton s'allume)
function setBar(bar, ratio, btn) {
  const ready = ratio >= 1;
  bar.parentNode.style.visibility = ready || ratio < 0 ? 'hidden' : 'visible';
  bar.style.width = clamp(ratio * 100, 0, 100) + '%';
  if (btn) btn.classList.toggle('ready', ready && !btn.disabled);
}
function upgradeCards(cat, rows) {
  return UPGRADES.filter(u => u.cat === cat).map(u => {
    const btn = h('button', { class: 'btn sm', onclick: () => buyUpgrade(u.id) });
    const bar = h('i'), miss = h('div', { class: 'up-desc' }), lv = h('span', { class: 'lvl' }), desc = h('div', { class: 'up-desc' }), pips = lvPips(u.max);
    rows.push(() => {
      const L = lvl(u.id), maxed = u.max && L >= u.max, c = upCost(u, L), lock = !maxed && upLocked(u);
      setText(lv, t('lvl_of', { a: L, b: u.max })); setPips(pips, L); setText(desc, effText(u, L));
      setText(btn, maxed ? t('maxed') : money(c)); btn.disabled = maxed || lock || S.money < c;
      setBar(bar, maxed || lock ? -1 : S.money / c, btn);
      setText(miss, maxed ? '' : lock ? '🔒 ' + (upPrevMissing(u) ? t('sec_req', { r: t('up_' + upPrevMissing(u).id) }) : u.req && !hasUp(u.req) ? t('sec_req', { r: t('up_' + u.req) }) : t('pve_need_nodes', { n: u.nodes, h: pveNodes().length }))
        : missTxt(c));
    });
    return h('div', { class: 'card' }, upRow(u.icon, [t('up_' + u.id), lv], [pips, desc, miss], btn),
      h('div', { class: 'bar' }, bar));
  });
}
// 5 petits carrés de niveau
function lvPips(n) { const w = h('div', { class: 'lvpips' }); for (let k = 0; k < n; k++) w.append(h('i')); return w; }
function setPips(w, L) { [...w.children].forEach((x, k) => { const on = k < L; if (x.classList.contains('on') !== on) x.classList.toggle('on', on); }); }
// Redondance d'un site (v1.5.0)
function redCards(p, rows) {
  return REDUND().map(u => {
    const btn = h('button', { class: 'btn sm', onclick: () => { if (buyRed(p, u.id)) refreshOps(); } });
    const bar = h('i'), miss = h('div', { class: 'up-desc' }), lv = h('span', { class: 'lvl' }), desc = h('div', { class: 'up-desc' }), pips = lvPips(u.max);
    rows.push(() => {
      const L = redLvl(p, u.id), maxed = L >= u.max, c = redCost(p, u), prev = !maxed && redPrevMissing(p, u);
      setText(lv, t('lvl_of', { a: L, b: u.max })); setPips(pips, L); setText(desc, effText(u, L));
      setText(btn, maxed ? t('maxed') : money(c)); btn.disabled = maxed || !!prev || S.money < c;
      setBar(bar, maxed || prev ? -1 : S.money / c, btn);
      setText(miss, maxed ? '' : prev ? '🔒 ' + t('sec_req', { r: t('up_' + prev.id) }) : missTxt(c));
    });
    return h('div', { class: 'card' }, upRow(u.icon, [t('up_' + u.id), lv], [pips, desc, miss], btn), h('div', { class: 'bar' }, bar));
  });
}
function machineCards(rows) {
  const maxT = maxTierAvailable(), out = [];
  TIERS.forEach((tr, i) => {
    if (i > maxT + 1) return;
    if (out.locked) return;
    if (i === maxT + 1 || !tierUnlocked(i)) { out.locked = true;
      out.push(h('div', { class: 'card soon dim' }, h('div', null, '🔒 ' + tr.icon + ' ' + tierName(i)),
        h('div', null, !tierUnlocked(i) ? t('locked_evolve', { p: tierName(i - 1) }) : t('locked_bigger')))); return; }
    const btn = h('button', { class: 'btn sm', 'data-tut': 'buy_' + tr.id, onclick: () => buyMachine(i) });
    const bar = h('i'), miss = h('div', { class: 'up-desc' }), own = h('span', { class: 'lvl' }), ms = h('div', { class: 'up-desc' }), where = h('div', { class: 'up-desc gold' });
    rows.push(() => {
      const c = tierCost(i), n = G.prod.cnt[i] || 0, next = MILESTONES.counts.find(x => x > n);
      setText(own, t('owned', { n: ownedOfTier(i) }));
      setText(btn, money(c)); btn.disabled = S.money < c;
      setBar(bar, S.money / c, btn);
      setText(miss, missTxt(c));
      setText(ms, next ? t('milestone_next', { n, m: next }) : t('milestone_max'));
      setText(where, S.places.some(p => fitsIn(p, i)) ? '' : t('buy_to_stock'));
    });
    out.push(h('div', { class: 'card', style: `border-left:3px solid ${tr.c}` }, upRow(tr.icon, [tierName(i), own], [h('div', { class: 'up-desc' }, [t('fps_v', { v: fmt(tr.fps) }), t('slots_n', { n: tr.size }), t('watts', { v: tr.w })].map(x => x.replace(/ /g, '\u00a0')).join(' · ')), ms, miss, where], btn),
      h('div', { class: 'bar' }, bar)));
  });
  return out;
}
function placeCards(rows) {
  return Object.keys(PLACE_TYPES).filter(k => k !== 'home').map(k => {
    const pt = PLACE_TYPES[k];
    const btn = h('button', { class: 'btn sm', onclick: () => openBuyPlace(k) });
    const bar = h('i'), miss = h('div', { class: 'up-desc' }), own = h('span', { class: 'lvl' });
    const lines = [t('pl_slots', { n: pt.slots }) + ' · ' + t('pl_maxtier', { t: tierName(pt.maxTier) }),
      pt.rent ? t('pl_rent', { v: money(pt.rent) }) : t('pl_buy_info'), t('pl_zone_' + pt.zone)];
    if (pt.rackSlots) lines.push(t('pl_rack_info', { n: pt.rackSlots, i: pt.racksIncl }));
    if (pt.perRegion) lines.push(t('pl_per_region', { n: pt.perRegion }));
    rows.push(() => {
      const c = placeCost(k), regs = regionsFor(k).length;
      setText(own, placesOfType(k).length ? t('pl_owned', { n: placesOfType(k).length }) : '');
      const lock = !placeUnlocked(k);
      setText(btn, money(c)); btn.disabled = S.money < c || !regs || lock;
      setBar(bar, regs && !lock ? S.money / c : -1, btn);
      setText(miss, lock ? '🔒 ' + t('locked_place', { p: PLACE_TYPES[placePrev(k)].icon + ' ' + t('place_' + placePrev(k)) }) : !regs ? t('pl_regions_full') : missTxt(c));
    });
    return h('div', { class: 'card' }, upRow(pt.icon, [t('place_' + k), own], [lines.map(l => h('div', { class: 'up-desc' }, l)), miss], btn),
      h('div', { class: 'bar' }, bar));
  });
}
function openBuyPlace(type) {
  const c = placeCost(type);
  Modal.open({ title: PLACE_TYPES[type].icon + ' ' + t('pl_buy_title', { p: t('place_' + type) }), body: [
    h('p', { class: 'dim' }, t('pl_buy_desc', { v: money(c) })),
    regionsFor(type).map(r => h('button', { class: 'pick', onclick: () => {
      const p = buyPlace(type, r.id); if (!p) return; Modal.closeAll(); openPlace(p.id, 'shop'); } },
      h('span', { class: 'up-ico' }, '📍'), h('div', { class: 'grow' }, h('b', null, regionName(r.id)), h('small', null, t('pl_kwh_mul', { v: '×' + r.kwh }))))) ],
    buttons: [{ label: t('cancel'), cls: 'cy' }] });
}
VIEWS.shop = () => {
  const rows = [];
  const info = h('div', { class: 'up-desc', style: 'margin:0 2px 8px' });
  // Ordre : clic → serveurs → followers → énergie → Proxmox → lieux
  const el = h('div', null,
    h('div', { class: 'h2' }, '⌨️ ' + t('shop_click')), upgradeCards('click', rows),
    h('div', { class: 'h2' }, '🖥️ ' + t('shop_machines')), machineCards(rows),
    h('div', { class: 'h2' }, '📈 ' + t('shop_monet')), info, upgradeCards('monet', rows),
    h('div', { class: 'h2', 'data-sec': 'energy' }, '⚡ ' + t('shop_energy')), h('div', { class: 'up-desc', style: 'margin:0 2px 8px' }, t('shop_energy_info')), upgradeCards('energy', rows),
    maxTierAvailable() >= 6 ? [h('div', { class: 'h2' }, '🧊 ' + t('shop_pve')), h('div', { class: 'up-desc', style: 'margin:0 2px 8px' }, t('pve_info')), upgradeCards('pve', rows)] : null,
    h('div', { class: 'h2' }, '🏢 ' + t('shop_places')), placeCards(rows));
  G.live = () => { rows.forEach(f => f()); setText(info, t('monet_info', { a: money(arpu()), f: fmt(audienceMax()) })); };
  if (G.shopJump) { const k = G.shopJump; G.shopJump = null; requestAnimationFrame(() => { const x = el.querySelector('[data-sec="' + k + '"]'), v = $('#view'); if (x && v) v.scrollTop += x.getBoundingClientRect().top - v.getBoundingClientRect().top - 8; }); }
  return el;
};

/* === UI: place === */
function machineBlock(m, refs) {
  const tr = TIERS[m.tier];
  const fps = h('span', { class: 'mfps' }), pips = h('div', { class: 'mpips' }), evo = h('span', { class: 'evo' }, '⬆');
  for (const u of MACHINE_UPS) for (let k = 0; k < u.max; k++) pips.append(h('i'));
  const egg = eggOf(m);
  const el = h('button', { class: 'mach s' + tr.size + (egg ? ' egg-' + egg : ''), style: `--s:${tr.size}; --c:${tr.c}`, onclick: () => openMachine(m.id) },
    h('span', { class: 'led', style: `animation-delay:-${(m.id * 0.37) % 1.3}s` }), h('span', { class: 'mi' }, egg ? EGG_ICON[egg] : tr.icon),
    h('div', { class: 'grow' }, h('b', null, m.host), h('small', null, tierName(m.tier) + (isPve(m) ? ' · ' + t('vm_short', { n: m.vms || 0 }) : ''))), fps, pips);
  refs.push(() => {
    const mv = inTransit(m), dn = isDown(m); el.classList.toggle('moving', mv); el.classList.toggle('down', dn);
    setText(fps, mv ? t('m_moving') : dn ? t('m_down_' + (m.downWhy || 'attack')) : t('fps_v', { v: fmt(machineFps(m)) }));
    // pips : colonnes = améliorations, hauteur = niveau
    [...pips.children].forEach((pi, k) => { const u = MACHINE_UPS[k % 4], row = Math.floor(k / 4); pi.className = (u.max - 1 - row) < mupLvl(m, u.id) ? 'on' : ''; });
    const can = evolveCheck(m).ok;
    if (can && !evo.parentNode) el.append(evo); else if (!can && evo.parentNode) evo.remove();
  });
  return el;
}
function compactRacks(p) {
  const pt = placeType(p), RS = pt.rackSlots || 40, cap = placeCap(p), used = placeUsed(p.id), nR = Math.ceil(Math.max(cap, used) / RS);
  const wrap = h('div', { class: 'racks' }), segs = [];
  let u = 0;
  for (const m of machinesIn(p.id)) { segs.push({ m, a: u, b: u + TIERS[m.tier].size }); u += TIERS[m.tier].size; }
  for (let r = 0; r < nR; r++) {
    const r0 = r * RS, r1 = Math.min(Math.max(cap, used), r0 + RS);
    const rk = h('div', { class: 'rk' + (r0 >= cap ? ' over' : ''), style: `--n:${RS}`, onclick: () => openInstall(p.id) }, h('span', { class: 'rk-l' }, '#' + (r + 1)));
    for (const sg of segs) {
      const a = Math.max(sg.a, r0), b = Math.min(sg.b, r1);
      if (a >= b) continue;
      const tr = TIERS[sg.m.tier];
      rk.append(h('button', { class: 'rk-m' + (inTransit(sg.m) ? ' moving' : ''), 'aria-label': sg.m.host,
        style: `top:calc(${a - r0} * var(--ru)); height:calc(${b - a} * var(--ru) - 1px); --c:${tr.c}`,
        onclick: e => { e.stopPropagation(); openMachine(sg.m.id); } }, b - a >= 4 ? tr.icon : ''));
    }
    wrap.append(rk);
  }
  const ghosts = racksLeft(p);
  if (ghosts > 0) wrap.append(h('div', { class: 'rk ghost', style: `--n:${RS}` }, t('racks_more', { n: ghosts })));
  return wrap;
}
VIEWS.place = () => {
  const p = placeById(G.placeId) || S.places[0]; G.placeId = p.id;
  const pt = placeType(p), refs = [], cap = placeCap(p);
  const slotBar = h('i'), sub = h('div', { class: 'up-desc' }), stats = h('div', { class: 'pl-stats' });
  let rack;
  if (pt.slots <= PLACE.detailedMax) {
    rack = h('div', { class: 'rack' });
    let u = 0;
    for (const m of machinesIn(p.id)) {
      rack.append(h('div', { class: 'row', style: 'gap:6px; align-items:stretch' }, h('span', { class: 'u', style: 'padding-top:10px' }, 'U' + (u + 1)), h('div', { class: 'grow' }, machineBlock(m, refs))));
      u += TIERS[m.tier].size;
    }
    for (let i = u; i < cap; i++) rack.append(h('button', { class: 'slot-free', onclick: () => openInstall(p.id) }, h('span', { class: 'u' }, 'U' + (i + 1)), t('free_slot')));
  } else rack = compactRacks(p);
  const stock = S.machines.filter(m => !m.place);
  const back = G.placeBack || 'more';
  const bought = boughtPlace(p), hasM = machinesIn(p.id).length > 0;
  const upAllBtn = bought && hasM ? h('button', { class: 'btn sm', style: 'width:100%; margin-top:8px', onclick: () => {
    const r = bulkUpgrade(p.id); if (r) { toast(t('pl_up_all_done', { n: r.n, v: money(r.cost) })); refreshPlace(); } } }) : null;
  const evoAllBtn = bought && hasM && TIERS.length > 1 ? h('button', { class: 'btn sm gold', style: 'width:100%; margin-top:8px', onclick: () => {
    const r = evolveAll(p.id); if (r) { toast(t('pl_evo_all_done', { n: r.n, v: money(r.cost) })); refreshPlace(); } } }) : null;
  const vmAllBtn = bought && canHostPve(p) && machinesIn(p.id).some(isPve) ? h('button', { class: 'btn sm cy', style: 'width:100%; margin-top:8px', onclick: () => {
    const r = vmBulkBuy(p.id); if (r) { toast(t('pl_vm_all_done', { n: r.n, v: money(r.cost) })); refreshPlace(); } } }) : null;
  const rackBtn = racksLeft(p) > 0 ? h('button', { class: 'btn sm cy', style: 'width:100%; margin-top:8px', onclick: () => { if (buyRack(p)) refreshPlace(); } }) : null;
  G.live = () => {
    refs.forEach(f => f());
    setText(sub, t('place_maxtier', { t: tierName(pt.maxTier) }) + ' · ' + t('pl_pue', { v: placePue(p).toFixed(2) }) + ' · ' + t('pl_kwh', { v: money(kwhPrice(p)) }));
    slotBar.style.width = Math.min(100, cap ? placeUsed(p.id) / cap * 100 : 0) + '%'; slotBar.classList.toggle('over', placeOver(p) > 0);
    const c = placeCosts(p);
    stats.replaceChildren(...[t('place_slots', { u: placeUsed(p.id), n: cap }), t('place_prod', { v: t('per_sec', { v: fmt(c.fps) }) }),
      t('place_power', { v: t('watts', { v: fmt(c.kw * 1000) }) }), t('pl_month', { v: money(c.total) })].map(x => h('span', null, x)));
    if (vmAllBtn) {
      const b = vmBulkPlan(p.id);
      setText(vmAllBtn, !b.left ? t('pl_vm_all_max') : b.n ? t('pl_vm_all', { n: b.n, v: money(b.cost) }) : t('pl_vm_all_next', { v: money(b.next) }));
      vmAllBtn.disabled = !b.n;
    }
    if (upAllBtn) {
      const b = bulkPlan(p.id);
      setText(upAllBtn, !b.left ? t('pl_up_all_max') : b.n ? t('pl_up_all', { n: b.n, v: money(b.cost) }) : t('pl_up_all_next', { v: money(b.next) }));
      upAllBtn.disabled = !b.n;
    }
    if (evoAllBtn) {
      const b = evoPlan(p.id);
      setText(evoAllBtn, b.n ? t('pl_evo_all', { n: b.n, v: money(b.cost) }) : b.ready ? t('pl_evo_all_next', { v: money(b.next) }) : t('pl_evo_all_none'));
      evoAllBtn.disabled = !b.n;
    }
    if (rackBtn) { const rc = rackCost(p); setText(rackBtn, t('pl_buy_rack', { n: pt.rackSlots, v: money(rc) })); rackBtn.disabled = S.money < rc; }
  };
  return h('div', null,
    h('button', { class: 'back', onclick: () => showView(back) }, '← ' + t({ map: 'tab_map', shop: 'tab_shop', energy: 'view_energy' }[back] || 'tab_more')),
    placeStrip(p, pl => { G.placeId = pl.id; refreshPlace(); }),
    h('div', { class: 'card' }, upRow(pt.icon, [placeName(p), h('button', { class: 'pl-ren', 'aria-label': t('pl_rename'), onclick: () => openRenamePlace(p) }, '✏️')], sub),
      h('div', { class: 'bar' }, slotBar), stats, upAllBtn, evoAllBtn, vmAllBtn, rackBtn,
      !bought && hasM ? h('div', { class: 'up-desc dim', style: 'margin-top:8px' }, 'ℹ️ ' + t('pl_bulk_bought_only')) : null),
    p.off ? h('div', { class: 'card warn' }, h('div', null, '🔌 ' + t('pl_off')), h('button', { class: 'btn sm', style: 'margin-top:8px', onclick: () => { if (restorePlace(p)) { toast(t('pl_restored', { p: placeName(p) })); refreshPlace(); } } }, t('pl_restore'))) : null,
    cap === 0 ? h('div', { class: 'card warn' }, t('pl_need_rack')) : null,
    placeOver(p) ? h('div', { class: 'card warn' }, '📦 ' + t('pl_over', { u: placeUsed(p.id), n: cap })) : null,
    rack,
    h('div', { class: 'h2' }, '📦 ' + t('stock_title') + ' (' + stock.length + ')'),
    stock.length ? stock.map(m => h('button', { class: 'pick', onclick: () => openMachine(m.id) }, machineHead(m, tierName(m.tier) + ' · ' + t('slots_n', { n: TIERS[m.tier].size })),
      fitsIn(p, m.tier) ? h('span', { class: 'btn sm', onclick: e => { e.stopPropagation(); if (installMachine(m, p.id)) { sfx('install'); machinesChanged(); toast(t('toast_installed', { host: m.host, place: placeName(p) })); refreshPlace(); } } }, t('install')) : null))
      : h('div', { class: 'card dim' }, t('stock_empty')),
    p.type !== 'home' ? h('button', { class: 'btn sm red', style: 'margin-top:14px', onclick: () => confirmBox(t('pl_close_q', { p: placeName(p), v: money(placeRefund(p)) }), () => {
      const name = placeName(p); closePlace(p); toast(t('pl_closed', { p: name })); refreshPlace(); }, true) }, '🗑 ' + t('pl_close')) : null);
};
function refreshPlace() { if (G.view === 'place') { const y = $('#view').scrollTop; showView('place'); $('#view').scrollTop = y; } }

/* === UI: install picker === */
function openInstall(pid) {
  const p = placeById(pid), free = placeFree(p), body = [];
  const stock = S.machines.filter(m => !m.place && fitsIn(p, m.tier));
  const buyable = TIERS.map((_, i) => i).filter(i => fitsIn(p, i) && tierUnlocked(i));
  if (stock.length) body.push(h('div', { class: 'h2' }, t('install_stock')), stock.map(m => h('button', { class: 'pick', onclick: () => {
    if (installMachine(m, pid)) { sfx('install'); machinesChanged(); toast(t('toast_installed', { host: m.host, place: placeName(p) })); }
    Modal.closeAll(); refreshPlace(); } }, machineHead(m, tierName(m.tier)))));
  const btns = [];
  if (buyable.length) body.push(h('div', { class: 'h2' }, t('install_buy')), buyable.map(i => {
    const b = h('button', { class: 'pick', onclick: () => { if (buyMachine(i, pid)) { Modal.closeAll(); refreshPlace(); } } }, h('span', { class: 'up-ico' }, TIERS[i].icon),
      h('div', { class: 'grow' }, h('b', null, tierName(i)), h('small', null, (TIERS[i].id === 'pve' ? t('vm_short', { n: PVE.vmStart }) : t('fps_v', { v: fmt(TIERS[i].fps) })) + ' · ' + t('slots_n', { n: TIERS[i].size }))), h('b', { class: 'green' }));
    btns.push({ b, i }); return b;
  }));
  if (!stock.length && !buyable.length) body.push(h('p', { class: 'dim' }, t('install_none', { n: free })));
  const rec = Modal.open({ title: '🔌 ' + t('install_title', { place: placeName(p) }), body, buttons: closeBtns() });
  rec.live = () => btns.forEach(({ b, i }) => { const c = tierCost(i); b.disabled = S.money < c; setText(b.lastChild, money(c)); });
  rec.live();
}

/* === UI: machine detail === */
function openMachine(id) {
  const m = S.machines.find(x => x.id === id); if (!m) return;
  const body = h('div');
  const rec = Modal.open({ body, buttons: closeBtns() });
  const build = () => {
    if (!S.machines.includes(m)) { Modal.close(rec); return; }
    const tr = TIERS[m.tier], live = [];
    const ups = MACHINE_UPS.map(u => {
      const btn = h('button', { class: 'btn sm', 'data-tut': 'mup_' + u.id, onclick: () => { if (buyMachineUp(m, u.id)) { build(); refreshPlaceSoft(); } } });
      const lvTxt = h('span', { class: 'lvl' }), bar = h('div', { class: 'lvbar' });
      for (let k = 0; k < u.max; k++) bar.append(h('i'));
      live.push(() => {
        const L = mupLvl(m, u.id), maxed = L >= u.max, c = mupCost(m, u);
        setText(lvTxt, t('lvl_of', { a: L, b: u.max }));
        [...bar.children].forEach((x, k) => x.className = k < L ? 'on' : '');
        setText(btn, maxed ? t('maxed') : money(c)); btn.disabled = maxed || S.money < c;
      });
      return h('div', { class: 'mup' }, h('span', { class: 'up-ico' }, u.icon),
        h('div', { class: 'grow' }, h('div', { class: 'up-name' }, t('mup_' + u.id), lvTxt), h('div', { class: 'up-desc' }, t('m_bonus', { v: Math.round(u.bonus * 100) })), bar), btn);
    });
    const fpsChip = h('span', { class: 'chip' }), evoBox = h('div', { class: 'evobox' });
    let evoState = null;
    live.push(() => {
      setText(fpsChip, t('fps_v', { v: fmt(machineFps(m)) }));
      const ch = evolveCheck(m), key = ch.ok ? 'ok' + (S.money >= ch.cost) : ch.msg;
      if (key === evoState) return; evoState = key;
      evoBox.replaceChildren(ch.ok
        ? h('button', { class: 'btn gold', style: 'width:100%', disabled: S.money < ch.cost, onclick: () => { if (evolveMachine(m)) { build(); refreshPlaceSoft(); } } },
          '⬆️ ' + t('m_evolve', { t: tierName(ch.next) }) + ' — ' + money(ch.cost))
        : h('span', { class: 'dim' }, '⬆️ ' + ch.msg));
    });
    const p = m.place && placeById(m.place);
    body.replaceChildren(
      h('div', { class: 'mhead' + (eggOf(m) ? ' egg-' + eggOf(m) : '') }, h('span', { class: 'mi' }, eggOf(m) ? EGG_ICON[eggOf(m)] : tr.icon), h('div', { class: 'grow' }, h('b', null, m.host), h('div', { class: 'up-desc' }, eggOf(m) ? t('egg_' + eggOf(m) + '_name') : tierName(m.tier))),
        h('button', { class: 'btn sm cy', onclick: () => openRename(m, build) }, '✏️')),
      h('div', null, fpsChip, h('span', { class: 'chip' }, t('slots_n', { n: tr.size })), h('span', { class: 'chip' }, t('watts', { v: tr.w })),
        h('span', { class: 'chip' }, '🐧 Debian ' + debName(debianCur())), h('span', { class: 'chip' }, p ? t('m_where', { p: placeName(p) }) : t('m_in_stock')),
        inTransit(m) ? h('span', { class: 'chip', style: 'color:var(--orange)' }, t('m_moving')) : null,
        isDown(m) ? h('span', { class: 'chip', style: 'color:var(--red)' }, t('m_down_' + (m.downWhy || 'attack'))) : null),
      ...(isPve(m) ? [vmSection(m, live, build)] : []),
      h('div', { class: 'h2' }, t('m_upgrades') + ' · ' + t('m_total', { v: Math.round(machineBonus(m) * 100) })), ...ups, evoBox,
      h('div', { class: 'btns', style: 'margin-top:12px' },
        p && S.places.length > 1 ? h('button', { class: 'btn sm', onclick: () => openMove(m, () => { Modal.close(rec); refreshPlace(); }) }, '🚚 ' + t('m_move')) : null,
        p ? h('button', { class: 'btn sm cy', onclick: () => { stockMachine(m); toast(t('m_stocked', { host: m.host })); Modal.close(rec); refreshPlace(); } }, '📦 ' + t('m_stock'))
          : placesOrdered().filter(pl => fitsIn(pl, m.tier)).map(pl => h('button', { class: 'btn sm', onclick: () => { installMachine(m, pl.id); sfx('install'); machinesChanged(); Modal.close(rec); refreshPlace(); } }, '🔌 ' + t('install') + ' · ' + placeName(pl))),
        h('button', { class: 'btn sm red', onclick: () => confirmBox(t('m_sell_q', { host: m.host, v: money(sellValue(m)) }), () => {
          const host = m.host; sellMachine(m); toast(t('m_sold', { host })); Modal.close(rec); refreshPlace(); }, true) }, '💸 ' + t('m_sell', { v: money(sellValue(m)) }))));
    rec.live = () => live.forEach(f => f());
    rec.live();
  };
  build();
}
function openMove(m, after) {
  const c = moveCost(m), dest = placesOrdered().filter(pl => pl.id !== m.place && fitsIn(pl, m.tier));
  const rec = Modal.open({ title: '🚚 ' + t('m_move_title', { host: m.host }), body: [
    h('p', { class: 'dim' }, t('m_move_info', { v: money(c), d: t('days_n', { n: MOVE.downtimeDays }) })),
    dest.length ? dest.map(pl => h('button', { class: 'pick', disabled: S.money < c, onclick: () => {
      if (moveMachine(m, pl.id)) { toast(t('m_moved', { host: m.host, p: placeName(pl) })); Modal.close(rec); after && after(); } } },
      h('span', { class: 'up-ico' }, placeType(pl).icon), h('div', { class: 'grow' }, h('b', null, placeName(pl)), h('small', null, t('place_slots', { u: placeUsed(pl.id), n: placeCap(pl) })))))
      : h('p', null, t('m_move_none')) ],
    buttons: [{ label: t('cancel'), cls: 'cy' }] });
}
function refreshPlaceSoft() { /* les blocs de la baie se mettent à jour via G.live ; on reconstruit si la taille a changé */ if (G.view === 'place') G.placeDirty = true; }
function openRename(m, after) {
  const inp = h('input', { class: 'txt', value: m.host, maxlength: MACHINE.hostMax, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
  const go = () => { if (renameMachine(m, inp.value)) { toast(t('m_renamed', { host: m.host })); Modal.close(rec); after && after(); refreshPlaceSoft(); } else { sfx('error'); toast(hostTaken(String(inp.value).trim().toLowerCase(), m) ? t('m_rename_taken') : t('m_rename_bad')); } };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const rec = Modal.open({ title: '✏️ ' + t('m_rename_title'), body: [inp], buttons: [{ label: t('ok'), keep: true, onClick: go }, { label: t('cancel'), cls: 'cy' }] });
  setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 50);
}

/* === UI: consommations === */
function drawBillChart(cv) {
  const W = cv.clientWidth || 320, H = cv.clientHeight || 160, dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, W, H);
  const est = billEstimate(), data = S.bills.slice(-BILLS.history).concat([Object.assign({ m: S.monthIndex, forecast: true }, est)]);
  const max = Math.max(1, ...data.map(d => d.total)), months = t('months').split(','), top = 14, bottom = 16, gap = 4;
  const bw = (W - gap * (data.length + 1)) / data.length;
  c.font = '10px monospace'; c.fillStyle = '#6f9e86'; c.fillText(money(max), 2, 10);
  data.forEach((d, i) => {
    const x = gap + i * (bw + gap); let y = H - bottom;
    c.globalAlpha = d.forecast ? 0.4 : 1;
    for (const k of BILLS.cats) { const hh = (d[k] || 0) / max * (H - top - bottom); c.fillStyle = BILLS.colors[k]; c.fillRect(x, y - hh, bw, hh); y -= hh; }
    c.globalAlpha = 1; c.fillStyle = d.forecast ? '#22e6ff' : '#6f9e86';
    c.fillText(d.forecast ? '?' : months[d.m % TIME.yearMonths].slice(0, 3), x, H - 4);
  });
}
VIEWS.energy = () => {
  const est = h('div', { class: 'bigsum' }), when = h('div', { class: 'up-desc' }), status = h('div', { class: 'up-desc' });
  const cv = h('canvas', { class: 'chart' }), cats = h('div'), places = h('div'), rows = [];
  const placeCard = p => {
    const box = h('div', { class: 'card' + (p.off ? ' warn' : '') });
    const fill = () => {
      const c = placeCosts(p);
      box.replaceChildren(...[h('div', { class: 'row' }, h('span', null, placeType(p).icon), h('b', { class: 'grow' }, placeName(p)), h('b', { class: 'gold' }, money(c.total))),
        p.off ? h('div', { class: 'row', style: 'margin-top:6px' }, h('span', { class: 'grow red' }, '🔌 ' + t('pl_off')),
          h('button', { class: 'btn sm', onclick: () => { if (restorePlace(p)) { toast(t('pl_restored', { p: placeName(p) })); showView('energy'); } } }, t('pl_restore')))
          : h('div', { class: 'pl-stats' }, h('span', null, t('en_kw', { v: c.kw.toFixed(2) })), h('span', null, t('pl_pue', { v: placePue(p).toFixed(2) })), h('span', null, t('pl_kwh', { v: money(kwhPrice(p)) }))),
        p.off ? null : BILLS.cats.filter(k => c[k] > 0).map(k => h('div', { class: 'kv' }, h('span', null, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${BILLS.colors[k]}` }), t('cat_' + k), k === 'net' ? h('small', { class: 'dim' }, ' · ' + t('net_detail', { f: money(c.netBase), t: money(c.netTransit) })) : null), h('b', null, money(c[k]))))].flat().filter(Boolean));
    };
    fill(); return { box, fill };
  };
  const pcs = placesOrdered().map(placeCard);
  places.append(...pcs.map(x => x.box));
  G.live = () => {
    const b = G.bill; setText(est, money(b.total));
    setText(when, t('en_in', { v: untilBill() }));
    status.className = 'up-desc ' + (S.money < 0 ? 'red' : 'green');
    setText(status, S.money < 0 ? t('en_overdraft') : t('en_status_ok'));
    cats.replaceChildren(...BILLS.cats.map(k => h('div', { class: 'kv' }, h('span', null, h('i', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${BILLS.colors[k]}` }), t('cat_' + k)), h('b', null, money(b[k] || 0)))));
    rows.forEach(f => f());
  };
  let tick = 0; const liveBase = () => { if (++tick % 20 === 0) pcs.forEach(x => x.fill()); };
  const el = h('div', null, backBtn(),
    h('div', { class: 'card', 'data-tut': 'energy_card' }, h('div', { class: 'up-desc' }, '🧾 ' + t('en_next')), est, when, status),
    h('div', { class: 'h2' }, t('en_history')),
    h('div', { class: 'card' }, S.bills.length ? null : h('div', { class: 'up-desc' }, t('en_no_history')), cv,
      h('div', { class: 'legend' }, BILLS.cats.map(k => h('span', null, h('i', { style: 'background:' + BILLS.colors[k] }), t('cat_' + k))), h('span', { class: 'cyan' }, '? = ' + t('en_forecast')))),
    h('div', { class: 'h2' }, t('en_by_cat')), h('div', { class: 'card' }, cats),
    h('div', { class: 'h2' }, t('en_by_place')), places,
    h('div', { class: 'h2' }, '⚡ ' + t('en_upgrades')),
    h('button', { class: 'pick', onclick: () => { sfx('blip'); G.shopJump = 'energy'; showView('shop'); } }, h('span', { class: 'up-ico' }, '🛒'),
      h('div', { class: 'grow' }, h('b', null, t('en_ups_moved')), h('small', null, t('en_ups_info')))));
  const base = G.live; G.live = () => { base(); liveBase(); };
  requestAnimationFrame(() => drawBillChart(cv));
  return el;
};

/* =====================================================================
   === UI: security ===
   ===================================================================== */
function defText(def) { return Object.keys(def).map(k => t('vec_' + k) + ' −' + Math.round(def[k] * 100) + ' %').join(' · '); }
function secItemDesc(it) {
  const p = [];
  if (it.def) p.push(defText(it.def));
  if (it.detect) p.push(t('sec_detect', { v: Math.round(it.detect * 100) }));
  if (it.monthly) p.push(t('pl_month', { v: money(it.monthly) }));
  if (I18N.fr['secd_' + it.id]) p.push(t('secd_' + it.id));
  return p.join(' · ');
}
function secCard(icon, name, desc, btn, extra) {
  return h('div', { class: 'card' }, upRow(icon, name, [h('div', { class: 'up-desc' }, desc), extra || null], btn));
}
function secItemCards(grp, rows) {
  return SEC_ITEMS.filter(it => it.grp === grp).map(it => {
    const btn = h('button', { class: 'btn sm', 'data-tut': 'sec_' + it.id, onclick: () => { if (buySec(it.id)) showSecTab(); } });
    const note = h('div', { class: 'up-desc gold' });
    rows.push(() => {
      const prev = !hasSec(it.id) && secPrevMissing(it), locked = (it.req && !hasSec(it.req)) || !!prev, own = hasSec(it.id);
      const c = secItemCost(it); setText(btn, own ? '✓' : money(c)); btn.disabled = own || locked || S.money < c;
      btn.classList.toggle('ready', !btn.disabled);
      setText(note, own ? '' : prev ? '🔒 ' + t('sec_req', { r: t('sec_' + prev.id) }) : locked ? '🔒 ' + t('sec_req', { r: t('sec_' + it.req) }) : '');
    });
    return secCard(({ mon: '📡', hard: '🔩' })[grp], t('sec_' + it.id), secItemDesc(it), btn, note);
  });
}
function showSecTab() { const y = $('#view').scrollTop; showView('security'); $('#view').scrollTop = y; }
function sparkBars(vals, max, col) {
  return h('div', { style: 'display:flex; align-items:flex-end; gap:2px; height:44px' }, vals.map(v => h('i', { style: `flex:1; height:${max ? Math.max(2, v / max * 44) : 2}px; background:${col}; border-radius:2px; opacity:.85` })));
}
VIEWS.security = () => {
  const tabs = ['over', 'def', 'rs', 'log'], tab = G.secTab || 'over', rows = [];
  const head = h('div', { class: 'chips' }, tabs.map(k => h('button', { class: k === tab ? 'on' : '', 'data-tut': 'sectab_' + k, onclick: () => { G.secTab = k; showView('security'); } }, t('sec_tab_' + k))));
  const body = h('div'), add = (...k) => body.append(...k.flat(Infinity).filter(Boolean));
  if (!installedMachines().length) body.append(h('div', { class: 'card dim' }, '🤖 ' + t('sec_no_machine')));
  if (tab === 'over') {
    const kv = h('div'), vec = h('div'), dash = h('div');
    rows.push(() => {
      const lv = threatLevel(), apm = attacksPerMin(), st = S.stats.attacks, tot = st.blocked + st.partial + st.success;
      kv.replaceChildren(...[
        [t('sec_threat'), h('b', { class: 'thr' + lv }, t('threat_' + lv))], [t('sec_era'), t('era_' + curEra())],
        [t('sec_rate'), String(apm)], [t('sec_blocked'), tot ? Math.round(st.blocked / tot * 100) + ' %' : '—'],
        [t('sec_rep'), Math.round(S.sec.rep) + ' / 100 (' + t('sec_rep_mul', { v: repMul().toFixed(2) }) + ')'], [t('sec_ti'), fmt(S.ti)],
        hasSec('zabbix') ? [t('sec_uptime'), G.uptime.length ? (G.uptime.reduce((a, b) => a + b, 0) / G.uptime.length * 100).toFixed(2) + ' %' : '—'] : null
      ].filter(Boolean).map(([k, v]) => kvRow(k, v)));
      vec.replaceChildren(...DEF_CATS.map(c => {
        const active = ATTACKS.some(A => A.cat === c && A.era <= curEra());
        const d = c === 'phys' ? S.places.reduce((a, x) => a + physDef(x), 0) / S.places.length : G.def[c].d;
        return h('div', { class: 'vecrow' + (active ? '' : ' dim') }, h('span', { class: 'vecname' }, t('vec_' + c)),
          h('div', { class: 'bar grow', style: 'margin:0' }, h('i', { style: `width:${d * 100}%` })), h('b', null, Math.round(d * 100) + ' %'));
      }));
      if (hasSec('promgraf')) {
        const now = performance.now(), B = SECURITY.dashBuckets, bs = SECURITY.dashBucketS * 1000;
        const blk = new Array(B).fill(0), bad = new Array(B).fill(0);
        for (const x of G.atkHist) { const i = B - 1 - Math.floor((now - x.t) / bs); if (i >= 0) (x.o === 'blocked' ? blk : bad)[i]++; }
        const mx = Math.max(1, ...blk.map((v, i) => v + bad[i]));
        dash.replaceChildren(h('div', { class: 'up-desc' }, t('sec_dash')), sparkBars(blk, mx, 'var(--green)'), sparkBars(bad, mx, 'var(--red)'),
          h('div', { class: 'legend' }, h('span', null, h('i', { style: 'background:var(--green)' }), t('out_blocked')), h('span', null, h('i', { style: 'background:var(--red)' }), t('out_partial') + ' / ' + t('out_success'))));
      }
    });
    add(h('div', { class: 'card' }, kv), hasSec('promgraf') ? h('div', { class: 'card' }, dash) : null,
      h('div', { class: 'h2' }, t('sec_by_vec')), h('div', { class: 'card' }, vec));
  } else if (tab === 'def') {
    const fws = S.sec.fw.map((L, i) => {
      const btn = h('button', { class: 'btn sm', onclick: () => { if (buyFirewall(i)) showSecTab(); } });
      rows.push(() => { const max = L >= FIREWALL.levels.length, c = max ? 0 : fwCost(i, L); setText(btn, max ? t('maxed') : money(c)); btn.disabled = max || S.money < c; btn.classList.toggle('ready', !btn.disabled); });
      const cur = L ? t('fw_' + FIREWALL.levels[L - 1].id) + ' · ' + t('lvl_of', { a: L, b: FIREWALL.levels.length }) : t('sec_fw_empty');
      const nx = FIREWALL.levels[L];
      return secCard('🧱', t('sec_fw_slot', { n: i + 1 }) + ' — ' + cur, nx ? (L ? t('sec_fw_up', { name: t('fw_' + nx.id) }) : t('sec_fw_install', { name: t('fw_' + nx.id) })) + ' : ' + defText(nx.def) : defText(FIREWALL.levels[L - 1].def), btn);
    });
    const nx = DEBIAN[(S.sec.debian || 0) + 1], dbtn = h('button', { class: 'btn sm', onclick: () => { if (distUpgrade()) showSecTab(); } });
    rows.push(() => { setText(dbtn, nx ? money(debCost(nx)) : t('maxed')); dbtn.disabled = !nx || S.money < debCost(nx); dbtn.classList.toggle('ready', !dbtn.disabled); });
    add(h('div', { class: 'h2' }, '🧱 ' + t('sec_fw', { n: FIREWALL.slots })), fws,
      h('div', { class: 'h2' }, '🐧 ' + t('sec_debian')),
      secCard('🐧', 'Debian ' + debName(debianCur()), nx ? t('sec_dist', { v: debName(nx) }) + ' : ' + t('sec_all', { v: Math.round(nx.all * 100) }) : t('sec_dist_max'), dbtn),
      h('div', { class: 'h2' }, '📡 ' + t('sec_mon')), secItemCards('mon', rows),
      h('div', { class: 'h2' }, '🔩 ' + t('sec_hard')), secItemCards('hard', rows));
  } else if (tab === 'rs') {
    const bal = h('div', { class: 'card' });
    rows.push(() => setText(bal, '🧠 ' + t('rs_ti', { v: fmt(S.ti) })));
    add(bal, RESEARCH.map(r => {
      const btn = h('button', { class: 'btn sm cy', onclick: () => { if (buyResearch(r.id)) showSecTab(); } }), note = h('div', { class: 'up-desc gold' });
      rows.push(() => {
        const own = hasRs(r.id), locked = r.req && !hasRs(r.req);
        setText(btn, own ? '✓' : t('rs_cost', { v: r.cost })); btn.disabled = own || locked || S.ti < r.cost;
        btn.classList.toggle('ready', !btn.disabled); setText(note, locked ? t('sec_req', { r: t('rs_' + r.req) }) : '');
      });
      const desc = [r.def ? defText(r.def) : null, I18N.fr['rsd_' + r.id] ? t('rsd_' + r.id) : null].filter(Boolean).join(' · ');
      return secCard(hasRs(r.id) ? '✅' : r.req && !hasRs(r.req) ? '🔒' : '🔬', t('rs_' + r.id), desc, btn, note);
    }));
  } else {
    const f = G.logFilter || 'all';
    const chips = h('div', { class: 'chips' }, ['all', 'blocked', 'partial', 'success'].map(k => h('button', { class: k === f ? 'on' : '', onclick: () => { G.logFilter = k; showView('security'); } }, k === 'all' ? t('log_all') : t('out_' + k))));
    const sel = h('select', { class: 'txt', style: 'margin-bottom:8px', onchange: e => { G.logType = e.target.value; showView('security'); } },
      h('option', { value: '' }, t('log_all_types')), ATTACKS.map(A => h('option', { value: A.id, selected: G.logType === A.id }, t('atk_' + A.id))));
    const list = S.sec.log.filter(e => (f === 'all' || e.o === f) && (!G.logType || e.a === G.logType));
    add(chips, sel, list.length ? h('div', { class: 'card' }, list.map(e => h('div', { class: 'logrow ' + e.o },
      h('span', null, { blocked: '🛡', partial: '⚠️', success: '🚨' }[e.o]),
      h('div', { class: 'grow' }, h('b', null, t('atk_' + e.a)), h('small', null, e.host + ' · ' + gameDate(e.at) + ' · ' + (e.o === 'blocked' ? (e.by && e.by !== '—' ? t('log_by', { d: e.by }) : t('log_luck')) : e.o === 'success' ? t('out_success') + (e.v ? ' · −' + money(e.v) : '') : t('out_partial'))))))) : h('div', { class: 'card dim' }, t('log_empty')));
  }
  G.live = () => rows.forEach(f => f());
  G.live();
  return h('div', null, head, body);
};

/* =====================================================================
   === UI: VulnWatch ===
   ===================================================================== */
function sevBadge(c) { const s = cveSev(c); return h('span', { class: 'sev sev-' + s }, c.cvss.toFixed(1) + ' ' + t('sev_' + s)); }
function cveTitle(c) { return c.legend ? t('legend_' + c.legend) + ' — ' + t('cve_title_' + c.kind, { pkg: c.pkg }) : t('cve_title_' + c.kind, { pkg: c.pkg }); }
VIEWS.vulnwatch = () => {
  S.vulnAlert = false; renderNav();
  const f = G.vw = G.vw || { q: '', sev: 'all', st: 'open', pkg: '', mine: false, sort: 'date' };
  const list = h('div'), counters = h('div', { class: 'vw-counters' }), priceLine = h('div', { class: 'card', style: 'font-size:12px' });
  const ours = () => S.cves.filter(c => c.status === 'open' && cveKnown(c) && cveAffected(c).length);
  const render = () => {
    let L = S.cves.filter(c => (f.st === 'all' || (f.st === 'open' ? c.status === 'open' : c.status !== 'open'))
      && (f.sev === 'all' || cveSev(c) === f.sev) && (!f.pkg || c.pkg === f.pkg) 
      && (!f.q || (c.id + ' ' + c.pkg + ' ' + cveTitle(c)).toLowerCase().includes(f.q.toLowerCase())));
    L = L.slice().sort((a, b) => f.sort === 'score' ? b.cvss - a.cvss : b.pub - a.pub);
    list.replaceChildren(...(L.length ? L.map(c => {
      const st = cveState(c), aff = cveAffected(c).length;
      return h('button', { class: 'vw-row', onclick: () => openCve(c.id) },
        h('div', { class: 'row' }, h('b', { class: 'vw-id' }, c.id), sevBadge(c)),
        h('div', { class: 'vw-title' }, cveTitle(c)),
        h('div', { class: 'vw-meta' }, h('span', { class: 'chip' }, c.pkg),
          c.status !== 'open' ? h('span', { class: 'chip ok' }, c.credit ? t('cve_credit_short') : c.status === 'na' ? t('cve_fix_avail') : t('cve_fixed')) :
          [st === 'exploited' ? h('span', { class: 'chip kev' }, t('cve_state_exploited')) : st === 'poc' ? h('span', { class: 'chip warnc' }, t('cve_state_poc')) : null,
            c.zeroday && !cveFixAvail(c) ? h('span', { class: 'chip kev' }, '0-day') : null, c.mitig ? h('span', { class: 'chip' }, t('cve_mitigated')) : null,
            aff ? h('span', { class: 'chip mine' }, cveKnown(c) ? t('cve_mine_n', { n: aff }) : t('cve_mine_unknown')) : null]),
          c.status !== 'open' && cveMine(c) ? h('span', { class: 'chip mine' }, t('vw_mine')) : null);
    }) : [h('div', { class: 'card dim' }, t('vw_none'))]));
    const o = ours(), done = S.stats.cvePatched;
    setText(priceLine, '💸 ' + t('vw_patch_price', { v: money(patchUnit()), n: fmt(S.patchN || 0), d: untilBill() }));
    counters.replaceChildren(...[[t('vw_open_ours'), String(o.length)], [t('vw_exploited'), String(o.filter(c => cveState(c) === 'exploited').length)],
      [t('vw_avg'), done ? t('days_n', { n: (S.stats.patchDelaySum / done / TIME.daySec).toFixed(1) }) : '—']].map(([k, v]) => h('div', null, h('b', null, v), h('small', null, k))));
  };
  const q = h('input', { class: 'txt', type: 'search', placeholder: t('vw_search'), value: f.q, oninput: e => { f.q = e.target.value; render(); } });
  const sevChips = h('div', { class: 'chips' }, ['all', 'critical', 'high', 'medium', 'low'].map(k => h('button', { class: f.sev === k ? 'on' : '', onclick: () => { f.sev = k; showView('vulnwatch'); } }, k === 'all' ? t('log_all') : t('sev_' + k))));
  const stSel = h('select', { class: 'txt', onchange: e => { f.st = e.target.value; render(); } }, ['open', 'all', 'closed'].map(k => h('option', { value: k, selected: f.st === k }, t('vw_status_' + k))));
  const pkSel = h('select', { class: 'txt', onchange: e => { f.pkg = e.target.value; render(); } }, h('option', { value: '' }, t('vw_pkg_all')), Object.keys(PACKAGES).map(k => h('option', { value: k, selected: f.pkg === k }, k)));
  const opts = h('div', { class: 'row', style: 'gap:8px; margin:8px 0' },
    h('button', { class: 'btn sm cy', onclick: () => { f.sort = f.sort === 'date' ? 'score' : 'date'; showView('vulnwatch'); } }, '↕ ' + t(f.sort === 'date' ? 'vw_sort_date' : 'vw_sort_score')));
  const rssTxt = S.cves.slice(0, CVE.rssCount || 8).map(c => c.id + ' · ' + c.pkg + ' · CVSS ' + c.cvss.toFixed(1) + ' · ' + cveTitle(c)).join('   ◆   ') || t('vw_rss_empty');
  render();
  let n = 0; G.live = () => { if (++n % 10 === 0) render(); };
  return h('div', null, backBtn(),
    h('div', { class: 'vw-banner' }, h('div', { class: 'vw-logo' }, h('span', null, '◉'), ' Vuln', h('b', null, 'Watch')), h('div', { class: 'vw-tag' }, t('vw_tagline'))),
    h('div', { class: 'vw-rss' }, h('span', { class: 'vw-rss-l' }, 'RSS'), h('div', { class: 'vw-rss-w' }, h('span', { class: 'vw-rss-t' }, rssTxt))),
    counters, priceLine, q, h('div', { class: 'row', style: 'gap:8px; margin-top:8px' }, stSel, pkSel), sevChips, opts, list);
};
function openCve(id) {
  const c = S.cves.find(x => x.id === id); if (!c) return;
  const body = h('div');
  const rec = Modal.open({ cls: 'vw-modal', body, buttons: closeBtns() });
  const build = () => {
    const aff = cveAffected(c), known = cveKnown(c), fix = cveFixAvail(c), st = cveState(c);
    const cost = patchCostFor(c, aff), mc = mitigCost(c);
    const acts = [];
    if (c.status === 'open' && aff.length) {
      if (!known) acts.push(h('button', { class: 'btn sm cy', disabled: !!c.scanAt, onclick: () => { c.scanAt = S.gameTime + CVE.scanDays * TIME.daySec; build(); } }, c.scanAt ? t('cve_scanning') : '🔍 ' + t('cve_scan')));
      else if (fix) {
        acts.push(h('button', { class: 'btn sm', disabled: S.money < cost, onclick: () => { if (patchMachines(c, cveAffected(c))) build(); } }, '🩹 ' + t('cve_patch_all', { v: money(cost) })));
        acts.push(h('button', { class: 'btn sm cy', disabled: c.sched, onclick: () => { c.sched = true; Save.soon(); build(); } }, c.sched ? t('cve_scheduled') : '🌙 ' + t('cve_schedule')));
      }
      if (!c.mitig) acts.push(h('button', { class: 'btn sm gold', disabled: S.money < mc, onclick: () => { if (mitigateCve(c)) build(); } }, '🧯 ' + t('cve_mitigate', { v: mc ? money(mc) : t('free') })));
      if (known) acts.push(h('button', { class: 'btn sm cy', onclick: () => openCveMachines(c, build) }, '🖥️ ' + t('cve_machines')));
    }
    body.replaceChildren(...[
      h('div', { class: 'vw-id', style: 'font-size:17px' }, c.id), h('div', { style: 'margin:6px 0' }, sevBadge(c),
        c.status === 'open' && st === 'exploited' ? h('span', { class: 'chip kev' }, t('cve_state_exploited')) : null),
      h('h3', { style: 'margin:6px 0' }, cveTitle(c)), h('p', null, t('cve_desc_' + c.kind, { pkg: c.pkg })),
      kvRow(t('cve_state'), c.status !== 'open' ? (c.credit ? t('cve_credit') : c.status === 'na' ? t('cve_fix_avail') : t('cve_fixed')) : t('cve_state_' + st)),
      kvRow('CVSS', c.cvss.toFixed(1) + ' (' + t('sev_' + cveSev(c)) + ')'), kvRow(t('cve_vector'), t('cve_vector_' + c.vec)),
      kvRow(t('cve_pkg'), c.pkg), kvRow(t('cve_vuln'), '≤ ' + c.vulnVer), kvRow(t('cve_fixver'), fix ? c.fixVer : t('cve_zeroday')),
      kvRow(t('cve_published'), gameDate(c.pub)), kvRow(t('cve_patchmode'), PACKAGES[c.pkg].reboot && !(PACKAGES[c.pkg].kernel && hasRs('livepatch')) ? t('cve_reboot') : t('cve_noreboot')),
      kvRow(t('cve_affected'), c.status !== 'open' ? '0' : known ? String(aff.length) : t('cve_unknown')),
      c.status === 'open' && aff.length && !fix ? h('p', { class: 'gold' }, t('cve_need_fix')) : null,
      c.status === 'open' && aff.length && known && fix ? h('p', { class: 'up-desc' }, '💸 ' + t('cve_price_info', { n: fmt(S.patchN || 0), g: CVE.patchGrowth, d: untilBill() })) : null,
      acts.length ? h('div', { class: 'btns' }, acts) : null,
      c.status === 'open' && aff.length && !c.mitig ? h('p', { class: 'up-desc', style: 'margin-top:10px' }, '🧯 ' + t('cve_mitig_help')) : null,
      c.mitig ? h('p', { class: 'up-desc green' }, '🧯 ' + t('cve_mitig_on')) : null].filter(Boolean));
  };
  build();
  let n = 0; rec.live = () => { if (++n % 10 === 0) build(); };
}
function openCveMachines(c, after) {
  const aff = cveAffected(c);
  const one = patchCostFor(c, [aff[0]]);
  const rec = Modal.open({ title: c.id, body: aff.map(m => h('button', { class: 'pick', disabled: !cveFixAvail(c) || S.money < one,
    onclick: () => { if (patchMachines(c, [m])) { Modal.close(rec); after && after(); } } },
    machineHead(m, m.place ? placeName(placeById(m.place)) : t('m_in_stock')),
    h('b', { class: 'green' }, cveFixAvail(c) ? '🩹 ' + money(one) : '—'))), buttons: closeBtns() });
}

/* === UI: map fx (paquets d'attaque) === */
function mapAttackFx(pid, out) {
  if (G.silent || G.view !== 'map' || document.hidden) return;
  const svg = $('.map-wrap svg'), pos = G.mapPins[pid];
  if (!svg || !pos || G.mapFxLive >= SECURITY.mapFxMax) return;
  const vb = svg.viewBox.baseVal, a = Math.random() * Math.PI * 2, R = Math.max(vb.width, vb.height);
  const sx = clamp(pos[0] + Math.cos(a) * R, 0, vb.width), sy = clamp(pos[1] + Math.sin(a) * R, 0, vb.height);
  const dot = sv('circle', { r: 2.6, fill: out === 'blocked' ? '#ffa53d' : '#ff4d5e' });
  svg.append(dot); G.mapFxLive++;
  const t0 = performance.now(), dur = 900;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur);
    dot.setAttribute('cx', sx + (pos[0] - sx) * k); dot.setAttribute('cy', sy + (pos[1] - sy) * k);
    if (k < 1) { requestAnimationFrame(step); return; }
    dot.remove(); G.mapFxLive--;
    const fx = out === 'blocked' ? sv('text', { x: pos[0] + 10, y: pos[1] - 8, 'font-size': 11, class: 'mapfx' }, '🛡')
      : sv('circle', { cx: pos[0], cy: pos[1], r: 6, fill: 'none', stroke: '#ff4d5e', 'stroke-width': 3, class: 'boom' });
    svg.append(fx); setTimeout(() => fx.remove(), 800);
  };
  requestAnimationFrame(step);
}

/* =====================================================================
   === UI: ops ===
   ===================================================================== */
// Bande des lieux : puces dans l'ordre du joueur, flèches ‹ › (PC), molette verticale → horizontale, glisser à la souris, bouton ⇅ (organiser)
function placeStrip(cur, onPick) {
  const sc = h('div', { class: 'chips strip-sc' }, placesOrdered().map(pl => h('button', { class: (pl.id === cur.id ? 'on' : '') + (pl.off ? ' off' : ''),
    onclick: () => onPick(pl) }, placeType(pl).icon + ' ' + placeShort(pl))));
  const go = dir => { sfx('blip'); sc.scrollBy({ left: dir * Math.max(120, sc.clientWidth * 0.8), behavior: 'smooth' }); };
  const L = h('button', { class: 'strip-arr', 'aria-label': t('strip_prev'), onclick: () => go(-1) }, '‹');
  const R = h('button', { class: 'strip-arr', 'aria-label': t('strip_next'), onclick: () => go(1) }, '›');
  const org = h('button', { class: 'strip-org', 'aria-label': t('pl_org_title'), title: t('pl_org_title'), onclick: () => openPlaceOrganizer() }, '⇅');
  const wrap = h('div', { class: 'strip' }, L, sc, R, org);
  const upd = () => { const max = sc.scrollWidth - sc.clientWidth; L.disabled = sc.scrollLeft <= 2; R.disabled = sc.scrollLeft >= max - 2; wrap.classList.toggle('noov', max <= 2); };
  sc.addEventListener('scroll', upd, { passive: true });
  sc.addEventListener('wheel', e => {
    if (sc.scrollWidth <= sc.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const max = sc.scrollWidth - sc.clientWidth;
    if ((e.deltaY < 0 && sc.scrollLeft <= 0) || (e.deltaY > 0 && sc.scrollLeft >= max)) return;   // au bout : la page défile normalement
    e.preventDefault(); sc.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
  }, { passive: false });
  // glisser à la souris (le doigt défile déjà tout seul) ; un vrai glisser n'ouvre pas le lieu sous la souris
  let drag = null;
  sc.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, l: sc.scrollLeft, moved: false, id: e.pointerId }; });
  sc.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; try { sc.setPointerCapture(e.pointerId); } catch (_) {} sc.classList.add('dragging'); }
    if (drag.moved) sc.scrollLeft = drag.l - dx;
  });
  const end = () => { if (drag && drag.moved) { sc.classList.remove('dragging'); G.stripDragAt = performance.now(); } drag = null; };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  sc.addEventListener('click', e => { if (performance.now() - (G.stripDragAt || 0) < 250) { e.preventDefault(); e.stopPropagation(); } }, true);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(upd).observe(sc);
  requestAnimationFrame(() => {   // le lieu affiché, centré dans la bande
    const on = sc.querySelector('.on'); if (on) sc.scrollLeft = on.offsetLeft - sc.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2;
    upd();
  });
  return S.places.length > 1 ? wrap : null;
}
// Organiser les lieux : ordre (▲ ▼) et nom (✏️), pour Ops, Lieu, Consommations, carte…
function openPlaceOrganizer() {
  const list = h('div');
  const after = () => { build(); refreshKeep(G.view); };
  const build = () => {
    const L = placesOrdered();
    list.replaceChildren(...L.map((p, i) => h('div', { class: 'org-row' }, h('span', { class: 'up-ico' }, placeType(p).icon),
      h('div', { class: 'grow' }, h('b', null, placeName(p)), p.name ? h('small', { class: 'dim' }, placeDefName(p)) : null),
      h('button', { class: 'btn sm cy', 'aria-label': t('pl_org_up'), disabled: i === 0, onclick: () => { if (movePlace(p, -1)) after(); } }, '▲'),
      h('button', { class: 'btn sm cy', 'aria-label': t('pl_org_down'), disabled: i === L.length - 1, onclick: () => { if (movePlace(p, 1)) after(); } }, '▼'),
      h('button', { class: 'btn sm', 'aria-label': t('pl_rename'), onclick: () => openRenamePlace(p, after) }, '✏️'))));
  };
  build();
  Modal.open({ title: '⇅ ' + t('pl_org_title'), body: [h('p', { class: 'up-desc' }, t('pl_org_help')), list], buttons: closeBtns() });
}
function openRenamePlace(p, after) {
  const inp = h('input', { class: 'txt', value: placeName(p), maxlength: PLACE.nameMax, autocomplete: 'off', placeholder: placeDefName(p) });
  const go = () => { renamePlace(p, inp.value); sfx('install'); Modal.close(rec); toast(t('pl_renamed', { p: placeName(p) })); after ? after() : refreshKeep(G.view); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const rec = Modal.open({ title: '✏️ ' + t('pl_rename_title'), body: [h('p', { class: 'up-desc' }, t('pl_rename_help', { d: placeDefName(p) })), inp],
    buttons: [{ label: t('ok'), keep: true, onClick: go }, { label: t('pl_rename_reset'), cls: 'cy', keep: true, onClick: () => { inp.value = ''; go(); } }, { label: t('cancel'), cls: 'cy' }] });
  setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 50);
}
function refreshKeep(id) { if (G.view === id) { const y = $('#view').scrollTop; showView(id); $('#view').scrollTop = y; } }
function refreshOps() { if (G.view === 'ops') { const y = $('#view').scrollTop; showView('ops'); $('#view').scrollTop = y; } }
function debtWord(v) { return t('debt_' + (v < 20 ? 0 : v < 45 ? 1 : v < 70 ? 2 : 3)); }
VIEWS.ops = () => {
  const p = placeById(G.opsPlace) || S.places[0]; G.opsPlace = p.id;
  const rows = [], add = [];
  const n = machinesIn(p.id).length;
  // --- check-up et dette technique ---
  const term = h('pre', { class: 'term' }), chkBtn = h('button', { class: 'btn', 'data-tut': 'checkup', onclick: () => { if (runCheckup(p)) refreshOps(); } }, '🩺 ' + t('ops_check'));
  const debtInfo = h('div', { class: 'up-desc' });
  const chkWhy = h('div', { class: 'up-desc gold' });
  rows.push(() => {
    const run = G.checkups[p.id];
    chkBtn.disabled = !!run || !n;
    setText(chkWhy, n ? '' : '🔒 ' + t('ops_check_empty'));
    if (run) {
      const k = Math.min(CHECK_LINES.length, Math.floor((performance.now() - run.start) / (OPS.checkSec * 1000) * CHECK_LINES.length));
      const ms = machinesIn(p.id);
      setText(term, CHECK_LINES.slice(0, k).map((l, i) => 'root@' + (ms[i % ms.length] || { host: 'rack' }).host + ':~# ' + l + '\n  ' + (i % 3 ? 'OK' : '…')).join('\n') + '\n▌');
    }
    setText(debtInfo, p.lastCheck ? t('ops_last_check', { d: fmtDur((S.gameTime - p.lastCheck) / G.speed), v: debtWord(p.knownTech || 0) }) : t('ops_never_checked'));
  });
  const issues = (p.issues || []).map(is => {
    const def = ISSUES.find(x => x.id === is.id), c = fixCost(def);
    const pay = h('button', { class: 'btn sm', 'data-tut': 'fix', onclick: () => { if (fixIssue(p, is)) refreshOps(); } }, money(c));
    rows.push(() => { pay.disabled = S.money < fixCost(def) || !!is.fixAt; setText(pay, money(fixCost(def))); });
    return h('div', { class: 'mup' }, h('span', { class: 'up-ico' }, '⚠️'), h('div', { class: 'grow' }, h('div', { class: 'up-name' }, t('iss_' + is.id)), h('div', { class: 'up-desc' }, is.fixAt ? t('ops_sys_working') : t('ops_issue_w', { v: is.w }))),
      is.fixAt ? null : h('div', { class: 'btns', style: 'flex-direction:column; gap:4px' }, pay,
        workers('sysadmin').length ? h('button', { class: 'btn sm cy', onclick: () => { if (fixIssue(p, is, true)) refreshOps(); } }, '🧑‍💻 ' + t('ops_give_sys')) : null));
  });
  add.push(h('div', { class: 'h2' }, '🩺 ' + t('ops_check_title')),
    h('div', { class: 'card', 'data-tut': 'issues' }, h('p', { class: 'up-desc' }, t('ops_debt_help')), debtInfo, h('div', { style: 'margin-top:8px' }, chkBtn), chkWhy, G.checkups[p.id] ? term : null,
      issues.length ? issues : p.lastCheck ? h('div', { class: 'up-desc green', style: 'margin-top:8px' }, '✓ ' + t('ops_no_issue')) : null));
  // --- sauvegardes ---
  const bl = backupLvl(p), nb = BACKUPS[bl + 1];
  const bkBtn = nb ? h('button', { class: 'btn sm', onclick: () => { if (upgradeBackup(p)) refreshOps(); } }) : null;
  const testBtn = bl ? h('button', { class: 'btn sm cy', onclick: () => { if (startRestoreTest(p)) refreshOps(); } }) : null;
  const bkInfo = h('div', { class: 'up-desc' });
  rows.push(() => {
    if (bkBtn) { const c = backupCost(p); setText(bkBtn, t('ops_upgrade_to', { x: t('bk_' + nb.id) }) + ' — ' + money(c)); bkBtn.disabled = S.money < c; }
    if (testBtn) { setText(testBtn, p.testAt ? t('bk_testing') : '🔁 ' + t('bk_test')); testBtn.disabled = !!p.testAt; }
    setText(bkInfo, bl ? t('bk_status', { s: backupTested(p) ? t('bk_tested', { d: fmtDur((OPS.testValidDays * TIME.daySec - (S.gameTime - p.testedAt)) / G.speed) }) : t('bk_untested'),
      r: Math.round(restoreChance(p) * 100), m: money(placeOpsCosts(p).backup) }) : t('bk_none_info'));
  });
  add.push(h('div', { class: 'h2' }, '💾 ' + t('ops_backup')),
    h('div', { class: 'card' }, h('div', { class: 'up-name' }, t('bk_' + BACKUPS[bl].id)), bkInfo, h('p', { class: 'up-desc' }, t('bk_help')),
      h('div', { class: 'btns', style: 'margin-top:8px' }, bkBtn, testBtn),
      bl ? h('div', { class: 'set-row' }, h('span', { class: 'up-desc' }, '🤖 ' + t('bk_auto') + (workers('sysadmin').length ? '' : ' (' + t('bk_auto_need') + ')')),
        sw(!!p.autoTest, () => { p.autoTest = !p.autoTest; Save.soon(); refreshOps(); }, t('bk_auto'))) : null));
  // --- certifications (datacenters) ---
  if (CERT.dcTypes.includes(p.type)) add.push(h('div', { class: 'h2' }, '📜 ' + t('cert_of', { p: placeName(p) })), h('p', { class: 'up-desc', style: 'margin:0 2px 8px' }, t('cert_help')),
    CERTS.map(c => certCard(c, rows, p)));
  // --- maintenance ---
  add.push(h('div', { class: 'h2' }, '🔧 ' + t('ops_maint')),
    h('div', { class: 'card' }, h('div', { class: 'set-row' }, h('div', { class: 'grow' }, h('div', { class: 'up-name' }, t('ops_maint_contract')),
      h('div', { class: 'up-desc' }, t('ops_maint_info', { v: money(maintCost(p)) }))), sw(!!p.maint, () => { p.maint = !p.maint; billChanged(); refreshOps(); }, t('ops_maint_contract')))));
  // --- sécurité physique ---
  const pl = physLvl(p), np = PHYS[pl + 1];
  const phBtn = np ? h('button', { class: 'btn sm', onclick: () => { if (upgradePhys(p)) refreshOps(); } }) : null;
  rows.push(() => { if (phBtn) { const c = physCost(p); setText(phBtn, money(c)); phBtn.disabled = S.money < c; phBtn.classList.toggle('ready', !phBtn.disabled); } });
  add.push(h('div', { class: 'h2' }, '🔐 ' + t('ops_phys')),
    secCard('🔐', t('phys_' + PHYS[pl].id) + ' · ' + t('ops_phys_def', { v: Math.round(physDef(p) * 100) }),
      np ? t('ops_upgrade_to', { x: t('phys_' + np.id) }) + ' : ' + t('ops_phys_def', { v: Math.round(np.def * 100) }) + (np.monthly ? ' · ' + t('pl_month', { v: money(np.monthly * opsScale(p)) }) : '') : t('sec_dist_max'), phBtn));
  add.push(powerSection(p, rows), praSection(p, rows));
  // disponibilité et redondance DU SITE (v1.5.0 : la redondance s'achète site par site)
  const av = h('div', { class: 'up-name' }), avl = h('div', { class: 'up-desc' }), avh = h('div', { class: 'up-desc' }), avg = h('div', { class: 'up-desc dim' }), avBar = h('i');
  rows.push(() => {
    const a = G.availP && G.availP[p.id] != null ? G.availP[p.id] : 1, share = G.prod.cap > 0 ? placeCosts(p).fps / Math.max(1e-9, G.prod.fps || G.prod.cap) : 0;
    const lost = S.followers * arpu() * (1 - a) * Math.min(1, share);
    setText(av, t('ops_avail_site', { v: (a * 100).toFixed(1) })); avBar.style.width = a * 100 + '%';
    avl.className = 'up-desc ' + (a < 1 ? 'red' : 'green');
    setText(avl, a < 1 ? t('ops_avail_loss', { v: money(lost) }) : t('ops_avail_ok'));
    setText(avh, t('ops_headroom', { v: Math.round(redSum(p) * 100) }));
    setText(avg, t('ops_avail_global', { v: ((G.avail == null ? 1 : G.avail) * 100).toFixed(1) }));
  });
  const availCard = [h('div', { class: 'h2' }, '📶 ' + t('ops_avail_t')),
    h('div', { class: 'card' }, av, h('div', { class: 'bar' }, avBar), avl, avh, avg, h('p', { class: 'up-desc', style: 'margin-top:6px' }, t('ops_avail_help'))),
    redCards(p, rows)].flat();
  G.live = () => rows.forEach(f => f());
  G.live();
  return h('div', null, placeStrip(p, pl2 => { G.opsPlace = pl2.id; refreshOps(); }),
    h('div', { class: 'card' }, upRow(placeType(p).icon, placeName(p), h('div', { class: 'up-desc' }, t('machines_n', { n })))), availCard, add.flat().filter(Boolean));
};

/* =====================================================================
   === UI: team ===
   ===================================================================== */
VIEWS.team = () => {
  const rows = [], tot = h('b', { class: 'gold' });
  rows.push(() => setText(tot, t('pl_month', { v: money(salaryTotal()) })));
  const cards = ROLES.map(r => {
    const mine = staffOf(r.id);
    const hb = h('button', { class: 'btn sm', onclick: () => { if (hire(r.id)) refreshKeep('team'); } });
    rows.push(() => { const c = hireCost(r), full = staffOf(r.id).length >= r.max; setText(hb, full ? t('maxed') : t('team_hire', { v: money(c) })); hb.disabled = full || S.money < c; });
    return h('div', { class: 'card' },
      upRow(r.icon, [t('role_' + r.id), h('span', { class: 'lvl' }, mine.length + '/' + r.max)], [h('div', { class: 'up-desc' }, t('roled_' + r.id)), h('div', { class: 'up-desc' }, t('team_salary', { v: money(r.salary) }))]),
      h('div', { style: 'margin-top:8px' }, hb),
      mine.map(x => {
        const tc = trainCost(x);
        return h('div', { class: 'mup' }, h('span', null, '👤'), h('div', { class: 'grow' }, h('b', null, x.name), h('div', { class: 'up-desc' }, t('lvl_' + STAFF.levels[x.lvl].key) + ' · ' + t('pl_month', { v: money(staffSalary(x)) }))),
          tc ? h('button', { class: 'btn sm cy', disabled: S.money < tc, onclick: () => { if (train(x)) refreshKeep('team'); } }, '🎓 ' + money(tc)) : null,
          h('button', { class: 'btn sm red', onclick: () => confirmBox(t('team_fire_q', { n: x.name }), () => { fire(x); refreshKeep('team'); }, true) }, '✕'));
      }));
  });
  liveRows(rows);
  return h('div', null, backBtn(), coffeeTeamBanner(), h('div', { class: 'card' }, headRow('👥 ' + t('team_total', { n: S.staff.length }), tot),
    h('p', { class: 'up-desc' }, t('team_help'))), cards);
};
