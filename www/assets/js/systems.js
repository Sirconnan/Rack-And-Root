// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// systems.js — mécaniques : sécurité, CVE, équipe, clients, certifications, incidents, succès, fin du jeu, ops
'use strict';

/* =====================================================================
   === SYSTEM: security (défenses, attaques, réputation) ===
   ===================================================================== */
const secItem = id => SEC_ITEMS.find(x => x.id === id);
const hasSec = id => !!S.sec.items[id];
const hasRs = id => !!S.sec.research[id];
const rsNode = id => RESEARCH.find(x => x.id === id);
const debianCur = () => DEBIAN[S.sec.debian || 0];
function curEra() { const n = S.places.reduce((a, p) => Math.max(a, SECURITY.eraByPlace[p.type] || 1), 1); return n; }
// Inflation de la sécurité (v1.3.0) : nombre d'achats de sécurité déjà faits
const secBought = () => SEC_ITEMS.reduce((a, it) => a + (hasSec(it.id) ? 1 : 0), 0) + S.sec.fw.reduce((a, L) => a + (L || 0), 0) + (S.sec.debian || 0);
const secPrice = base => Math.ceil(base * Math.pow(SEC_COST.growth, secBought()));
const secItemCost = it => secPrice(it.cost);
const debCost = d => secPrice(d.cost);
function fwCost(slot, level) { return secPrice(FIREWALL.levels[level].cost * Math.pow(FIREWALL.slotGrowth, slot)); }
// Sources de défense : [valeur, libellé] par vecteur
function defenseParts(cat) {
  const parts = [];
  const fwMul = 1 + STAFF.netengFw * staffPower('neteng');
  S.sec.fw.forEach(L => { if (L) { const lv = FIREWALL.levels[L - 1]; if (lv.def[cat]) parts.push([Math.min(0.95, lv.def[cat] * fwMul), t('fw_' + lv.id)]); } });
  for (const it of SEC_ITEMS) if (hasSec(it.id) && it.def && it.def[cat]) parts.push([it.def[cat], t('sec_' + it.id)]);
  for (const r of RESEARCH) if (hasRs(r.id) && r.def && r.def[cat]) parts.push([r.def[cat], t('rs_' + r.id)]);
  const deb = debianCur(); if (deb.all) parts.push([deb.all, 'Debian ' + deb.v]);
  if (cat === 'ddos' && eggMachine('proxy')) parts.push([EGGS.proxy.ddos, t('egg_proxy_name')]);
  return parts;
}
function computeDefense() {
  const def = {};
  for (const c of DEF_CATS) {
    let rem = 1, top = null, best = 0;
    for (const [v, k] of defenseParts(c)) { rem *= 1 - v; if (v > best) { best = v; top = k; } }
    def[c] = { d: Math.min(SECURITY.maxDefense, 1 - rem), top };
  }
  G.def = def;
  let det = 0; for (const it of SEC_ITEMS) if (hasSec(it.id) && it.detect) det += it.detect;
  det += STAFF.socDetect * staffPower('soc');
  G.detect = Math.min(SECURITY.detectMax, det);
}
function secMonthly() { return SEC_ITEMS.reduce((a, it) => a + (hasSec(it.id) && it.monthly ? it.monthly : 0), 0); }
function repMul() { const [a, b] = SECURITY.repArpu; return a + (b - a) * clamp(S.sec.rep, 0, 100) / 100; }
function tiMul() { return RESEARCH.reduce((m, r) => m * (hasRs(r.id) && r.tiMul ? r.tiMul : 1), 1); }
function tiAdd() { return RESEARCH.reduce((a, r) => a + (hasRs(r.id) && r.tiAdd ? r.tiAdd : 0), 0); }
// après un changement qui touche les factures (et la défense)
function billChanged() { G.bill = billEstimate(); Save.soon(); }
function defChanged() { computeDefense(); billChanged(); }
function buySec(id) {
  const it = secItem(id);
  const c = it && secItemCost(it);
  if (!it || hasSec(id) || (it.req && !hasSec(it.req)) || secPrevMissing(it) || S.money < c) { sfx('error'); return false; }
  S.money -= c; S.sec.items[id] = true;
  sfx('upgrade'); vib(FX.vibBuy); if (!G.silent) toast(t('toast_bought', { name: t('sec_' + id) }));
  defChanged(); return true;
}
function buyFirewall(slot) {
  const L = S.sec.fw[slot] || 0;
  if (L >= FIREWALL.levels.length) return false;
  const c = fwCost(slot, L);
  if (!pay(c)) return false;
  S.sec.fw[slot] = L + 1;
  sfx('upgrade'); vib(FX.vibBuy); defChanged(); return true;
}
function distUpgrade() {
  const nx = DEBIAN[(S.sec.debian || 0) + 1];
  if (!nx || S.money < debCost(nx)) { sfx('error'); return false; }
  S.money -= debCost(nx); S.sec.debian = (S.sec.debian || 0) + 1;
  sfx('evolve'); if (!G.silent) toast(t('sec_dist_done', { v: debName(nx) })); defChanged(); return true;
}
const debName = d => d.v + ' « ' + d.code + ' »';
function buyResearch(id) {
  const r = rsNode(id);
  if (!r || hasRs(id) || (r.req && !hasRs(r.req)) || S.ti < r.cost) { sfx('error'); return false; }
  S.ti -= r.cost; S.sec.research[id] = true;
  sfx('upgrade'); if (!G.silent) toast(t('toast_bought', { name: t('rs_' + id) })); defChanged(); return true;
}
// --- attaques ---
const installedMachines = () => S.machines.filter(m => m.place && !inTransit(m));
function attackSizeFactor() {
  const n = installedMachines().length;
  return 1 + SECURITY.sizeLog * Math.log10(1 + n) + SECURITY.followersLog * Math.log10(1 + S.followers / 1000);
}
const isDown = m => !!m.downUntil && S.gameTime < m.downUntil;
function machineVulnFactor(m, cat) {
  let f = 1;
  for (const c of S.cves) {
    if (c.status !== 'open' || c.done[m.id] || !usesPkg(m, c)) continue;
    if (PACKAGES[c.pkg].cat !== cat && !(cat === 'zeroday' && c.zeroday)) continue;
    f += c.cvss / 10 * CVE.risk[cveState(c)] * (c.mitig ? CVE.mitigMul : 1) * Math.max(STAFF.pentestRiskMin, 1 - STAFF.pentestRisk * staffPower('pentester'));
  }
  return Math.min(CVE.vulnMax, f);
}
function pickTarget() {
  const ms = installedMachines(); if (!ms.length) return null;
  const w = ms.map(m => 1 + (S.cves.some(c => c.status === 'open' && cveState(c) === 'exploited' && !c.done[m.id] && usesPkg(m, c)) ? CVE.exploitTargetBoost : 0));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ms.length; i++) { r -= w[i]; if (r <= 0) return ms[i]; }
  return ms[ms.length - 1];
}
function successChance(A, m) {
  const p = m && placeById(m.place);
  let d = G.def[A.cat] ? G.def[A.cat].d : 0;
  if (A.cat === 'phys') d = p ? physDef(p) : S.places.reduce((a, x) => a + physDef(x), 0) / S.places.length;
  const debt = p ? 1 + OPS.debtAttack * (p.tech || 0) / 100 : 1;
  return Math.min(0.95, SECURITY.success[A.sev] * (1 - d) * (m ? machineVulnFactor(m, A.cat) : 1) * debt * (hasSkill('zerotrust') ? skillVal('zerotrust') : 1));
}
function launchAttacks(dt) {
  if (!installedMachines().length || G.storm) return;
  const era = curEra(), f = attackSizeFactor();
  let done = 0;
  for (const A of ATTACKS) {
    if (A.era > era) continue;
    const gaming = A.cat === 'ddos' ? S.clients.list.filter(c => segById(c.seg).ddos).length : 0;
    const exp = A.rate / 60 * f * dt * (1 + CLIENTS.gamingDdos * gaming);
    let n = Math.floor(exp) + (Math.random() < exp % 1 ? 1 : 0);
    while (n-- > 0 && done++ < SECURITY.maxPerTick) resolveAttack(A);
  }
}
function resolveAttack(A, forced) {
  const m = pickTarget(); if (!m) return null;
  const ps = G.godmode ? 0 : successChance(A, m), r = Math.random();
  const out = forced || (r < ps ? 'success' : r < ps * (1 + SECURITY.partial) ? 'partial' : 'blocked');
  const det = G.detect || 0, p = placeById(m.place);
  const e = { at: S.gameTime, a: A.id, host: m.host, pl: p ? p.id : null, o: out, by: null, v: 0 };
  S.stats.attacks[out]++; S.stats.attackTypes[A.id] = (S.stats.attackTypes[A.id] || 0) + 1;
  G.atkHist.push({ t: performance.now(), o: out });
  if (out === 'blocked') {
    const gain = (SECURITY.tiPerSev * A.sev + tiAdd()) * tiMul() * (hasSkill('intel') ? skillVal('intel') : 1);
    S.ti += gain; e.by = (G.def[A.cat] && G.def[A.cat].top) || '—';
  } else if (out === 'partial') {
    downMachine(m, SECURITY.partialDays * (1 - det), 'partial');
  } else {
    const k = (1 - det) * (A.ransom ? SECURITY.ransomMul : 1);
    const loss = Math.min(Math.max(0, S.money) * SECURITY.moneyCap, A.sev * A.sev * SECURITY.moneySec * Math.max(1, totalIncomeSec()) * k);
    S.money -= loss; e.v = loss;
    S.followers *= 1 - SECURITY.followersPct * A.sev * (1 - det);
    S.sec.rep = Math.max(0, S.sec.rep - A.sev * SECURITY.repLoss);
    S.sec.lastSuccess = S.gameTime;
    const saved = A.ransom && p && ransomRestore(p);
    if (saved) { S.money += loss * (1 - OPS.restoredLoss); e.v = loss * OPS.restoredLoss; for (const x of machinesIn(p.id)) downMachine(x, OPS.restoreDays, 'ransom'); }
    else if (A.ransom && p) { for (const x of machinesIn(p.id)) downMachine(x, SECURITY.ransomDays * (1 - det), 'ransom'); }
    else downMachine(m, SECURITY.downDays[A.sev] * (1 - det), 'attack');
    if (isPve(m) && A.sev >= 3 && CLIENTS.leakCats.includes(A.cat)) clientsBreach(A, m);
    if (A.sev >= 4 && p) certBreach(p);
    if (!G.silent) {
      if (saved) toast(t('bk_saved', { p: placeName(p), d: t('days_n', { n: OPS.restoreDays }) }));
      else if (A.ransom && p) toast(t('atk_ransom', { place: placeName(p), d: t('days_n', { n: +(SECURITY.ransomDays * (1 - det)).toFixed(1) }) }));
      else if (A.sev >= 2) toast(t('atk_toast', { a: t('atk_' + A.id), host: m.host, v: money(loss) }));
      if (A.sev >= 4) { sfx('alarm'); shake(); vib(FX.vibCrit); }
    }
  }
  S.sec.log.unshift(e); if (S.sec.log.length > SECURITY.logMax) S.sec.log.length = SECURITY.logMax;
  if (p) mapAttackFx(p.id, out);
  return e;
}
function downMachine(m, days, why) {
  if (days <= 0) return;
  const until = S.gameTime + days * TIME.daySec;
  if (isPve(m) && !isDown(m)) pveNodeDown(m, why);
  if (!m.downUntil || m.downUntil < until) { m.downUntil = until; m.downWhy = why; }
}
function threatLevel() {
  const era = curEra(); let w = 0, s = 0;
  for (const A of ATTACKS) if (A.era <= era) { w += A.rate; s += A.rate * successChance(A, null); }
  let avg = w ? s / w : 0;
  if (S.cves.some(c => c.status === 'open' && cveState(c) === 'exploited' && cveAffected(c).length)) avg += 0.08;
  return SECURITY.threat.filter(x => avg >= x).length;
}
function attacksPerMin() { const now = performance.now(); G.atkHist = G.atkHist.filter(x => now - x.t < SECURITY.dashBuckets * SECURITY.dashBucketS * 1000); return G.atkHist.filter(x => now - x.t < SECURITY.rateWindowS * 1000).length; }
function sampleUptime() {
  const ms = S.machines.filter(m => m.place); if (!ms.length) return;
  const up = ms.filter(m => machineFps(m) > 0 || TIERS[m.tier].fps === 0).length;
  G.uptime.push(up / ms.length); if (G.uptime.length > SECURITY.uptimeWindowS * 10) G.uptime.shift();
}

