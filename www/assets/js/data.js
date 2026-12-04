// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// data.js — données du jeu : équilibrage, machines, lieux, attaques, succès…
'use strict';

/* =====================================================================
   === DATA: meta ===
   ===================================================================== */
const APP_VERSION = '1.6.0';
const SAVE_VERSION = 15;
const GAME_ID = 'rack-and-root';

const START_MONEY = 42;   // la réponse à la grande question sur la vie, l'univers et le reste

/* === DATA: time === */
const TIME = {
  tickMs: 100,          // 10 ticks/s
  daySec: 20,           // 1 jour en jeu = 20 s réelles
  monthDays: 30,        // 1 mois = 30 jours = 10 min
  yearMonths: 12,
  startYear: 2027,
  offlineCapH: 8,       // plafond de progression hors ligne
  offlineMinSec: 60,    // en dessous : pas d'écran « pendant ton absence »
  maxTickDt: 1.0        // au-delà, le tick est traité comme du hors-ligne
};
const MONTH_SEC = TIME.daySec * TIME.monthDays;
const untilBill = () => fmtClock((MONTH_SEC - S.gameTime % MONTH_SEC) / G.speed);   // temps réel avant la prochaine facture

/* === DATA: click === */
const CLICK = {
  base: 1,              // $ par clic de base
  critChance: 0.03,
  critMult: 10,
  comboWindowMs: 450,   // tap suivant dans ce délai = +1 palier
  comboStep: 0.01,      // +1 % par palier
  comboMax: 25,         // paliers max de base
  comboGraceMs: 600,    // délai avant que le combo redescende
  comboDropPerSec: 40,  // paliers perdus par seconde ensuite
  rateWindowS: 5        // fenêtre de la moyenne $/s
};

/* === DATA: machines === */
// size = slots occupés · base = coût de base ($) · fps = followers/s · w = conso (W) · c = couleur UI
const TIERS = [
  { id:'rpi',   icon:'🍓', size:1,  base:90,    fps:0.5,  w:5,    c:'#ff4d8a', prefix:'rpi' },
  { id:'mini',  icon:'📦', size:2,  base:1000,  fps:3,    w:25,   c:'#9fb3c8', prefix:'mini' },
  { id:'pc',    icon:'🖥️', size:3,  base:9000,  fps:15,   w:150,  c:'#22e6ff', prefix:'pc' },
  { id:'tower', icon:'🗄️', size:4,  base:7e4,   fps:80,   w:400,  c:'#ffa53d', prefix:'tower' },
  { id:'r1u',   icon:'🔲', size:6,  base:7e5,   fps:400,  w:600,  c:'#39ff88', prefix:'r1u' },
  { id:'r2u',   icon:'🔳', size:10, base:8e6,   fps:2000, w:1100, c:'#b388ff', prefix:'r2u' },
  { id:'pve',   icon:'🧊', size:10, base:5e7,   fps:0,    w:1300, c:'#ff7a1a', prefix:'pve' }  // production via les VM (voir PVE)
];
// costGrowth : ×1,17 par machine du même modèle jusqu'à costSoftAt, puis +costLinear × (prix de la costSoftAt-ième) par machine (v1.6.0)
const MACHINE = { costGrowth:1.17, costSoftAt:25, costLinear:0.1, sellRatio:0.4, hostDigits:2, hostMax:63 };
// 4 améliorations par machine : coût = base du palier × costFactor × growth^niveau ; bonus = +x par niveau
const MACHINE_UPS = [
  { id:'ram',  icon:'🧠', max:5, costFactor:0.15, growth:1.5, bonus:0.08 },
  { id:'nvme', icon:'💾', max:5, costFactor:0.18, growth:1.5, bonus:0.08 },
  { id:'nic',  icon:'🔌', max:5, costFactor:0.22, growth:1.5, bonus:0.10 },
  { id:'cpu',  icon:'⚙️', max:5, costFactor:0.30, growth:1.5, bonus:0.12 }
];
const EVOLVE = { costFactor:0.6 };
const MILESTONES = { counts:[25,50,100,250,500], mult:2 };

/* === DATA: geo (contours très simplifiés, lon/lat, faits main) === */
const GEO_POLYS = {
  na: [-168,66,-162,70,-140,70,-125,70,-95,72,-80,73,-62,67,-64,60,-56,52,-66,45,-70,42,-76,35,-81,31,-80,25,-82,28,-90,30,-97,27,-97,21,-92,18,-87,21,-88,16,-84,11,-79,8,-82,9,-86,13,-92,15,-105,20,-109,25,-114.5,31.5,-112.5,29,-110,23.2,-112,25,-115,28,-117,32.5,-120.5,34.5,-124,40,-124,48,-130,55,-140,60,-150,61,-158,57,-165,61],
  greenland: [-55,60,-45,60,-20,70,-18,77,-30,83,-60,82,-70,78,-58,70],
  sa: [-77,8,-72,12,-62,10.5,-50,1,-35,-5,-35,-9,-39,-14,-41,-22,-48,-26,-53,-34,-58,-38,-65,-41,-66,-47,-69,-52,-74,-53,-75,-46,-73,-37,-71,-28,-70,-18,-76,-14,-81,-5,-80,1],
  africa: [-17,21,-16,12,-12,7,-8,4.5,-2,5,5,6,9,4,9.5,1,12,-5,13,-12,12,-18,15,-27,18,-34,20,-35,26,-34,32,-29,35,-24,40,-15,40,-10,39,-5,41,-1,43,2,51,11,43,12,39,17,37,22,34,28,32,31,25,32,20,31,15,32,10,34,11,37,5,37,-1,35,-6,36,-10,30,-13,27],
  eurasia: [-10,36,-9,43,-2,43.5,-1.5,46,-4.5,48,2,51,5,53,8,54,8.5,57,10.5,57.5,11,59,5.5,58.5,5,62,15,69,25,71,40,68,60,69,70,73,80,73,100,78,110,74,130,72,140,72,160,70,180,68,180,65,170,60,162,58,156,51,156,57,150,60,140,59,135,54,141,52,140,47,135,43,129,35,126,38,122,40,121,31,118,25,110,21,109,12,106,9,105,8.6,103,10.5,101,13,100,13.5,100.2,10,102,6.5,104.3,1.2,103.3,1,101,3,100,6,98.3,8,98.5,13,97.6,16.5,94.5,16,94,19,92,22,87,21,80,15,77,8,73,17,72,21,67,25,61,25,57,26,56,27,52,27,48,30,50,26,52,24,56,26,59,22,55,17,48,14,43,13,39,21,35,28,34,31,36,36,30,36,26,38,26,40,23,40,22,37,20,40,19,42,13,45,12,44,16,41,16,38,12,42,8,44,3,43,0,40,-2,37,-6,36],
  gb: [-5.7,50,1.4,51.3,1.7,52.7,0,53.5,-1.5,55,-2,57,-3,58.6,-5,58.6,-6,56.5,-4.8,54.8,-3,53.4,-5.2,51.7],
  ie: [-10,51.6,-6,52,-6,54,-7.5,55.3,-10,54.2],
  iceland: [-24,65.5,-22,66.4,-15,66.5,-13.5,65,-18,63.4,-22,63.8],
  japan: [129.8,33.2,131,31.3,132,33.2,135,33.5,136.8,34.4,139,34.6,140.9,35.7,141,38,142,39.5,141.5,41.4,140,41.4,139.8,40,140,38.5,139,37.9,137,37,136,36,133,35.5,131,34.4],
  hokkaido: [140,41.6,141.5,42.6,145.5,43.3,144,44,141.8,45.4,140,43.2],
  australia: [114,-22,114,-34,117,-35,123,-34,131,-31.5,138,-35,141,-38,147,-38.5,150.2,-37.5,151.6,-33.9,153,-29,153,-25,146,-19,142,-11,141,-17,136,-15,137,-12,130,-11,127,-14,122,-18],
  sumatra: [95,5.5,98,4,104,-2,106,-6,102,-4,97,1],
  borneo: [109,2,111,-3,116,-4,119,1,117,7,113,3],
  newguinea: [131,-1,141,-2.5,147,-6,150,-10,141,-9,137,-5],
  madagascar: [44,-25,47,-25,50,-15,49,-12,44,-17],
  nz: [172,-34.5,178,-38,175,-41.5,171,-44,167,-46,169,-44,174,-41],
  europe: [-9.3,43.2,-8.9,41.9,-9.5,38.8,-8.9,37,-7.4,37.2,-6.3,36.5,-5.6,36,-4.4,36.7,-2,36.8,-0.7,37.6,0.2,38.8,-0.3,39.5,0.9,41,3.2,41.9,3.1,42.5,3.9,43.5,5.4,43.2,7.3,43.7,8.9,44.4,10.3,43.5,12.3,41.7,14.2,40.8,15.7,40,15.6,38,16.6,38.4,17.2,39.4,16.5,40.4,18.5,40.1,16.9,41.2,14.2,42.4,12.3,44.3,12.4,45.4,13.7,45.6,13.6,45.1,15.2,44.2,17.4,43,19.4,41.8,19.4,40.4,21,38.4,21.7,36.8,22.9,36.4,24,37.7,22.9,40.6,24.5,40.9,26.1,40.6,26.6,40.3,29,41,27.9,43.2,28.7,44.2,29.7,45.2,30.7,46.5,32.5,46.1,33.5,44.5,36.5,45.3,38.5,47.1,39.5,47.3,42,47,50,46.5,50,68,41,68,36,66.5,33,69.2,28,70.9,25.8,71.1,20,70,16,69,13,67.5,12,66,10.5,64.5,7.5,63,5,62,5,60.5,5.5,58.8,7,58,8.5,58.3,10.5,59.2,11.2,58.9,11.8,58,12.6,56.3,12.9,55.4,14.3,55.5,14.5,56.2,16.4,56.6,16.7,58,18,59,18.9,60.1,17.3,60.7,17.4,62.4,19.3,63.6,21,64.2,22.2,65.6,24.5,65.8,25.4,65,24.6,64.1,22.3,63.3,21.3,62.3,21.5,60.8,22.9,59.8,25.5,60.3,28,60.5,29.9,59.9,28,59.4,24,59.4,23.4,58.9,24.3,57.9,24,57,22.5,57.7,21,56.8,21.1,55.7,21.2,55.2,19.8,54.4,18.6,54.4,17,54.7,14.3,53.9,12.4,54.3,10.9,54,10,54.5,9.9,55,10.6,56.5,10.5,57.6,9.4,57.1,8.2,56.7,8.1,55.5,8.6,54.9,8.9,53.9,7,53.5,5,53.4,4.6,52.5,3.6,51.4,2.5,51.1,1.6,50.9,1.5,50.2,0.2,49.7,-0.2,49.3,-1.3,49.4,-1.9,49.7,-1.6,48.8,-2,48.6,-3.3,48.8,-4.7,48.4,-4.3,47.8,-2.5,47.3,-2.1,46.8,-1.2,46,-1.2,44.6,-1.5,43.6,-1.8,43.4,-3.8,43.5,-5.8,43.6,-8,43.7],
  france: [2.5,51.1,4.2,49.95,4.9,49.8,5.8,49.5,6.4,49.5,8.2,48.95,7.6,47.6,7,47.5,6.1,46.4,7,45.9,6.6,45.1,7,44.2,7.5,43.8,6.2,43.1,4.8,43.4,3.9,43.5,3.1,42.5,1.7,42.5,-0.3,42.8,-1.8,43.4,-1.5,43.6,-1.2,44.6,-1.2,46,-2.1,46.8,-2.5,47.3,-4.3,47.8,-4.7,48.4,-3.3,48.8,-2,48.6,-1.6,48.8,-1.9,49.7,-1.3,49.4,-0.2,49.3,0.2,49.7,1.5,50.2,1.6,50.9],
  corsica: [8.6,41.4,9.4,41.4,9.5,42.8,9.3,43,8.6,42.3],
  sardinia: [8.2,41,9.6,41,9.6,39.2,8.4,38.9],
  sicily: [12.4,38.1,15.6,38.3,15.1,36.7,12.5,37.6],
  crete: [23.5,35.6,26.3,35.3,26,35,23.6,35.2],
  anatolia: [26,40,26.4,38.2,27.3,37,28.3,36.7,30.5,36.2,32.6,36.1,36,36.6,42,37,42,41.5,36,41.7,33,42,29,41.2,27.5,40.4]
};
// Vues de la carte : bbox = [lonMin, latMin, lonMax, latMax] · step = pas de la grille de points (degrés)
const GEO_VIEWS = {
  france: { bbox:[-5.5,41.2,9.8,51.3], step:0.22, cos:true, polys:['europe','gb','corsica','sardinia'], hl:['france','corsica'] },
  europe: { bbox:[-11,35,30,61], step:0.5, cos:true, polys:['eurasia','europe','gb','ie','corsica','sardinia','sicily','crete','anatolia','africa','iceland'], hl:[] },
  world:  { bbox:[-170,-50,180,75], step:2.6, cos:false, ys:1.3, polys:['na','greenland','sa','africa','eurasia','gb','ie','iceland','japan','hokkaido','australia','sumatra','borneo','newguinea','madagascar','nz'], hl:[] }
};
// zone : fr | eu | world · cont : continent (fin du jeu) · kwh : multiplicateur du prix de l'électricité
const REGIONS = [
  { id:'paris',     lon:2.35,   lat:48.86,  zone:'fr', cont:'europe', kwh:1.0 },
  { id:'lyon',      lon:4.84,   lat:45.76,  zone:'fr', cont:'europe', kwh:0.95 },
  { id:'marseille', lon:5.37,   lat:43.30,  zone:'fr', cont:'europe', kwh:1.0 },
  { id:'lille',     lon:3.06,   lat:50.63,  zone:'fr', cont:'europe', kwh:1.0 },
  { id:'bordeaux',  lon:-0.58,  lat:44.84,  zone:'fr', cont:'europe', kwh:0.95 },
  { id:'strasbourg',lon:7.75,   lat:48.58,  zone:'fr', cont:'europe', kwh:0.95 },
  { id:'nantes',    lon:-1.55,  lat:47.22,  zone:'fr', cont:'europe', kwh:0.95 },
  { id:'toulouse',  lon:1.44,   lat:43.60,  zone:'fr', cont:'europe', kwh:0.9 },
  { id:'amsterdam', lon:4.90,   lat:52.37,  zone:'eu', cont:'europe', kwh:1.2 },
  { id:'frankfurt', lon:8.68,   lat:50.11,  zone:'eu', cont:'europe', kwh:1.3 },
  { id:'london',    lon:-0.13,  lat:51.51,  zone:'eu', cont:'europe', kwh:1.25 },
  { id:'dublin',    lon:-6.26,  lat:53.35,  zone:'eu', cont:'europe', kwh:1.1 },
  { id:'stockholm', lon:18.07,  lat:59.33,  zone:'eu', cont:'europe', kwh:0.6 },
  { id:'madrid',    lon:-3.70,  lat:40.42,  zone:'eu', cont:'europe', kwh:1.0 },
  { id:'milan',     lon:9.19,   lat:45.46,  zone:'eu', cont:'europe', kwh:1.15 },
  { id:'warsaw',    lon:21.01,  lat:52.23,  zone:'eu', cont:'europe', kwh:0.9 },
  { id:'ashburn',   lon:-77.49, lat:39.04,  zone:'world', cont:'amerique', kwh:0.8 },
  { id:'montreal',  lon:-73.57, lat:45.50,  zone:'world', cont:'amerique', kwh:0.5 },
  { id:'saopaulo',  lon:-46.63, lat:-23.55, zone:'world', cont:'amerique', kwh:0.9 },
  { id:'singapore', lon:103.82, lat:1.35,   zone:'world', cont:'asie', kwh:1.2 },
  { id:'tokyo',     lon:139.69, lat:35.69,  zone:'world', cont:'asie', kwh:1.3 },
  { id:'mumbai',    lon:72.88,  lat:19.08,  zone:'world', cont:'asie', kwh:0.8 },
  { id:'johannesburg', lon:28.05, lat:-26.20, zone:'world', cont:'afrique', kwh:0.9 },
  { id:'lagos',     lon:3.38,   lat:6.52,   zone:'world', cont:'afrique', kwh:1.0 },
  { id:'sydney',    lon:151.21, lat:-33.87, zone:'world', cont:'oceanie', kwh:1.1 }
];
const HOME_REGION = 'paris';

