// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// ui-world.js — interface : entreprise, clients, incidents, PRA, succès, fin du jeu, compétences, aide
'use strict';

/* =====================================================================
   === UI: entreprise ===
   ===================================================================== */
function companyLogo(size, c) {
  c = c || S.company;
  const col = c ? c.color : COMPANY.colors[0], ini = c ? companyInitials(c.name) : 'RR';
  return sv('svg', { viewBox: '0 0 40 40', width: size, height: size, class: 'clogo', 'aria-hidden': 'true' },
    sv('rect', { x: 2, y: 2, width: 36, height: 36, rx: 9, fill: col + '22', stroke: col, 'stroke-width': 2.5 }),
    sv('text', { x: 20, y: 26.5, 'text-anchor': 'middle', 'font-size': ini.length > 1 ? 16 : 19, 'font-weight': 800, fill: col, 'font-family': 'monospace' }, ini));
}
function openCompany(edit) {
  if (G.companyOpen) return; G.companyOpen = true;
  const prevCo = S.company || S.legacyCompany;
  let color = prevCo ? prevCo.color : COMPANY.colors[Math.floor(Math.random() * COMPANY.colors.length)];
  const inp = h('input', { class: 'txt', value: prevCo ? prevCo.name : '', maxlength: COMPANY.nameMax, placeholder: t('co_placeholder'), autocomplete: 'off', spellcheck: 'false' });
  const prev = h('div', { class: 'co-prev' }), cols = h('div', { class: 'co-colors' });
  const draw = () => prev.replaceChildren(companyLogo(56, { name: inp.value.trim() || '?', color }), h('b', { style: 'color:' + color }, inp.value.trim() || t('co_placeholder')));
  const paint = () => cols.replaceChildren(...COMPANY.colors.map(c => h('button', { class: 'co-col' + (c === color ? ' on' : ''), style: 'background:' + c, 'aria-label': c,
    onclick: () => { color = c; sfx('blip'); paint(); draw(); } })));
  inp.addEventListener('input', draw);
  const go = () => {
    const first = !S.company;
    if (!foundCompany(inp.value, color)) { sfx('error'); toast(t('co_bad')); return; }
    Modal.close(rec); G.companyOpen = false;
    if (first) announce('🏢', t('co_founded_t', { n: S.company.name }), t('co_founded'));
    renderAll();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const rec = Modal.open({ title: edit ? '🏢 ' + t('co_edit_t') : '🏬 ' + t('co_title'), locked: true,
    body: [edit ? null : h('p', null, t('co_desc')), inp, h('div', { class: 'up-desc', style: 'margin-top:10px' }, t('co_color')), cols, prev].filter(Boolean),
    buttons: [{ label: edit ? t('ok') : '🚀 ' + t('co_found'), keep: true, onClick: go }].concat(edit ? [{ label: t('cancel'), cls: 'cy', onClick: () => { G.companyOpen = false; } }] : []) });
  paint(); draw();
  setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
}

/* =====================================================================
   === UI: clients ===
   ===================================================================== */
const slaTxt = i => 'SLA ' + (lang() === 'fr' ? String(CLIENTS.sla[i].v).replace('.', ',') + ' %' : CLIENTS.sla[i].v + '%');
function fmtMin(min) { return min < 60 ? Math.round(min) + ' min' : min < 1440 ? (min / 60).toFixed(1) + ' h' : t('days_n', { n: +(min / 1440).toFixed(1) }); }
function refreshClients() { if (G.view === 'clients') { const y = $('#view').scrollTop; showView('clients'); $('#view').scrollTop = y; } }
const clSig = () => S.clients.offers.length + ':' + S.clients.list.length + ':' + certCount() + ':' + dcPlaces().reduce((a, p) => a + CERTS.filter(c => certAuditing(c.id, p)).length, 0);
// exigences d'un client, une ligne chacune (v1.6.0)
function clReqLines(c) {
  return [clCerts(c).length ? h('div', { class: 'up-desc' }, '📜 ' + t('cl_req_cert', { c: clCerts(c).map(x => t('cert_' + x)).join(', ') })) : null,
    c.cont ? h('div', { class: 'up-desc' }, '📍 ' + t('cl_req_cont', { c: t('cont_' + c.cont) })) : null,
    c.pra ? h('div', { class: 'up-desc' }, '🔁 ' + t('cl_req_pra')) : null,
    c.st ? h('div', { class: 'up-desc cyan' }, '⭐ ' + t('cl_stage_' + c.st)) : null];
}
function offerCard(o) {
  const seg = segById(o.seg), bl = offerBlocks(o);
  return h('div', { class: 'card', style: 'border-left:3px solid var(--cyan)' },
    upRow(seg.icon, [o.name, h('span', { class: 'lvl' }, t('seg_' + o.seg))], [h('div', { class: 'up-desc' }, [t('cl_vms', { n: o.vms }), slaTxt(o.sla), t('cl_months', { n: o.months })].join(' · ')), h('div', { class: 'up-desc gold' }, '💶 ' + t('pl_month', { v: money(o.rev) })), clReqLines(o), seg.ddos ? h('div', { class: 'up-desc' }, '⚠️ ' + t('cl_ddos')) : null, h('div', { class: 'up-desc dim' }, '⏳ ' + t('cl_expires', { d: Math.max(1, Math.ceil((o.exp - S.gameTime) / TIME.daySec)) })), bl.map(b => h('div', { class: 'up-desc red' }, '✗ ' + b))]),
    h('div', { class: 'btns', style: 'margin-top:8px' },
      h('button', { class: 'btn sm', disabled: bl.length > 0, onclick: () => { if (acceptOffer(o.id)) refreshClients(); } }, '✍️ ' + t('cl_accept')),
      h('button', { class: 'btn sm cy', onclick: () => { declineOffer(o.id); refreshClients(); } }, t('cl_decline'))));
}
function contractCard(c, rows) {
  const seg = segById(c.seg), sla = CLIENTS.sla[c.sla], allowed = (100 - sla.v) / 100 * 30 * 1440;
  const down = h('div', { class: 'up-desc' }), satBar = h('i'), satTxt = h('span', { class: 'lvl' });
  rows.push(() => {
    setText(down, '⏱️ ' + t('cl_down', { a: fmtMin(c.down), b: fmtMin(allowed) })); down.classList.toggle('red', c.down > allowed);
    satBar.style.width = c.sat + '%'; satBar.style.background = c.sat >= 60 ? 'var(--green)' : c.sat >= CLIENTS.quitBelow ? 'var(--gold)' : 'var(--red)';
    setText(satTxt, '😊 ' + Math.round(c.sat) + ' %');
  });
  return h('div', { class: 'card' },
    upRow(seg.icon, [c.name, satTxt], [h('div', { class: 'up-desc' }, [t('seg_' + c.seg), t('cl_vms', { n: c.vms }), slaTxt(c.sla)].join(' · ')), h('div', { class: 'up-desc gold' }, '💶 ' + t('pl_month', { v: money(clientRev(c)) })), down, clReqLines(c), !clientCertOk(c) ? h('div', { class: 'up-desc red' }, '✗ ' + t('cl_req_missing')) : null, h('div', { class: 'up-desc dim' }, t('cl_left', { n: Math.max(0, Math.ceil((c.end - S.gameTime) / MONTH_SEC)) }) + (c.viol ? ' · ' + t('cl_viol', { n: c.viol }) : ''))]),
    h('div', { class: 'bar', style: 'visibility:visible' }, satBar),
    h('div', { class: 'btns', style: 'margin-top:8px' }, h('button', { class: 'btn sm red', onclick: () => confirmBox(t('cl_cancel_q', { n: c.name, v: money(cancelCost(c)) }), () => { if (cancelClient(c)) refreshClients(); }, true) }, t('cl_cancel'))));
}
// Carte d'une certification : le bouton d'audit devient « En cours · x % » (jaune) pendant l'audit,
// puis disparaît ; la carte passe au vert avec un tampon « ACQUIS ». Se met à jour toute seule.
const certState = (id, p) => hasCert(id, p) ? 'held' : certAuditing(id, p) ? 'aud' : 'free';
function certProgress(c, p) {
  const st = pcert(p, c.id); if (!st || !st.auditEnd) return 0;
  const start = st.auditStart != null ? st.auditStart : st.auditEnd - c.days * TIME.daySec;
  return clamp((S.gameTime - start) / (st.auditEnd - start), 0, 1);
}
function certCard(c, rows, p) {
  const card = h('div', { class: 'card cert-card' });
  let state = null, btn = null, reqs = [];
  const build = () => {
    state = certState(c.id, p); reqs = certReqs(c, p);
    const st = pcert(p, c.id), held = state === 'held', aud = state === 'aud';
    btn = held ? null : h('button', { class: 'btn sm' + (aud ? ' cert-run' : ''), disabled: aud, onclick: () => { if (startAudit(c.id, p)) build(); } });
    card.classList.toggle('cert-ok', held);
    card.replaceChildren(...[
      held ? h('div', { class: 'cert-stamp' }, t('cert_stamp')) : null,
      upRow(c.icon, t('cert_' + c.id), [h('div', { class: 'up-desc' }, t('certd_' + c.id)), held ? h('div', { class: 'up-desc green' }, t('cert_held', { d: gameDate(st.next, true), v: money(c.cost * CERT.annual) })) : null, held ? null : h('div', { style: 'margin-top:4px' }, reqs.map(r => h('div', { class: 'up-desc ' + (r.ok ? 'green' : 'red') }, (r.ok ? '✓ ' : '✗ ') + r.txt)))]),
      btn ? h('div', { style: 'margin-top:8px' }, btn) : null].filter(Boolean));
  };
  build();
  rows.push(() => {
    if (certState(c.id, p) !== state) { build(); if (state === 'held') { sfx('milestone'); card.classList.add('cert-new'); } }
    if (!btn) return;
    if (state === 'aud') { setText(btn, '⏳ ' + t('cert_running', { p: Math.floor(certProgress(c, p) * 100) })); btn.style.setProperty('--p', (certProgress(c, p) * 100).toFixed(1) + '%'); }
    else { setText(btn, '🔎 ' + t('cert_audit_btn', { v: money(certCost(c)) })); btn.disabled = !reqs.every(r => r.ok) || S.money < certCost(c); btn.classList.toggle('ready', !btn.disabled); }
  });
  return card;
}
VIEWS.clients = () => {
  if (!clientsOn()) return h('div', null, backBtn(), h('div', { class: 'card soon' }, h('div', { class: 'big' }, '🤝'), h('h3', { class: 'green' }, t('cl_locked_t')), h('p', null, t('cl_locked'))));
  if (!S.flags.clientsIntro && !G.silent) { S.flags.clientsIntro = true; setTimeout(() => Modal.open({ title: '🤝 ' + t('cl_intro_t'), body: [h('p', null, t('cl_intro')), h('p', { class: 'dim' }, t('cl_intro2'))], buttons: [{ label: t('ok') }] }), 60); }
  const rows = [], tab = G.clTab || 'offers';
  const inc = h('b', { class: 'gold' }), vmTxt = h('b'), vmBar = h('i'), sat = h('b'), up = h('b');
  rows.push(() => {
    const vs = vmState(), L = S.clients.list;
    setText(inc, t('pl_month', { v: money(clientsIncomeSec() * MONTH_SEC) }));
    setText(vmTxt, t('cl_vm_use', { u: clientVms(), a: vs.all, f: freeVms() }));
    vmBar.style.width = (vs.all ? Math.min(1, clientVms() / vs.all) * 100 : 0) + '%';
    setText(sat, L.length ? Math.round(L.reduce((a, c) => a + c.sat, 0) / L.length) + ' %' : '—');
    const u = L.length ? (G.clientUp == null ? 1 : G.clientUp) : 1; setText(up, u >= 1 ? '✅ ' + t('cl_up_ok') : '🔴 ' + Math.round(u * 100) + ' %'); up.style.color = u >= 1 ? 'var(--green)' : 'var(--red)';
    const sig = clSig(); if (G.clSig !== sig) { G.clSig = sig; setTimeout(refreshClients, 0); }
  });
  G.clSig = clSig();
  const head = h('div', { class: 'card' },
    h('div', { class: 'row', style: 'gap:10px; margin-bottom:6px' }, companyLogo(40), h('div', { class: 'grow' }, h('b', { style: 'color:' + S.company.color }, S.company.name),
      h('div', { class: 'up-desc' }, t('co_since', { d: gameDate(S.company.since, true) })))),
    h('div', { class: 'kv' }, h('span', null, '💶 ' + t('cl_income')), inc),
    h('div', { class: 'kv' }, h('span', null, '🖥️ ' + t('cl_vm')), vmTxt), h('div', { class: 'bar', style: 'visibility:visible' }, vmBar),
    h('div', { class: 'kv' }, h('span', null, '🏷️ ' + t('cl_count')), h('b', null, S.clients.list.length + ' / ' + clientCap())),
    h('div', { class: 'up-desc dim' }, t('cl_cap_help', { a: CLIENTS.cap.microdc, b: CLIENTS.cap.tier3, c: CLIENTS.cap.hyper }) + ' ' + t('cl_stage_now', { s: t('cl_stage_' + clStage()) })),
    h('div', { class: 'kv' }, h('span', null, '😊 ' + t('cl_sat')), sat),
    h('div', { class: 'kv' }, h('span', null, '📶 ' + t('cl_up')), up),
    vmState().all ? null : h('p', { class: 'up-desc gold' }, '💡 ' + t('cl_no_vm')));
  const tabs = seg([['offers', t('cl_tab_offers') + ' (' + S.clients.offers.length + ')'], ['contracts', t('cl_tab_contracts') + ' (' + S.clients.list.length + ')'], ['certs', t('cl_tab_certs')]], tab, v => { G.clTab = v; sfx('blip'); refreshClients(); });
  let body;
  if (tab === 'offers') {
    const nextD = Math.max(1, Math.ceil(((S.clients.next || 0) - S.gameTime) / TIME.daySec));
    body = S.clients.offers.length ? S.clients.offers.map(offerCard) : [h('div', { class: 'card dim' }, t('cl_no_offer', { d: nextD }))];
    body.push(h('p', { class: 'up-desc', style: 'margin:6px 2px' }, t('cl_offer_help', { n: offersMax() })));
  } else if (tab === 'contracts') {
    body = S.clients.list.length ? S.clients.list.map(c => contractCard(c, rows)) : [h('div', { class: 'card dim' }, t('cl_no_contract'))];
    body.push(h('p', { class: 'up-desc', style: 'margin:6px 2px' }, t('cl_sla_help')));
  } else {
    body = [h('p', { class: 'up-desc', style: 'margin:0 2px 8px' }, t('cert_help'))].concat(dcPlaces().map(p => {
      const held = CERTS.filter(c => hasCert(c.id, p)), aud = CERTS.filter(c => certAuditing(c.id, p));
      return h('div', { class: 'card' }, upRow(placeType(p).icon, placeName(p), [h('div', { class: 'up-desc' }, held.length ? held.map(c => h('span', { class: 'chip', style: 'color:var(--green); border-color:var(--green)' }, c.icon + ' ' + t('cert_' + c.id))) : t('cert_none')), aud.length ? h('div', { class: 'up-desc gold' }, '⏳ ' + aud.map(c => t('cert_' + c.id) + ' ' + Math.floor(certProgress(c, p) * 100) + ' %').join(' · ')) : null]),
        h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn sm cy', onclick: () => { G.opsPlace = p.id; showView('ops'); setTimeout(() => { const e = [...document.querySelectorAll('#view .h2')].find(x => x.textContent.includes('📜')); if (e) e.scrollIntoView({ block: 'start' }); }, 30); } }, '📜 ' + t('cert_manage'))));
    }));
  }
  liveRows(rows);
  return h('div', null, backBtn(), head, h('div', { style: 'margin:10px 0' }, tabs), body);
};

/* === UI: proxmox (fiche d'un nœud) === */
function vmSection(m, live, rebuild) {
  const cap = vmCap(m), btn = h('button', { class: 'btn sm', 'data-tut': 'vm_buy', onclick: () => { if (buyVm(m)) { rebuild(); refreshPlaceSoft(); } } });
  const txt = h('b'), info = h('div', { class: 'up-desc' }), bar = h('div', { class: 'lvbar' });
  for (let k = 0; k < cap; k++) bar.append(h('i'));
  live.push(() => {
    const n = m.vms || 0, full = n >= cap, c = vmCost(m);
    setText(txt, t('vm_count', { n, c: cap })); [...bar.children].forEach((x, k) => x.className = k < n ? 'on' : '');
    setText(btn, full ? t('maxed') : '➕ ' + t('vm_buy', { v: money(c) })); btn.disabled = full || S.money < c;
    setText(info, t('vm_info', { f: Math.round((G.vmFree == null ? 1 : G.vmFree) * 100), v: fmt(PVE.vmFps) }));
  });
  return h('div', { class: 'card', style: 'margin:10px 0' }, headRow('🐧 ' + t('vm_title'), txt), bar, info, h('div', { style: 'margin-top:8px' }, btn));
}

/* =====================================================================
   === UI: incidents ===
   ===================================================================== */
const fmtDays = d => d < 1 ? Math.max(1, Math.round(d * 24)) + ' h' : t('days_n', { n: +d.toFixed(1) });
function incChoiceInfo(inc, ch) {
  const I = incById(inc.type), p = placeById(inc.pl), d = fmtDays(inc.out);
  if (ch === 'pra') { const l = praTarget(p); return { lbl: '🔁 ' + t('inc_c_pra'), desc: t('inc_d_pra', { p: placeName(linkOther(l, p)), m: Math.round(linkRto(l)), c: Math.round(failoverChance(l) * 100) }) + (I.dmg ? ' ' + t('inc_d_dmg_still') : ''), cls: '' }; }
  if (ch === 'pay') return { lbl: '💸 ' + t('inc_c_pay') + ' — ' + money(incPayCost(inc)), desc: I.out[1] > 0 ? t('inc_d_pay', { d: fmtDays(inc.out * INCIDENT.payOut) }) : t('inc_d_pay0'), cls: 'gold', pay: true };
  if (ch === 'throttle') return { lbl: '🐢 ' + t('inc_c_throttle'), desc: t('inc_d_throttle', { d }), cls: 'cy' };
  const parts = [];
  if (I.out[1] > 0) parts.push(t('inc_d_out', { d }));
  if (I.dmg) parts.push(t('inc_d_dmg', { v: Math.round(I.dmg * 100) }));
  if (I.steal) parts.push(t('inc_d_steal'));
  if (I.leak) parts.push(t('inc_d_leak'));
  if (I.part) parts.push(t('inc_d_part'));
  return { lbl: '⏳ ' + t('inc_c_wait'), desc: parts.join(' · '), cls: 'red' };
}
function openIncident() {
  const inc = S.incident; if (!inc || G.incOpen) return;
  const I = incById(inc.type), p = placeById(inc.pl);
  const timer = h('i'), left = h('b', { class: 'red' }), live = [];
  const btns = incidentChoices(inc).map(ch => {
    const info = incChoiceInfo(inc, ch);
    const b = h('button', { class: 'btn inc-ch ' + info.cls, onclick: () => { if (resolveIncident(ch)) { Modal.close(rec); G.incOpen = false; refreshOps(); } } },
      h('b', null, info.lbl), h('small', null, info.desc));
    if (info.pay) live.push(() => { b.disabled = S.money < incPayCost(inc); });
    return b;
  });
  const rec = Modal.open({ cls: 'incident', title: incTitle(I), body: [
    h('div', { class: 'up-desc' }, '📍 ' + placeName(p)), h('p', null, t('inc_' + I.id)),
    h('div', { class: 'row' }, h('span', { class: 'grow up-desc' }, t('inc_timer')), left), h('div', { class: 'bar', style: 'visibility:visible' }, timer),
    h('div', { class: 'inc-choices' }, btns)], buttons: [{ label: t('inc_later'), cls: 'cy', onClick: () => { G.incOpen = false; } }] });
  G.incOpen = true;
  rec.live = () => {
    if (S.incident !== inc) { Modal.close(rec); G.incOpen = false; return; }
    const r = clamp((inc.end - S.gameTime) / (INCIDENT.timerDays * TIME.daySec), 0, 1);
    timer.style.width = r * 100 + '%'; timer.style.background = 'var(--red)';
    setText(left, fmtClock(Math.max(0, inc.end - S.gameTime) / G.speed)); live.forEach(f => f());
  };
  rec.live();
}
// bandeau d'incident en bas de l'écran (au-dessus de la navigation)
function updateIncidentBar() {
  let bar = $('#incbar');
  const inc = S.incident;
  if (!inc || tutOn()) { if (bar) bar.remove(); return; }
  if (!bar) { bar = h('button', { id: 'incbar', onclick: () => openIncident() }); document.body.append(bar); G.incBarKey = null; }
  const I = incById(inc.type), p = placeById(inc.pl);
  setText(bar, incTitle(I) + ' · ' + (p ? placeName(p) : '') + ' · ⏱ ' + fmtClock(Math.max(0, inc.end - S.gameTime) / G.speed) + ' — ' + t('inc_decide'));
  if (G.incSeen !== inc.at && !Modal.count() && !$('.announce') && !G.silent) { G.incSeen = inc.at; openIncident(); }
}

/* === UI: PRA (dans Ops) === */
function openNewLink(p) {
  const others = dcPlaces().filter(q => q !== p && !S.links.some(l => (l.a === p.id && l.b === q.id) || (l.b === p.id && l.a === q.id)));
  const rec = Modal.open({ title: '🔁 ' + t('pra_new_t'), body: [h('p', { class: 'up-desc' }, t('pra_new_desc')),
    others.length ? others.map(q => {
      const km = placeKm(p, q), c = linkCost(p, q), sync = canSync(p, q);
      return h('div', { class: 'card' }, h('div', { class: 'up-name' }, placeType(q).icon + ' ' + placeName(q)),
        h('div', { class: 'up-desc' }, t('pra_km', { k: fmt(km), v: money(c), m: money(PRA.monthlyBase + PRA.monthlyPerKm * km) })),
        h('div', { class: 'btns', style: 'margin-top:6px' },
          sync ? h('button', { class: 'btn sm', disabled: S.money < c, onclick: () => { if (addLink(p.id, q.id, 'sync')) { Modal.close(rec); refreshOps(); } } }, '⚡ ' + t('pra_sync')) : null,
          h('button', { class: 'btn sm cy', disabled: S.money < c, onclick: () => { if (addLink(p.id, q.id, 'async')) { Modal.close(rec); refreshOps(); } } }, '🐢 ' + t('pra_async'))),
        sync ? null : h('div', { class: 'up-desc dim' }, t('pra_too_far', { k: PRA.syncKm })));
    }) : h('div', { class: 'card dim' }, t('pra_no_other'))], buttons: closeBtns() });
}
function praSection(p, rows) {
  if (!isDc(p)) return [];
  const cards = linksOf(p).map(l => {
    const o = linkOther(l, p), st = h('div', { class: 'up-desc' }), drill = h('button', { class: 'btn sm', onclick: () => { if (startDrill(l)) refreshOps(); } });
    rows.push(() => {
      setText(st, (linkTested(l) ? '✅ ' + t('pra_tested', { d: fmtDur((PRA.testedDays * TIME.daySec - (S.gameTime - l.tested)) / G.speed) }) : '⚠️ ' + t('pra_untested')) + ' · ' + t('pra_ok', { c: Math.round(failoverChance(l) * 100) }));
      if (l.drillEnd) { setText(drill, '⏳ ' + t('pra_drilling', { p: Math.floor(clamp(1 - (l.drillEnd - S.gameTime) / (PRA.drillDays * TIME.daySec), 0, 1) * 100) })); drill.disabled = true; drill.classList.add('cert-run'); drill.style.setProperty('--p', clamp(1 - (l.drillEnd - S.gameTime) / (PRA.drillDays * TIME.daySec), 0, 1) * 100 + '%'); }
      else { setText(drill, '🎯 ' + t('pra_drill', { v: money(drillCost()) })); drill.disabled = S.money < drillCost(); drill.classList.remove('cert-run'); }
    });
    return h('div', { class: 'card', style: 'border-left:3px solid var(--mag)' },
      h('div', { class: 'up-name' }, '🔗 ' + placeName(o), h('span', { class: 'lvl' }, t('pra_mode_' + l.mode))),
      h('div', { class: 'up-desc' }, t('pra_rpo_rto', { rpo: l.mode === 'sync' ? '0' : '≈15 min', rto: Math.round(linkRto(l)) + ' min', k: fmt(placeKm(p, o)), m: money(linkMonthly(l)) })), st,
      h('div', { class: 'btns', style: 'margin-top:8px' }, drill,
        h('button', { class: 'btn sm red', onclick: () => confirmBox(t('pra_remove_q', { p: placeName(o) }), () => { removeLink(l); refreshOps(); }, true) }, '✕')));
  });
  return [h('div', { class: 'h2' }, '🔁 ' + t('pra_title')), h('p', { class: 'up-desc', style: 'margin:0 2px 8px' }, t('pra_help')), cards,
    h('button', { class: 'btn', style: 'width:100%; margin-bottom:10px', disabled: dcPlaces().length < 2, onclick: () => openNewLink(p) }, '➕ ' + (dcPlaces().length < 2 ? t('pra_need_two') : t('pra_add')))];
}
function powerSection(p, rows) {
  const lv = powerLvl(p), nx = POWER[lv + 1];
  const btn = nx ? h('button', { class: 'btn sm', onclick: () => { if (upgradePower(p)) refreshOps(); } }) : null;
  rows.push(() => { if (btn) { const c = powerCost(p); setText(btn, money(c)); btn.disabled = S.money < c; btn.classList.toggle('ready', !btn.disabled); } });
  return [h('div', { class: 'h2' }, '🔋 ' + t('pw_title')),
    secCard('🔋', t('pw_' + POWER[lv].id) + (POWER[lv].monthly ? ' · ' + t('pl_month', { v: money(POWER[lv].monthly * opsScale(p)) }) : ''),
      nx ? t('ops_upgrade_to', { x: t('pw_' + nx.id) }) + ' : ' + t('pwd_' + nx.id) : t('sec_dist_max'), btn)];
}

/* =====================================================================
   === UI: succès ===
   ===================================================================== */
function achToast(a) {
  const box = $('#toasts'); if (!box) return;
  sfx('milestone'); vib(FX.vibBuy);
  const e = h('div', { class: 'toast ach' }, h('span', { class: 'ach-ic' }, a.icon), h('div', null, h('small', null, '🏆 ' + t('ach_unlocked')), h('b', null, t('ach_' + a.id + '_t'))));
  box.append(e); while (box.childElementCount > 3) box.firstChild.remove();
  setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 320); }, 3600);
}
VIEWS.achievements = () => {
  const n = achCount(), cats = ACH_CATS.map(c => {
    const list = ACHIEVEMENTS.filter(a => a.cat === c); if (!list.length) return null;
    return [h('div', { class: 'h2' }, t('achc_' + c) + ' · ' + list.filter(a => S.ach[a.id]).length + '/' + list.length),
      h('div', { class: 'ach-grid' }, list.map(a => {
        const got = !!S.ach[a.id], hide = a.secret && !got;
        return h('div', { class: 'ach-card' + (got ? ' got' : '') }, h('div', { class: 'ach-ic' }, hide ? '❔' : a.icon),
          h('div', { class: 'grow' }, h('b', null, hide ? '???' : t('ach_' + a.id + '_t')), h('div', { class: 'up-desc' }, hide ? t('ach_secret') : t('ach_' + a.id + '_d'))));
      }))];
  });
  return h('div', null, backBtn(), h('div', { class: 'card' }, headRow('🏆 ' + t('ach_total', { n, m: ACHIEVEMENTS.length }), h('b', { class: 'gold' }, '+' + Math.round(n * ACH.bonus * 100) + ' %')),
    h('div', { class: 'bar', style: 'visibility:visible' }, h('i', { style: 'width:' + (n / ACHIEVEMENTS.length * 100) + '%' })), h('p', { class: 'up-desc' }, t('ach_help', { v: Math.round(ACH.bonus * 100) }))), cats);
};