/* =====================================================================
   === SYSTEM: CVE ===
   ===================================================================== */
const machinePkgs = m => BASE_PKGS.concat(TIER_PKGS[m.tier] || []);
const usesPkg = (m, c) => machinePkgs(m).includes(c.pkg);   // la machine embarque le paquet touché par la CVE
const fleetPkgs = () => { const s = new Set(); for (const m of S.machines) machinePkgs(m).forEach(x => s.add(x)); return s; };
const cveState = c => S.gameTime >= c.exploitAt ? 'exploited' : S.gameTime >= c.pocAt ? 'poc' : 'pub';
const cveSev = c => c.cvss >= 9 ? 'critical' : c.cvss >= 7 ? 'high' : c.cvss >= 4 ? 'medium' : 'low';
const cveFixAvail = c => S.gameTime >= c.fixAt;
const cveKnown = c => hasSec('debsecan') || c.scanned;
function cveAffected(c) { return S.machines.filter(m => !c.done[m.id] && usesPkg(m, c)); }
// « me concerne » : le paquet touche (ou a touché) au moins une de nos machines, corrigée ou non
const cveMine = c => (!!c.hit && !c.credit) || cveAffected(c).length > 0 || S.machines.some(m => c.done[m.id] && usesPkg(m, c));
const rnd = (a, b) => a + Math.random() * (b - a);
function pkgVer(pkg, n) { return PACKAGES[pkg].ver.replace('{d}', debianCur().v).replace('{n}', n); }
function newCveId() { const y = TIME.startYear + Math.floor(S.gameTime / MONTH_SEC / TIME.yearMonths); let id; do { id = 'CVE-' + y + '-' + String(10000 + Math.floor(Math.random() * 89999)); } while (S.cves.some(c => c.id === id)); return id; }
function publishCve(opt) {
  opt = opt || {};
  const mine = [...fleetPkgs()];
  const pkg = opt.pkg || (mine.length && Math.random() < CVE.mineShare ? mine[Math.floor(Math.random() * mine.length)] : Object.keys(PACKAGES)[Math.floor(Math.random() * Object.keys(PACKAGES).length)]);
  const kinds = PKG_KINDS[pkg], kind = opt.kind || kinds[Math.floor(Math.random() * kinds.length)];
  const [lo, hi] = CVE_KINDS[kind];
  const cvss = opt.cvss || Math.round(rnd(lo, hi) * 10) / 10;
  const now = S.gameTime, day = TIME.daySec;
  const zero = !opt.legend && !opt.credit && opt.zero !== false && Math.random() < CVE.zeroDayChance;
  const rev = 2 + Math.floor(Math.random() * 12);
  const c = { id: newCveId(), pkg, kind, cvss, vec: ['privesc'].includes(kind) ? 'local' : 'net', pub: now,
    pocAt: now + (opt.legend ? CVE.legendPocDays : rnd(...CVE.pocDays)) * day,
    exploitAt: now + (opt.legend ? CVE.legendExploitDays : rnd(...CVE.pocDays) + rnd(...CVE.exploitDays)) * day,
    fixAt: zero ? now + rnd(...CVE.zeroFixDays) * day : now, zeroday: zero,
    vulnVer: pkgVer(pkg, rev), fixVer: pkgVer(pkg, rev + 1), status: 'open', done: {}, mitig: false, sched: false,
    scanned: false, scanAt: 0, legend: opt.legend || null, credit: !!opt.credit, notified: false };
  S.cves.unshift(c);
  c.hit = cveAffected(c).length > 0;
  if (opt.credit) { c.hit = true; for (const m of S.machines) c.done[m.id] = true; closeCve(c); }
  else if (!G.silent && cveKnown(c) && cveAffected(c).length) {
    if (!opt.legend) toast(t('cve_new_toast', { sev: t('sev_' + cveSev(c)), id: c.id, pkg }));
    if (cveSev(c) === 'critical') S.vulnAlert = true;
  }
  trimCves();
  return c;
}
function trimCves() {
  const closed = S.cves.filter(c => c.status !== 'open');
  if (S.cves.length > CVE.maxKept && closed.length) { const drop = new Set(closed.slice(-(S.cves.length - CVE.maxKept)).map(c => c.id)); S.cves = S.cves.filter(c => !drop.has(c.id)); }
}
function closeCve(c) {
  if (c.status !== 'open') return;
  c.status = c.hit ? 'patched' : 'na'; c.closedAt = S.gameTime;
  if (!c.hit) return;
  S.stats.cvePatched++; S.stats.patchDelaySum += c.closedAt - c.pub;
  if (c.legend) S.stats.legendsSurvived = (S.stats.legendsSurvived || 0) + 1;
}
const patchBase = () => Math.max(CVE.patchMin, CVE.patchIncomeSec * Math.max(0, totalIncomeSec()));
const patchUnit = () => Math.ceil(patchBase() * Math.pow(CVE.patchGrowth, S.patchN || 0) * (hasSkill('patch') ? skillVal('patch') : 1));
// Coût pour patcher une partie des machines touchées : part du coût d'un patch complet
const patchCostFor = (c, list) => Math.ceil(patchUnit() * list.length / Math.max(1, cveAffected(c).length));
const mitigCost = c => (PACKAGES[c.pkg].cat === 'web' && hasSec('waf')) ? 0 : Math.ceil(patchBase() * CVE.mitigShare);
function patchMachines(c, list, half, auto) {
  if (!cveFixAvail(c) || !cveKnown(c)) return false;
  const cost = patchCostFor(c, list), share = list.length / Math.max(1, cveAffected(c).length);
  if (S.money < cost) { if (!auto) sfx('error'); return false; }
  S.money -= cost; S.patchN = (S.patchN || 0) + share;
  const pk = PACKAGES[c.pkg];
  for (const m of list) {
    c.done[m.id] = true;
    if (!m.place) continue;
    if (pk.reboot && !(pk.kernel && hasRs('livepatch'))) downMachine(m, CVE.rebootDays * (half ? 0.5 : 1), 'reboot');
    if (!hasRs('preprod') && Math.random() < CVE.regression) { downMachine(m, CVE.regressionDays * dctechDownMul(), 'regression'); if (!G.silent && !auto) toast(t('cve_regression', { host: m.host })); }
  }
  if (!cveAffected(c).length) closeCve(c);
  if (!G.silent && list.length) toast(auto ? t('cve_auto', { id: c.id }) : t('cve_patched_toast', { id: c.id, n: list.length }));
  sfx('install'); Save.soon();
  return true;
}
function mitigateCve(c) {
  const cost = mitigCost(c);
  if (!pay(cost, !c.mitig)) return false;
  c.mitig = true; sfx('upgrade'); Save.soon(); return true;
}
// nouvelles machines : paquets à jour pour les CVE déjà corrigeables
function freshInstall(m) { for (const c of S.cves) if (c.status === 'open' && cveFixAvail(c)) c.done[m.id] = true; }
function checkDays() {
  const d = Math.floor(S.gameTime / TIME.daySec);
  if (S.dayIndex == null) S.dayIndex = d;
  let guard = 0;
  while (S.dayIndex < d && guard++ < 400) { S.dayIndex++; onNewDay(); }
  if (S.dayIndex < d) S.dayIndex = d;
}
function onNewDay() {
  coffeeDay();
  S.sec.rep = Math.min(100, S.sec.rep + SECURITY.repRegenPerDay);
  opsDay(); clientsDay(); certsDay(); incidentsDay(); endgameDay();
  if (!S.machines.length) return;
  if (Math.random() < 1 / CVE.meanDays) publishCve();
  // CVE légendaires
  const era = curEra();
  for (const L of LEGENDS) if (!S.legends[L.id] && era >= L.era && fleetPkgs().has(L.pkg) && Math.random() < CVE.legendChancePerDay) {
    S.legends[L.id] = true;
    const c = publishCve({ pkg: L.pkg, kind: L.kind, cvss: L.cvss, legend: L.id });
    if (!G.silent) legendAlert(c);
  }
  // découvertes de l'équipe (red team, bug bounty)
  const disc = RESEARCH.reduce((a, r) => a + (hasRs(r.id) && r.discover ? r.discover : 0), 0);
  if ((disc && Math.random() < CVE.discoverPerDay * disc) || Math.random() < STAFF.pentestDiscover * staffPower('pentester')) {
    const c = publishCve({ credit: true }); S.sec.rep = Math.min(100, S.sec.rep + 2); S.ti += 30;
    if (!G.silent) toast(t('cve_discovered', { id: c.id }));
  }
  for (const c of S.cves) {
    if (c.status !== 'open') continue;
    if (c.scanAt && !c.scanned && S.gameTime >= c.scanAt) c.scanned = true;
    const aff = cveAffected(c);
    if (!aff.length) { if (cveFixAvail(c)) closeCve(c); continue; }
    c.hit = true;
    const st = cveState(c);
    if (st === 'exploited' && !c.notified && !G.silent) { c.notified = true; toast(t('cve_exploited_toast', { id: c.id })); if (cveKnown(c)) S.vulnAlert = true; }
    const ageFix = (S.gameTime - c.fixAt) / TIME.daySec;
    if (c.sched && cveFixAvail(c)) { if (patchMachines(c, aff, true, true)) c.sched = false; continue; }
    const auto = (hasRs('ansible') && ageFix >= CVE.autoAllDays) || (hasSec('unattended') && c.cvss < 7 && ageFix >= CVE.autoLowDays);
    if (auto && cveFixAvail(c)) patchMachines(c, aff, false, true);
  }
}
function legendAlert(c) {
  sfx('alarm'); vib(FX.vibCrit); shake();
  Modal.open({ cls: 'alert', title: t('legend_title'), body: [h('div', { class: 'an-ic' }, '☠️'), h('h3', null, t('legend_' + c.legend)),
    h('p', null, t('legend_desc', { name: t('legend_' + c.legend), pkg: c.pkg, d: t('days_n', { n: CVE.legendExploitDays }) }))],
    buttons: [{ label: '🐞 ' + t('legend_go'), onClick: () => { showView('vulnwatch'); openCve(c.id); } }, { label: t('close'), cls: 'cy' }] });
}

/* =====================================================================
   === SYSTEM: team ===
   ===================================================================== */
const roleById = id => ROLES.find(r => r.id === id);
const staffOf = role => S.staff.filter(x => x.role === role);
// En grève (plus de café), l'équipe reste embauchée et payée mais ne travaille plus : workers() est vide.
const teamStrike = () => !!(S.coffee && S.coffee.strike);
const workers = role => teamStrike() ? [] : staffOf(role);
const staffPower = role => workers(role).reduce((a, x) => a + STAFF.levels[x.lvl].mul, 0);
const staffSalary = x => roleById(x.role).salary * STAFF.levels[x.lvl].sal;
const salaryTotal = () => S.staff.reduce((a, x) => a + staffSalary(x), 0);
const hireCost = r => r.salary * STAFF.hireMonths;
const trainCost = x => x.lvl + 1 < STAFF.levels.length ? roleById(x.role).salary * STAFF.levels[x.lvl + 1].sal * STAFF.trainMonths : 0;
function hire(roleId) {
  const r = roleById(roleId);
  if (!r || staffOf(roleId).length >= r.max || S.money < hireCost(r)) { sfx('error'); return null; }
  S.money -= hireCost(r);
  const used = new Set(S.staff.map(x => x.name));
  const free = FIRST_NAMES.filter(n => !used.has(n));
  const x = { id: S.nextStaffId++, role: roleId, lvl: 0, name: (free.length ? free : FIRST_NAMES)[Math.floor(Math.random() * (free.length || FIRST_NAMES.length))] };
  S.staff.push(x); sfx('install'); if (!G.silent) toast(t('team_hired', { n: x.name, r: t('role_' + roleId) }));
  defChanged(); return x;
}
function train(x) { const c = trainCost(x); if (!pay(c, !!c)) return false; x.lvl++; sfx('upgrade'); defChanged(); return true; }
function fire(x) { S.staff.splice(S.staff.indexOf(x), 1); defChanged(); }