/* === DATA: places === */
// slots = capacité max · maxTier = plus gros palier accepté (index TIERS) · kwh = prix du kWh en $ du jeu
// pue = rendement énergétique · net = internet fixe / mois · netPerFps = transit / mois par follower/s produit
// (v1.1.6 : transit dès la salle louée puis dégressif 1 → 4 → 3 → 2 → 1, au lieu de 0 → 20 qui faisait passer
//  la facture internet de 800 $ à plus de 100K $ en arrivant dans le local)
// rent = loyer / mois · cost = prix d'achat (frais d'entrée si loué) · ins = assurance / mois · water = $ par kWh IT
// rackSlots / racksIncl / rackCost = baies à acheter · zone = régions possibles (fr | eu | world) · perRegion = max par ville (v1.1.8 : local 2, micro-DC / Tier III / hyperscale 1)
const PLACE_TYPES = {
  home:    { icon:'🏠', slots:10,   maxTier:2, kwh:20, pue:1.0, net:100,  netPerFps:0,  rent:0,    cost:0,     ins:0,     water:0 },
  room:    { icon:'🏢', slots:30,   maxTier:3, kwh:16, pue:1.3, net:800,  netPerFps:1,  rent:3000, cost:2e4,   ins:0,     water:0,   zone:'fr' },
  local:   { icon:'🏭', slots:80,   maxTier:4, kwh:14, pue:1.5, net:5000, netPerFps:4,  rent:0,    cost:8e5, ins:1e4,   water:0,   zone:'fr',    rackSlots:40, racksIncl:0,  rackCost:1e5, perRegion:2 },
  microdc: { icon:'🏬', slots:200,  maxTier:6, kwh:12, pue:1.6, net:5e4,  netPerFps:3,  rent:0,    cost:2.5e7,   ins:2e5,   water:2,   zone:'eu',    rackSlots:40, racksIncl:1,  rackCost:1e6, perRegion:1 },
  tier3:   { icon:'🏛️', slots:350,  maxTier:6, kwh:10, pue:1.4, net:1e6,  netPerFps:2,  rent:0,    cost:3e9,   ins:5e6,   water:1.5, zone:'world', rackSlots:50, racksIncl:4,  rackCost:2e7, perRegion:1 },
  hyper:   { icon:'🌐', slots:500,  maxTier:6, kwh:8,  pue:1.2, net:1e7,  netPerFps:1,  rent:0,    cost:1.5e11,ins:1e8,   water:1,   zone:'world', rackSlots:50, racksIncl:6,  rackCost:3e8, perRegion:1 }
};
// netMin (v1.2.0) : le forfait internet suit le remplissage du lieu (slots occupés / capacité), au moins netMin
const PLACE = { nameMax:24, netMin:0.1, costGrowth:1.6, rackGrowth:1.08, sellRatio:0.5, hoursPerMonth:720, pueMin:1.05, detailedMax:30 };
// déménagement : coût = base du palier × costFactor + perSlot × taille ; arrêt = jours en jeu
const MOVE = { costFactor:0.05, perSlot:100, downtimeDays:1 };
/* === DATA: bills === */
const BILLS = { history:12, overdraftMonths:1, freeMonths:2, debtChurn:0.004, cats:['elec','water','rent','net','ins','secu','ops','salary','coffee','audit'],
  colors:{ elec:'#ffd447', water:'#22e6ff', rent:'#ff3df0', net:'#39ff88', ins:'#ffa53d', secu:'#b388ff', ops:'#7aa2ff', salary:'#e6e6e6', coffee:'#c08552', audit:'#ff7a1a' } };
const MAP = { levels:5, clusterPx:26 };

/* === DATA: café (v1.2.0) === */
// Joueur : la concentration baisse de 100 % à 0 % en decaySec de jeu réel (figée pendant le tuto) ;
// clics × (minMul + (1 − minMul) × concentration). Un café (price $) la remet à 100 % et donne clics × buffMul
// pendant buffSec ; ensuite cooldownSec avant le suivant. Plus de maxStreak cafés en streakSec : « trop de café »,
// clics × jitterMul pendant jitterSec. lowAt = seuil de l'alerte « un café ? ».
// Équipe : cupsPerDay tasses par employé et par jour de jeu, prises dans la réserve (paquets de packCups à cupPrice
// la tasse, ou abonnement livré chaque jour et payé sur la facture, tasse × subMul). Humeur : +moodUp par jour servi,
// −moodDown par jour sans café ; grève à 0 % (l'équipe ne travaille plus, salaires toujours dus), reprise à strikeEnd.
const COFFEE = { price:2, decaySec:600, minMul:0.5, buffMul:1.5, buffSec:90, cooldownSec:45, maxStreak:4, streakSec:600,
  jitterMul:0.7, jitterSec:60, lowAt:0.25, cupsPerDay:2, cupPrice:1.5, packCups:100, moodUp:0.25, moodDown:0.2, strikeEnd:0.4, subMul:1.2 };

/* === DATA: economy === */
const ECONOMY = {
  arpu: 0.003,    // $ par follower et par seconde
  churn: 0.005    // part de l'audience qui se désabonne chaque seconde
};