/* === UI: easter eggs === */
function eggShow(k, m) {
  // une animation à la fois : la suivante attend que la précédente soit fermée
  if (document.getElementById('rootshell')) { setTimeout(() => eggShow(k, m), 700); return; }
  sfx('root'); vib(FX.vibCrit);
  const el = h('div', { id: 'rootshell', class: 'egg-' + k, onclick: () => el.remove() });
  document.body.append(el);
  const lines = (k === 'founder' ? t('egg_founder_lines', { h: m.host }) + '\n' + cowsay(t('egg_founder_cow')) : t('egg_' + k + '_lines', { h: m.host })).split('\n');
  lines.forEach((l, i) => setTimeout(() => { el.textContent += l + '\n'; }, 120 * i));
  particles(innerWidth / 2, innerHeight / 2, FX.critParticles * 2, ['#ffd447', '#ffa53d', '#fff6c2']);
  setTimeout(() => el.remove(), 120 * lines.length + 3200);
}
// Konami : clavier (↑↑↓↓←→←→BA) ou balayages sur l'écran tactile (↑↑↓↓←→←→ puis 2 taps)
(() => {
  const buf = [];
  const push = k => { buf.push(k); if (buf.length > KONAMI.length) buf.shift(); if (buf.join() === KONAMI.join()) { buf.length = 0; konamiWin(); } };
  const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', b: 'b', B: 'b', a: 'a', A: 'a' };
  document.addEventListener('keydown', e => { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = keys[e.key]; if (k) push(k); else buf.length = 0; });
  let x0 = 0, y0 = 0, t0 = 0, taps = 0;
  document.addEventListener('touchstart', e => { const p = e.changedTouches[0]; x0 = p.clientX; y0 = p.clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener('touchend', e => {
    const p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0, d = Math.hypot(dx, dy);
    if (Date.now() - t0 > 800) return;
    if (d > 50) { taps = 0; push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); }
    else if (d < 12 && buf.length >= 8) push(taps++ % 2 ? 'a' : 'b');
  }, { passive: true });
})();

/* === UI: paquet doré === */
function spawnGolden(force) {
  if ($('#gold') && !force) return;
  const el = h('button', { class: 'gold-pk', id: force && $('#gold') ? null : 'gold', 'aria-label': t('gold_aria') }, '✦');
  const y0 = 120 + Math.random() * (innerHeight - 320), dir = Math.random() < 0.5 ? 1 : -1;
  el.style.top = y0 + 'px'; el.style.left = (dir > 0 ? -60 : innerWidth + 10) + 'px';
  el.style.setProperty('--dx', (dir * (innerWidth + 80)) + 'px'); el.style.setProperty('--dy', ((Math.random() - 0.5) * 160) + 'px');
  el.style.animationDuration = GOLD.lifeSec + 's';
  el.addEventListener('animationend', () => el.remove());
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const r = el.getBoundingClientRect(); el.remove();
    const msg = goldReward(); sfx('crit'); vib(FX.vibCrit); particles(r.left + r.width / 2, r.top + r.height / 2, FX.critParticles, ['#ffd447', '#fff6c2', '#ffa53d']);
    floatText(r.left, r.top, '✨', 'crit'); toast('✨ ' + msg); });
  document.body.append(el);
}
function updateGolden(now) {
  if (G.goldNext == null) G.goldNext = now + (GOLD.minSec + Math.random() * (GOLD.maxSec - GOLD.minSec)) * 1000;
  if (now < G.goldNext) return;
  if (tutOn() || G.storm || Modal.count() || document.hidden || !S.machines.length) { G.goldNext = now + 5000; return; }
  G.goldNext = now + (GOLD.minSec + Math.random() * (GOLD.maxSec - GOLD.minSec)) * 1000;
  spawnGolden();
}
function updateBuff() {
  let el = $('#buff');
  if (!G.buff || performance.now() >= G.buff.until) { if (el) el.remove(); return; }
  if (!el) { el = h('div', { id: 'buff' }); document.body.append(el); }
  setText(el, (G.buff.id === 'frenzy' ? '💸 ' : '🖱️ ') + '×' + GOLD.mult + ' · ' + Math.ceil((G.buff.until - performance.now()) / 1000) + ' s');
}