/* =====================================================================
   === SYSTEM: entreprise ===
   ===================================================================== */
const hasCompany = () => !!S.company;
function companyInitials(name) {
  const w = String(name || '').trim().split(/[\s\-_.&]+/).filter(Boolean);
  if (!w.length) return '??';
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
}
const companySlug = () => S.company ? (S.company.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20) || 'corp') : 'homelab';
function foundCompany(name, color) {
  name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, COMPANY.nameMax);
  if (!name) return false;
  const wasEgg = companyEgg();
  S.company = { name, color: COMPANY.colors.includes(color) ? color : COMPANY.colors[0], since: (S.company && S.company.since) || S.gameTime };
  if (companyEgg() !== wasEgg) { computeProd(); billChanged(); if (companyEgg() && !G.silent) setTimeout(() => companyEggCheck(0), 600); }
  if (S.clients.next == null) S.clients.next = S.gameTime + CLIENTS.firstDays * TIME.daySec;
  Save.soon(); return true;
}

/* =====================================================================
   === SYSTEM: proxmox ===
   ===================================================================== */
const isPve = m => TIERS[m.tier].id === 'pve';
const hasUp = id => lvl(id) > 0;
const pveNodes = () => S.machines.filter(m => isPve(m) && m.place);
const vmCap = m => PVE.vmMax + (hasUp('corosync') ? PVE.clusterVm + PVE.clusterVmLvl * (lvl('corosync') - 1) : 0) + (m && isEgg(m, 'pve') ? EGGS.pve.vm : 0);
// Ceph et HA renforcés par niveau (v1.5.0)
const cephFpsMul = () => hasUp('ceph') ? PVE.cephFps + PVE.cephFpsLvl * (lvl('ceph') - 1) : 1;
const cephBreakMul = () => hasUp('ceph') ? PVE.cephBreak * Math.pow(PVE.cephBreakLvl, lvl('ceph') - 1) : 1;
const haRestart = () => PVE.haRestartMin * Math.pow(PVE.haRestartLvl, Math.max(0, lvl('pveha') - 1));
const vmCost = m => Math.ceil(PVE.vmBase * Math.pow(PVE.vmGrowth, m.vms || 0));
function buyVm(m) {
  if (!isPve(m) || (m.vms || 0) >= vmCap(m)) return false;
  const c = vmCost(m); if (!pay(c)) return false;
  m.vms = (m.vms || 0) + 1; m.spent = (m.spent || 0) + c;
  sfx('install'); machinesChanged(); return true;
}
// VM en lot d'un lieu (v1.3.0) : toutes les VM encore possibles sur ses nœuds Proxmox, les moins chères d'abord
const canHostPve = p => PLACE_TYPES[p.type].maxTier >= TIERS.findIndex(x => x.id === 'pve');
function vmBulkPlan(pid) {
  const steps = [];
  for (const m of machinesIn(pid)) if (isPve(m)) for (let v = m.vms || 0; v < vmCap(m); v++) steps.push({ m, v, c: Math.ceil(PVE.vmBase * Math.pow(PVE.vmGrowth, v)) });
  steps.sort((a, b) => a.c - b.c);
  let n = 0, cost = 0; while (n < steps.length && cost + steps[n].c <= S.money) cost += steps[n++].c;
  return { steps, n, cost, left: steps.length, next: steps.length ? steps[0].c : 0 };
}
function vmBulkBuy(pid) {
  const plan = vmBulkPlan(pid); let n = 0, cost = 0;
  for (let i = 0; i < plan.n; i++) {
    const { m, v, c } = plan.steps[i];
    if ((m.vms || 0) !== v || !(S.money >= c)) break;
    S.money -= c; m.vms = v + 1; m.spent = (m.spent || 0) + c; n++; cost += c;
  }
  if (!n) { sfx('error'); return null; }
  sfx('install'); machinesChanged(); return { n, cost };
}
// État du parc de VM : all = VM installées (lieux allumés) · up = VM disponibles pour les clients · used = VM louées
function vmState() {
  let all = 0, up = 0;
  for (const m of S.machines) {
    if (!isPve(m) || !m.place) continue;
    const p = placeById(m.place); if (!p || p.off) continue;
    const n = m.vms || 0; all += n;
    if (nodeUpForClients(m)) up += n;
  }
  return { all, up, used: Math.min(all, clientVms()) };
}
// cluster : pendant un redémarrage planifié (patch), les VM migrent à chaud ; attaque partielle = dégradé mais en ligne
const nodeUpForClients = m => !inTransit(m) && (!isDown(m) || m.downWhy === 'partial' || m.downWhy === 'failover' || (m.downWhy === 'reboot' && hasUp('corosync')));
// Placement des VM clients : on remplit les nœuds dans l'ordre (VM non placées = client en panne).
// Un client qui exige une certification ne va que dans les datacenters qui l'ont ; ces clients sont placés en premier.
// Exigences d'un client (v1.6.0) : certifications (toutes), localisation (continent), PRA (le datacenter a un lien PRA)
const clCerts = c => c.certs || (c.cert ? [c.cert] : []);
const clHasReq = c => clCerts(c).length > 0 || !!c.cont || !!c.pra;
const placeOkFor = (p, c) => !!p && clCerts(c).every(x => hasCert(x, p)) && (!c.cont || placeCont(p) === c.cont) && (!c.pra || linksOf(p).length > 0);
const certOkNode = (m, req) => !req || (typeof req === 'string' ? hasCert(req, placeById(m.place)) : placeOkFor(placeById(m.place), req));
// Le placement ne dépend que des nœuds (VM, lieu), des clients et des exigences des lieux : on le garde tant que rien de tout ça
// ne change (appelé des dizaines de fois par jour de jeu ; le calcul hors ligne passait 1/2 de son temps ici).
function placeSig() {
  let k = S.clients.list.length + ':' + (S.clients.nextId || 0) + ':' + S.links.length + ':';
  for (const m of S.machines) if (m.place && isPve(m)) k += m.id + '.' + m.place + '.' + (m.vms || 0) + ',';
  for (const p of S.places) { k += p.id + (p.off ? 'x' : ''); if (p.certs) for (const c in p.certs) if (p.certs[c].ok) k += c[0] + c.length; }
  return k;
}
function placeClientVms() {
  const sig = placeSig(), hit = G.pcv;
  if (hit && hit.sig === sig && hit.list === S.clients.list) return { ...hit.map, nodes: hit.map.nodes.map(nd => ({ m: nd.m, free: nd.free })) };
  const map = placeClientVmsRaw(); G.pcv = { sig, list: S.clients.list, map: { ...map, nodes: map.nodes.map(nd => ({ m: nd.m, free: nd.free })) } };
  return map;
}
function placeClientVmsRaw() {
  const nodes = S.machines.filter(m => isPve(m) && m.place && !(placeById(m.place) || {}).off).map(m => ({ m, free: m.vms || 0 })), map = {};
  // les clients les plus exigeants sont placés en premier
  const nReq = c => clCerts(c).length + (c.cont ? 1 : 0) + (c.pra ? 1 : 0);
  const order = S.clients.list.slice().sort((a, b) => nReq(b) - nReq(a));
  for (const c of order) {
    let need = c.vms; const parts = [], ok = {};
    for (const nd of nodes) {
      if (!need) break;
      const pid = nd.m.place; if (ok[pid] == null) ok[pid] = !clHasReq(c) || placeOkFor(placeById(pid), c);
      if (!ok[pid]) continue;
      const k = Math.min(need, nd.free); if (k > 0) { parts.push([nd.m, k]); nd.free -= k; need -= k; }
    }
    map[c.id] = parts;
  }
  map.nodes = nodes;
  return map;
}
const clientVms = () => S.clients.list.reduce((a, c) => a + c.vms, 0);
// VM libres, éventuellement seulement là où un client pourrait aller (req : certification seule, ou offre/contrat complet)
const freeVms = req => placeClientVms().nodes.reduce((a, nd) => a + (certOkNode(nd.m, req) ? nd.free : 0), 0);
const clientHosted = (c, map) => ((map || placeClientVms())[c.id] || []).reduce((a, x) => a + x[1], 0);
const clientCertOk = (c, map) => !clHasReq(c) || clientHosted(c, map) >= c.vms;
// Nombre de clients max : selon les datacenters possédés
const clientCap = () => S.places.reduce((a, p) => a + (CLIENTS.cap[p.type] || 0), 0);
// Étape des clients : selon le plus grand datacenter possédé (0 micro-DC, 1 Tier III, 2 hyperscale)
const clStage = () => S.places.some(p => p.type === 'hyper') ? 2 : S.places.some(p => p.type === 'tier3') ? 1 : 0;

/* =====================================================================
   === SYSTEM: clients ===
   ===================================================================== */