/* === DATA: upgrades (clic, monétisation, énergie, Proxmox, redondance) === */
// v1.5.0 : toutes les améliorations ont 5 niveaux. costs = prix de chaque niveau. val = effet PAR niveau (additif ou multiplicatif
// selon eff) ; steps = effets par niveau quand ils ne sont pas égaux (clavier, Neovim). Pour les anciennes améliorations à 1 ou
// 3 niveaux, le niveau 5 donne le même effet total qu'avant, pour un prix total proche (voir docs/DECISIONS.md D123).
// eff: clickAdd | clickMul | critChance | comboMax | critMult | arpuMul | churnMul | homeElecMul | kwhMul | pueAdd | redundancy | pve
// cat 'redund' : achetée site par site (p.red), prix × OPS.scale du site
const UPGRADES = [
  { id:'kb',      icon:'⌨️', max:5, costs:[30, 500, 1.5e4, 8e5, 6e7],     eff:'clickAdd',   steps:[1, 4, 15, 50, 150] },
  { id:'alias',   icon:'🐚', max:5, costs:[90, 180, 300, 400, 520],        eff:'clickMul',   val:1.1487 },
  { id:'tmux',    icon:'🪟', max:5, costs:[4000, 12000, 36000, 1.1e5, 3.2e5], eff:'critChance', val:0.02 },
  { id:'macro',   icon:'🎛️', max:5, costs:[8600, 24000, 69000, 2e5, 5.5e5], eff:'comboMax',   val:20 },
  { id:'nvim',    icon:'📝', max:5, costs:[2.5e4, 1e6, 6e7, 4e9, 3e11],    eff:'clickAdd',   steps:[10, 40, 150, 500, 1500] },
  { id:'awk',     icon:'💥', max:5, costs:[84000, 1.9e5, 4.2e5, 9.4e5, 2.1e6], eff:'critMult', val:3 },
  { id:'ed25519', icon:'🔑', max:5, costs:[24000, 48000, 80000, 1.1e5, 1.4e5], eff:'clickMul', val:1.1487 },
  { id:'ads',        cat:'monet', icon:'📢', max:5, costs:[60, 120, 200, 270, 350],             eff:'arpuMul',  val:1.0456 },
  { id:'newsletter', cat:'monet', icon:'📰', max:5, costs:[2000, 3400, 5900, 10000, 18000],     eff:'churnMul', val:0.9387 },
  { id:'donate',     cat:'monet', icon:'💝', max:5, costs:[480, 960, 1600, 2200, 2800],         eff:'arpuMul',  val:1.0456 },
  { id:'seo',        cat:'monet', icon:'🔎', max:5, costs:[20000, 60000, 1.8e5, 5.4e5, 1.6e6],  eff:'arpuMul',  val:1.1 },
  { id:'statuspage', cat:'monet', icon:'🟢', max:5, costs:[3600, 7200, 12000, 16000, 21000],    eff:'churnMul', val:0.968 },
  { id:'premium',    cat:'monet', icon:'⭐', max:5, costs:[9000, 18000, 30000, 40000, 52000],   eff:'arpuMul',  val:1.0845 },
  { id:'sponsor',    cat:'monet', icon:'🤝', max:5, costs:[48000, 96000, 1.6e5, 2.2e5, 2.8e5],  eff:'arpuMul',  val:1.0845 },
  { id:'solar',      cat:'energy', icon:'☀️', max:5, costs:[2000, 3400, 5900, 10000, 18000],    eff:'homeElecMul', val:0.8747 },
  { id:'green',      cat:'energy', icon:'🌿', max:5, costs:[3000, 6000, 10000, 14000, 18000],   eff:'kwhMul',      val:0.9791 },
  { id:'freecool',   cat:'energy', icon:'❄️', max:5, costs:[1.4e6, 2.7e6, 5.4e6, 1.1e7, 2.2e7], eff:'pueAdd',      val:-0.06 },
  { id:'haproxy',    cat:'redund', icon:'⚖️', max:5, costs:[120, 240, 400, 540, 700],           eff:'redundancy',  val:0.03 },
  { id:'keepalived', cat:'redund', icon:'🔀', max:5, costs:[900, 1800, 3000, 4100, 5200],       eff:'redundancy',  val:0.03 },
  { id:'geodns',     cat:'redund', icon:'🌍', max:5, costs:[30000, 60000, 1e5, 1.4e5, 1.8e5],   eff:'redundancy',  val:0.04 },
  // Proxmox (nodes = nœuds requis, req = amélioration requise) : niveau 1 = la fonction, niveaux 2 à 5 = renforts (PVE.*Lvl)
  { id:'corosync',   cat:'pve', icon:'🔗', max:5, costs:[2e7, 5e7, 1.25e8, 3.1e8, 7.8e8],     eff:'pve', nodes:3 },
  { id:'ceph',       cat:'pve', icon:'🐙', max:5, costs:[8e7, 2e8, 5e8, 1.25e9, 3.1e9],       eff:'pve', nodes:3, req:'corosync' },
  { id:'pveha',      cat:'pve', icon:'♻️', max:5, costs:[2.5e8, 6.2e8, 1.56e9, 3.9e9, 9.8e9],  eff:'pve', nodes:3, req:'ceph' }
];
for (const u of UPGRADES) u.cat = u.cat || 'click';

/* === DATA: security — attaques === */
// era = ère d'apparition · cat = vecteur (défenses associées) · rate = attaques par minute de jeu (avant taille) · sev = gravité 1–5
const ATTACKS = [
  { id:'portscan',    era:1, cat:'net',     rate:1.2,  sev:1 },
  { id:'sshbrute',    era:1, cat:'ssh',     rate:0.9,  sev:2 },
  { id:'spambot',     era:1, cat:'web',     rate:0.6,  sev:1 },
  { id:'ddos',        era:2, cat:'ddos',    rate:0.5,  sev:3 },
  { id:'sqli',        era:2, cat:'web',     rate:0.45, sev:3 },
  { id:'xss',         era:2, cat:'web',     rate:0.45, sev:2 },
  { id:'credstuff',   era:2, cat:'auth',    rate:0.4,  sev:3 },
  { id:'theft',       era:2, cat:'phys',    rate:0.12, sev:3 },
  { id:'ransomware',  era:3, cat:'malware', rate:0.18, sev:5, ransom:true },
  { id:'phishing',    era:3, cat:'human',   rate:0.3,  sev:4 },
  { id:'c2',          era:3, cat:'malware', rate:0.2,  sev:4 },
  { id:'cryptominer', era:3, cat:'malware', rate:0.25, sev:2 },
  { id:'zeroday',     era:4, cat:'zeroday', rate:0.06, sev:5 },
  { id:'supplychain', era:4, cat:'supply',  rate:0.05, sev:5 },
  { id:'apt',         era:4, cat:'apt',     rate:0.05, sev:5 },
  { id:'megaddos',    era:4, cat:'ddos',    rate:0.1,  sev:5 }
];
const DEF_CATS = ['net','ssh','web','ddos','auth','malware','human','zeroday','supply','apt','phys'];
const SECURITY = {
  sizeLog: 0.5, followersLog: 0.25,          // f(taille) = 1 + sizeLog·log10(1+machines) + followersLog·log10(1+followers/1000)
  success: [0, 0.25, 0.3, 0.35, 0.4, 0.5],   // chance de réussite sans défense, par gravité
  partial: 0.8,                              // chance de partielle = réussite × partial
  maxDefense: 0.97, detectMax: 0.7,
  downDays: [0, 0, 0.5, 1, 2, 3], partialDays: 0.25, ransomDays: 3,
  moneySec: 1.5, moneyCap: 0.3, followersPct: 0.01, repLoss: 0.25, ransomMul: 3,
  tiPerSev: 0.5, maxPerTick: 20,
  eraByPlace: { home:1, room:2, local:3, microdc:3, tier3:4, hyper:4 },
  repStart: 50, repRegenPerDay: 0.5, repArpu: [0.8, 1.2],
  logMax: 80, mapFxMax: 3, rateWindowS: 60, uptimeWindowS: 300, dashBuckets: 18, dashBucketS: 10,
  threat: [0.12, 0.27, 0.38]                 // seuils de menace (chance moyenne de réussite pondérée)
};
// v1.3.0 : chaque achat de sécurité payé en $ (outil, niveau de pare-feu, version de Debian) rend les suivants
// growth fois plus chers (on finissait la sécurité trop vite)
const SEC_COST = { growth:1.15 };
// Pare-feu : 4 emplacements, chacun améliorable par niveaux ; coût × slotGrowth^emplacement
const FIREWALL = { slots:4, slotGrowth:1.5, levels:[
  { id:'nft',  cost:500,   def:{ net:.25, ssh:.15, ddos:.05 } },
  { id:'opn',  cost:6000,  def:{ net:.35, ssh:.25, ddos:.1, web:.05 } },
  { id:'ha',   cost:8e4,   def:{ net:.45, ssh:.3, ddos:.2, web:.1 } },
  { id:'ngfw', cost:1e6,   def:{ net:.55, ssh:.4, ddos:.25, web:.25, malware:.1, apt:.05 } },
  { id:'edge', cost:1.5e7, def:{ net:.6, ssh:.45, ddos:.5, web:.3, malware:.15, apt:.1 } } ] };
// grp : mon (supervision) | hard (durcissement) · def = baisse de réussite par vecteur · detect = détection · monthly = abonnement
const SEC_ITEMS = [
  { id:'fail2ban',   grp:'mon',  cost:200,    def:{ ssh:.4, auth:.2 } },
  { id:'zabbix',     grp:'mon',  cost:2500,   detect:.1, ui:'uptime' },
  { id:'promgraf',   grp:'mon',  cost:12000,  detect:.1, ui:'dash', req:'zabbix' },
  { id:'crowdsec',   grp:'mon',  cost:20000,  def:{ net:.15, ssh:.2, web:.15, auth:.15 } },
  { id:'suricata',   grp:'mon',  cost:40000,  def:{ net:.2, web:.15, malware:.15 }, detect:.05 },
  { id:'wazuh',      grp:'mon',  cost:9e5,    def:{ malware:.25, apt:.15, human:.1, auth:.1 }, detect:.15, req:'promgraf' },
  { id:'soc',        grp:'mon',  cost:8e6,    def:{ net:.1, ssh:.1, web:.1, ddos:.1, auth:.1, malware:.15, human:.1, zeroday:.1, supply:.1, apt:.2 }, detect:.3, monthly:3e5, req:'wazuh' },
  { id:'noroot',     grp:'hard', cost:150,    def:{ ssh:.2 } },
  { id:'sshkeys',    grp:'hard', cost:300,    def:{ ssh:.35 } },
  { id:'unattended', grp:'hard', cost:1500,   def:{ malware:.05 }, autopatch:'low' },
  { id:'debsecan',   grp:'hard', cost:2000,   scanner:true },
  { id:'apparmor',   grp:'hard', cost:5000,   def:{ malware:.2, zeroday:.1 } },
  { id:'auditd',     grp:'hard', cost:20000,  def:{ apt:.1 }, detect:.05 },
  { id:'mfa',        grp:'hard', cost:50000,  def:{ auth:.4, human:.2 } },
  { id:'cis',        grp:'hard', cost:60000,  def:{ net:.05, ssh:.1, web:.05, auth:.05, malware:.05 } },
  { id:'waf',        grp:'hard', cost:120000, def:{ web:.45 }, webMitig:true },
  { id:'vlan',       grp:'hard', cost:250000, def:{ malware:.15, apt:.15 } },
  { id:'awareness',  grp:'hard', cost:300000, def:{ human:.45 } },
  { id:'vault',      grp:'hard', cost:400000, def:{ auth:.2, supply:.1 } }
];
// dist-upgrade : version de Debian de tout le parc (all = défense ajoutée à chaque vecteur)
const DEBIAN = [
  { v:12, code:'bookworm', cost:0,   all:0 },
  { v:13, code:'trixie',   cost:5000, all:.04 },
  { v:14, code:'forky',    cost:5e5,  all:.08 },
  { v:15, code:'duke',     cost:5e7,  all:.12 } ];
