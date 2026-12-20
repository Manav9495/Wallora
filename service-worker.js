/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* Wallora service worker — relative paths only, works on any host/path. */
const CACHE_NAME = "wallora-v41";
const IMAGE_CACHE = "wallora-images-v1";
const FONT_CACHE = "wallora-fonts-v1";
const IMAGE_LIMIT = 90;
const CORE_ASSETS = [
  "./",
  "index.html",
  "about.html",
  "credits.html",
  "login.html",
  "signup.html",
  "dashboard.html",
  "404.html",
  "css/main.css",
  "js/data.js",
  "js/image-meta.js",
  "js/store.js",
  "js/main.js",
  "js/light-tunnel.js",
  "js/auth.js",
  "js/dashboard.js",
  "manifest.json",
  "assets/img/manav-portrait.webp",
  "assets/icons/favicon.ico",
  "assets/icons/favicon.svg",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // cache: "reload" bypasses the HTTP cache so a version bump always ships fresh CSS/JS.
      return Promise.all(CORE_ASSETS.map(function (asset) {
        return fetch(new Request(asset, { cache: "reload" })).then(function (response) {
          if (response && response.ok) return cache.put(asset, response);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) {
          return k !== CACHE_NAME && k !== IMAGE_CACHE && k !== FONT_CACHE;
        }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

/* Keep a bounded cache: drop the oldest entries once the limit is passed. */
function putBounded(cacheName, request, response, limit) {
  if (!response || !response.ok) return;
  caches.open(cacheName).then(function (cache) {
    cache.put(request, response).then(function () {
      if (!limit) return;
      cache.keys().then(function (keys) {
        if (keys.length <= limit) return;
        keys.slice(0, keys.length - limit).forEach(function (key) { cache.delete(key); });
      });
    });
  });
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  /* Navigations: network-first, fall back to the cached page (ignoring query strings). */
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request)
          .then(function (cached) { return cached || caches.match(request, { ignoreSearch: true }); })
          .then(function (cached) { return cached || caches.match("index.html"); });
      })
    );
    return;
  }

  /* Fonts: cache-first, long-lived. */
  if (url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          putBounded(FONT_CACHE, request, response.clone());
          return response;
        });
      })
    );
    return;
  }

  /* Wallpaper images / thumbnails: cache-first in a bounded image cache. */
  if (sameOrigin && (request.destination === "image" || /\/assets\/(wallpapers|thumbs|og)\//.test(url.pathname))) {
    event.respondWith(
      caches.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          putBounded(IMAGE_CACHE, request, response.clone(), IMAGE_LIMIT);
          return response;
        });
      })
    );
    return;
  }

  /* Everything else (CSS, JS, fonts CSS): stale-while-revalidate. */
  event.respondWith(
    caches.match(request).then(function (cached) {
      const network = fetch(request).then(function (response) {
        if (response && response.status === 200 && (response.type === "basic" || response.type === "cors")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