const clientsOn = () => hasCompany();
const segById = id => SEGMENTS.find(s => s.id === id);
const certById = id => CERTS.find(c => c.id === id);
// p = datacenter ; sans p : au moins un datacenter a la certification
const pcert = (p, id) => p && p.certs && p.certs[id];
const hasCert = (id, p) => p ? !!(pcert(p, id) && pcert(p, id).ok) : dcPlaces().some(q => hasCert(id, q));
const salesPow = () => Math.min(CLIENTS.salesMax * 2, staffPower('sales'));
const certRevMul = p => CERTS.reduce((m, c) => m * (p && hasCert(c.id, p) && c.revMul ? c.revMul : 1), 1);
// bonus des certifications du datacenter qui héberge la plus grande partie du client
function clientRev(c) {
  const parts = (G.vmMap || {})[c.id] || []; let best = null;
  for (const x of parts) if (!best || x[1] > best[1]) best = x;
  return c.rev * certRevMul(best && placeById(best[0].place)) * (hasSkill('salesman') ? skillVal('salesman') : 1);
}
const clientsIncomeSec = () => S.clients.list.reduce((a, c) => a + clientRev(c), 0) / MONTH_SEC;
// Revenu total (followers + clients) : base des coûts qui suivent la taille de l'entreprise (patchs, réparations, incidents, PRA, pertes)
const totalIncomeSec = () => incomePerSec() + clientsIncomeSec();
const offersMax = () => CLIENTS.offersMax + Math.floor(salesPow()) + (hasSkill('network') ? skillVal('network') : 0);
function vmQuote() { return Math.max(CLIENTS.vmRevMin, CLIENTS.vmRevSec * S.followers * arpu()); }
function clientName(seg) {
  const P = CLIENT_NAMES.pre, X = CLIENT_NAMES.suf[seg], used = new Set(S.clients.list.concat(S.clients.offers).map(c => c.name));
  for (let k = 0; k < 20; k++) { const n = P[Math.floor(Math.random() * P.length)] + X[Math.floor(Math.random() * X.length)]; if (!used.has(n)) return n; }
  return P[0] + X[0] + ' ' + S.clients.nextId;
}
// Prix mensuel d'un client selon les règles actuelles (signature et renouvellement)
function clientQuote(c) {
  const st = CLIENTS.stages[c.st || 0] || CLIENTS.stages[0];
  return c.vms * vmQuote() * segById(c.seg).mul * CLIENTS.sla[c.sla].mul * (clCerts(c).length ? CLIENTS.certBonus * Math.pow(CLIENTS.certExtra, clCerts(c).length - 1) : 1) * st.mul
    * (c.cont ? CLIENTS.contBonus : 1) * (c.pra ? CLIENTS.praBonus : 1) * (1 + CLIENTS.salesRev * salesPow());
}
function newOffer(opt) {
  opt = opt || {};
  // étape de l'offre : surtout celle de ton plus grand datacenter, mais des clients plus petits continuent d'arriver
  const stI = opt.st != null ? opt.st : (() => { const top = clStage(), w = CLIENTS.stageMix[top]; let r = Math.random(); for (let k = w.length - 1; k >= 0; k--) { if ((r -= w[k]) < 0) return k; } return top; })(), st = CLIENTS.stages[stI];
  let seg = opt.seg && segById(opt.seg);
  if (!seg) {
    // les segments qui exigent une certification qu'on n'a pas sont moins fréquents
    const ws = SEGMENTS.map(s => s.w * (s.cert && !hasCert(s.cert) ? 0.5 : 1)), tot = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot; seg = SEGMENTS.find((_, i) => (r -= ws[i]) < 0) || SEGMENTS[0];
  }
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  // taille : la fourchette de l'étape, tirée vers le haut pour les gros segments (banque, public…)
  const vms = opt.vms || Math.max(st.vms[0], Math.min(st.vms[1], Math.round(st.vms[0] + (st.vms[1] - st.vms[0]) * (seg.size * 0.6 + Math.random() * 0.4))));
  const sla = opt.sla != null ? opt.sla : ri(clamp(seg.sla[0], st.sla[0], st.sla[1]), clamp(seg.sla[1], st.sla[0], st.sla[1]));
  // certifications : celle du segment, puis des certifications en plus selon l'étape
  let certs;
  if (opt.cert !== undefined) certs = opt.cert ? [opt.cert] : [];
  else {
    certs = seg.cert && Math.random() < seg.certChance ? [seg.cert] : [];
    const want = ri(st.certs[0], st.certs[1]), pool = CLIENTS.extraCerts.filter(x => !certs.includes(x));
    while (certs.length < want && pool.length) certs.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    certs = certs.slice(0, Math.max(st.certs[1], 1));
  }
  // une offre qu'aucun de tes datacenters ne pourrait jamais servir (certification jamais obtenue) laisse souvent la place à un client plus petit
  if (opt.st == null && !opt.again && stI > 0 && certs.some(x => !hasCert(x)) && Math.random() < 0.6) return newOffer(Object.assign({}, opt, { st: stI - 1, again: true }));
  const pra = opt.pra != null ? !!opt.pra : Math.random() < st.pra;
  // localisation : le plus souvent un continent où on a déjà un datacenter, parfois un autre (il faudra s'y installer)
  let cont = opt.cont !== undefined ? opt.cont : null;
  if (opt.cont === undefined && Math.random() < st.cont) {
    const mine = [...new Set(dcPlaces().map(placeCont).filter(Boolean))];
    cont = mine.length && Math.random() < 0.7 ? mine[Math.floor(Math.random() * mine.length)] : ENDGAME.conts[Math.floor(Math.random() * ENDGAME.conts.length)];
  }
  const o = { id: S.clients.nextId++, seg: seg.id, name: opt.name || clientName(seg.id), vms, sla, cert: certs[0] || null, certs, st: stI, pra, cont,
    months: opt.months || ri(CLIENTS.months[0], CLIENTS.months[1]), exp: S.gameTime + ri(CLIENTS.offerLife[0], CLIENTS.offerLife[1]) * TIME.daySec };
  if (!o.pra) delete o.pra; if (!o.cont) delete o.cont;
  o.rev = Math.round(clientQuote(o) * (1 + (Math.random() * 2 - 1) * CLIENTS.revJitter));
  S.clients.offers.push(o);
  return o;
}
// pourquoi une offre ne peut pas être acceptée (liste vide = ok)
function offerBlocks(o) {
  const b = [];
  if (S.clients.list.length >= clientCap()) b.push(t('cl_cap_full', { n: clientCap() }));
  const miss = clCerts(o).filter(x => !hasCert(x));
  if (miss.length) b.push(t('cl_need_cert', { c: miss.map(x => t('cert_' + x)).join(', ') }));
  else if (o.cont && !dcPlaces().some(p => placeOkFor(p, o))) b.push(t('cl_need_cont', { c: t('cont_' + o.cont) }));
  else if (o.pra && !dcPlaces().some(p => placeOkFor(p, o))) b.push(t('cl_need_pra_dc'));
  else { const f = freeVms(clHasReq(o) ? o : null); if (f < o.vms) b.push(clHasReq(o) ? t('cl_need_vm_req', { n: o.vms - f }) : t('cl_need_vm', { n: o.vms - f })); }
  if (CLIENTS.sla[o.sla].ha && !hasUp('pveha')) b.push(t('cl_need_ha'));
  if (CLIENTS.sla[o.sla].ha && !S.links.length) b.push(t('cl_need_pra'));
  return b;
}
function acceptOffer(id) {
  const o = S.clients.offers.find(x => x.id === id); if (!o || offerBlocks(o).length) { sfx('error'); return null; }
  S.clients.offers.splice(S.clients.offers.indexOf(o), 1);
  const c = Object.assign({}, o, { start: S.gameTime, end: S.gameTime + o.months * MONTH_SEC, sat: CLIENTS.satStart, down: 0, viol: 0 });
  delete c.exp;
  S.clients.list.push(c); S.stats.clients = (S.stats.clients || 0) + 1;
  sfx('milestone'); vib(FX.vibCrit);
  if (!G.silent) toast(t('cl_signed', { n: c.name, v: money(clientRev(c)) }));
  machinesChanged(); return c;
}
function declineOffer(id) { const i = S.clients.offers.findIndex(x => x.id === id); if (i >= 0) S.clients.offers.splice(i, 1); Save.soon(); }
const cancelCost = c => Math.ceil(clientRev(c) * CLIENTS.cancelMonths);
function cancelClient(c) {
  const k = cancelCost(c); if (!pay(k)) return false;
  S.clients.list.splice(S.clients.list.indexOf(c), 1); S.clients.lost = (S.clients.lost || 0) + 1;
  machinesChanged(); return true;
}
function loseClient(c, why) {
  const i = S.clients.list.indexOf(c); if (i < 0) return;
  S.clients.list.splice(i, 1); S.clients.lost = (S.clients.lost || 0) + 1;
  if (!G.silent) toast(t('cl_lost_' + why, { n: c.name }));
  computeProd();
}
// Disponibilité vue par les clients, appelée à chaque tick
function clientsTick(dt) {
  const L = S.clients.list; if (!L.length) { G.clientUp = 1; return; }
  let tot = 0, downV = 0;
  if (hasUp('pveha')) {
    // HA : les VM d'un nœud tombé redémarrent ailleurs tant qu'il reste de la capacité
    const st = vmState(), need = clientVms(), f = need ? Math.max(0, 1 - st.up / need) : 0;
    for (const c of L) { c.down += f * CLIENTS.minPerSec * dt; tot += c.vms; downV += f * c.vms; }
  } else {
    const map = placeClientVms();
    for (const c of L) {
      const parts = map[c.id] || [], hosted = parts.reduce((a, x) => a + x[1], 0);
      const off = c.vms - hosted + parts.reduce((a, x) => a + (nodeUpForClients(x[0]) ? 0 : x[1]), 0), f = off / c.vms;
      c.down += f * CLIENTS.minPerSec * dt; tot += c.vms; downV += off;
    }
  }
  G.clientUp = tot ? 1 - downV / tot : 1;
}
// Un nœud tombe : avec la HA, ses VM redémarrent ailleurs (quelques minutes d'interruption)
function pveNodeDown(m, why) {
  if (why === 'reboot' || why === 'partial' || why === 'failover' || !S.clients.list.length || !hasUp('pveha')) return;
  const map = placeClientVms();
  for (const c of S.clients.list) if ((map[c.id] || []).some(x => x[0] === m)) c.down += haRestart();
}
// Attaque réussie sur un nœud qui héberge des clients : fuite de données
function clientsBreach(A, node) {
  if (!S.clients.list.length) return;
  const k = workers('dpo').length ? CLIENTS.dpoLeak : 1, map = placeClientVms();
  const hit = S.clients.list.filter(c => !node || (map[c.id] || []).some(x => x[0] === node)); if (!hit.length) return;
  for (const c of hit) c.sat = Math.max(0, c.sat - (CLIENTS.satLeak + (segById(c.seg).sens ? CLIENTS.satLeakSens : 0)) * k * (A.sev / 5));
  if (!G.silent) toast(t('cl_breach'));
}
function clientsDay() {
  if (!clientsOn()) return;
  S.clients.offers = S.clients.offers.filter(o => o.exp > S.gameTime);
  if (S.clients.next == null) S.clients.next = S.gameTime;
  if (S.gameTime >= S.clients.next) {
    if (S.clients.offers.length < offersMax() && S.clients.list.length < clientCap()) { newOffer(); if (!G.silent) toast(t('cl_new_offer')); }
    S.clients.next = S.gameTime + CLIENTS.offerDays * TIME.daySec * (0.7 + Math.random() * 0.6) / (1 + CLIENTS.salesOffer * salesPow());
  }
}
// Fin de mois : SLA, satisfaction, renouvellements, résiliations
function clientsMonth() {
  const rep = { ok: 0, viol: 0, credit: 0, renewed: [], left: [] };
  for (const c of S.clients.list.slice()) {
    const sla = CLIENTS.sla[c.sla], allowed = (100 - sla.v) / 100 * 30 * 1440;
    if (c.down > allowed) { const cr = clientRev(c) * sla.credit; S.money -= cr; rep.credit += cr; rep.viol++; c.viol++; c.sat = Math.max(0, c.sat - CLIENTS.satViol); }
    else { rep.ok++; c.sat = Math.min(100, c.sat + CLIENTS.satOk); }
    c.lastDown = c.down; c.down = 0;
    if (!clientCertOk(c)) c.sat = Math.max(0, c.sat - CLIENTS.satCertLost);
    if (S.gameTime >= c.end) {
      if (c.sat >= CLIENTS.renewMin && Math.random() < c.sat / 100 && clientCertOk(c)) {
        c.rev = Math.round(clientQuote(c) * CLIENTS.renewBoost);   // renouvellement : prix aux règles actuelles (+8 % de fidélité)
        c.end = S.gameTime + c.months * MONTH_SEC; rep.renewed.push(c.name);
      } else { rep.left.push(c.name); loseClient(c, 'end'); }
    } else if (c.sat < CLIENTS.quitBelow && Math.random() < CLIENTS.quitChance) { rep.left.push(c.name); loseClient(c, 'sat'); }
  }
  G.clientReport = S.clients.list.length || rep.left.length ? rep : null;
}

/* =====================================================================
   === SYSTEM: certifications ===
   ===================================================================== */