// Arbre de recherche payé en Threat Intel (req = prérequis)
const RESEARCH = [
  { id:'tifeed',     cost:20,  tiMul:1.5 },
  { id:'geoblock',   cost:40,  def:{ net:.1 } },
  { id:'ratelimit',  cost:40,  def:{ ddos:.15 } },
  { id:'honeypot',   cost:60,  req:'tifeed', tiAdd:1 },
  { id:'hardkernel', cost:80,  def:{ malware:.1, zeroday:.1 } },
  { id:'preprod',    cost:100, noRegression:true },
  { id:'livepatch',  cost:150, req:'hardkernel', livepatch:true },
  { id:'sandbox',    cost:150, req:'hardkernel', def:{ malware:.15 } },
  { id:'anycast',    cost:200, req:'ratelimit', def:{ ddos:.25 } },
  { id:'ansible',    cost:250, req:'preprod', autopatch:'all' },
  { id:'redteam',    cost:400, req:'sandbox', def:{ zeroday:.25, apt:.1 }, discover:1 },
  { id:'zerotrust',  cost:500, req:'geoblock', def:{ auth:.2, apt:.15 } },
  { id:'bugbounty',  cost:800, req:'redteam', discover:2 } ];

/* === DATA: CVE === */
const CVE = {
  meanDays: 7,                 // une nouvelle CVE tous les ~7 jours en jeu
  mineShare: 0.85,             // part des CVE qui touchent un paquet de notre parc
  pocDays: [2, 5], exploitDays: [2, 6], zeroDayChance: 0.06, zeroFixDays: [3, 8],
  risk: { pub: 0.3, poc: 1, exploited: 2 }, mitigMul: 0.4, exploitTargetBoost: 3, vulnMax: 3,
  // Patch d'une CVE sur tout le parc = patchIncomeSec secondes de revenus × patchGrowth^(patchs déjà faits ce mois-ci)
  patchIncomeSec: 8, patchGrowth: 1.5, patchMin: 50, mitigShare: 0.3,
  rebootDays: 0.25, regression: 0.05, regressionDays: 1, scanDays: 1,
  autoLowDays: 1, autoAllDays: 2, maxKept: 60, discoverPerDay: 0.08, rssCount: 8,
  legendChancePerDay: 0.06, legendPocDays: 0.5, legendExploitDays: 2 };
// cat = vecteur aggravé par une CVE non corrigée · reboot = patch avec redémarrage · ver = modèle de version ({d} = Debian, {n} = révision)
const PACKAGES = {
  'linux':          { cat:'malware', reboot:true, kernel:true, ver:'6.1.0-{n}' },
  'openssh-server': { cat:'ssh',     ver:'1:9.2p1-2+deb{d}u{n}' },
  'openssl':        { cat:'net',     reboot:true, ver:'3.0.15-1~deb{d}u{n}' },
  'nginx':          { cat:'web',     ver:'1.22.1-9+deb{d}u{n}' },
  'apache2':        { cat:'web',     ver:'2.4.62-1~deb{d}u{n}' },
  'bind9':          { cat:'ddos',    ver:'1:9.18.28-1~deb{d}u{n}' },
  'postfix':        { cat:'human',   ver:'3.7.11-0+deb{d}u{n}' },
  'sudo':           { cat:'malware', ver:'1.9.13p3-1+deb{d}u{n}' },
  'glibc':          { cat:'malware', reboot:true, ver:'2.36-9+deb{d}u{n}' },
  'php8.2':         { cat:'web',     ver:'8.2.26-1~deb{d}u{n}' },
  'liblog-java':    { cat:'web',     ver:'2.19.0-{n}+deb{d}u1' },
  'nic-firmware':   { cat:'apt',     reboot:true, ver:'20230210-5+deb{d}u{n}' },
  'bmc-firmware':   { cat:'supply',  reboot:true, ver:'2.86-{n}' },
  'qemu':           { cat:'apt',     reboot:true, ver:'1:7.2+dfsg-7+deb{d}u{n}' },
  'proxmox-ve':     { cat:'apt',     ver:'8.3.{n}' },
  'pve-manager':    { cat:'web',     ver:'8.3.{n}' },
  'ceph':           { cat:'supply',  ver:'17.2.{n}-pve1' } };
// paquets installés selon le palier (index TIERS)
const BASE_PKGS = ['linux','openssh-server','openssl','sudo','glibc'];
const TIER_PKGS = [
  ['nginx'], ['nginx','postfix'], ['apache2','php8.2'], ['nginx','bind9','postfix'],
  ['nginx','apache2','liblog-java','nic-firmware','bmc-firmware'], ['nginx','bind9','liblog-java','nic-firmware','bmc-firmware'],
  ['qemu','proxmox-ve','pve-manager','ceph','bmc-firmware'] ];
// types de failles : score CVSS min–max · poids par paquet
const CVE_KINDS = { rce:[8,10], privesc:[7,8.8], bypass:[5.5,8.2], dos:[5,7.5], leak:[3,6.8] };
const PKG_KINDS = { 'linux':['privesc','dos'], 'glibc':['privesc','rce'], 'sudo':['privesc'], 'openssl':['leak','dos','rce'],
  'openssh-server':['rce','bypass'], 'nginx':['rce','dos','leak'], 'apache2':['rce','bypass','leak'], 'php8.2':['rce','bypass'],
  'bind9':['dos'], 'postfix':['rce','leak'], 'liblog-java':['rce'], 'nic-firmware':['rce','dos'], 'bmc-firmware':['bypass','rce'],
  'qemu':['privesc','rce'], 'proxmox-ve':['bypass','privesc'], 'pve-manager':['bypass','leak'], 'ceph':['dos','leak'] };
// CVE « légendaires » (noms parodiques), déclenchées une fois quand l'ère est atteinte
const LEGENDS = [
  { id:'heartbleed',  pkg:'openssl',        kind:'leak',    cvss:9.1, era:2 },
  { id:'regresshion', pkg:'openssh-server', kind:'rce',     cvss:8.8, era:2 },
  { id:'dirtycow',    pkg:'linux',          kind:'privesc', cvss:7.8, era:3 },
  { id:'log4shell',   pkg:'liblog-java',    kind:'rce',     cvss:10,  era:3 } ];

/* === DATA: team (équipe) === */
// salary = salaire mensuel au niveau junior · max = effectif maximum · phase = rôle actif à partir de cette phase du jeu
const ROLES = [
  { id:'sysadmin',  icon:'🧑‍💻', salary:3000, max:6 },
  { id:'neteng',    icon:'🌐', salary:3500, max:4 },
  { id:'soc',       icon:'🕵️', salary:4000, max:6 },
  { id:'pentester', icon:'🗡️', salary:5000, max:4 },
  { id:'dctech',    icon:'🔧', salary:2800, max:6 },
  { id:'sales',     icon:'💼', salary:4000, max:5 },
  { id:'ciso',      icon:'🛡️', salary:9000, max:1 },
  { id:'dpo',       icon:'⚖️', salary:7000, max:1 },
  { id:'drp',       icon:'🔁', salary:6000, max:2 }
];
// niveaux d'expérience : mul = efficacité · sal = multiplicateur de salaire
const STAFF = { levels:[ { key:'junior', mul:1, sal:1 }, { key:'confirmed', mul:1.6, sal:1.8 }, { key:'senior', mul:2.2, sal:3 } ],
  hireMonths:1, trainMonths:2,
  // effets par point d'efficacité
  netengFw:0.08, socDetect:0.05, pentestRisk:0.08, pentestRiskMin:0.4, pentestDiscover:0.03,
  dctechBreak:0.75, dctechDown:0.12, dctechDownMax:0.6, sysFixPerDay:1.5, sysCheckEvery:5 };
const FIRST_NAMES = ['Camille','Léa','Hugo','Yanis','Inès','Lucas','Manon','Nathan','Sarah','Théo','Chloé','Mehdi','Julie','Karim','Emma','Louis','Amira','Noah','Zoé','Bastien','Lina','Malik','Clara','Enzo'];

/* === DATA: ops (sauvegardes, check-ups, dette technique, sécurité physique) === */
// scale = multiplicateur de coût selon le type de lieu
const OPS = {
  scale: { home:1, room:2, local:5, microdc:15, tier3:60, hyper:300 },
  debtPerDay: 0.6, debtPerMachine: 0.02, debtMax: 100, debtPerIssue: 12,
  debtAttack: 0.2,                 // réussite des attaques × (1 + debtAttack × dette/100)
  breakChance: 0.15, breakDays: 1, // panne quotidienne possible : chance × dette/100
  checkSec: 4, fixIncomeSec: 8, fixMin: 30, sysFixDays: 1,
  testDays: 1, testValidDays: 30, restoreDays: 0.5, restoredLoss: 0.1,
  maintPerMachine: 25, maintBreak: 0.4, maintDown: 0.5,
  outageChurn: 0.02                // départs de visiteurs par seconde à 100 % d'indisponibilité
};
const ISSUES = [
  { id:'smart',   w:12 }, { id:'tls',     w:8 },  { id:'updates', w:10 }, { id:'backup', w:10, backup:true },
  { id:'raid',    w:14 }, { id:'fan',     w:8 },  { id:'disk',    w:9 },  { id:'ntp',    w:5 },
  { id:'logs',    w:5 },  { id:'psu',     w:12 }, { id:'cert',    w:7 },  { id:'zombie', w:6 } ];
// Sauvegardes par lieu : setup × scale du lieu · perMachine = coût mensuel par machine · restore = [non testée, testée]
const BACKUPS = [
  { id:'none',  setup:0,     perMachine:0,  restore:[0, 0] },
  { id:'local', setup:400,   perMachine:10, restore:[0.5, 0.8] },
  { id:'b321',  setup:3000,  perMachine:30, restore:[0.75, 0.95] },
  { id:'immut', setup:25000, perMachine:60, restore:[0.9, 0.995] } ];
// Sécurité physique par lieu : cost × scale du lieu · def = défense contre les intrusions · monthly = gardiennage (× scale)
const PHYS = [
  { id:'none',    cost:0,     def:0,    monthly:0 },
  { id:'lock',    cost:300,   def:0.3,  monthly:0 },
  { id:'badge',   cost:5000,  def:0.5,  monthly:0 },
  { id:'cctv',    cost:4e4,   def:0.65, monthly:500 },
  { id:'guards',  cost:2e5,   def:0.8,  monthly:8000 },
  { id:'bio',     cost:1.5e6, def:0.9,  monthly:8000 },
  { id:'mantrap', cost:1e7,   def:0.96, monthly:12000 } ];