/* === UI: fil d'actu === */
function newsItems() {
  const gen = t('news_gen').split('|'), ctx = [];
  const co = S.company ? S.company.name : t('news_you');
  if (S.machines.length) ctx.push(t('news_fleet', { n: S.machines.length, c: co }));
  if (curEra() >= 3) ctx.push(t('news_ransom'));
  if (S.company) ctx.push(t('news_company', { c: co }));
  const leg = S.cves.find(c => c.legend && c.status === 'open'); if (leg) ctx.push(t('news_legend', { n: t('legend_' + leg.legend) }));
  if (S.clients.list.length) ctx.push(t('news_clients', { c: co, n: S.clients.list.length }));
  if (certCount()) ctx.push(t('news_cert', { c: co }));
  if (S.places.some(p => p.type === 'hyper')) ctx.push(t('news_hyper', { c: co }));
  if (eggMachine('proxy')) ctx.push(t('news_proxy'));
  if (eggMachine('founder')) ctx.push(t('news_founder'));
  if (eggMachine('pve')) ctx.push(t('news_pve'));
  if (S.gameTime - (S.sec.lastSuccess || 0) < 2 * TIME.daySec && S.sec.lastSuccess) ctx.push(t('news_breach', { c: co }));
  const pool = ctx.concat(gen.sort(() => Math.random() - 0.5)).slice(0, NEWS.count);
  return pool.sort(() => Math.random() - 0.5);
}
function newsTicker() {
  const txt = newsItems().join('   ◆   ');
  const sp = h('span', { class: 'ticker-t' }, txt);
  sp.style.animationDuration = Math.max(20, txt.length * NEWS.secPerChar) + 's';
  return h('div', { class: 'ticker' }, h('b', { class: 'ticker-l' }, '📰'), h('div', { class: 'ticker-w' }, sp));
}