const dcPlaces = () => S.places.filter(p => CERT.dcTypes.includes(p.type));
// liste des prérequis d'une certification pour le datacenter p : { ok, txt }
function certReqs(c, p) {
  const r = c.req, out = [], add = (ok, txt) => out.push({ ok: !!ok, txt });
  for (const x of r.cert || []) add(hasCert(x, p), t('req_cert', { c: t('cert_' + x) }));
  if (r.types) add(r.types.includes(p.type), t('req_place', { p: r.types.map(x => t('place_' + x)).join(' / ') }));
  if (r.phys) add(physLvl(p) >= r.phys, t('req_phys', { l: t('phys_' + PHYS[r.phys].id) }));
  if (r.backup) add(backupLvl(p) >= r.backup, t('req_backup', { l: t('bk_' + BACKUPS[r.backup].id) }));
  for (const x of r.staff || []) add(staffOf(x).length, t('req_staff', { r: t('role_' + x) }));
  for (const x of r.sec || []) add(hasSec(x), t('sec_' + x));
  for (const x of r.rs || []) add(hasRs(x), t('req_rs', { r: t('rs_' + x) }));
  for (const x of r.up || []) add(UPGRADES.some(u => u.id === x && u.cat === 'redund') ? redLvl(p, x) >= 1 : hasUp(x), t('up_' + x) + (UPGRADES.some(u => u.id === x && u.cat === 'redund') ? ' · ' + t('req_this_site') : ''));
  if (r.power) add(powerLvl(p) >= r.power, t('req_power', { l: t('pw_' + POWER[r.power].id) }));
  if (r.pra) add(linksOf(p).length, t('req_pra'));
  if (r.debian) add((S.sec.debian || 0) >= r.debian, 'Debian ' + debName(DEBIAN[r.debian]));
  return out;
}
const certReady = (c, p) => certReqs(c, p).every(x => x.ok);
const certCost = c => Math.ceil(c.cost * (hasSkill('auditor') ? skillVal('auditor')[0] : 1));
const certDays = c => c.days * (hasSkill('auditor') ? skillVal('auditor')[1] : 1);
const certAuditing = (id, p) => !!(pcert(p, id) && pcert(p, id).auditEnd && !pcert(p, id).ok);
const certLabel = (id, p) => t('cert_' + id) + ' · ' + placeName(p);
function startAudit(id, p) {
  const c = certById(id);
  if (!c || !p || !CERT.dcTypes.includes(p.type) || hasCert(id, p) || certAuditing(id, p) || !certReady(c, p) || S.money < certCost(c)) { sfx('error'); return false; }
  S.money -= certCost(c); p.certs = p.certs || {};
  p.certs[id] = { ok: false, auditStart: S.gameTime, auditEnd: S.gameTime + certDays(c) * TIME.daySec };
  sfx('install'); if (!G.silent) toast(t('cert_audit_start', { c: certLabel(id, p), d: t('days_n', { n: certDays(c) }) }));
  Save.soon(); return true;
}
function certsDay() {
  for (const p of dcPlaces()) for (const c of CERTS) {
    const st = pcert(p, c.id); if (!st) continue;
    if (!st.ok && st.auditEnd && S.gameTime >= st.auditEnd) {
      if (certReady(c, p)) { st.ok = true; st.since = S.gameTime; st.next = S.gameTime + TIME.yearMonths * MONTH_SEC; delete st.auditEnd;
        S.stats.certs = (S.stats.certs || 0) + 1; if (!G.silent) announce(c.icon, t('cert_won_t'), t('cert_won', { c: certLabel(c.id, p) })); }
      else { delete p.certs[c.id]; if (!G.silent) toast(t('cert_failed', { c: certLabel(c.id, p) })); }
    } else if (st.ok && S.gameTime >= st.next) {
      // audit de surveillance annuel
      if (certReady(c, p)) st.next = S.gameTime + TIME.yearMonths * MONTH_SEC;
      else loseCert(c.id, p, 'audit');
    }
  }
  if (!G.offline) G.bill = billEstimate();   // hors ligne, la facture est recalculée en fin de mois
}
function loseCert(id, p, why) {
  if (!hasCert(id, p)) return;
  delete p.certs[id]; S.stats.certsLost = (S.stats.certsLost || 0) + 1;
  if (!G.silent) { sfx('alarm'); toast(t('cert_lost_' + why, { c: certLabel(id, p) })); }
  G.bill = billEstimate(); computeProd();
}
// Incident grave dans un datacenter : une de ses certifications peut être suspendue (moins probable avec un RSSI)
function certBreach(p) {
  if (!p || !p.certs) return;
  const k = CERT.breachChance * (workers('ciso').length ? CERT.cisoBreach : 1);
  for (const c of CERTS) if (c.breach && hasCert(c.id, p) && Math.random() < k) { loseCert(c.id, p, 'breach'); break; }
}
const certMonthly = () => dcPlaces().reduce((a, p) => a + CERTS.reduce((b, c) => b + (hasCert(c.id, p) ? c.cost * CERT.annual / TIME.yearMonths : 0), 0), 0);
const certKwhMul = p => CERTS.reduce((m, c) => m * (hasCert(c.id, p) && c.kwhMul ? c.kwhMul : 1), 1);
const certCount = () => dcPlaces().reduce((a, p) => a + CERTS.filter(c => hasCert(c.id, p)).length, 0);

/* =====================================================================
   === SYSTEM: alimentation secourue ===
   ===================================================================== */
const powerLvl = p => p.power || 0;
const powerCost = p => POWER[powerLvl(p) + 1] ? Math.ceil(POWER[powerLvl(p) + 1].cost * opsScale(p)) : 0;
// monte d'un niveau un équipement de lieu (alimentation, sécurité physique, sauvegardes) ; coût 0 = niveau max
function upPlaceLvl(p, key, cost) { if (!pay(cost, !!cost)) return false; p[key] = (p[key] || 0) + 1; sfx('upgrade'); billChanged(); return true; }
function upgradePower(p) { return upPlaceLvl(p, 'power', powerCost(p)); }

/* =====================================================================
   === SYSTEM: PRA (liens entre datacenters) ===
   ===================================================================== */
const isDc = p => p && CERT.dcTypes.includes(p.type);
function placeKm(a, b) {
  const r1 = regionById(a.region), r2 = regionById(b.region); if (!r1 || !r2 || r1 === r2) return 30;
  const R = 6371, rad = Math.PI / 180, dLat = (r2.lat - r1.lat) * rad, dLon = (r2.lon - r1.lon) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(r1.lat * rad) * Math.cos(r2.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)));
}
const linkCost = (a, b) => Math.ceil(PRA.base + PRA.perKm * placeKm(a, b));
const linkMonthly = l => PRA.monthlyBase + PRA.monthlyPerKm * placeKm(placeById(l.a), placeById(l.b));
const canSync = (a, b) => placeKm(a, b) <= PRA.syncKm;
const linksOf = p => S.links.filter(l => l.a === p.id || l.b === p.id);
const linkOther = (l, p) => placeById(l.a === p.id ? l.b : l.a);
const linkTested = l => !!l.tested && S.gameTime - l.tested < PRA.testedDays * TIME.daySec;
const failoverChance = l => Math.min(0.99, Math.max(hasSkill('pradna') ? skillVal('pradna') : 0, PRA.ok[linkTested(l) ? 1 : 0] + PRA.drpOk * staffPower('drp')));
const linkRto = l => PRA.rto[l.mode] * (workers('drp').length ? PRA.drpRto : 1);
function addLink(aId, bId, mode) {
  const a = placeById(aId), b = placeById(bId);
  if (!isDc(a) || !isDc(b) || a === b || S.links.some(l => (l.a === aId && l.b === bId) || (l.a === bId && l.b === aId))) return null;
  if (mode === 'sync' && !canSync(a, b)) return null;
  const c = linkCost(a, b); if (!pay(c)) return null;
  const l = { id: S.nextLinkId++, a: aId, b: bId, mode, tested: 0 };
  S.links.push(l); sfx('evolve'); billChanged();
  if (!G.silent) toast(t('pra_linked', { a: placeName(a), b: placeName(b) }));
  return l;
}
function removeLink(l) { S.links.splice(S.links.indexOf(l), 1); billChanged(); }
// partenaire de bascule disponible : un datacenter relié, allumé, sans incident en cours
function praTarget(p) {
  const ok = linksOf(p).filter(l => { const o = linkOther(l, p); return o && !o.off && !(S.incident && S.incident.pl === o.id); });
  return ok.sort((x, y) => failoverChance(y) - failoverChance(x))[0] || null;
}
const drillCost = () => Math.max(PRA.drillMin, Math.ceil(PRA.drillIncomeSec * Math.max(0, totalIncomeSec())));
function startDrill(l) {
  if (!pay(drillCost(), !l.drillEnd)) return false;
  l.drillEnd = S.gameTime + PRA.drillDays * TIME.daySec; sfx('install'); Save.soon(); return true;
}
function finishDrill(l) {
  delete l.drillEnd;
  const a = placeById(l.a), b = placeById(l.b);
  if (Math.random() < failoverChance(l)) {
    l.tested = S.gameTime; S.ti += PRA.drillTi; S.sec.rep = Math.min(100, S.sec.rep + PRA.drillRep);
    S.stats.drills = (S.stats.drills || 0) + 1;
    if (!G.silent) { sfx('milestone'); toast(t('pra_drill_ok', { a: placeName(a), b: placeName(b) })); }
  } else {
    // l'exercice raté révèle des problèmes
    for (const p of [a, b]) if (p) { p.tech = Math.min(OPS.debtMax, (p.tech || 0) + PRA.drillDebt); finishCheckup(p); }
    if (!G.silent) { sfx('alarm'); toast(t('pra_drill_fail', { a: placeName(a), b: placeName(b) })); }
  }
}

/* =====================================================================
   === SYSTEM: incidents ===
   ===================================================================== */