const CHECK_LINES = ['smartctl -a /dev/nvme0', 'openssl x509 -checkend 2592000', 'apt list --upgradable', 'borg check /srv/backup',
  'cat /proc/mdstat', 'sensors', 'df -h', 'chronyc tracking', 'journalctl -p err -b', 'ipmitool sdr', 'systemctl --failed', 'ps aux --sort=-%cpu'];

/* === DATA: entreprise === */
const COMPANY = { nameMax:24, colors:['#39ff88','#22e6ff','#ff3df0','#ffd447','#ffa53d','#b388ff','#ff4d6a'], unlock:'microdc' };

/* === DATA: proxmox === */
// Un nœud Proxmox héberge des VM Debian : les VM libres produisent des followers, les VM louées servent les clients.
// vmFps = followers/s par VM libre · vmBase × vmGrowth^(VM du nœud) = prix d'une VM · vmStart = VM incluses · vmMax = capacité
// Les VM des clients sont réparties en remplissant les nœuds dans l'ordre : un nœud qui tombe ne touche que ses clients.
// Attaque partielle = service dégradé (pas d'interruption pour les clients) · patch avec cluster = migration à chaud
const PVE = { vmFps:1200, vmBase:5e6, vmGrowth:1.25, vmStart:2, vmMax:8, vmW:60,
  clusterNodes:3, clusterVm:2, clusterVmLvl:1,   // cluster (corosync) : +2 VM par nœud, migration à chaud ; +1 VM par niveau suivant
  cephFps:1.15, cephFpsLvl:0.05, cephBreak:0.5, cephBreakLvl:0.9,   // Ceph : +15 % de prod des VM, pannes 2× plus courtes ; +5 % et pannes ×0,9 par niveau suivant
  haRestartMin:1, haRestartLvl:0.75 };   // HA : une VM tombée redémarre ailleurs en ~3 min ; ×0,75 par niveau suivant

/* === DATA: clients === */
// rev = revenu mensuel d'une VM : max(vmRevMin, vmRevSec × revenus/s des followers) × mul du segment × mul du SLA
// sla : v = disponibilité promise (%) · credit = part du mois remboursée en cas de violation · ha = exige la HA Proxmox
const CLIENTS = { firstDays:1, offerDays:4, offerLife:[6,10], offersMax:3, months:[3,12],
  vmRevMin:2e6, vmRevSec:8, revJitter:0.2, certBonus:1.3,   // vmRevSec 40 → 8 en v1.6.0 (les clients écrasaient tout le reste)
  // v1.6.0 : nombre de clients max par datacenter, et clients qui grandissent avec le plus grand datacenter possédé
  cap:{ microdc:20, tier3:40, hyper:80 },
  stages:[ { vms:[1, 4],  sla:[0, 1], certs:[0, 1], pra:0,   cont:0,   mul:1 },     // micro-datacenter
           { vms:[4, 12], sla:[0, 3], certs:[1, 2], pra:0.4, cont:0,   mul:1.5 },   // Tier III
           { vms:[10, 40], sla:[1, 3], certs:[2, 3], pra:1,  cont:0.7, mul:2 } ],     // hyperscale
  stageMix:[[1], [0.35, 0.65], [0.2, 0.3, 0.5]],   // chances d'une offre de chaque étape selon ton plus grand datacenter
  extraCerts:['iso27001', 'soc2', 'pcidss', 'iso14001'], certExtra:1.1, contBonus:1.1, praBonus:1.1,   // 1re certification ×certBonus, suivantes ×certExtra
  sla:[ { v:99.5, mul:1, credit:0.1 }, { v:99.9, mul:1.25, credit:0.15 }, { v:99.95, mul:1.5, credit:0.2 }, { v:99.99, mul:2, credit:0.3, ha:true } ],
  satStart:70, satOk:6, satViol:10, satLeak:5, satLeakSens:10, satCertLost:30, quitBelow:25, quitChance:0.35, renewMin:55, renewBoost:1.08,
  leakCats:['web','auth','malware','human','apt','supply','zeroday','phys'],   // attaques qui exfiltrent des données
  salesOffer:0.3, salesRev:0.05, salesMax:2, dpoLeak:0.5, gamingDdos:0.4,
  minPerSec:6,      // minutes d'indisponibilité client par seconde d'arrêt d'un nœud (snapshots Proxmox : les VM repartent bien avant la machine)
  cancelMonths:1 };
// cert = certification exigée (certChance = probabilité) · sens = données sensibles (fuite plus grave)
const SEGMENTS = [
  { id:'startup', icon:'🚀', vms:[1,3],  size:0,   mul:1,   sla:[0,1], w:3 },
  { id:'ecom',    icon:'🛒', vms:[2,5],  size:0.3, mul:1.4, sla:[1,2], w:2.5, cert:'pcidss', certChance:0.6 },
  { id:'gaming',  icon:'🎮', vms:[3,8],  size:0.5, mul:1.2, sla:[1,2], w:2, ddos:true },
  { id:'health',  icon:'🏥', vms:[2,6],  size:0.4, mul:2,   sla:[1,3], w:1.5, cert:'hds', certChance:1, sens:true },
  { id:'bank',    icon:'🏦', vms:[4,10], size:0.7, mul:2.5, sla:[2,3], w:1, cert:'iso27001', certChance:1, sens:true },
  { id:'intl',    icon:'🌍', vms:[4,12], size:0.8, mul:2.2, sla:[1,3], w:1, cert:'soc2', certChance:0.8 },
  { id:'public',  icon:'🏛️', vms:[5,14], size:1,   mul:3,   sla:[2,3], w:0.6, cert:'secnum', certChance:1, sens:true } ];
const CLIENT_NAMES = { pre:['Nova','Pixel','Hexa','Blue','Orbi','Kiwi','Lumen','Quanta','Vertex','Zen','Atlas','Echo','Iris','Nexa','Opal','Sigma','Terra','Volt'],
  suf:{ startup:['Lab','.io','AI','Soft'], ecom:['Shop','Market','Store'], gaming:['Games','Arena','Play'], health:['Santé','Care','Med'],
    bank:['Bank','Pay','Finance'], intl:['Global','Corp','Group'], public:['Admin','Agence','Gouv'] } };

/* === DATA: certifications === */
// Chaque datacenter (micro-DC, Tier III, campus) a ses propres certifications.
// cost = audit initial · days = durée de l'audit · audit annuel = annual × cost (facturé chaque mois, catégorie Audits)
// req : staff (rôles), sec (mesures), rs (recherche), phys / backup (niveau min. dans chaque datacenter), debian, up (améliorations), cert, place
// kwhMul = baisse du prix de l'électricité du datacenter · revMul = bonus sur les contrats hébergés dans ce datacenter · breach = peut être suspendue après un incident grave
const CERT = { annual:0.2, breachChance:0.35, cisoBreach:0.5, dcTypes:['microdc','tier3','hyper'] };
const CERTS = [
  { id:'iso27001', icon:'🔐', cost:1e8,   days:6,  breach:true, revMul:1.05, req:{ staff:['ciso'], sec:['mfa','auditd','cis'], phys:2, backup:2 } },
  { id:'pcidss',   icon:'💳', cost:2e8,   days:6,  breach:true, req:{ sec:['waf','mfa','vlan'], phys:2 } },
  { id:'hds',      icon:'🏥', cost:3e8,   days:8,  breach:true, req:{ cert:['iso27001'], staff:['dpo'], sec:['vault'], backup:3 } },
  { id:'soc2',     icon:'📋', cost:4e8,   days:8,  breach:true, req:{ cert:['iso27001'], staff:['soc'], sec:['wazuh'] } },
  { id:'secnum',   icon:'🇫🇷', cost:4e9,  days:15, breach:true, req:{ cert:['iso27001','hds'], staff:['ciso','dpo'], sec:['soc'], rs:['zerotrust'], phys:5, debian:2 } },
  { id:'iso50001', icon:'⚡', cost:5e7,   days:5,  kwhMul:0.9,  req:{ up:['green','freecool'] } },
  { id:'iso14001', icon:'🌱', cost:1e8,   days:5,  kwhMul:0.95, req:{ cert:['iso50001'], up:['solar'] } },
  { id:'tier3',    icon:'🏛️', cost:2e9,   days:10, revMul:1.1,  req:{ types:['tier3','hyper'], staff:['dctech'], up:['keepalived','geodns'], phys:4, power:2 } },
  { id:'tier4',    icon:'🏰', cost:2e10,  days:15, revMul:1.15, req:{ cert:['tier3'], up:['pveha'], phys:6, backup:3, power:3, pra:true } } ];

/* === DATA: alimentation secourue (par lieu) === */
// cost et monthly × OPS.scale du lieu · ups = arrêt divisé par 2 (extinction propre) · genset = absorbe les coupures du secteur
// dual (2N) = absorbe aussi la panne d'une chaîne électrique interne (chainFail des pannes de courant)
const POWER = [
  { id:'none',   cost:0,    monthly:0 },
  { id:'ups',    cost:1500, monthly:20,   halve:true },
  { id:'genset', cost:3e4,  monthly:400,  absorb:true },
  { id:'dual',   cost:6e5,  monthly:4000, absorb:true, chain:true } ];

/* === DATA: incidents === */
// perDay = chance par jour et par lieu · timerDays = délai pour décider (sinon : attendre) · freeMonths = pas d'incident au début
// payIncomeSec = intervention d'urgence en secondes de revenus (min payMin × scale du lieu) · payOut = part de l'arrêt qui reste après intervention
const INCIDENT = { perDay:{ home:0.004, room:0.006, local:0.01, microdc:0.015, tier3:0.02, hyper:0.025 }, timerDays:1.5, freeMonths:2,
  payMin:400, payOut:0.15, chainFail:0.3, insurance:0.5, coolPerLvl:0.15, debtMul:0.02, throttle:0.5 };
// out = arrêt du lieu (jours) si on attend · dmg = part des machines détruites · steal = machines volées · leak = fuite de données
// pay = coût en secondes de revenus · dc = datacenters seulement · auto = qui le règle tout seul
const INCIDENTS = [
  { id:'power',     icon:'⚡', w:3,   out:[0.5, 1.5], pay:30 },
  { id:'heat',      icon:'🌡️', w:2,   out:[0.5, 1],   pay:40, dc:true, throttle:true },
  { id:'fiber',     icon:'✂️', w:2,   out:[0.5, 2],   pay:25 },
  { id:'hwbatch',   icon:'💽', w:2,   out:[1, 2],     pay:30, dc:true, part:0.3, auto:'dctech' },
  { id:'intrusion', icon:'🥷', w:1,   out:[0, 0],     pay:20, dc:true, steal:1, auto:'phys' },
  { id:'insider',   icon:'🕴️', w:0.8, out:[0, 0],     pay:35, dc:true, leak:true, auto:'soc' },
  { id:'fire',      icon:'🔥', w:0.4, out:[2, 4],     pay:80, dc:true, dmg:0.25 },
  { id:'flood',     icon:'🌊', w:0.4, out:[1, 3],     pay:60, dc:true, dmg:0.15 } ];

