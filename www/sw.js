// Rack & Root · Copyright (c) 2026 Medrick Mariet · SPDX-License-Identifier: MIT OR GPL-3.0-only
// sw.js — service worker de la version web : le jeu marche hors ligne et se met à jour d'un seul bloc.
// À CHAQUE NOUVELLE VERSION : mettre ici le même numéro que APP_VERSION (assets/js/data.js).
// Le navigateur voit que ce fichier a changé, télécharge tous les fichiers dans un nouveau cache,
// puis la page se recharge une fois (la partie est sauvegardée avant).
'use strict';
const VERSION = '1.3.1';
const CACHE = 'rack-and-root-' + VERSION;
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/css/style.css',
  'assets/js/data.js',
  'assets/js/i18n.js',
  'assets/js/core.js',
  'assets/js/platform.js',
  'assets/js/systems.js',
  'assets/js/loop.js',
  'assets/js/ui-base.js',
  'assets/js/ui-infra.js',
  'assets/js/ui-world.js',
  'assets/js/ui-menus.js',
  'assets/js/selftest.js',
  'assets/js/main.js',
  'assets/img/icon.svg',
  'assets/img/favicon-32.png',
  'assets/img/icon-192.png',
  'assets/img/icon-512.png',
  'assets/img/icon-maskable-512.png',
  'assets/img/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // tout ou rien : si un seul fichier manque, l'ancienne version reste en place
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('rack-and-root-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// La page (index.html) : toujours le réseau d'abord, pour recevoir les en-têtes actuels du serveur
// (CSP, etc.) ; la copie en cache ne sert que hors ligne. Une page gardée en cache avec d'anciens
// en-têtes empêchait l'installation même après correction du serveur (v1.1.5).
// Les autres fichiers du jeu : depuis le cache (instantané, hors ligne), sinon le réseau.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('index.html', copy))); }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match('index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req))));
});