const incTitle = I => I.icon + ' ' + t('inc_' + I.id + '_t');
const incById = id => INCIDENTS.find(x => x.id === id);
const incPayCost = inc => Math.max(INCIDENT.payMin * opsScale(placeById(inc.pl)), Math.ceil(incById(inc.type).pay * Math.max(0, totalIncomeSec())));
function incidentChance(p, I) {
  let k = 1;
  if (I.id === 'heat') k *= Math.max(0, 1 - INCIDENT.coolPerLvl * lvl('freecool'));
  if (I.id === 'intrusion') k *= 1 - physDef(p);
  if (I.id === 'hwbatch') k *= 1 + INCIDENT.debtMul * (p.tech || 0);
  return k;
}
// choix possibles pour un incident en cours
function incidentChoices(inc) {
  const I = incById(inc.type), p = placeById(inc.pl), out = [];
  if (I.out[1] > 0 && praTarget(p)) out.push('pra');
  out.push('pay');
  if (I.throttle) out.push('throttle');
  out.push('wait');
  return out;
}
function newIncident(type, pid) {
  if (S.incident) return null;
  const cands = S.places.filter(p => !p.off && machinesIn(p.id).length);
  let p = pid ? placeById(pid) : null, I = type ? incById(type) : null;
  if (!p) {
    const pool = [];
    for (const q of cands) for (const J of INCIDENTS) if ((!I || I === J) && (!J.dc || isDc(q))) pool.push([q, J, (INCIDENT.perDay[q.type] || 0.01) * J.w * incidentChance(q, J)]);
    const tot = pool.reduce((a, x) => a + x[2], 0); if (!tot) return null;
    let r = Math.random() * tot; const pick = pool.find(x => (r -= x[2]) < 0) || pool[0]; p = pick[0]; I = pick[1];
  }
  if (!p || !I) return null;
  const inc = { type: I.id, pl: p.id, out: rnd(I.out[0], I.out[1]), end: S.gameTime + INCIDENT.timerDays * TIME.daySec, at: S.gameTime };
  S.stats.incidents = (S.stats.incidents || 0) + 1;
  // réglé tout seul : alimentation secourue, équipe, sécurité physique
  let auto = null;
  if (I.id === 'power') { const pw = POWER[powerLvl(p)]; inc.chain = Math.random() < INCIDENT.chainFail;
    if (pw.absorb && (!inc.chain || pw.chain)) auto = 'inc_auto_power'; else if (pw.halve) inc.out *= 0.5; }
  if (I.auto === 'dctech' && workers('dctech').length) auto = 'inc_auto_dctech';
  if (I.auto === 'phys' && physLvl(p) >= 4) auto = 'inc_auto_phys';
  if (I.auto === 'soc' && workers('soc').length && workers('ciso').length) auto = 'inc_auto_soc';
  if (auto) { S.stats.incAuto = (S.stats.incAuto || 0) + 1; if (!G.silent) toast(I.icon + ' ' + t(auto, { i: t('inc_' + I.id + '_t'), p: placeName(p) })); return null; }
  S.incident = inc;
  // hors ligne (v1.6.0) : l'astreinte paie l'intervention si l'argent suffit (pas de machines détruites pendant ton absence)
  if (G.offline && incidentChoices(inc).includes('pay') && S.money >= incPayCost(inc)) {
    G.offline.inc++; G.offline.paid += incPayCost(inc); resolveIncident('pay', true); return null; }
  // le responsable PRA bascule tout seul quand c'est possible
  if (workers('drp').length && incidentChoices(inc).includes('pra')) { resolveIncident('pra', true); return null; }
  if (!G.silent) { sfx('alarm'); vib(FX.vibCrit); shake(); }
  return inc;
}
function incidentsDay() {
  if (S.incident && S.gameTime >= S.incident.end) resolveIncident('wait', true);
  for (const l of S.links) if (l.drillEnd && S.gameTime >= l.drillEnd) finishDrill(l);
  if (S.incident || G.storm || S.monthIndex < INCIDENT.freeMonths) return;
  let tot = 0;
  for (const p of S.places) if (!p.off && machinesIn(p.id).length) for (const I of INCIDENTS) if (!I.dc || isDc(p)) tot += (INCIDENT.perDay[p.type] || 0.01) * I.w / 12 * incidentChance(p, I);
  if (Math.random() < tot) newIncident();
}
function placeOutage(p, days, why) { for (const m of machinesIn(p.id)) downMachine(m, days, why); }
function destroyMachines(p, share) {
  const ms = machinesIn(p.id), n = Math.min(ms.length, Math.max(share > 0 ? 1 : 0, Math.round(ms.length * share))), gone = [];
  for (let k = 0; k < n; k++) { const m = ms.splice(Math.floor(Math.random() * ms.length), 1)[0]; S.machines.splice(S.machines.indexOf(m), 1); gone.push(m); }
  const refund = placeType(p).ins ? gone.reduce((a, m) => a + (m.spent || 0), 0) * INCIDENT.insurance : 0;
  if (refund) earn(refund);
  S.stats.machinesLost = (S.stats.machinesLost || 0) + gone.length;
  machinesChanged();
  return { n: gone.length, refund };
}
// choice : pra | pay | throttle | wait
function resolveIncident(choice, auto) {
  const inc = S.incident; if (!inc) return false;
  const I = incById(inc.type), p = placeById(inc.pl);
  if (!p) { S.incident = null; return false; }
  if (!incidentChoices(inc).includes(choice)) choice = 'wait';
  if (choice === 'pay') { const c = incPayCost(inc); if (S.money < c) { if (!auto) { sfx('error'); return false; } choice = 'wait'; } else S.money -= c; }
  S.incident = null;
  let msg = '';
  if (choice === 'pra') {
    const l = praTarget(p);
    if (l && Math.random() < failoverChance(l)) {
      placeOutage(p, inc.out, 'failover');
      const map = placeClientVms();
      for (const c of S.clients.list) if ((map[c.id] || []).some(x => x[0].place === p.id)) { c.down += linkRto(l); c.sat = Math.max(0, c.sat - PRA.rpoSat[l.mode]); }
      S.stats.failovers = (S.stats.failovers || 0) + 1;
      msg = t('inc_res_pra', { p: placeName(linkOther(l, p)), m: Math.round(linkRto(l)) });
      if (I.dmg) { const d = destroyMachines(p, I.dmg); msg += ' ' + t('inc_res_dmg', { n: d.n }); }
    } else { msg = t('inc_res_pra_fail') + ' '; choice = 'wait'; }
  }
  if (choice === 'pay') { if (I.out[1] > 0) placeOutage(p, inc.out * INCIDENT.payOut, 'incident'); msg = t('inc_res_pay'); }
  if (choice === 'throttle') { p.throttleUntil = S.gameTime + inc.out * TIME.daySec; msg = t('inc_res_throttle', { d: fmtDays(inc.out) }); }
  if (choice === 'wait') {
    if (I.out[1] > 0) placeOutage(p, inc.out, 'incident');
    const parts = [];
    if (I.out[1] > 0) parts.push(t('inc_res_out', { d: fmtDays(inc.out) }));
    if (I.dmg) { const d = destroyMachines(p, I.dmg); parts.push(t('inc_res_dmg', { n: d.n }) + (d.refund ? ' ' + t('inc_res_ins', { v: money(d.refund) }) : '')); }
    if (I.steal) { const d = destroyMachines(p, 0.0001); parts.push(t('inc_res_steal', { n: d.n })); }
    if (I.leak) { const k = workers('dpo').length ? CLIENTS.dpoLeak : 1, map = placeClientVms();
      for (const c of S.clients.list) if ((map[c.id] || []).some(x => x[0].place === p.id)) c.sat = Math.max(0, c.sat - (CLIENTS.satLeak + CLIENTS.satLeakSens) * k);
      certBreach(p); S.sec.rep = Math.max(0, S.sec.rep - 5); parts.push(t('inc_res_leak')); }
    if (I.part) { const ms = machinesIn(p.id); for (const m of ms) if (Math.random() < I.part) downMachine(m, inc.out * 2, 'hardware'); }
    msg = (msg || '') + parts.join(' ');
  }
  if (!G.silent) toast(incTitle(I) + ' · ' + placeName(p) + ' — ' + msg);
  machinesChanged(); billChanged();
  return true;
}

/* =====================================================================
   === SYSTEM: succès ===
   ===================================================================== */
const achCount = () => Object.keys(S.ach).length;
const achById = id => ACHIEVEMENTS.find(a => a.id === id);
function unlockAch(id, quiet) {
  if (S.ach[id] || !achById(id)) return false;
  S.ach[id] = S.gameTime || 1; computeProd(); Save.soon();
  if (!quiet && !G.silent) achToast(achById(id));
  return true;
}
function checkAchievements() {
  for (const a of ACHIEVEMENTS) if (!S.ach[a.id]) { let ok = false; try { ok = a.test(); } catch (e) {} if (ok) unlockAch(a.id); }
}

/* =====================================================================
   === SYSTEM: easter eggs ===
   ===================================================================== */
const isEgg = (m, k) => (m.host || '').trim().toLowerCase() === EGGS[k].host && TIERS[m.tier].id === EGGS[k].tier;
const eggMachine = k => S.machines.find(m => isEgg(m, k));
const eggOf = m => Object.keys(EGGS).find(k => isEgg(m, k)) || null;
// appelé après un renommage : bonus actif tant que le nom (et le palier) correspondent
function eggCheck(m, before) {
  const k = eggOf(m);
  if (k && k !== before) { computeDefense(); if (!G.silent) eggShow(k, m); unlockAch(k); }
  else if (!k && before) { computeDefense(); if (!G.silent) toast(t('egg_lost_' + before)); }
}
// Shell du joueur (v1.2.0) : commandes système simulées et œufs de Pâques. Aucune triche ici (v1.2.1) :
// elles restent en boutons dans le panneau admin. Pas de root : sudo répond « pas dans les sudoers ».
const shellUser = () => 'sysadmin';
const shellPrompt = () => 'sysadmin@rack:~$ ';
// DNS simulé : quelques noms connus, sinon une adresse stable tirée du nom
const KNOWN_HOSTS = { localhost: '127.0.0.1', 'google.fr': '142.250.179.67', 'www.google.fr': '142.250.179.67', 'google.com': '142.250.178.142',
  'www.google.com': '142.250.178.142', 'dns.google': '8.8.8.8', 'one.one.one.one': '1.1.1.1', 'debian.org': '151.101.2.132', 'www.debian.org': '151.101.2.132' };
const KNOWN_PTR = { '8.8.8.8': 'dns.google', '8.8.4.4': 'dns.google', '1.1.1.1': 'one.one.one.one', '127.0.0.1': 'localhost' };
function hostHash(name) { let x = 2166136261; for (const ch of name) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x; }
function resolveHost(name) {
  const n = String(name || '').toLowerCase().replace(/\.$/, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(n)) return n.split('.').every(v => +v <= 255) ? n : null;
  if (KNOWN_HOSTS[n]) return KNOWN_HOSTS[n];
  if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(n)) return null;
  const x = hostHash(n); return [23 + x % 200, (x >>> 8) % 256, (x >>> 16) % 256, 1 + (x >>> 24) % 254].join('.');
}
function pingCmd(args) {
  let count = 4; const rest = [];
  for (let k = 0; k < args.length; k++) { if (args[k] === '-c') { count = Math.round(+args[++k]); if (!(count >= 1 && count <= 10)) return 'ping: invalid argument: \'' + (args[k] || '') + '\' (1-10)'; } else rest.push(args[k]); }
  const host = rest[0]; if (!host) return 'ping: usage error: Destination address required';
  const ip = resolveHost(host); if (!ip) return 'ping: ' + host + ': Name or service not known';
  const local = ip.startsWith('127.');
  if (!local && S.incident && S.incident.type === 'fiber' && S.incident.pl === 'home') return 'ping: connect: Network is unreachable   ✂️ ' + t('sh_fiber');
  const base = local ? 0.04 : ['8.8.8.8', '8.8.4.4', '1.1.1.1'].includes(ip) ? 9 : 12 + hostHash(ip) % 90;
  const ttl = local ? 64 : ip.startsWith('8.8.') ? 117 : ip.startsWith('1.1.') ? 57 : 50 + hostHash(ip) % 14;
  const out = [{ text: 'PING ' + host + ' (' + ip + ') 56(84) bytes of data.', wait: 0 }], times = [];
  for (let k = 1; k <= count; k++) {
    const ms = local ? base + Math.random() * 0.03 : base * (0.9 + Math.random() * 0.35);
    times.push(ms); out.push({ text: '64 bytes from ' + ip + ': icmp_seq=' + k + ' ttl=' + ttl + ' time=' + ms.toFixed(local ? 3 : 1) + ' ms', wait: k === 1 ? 300 : 1000 });
  }
  const avg = times.reduce((a, v) => a + v, 0) / count, dev = Math.sqrt(times.reduce((a, v) => a + (v - avg) * (v - avg), 0) / count), f = v => v.toFixed(3);
  out.push({ text: '\n--- ' + host + ' ping statistics ---\n' + count + ' packets transmitted, ' + count + ' received, 0% packet loss, time ' + ((count - 1) * 1000 + Math.round(avg)) + 'ms\nrtt min/avg/max/mdev = '
    + [Math.min(...times), avg, Math.max(...times), dev].map(f).join('/') + ' ms', wait: 200 });
  return out;
}
function nslookupCmd(args) {
  const q = (args[0] || '').toLowerCase().replace(/\.$/, '');
  if (!q) return 'Usage: nslookup <nom> | <adresse IP>';
  const head = 'Server:\t\t127.0.0.53\nAddress:\t127.0.0.53#53\n\n';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(q)) {
    const arpa = q.split('.').reverse().join('.') + '.in-addr.arpa';
    return KNOWN_PTR[q] ? head.slice(0, -1) + 'Non-authoritative answer:\n' + arpa + '\tname = ' + KNOWN_PTR[q] + '.' : head + '** server can\'t find ' + arpa + ': NXDOMAIN';
  }
  const ip = resolveHost(q); if (!ip) return head + '** server can\'t find ' + q + ': NXDOMAIN';
  return [{ text: head + 'Non-authoritative answer:\nName:\t' + q + '\nAddress: ' + ip, wait: 250 }];
}
function neofetch() {
  const deb = debianCur(), u = shellUser();
  return [u + '@rack', '-'.repeat(u.length + 5), 'OS: Debian GNU/Linux ' + debName(deb), 'Host: Rack & Root ' + APP_VERSION, 'Kernel: 6.12.0-amd64',
    'Uptime: ' + fmtDur(S.playTime), 'Shell: bash 5.2', 'Machines: ' + S.machines.length + ' · ' + t('sh_places', { n: S.places.length }),
    t('sh_followers', { v: fmt(S.followers) }), S.company ? t('sh_company', { c: S.company.name }) : null].filter(Boolean).join('\n');
}
function shellCmd(line) {
  const raw = String(line || '').trim(), low = raw.toLowerCase();
  if (!raw) return '';
  // œufs de Pâques (pour tout le monde)
  if (low === 'sudo make me a sandwich') { S.flags.sandwich = true; unlockAch('sandwich'); return t('con_sandwich'); }
  if (low === 'make me a sandwich') return t('con_nosandwich');
  if (low === 'apt moo' || low.startsWith('cowsay')) { if (low === 'apt moo') { S.flags.moo = true; unlockAch('moo'); } return cowsay(low === 'apt moo' ? t('con_moo') : raw.slice(6).trim() || 'moo'); }
  if (/^(sudo )?rm -rf (\/|\/\*|--no-preserve-root \/)$/.test(low)) { S.flags.rmrf = true; unlockAch('rmrf'); return t('con_rmrf'); }
  if (low === 'konami' || low === '↑↑↓↓←→←→ba') { konamiWin(); return t('con_konami'); }
  const cmdline = raw;
  if (/^sudo\s+/i.test(raw)) return t('sh_sudoers', { u: shellUser() });
  const [cmd, ...args] = cmdline.split(/\s+/), c = cmd.toLowerCase(), a = (args[0] || '').toLowerCase();
  switch (c) {
    case 'help': return t('sh_help');
    case 'whoami': return shellUser();
    case 'hostname': return 'rack';
    case 'id': return 'uid=1000(sysadmin) gid=1000(sysadmin) groups=1000(sysadmin)';
    case 'pwd': return '/home/sysadmin';
    case 'ls': return 'backups/  logs/  todo.txt';
    case 'cat': return a === 'todo.txt' ? t('sh_todo') : 'cat: ' + (args[0] || '') + ': ' + t('sh_nofile');
    case 'echo': return cmdline.slice(4).trim();
    case 'uname': return a === '-a' ? 'Linux rack 6.12.0-amd64 #1 SMP PREEMPT_DYNAMIC Debian ' + debianCur().v + ' x86_64 GNU/Linux' : 'Linux';
    case 'uptime': return fmtDur(S.playTime) + ' · ' + gameDate(S.gameTime);
    case 'date': return gameDate(S.gameTime);
    case 'neofetch': return neofetch();
    case 'ping': return pingCmd(args);
    case 'nslookup': case 'host': return nslookupCmd(args);
    case 'coffee': case 'café': case 'cafe': { const r = drinkCoffee(); return r === 'ok' ? '☕ ' + t('cof_drunk') : r === 'jitter' ? '☕ ' + t('cof_jitter') : t('cof_cant'); }
    case 'exit': case 'logout': return t('sh_exit');
  }
  return t('con_unknown', { c: cmd });
}
// version texte (sans délais), pour les auto-tests
function adminCmd(line) { const r = shellCmd(line); return Array.isArray(r) ? r.map(x => x.text).join('\n') : r; }
function adminUnlockAll() {
  earn(1e18); S.ti += 1e5; S.sec.rep = 100; S.unlock.tier = TIERS.length - 1; S.unlock.places = PLACE_ORDER.slice();
  for (const r of RESEARCH) S.sec.research[r.id] = true;
  if (!S.company) foundCompany('Root & Co', COMPANY.colors[1]);
  computeDefense(); computeProd(); billChanged();
}
function cowsay(msg) {
  // bulle sur plusieurs lignes (28 caractères max) pour tenir sur un écran de téléphone
  const words = String(msg).slice(0, 120).split(/\s+/), L = [];
  for (const w of words) { if (L.length && (L[L.length - 1] + ' ' + w).length <= 28) L[L.length - 1] += ' ' + w; else L.push(w); }
  const W = Math.max(...L.map(x => x.length)), pad = x => x + ' '.repeat(W - x.length);
  const body = L.length === 1 ? ['< ' + pad(L[0]) + ' >'] : L.map((x, i) => (i === 0 ? '/ ' : i === L.length - 1 ? '\\ ' : '| ') + pad(x) + (i === 0 ? ' \\' : i === L.length - 1 ? ' /' : ' |'));
  return [' ' + '_'.repeat(W + 2), ...body, ' ' + '-'.repeat(W + 2), '        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||'].join('\n');
}
function konamiWin() {
  if (!S.flags.konami) { S.flags.konami = true; unlockAch('konami'); }
  if (!G.silent) { sfx('milestone'); for (let k = 0; k < 3; k++) setTimeout(() => spawnGolden(true), k * 700); }
}