/* === DATA: PRA (plan de reprise d'activité) === */
// Lien entre deux datacenters (fibre noire) : cost = base + perKm × distance · monthly = abonnement (catégorie Internet)
// sync = réplication synchrone (RPO 0) si distance ≤ syncKm · rto = minutes d'interruption client lors d'une bascule
// ok = chance de réussite d'une bascule [non testée, testée] · tested = validité d'un exercice réussi (jours)
const PRA = { base:2e7, perKm:2e4, monthlyBase:2e5, monthlyPerKm:50, syncKm:400, rto:{ sync:5, async:30 }, rpoSat:{ sync:0, async:3 },
  ok:[0.75, 0.97], drpOk:0.05, drpRto:0.5, testedDays:90, drillDays:1, drillIncomeSec:60, drillMin:1e6, drillTi:40, drillRep:3, drillDebt:20 };

/* === DATA: succès === */
// cat = catégorie · secret = affiché « ??? » tant qu'il n'est pas débloqué · chaque succès donne bonus × production (cumul additif)
const ACH = { bonus:0.01, checkEverySec:1 };
const ACH_CATS = ['click','eco','machines','places','sec','ops','clients','certs','fun','secret'];
const ACHIEVEMENTS = [
  { id:'hello',     cat:'click', icon:'👋', test: () => S.clicks >= 1 },
  { id:'click100',  cat:'click', icon:'🖱️', test: () => S.clicks >= 100 },
  { id:'click1k',   cat:'click', icon:'⌨️', test: () => S.clicks >= 1e3 },
  { id:'click10k',  cat:'click', icon:'🦾', test: () => S.clicks >= 1e4 },
  { id:'click100k', cat:'click', icon:'🤖', test: () => S.clicks >= 1e5 },
  { id:'crit1',     cat:'click', icon:'⚡', test: () => S.crits >= 1 },
  { id:'crit100',   cat:'click', icon:'💥', test: () => S.crits >= 100 },
  { id:'combo25',   cat:'click', icon:'🔥', test: () => S.bestCombo >= 25 },
  { id:'combo50',   cat:'click', icon:'🌋', test: () => S.bestCombo >= 50 },
  { id:'money1k',   cat:'eco', icon:'💵', test: () => S.totalMoney >= 1e3 },
  { id:'money1m',   cat:'eco', icon:'💰', test: () => S.totalMoney >= 1e6 },
  { id:'money1b',   cat:'eco', icon:'🏦', test: () => S.totalMoney >= 1e9 },
  { id:'money1t',   cat:'eco', icon:'🪙', test: () => S.totalMoney >= 1e12 },
  { id:'fol1k',     cat:'eco', icon:'👥', test: () => S.followers >= 1e3 },
  { id:'fol1m',     cat:'eco', icon:'📣', test: () => S.followers >= 1e6 },
  { id:'fol1b',     cat:'eco', icon:'🌍', test: () => S.followers >= 1e9 },
  { id:'bill1',     cat:'eco', icon:'🧾', test: () => S.stats.billsPaid > 0 },
  { id:'monet',     cat:'eco', icon:'📈', test: () => UPGRADES.filter(u => u.cat === 'monet').every(u => lvl(u.id) >= u.max) },
  { id:'first',     cat:'machines', icon:'🍓', test: () => S.stats.bought >= 1 },
  { id:'homelab',   cat:'machines', icon:'🏠', test: () => placeUsed('home') >= PLACE_TYPES.home.slots },
  { id:'m25',       cat:'machines', icon:'🗄️', test: () => S.machines.length >= 25 },
  { id:'m100',      cat:'machines', icon:'🏗️', test: () => S.machines.length >= 100 },
  { id:'m500',      cat:'machines', icon:'🏭', test: () => S.machines.length >= 500 },
  { id:'evolve',    cat:'machines', icon:'⬆️', test: () => S.stats.evolved >= 1 },
  { id:'maxed',     cat:'machines', icon:'🧠', test: () => S.machines.some(allMaxed) },
  { id:'milestone', cat:'machines', icon:'🎯', test: () => (G.prod.mul || []).some(x => x > 1) },
  { id:'proxmox',   cat:'machines', icon:'🧊', test: () => S.machines.some(isPve) },
  { id:'vm50',      cat:'machines', icon:'🐧', test: () => S.machines.reduce((a, m) => a + (m.vms || 0), 0) >= 50 },
  { id:'room',      cat:'places', icon:'🏢', test: () => S.places.some(p => p.type === 'room') },
  { id:'local',     cat:'places', icon:'🏭', test: () => S.places.some(p => p.type === 'local') },
  { id:'microdc',   cat:'places', icon:'🏬', test: () => S.places.some(p => p.type === 'microdc') },
  { id:'tier3',     cat:'places', icon:'🏛️', test: () => S.places.some(p => p.type === 'tier3') },
  { id:'hyper',     cat:'places', icon:'🌐', test: () => S.places.some(p => p.type === 'hyper') },
  { id:'regions5',  cat:'places', icon:'🗺️', test: () => new Set(S.places.map(p => p.region)).size >= 5 },
  { id:'conts3',    cat:'places', icon:'✈️', test: () => new Set(S.places.map(p => placeCont(p))).size >= 3 },
  { id:'conts5',    cat:'places', icon:'🌏', test: () => new Set(S.places.map(p => placeCont(p))).size >= 5 },
  { id:'block100',  cat:'sec', icon:'🛡️', test: () => S.stats.attacks.blocked >= 100 },
  { id:'block10k',  cat:'sec', icon:'🏰', test: () => S.stats.attacks.blocked >= 1e4 },
  { id:'ddos100',   cat:'sec', icon:'🌊', test: () => (S.stats.attackTypes.ddos || 0) + (S.stats.attackTypes.megaddos || 0) >= 100 },
  { id:'calm',      cat:'sec', icon:'😌', test: () => S.machines.length >= 10 && S.gameTime - (S.sec.lastSuccess || 0) >= MONTH_SEC },
  { id:'fwmax',     cat:'sec', icon:'🧱', test: () => S.sec.fw.some(l => l >= FIREWALL.levels.length) },
  { id:'forky',     cat:'sec', icon:'🐧', test: () => (S.sec.debian || 0) >= 2 },
  { id:'cve10',     cat:'sec', icon:'🩹', test: () => S.stats.cvePatched >= 10 },
  { id:'legend',    cat:'sec', icon:'🦠', test: () => S.stats.legendsSurvived >= 1 },
  { id:'research',  cat:'sec', icon:'🧪', test: () => RESEARCH.every(r => hasRs(r.id)) },
  { id:'checkup',   cat:'ops', icon:'🩺', test: () => (S.stats.checkups || 0) >= 1 },
  { id:'fix10',     cat:'ops', icon:'🔧', test: () => (S.stats.issuesFixed || 0) >= 10 },
  { id:'backup',    cat:'ops', icon:'💾', test: () => (S.stats.restoresSaved || 0) >= 1 },
  { id:'genset',    cat:'ops', icon:'🔋', test: () => S.places.some(p => (p.power || 0) >= 2) },
  { id:'staff10',   cat:'ops', icon:'👥', test: () => S.staff.length >= 10 },
  { id:'senior',    cat:'ops', icon:'🎓', test: () => S.staff.some(x => x.lvl >= 2) },
  { id:'incident5', cat:'ops', icon:'🚒', test: () => (S.stats.incidents || 0) >= 5 },
  { id:'failover',  cat:'ops', icon:'🔁', test: () => (S.stats.failovers || 0) >= 1 },
  { id:'drill',     cat:'ops', icon:'🎯', test: () => (S.stats.drills || 0) >= 1 },
  { id:'company',   cat:'clients', icon:'🏢', test: () => !!S.company },
  { id:'client1',   cat:'clients', icon:'🤝', test: () => (S.stats.clients || 0) >= 1 },
  { id:'client10',  cat:'clients', icon:'📇', test: () => (S.stats.clients || 0) >= 10 },
  { id:'sla9999',   cat:'clients', icon:'💎', test: () => S.clients.list.some(c => c.sla === 3) },
  { id:'b2b',       cat:'clients', icon:'💼', test: () => clientsIncomeSec() > 0 && clientsIncomeSec() > incomePerSec() },
  { id:'iso27001',  cat:'certs', icon:'🔐', test: () => hasCert('iso27001') },
  { id:'hds',       cat:'certs', icon:'🏥', test: () => hasCert('hds') },
  { id:'secnum',    cat:'certs', icon:'🇫🇷', test: () => hasCert('secnum') },
  { id:'tier4',     cat:'certs', icon:'🏰', test: () => hasCert('tier4') },
  { id:'cert5',     cat:'certs', icon:'📜', test: () => certCount() >= 5 },
  { id:'golden1',   cat:'fun', icon:'✨', test: () => (S.stats.golden || 0) >= 1 },
  { id:'golden50',  cat:'fun', icon:'🌟', test: () => (S.stats.golden || 0) >= 50 },
  { id:'storm',     cat:'fun', icon:'🌪️', test: () => !!S.storm.done },
  { id:'ngplus',    cat:'fun', icon:'♻️', test: () => (S.ngp.n || 0) > 0 },
  { id:'answer',    cat:'fun', icon:'🐬', secret:true, test: () => S.machines.length === 42 },
  { id:'insomnia',  cat:'secret', icon:'🌙', secret:true, test: () => { const hr = new Date().getHours(); return hr >= 2 && hr < 5 && S.playTime > 60; } },
  { id:'proxy',     cat:'secret', icon:'🪄', secret:true, test: () => !!eggMachine('proxy') },
  { id:'founder',   cat:'secret', icon:'👑', secret:true, test: () => !!eggMachine('founder') },
  { id:'pve',       cat:'secret', icon:'🧊', secret:true, test: () => !!eggMachine('pve') },
  { id:'sandwich',  cat:'secret', icon:'🥪', secret:true, test: () => !!S.flags.sandwich },
  { id:'moo',       cat:'secret', icon:'🐄', secret:true, test: () => !!S.flags.moo },
  { id:'konami',    cat:'secret', icon:'🎮', secret:true, test: () => !!S.flags.konami },
  { id:'rmrf',      cat:'secret', icon:'☠️', secret:true, test: () => !!S.flags.rmrf } ];

/* === DATA: easter eggs === */
// host = nom de machine (casse et espaces ignorés) · tier = palier exigé · ddos = baisse globale de réussite DDoS · click = bonus de clic
// pve (v1.2.0) : vm = places de VM en plus sur ce nœud · fps = bonus de production de ses VM
// Entreprise nommée Jul-IT (le bêta-testeur) : +5 % de followers, −5 % sur les factures
const COMPANY_EGG = { name:'jul-it', fps:0.05, bill:0.95, color:'#ff4d6a' };
const EGGS = { proxy:{ host:'proxy-rasp', tier:'rpi', ddos:0.05 }, founder:{ host:'po-mmariet', tier:'pc', click:0.1 }, pve:{ host:'proxmox', tier:'pve', vm:2, fps:0.15 } };
const EGG_ICON = { proxy:'🪄', founder:'👑', pve:'🧊' };
const KONAMI = ['up','up','down','down','left','right','left','right','b','a'];