/* === UI: mini-tutos contextuels (première ouverture d'un onglet) === */
const TIPS = ['shop', 'security', 'ops', 'vulnwatch', 'energy', 'team', 'place', 'achievements', 'stats', 'pra'];
function tipOnce(key) {
  if (!TIPS.includes(key) || S.flags.tips[key] || tutOn() || G.silent) return;
  setTimeout(() => { if (Modal.count() || S.flags.tips[key]) return; S.flags.tips[key] = true; Save.soon(); Modal.open({ title: '💡 ' + t('tip_' + key + '_t'), body: h('p', null, t('tip_' + key)), buttons: [{ label: t('ok') }] }); }, 80);
}

/* =====================================================================
   === UI: objectif final ===
   ===================================================================== */
VIEWS.endgame = () => {
  const reqs = endgameReqs(), ok = reqs.every(r => r.ok), done = S.storm.done;
  return h('div', null, backBtn(),
    h('div', { class: 'card end-card' + (done ? ' won' : '') }, h('div', { class: 'big' }, done ? '🏆' : '🌐'), h('h3', { class: 'green' }, t('end_title')), h('p', null, t(done ? 'end_won' : 'end_intro'))),
    h('div', { class: 'h2' }, t('end_reqs')),
    reqs.map(r => h('div', { class: 'card', style: 'border-left:3px solid ' + (r.ok ? 'var(--green)' : 'var(--red)') },
      h('div', { class: 'up-name' }, (r.ok ? '✅ ' : '⬜ ') + r.txt), r.sub ? h('div', { class: 'up-desc' }, r.sub) : null)),
    armorCard(),
    done ? h('div', { class: 'btns', style: 'flex-direction:column' }, h('button', { class: 'btn', onclick: () => showVictory() }, '🎬 ' + t('end_replay')), rebirthBtn())
      : h('button', { class: 'btn big-btn' + (ok ? ' ready' : ''), disabled: !ok, onclick: () => confirmBox(t('storm_q'), () => startStorm()) }, '🌪️ ' + t('storm_start')),
    S.stats.stormLost ? h('p', { class: 'up-desc' }, '💥 ' + t('storm_lost_n', { n: S.stats.stormLost })) : null,
    legacyPts() ? h('p', { class: 'up-desc', style: 'margin-top:12px' }, '♻️ ' + t('ngp_have', { n: legacyPts(), p: Math.round(LEGACY.prod * legacyPts() * 100) })) : null);
};

