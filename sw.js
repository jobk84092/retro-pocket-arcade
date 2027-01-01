/* Offline Service Worker for Retro Pocket Arcade */
'use strict';
const CACHE_NAME = 'retro-pocket-arcade-v5';
const ASSETS = [
  "./",
  "./index.html",
  "./arcade.html",
  "./tetris.html",
  "./styles.css",
  "./engine.js",
  "./app.js",
  "./tetris-ai.html",
  "./tetris-ai.css",
  "./tetris-ai-bot.js",
  "./tetris-ai-fx.js",
  "./tetris-ai-app.js",
  "./snake.html",
  "./snake.css",
  "./snake.js",
  "./space-impact.html",
  "./space-impact.css",
  "./space-impact.js",
  "./chess-study.html",
  "./chess-study.css",
  "./chess-engine.js",
  "./chess-games.js",
  "./chess-study-app.js",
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