/* === DATA: paquet doré === */
// apparaît toutes les minSec–maxSec (temps réel), traverse l'écran en lifeSec ; récompenses : w = poids
const GOLD = { minSec:120, maxSec:300, lifeSec:9, buffSec:30, mult:7, bountySec:90, bountyMin:100, tiBase:30, followersPct:0.1,
  rewards:[ { id:'bounty', w:3 }, { id:'frenzy', w:2 }, { id:'clickfrenzy', w:2 }, { id:'ti', w:1.5 }, { id:'viral', w:1.5 } ] };

/* === DATA: fil d'actu === */
const NEWS = { count:6, secPerChar:0.13 };

/* === DATA: fin du jeu (Bouclier mondial, La Grande Tempête) === */
// Objectif : un campus hyperscale sur chacun des 5 continents, reliés en PRA maillé (un seul réseau, chaque campus relié à
// au moins 2 autres), ISO 27001 + HDS + SecNumCloud actives, SOC 24/7 (SOC managé + 3 analystes SOC).
const ENDGAME = { conts:['europe','amerique','asie','afrique','oceanie'], meshMin:2, certs:['iso27001','hds','secnum'], socStaff:3 };
// Tempête : durée en secondes (temps réel), phases [début s, paquets/s], dégâts d'un paquet au bouclier (%),
// soin par paquet touché, part interceptée automatiquement selon la défense moyenne.
// v1.3.0 : plus de paquets et défaite possible (bouclier à 0 → retour à la sauvegarde d'avant la tempête).
// Blindage = 1 + armorDef × défense moyenne + armorCert × part des certifications obtenues : divise les dégâts.
const STORM = { durSec:150, phases:[[0, 3], [25, 7], [80, 11], [130, 16]], dmg:1.1, heal:0.4, autoMax:0.75, maxPackets:110, flySec:[2.2, 3.6],
  armorDef:2, armorCert:2.5 };
// Renaissance : points d'héritage, bonus permanents par point
const LEGACY = { base:10, perAch:0.2, perCert:1, perClient:0.2, perHour:0.5, prod:0.04, click:0.04, money:100 };

/* === DATA: arbre de compétences === */
// Points gagnés à chaque victoire contre La Grande Tempête (une fois par partie), conservés pour toujours, choix définitifs.
// branch = colonne · cost = points · ordre = ordre de déblocage dans la branche · val = valeur de l'effet
const SKILLS = { perWin:5, finalNeed:2 };
const SKILL_TREE = [
  { id:'angel',    br:'eco',  icon:'👼', cost:1, val:5000 },     // +5 000 $ au départ (et tout de suite)
  { id:'fibre',    br:'eco',  icon:'🧵', cost:1, val:2 },        // clics ×2
  { id:'loyal',    br:'eco',  icon:'💞', cost:2, val:0.8 },      // churn ×0,8
  { id:'unicorn',  br:'eco',  icon:'🦄', cost:3, val:1.5 },      // revenus des followers ×1,5
  { id:'harden',   br:'sec',  icon:'🧱', cost:1, val:['fail2ban','noroot'] }, // mesures offertes au départ
  { id:'intel',    br:'sec',  icon:'🕵️', cost:1, val:1.5 },      // Threat Intel ×1,5
  { id:'patch',    br:'sec',  icon:'🩹', cost:2, val:0.7 },      // patchs CVE ×0,7
  { id:'zerotrust',br:'sec',  icon:'🔐', cost:3, val:0.9 },      // réussite des attaques ×0,9
  { id:'ansible',  br:'ops',  icon:'🤖', cost:1, val:1 },        // RAM niveau 1 offerte sur chaque nouvelle machine
  { id:'evofast',  br:'ops',  icon:'⏫', cost:1, val:0.75 },     // évolution ×0,75
  { id:'debt',     br:'ops',  icon:'📉', cost:2, val:0.7 },      // dette technique ×0,7
  { id:'turnkey',  br:'ops',  icon:'🏗️', cost:3, val:0.8 },      // lieux ×0,8
  { id:'network',  br:'cli',  icon:'📇', cost:1, val:1 },        // +1 offre en attente
  { id:'salesman', br:'cli',  icon:'💼', cost:1, val:1.1 },      // contrats ×1,1
  { id:'auditor',  br:'cli',  icon:'📋', cost:2, val:[0.7, 0.5] }, // audits : prix ×0,7, durée ×0,5
  { id:'pradna',   br:'cli',  icon:'🔁', cost:3, val:0.99 },     // bascule PRA ≥ 99 %
  { id:'rootworld',br:'final',icon:'🌍', cost:5, val:2 } ];      // production ×2, bouclier 2× plus solide pendant la tempête
const SKILL_BRANCHES = ['eco','sec','ops','cli'];

/* === DATA: save === */
const SAVE = { prefix:'rr.', slots:3, autosaveSec:15, exportReminderSec:3600 };

/* === DATA: admin === */
// Seul le hash de la combinaison est présent ici (jamais la séquence en clair).
const ADMIN_SEQ_SHA256 = "5d233e0b15d811b23f3b0c52b1981ab28268c68a94705a32e000ce94f93383c7";
const ADMIN = { seqLen:5, windowMs:60000, bufferMax:16, holdMs:3000, recMin:4, recMax:16,
  speeds:[1,10,100], cheatMoney:[1e3,1e6,1e9], cheatFollowers:1e3, cheatTI:100 };

/* === DATA: fx === */
const FX = { announceMs:2600, floatMax:36, particles:6, critParticles:22, shakeMs:300, vibTap:6, vibCrit:35, vibBuy:15, counterLerp:12 };

/* === DATA: audio === */
// notes : f = fréquence, f2 = glissando, d = durée (s), at = décalage (s), w = forme d'onde, g = gain
const SFX = {
  click: [{f:620, f2:880, d:.035, w:'square', g:.06}],
  crit:  [{f:660, d:.06, w:'square', g:.08}, {f:990, d:.06, at:.06, w:'square', g:.08}, {f:1320, d:.12, at:.12, w:'triangle', g:.1}],
  buy:   [{f:520, d:.06, w:'triangle', g:.12}, {f:780, d:.1, at:.06, w:'triangle', g:.12}],
  error: [{f:180, f2:120, d:.15, w:'sawtooth', g:.06}],
  toast: [{f:880, d:.05, w:'sine', g:.08}],
  root:  [{f:220, d:.08, w:'square', g:.07}, {f:330, d:.08, at:.09, w:'square', g:.07}, {f:440, d:.08, at:.18, w:'square', g:.07}, {f:880, d:.25, at:.27, w:'triangle', g:.1}],
  blip:  [{f:1000, d:.03, w:'sine', g:.08}],
  install: [{f:300, f2:600, d:.08, w:'square', g:.07}, {f:900, d:.08, at:.09, w:'triangle', g:.09}],
  upgrade: [{f:700, d:.05, w:'triangle', g:.1}, {f:1050, d:.07, at:.05, w:'triangle', g:.1}],
  evolve:  [{f:330, f2:990, d:.35, w:'sawtooth', g:.05}, {f:1320, d:.2, at:.33, w:'triangle', g:.1}],
  bill:  [{f:440, d:.06, w:'triangle', g:.08}, {f:330, d:.1, at:.07, w:'triangle', g:.08}],
  alarm: [{f:880, d:.12, w:'square', g:.06}, {f:660, d:.12, at:.14, w:'square', g:.06}, {f:880, d:.12, at:.28, w:'square', g:.06}],
  milestone: [{f:523, d:.1, w:'square', g:.08}, {f:659, d:.1, at:.1, w:'square', g:.08}, {f:784, d:.1, at:.2, w:'square', g:.08}, {f:1047, d:.35, at:.3, w:'triangle', g:.12}]
};

/* === DATA: terminal flavor === */
const TERM_CMDS = ['./deploy.sh','apt update','systemctl restart nginx','git push origin main','journalctl -fu sshd',
  'nft list ruleset','htop','rsync -a /srv backup:','certbot renew','zfs snapshot tank@now','curl -I localhost',
  'ss -tulpn','dig +short debian.org','tail -f /var/log/syslog','uptime'];

/* === DATA: views === */
const TABS = [
  {id:'map', icon:'🗺️', key:'tab_map'}, {id:'shop', icon:'🛒', key:'tab_shop'},
  {id:'security', icon:'🛡️', key:'tab_sec'}, {id:'ops', icon:'🧰', key:'tab_ops'}, {id:'more', icon:'☰', key:'tab_more'}
];
const MORE_VIEWS = [
  {id:'place', icon:'🏠', key:'view_place'}, {id:'coffee', icon:'☕', key:'view_coffee'}, {id:'shell', icon:'🐚', key:'view_shell'},
  {id:'vulnwatch', icon:'🐞', key:'view_vuln'},
  {id:'energy', icon:'⚡', key:'view_energy'}, {id:'clients', icon:'🤝', key:'view_clients'},
  {id:'team', icon:'👥', key:'view_team'}, {id:'achievements', icon:'🏆', key:'view_ach'},
  {id:'stats', icon:'📊', key:'view_stats'}, {id:'endgame', icon:'🌐', key:'view_endgame'}, {id:'skills', icon:'🌳', key:'view_skills'},
  {id:'help', icon:'❓', key:'view_help'}, {id:'releases', icon:'📰', key:'view_releases'}, {id:'settings', icon:'⚙️', key:'view_settings'}
];