// Renaissance avec validation (victoire et mode infini, v1.3.0)
function rebirthBtn(before) {
  const gain = legacyGain();
  return h('button', { class: 'btn gold', onclick: () => confirmBox(t('ngp_q', { n: gain, p: Math.round(LEGACY.prod * (legacyPts() + gain) * 100) }), () => { if (before) before(); newGamePlus(); }, true) },
    '♻️ ' + t('ngp_btn', { n: gain }));
}
function armorCard() {
  const A = stormArmor();
  return h('div', { class: 'card' }, headRow('🧱 ' + t('storm_armor_t'), h('b', { class: A.armor >= 3 ? 'green' : A.armor >= 2.2 ? 'gold' : 'red' }, '×' + A.armor.toFixed(2))),
    h('div', { class: 'up-desc' }, t('storm_armor_d', { d: Math.round(A.avg * 100), c: Math.round(A.certs * CERTS.length), n: CERTS.length })));
}
/* === UI: La Grande Tempête === */
function startStorm(admin) {
  if (G.storm) return;
  Modal.closeAll();
  const g = geoView('world'), wrap = h('div', { class: 'storm-map', style: '--ar:' + g.W / g.H }), svg = geoSvgBare('world');
  const layer = h('div', { class: 'storm-layer' }); wrap.append(svg, layer);
  const phase = h('div', { class: 'storm-phase' }), timer = h('b'), shBar = h('i'), shTxt = h('b'), cnt = h('div', { class: 'storm-cnt' });
  const el = h('div', { id: 'storm' }, h('div', { class: 'storm-head' }, h('div', { class: 'storm-t' }, '🌪️ ' + t('storm_title')), phase,
    h('div', { class: 'row' }, h('span', { class: 'grow' }, '🛡️ ' + t('storm_shield')), shTxt, h('span', null, ' · ⏱ '), timer), h('div', { class: 'bar storm-bar', style: 'visibility:visible' }, shBar)),
    wrap, cnt, h('p', { class: 'storm-hint' }, t('storm_hint')));
  document.body.append(el);
  // cibles : les campus (sinon tous les lieux)
  const targets = (S.places.filter(p => p.type === 'hyper').length ? S.places.filter(p => p.type === 'hyper') : S.places).map(p => regionById(p.region)).filter(Boolean);
  for (const r of targets) { const [x, y] = g.f(r.lon, r.lat); svg.append(sv('circle', { cx: x, cy: y, r: 5, class: 'storm-pin' })); }
  const A = stormArmor(), snap = stormSnapshot();
  el.querySelector('.storm-phase').after(h('div', { class: 'storm-armor' }, '🧱 ' + t('storm_armor', { a: A.armor.toFixed(2) })));
  G.storm = { snap, armor: A.armor, t0: performance.now(), shield: 100, blocked: 0, tapped: 0, hit: 0, auto: Math.min(STORM.autoMax, A.avg), el, layer, wrap, g, targets, phase, timer, shBar, shTxt, cnt, acc: 0, last: performance.now(), admin };
  sfx('alarm'); vib(FX.vibCrit); shake();
}
// fond de carte en points : terres (land) et zones mises en avant (hl)
function geoBase(g, attrs, land, hl, cls) {
  const svg = sv('svg', Object.assign({ viewBox: `0 0 ${g.W} ${g.H}` }, attrs)), dot = { 'stroke-width': g.r, 'stroke-linecap': 'round' };
  if (cls) dot.class = cls;
  svg.append(sv('path', Object.assign({ d: g.land, stroke: land }, dot)));
  if (g.hl) svg.append(sv('path', Object.assign({ d: g.hl, stroke: hl }, dot)));
  return svg;
}
const geoSvgBare = key => geoBase(geoView(key), { class: 'storm-svg' }, '#1a3d2e', '#1a3d2e', 'storm-land');
function stormSpawn(st) {
  if (st.layer.childElementCount >= STORM.maxPackets) return;
  // position de la carte dans son cadre : les paquets visent les vrais points des campus
  const R = st.wrap.getBoundingClientRect(), V = st.wrap.querySelector('svg').getBoundingClientRect();
  const sx = V.width / st.g.W, sy = V.height / st.g.H, ox = V.left - R.left, oy = V.top - R.top;
  const tgt = st.targets[Math.floor(Math.random() * st.targets.length)], [tx, ty] = st.g.f(tgt.lon, tgt.lat);
  const side = Math.floor(Math.random() * 4), x0 = side === 0 ? -20 : side === 1 ? R.width + 20 : Math.random() * R.width, y0 = side === 2 ? -20 : side === 3 ? R.height + 20 : Math.random() * R.height;
  const kind = Math.random() < (performance.now() - st.t0 > 90000 ? 0.35 : 0.1) ? 'big' : '';
  const p = h('button', { class: 'storm-pk ' + kind, 'aria-label': 'packet' }, kind ? '☠' : '');
  const dur = STORM.flySec[0] + Math.random() * (STORM.flySec[1] - STORM.flySec[0]);
  p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
  st.layer.append(p);
  requestAnimationFrame(() => { p.style.transition = `transform ${dur}s linear`; p.style.transform = `translate(${ox + tx * sx - x0}px, ${oy + ty * sy - y0}px)`; });
  const zap = Math.random() < st.auto;
  const kill = (how) => {
    if (!p.isConnected) return; const r = p.getBoundingClientRect(); p.remove();
    if (how === 'hit') { st.hit++; st.shield = Math.max(0, st.shield - STORM.dmg * (kind ? 2 : 1) / st.armor / (hasSkill('rootworld') ? 2 : 1)); shake(); particles(r.left, r.top, 6, ['#ff4d5e', '#ff3df0']); }
    else { st.blocked++; if (how === 'tap') { st.tapped++; st.shield = Math.min(100, st.shield + STORM.heal); sfx('crit'); particles(r.left + 8, r.top + 8, 10, ['#39ff88', '#22e6ff', '#ffd447']); }
      else particles(r.left + 6, r.top + 6, 5, ['#22e6ff', '#39ff88']); }
  };
  p.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); kill('tap'); });
  p.addEventListener('transitionend', () => kill('hit'));
  if (zap) setTimeout(() => kill('auto'), dur * (0.35 + Math.random() * 0.45) * 1000);
}
function updateStorm(now) {
  const st = G.storm; if (!st) return;
  const el = (now - st.t0) / 1000, left = Math.max(0, STORM.durSec - el);
  const ph = STORM.phases.filter(x => el >= x[0]).length - 1, rate = STORM.phases[ph][1];
  setText(st.phase, t('storm_ph' + ph)); setText(st.timer, fmtClock(left)); setText(st.shTxt, Math.round(st.shield) + ' %');
  st.shBar.style.width = st.shield + '%'; st.shBar.style.background = st.shield > 60 ? 'var(--green)' : st.shield > 35 ? 'var(--gold)' : 'var(--red)';
  setText(st.cnt, t('storm_cnt', { b: fmt(st.blocked), tp: fmt(st.tapped), h: fmt(st.hit) }));
  st.acc += (now - st.last) / 1000 * rate; st.last = now;
  while (st.acc >= 1 && left > 1) { st.acc--; stormSpawn(st); }
  if (st.shield <= 0) loseStorm(st, el);
  else if (left <= 0) endStorm(st);
}
function endStorm(st) {
  G.storm = null; st.el.remove();
  if (!S.storm.done) { S.skills.pts += SKILLS.perWin; G.skillGain = SKILLS.perWin; }
  S.storm = { done: true, at: S.gameTime, shield: Math.round(st.shield), blocked: st.blocked, tapped: st.tapped };
  S.stats.attacks.blocked += st.blocked;
  unlockAch('storm'); Save.now(); showVictory();
}
// Défaite (v1.3.0) : la partie revient tout de suite à la sauvegarde d'avant la tempête, puis cinématique
function loseStorm(st, elapsed) {
  G.storm = null; st.layer.replaceChildren();
  const stats = { b: st.blocked, h: st.hit, tp: st.tapped, s: Math.round(elapsed) };
  stormRestore(st.snap); applySettings(); renderAll();
  st.el.remove(); showDefeat(stats);
}
function showDefeat(x) {
  const svg = geoSvgBare('world'); svg.classList.add('win-map', 'lose-map');
  const g = geoView('world');
  for (const p of S.places) { const r = regionById(p.region); if (!r) continue; const [cx, cy] = g.f(r.lon, r.lat); svg.append(sv('circle', { cx, cy, r: 6, class: 'lose-pin' })); }
  const term = h('pre', { class: 'term lose-term' });
  const lines = t('lose_lines', { b: fmt(x.b), h: fmt(x.h), s: fmtDur(x.s), d: gameDate(S.gameTime) }).split('\n');
  const back = h('button', { class: 'btn big-btn', style: 'opacity:0; transition:opacity .6s', onclick: () => { el.remove(); showView('endgame'); toast('↩️ ' + t('lose_back_toast')); } }, '↩️ ' + t('lose_back'));
  const el = h('div', { id: 'defeat' }, svg, h('div', { class: 'win-box' },
    h('div', { class: 'lose-t', 'data-text': t('lose_title') }, t('lose_title')), h('p', { class: 'win-msg' }, t('lose_msg')), term,
    h('div', { class: 'win-stats' }, [['storm_lost_time', fmtDur(x.s)], ['win_blocked', fmt(x.b)], ['storm_lost_hits', fmt(x.h)], ['win_tapped', fmt(x.tp)]].map(([k, v]) => kvRow(t(k), v))),
    h('div', { class: 'btns', style: 'margin-top:14px' }, back)));
  document.body.append(el);
  sfx('alarm'); vib(FX.vibCrit); shake();
  let i = 0; const type = () => { if (!el.isConnected) return; if (i < lines.length) { term.textContent += (i ? '\n' : '') + lines[i++]; sfx(i === lines.length ? 'root' : 'click'); setTimeout(type, 650); } else back.style.opacity = 1; };
  setTimeout(type, 900);
}
// Entreprise Jul-IT : petite annonce quand le nom est donné (le bonus est dans globalFpsMul et billEstimate)
function companyEggCheck(tries) {
  if (!companyEgg() || S.flags.julit || G.silent) return;
  if (tutOn() || Modal.count() || $('.announce') || G.storm || $('#victory') || verCmp(S.settings.seenVer || APP_VERSION, APP_VERSION) < 0) { if ((tries || 0) < 40) setTimeout(() => companyEggCheck((tries || 0) + 1), 3000); return; }
  S.flags.julit = true; Save.soon(); companyEggShow();
}
function companyEggShow() {
  announce('🛡️', t('julit_t'), t('julit_d'));
  particles(innerWidth / 2, innerHeight / 3, FX.critParticles, [COMPANY_EGG.color, '#ffffff', '#ff8a9a']);
}
// cinématique de victoire, récapitulatif, crédits, puis : continuer ou Renaissance
function showVictory() {
  const svg = geoSvgBare('world'); svg.classList.add('win-map');
  const co = S.company ? S.company.name : t('news_you'), stats = [
    ['st_play', fmtDur(S.playTime)], ['st_clicks', fmt(S.clicks)], ['win_blocked', fmt(S.stats.attacks.blocked)], ['win_storm', (S.storm.shield || 0) + ' %'],
    ['win_tapped', fmt(S.storm.tapped || 0)], ['st_machines', fmt(S.machines.length)], ['st_clients', S.clients.list.length + ' / ' + (S.stats.clients || 0)],
    ['st_ach', achCount() + ' / ' + ACHIEVEMENTS.length], ['st_total', money(S.totalMoney)]];
  const skillLine = G.skillGain ? h('p', { class: 'gold', style: 'font-weight:800' }, '🌳 ' + t('sk_won', { n: G.skillGain })) : null; G.skillGain = 0;
  const credits = h('div', { class: 'credits' }, h('div', { class: 'cr-in' }, t('credits').split('\n').map(l => h('div', null, l))));
  const gain = legacyGain();
  const julit = companyEgg() ? h('div', { class: 'julit-win' }, h('span', { class: 'jw-sh' }, '🛡️'), h('div', null, h('b', null, S.company.name), h('small', null, t('julit_win')))) : null;
  const el = h('div', { id: 'victory' }, svg,
    h('div', { class: 'win-box' }, h('div', { class: 'win-t' }, '🏆 ' + t('win_title')), h('p', { class: 'win-msg' }, t('win_msg', { c: co })), julit, skillLine,
      h('div', { class: 'win-stats' }, stats.map(([k, v]) => kvRow(t(k), v))), credits,
      h('div', { class: 'btns', style: 'flex-direction:column; margin-top:14px' },
        h('button', { class: 'btn', onclick: () => confirmBox(t('win_continue_q'), () => { el.remove(); G.fireworks = false; showView('map'); }) }, '♾️ ' + t('win_continue')),
        rebirthBtn(() => { el.remove(); G.fireworks = false; }))));
  document.body.append(el);
  sfx('root'); vib(FX.vibCrit);
  G.fireworks = true;
  const boom = () => { if (!G.fireworks || !el.isConnected) return; particles(40 + Math.random() * (innerWidth - 80), 60 + Math.random() * innerHeight * 0.4, 26, julit && Math.random() < 0.4 ? [COMPANY_EGG.color, '#ffffff', '#ff8a9a'] : ['#ffd447', '#ff3df0', '#22e6ff', '#39ff88', '#ffa53d']); sfx('crit'); setTimeout(boom, 450 + Math.random() * 500); };
  setTimeout(boom, 300);
}

