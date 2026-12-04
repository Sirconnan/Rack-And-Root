// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// selftest.js — auto-tests (panneau admin)
'use strict';

/* =====================================================================
   === SYSTEM: selftest ===
   ===================================================================== */
// Bac à sable des auto-tests : partie neuve et silencieuse, la vraie partie est remise ensuite
function sandbox(money, fn) {
  const saved = S, rnd = Math.random, nl = G.noLocks;
  G.silent = true; S = defaultState(); S.tut.active = false; S.money = money; computeDefense();
  try { return fn(); } finally { S = saved; Math.random = rnd; G.noLocks = nl; G.silent = false; G.buff = null; computeDefense(); computeProd(); G.bill = billEstimate(); }
}
async function runSelfTest() {
  const out = [], nl0 = G.noLocks; G.noLocks = true;   // les bacs à sable achètent n'importe quel palier ; test_unlock remet les verrous
  const test = async (key, fn) => { let ok = false, info = ''; try { const r = await fn(); ok = r === true || (r && r.ok); info = r && r.info || ''; } catch (e) { info = String(e && e.message || e); } out.push({ key, ok, info }); };
  await test('test_i18n', () => {
    const fr = Object.keys(I18N.fr), en = Object.keys(I18N.en);
    const miss = fr.filter(k => !(k in I18N.en)).map(k => 'en:' + k).concat(en.filter(k => !(k in I18N.fr)).map(k => 'fr:' + k));
    const empty = fr.filter(k => !I18N.fr[k] || !I18N.en[k]);
    // rendu « à blanc » de toutes les vues dans les deux langues pour détecter les clés utilisées mais absentes
    const saveLang = S.settings.lang, saveView = G.view, saveLive = G.live;
    for (const L of ['fr', 'en']) { S.settings.lang = L; for (const id in VIEWS) { G.view = id; try { VIEWS[id](); G.live && G.live(); } catch (e) { miss.push('render:' + id); } }
      ['offline_title', 'offline_desc', 'remind_title', 'remind_desc'].forEach(k => t(k)); }
    S.settings.lang = saveLang; G.view = saveView; G.live = saveLive; showView(saveView);
    const all = miss.concat(empty, [...I18N_MISSING]);
    return { ok: all.length === 0, info: all.length ? all.slice(0, 6).join(', ') : fr.length + ' clés' };
  });
  await test('test_save', () => {
    const str = Save.exportString(), back = Save.parseImport(str);
    const a = JSON.stringify(S), b = JSON.stringify(back);
    const json = JSON.stringify(Save.wrap(S)); const back2 = Save.parseImport(json);
    return { ok: a === b && JSON.stringify(back2) === a, info: (str.length / 1024).toFixed(1) + ' Ko' };
  });
  await test('test_migrate', () => {
    const old = { money: 42, upgrades: { kb: 3 } };
    const v1 = { money: 7, settings: { lang: 'en' } };
    const st1 = Save.unwrap({ game: GAME_ID, version: 1, data: v1, sum: checksum(JSON.stringify(v1)) });
    if (!(Array.isArray(st1.machines) && st1.places[0].id === 'home' && st1.settings.lang === 'en')) return false;
    const w = { game: GAME_ID, version: 0, data: old, sum: checksum(JSON.stringify(old)) };
    const st = Save.unwrap(w);
    let corrupted = false; try { Save.unwrap(Object.assign({}, w, { sum: 'bad' })); } catch (e) { corrupted = true; }
    return st.money === 42 && st.upgrades.kb === 2 && st.settings.volume === defaultState().settings.volume && corrupted;
  });
  await test('test_cost', () => {
    for (const u of UPGRADES) { const n = u.max || 60; for (let i = 0; i + 1 < n; i++) if (!(upCost(u, i + 1) > upCost(u, i))) return { ok: false, info: u.id + '@' + i }; }
    return true;
  });
  await test('test_sha', async () => {
    const ref = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    const js = sha256js('abc'), nat = await sha256native('abc'), big = 'x'.repeat(1000);
    const ok = js === ref && (nat === null || nat === ref) && (nat === null || (await sha256native(big)) === sha256js(big));
    return { ok, info: nat === null ? 'JS seul' : 'JS + natif' };
  });
  await test('test_machines', () => {
    for (let i = 0; i < TIERS.length; i++) for (let n = 0; n < 400; n++) if (!(tierCostAt(i, n + 1) > tierCostAt(i, n))) return { ok: false, info: TIERS[i].id + '@' + n };
    for (let i = 1; i < TIERS.length; i++) if (!(TIERS[i].base > TIERS[i - 1].base && TIERS[i].size >= TIERS[i - 1].size)) return { ok: false, info: 'tiers ' + i };
    // scénario complet dans un état bac à sable
    return sandbox(1e9, () => {
      const m = buyMachine(0);
      if (!m || m.place !== 'home') return { ok: false, info: 'achat' };
      let guard = 0; while (!allMaxed(m) && guard++ < 50) MACHINE_UPS.forEach(u => buyMachineUp(m, u.id));
      for (let k = 1; k < MACHINE_UPS[0].max; k++) { const u = MACHINE_UPS[0]; if (!(u.growth > 1)) return { ok: false, info: 'mup growth' }; }
      if (!evolveMachine(m) || m.tier !== 1 || m.host !== hostDefault(1, m.id) || machineBonus(m) !== 0) return { ok: false, info: 'évolution' };
      renameMachine(m, '  Mon-Serveur  '); if (m.host !== 'mon-serveur' || renameMachine(m, 'bad name!')) return { ok: false, info: 'renommage' };
      for (let k = 0; k < 9; k++) buyMachine(0);
      if (placeFree(S.places[0]) !== 0 || S.machines.filter(x => !x.place).length !== 1) return { ok: false, info: 'stock ' + placeFree(S.places[0]) };
      const nR = G.prod.cnt[0], expMul = Math.pow(MILESTONES.mult, MILESTONES.counts.filter(c => nR >= c).length);
      if (G.prod.mul[0] !== expMul) return { ok: false, info: 'jalon' };
      const before = S.money, v = sellMachine(m);
      if (!(v > 0 && S.money === before + v)) return { ok: false, info: 'vente' };
      return { ok: true, info: S.machines.length + ' machines' };
    });
  });
  await test('test_offline', () => {
    const P = 123, c = churnRate(), a = arpu(), T = 3600;
    const ex = flowStep(10, P, c, a, T);
    let F = 10, mny = 0; const dt = 0.05;
    for (let x = 0; x < T; x += dt) { mny += a * F * dt; F += (P - c * F) * dt; }
    const errF = Math.abs(ex.F - F) / F, errM = Math.abs(ex.money - mny) / mny;
    return { ok: errF < 0.01 && errM < 0.01, info: 'écart ' + (Math.max(errF, errM) * 100).toFixed(2) + ' %' };
  });
  await test('test_bills', () => {
    return sandbox(1e7, () => {
      const m = buyMachine(0); computeProd();
      const exp = 5 * PLACE.hoursPerMonth / 1000 * PLACE_TYPES.home.kwh;
      if (Math.abs(placeCosts(S.places[0]).elec - exp) > 1e-6) return { ok: false, info: 'élec' };
      const room = buyPlace('room', 'lyon'); if (!room || mapUnlocked() !== 2) return { ok: false, info: 'lieu/carte' };
      buyMachine(3, room.id);
      if (!moveMachine(m, room.id) || !inTransit(m) || machineFps(m) !== 0) return { ok: false, info: 'déménagement' };
      S.money = -1; G.monthBatch = []; S.monthIndex = BILLS.freeMonths + 1; onNewMonth(); // découvert : pas encore de coupure
      if (room.off || S.debt.since == null) return { ok: false, info: 'découvert' };
      S.money = -1; S.monthIndex++; onNewMonth();
      if (!room.off || placeCosts(room).total !== 0) return { ok: false, info: 'coupure' };
      S.money = 10; if (!restorePlace(room) || room.off) return { ok: false, info: 'rallumage' };
      S.money = 1e9; const loc = buyPlace('local', 'nantes'); if (!loc || placeCap(loc) !== 0 || !buyRack(loc) || placeCap(loc) !== PLACE_TYPES.local.rackSlots) return { ok: false, info: 'baies' };
      return { ok: true, info: money(billEstimate().total) };
    });
  });
  await test('test_geo', () => {
    for (const r of REGIONS) {
      const pol = r.zone === 'fr' ? ['france'] : r.zone === 'eu' ? GEO_VIEWS.europe.polys : GEO_VIEWS.world.polys;
      if (!pol.some(n => inPoly(r.lon, r.lat, GEO_POLYS[n]))) return { ok: false, info: r.id };
      if (!I18N.fr['reg_' + r.id] || !I18N.en['reg_' + r.id]) return { ok: false, info: 'nom ' + r.id };
    }
    for (const k in GEO_VIEWS) { const g = geoView(k); if (!g.land) return { ok: false, info: k }; }
    return { ok: true, info: REGIONS.length + ' régions' };
  });
  await test('test_security', () => {
    return sandbox(1e9, () => {
      const A = ATTACKS.find(a => a.id === 'sshbrute');
      if (resolveAttack(A)) return { ok: false, info: 'attaque sans machine' };
      const m = buyMachine(0); computeProd();
      const p0 = successChance(A, m);
      buySec('fail2ban'); buySec('sshkeys'); buyFirewall(0);
      const p1 = successChance(A, m);
      if (!(p1 < p0 * 0.5)) return { ok: false, info: 'défense ' + p0.toFixed(2) + '→' + p1.toFixed(2) };
      const e = resolveAttack(A, 'success'); if (!e || !isDown(m) || S.sec.log.length !== 1) return { ok: false, info: 'réussite' };
      const ti0 = S.ti; resolveAttack(A, 'blocked'); if (!(S.ti > ti0)) return { ok: false, info: 'TI' };
      S.ti = 100; if (!buyResearch('tifeed') || !hasRs('tifeed') || S.ti !== 80) return { ok: false, info: 'recherche' };
      // CVE : publication, aggravation, correctif, fermeture
      const c = publishCve({ pkg: 'openssh-server', kind: 'rce', cvss: 9.8, zero: false });
      m.downUntil = 0;
      S.gameTime = c.exploitAt + 1; const pv = successChance(A, m);
      if (!(pv > p1)) return { ok: false, info: 'CVE sans effet' };
      if (patchMachines(c, cveAffected(c))) return { ok: false, info: 'patch sans scanner' };
      const m2 = buyMachine(0); if (cveAffected(c).includes(m2)) return { ok: false, info: 'installation à jour' };
      buySec('debsecan');
      if (!patchMachines(c, cveAffected(c)) || c.status !== 'patched') return { ok: false, info: 'patch' };
      return { ok: true, info: Math.round(p0 * 100) + ' % → ' + Math.round(p1 * 100) + ' %' };
    });
  });
  await test('test_ops', () => {
    return sandbox(1e9, () => {
      const m = buyMachine(0), home = S.places[0];
      const sa = hire('sysadmin'); if (!sa || salaryTotal() !== ROLES[0].salary || billEstimate().salary !== salaryTotal()) return { ok: false, info: 'embauche' };
      if (!train(sa) || sa.lvl !== 1) return { ok: false, info: 'formation' };
      hire('neteng'); buyFirewall(0);
      if (!(G.def.net.d > FIREWALL.levels[0].def.net)) return { ok: false, info: 'ingé réseau' };
      home.tech = 60; const f = finishCheckup(home); if (!f.length || !home.issues.length) return { ok: false, info: 'check-up' };
      const t0 = home.tech; if (!fixIssue(home, home.issues[0]) || !(home.tech < t0)) return { ok: false, info: 'réparation' };
      if (!upgradeBackup(home) || restoreChance(home) !== BACKUPS[1].restore[0]) return { ok: false, info: 'sauvegarde' };
      startRestoreTest(home); S.gameTime += OPS.testDays * TIME.daySec + 1; for (let k = 0; k < 20 && !backupTested(home); k++) { finishRestoreTest(home, true); }
      if (!backupTested(home)) return { ok: false, info: 'test restauration' };
      const A = ATTACKS.find(a => a.id === 'theft'), p0 = successChance(A, m); upgradePhys(home); upgradePhys(home);
      if (!(successChance(A, m) < p0)) return { ok: false, info: 'sécu physique' };
      const n0 = S.patchN; const c = publishCve({ pkg: 'openssh-server', kind: 'rce', cvss: 9, zero: false }); buySec('debsecan');
      const u0 = patchUnit(); patchMachines(c, cveAffected(c)); if (!(S.patchN === n0 + 1 && patchUnit() > u0)) return { ok: false, info: 'prix patch' };
      S.monthIndex = 0; S.gameTime = MONTH_SEC + 1; G.monthBatch = []; checkMonth(); if (S.patchN !== 0) return { ok: false, info: 'remise à zéro' };
      return { ok: true, info: S.staff.length + ' employés' };
    });
  });
  await test('test_clients', () => {
    return sandbox(1e13, () => {
      const dc = buyPlace('microdc', 'lyon'); if (!dc || hasCompany()) return { ok: false, info: 'micro-DC' };
      if (!foundCompany('  Root & Co  ', '#22e6ff') || S.company.name !== 'Root & Co' || companyInitials(S.company.name) !== 'RC' || companySlug() !== 'root-co') return { ok: false, info: 'entreprise' };
      const n1 = buyMachine(6, dc.id); if (!n1 || n1.vms !== PVE.vmStart || !(machineFps(n1) > 0)) return { ok: false, info: 'nœud' };
      while (n1.vms < vmCap(n1)) if (!buyVm(n1)) return { ok: false, info: 'VM' };
      if (buyVm(n1)) return { ok: false, info: 'capacité VM' };
      const fps0 = machineFps(n1);
      const o = newOffer({ seg: 'startup', vms: 3, sla: 1, cert: null, months: 2 });
      if (offerBlocks(o).length || !acceptOffer(o.id)) return { ok: false, info: 'signature' };
      computeProd(); if (!(machineFps(n1) < fps0) || !(clientsIncomeSec() > 0)) return { ok: false, info: 'VM louées' };
      const m0 = S.money; advance(10); if (!(S.money - m0 >= clientsIncomeSec() * 10 * 0.999)) return { ok: false, info: 'revenus' };
      const bank = newOffer({ seg: 'bank', vms: 2, sla: 3, cert: 'iso27001' }); if (offerBlocks(bank).length !== 3) return { ok: false, info: 'prérequis offre' };
      // panne sans HA : violation de SLA à la fin du mois
      const c = S.clients.list[0], sat0 = c.sat;
      downMachine(n1, 1, 'hardware'); clientsTick(10);
      if (!(c.down > 0)) return { ok: false, info: 'indispo' };
      const mm = S.money; clientsMonth(); if (!(c.sat < sat0 && S.money < mm && c.down === 0)) return { ok: false, info: 'SLA' };
      // certification : prérequis, audit, obtention, perte
      const iso = certById('iso27001'); if (certReady(iso, dc) || startAudit('iso27001', dc)) return { ok: false, info: 'audit sans prérequis' };
      hire('ciso'); ['mfa', 'auditd', 'cis'].forEach(buySec); while (physLvl(dc) < 2) upgradePhys(dc); while (backupLvl(dc) < 2) upgradeBackup(dc);
      const dc2 = buyPlace('microdc', 'lille'); if (certReady(iso, dc2)) return { ok: false, info: 'prérequis par datacenter' };
      if (!certReady(iso, dc) || !startAudit('iso27001', dc)) return { ok: false, info: 'audit' };
      S.gameTime += iso.days * TIME.daySec + 1; certsDay(); if (!hasCert('iso27001', dc) || hasCert('iso27001', dc2) || !(billEstimate().audit > 0)) return { ok: false, info: 'obtention' };
      if (offerBlocks(bank).length !== 2) return { ok: false, info: 'offre certifiée' };
      // un nœud dans le datacenter non certifié ne sert pas au client exigeant
      const n2 = buyMachine(6, dc2.id); if (freeVms('iso27001') !== freeVms(null) - n2.vms) return { ok: false, info: 'placement certifié' };
      loseCert('iso27001', dc, 'breach'); if (hasCert('iso27001', dc)) return { ok: false, info: 'perte' };
      return { ok: true, info: money(clientsIncomeSec() * MONTH_SEC) + '/mois' };
    });
  });
  await test('test_incidents', () => {
    return sandbox(1e13, () => {
      S.monthIndex = 0;
      const a = buyPlace('microdc', 'paris'), b = buyPlace('microdc', 'lille'), far = buyPlace('microdc', 'madrid'); foundCompany('T', '#39ff88');
      for (let k = 0; k < 4; k++) { buyMachine(5, a.id); buyMachine(5, b.id); }
      // courant : absorbé par le groupe électrogène
      upgradePower(a); upgradePower(a); Math.random = () => 0.9;
      if (newIncident('power', a.id) || S.incident) return { ok: false, info: 'groupe électrogène' };
      // incendie sans PRA : attendre = arrêt + machines détruites
      const n0 = machinesIn(a.id).length; const inc = newIncident('fire', a.id);
      if (!inc || incidentChoices(inc).includes('pra') || !resolveIncident('wait') || !(machinesIn(a.id).length < n0) || !machinesIn(a.id).every(isDown)) return { ok: false, info: 'incendie' };
      // PRA : synchrone proche, impossible loin
      if (addLink(a.id, far.id, 'sync') || !addLink(a.id, b.id, 'sync') || !(billEstimate().net > 0)) return { ok: false, info: 'lien' };
      for (const m of S.machines) m.downUntil = 0;
      const inc2 = newIncident('fiber', a.id); if (!incidentChoices(inc2).includes('pra')) return { ok: false, info: 'choix PRA' };
      Math.random = () => 0.01; resolveIncident('pra');
      if (!machinesIn(a.id).every(m => m.downWhy === 'failover') || (S.stats.failovers || 0) !== 1) return { ok: false, info: 'bascule' };
      // exercice : réussite = lien testé
      const l = S.links[0]; if (!startDrill(l)) return { ok: false, info: 'exercice' };
      S.gameTime = l.drillEnd + 1; incidentsDay(); if (!linkTested(l) || failoverChance(l) <= PRA.ok[0]) return { ok: false, info: 'exercice testé' };
      // délai écoulé : « attendre » appliqué tout seul
      for (const m of S.machines) m.downUntil = 0;
      Math.random = () => 0.9; const inc3 = newIncident('heat', b.id); S.gameTime = inc3.end + 1; incidentsDay();
      if (S.incident || !machinesIn(b.id).some(isDown)) return { ok: false, info: 'minuteur' };
      return { ok: true, info: S.stats.incidents + ' incidents' };
    });
  });
  await test('test_ach', () => {
    return sandbox(1e6, () => {
      const ids = new Set(ACHIEVEMENTS.map(a => a.id)); if (ids.size !== ACHIEVEMENTS.length) return { ok: false, info: 'doublon' };
      for (const a of ACHIEVEMENTS) if (!I18N.fr['ach_' + a.id + '_t'] || !I18N.en['ach_' + a.id + '_d']) return { ok: false, info: 'texte ' + a.id };
      S.clicks = 1; checkAchievements(); if (!S.ach.hello || !(globalFpsMul() > 1)) return { ok: false, info: 'hello' };
      const rpi = buyMachine(0), d0 = defenseParts('ddos').length;
      renameMachine(rpi, '  Proxy-Rasp '); if (!eggMachine('proxy') || defenseParts('ddos').length !== d0 + 1 || !S.ach.proxy) return { ok: false, info: 'proxy-rasp' };
      renameMachine(rpi, 'deb-rpi-01'); if (eggMachine('proxy')) return { ok: false, info: 'proxy retiré' };
      { const m0 = S.money; S.money = 1e12; const dc = buyPlace('microdc', regionsFor('microdc')[0].id), nd = dc && buyMachine(TIERS.findIndex(x => x.id === 'pve'), dc.id);
        if (!nd) return { ok: false, info: 'proxmox : achat' };
        { const c0 = vmCap(nd), f0 = baseFps(nd); renameMachine(nd, 'Proxmox');
          if (!eggMachine('pve') || vmCap(nd) !== c0 + EGGS.pve.vm || !S.ach.pve || !(baseFps(nd) >= f0 * (1 + EGGS.pve.fps) - 1e-9) || !(f0 > 0)) return { ok: false, info: 'proxmox' }; } S.money = m0; }
      S.money = 1e9; const pc = buyMachine(2); const c0 = clickValue(); renameMachine(pc, 'po-mmariet');
      if (!(clickValue() > c0 * 1.09) || !S.ach.founder) return { ok: false, info: 'po-mmariet' };
      adminCmd('sudo make me a sandwich'); adminCmd('apt moo'); if (!S.ach.sandwich || !S.ach.moo) return { ok: false, info: 'console' };
      const g0 = S.stats.golden || 0; goldReward(); if ((S.stats.golden || 0) !== g0 + 1) return { ok: false, info: 'paquet doré' };
      return { ok: true, info: ACHIEVEMENTS.length + ' succès' };
    });
  });
  await test('test_unlock', () => {
    return sandbox(1e12, () => {
      G.noLocks = false;
      if (!buyMachine(0) || buyMachine(1)) return { ok: false, info: 'palier 2 verrouillé' };
      if (buyUpgrade('alias') || !buyUpgrade('kb') || !buyUpgrade('alias')) return { ok: false, info: 'améliorations dans l\'ordre' };
      if (buySec('zabbix') || !buySec('fail2ban') || !buySec('zabbix')) return { ok: false, info: 'sécurité dans l\'ordre' };
      if (buyPlace('local', 'lyon') || !buyPlace('room', 'lyon') || !buyPlace('local', 'lyon')) return { ok: false, info: 'lieux dans l\'ordre' };
      const m = S.machines[0]; for (const u of MACHINE_UPS) while (mupLvl(m, u.id) < u.max) buyMachineUp(m, u.id);
      if (!evolveMachine(m) || !tierUnlocked(1) || tierUnlocked(2) || !buyMachine(1)) return { ok: false, info: 'évolution → palier débloqué' };
      return { ok: true, info: 'ok' };
    });
  });
  await test('test_endgame', () => {
    return sandbox(1e30, () => {
      if (endgameReady()) return { ok: false, info: 'prêt trop tôt' };
      const H = ['paris', 'ashburn', 'tokyo', 'lagos', 'sydney'].map(r => buyPlace('hyper', r));
      if (H.some(x => !x)) return { ok: false, info: 'campus' };
      for (let i = 0; i < 5; i++) addLink(H[i].id, H[(i + 1) % 5].id, 'async');
      if (!hyperMesh().ok) return { ok: false, info: 'maillage' };
      removeLink(S.links[0]); if (hyperMesh().ok) return { ok: false, info: 'maillage cassé' };
      addLink(H[0].id, H[1].id, 'async');
      H[0].certs = { iso27001: { ok: true, next: 1e12 }, hds: { ok: true, next: 1e12 }, secnum: { ok: true, next: 1e12 } };
      S.sec.items.soc = true; for (let i = 0; i < ENDGAME.socStaff; i++) hire('soc');
      if (!endgameReady()) return { ok: false, info: endgameReqs().filter(r => !r.ok).map(r => r.k).join(',') };
      const L = legacyGain(); if (!(L >= LEGACY.base)) return { ok: false, info: 'héritage' };
      S.ngp.points = 10; if (!(globalFpsMul() >= 1 + LEGACY.prod * 10 - 1e-9)) return { ok: false, info: 'bonus héritage' };
      return { ok: true, info: L + ' pts' };
    });
  });
  await test('test_tutorial', () => {
    return sandbox(1e6, () => {
      buyMachine(0, S.places[0].id); TUT_HOME().issues = [{ id: ISSUES[0].id }];
      // chaque coût du tuto doit être un vrai prix (un NaN bloquait l'étape « réparer » en 1.1.2)
      const bad = Object.entries(tutCost).filter(([, f]) => { const v = f(); return !(Number.isFinite(v) && v > 0); }).map(([k]) => k);
      const noTxt = TUTORIAL.filter(st => !I18N.fr['tut_' + st.id] || !I18N.en['tut_' + st.id]).map(st => st.id);
      return { ok: !bad.length && !noTxt.length, info: bad.length || noTxt.length ? 'coûts ' + bad + ' · textes ' + noTxt : TUTORIAL.length + ' étapes' };
    });
  });
  await test('test_bulk', () => {
    return sandbox(1e7, () => {
      const pid = S.places[0].id, a = buyMachine(0, pid), b = buyMachine(1, pid);
      const plan = bulkPlan(pid), m0 = S.money, r = bulkUpgrade(pid);
      if (!r || r.n !== plan.n || r.cost !== plan.cost || Math.abs(m0 - S.money - r.cost) > 1e-6) return { ok: false, info: 'plan ≠ achat' };
      if (!allMaxed(a) || !allMaxed(b) || bulkPlan(pid).left !== 0) return { ok: false, info: 'pas tout au max' };
      // budget limité : les moins chères d'abord, jamais d'argent négatif
      const c = buyMachine(1, pid); S.money = MACHINE_UPS.reduce((x, u) => x + mupCost(c, u), 0) * 1.5;
      const r2 = bulkUpgrade(pid); if (!r2 || S.money < 0 || allMaxed(c)) return { ok: false, info: 'budget' };
      // max par ville : 2 locaux, 1 micro-DC / Tier III / hyperscale
      S.money = 1e15; const city = regionsFor('local')[0].id;
      const ok = buyPlace('local', city) && buyPlace('local', city) && !regionsFor('local').some(x => x.id === city)
        && buyPlace('microdc', city) && !regionsFor('microdc').some(x => x.id === city);
      return { ok: !!ok, info: ok ? r.n + ' + ' + r2.n + ' améliorations' : 'max par ville' };
    });
  });
  await test('test_coffee', () => {
    return sandbox(1e9, () => {
      if (Math.abs(focusMul() - 1) > 1e-9) return { ok: false, info: 'départ' };
      S.playTime += COFFEE.decaySec; if (Math.abs(focusMul() - COFFEE.minMul) > 1e-9) return { ok: false, info: 'fatigue' };
      if (drinkCoffee() !== 'ok' || Math.abs(focusMul() - COFFEE.buffMul) > 1e-9 || drinkCoffee() !== null) return { ok: false, info: 'café / tasse chaude' };
      let r; for (let k = 0; k < COFFEE.maxStreak; k++) { S.playTime += COFFEE.cooldownSec + 1; r = drinkCoffee(); }
      if (r !== 'jitter' || !(focusMul() < 1)) return { ok: false, info: 'trop de café' };
      // équipe : sans café → grève (plus de travail), avec café → reprise ; abonnement sur la facture
      const role = ROLES[0].id; hire(role); const p0 = staffPower(role);
      for (let d = 0; d < 6; d++) coffeeDay();
      if (!S.coffee.strike || staffPower(role) !== 0 || !(p0 > 0)) return { ok: false, info: 'grève' };
      buyCoffeePack(); for (let d = 0; d < 3; d++) coffeeDay();
      if (S.coffee.strike || staffPower(role) !== p0) return { ok: false, info: 'reprise' };
      // abonnement : la réserve sert d'abord, l'abonnement ne livre (et ne facture) que ce qui manque
      setCoffeeSub(true); S.coffee.stock = 0; coffeeDay();
      if (S.coffee.stock !== 0 || !(billEstimate().coffee > 0) || S.coffee.strike) return { ok: false, info: 'abonnement' };
      const need = teamCupsDay(); S.coffee.stock = need * TIME.monthDays * 2; const full = coffeeMonthly(); coffeeDay();
      if (S.coffee.stock !== need * (TIME.monthDays * 2 - 1) || full !== 0) return { ok: false, info: 'réserve d\'abord' };
      return { ok: true, info: S.coffee.drunk + ' cafés' };
    });
  });
  await test('test_shell', () => {
    return sandbox(1e6, () => {
      const has = (cmd, txt) => adminCmd(cmd).includes(txt);
      if (!has('ping 8.8.8.8', '64 bytes from 8.8.8.8') || !has('ping -c 2 google.fr', '2 packets transmitted') || !has('ping nope', 'Name or service not known')) return { ok: false, info: 'ping' };
      if (!has('nslookup google.fr', 'Address: 142.250.179.67') || !has('nslookup 8.8.8.8', 'dns.google') || !has('nslookup a..b', 'NXDOMAIN')) return { ok: false, info: 'nslookup' };
      const m0 = S.money; adminCmd('money 5');
      if (S.money !== m0 || !has('sudo ls', 'sudoers') || adminCmd('whoami') !== 'sysadmin') return { ok: false, info: 'triche sans root' };
      // même panneau admin déverrouillé : aucune triche dans le shell (v1.2.1)
      S.admin.unlocked = true; for (const x of ['money 5', 'god', 'sudo money 5', 'speed 10', 'unlock']) adminCmd(x);
      if (S.money !== m0 || G.godmode || G.speed !== 1 || adminCmd('whoami') !== 'sysadmin') return { ok: false, info: 'triche via le shell' };
      // internet : forfait au prorata du remplissage (au moins netMin)
      G.noLocks = true; S.money = 1e15; const pl = buyPlace('microdc', regionsFor('microdc')[0].id);
      const c = placeCosts(pl); if (Math.abs(c.net - PLACE_TYPES.microdc.net * PLACE.netMin) > 1e-6) return { ok: false, info: 'internet lieu vide' };
      return { ok: true, info: 'ping · nslookup · sans triche · internet' };
    });
  });
  await test('test_storm', () => {
    return sandbox(1e15, () => {
      const a0 = stormArmor().armor;
      for (const it of SEC_ITEMS) buySec(it.id); for (let k = 0; k < 40; k++) for (let i = 0; i < FIREWALL.slots; i++) buyFirewall(i);
      const a1 = stormArmor().armor;
      if (!(a1 > a0) || !(a1 <= 1 + STORM.armorDef + STORM.armorCert)) return { ok: false, info: 'blindage ' + a0.toFixed(2) + ' → ' + a1.toFixed(2) };
      // défaite : retour exact à l'état d'avant la tempête (+1 défaite comptée)
      buyMachine(0); const snap = stormSnapshot(), m0 = S.money, n0 = S.machines.length;
      S.money = 1; buyMachine(0); S.machines.length = 0;
      stormRestore(snap);
      if (S.money !== m0 || S.machines.length !== n0 || S.stats.stormLost !== 1) return { ok: false, info: 'restauration' };
      return { ok: true, info: 'blindage ×' + a0.toFixed(2) + ' → ×' + a1.toFixed(2) };
    });
  });
  await test('test_secinfl', () => {
    return sandbox(1e15, () => {
      const it = secItem('vault'), c0 = secItemCost(it), f0 = fwCost(0, 0);
      buySec('fail2ban'); buySec('noroot');
      if (!(secItemCost(it) > c0) || !(fwCost(0, 0) > f0)) return { ok: false, info: 'prix fixes' };
      const m = S.money; buySec('sshkeys'); if (m - S.money !== Math.ceil(secItem('sshkeys').cost * Math.pow(SEC_COST.growth, 2))) return { ok: false, info: 'prix payé' };
      // VM en lot : seulement dans un lieu qui accepte Proxmox, jamais au-delà de la capacité
      if (canHostPve(S.places[0])) return { ok: false, info: 'maison Proxmox ?' };
      const dc = buyPlace('microdc', regionsFor('microdc')[0].id), pi = TIERS.findIndex(x => x.id === 'pve');
      const a = buyMachine(pi, dc.id), b = buyMachine(pi, dc.id), plan = vmBulkPlan(dc.id), r = vmBulkBuy(dc.id);
      if (!r || r.n !== plan.n || a.vms !== vmCap(a) || b.vms !== vmCap(b) || vmBulkPlan(dc.id).left) return { ok: false, info: 'VM en lot' };
      return { ok: true, info: '×' + SEC_COST.growth + ' par achat · ' + r.n + ' VM' };
    });
  });
  await test('test_v140', () => {
    return sandbox(1e15, () => {
      G.noLocks = false;
      // prérequis : posséder le type précédent (n'importe où)
      if (buyPlace('microdc', 'lyon') || buyPlace('local', 'lyon')) return { ok: false, info: 'prérequis ignorés' };
      const room = buyPlace('room', 'lyon'), loc = buyPlace('local', 'lille');
      if (!room || !loc) return { ok: false, info: 'salle → local' };
      if (!placeUnlocked('microdc') || placeUnlocked('tier3') || placeUnlocked('hyper')) return { ok: false, info: 'chaîne' };
      closePlace(loc); if (placeUnlocked('microdc')) return { ok: false, info: 'posséder, pas avoir possédé' };
      const loc2 = buyPlace('local', 'lille'), dc = buyPlace('microdc', regionsFor('microdc')[0].id); if (!loc2 || !dc) return { ok: false, info: 'micro-DC' };
      closePlace(loc2); if (!placeUnlocked('microdc') || !placeUnlocked('tier3')) return { ok: false, info: 'un lieu plus grand suffit' };
      // bâtiments achetés seulement
      if (boughtPlace(S.places[0]) || boughtPlace(room) || !boughtPlace(dc)) return { ok: false, info: 'lieux achetés' };
      // ordre et noms, sans bouger la maison dans S.places
      const L0 = placesOrdered().map(p => p.id), last = placesOrdered().slice(-1)[0];
      if (!movePlace(last, -1) || placesOrdered().slice(-1)[0] === last || S.places[0].type !== 'home' || movePlace(placesOrdered()[0], -1)) return { ok: false, info: 'ordre' };
      const nb = buyPlace('room', 'nantes'); if (placesOrdered().slice(-1)[0] !== nb) return { ok: false, info: 'nouveau lieu à la fin' };
      renamePlace(dc, '  Mon ​  DC  '); if (placeName(dc) !== 'Mon DC' || placeShort(dc) !== 'Mon DC') return { ok: false, info: 'nom : ' + placeName(dc) };
      renamePlace(dc, 'x'.repeat(60)); if (placeName(dc).length !== PLACE.nameMax) return { ok: false, info: 'longueur' };
      renamePlace(dc, ''); if (dc.name || placeName(dc) !== placeDefName(dc)) return { ok: false, info: 'nom d\'origine' };
      // tout faire évoluer : les machines prêtes du lieu, les moins chères d'abord
      G.noLocks = true;
      const ms = [buyMachine(1, dc.id), buyMachine(2, dc.id), buyMachine(3, dc.id)];
      for (const m of ms.slice(0, 2)) for (const u of MACHINE_UPS) while (mupLvl(m, u.id) < u.max) buyMachineUp(m, u.id);
      const plan = evoPlan(dc.id); if (plan.n !== 2 || plan.ready !== 2) return { ok: false, info: 'plan ' + plan.n + '/' + plan.ready };
      const m0 = S.money, r = evolveAll(dc.id);
      if (!r || r.n !== 2 || ms[0].tier !== 2 || ms[1].tier !== 3 || ms[2].tier !== 3 || Math.abs(m0 - S.money - r.cost) > 1e-6 || r.cost !== plan.cost) return { ok: false, info: 'évolution en lot' };
      if (evoPlan(dc.id).ready) return { ok: false, info: 'reste prêt' };
      // nouveautés
      if (RELEASES[0].v !== APP_VERSION || verCmp('1.10.0', '1.9.3') <= 0 || verCmp('1.4.0', '1.4.0') !== 0) return { ok: false, info: 'versions' };
      if (RELEASES.some(x => !x.fr.length || x.fr.length !== x.en.length || !x.t.fr || !x.t.en)) return { ok: false, info: 'notes FR/EN' };
      return { ok: true, info: placesOrdered().length + ' lieux · ' + r.n + ' évolutions' };
    });
  });
  await test('test_v141', () => {
    return sandbox(1e15, () => {
      // capacités : Tier III 350, hyperscale 500 (baies de 50)
      const t3 = buyPlace('tier3', regionsFor('tier3')[0].id), hy = buyPlace('hyper', regionsFor('hyper')[0].id);
      if (placeCap(t3) !== 200 || placeCap(hy) !== 300 || racksLeft(t3) !== 3 || racksLeft(hy) !== 4) return { ok: false, info: 'baies ' + placeCap(t3) + '/' + placeCap(hy) };
      while (racksLeft(t3) > 0) buyRack(t3); while (racksLeft(hy) > 0) buyRack(hy);
      if (placeCap(t3) !== 350 || placeCap(hy) !== 500) return { ok: false, info: 'capacité ' + placeCap(t3) + '/' + placeCap(hy) };
      // migration 13 → 14 : baies en trop remboursées, machines gardées, doublons renommés
      const pi = TIERS.findIndex(x => x.id === 'pve');
      const old = { money: 0, places: [{ id: 'p1', type: 'tier3', racks: 20, paid: 5e9 }, { id: 'p2', type: 'microdc', racks: 4, paid: 1 }],
        machines: [...Array(40)].map((_, i) => ({ id: i + 1, tier: pi, place: 'p1', host: i < 3 ? 'po-mmariet' : 'deb-pve-' + (i + 1) })), flags: {} };
      const d = MIGRATIONS[13](JSON.parse(JSON.stringify(old)));
      let exp = 0; for (let k = 3; k < 20; k++) exp += Math.ceil(PLACE_TYPES.tier3.rackCost * Math.pow(PLACE.rackGrowth, k));
      if (d.places[0].racks !== 3 || d.places[1].racks !== 4 || d.money !== exp || d.machines.filter(m => m.place === 'p1').length !== 40) return { ok: false, info: 'migration baies' };
      if (d.machines[0].host !== 'po-mmariet' || d.machines[1].host !== 'po-mmariet-2' || d.machines[2].host !== 'po-mmariet-3' || d.flags.v141.over[0] !== 'p1') return { ok: false, info: 'migration noms' };
      // lieu trop plein : on garde, on n'ajoute plus
      for (let i = 0; i < 35; i++) if (!buyMachine(pi, t3.id)) return { ok: false, info: 'remplir le Tier III' };
      const x = buyMachine(pi); x.place = t3.id;   // comme une vieille partie déjà plus pleine
      const y = buyMachine(0, t3.id); if (placeOver(t3) !== 10 || fitsIn(t3, 0) || y.place) return { ok: false, info: 'trop plein' };
      // noms uniques
      const a = buyMachine(0), b = buyMachine(0);
      if (!renameMachine(a, 'web01') || renameMachine(b, 'WEB01') || b.host === 'web01') return { ok: false, info: 'nom en double accepté' };
      renameMachine(a, hostDefault(0, S.nextId)); const c = buyMachine(0); if (c.host === a.host) return { ok: false, info: 'nom par défaut en double' };
      // coûts sur le revenu total
      S.followers = 1e6; computeProd(); const f0 = fixCost(ISSUES[0]);
      S.clients.list.push({ id: 1, rev: 1e12, vms: 1 }); if (!(fixCost(ISSUES[0]) > f0) || totalIncomeSec() !== incomePerSec() + clientsIncomeSec()) return { ok: false, info: 'coûts / revenu total' };
      // nom d'entreprise spécial
      const g0 = globalFpsMul(); foundCompany('Jul-IT', COMPANY.colors[0]);
      const kb = COMPANY_EGG.bill; COMPANY_EGG.bill = 1; const raw = billEstimate().total; COMPANY_EGG.bill = kb;
      if (Math.abs(globalFpsMul() / g0 - 1.05) > 1e-9 || Math.abs(billEstimate().total / raw - 0.95) > 1e-9) return { ok: false, info: 'nom spécial' };
      foundCompany('Autre', COMPANY.colors[0]); if (globalFpsMul() !== g0) return { ok: false, info: 'nom spécial retiré' };
      return { ok: true, info: '350 / 500 slots' };
    });
  });
  await test('test_v150', () => {
    return sandbox(1e15, () => {
      if (UPGRADES.some(u => u.max !== 5 || !u.costs || u.costs.length !== 5)) return { ok: false, info: '5 niveaux' };
      // au niveau 5 : même effet total qu'avant (×1,25 → ×1,25 ; ×0,9³ → ×0,729 ; ×2 → ×2)
      const tot = (id, L) => { const u = UPGRADES.find(x => x.id === id); return Math.pow(u.val, L); };
      if (Math.abs(tot('ads', 5) - 1.25) > 0.002 || Math.abs(tot('newsletter', 5) - 0.729) > 0.002 || Math.abs(tot('alias', 5) - 2) > 0.002 || Math.abs(tot('solar', 5) - 0.512) > 0.002) return { ok: false, info: 'effet total' };
      // migration 14 → 15
      const d = MIGRATIONS[14]({ upgrades: { kb: 96, nvim: 62, ads: 1, solar: 2, newsletter: 3, macro: 1, corosync: 1, haproxy: 1, keepalived: 1 }, places: [{ id: 'home' }, { id: 'p1', red: { geodns: 2 } }] });
      const U = d.upgrades;
      if (U.kb !== 5 || U.nvim !== 4 || U.ads !== 5 || U.solar !== 4 || U.newsletter !== 5 || U.macro !== 2 || U.corosync !== 1 || U.haproxy || U.keepalived) return { ok: false, info: 'migration ' + JSON.stringify(U) };
      if (d.places[0].red.haproxy !== 5 || d.places[0].red.keepalived !== 5 || d.places[0].red.geodns || d.places[1].red.geodns !== 2) return { ok: false, info: 'migration redondance' };
      if (!(upEffAdd(UPGRADES[0], 5) >= 96) || !(upEffAdd(UPGRADES.find(u => u.id === 'nvim'), 4) >= 310)) return { ok: false, info: 'clic conservé' };
      // redondance par site : ordre, prix selon le site, effet sur la disponibilité de CE site seulement
      const home = S.places[0], room = buyPlace('room', 'lyon'), hp = UPGRADES.find(u => u.id === 'haproxy');
      G.noLocks = false; if (buyRed(home, 'keepalived') || redCost(room, hp) !== Math.ceil(hp.costs[0] * OPS.scale.room)) return { ok: false, info: 'ordre / prix' };
      G.noLocks = true; const a = [0, 1, 2].map(() => buyMachine(1, home.id)), b = [0, 1].map(() => buyMachine(1, room.id));
      if (a.some(m => m.place !== home.id) || b.some(m => m.place !== room.id)) return { ok: false, info: 'installation' };
      downMachine(a[0], 5, 'hardware'); computeProd();
      const a0 = G.availP[home.id]; if (Math.abs(a0 - 2 / 3) > 1e-6 || G.availP[room.id] !== 1) return { ok: false, info: 'dispo par site ' + a0 };
      for (let k = 0; k < 5; k++) buyRed(home, 'haproxy'); computeProd();
      if (Math.abs(G.availP[home.id] - 2 / 3 * 1.15) > 1e-6 || redLvl(room, 'haproxy') !== 0 || effSum('redundancy') !== 0) return { ok: false, info: 'redondance du site' };
      const exp = (G.availP[home.id] * 3 + 2) / 5; if (Math.abs(G.avail - exp) > 1e-6) return { ok: false, info: 'moyenne ' + G.avail + ' ≠ ' + exp };
      // Proxmox par niveau
      S.upgrades.corosync = 3; S.upgrades.ceph = 5; S.upgrades.pveha = 3;
      if (vmCap() !== PVE.vmMax + PVE.clusterVm + 2 || Math.abs(cephFpsMul() - 1.35) > 1e-9 || Math.abs(haRestart() - PVE.haRestartMin * 0.5625) > 1e-9) return { ok: false, info: 'Proxmox' };
      return { ok: true, info: UPGRADES.length + ' améliorations × 5' };
    });
  });
  await test('test_v160', () => {
    return sandbox(1e18, () => {
      // prix des serveurs : identique jusqu'à 25, puis linéaire
      const pi = TIERS.findIndex(x => x.id === 'pve'), b = TIERS[pi].base;
      if (tierCostAt(pi, 10) !== Math.ceil(b * Math.pow(1.17, 10)) || tierCostAt(pi, 125) !== Math.ceil(b * Math.pow(1.17, 25) * 11)) return { ok: false, info: 'prix serveurs' };
      // clients : limite par datacenter, étape selon le plus grand datacenter
      foundCompany('T', COMPANY.colors[0]);
      const dc = buyPlace('microdc', 'paris'); if (clientCap() !== 20 || clStage() !== 0) return { ok: false, info: 'limite micro-DC' };
      const o0 = newOffer(); if (o0.vms > 4 || o0.sla > 1 || clCerts(o0).length > 1 || o0.pra || o0.cont) return { ok: false, info: 'offre micro-DC ' + JSON.stringify(o0) };
      const t3 = buyPlace('tier3', 'ashburn'); if (clientCap() !== 60 || clStage() !== 1) return { ok: false, info: 'Tier III' };
      for (let k = 0; k < 30; k++) { const o = newOffer({ st: 1 }); if (o.vms < 4 || o.vms > 12 || clCerts(o).length < 1 || o.cont) return { ok: false, info: 'offre Tier III ' + JSON.stringify(o) }; }
      { const sts = new Set(); for (let k = 0; k < 60; k++) sts.add(newOffer().st); if (!sts.has(0) || !sts.has(1)) return { ok: false, info: 'mélange des étapes' }; }
      const hy = buyPlace('hyper', 'tokyo'); if (clientCap() !== 140 || clStage() !== 2) return { ok: false, info: 'hyperscale' };
      for (let k = 0; k < 30; k++) { const o = newOffer({ st: 2 }); if (o.vms < 10 || o.vms > 40 || clCerts(o).length < 2 || !o.pra) return { ok: false, info: 'offre hyperscale ' + JSON.stringify(o) }; }
      // exigences : localisation + PRA, placement seulement là où c'est rempli
      S.clients.offers = [];
      const n1 = buyMachine(pi, dc.id), n2 = buyMachine(pi, hy.id); n1.vms = n2.vms = 10; G.pcv = null;
      const loc = newOffer({ st: 2, vms: 5, sla: 0, cert: null, pra: false, cont: 'asie' });
      if (offerBlocks(loc).length !== 0 || freeVms(loc) !== 10) return { ok: false, info: 'localisation ' + freeVms(loc) };
      const pra = newOffer({ st: 2, vms: 5, sla: 0, cert: null, pra: true, cont: null });
      if (!offerBlocks(pra).some(x => x === t('cl_need_pra_dc'))) return { ok: false, info: 'PRA exigé' };
      if (!acceptOffer(loc.id)) return { ok: false, info: 'signature ' + offerBlocks(loc).join(' | ') };
      const map = placeClientVms(); if ((map[loc.id] || []).some(x => x[0].place !== hy.id) || clientHosted(loc, map) !== 5) return { ok: false, info: 'placement localisé' };
      // prix : étape × 6 pour un client mondial ; vmRevSec divisé par 5
      if (CLIENTS.vmRevSec !== 8 || Math.abs(clientQuote({ vms: 1, seg: 'startup', sla: 0, st: 2 }) / clientQuote({ vms: 1, seg: 'startup', sla: 0, st: 0 }) - CLIENTS.stages[2].mul) > 1e-9) return { ok: false, info: 'prix client' };
      // limite atteinte : plus d'offre signable
      while (S.clients.list.length < clientCap()) S.clients.list.push({ id: 9000 + S.clients.list.length, seg: 'startup', vms: 1, sla: 0, rev: 1 });
      if (!offerBlocks(pra).includes(t('cl_cap_full', { n: clientCap() }))) return { ok: false, info: 'limite' };
      // hors ligne : jour par jour, et l'astreinte paie les incidents
      S.clients.list = []; G.pcv = null; S.money = 1e18; const f0 = S.followers, d0 = S.dayIndex || 0;
      G.offline = { inc: 0, paid: 0 }; const inc = newIncident('fire', dc.id); const r = G.offline; G.offline = null;
      if (inc || r.inc !== 1 || machinesIn(dc.id).length !== 1) return { ok: false, info: 'astreinte' };
      applyOffline(3 * MONTH_SEC); Modal.closeAll();
      if ((S.dayIndex || 0) - d0 < 3 * TIME.monthDays - 1 || !(S.followers > f0)) return { ok: false, info: 'hors ligne' };
      return { ok: true, info: clientCap() + ' clients max' };
    });
  });
  await test('test_skills', () => {
    return sandbox(1e6, () => {
      if (learnSkill('angel')) return { ok: false, info: 'sans points' };
      S.skills.pts = 30; const c0 = clickValue();
      if (learnSkill('fibre') || !learnSkill('angel') || !learnSkill('fibre') || !(clickValue() >= c0 * 2 - 1e-9)) return { ok: false, info: 'ordre / clics' };
      if (learnSkill('fibre') || S.skills.pts !== 28) return { ok: false, info: 'définitif' };
      if (learnSkill('rootworld')) return { ok: false, info: 'finale verrouillée' };
      ['loyal', 'unicorn', 'harden', 'intel', 'patch', 'zerotrust'].forEach(learnSkill);
      if (!branchDone('eco') || !branchDone('sec') || !hasSec('fail2ban') || !skillOpen(skillById('rootworld'))) return { ok: false, info: 'branches' };
      S.skills.pts += 5; const g0 = globalFpsMul(); if (!learnSkill('rootworld') || !(globalFpsMul() >= g0 * 2 - 1e-9)) return { ok: false, info: 'finale' };
      return { ok: true, info: Object.keys(S.skills.own).length + ' compétences' };
    });
  });
  await test('test_hash', () => /^[0-9a-f]{64}$/.test(ADMIN_SEQ_SHA256));
  await test('test_fmt', () => fmt(1234, 'short') === '1.23K' && fmt(5.6e9, 'short') === '5.60B' && fmt(1e15, 'short') === '1.00aa' &&
    fmt(1e18, 'short') === '1.00ab' && fmt(1234, 'sci') === '1.23e3' && fmt(999, 'short') === '999' && fmt(2.5, 'short') === '2.5' && fmt(0.012, 'short') === '0.012' && fmt(0.5, 'short') === '0.5');
  await test('test_storage', () => ({ ok: Save.ok, info: Save.ok ? '' : 'localStorage KO → export' }));
  G.noLocks = nl0; G.hist.fill(0);   // les bacs à sable ne comptent pas dans le revenu affiché
  return out;
}
function renderTests(box, res) {
  const fails = res.filter(r => !r.ok).length;
  box.replaceChildren(...res.map(r => h('div', { class: 'test-line' }, (r.ok ? '✅ ' : '❌ ') + t(r.key), r.info ? h('span', { class: 'dim' }, ' — ' + r.info) : null)),
    h('div', { class: 'test-line ' + (fails ? 'red' : 'green') }, h('b', null, fails ? t('test_fail', { n: fails }) : t('test_all_ok'))));
}
