/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* Wallora — shared browser storage: session, accounts, likes, follows and
   uploaded wallpapers (IndexedDB, with a localStorage fallback + migration). */
(function () {
  "use strict";

  var DB_NAME = "wallora-db";
  var DB_VERSION = 1;
  var STORE = "uploads";
  var dbPromise = null;

  function readJSON(key, fallback) {
    try {
      var value = JSON.parse(localStorage.getItem(key) || "null");
      return value === null ? fallback : value;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  /* ----- session + accounts ----- */
  function getSession() { return readJSON("wallora-session", null); }
  function setSession(user) {
    writeJSON("wallora-session", { name: user.name, email: user.email, username: user.username || "" });
  }
  function clearSession() { try { localStorage.removeItem("wallora-session"); } catch (e) { /* ignore */ } }
  function getUsers() { return readJSON("wallora-users", []); }
  function saveUsers(users) { return writeJSON("wallora-users", users); }

  /* ----- likes + follows ----- */
  function getLikes() {
    var list = readJSON("wallora-likes", []);
    return Array.isArray(list) ? list : [];
  }
  function isLiked(id) { return getLikes().indexOf(id) !== -1; }
  function toggleLike(id) {
    var likes = getLikes();
    var i = likes.indexOf(id);
    if (i === -1) likes.push(id); else likes.splice(i, 1);
    writeJSON("wallora-likes", likes);
    return i === -1;
  }
  function isFollowing() { return readJSON("wallora-follow-wallora", false) === true; }
  function setFollowing(value) { writeJSON("wallora-follow-wallora", Boolean(value)); }

  /* ----- IndexedDB ----- */
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!("indexedDB" in window)) { reject(new Error("no indexeddb")); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }
  function withStore(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode);
        var req = fn(tx.objectStore(STORE));
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  /* Legacy uploads (base64 data URLs in localStorage) are moved into IndexedDB once. */
  function migrateLegacyUploads() {
    var legacy = readJSON("wallora-uploads", []);
    if (!Array.isArray(legacy) || !legacy.length) return Promise.resolve();
    return Promise.all(legacy.map(function (u) {
      return fetch(u.src).then(function (r) { return r.blob(); }).then(function (blob) {
        return withStore("readwrite", function (store) {
          return store.put({
            id: String(u.id), title: u.title, category: u.category, blob: blob,
            ext: u.ext || "png", bytes: blob.size, createdAt: Number(u.id) || Date.now()
          });
        });
      }).catch(function () { /* skip unreadable entry */ });
    })).then(function () {
      try { localStorage.removeItem("wallora-uploads"); } catch (e) { /* ignore */ }
    });
  }

  function listUploads() {
    if (!("indexedDB" in window)) {
      return Promise.resolve(readJSON("wallora-uploads", []).map(function (u) {
        return { id: String(u.id), title: u.title, category: u.category, blob: null, src: u.src, ext: u.ext || "png", bytes: 0, createdAt: Number(u.id) || 0 };
      }));
    }
    return withStore("readonly", function (store) { return store.getAll(); }).catch(function () { return []; });
  }
  function addUpload(record) {
    return withStore("readwrite", function (store) { return store.put(record); });
  }
  function updateUpload(record) {
    return withStore("readwrite", function (store) { return store.put(record); });
  }
  function removeUpload(id) {
    return withStore("readwrite", function (store) { return store.delete(id); });
  }
  function estimate() {
    if (navigator.storage && navigator.storage.estimate) {
      return navigator.storage.estimate().then(function (e) {
        return { usage: e.usage || 0, quota: e.quota || 0 };
      }).catch(function () { return { usage: 0, quota: 0 }; });
    }
    return Promise.resolve({ usage: 0, quota: 0 });
  }

  window.WalloraStore = {
    getSession: getSession, setSession: setSession, clearSession: clearSession,
    getUsers: getUsers, saveUsers: saveUsers,
    getLikes: getLikes, isLiked: isLiked, toggleLike: toggleLike,
    isFollowing: isFollowing, setFollowing: setFollowing,
    migrateLegacyUploads: migrateLegacyUploads,
    listUploads: listUploads, addUpload: addUpload, updateUpload: updateUpload,
    removeUpload: removeUpload, estimate: estimate
  };
})();