/* =====================================================================
   === SYSTEM: café (v1.2.0) ===
   ===================================================================== */
function coffeeState() { const c = S.coffee; if (c.at == null) c.at = S.playTime; return c; }
const focusLevel = () => clamp(1 - (S.playTime - coffeeState().at) / COFFEE.decaySec, 0, 1);
const coffeeBuff = () => S.playTime < S.coffee.buffUntil;
const coffeeJitter = () => S.playTime < S.coffee.jitterUntil;
const coffeeCooldown = () => S.coffee.lastAt == null ? 0 : Math.max(0, S.coffee.lastAt + COFFEE.cooldownSec - S.playTime);
function focusMul() { return (COFFEE.minMul + (1 - COFFEE.minMul) * focusLevel()) * (coffeeBuff() ? COFFEE.buffMul : 1) * (coffeeJitter() ? COFFEE.jitterMul : 1); }
function drinkCoffee() {
  const c = coffeeState();
  if (coffeeCooldown() > 0) { sfx('error'); return null; }
  if (!pay(COFFEE.price)) return null;
  c.recent = (c.recent || []).filter(x => S.playTime - x < COFFEE.streakSec); c.recent.push(S.playTime);
  c.at = c.lastAt = S.playTime; c.drunk = (c.drunk || 0) + 1; c.low = false;
  if (c.recent.length > COFFEE.maxStreak) { c.jitterUntil = S.playTime + COFFEE.jitterSec; c.buffUntil = 0; sfx('error'); return 'jitter'; }
  c.buffUntil = S.playTime + COFFEE.buffSec; sfx('buy'); vib(FX.vibTap); return 'ok';
}
// appelé à chaque tick : concentration figée pendant le tuto, alerte « un café ? » une fois sous le seuil
function coffeeTick(dtReal, frozen) {
  const c = coffeeState();
  if (frozen) { c.at += dtReal; return; }
  if (!c.low && focusLevel() < COFFEE.lowAt) { c.low = true; if (!G.silent) toast(t('cof_low')); }
}
// Équipe
const teamCupsDay = () => S.staff.length * COFFEE.cupsPerDay;
// Abonnement : la réserve sert d'abord, l'abonnement ne livre (et ne facture) que ce qui manque
const coffeeMonthly = () => S.coffee.sub ? Math.max(0, teamCupsDay() * TIME.monthDays - (S.coffee.stock || 0)) * COFFEE.cupPrice * COFFEE.subMul : 0;
const packCost = () => Math.ceil(COFFEE.packCups * COFFEE.cupPrice);
function buyCoffeePack() { if (!pay(packCost())) return false; S.coffee.stock += COFFEE.packCups; S.coffee.dry = false; sfx('buy'); return true; }
function setCoffeeSub(on) { S.coffee.sub = !!on; billChanged(); Save.soon(); }
function coffeeDay() {
  const c = S.coffee, need = teamCupsDay();
  if (!need) { c.mood = Math.min(1, c.mood + COFFEE.moodUp); if (c.strike) { c.strike = false; defChanged(); } return; }
  if (c.sub) c.stock += Math.max(0, need - c.stock);   // livraison du jour (ce qui manque), payée sur la facture
  const got = Math.min(c.stock, need); c.stock -= got;
  const ratio = got / need;
  c.mood = clamp(c.mood + (ratio >= 1 ? COFFEE.moodUp : -COFFEE.moodDown * (1 - ratio)), 0, 1);
  if (ratio < 1 && !c.dry) { c.dry = true; if (!G.silent) toast(t('cof_dry')); }
  if (!c.strike && c.mood <= 0) { c.strike = true; S.stats.strikes = (S.stats.strikes || 0) + 1; defChanged(); if (!G.silent) { sfx('alarm'); toast(t('cof_strike')); } }
  else if (c.strike && c.mood >= COFFEE.strikeEnd) { c.strike = false; defChanged(); if (!G.silent) toast(t('cof_back')); }
}

/* =====================================================================
   === SYSTEM: paquet doré ===
   ===================================================================== */
const buffOn = id => G.buff && G.buff.id === id && performance.now() < G.buff.until;
const frenzyMul = () => buffOn('frenzy') ? GOLD.mult : 1;
const clickFrenzyMul = () => buffOn('clickfrenzy') ? GOLD.mult : 1;
function goldReward() {
  const tot = GOLD.rewards.reduce((a, r) => a + r.w, 0); let r = Math.random() * tot;
  const R = GOLD.rewards.find(x => (r -= x.w) < 0) || GOLD.rewards[0];
  S.stats.golden = (S.stats.golden || 0) + 1;
  switch (R.id) {
    case 'bounty': { const v = Math.max(GOLD.bountyMin, GOLD.bountySec * (incomePerSec() + clientsIncomeSec())); earn(v); return t('gold_bounty', { v: money(v) }); }
    case 'frenzy': G.buff = { id: 'frenzy', until: performance.now() + GOLD.buffSec * 1000 }; return t('gold_frenzy', { m: GOLD.mult, s: GOLD.buffSec });
    case 'clickfrenzy': G.buff = { id: 'clickfrenzy', until: performance.now() + GOLD.buffSec * 1000 }; return t('gold_clickfrenzy', { m: GOLD.mult, s: GOLD.buffSec });
    case 'ti': { const v = GOLD.tiBase * curEra(); S.ti += v; return t('gold_ti', { v }); }
    default: { const v = Math.max(10, S.followers * GOLD.followersPct); S.followers += v; return t('gold_viral', { v: fmt(v) }); }
  }
}

/* =====================================================================
   === SYSTEM: arbre de compétences ===
   ===================================================================== */
const skillById = id => SKILL_TREE.find(k => k.id === id);
const hasSkill = id => !!(S && S.skills && S.skills.own[id]);
const skillVal = id => skillById(id).val;
const skillsOfBranch = br => SKILL_TREE.filter(k => k.br === br);
const branchDone = br => skillsOfBranch(br).every(k => hasSkill(k.id));
// prérequis : la compétence précédente de la branche ; la finale demande 2 branches terminées
function skillPrev(k) { const L = skillsOfBranch(k.br), i = L.indexOf(k); return i > 0 ? L[i - 1] : null; }
function skillOpen(k) {
  if (k.br === 'final') return SKILL_BRANCHES.filter(branchDone).length >= SKILLS.finalNeed;
  const q = skillPrev(k); return !q || hasSkill(q.id);
}
function learnSkill(id) {
  const k = skillById(id);
  if (!k || hasSkill(id) || !skillOpen(k) || S.skills.pts < k.cost) { sfx('error'); return false; }
  S.skills.pts -= k.cost; S.skills.own[id] = true;
  // effets immédiats
  if (id === 'angel') earn(k.val);
  if (id === 'harden') { for (const x of k.val) S.sec.items[x] = true; computeDefense(); }
  if (id === 'ansible') for (const m of S.machines) m.ups.ram = Math.max(m.ups.ram || 0, k.val);
  computeProd(); G.bill = billEstimate(); Save.now();
  sfx('milestone'); vib(FX.vibCrit);
  return true;
}

/* =====================================================================
   === SYSTEM: fin du jeu ===
   ===================================================================== */