/* === DATA: notes de version (Plus → Nouveautés, et fenêtre à la mise à jour) — la plus récente en premier === */
const RELEASES = [
  { v:'1.6.0', d:'2026-12-04', t:{ fr:'Clients qui grandissent', en:'Growing clients' },
    fr:['Clients : leur nombre est limité par tes datacenters (20 par micro-datacenter, 40 par Tier III, 80 par hyperscale).',
        'Les clients grandissent avec ton plus grand datacenter : clients locaux (1 à 4 VM), grands comptes avec un Tier III (4 à 12 VM, 1 à 2 certifications, parfois un PRA, prix par VM ×1,5), clients mondiaux avec un hyperscale (10 à 40 VM, 2 à 3 certifications, PRA obligatoire, souvent des données à héberger sur un continent précis, prix par VM ×2). Un gros client rapporte donc 10 à 30 fois plus qu\'un petit, et des clients plus petits continuent d\'arriver.',
        'Le prix de base d\'une VM louée est divisé par 5 : les clients rapportaient plus de 100 fois les followers. Les contrats en cours gardent leur prix jusqu\'au renouvellement.',
        'Prix des serveurs : jusqu\'à 25 machines d\'un modèle rien ne change, ensuite le prix monte de façon linéaire au lieu d\'exploser (le 107e nœud Proxmox passe de 850 T$ à environ 23 G$).',
        'Hors ligne : le jeu avance jour par jour. Avant, un redémarrage de patch au mauvais moment coupait un mois entier et faisait fondre les followers. Pendant ton absence, l\'astreinte paie aussi les incidents (plus de machines détruites), et la fenêtre de retour montre la vraie variation, même négative.',
        'Tutoriel sur PC : le cadre autour de la maison ne suit plus l\'anneau qui pulse.'],
    en:['Clients: their number is limited by your datacenters (20 per micro-datacenter, 40 per Tier III, 80 per hyperscale).',
        'Clients grow with your biggest datacenter: local clients (1 to 4 VMs), key accounts with a Tier III (4 to 12 VMs, 1 to 2 certifications, sometimes a DRP, price per VM ×1.5), global clients with a hyperscale (10 to 40 VMs, 2 to 3 certifications, DRP required, often data to host on a given continent, price per VM ×2). A big client therefore earns 10 to 30 times more than a small one, and smaller clients keep coming.',
        'The base price of a rented VM is divided by 5: clients earned over 100 times what followers did. Running contracts keep their price until renewal.',
        'Server prices: up to 25 machines of a model nothing changes, then the price rises linearly instead of exploding (the 107th Proxmox node goes from 850 T$ to about 23 G$).',
        'Offline: the game moves forward day by day. Before, a patch reboot at the wrong time cut a whole month and melted followers. While you are away, the on-call team also pays for incidents (no more destroyed machines), and the welcome-back window shows the real change, even negative.',
        'PC tutorial: the frame around the house no longer follows the pulsing ring.'] },
  { v:'1.5.0', d:'2026-12-04', t:{ fr:'5 niveaux partout, Ops par site', en:'5 levels everywhere, per-site Ops' },
    fr:['Toutes les améliorations ont 5 niveaux (avant : 1, 3, 4 ou sans fin). Au niveau 5, l\'effet total est le même qu\'avant pour un prix total proche ; chaque carte affiche l\'effet par niveau et 5 cases de progression.',
        'Clavier mécanique et Neovim : 5 niveaux, chacun bien plus fort (jusqu\'à +150 et +1 500 $ par clic).',
        'Proxmox : Cluster, Ceph et HA ont 5 niveaux. Le niveau 1 active la fonction comme avant ; les suivants donnent plus de VM par nœud, plus de production et moins de pannes, des redémarrages plus rapides.',
        'Ops entièrement par site : la bande des sites est tout en haut ; chaque site a sa disponibilité et achète sa propre redondance (HAProxy, keepalived, GeoDNS, 5 niveaux chacun, prix selon la taille du site). La disponibilité de l\'entreprise est la moyenne des sites selon leur production.',
        'Parties en cours : chaque amélioration garde sa progression (arrondie au-dessus, rien ne baisse), ce qui était au max reste au max, et chaque site reçoit la redondance que l\'entreprise avait déjà.'],
    en:['Every upgrade has 5 levels (before: 1, 3, 4 or endless). At level 5 the total effect is the same as before for a similar total price; each card shows the per-level effect and 5 progress boxes.',
        'Mechanical keyboard and Neovim: 5 levels, each much stronger (up to +150 and +1,500 $ per tap).',
        'Proxmox: Cluster, Ceph and HA have 5 levels. Level 1 enables the feature as before; the next ones give more VMs per node, more output and fewer failures, faster restarts.',
        'Ops fully per site: the site strip is at the very top; each site has its own availability and buys its own redundancy (HAProxy, keepalived, GeoDNS, 5 levels each, priced by site size). Company availability is the sites\' average weighted by output.',
        'Games in progress: each upgrade keeps its progress (rounded up, nothing drops), maxed stays maxed, and every site gets the redundancy the company already had.'] },
  { v:'1.4.1', d:'2026-12-04', t:{ fr:'Retours de bêta', en:'Beta feedback' },
    fr:['Tier III : 350 slots (7 baies de 50 U, 4 incluses). Hyperscale : 500 slots (10 baies de 50 U, 6 incluses). Les baies en trop sont remboursées ; un lieu déjà plus rempli garde ses machines, mais on ne peut plus en ajouter tant qu\'il dépasse.',
        'Lieux : posséder un lieu plus grand suffit aussi (un Tier III permet toujours d\'acheter un micro-datacenter, même sans local).',
        'Noms de machines uniques, comme sur un vrai réseau : un nom déjà pris est refusé, les doublons existants deviennent -2, -3…',
        'Café : avec l\'abonnement, la réserve sert d\'abord ; l\'abonnement ne livre et ne facture que ce qui manque.',
        'Les patchs, réparations, incidents, exercices PRA et pertes d\'attaque suivent maintenant le revenu total (followers + clients), plus seulement celui des followers.',
        'Panneau admin : la ligne « clics » ne compte plus l\'argent des clients.'],
    en:['Tier III: 350 slots (7 racks of 50U, 4 included). Hyperscale: 500 slots (10 racks of 50U, 6 included). Extra racks are refunded; a site already fuller keeps its machines, but you cannot add any while it is over.',
        'Sites: owning a bigger site also counts (a Tier III still lets you buy a micro-datacenter, even without a building).',
        'Unique machine names, like on a real network: a name already taken is refused, existing duplicates become -2, -3…',
        'Coffee: with the subscription, the stock is used first; the subscription only delivers and bills what is missing.',
        'Patches, fixes, incidents, DRP drills and attack losses now follow total income (followers + clients), not just followers.',
        'Admin panel: the "clicks" line no longer counts client money.'] },
  { v:'1.4.0', d:'2026-12-04', t:{ fr:'Lieux à ta main', en:'Sites your way' },
    fr:['Ops et Lieu : la bande des lieux a des flèches ‹ › sur PC, la molette la fait défiler, et on peut la glisser à la souris.',
        'Organiser les lieux (bouton ⇅) : change leur ordre et donne-leur un nom. Le crayon ✏️ à côté du nom d\'un lieu le renomme aussi.',
        'Nouveautés : cette page (Plus → Nouveautés) et une fenêtre qui résume les changements à chaque nouvelle version.',
        'Achat réorganisé : clic, serveurs, followers, énergie (déplacée depuis Consommations), Proxmox, lieux.',
        'Lieux dans l\'ordre : il faut posséder un local pour acheter un micro-datacenter, un micro-datacenter pour un Tier III, un Tier III pour un hyperscale (n\'importe où sur la carte).',
        'Nouveau bouton « Tout faire évoluer » : passe au modèle suivant toutes les machines prêtes du lieu, les moins chères d\'abord.',
        'Les boutons « Tout améliorer », « Tout faire évoluer » et « Toutes les VM » sont réservés aux lieux achetés (local et plus).',
        'Check-up : s\'il est grisé parce que le lieu n\'a aucune machine installée, le jeu le dit maintenant au lieu de rester muet.'],
    en:['Ops and Site: the site strip has ‹ › arrows on PC, the mouse wheel scrolls it, and you can drag it with the mouse.',
        'Organize sites (⇅ button): change their order and give them a name. The ✏️ pencil next to a site\'s name renames it too.',
        'What\'s new: this page (More → What\'s new) and a window summing up the changes on each new version.',
        'Shop reorganized: tapping, servers, followers, energy (moved from Utilities), Proxmox, sites.',
        'Sites in order: you must own a building to buy a micro-datacenter, a micro-datacenter for a Tier III, a Tier III for a hyperscale (anywhere on the map).',
        'New "Evolve all" button: moves every ready machine of the site to the next model, cheapest first.',
        '"Upgrade all", "Evolve all" and "All VMs" buttons are for bought sites only (building and up).',
        'Health check: when it is greyed out because the site has no machine installed, the game now says so.'] },
  { v:'1.3.1', d:'2026-12-03', t:{ fr:'Grande phase de test', en:'Big test pass' },
    fr:['Plus de plantage en temps accéléré : les sons et vibrations sont limités.', 'Les annonces plein écran passent une par une.',
        'Après une Renaissance, un import ou une remise à zéro, l\'écran ne garde plus rien de l\'ancienne partie.', 'Aide : sections Café et Shell.'],
    en:['No more crash at high speed: sounds and vibrations are throttled.', 'Full-screen announcements show one at a time.',
        'After a Rebirth, an import or a reset, nothing from the old game stays on screen.', 'Help: Coffee and Shell sections.'] },
  { v:'1.3.0', t:{ fr:'Tempête à risque, VM en lot', en:'Risky storm, bulk VMs' },
    fr:['La Grande Tempête peut être perdue ; sécurité et certifications donnent un blindage.', 'Défaite : cinématique puis retour à l\'état d\'avant la tempête.',
        'Victoire : les deux choix demandent une validation ; Renaissance possible en mode infini.', 'Bouton « Toutes les VM » dans les lieux Proxmox.',
        'Sécurité de plus en plus chère (+15 % par achat).', 'Shell : help sur une commande par ligne.'],
    en:['The Great Storm can be lost; security and certifications give armor.', 'Defeat: cinematic, then back to the state before the storm.',
        'Victory: both choices ask for confirmation; Rebirth possible in endless mode.', '"All VMs" button in Proxmox sites.',
        'Security gets pricier (+15% per purchase).', 'Shell: help shows one command per line.'] },
  { v:'1.2.1', t:{ fr:'Shell sans triches', en:'Shell without cheats' },
    fr:['Le shell n\'a plus de commandes de triche.'], en:['The shell has no cheat commands any more.'] },
  { v:'1.2.0', t:{ fr:'Shell, café et nœud Proxmox', en:'Shell, coffee and Proxmox node' },
    fr:['Shell (Plus → Shell) : ping, nslookup, neofetch…', 'Café : ta concentration et celle de l\'équipe ; sans café, grève.',
        'Internet : le forfait suit le remplissage du lieu.', 'Un nœud Proxmox nommé « proxmox » a des bonus.'],
    en:['Shell (More → Shell): ping, nslookup, neofetch…', 'Coffee: your focus and your team\'s; no coffee, strike.',
        'Internet: the plan follows how full the site is.', 'A Proxmox node named "proxmox" gets bonuses.'] },
  { v:'1.1.8', t:{ fr:'Tout améliorer, max par ville', en:'Upgrade all, max per city' },
    fr:['Bouton « Tout améliorer » dans chaque lieu.', 'Maximum par ville : 2 locaux, 1 micro-datacenter, 1 Tier III, 1 hyperscale.'],
    en:['"Upgrade all" button in each site.', 'Max per city: 2 buildings, 1 micro-datacenter, 1 Tier III, 1 hyperscale.'] },
  { v:'1.1.4', t:{ fr:'Application web', en:'Web app' },
    fr:['La version web s\'installe comme une application (PWA) et marche hors ligne.', 'Facture internet plus douce, iPhone sans bandes noires (1.1.5 à 1.1.7).'],
    en:['The web version installs as an app (PWA) and works offline.', 'Gentler internet bill, no black bands on iPhone (1.1.5 to 1.1.7).'] },
  { v:'1.1.0', t:{ fr:'Arbre de compétences', en:'Skill tree' },
    fr:['Plus → Compétences : 5 points par victoire contre La Grande Tempête.', '1.1.3 : format PC (carte et tutoriel).'],
    en:['More → Skills: 5 points per victory over the Great Storm.', '1.1.3: PC layout (map and tutorial).'] },
  { v:'1.0.0', t:{ fr:'Version finale', en:'Final version' },
    fr:['Fin du jeu, Grande Tempête, Renaissance, succès, easter eggs, entreprise, clients, certifications, ops, équipe…'],
    en:['Endgame, Great Storm, Rebirth, achievements, easter eggs, company, clients, certifications, ops, team…'] }
];
