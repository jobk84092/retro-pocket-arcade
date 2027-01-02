/* Offline Service Worker for Retro Pocket Arcade v2.0 */
'use strict';
const CACHE_NAME = 'retro-pocket-arcade-v2.1';
const ASSETS = [
  "./",
  "./index.html",
  "./arcade.html",
  "./ajua.html",
  "./ajua.css",
  "./ajua.js",
  "./brick-racer.html",
  "./brick-racer.css",
  "./brick-racer.js",
  "./chess-study.html",
  "./chess-study.css",
  "./chess-engine.js",
  "./chess-games.js",
  "./chess-study-app.js",
  "./block-stack.html",
  "./styles.css",
  "./engine.js",
  "./app.js",
  "./block-stack-ai.html",
  "./tetris-ai.css",
  "./tetris-ai-bot.js",
  "./tetris-ai-fx.js",
  "./tetris-ai-app.js",
  "./pixel-serpent.html",
  "./snake.css",
  "./snake.js",
  "./star-impact.html",
  "./space-impact.css",
  "./space-impact.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const clone = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, clone); });
        return response;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
