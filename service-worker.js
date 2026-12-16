/* Wallora service worker — relative paths only, works on any host/path. */
const CACHE_NAME = "wallora-v30";
const CORE_ASSETS = [
  "./",
  "index.html",
  "gallery.html",
  "about.html",
  "login.html",
  "signup.html",
  "dashboard.html",
  "404.html",
  "css/main.css",
  "js/data.js",
  "js/main.js",
  "js/auth.js",
  "js/dashboard.js",
  "manifest.json",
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
        return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        return response;
      }).catch(function () {
        return caches.match(event.request).then(function (cached) { return cached || caches.match("index.html"); });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (response && response.status === 200 && response.type === "basic") {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      });
    })
  );
});