/* === UI: arbre de compétences === */
function skillNode(k, rows) {
  const own = hasSkill(k.id), open = skillOpen(k);
  const btn = own ? null : h('button', { class: 'btn sm', onclick: () => confirmBox(t('sk_confirm', { s: t('sk_' + k.id), n: k.cost }), () => { if (learnSkill(k.id)) refreshKeep('skills'); }) });
  if (btn) rows.push(() => { setText(btn, open ? t('sk_learn', { n: k.cost }) : '🔒 ' + t('sk_cost', { n: k.cost })); btn.disabled = !open || S.skills.pts < k.cost; btn.classList.toggle('ready', !btn.disabled); });
  return h('div', { class: 'card sk-node' + (own ? ' own' : open ? ' open' : ' locked') },
    upRow(k.icon, [t('sk_' + k.id), own ? h('span', { class: 'lvl green' }, '✓') : null], [h('div', { class: 'up-desc' }, t('skd_' + k.id)), !own && !open ? h('div', { class: 'up-desc dim' }, k.br === 'final' ? t('sk_need_final', { n: SKILLS.finalNeed }) : t('sk_need', { s: t('sk_' + skillPrev(k).id) })) : null]),
    btn ? h('div', { style: 'margin-top:8px' }, btn) : null);
}
VIEWS.skills = () => {
  const rows = [], pts = h('b', { class: 'gold' });
  rows.push(() => setText(pts, t('sk_pts', { n: S.skills.pts })));
  const out = h('div', null, backBtn(),
    h('div', { class: 'card' }, headRow('🌳 ' + t('view_skills'), pts), h('p', { class: 'up-desc' }, t('sk_help', { n: SKILLS.perWin }))),
    SKILL_BRANCHES.map(br => [h('div', { class: 'h2' }, t('skb_' + br) + ' · ' + skillsOfBranch(br).filter(k => hasSkill(k.id)).length + '/' + skillsOfBranch(br).length),
      h('div', { class: 'sk-branch' }, skillsOfBranch(br).map(k => skillNode(k, rows)))]),
    h('div', { class: 'h2' }, '⭐ ' + t('skb_final')), skillNode(skillById('rootworld'), rows));
  liveRows(rows);
  return out;
};

/* === UI: aide === */
const HELP = ['goal', 'money', 'machines', 'places', 'bills', 'security', 'cve', 'ops', 'team', 'coffee', 'clients', 'certs', 'incidents', 'shell', 'fun', 'end', 'save'];
VIEWS.help = () => h('div', null, backBtn(), h('div', { class: 'card' }, h('p', null, t('help_intro'))),
  HELP.map(k => h('details', { class: 'card help' }, h('summary', null, t('help_' + k + '_t')), h('p', null, t('help_' + k)))));