// réseau PRA entre campus : un seul réseau qui couvre les 5 continents ; sur chaque continent, au moins un campus
// du réseau relié à 2 autres campus (les campus en plus, reliés une seule fois, ne bloquent pas)
function hyperMesh() {
  const H = S.places.filter(p => p.type === 'hyper'), ids = new Set(H.map(p => p.id)), adj = {};
  const cont = id => (regionById(placeById(id).region) || {}).cont;
  for (const p of H) adj[p.id] = [];
  for (const l of S.links) if (ids.has(l.a) && ids.has(l.b)) { adj[l.a].push(l.b); adj[l.b].push(l.a); }
  let best = { conts: new Set(), ok: false, deg: {} };
  const seen = new Set();
  for (const p of H) {
    if (seen.has(p.id)) continue;
    const comp = [], st = [p.id]; seen.add(p.id);
    while (st.length) { const x = st.pop(); comp.push(x); for (const y of adj[x]) if (!seen.has(y)) { seen.add(y); st.push(y); } }
    if (comp.length < 2) continue;
    const deg = {};   // meilleur nombre de liens d'un campus du réseau, par continent
    for (const id of comp) deg[cont(id)] = Math.max(deg[cont(id)] || 0, adj[id].length);
    const conts = new Set(Object.keys(deg)), ok = ENDGAME.conts.every(c => (deg[c] || 0) >= ENDGAME.meshMin);
    const score = ENDGAME.conts.filter(c => (deg[c] || 0) >= ENDGAME.meshMin).length * 10 + conts.size;
    if (ok || score > (best.score || 0)) best = { conts, ok, deg, score };
  }
  return best;
}
function endgameReqs() {
  const hc = new Set(S.places.filter(p => p.type === 'hyper').map(p => placeCont(p))), mesh = hyperMesh();
  return [
    { k: 'hyper', ok: ENDGAME.conts.every(c => hc.has(c)), txt: t('end_req_hyper', { n: ENDGAME.conts.filter(c => hc.has(c)).length }), sub: ENDGAME.conts.map(c => (hc.has(c) ? '✓ ' : '✗ ') + t('cont_' + c)).join(' · ') },
    { k: 'mesh', ok: mesh.ok, txt: t('end_req_mesh', { n: ENDGAME.conts.filter(c => (mesh.deg[c] || 0) >= ENDGAME.meshMin).length }),
      sub: ENDGAME.conts.map(c => ((mesh.deg[c] || 0) >= ENDGAME.meshMin ? '✓ ' : '✗ ') + t('cont_' + c) + ' (' + t('end_links', { n: mesh.deg[c] || 0 }) + ')').join(' · ') },
    ...ENDGAME.certs.map(c => ({ k: c, ok: hasCert(c), txt: t('cert_' + c) })),
    { k: 'soc', ok: hasSec('soc') && workers('soc').length >= ENDGAME.socStaff, txt: t('end_req_soc', { n: workers('soc').length, m: ENDGAME.socStaff }) } ];
}
const endgameReady = () => endgameReqs().every(r => r.ok);
function endgameDay() {
  if (S.storm.done || S.flags.endReady || !endgameReady()) return;
  S.flags.endReady = true;
  if (!G.silent) setTimeout(() => announce('🌐', t('end_ready_t'), t('end_ready')), 400);
}
// points d'héritage gagnés en terminant la partie
function legacyGain() {
  return Math.round(LEGACY.base + LEGACY.perAch * achCount() + LEGACY.perCert * certCount() + LEGACY.perClient * (S.stats.clients || 0) + LEGACY.perHour * S.playTime / 3600);
}
const legacyPts = () => (S.ngp && S.ngp.points) || 0;
// Tempête (v1.3.0) : blindage selon la sécurité et les certifications ; en cas de défaite, retour à la sauvegarde
// prise juste avant la tempête (la partie reprend exactement où elle en était)
function stormArmor() {
  const def = Object.values(G.def || {}).map(x => x && x.d || 0), avg = def.length ? def.reduce((a, b) => a + b, 0) / def.length : 0;
  const certs = CERTS.filter(c => hasCert(c.id)).length / CERTS.length;
  return { avg, certs, armor: 1 + STORM.armorDef * avg + STORM.armorCert * certs };
}
const stormSnapshot = () => JSON.stringify(Save.wrap(S));
function stormRestore(snap) {
  const lost = ((S.stats && S.stats.stormLost) || 0) + 1, st = Save.unwrap(JSON.parse(snap));
  S = st; S.lastSeen = Date.now(); S.stats.stormLost = lost;
  machinesChanged(); defChanged();
  if (!G.silent) { resetSession(); Save.now(); }   // jamais pendant les auto-tests (bac à sable)
  return true;
}
function newGamePlus() {
  const keep = { settings: S.settings, admin: S.admin, ach: S.ach, skills: S.skills, ngp: { n: ((S.ngp && S.ngp.n) || 0) + 1, points: legacyPts() + legacyGain() },
    legacyCompany: S.company ? { name: S.company.name, color: S.company.color } : S.legacyCompany || null };
  S = defaultState(); Object.assign(S, deepClone(keep));
  S.tut.active = false; for (const k of TIPS) S.flags.tips[k] = true;
  S.money = START_MONEY + LEGACY.money * legacyPts() + (hasSkill('angel') ? skillVal('angel') : 0);
  if (hasSkill('harden')) for (const id of skillVal('harden')) S.sec.items[id] = true;
  unlockAch('ngplus', true);
  G.view = 'map'; G.storm = null; resetSession(); Save.now(); renderAll();
}

/* =====================================================================
   === SYSTEM: ops (sauvegardes, check-ups, dette technique, sécurité physique) ===
   ===================================================================== */
const opsScale = p => OPS.scale[p.type] || 1;
const physLvl = p => p.phys || 0;
const physDef = p => PHYS[physLvl(p)].def;
const physCost = p => PHYS[physLvl(p) + 1] ? Math.ceil(PHYS[physLvl(p) + 1].cost * opsScale(p)) : 0;
const backupLvl = p => p.backup || 0;
const backupCost = p => BACKUPS[backupLvl(p) + 1] ? Math.ceil(BACKUPS[backupLvl(p) + 1].setup * opsScale(p)) : 0;
const backupTested = p => !!p.testedAt && S.gameTime - p.testedAt < OPS.testValidDays * TIME.daySec;
const restoreChance = p => BACKUPS[backupLvl(p)].restore[backupTested(p) ? 1 : 0];
const fixCost = is => Math.max(OPS.fixMin, Math.ceil(OPS.fixIncomeSec * Math.max(0, totalIncomeSec()) * is.w / 10));
const maintCost = p => OPS.maintPerMachine * machinesIn(p.id).length * opsScale(p);
function placeOpsCosts(p) {
  const n = machinesIn(p.id).length;
  return { backup: BACKUPS[backupLvl(p)].perMachine * n, maint: (p.maint ? maintCost(p) : 0) + POWER[powerLvl(p)].monthly * opsScale(p), phys: PHYS[physLvl(p)].monthly * opsScale(p) };
}
function upgradePhys(p) { return upPlaceLvl(p, 'phys', physCost(p)); }
function upgradeBackup(p) { const ok = upPlaceLvl(p, 'backup', backupCost(p)); if (ok) p.testedAt = 0; return ok; }   // une sauvegarde changée doit être retestée
function startRestoreTest(p) { if (!backupLvl(p) || p.testAt) return false; p.testAt = S.gameTime + OPS.testDays * TIME.daySec; Save.soon(); return true; }
function finishRestoreTest(p, quiet) {
  p.testAt = 0;
  const ok = Math.random() < BACKUPS[backupLvl(p)].restore[1];
  if (ok) p.testedAt = S.gameTime;
  S.stats.restoreTests = (S.stats.restoreTests || 0) + 1;
  if (!G.silent && !quiet) toast(ok ? t('bk_test_ok', { p: placeName(p) }) : t('bk_test_fail', { p: placeName(p) }));
  return ok;
}
// Check-up : animation de quelques secondes, puis liste de problèmes selon la dette technique
function runCheckup(p, instant) {
  if (G.checkups[p.id]) return false;
  if (instant) { finishCheckup(p); return true; }
  G.checkups[p.id] = { start: performance.now(), line: 0 };
  sfx('blip'); return true;
}
function finishCheckup(p) {
  delete G.checkups[p.id];
  const found = [];
  let budget = p.tech || 0;
  const pool = ISSUES.filter(is => !(is.backup && !backupLvl(p)) && !(p.issues || []).some(x => x.id === is.id));
  while (budget >= OPS.debtPerIssue && pool.length) {
    const is = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    found.push({ id: is.id, w: is.w, fixAt: 0 }); budget -= is.w;
    if (is.backup) p.testedAt = 0;
  }
  p.issues = (p.issues || []).concat(found);
  p.lastCheck = S.gameTime; p.knownTech = p.tech || 0;
  S.stats.checkups = (S.stats.checkups || 0) + 1;
  Save.soon();
  return found;
}
function fixIssue(p, is, bySys) {
  if (bySys) { if (!workers('sysadmin').length || is.fixAt) return false; is.fixAt = S.gameTime + OPS.sysFixDays * TIME.daySec; Save.soon(); return true; }
  const c = fixCost(ISSUES.find(x => x.id === is.id));
  if (!pay(c)) return false;
  resolveIssue(p, is); sfx('install'); return true;
}
function resolveIssue(p, is) {
  p.issues = (p.issues || []).filter(x => x !== is);
  p.tech = Math.max(0, (p.tech || 0) - is.w);
  S.stats.issuesFixed = (S.stats.issuesFixed || 0) + 1;
  Save.soon();
}
function breakdownChance(p) {
  return (p.tech || 0) / 100 * OPS.breakChance * (p.maint ? OPS.maintBreak : 1) * Math.pow(STAFF.dctechBreak, staffPower('dctech'));
}
const dctechDownMul = () => 1 - Math.min(STAFF.dctechDownMax, STAFF.dctechDown * staffPower('dctech'));
// Journée : dette, pannes, travail des sysadmins, tests de restauration
function opsDay() {
  let sysCap = Math.floor(STAFF.sysFixPerDay * staffPower('sysadmin'));
  let sysChecks = Math.ceil(staffPower('sysadmin') / 2);
  for (const p of S.places) {
    const n = machinesIn(p.id).length;
    if (!n || p.off) continue;
    p.tech = Math.min(OPS.debtMax, (p.tech || 0) + (OPS.debtPerDay + OPS.debtPerMachine * n) * (hasSkill('debt') ? skillVal('debt') : 1));
    // problèmes confiés aux sysadmins
    for (const is of (p.issues || []).slice()) if (is.fixAt && S.gameTime >= is.fixAt) resolveIssue(p, is);
    // pannes matérielles
    if (Math.random() < breakdownChance(p)) {
      const ms = machinesIn(p.id).filter(m => !isDown(m)), m = ms[Math.floor(Math.random() * ms.length)];
      if (m) { downMachine(m, OPS.breakDays * (p.maint ? OPS.maintDown : 1) * dctechDownMul() * (isPve(m) ? cephBreakMul() : 1), 'hardware'); S.stats.breakdowns = (S.stats.breakdowns || 0) + 1;
        if (!G.silent) toast(t('ops_breakdown', { host: m.host, p: placeName(p) })); }
    }
    // tests de restauration
    if (p.testAt && S.gameTime >= p.testAt) finishRestoreTest(p);
    if (p.autoTest && workers('sysadmin').length && backupLvl(p) && !backupTested(p) && !p.testAt) startRestoreTest(p);
    // check-ups automatiques puis réparations gratuites par les sysadmins
    if (sysChecks > 0 && workers('sysadmin').length && S.gameTime - (p.lastCheck || 0) >= STAFF.sysCheckEvery * TIME.daySec) { finishCheckup(p); sysChecks--; }
    for (const is of (p.issues || []).slice()) { if (sysCap <= 0) break; if (!is.fixAt) { is.fixAt = S.gameTime; resolveIssue(p, is); sysCap--; } }
  }
}
// Ransomware : la sauvegarde peut sauver la mise
function ransomRestore(p) {
  if (!backupLvl(p)) return false;
  const ok = Math.random() < restoreChance(p);
  if (ok) S.stats.restoresSaved = (S.stats.restoresSaved || 0) + 1;
  return ok;
}
