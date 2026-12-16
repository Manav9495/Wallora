/* Wallora — shared UI: theme, nav, footer, gallery rendering, lightbox, PWA. */
(function () {
  "use strict";

  var categories = window.WALLORA_CATEGORIES || [];
  var categoryById = {};
  categories.forEach(function (c) { categoryById[c.id] = c; });

  /* ----- theme (system default, persisted toggle) ----- */
  var storedTheme = null;
  try { storedTheme = localStorage.getItem("wallora-theme"); } catch (e) { /* private mode */ }
  if (storedTheme) document.documentElement.dataset.theme = storedTheme;

  function currentTheme() {
    if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  function syncThemeIcon() {
    var btn = document.querySelector("[data-theme-toggle]");
    if (btn) btn.textContent = currentTheme() === "dark" ? "☀" : "☾";
  }
  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("wallora-theme", next); } catch (e) { /* ignore */ }
      syncThemeIcon();
    });
  });
  syncThemeIcon();

  /* ----- session helpers ----- */
  function getSession() {
    try { return JSON.parse(localStorage.getItem("wallora-session") || "null"); } catch (e) { return null; }
  }
  function getUploads() {
    try {
      var list = JSON.parse(localStorage.getItem("wallora-uploads") || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  /* ----- nav ----- */
  var params = new URLSearchParams(location.search);
  var page = location.pathname.split("/").pop() || "index.html";
  var links = [
    { label: "Explore", href: "index.html", key: "page:explore" }
  ];
  links.push({ label: "About", href: "about.html", key: "page:about.html" });
  if (getSession()) links.push({ label: "Dashboard", href: "dashboard.html", key: "page:dashboard.html" });

  document.querySelectorAll("[data-nav]").forEach(function (nav) {
    nav.innerHTML = links.map(function (l) {
      var active = false;
      if (l.key === "page:explore" && (page === "index.html" || page === "gallery.html")) active = true;
      if (l.key.indexOf("page:") === 0 && page === l.key.slice(5)) active = true;
      if (l.key.indexOf("category:") === 0 && page === "gallery.html" && params.get("category") === l.key.slice(9) && !params.get("search")) active = true;
      return '<a class="nav-link' + (active ? " active" : "") + '" href="' + l.href + '">' + l.label + "</a>";
    }).join("");
  });

  var authLink = document.querySelector("[data-auth-link]");
  var session = getSession();
  if (authLink && session) {
    authLink.href = "dashboard.html";
    authLink.textContent = "Hi, " + (session.name || "there").split(" ")[0];
  }

  /* ----- auth gate (project rule, see AGENTS.md) -----
     - Dashboard only after login/sign-up (no guest dashboard)
     - Guests: wallpaper click opens the pin popup; downloading needs an account
     - Guests browsing idle get this popup every 12 minutes */
  var authGate = null;
  function openAuthGate(reason) {
    if (authGate && authGate.open) return;
    if (!authGate) {
      authGate = document.createElement("dialog");
      authGate.className = "auth-gate";
      authGate.id = "auth-gate";
      authGate.setAttribute("aria-labelledby", "auth-gate-title");
      document.body.appendChild(authGate);
      authGate.addEventListener("click", function (e) { if (e.target === authGate) authGate.close(); });
    }
    var isDash = reason === "dashboard";
    var title = isDash ? "Log in to open your dashboard" : "Create a free account";
    var message = isDash
      ? "Your dashboard is only available after login or sign-up."
      : reason === "timed"
        ? "You're browsing as a guest. Create a free Wallora account to download wallpapers, like pins and upload your own."
        : "You need a free Wallora account to download this wallpaper.";
    var redirect = isDash ? "dashboard.html" : page + location.search;
    authGate.innerHTML =
      '<div class="auth-gate-inner">' +
      '<span class="brand-mark" aria-hidden="true">W</span>' +
      '<h2 id="auth-gate-title">' + title + "</h2>" +
      "<p>" + message + "</p>" +
      '<a class="btn" href="login.html?redirect=' + encodeURIComponent(redirect) + '">Log in</a>' +
      '<a class="btn-ghost" href="signup.html?redirect=' + encodeURIComponent(redirect) + '">Create account</a>' +
      '<button type="button" class="auth-gate-guest" id="auth-gate-guest">Continue as guest</button>' +
      "</div>";
    var guestBtn = authGate.querySelector("#auth-gate-guest");
    if (guestBtn) guestBtn.addEventListener("click", function () { authGate.close(); });
    if (typeof authGate.showModal === "function") authGate.showModal();
    else authGate.setAttribute("open", "");
  }
  document.addEventListener("click", function (e) {
    if (getSession()) return;
    var link = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!link) return;
    if (link.hasAttribute("download")) {
      e.preventDefault();
      openAuthGate("download");
    } else if (link.getAttribute("href") === "dashboard.html") {
      e.preventDefault();
      openAuthGate("dashboard");
    }
  });
  setInterval(function () {
    if (getSession() || document.hidden) return;
    if (page === "login.html" || page === "signup.html") return;
    if (document.querySelector("dialog[open]")) return;
    openAuthGate("timed");
  }, 12 * 60 * 1000);

  if (!getSession()) {
    document.querySelectorAll('a[href="dashboard.html"]').forEach(function (el) { el.remove(); });
  }

  /* ----- footer ----- */
  document.querySelectorAll("[data-footer]").forEach(function (footer) {
    footer.innerHTML =
      '<div class="footer-inner">' +
      '<p><span class="footer-brand">Wallora</span>© ' + new Date().getFullYear() + " — Made by Manav Tyagi</p>" +
      '<p><a href="index.html">Explore</a><a href="about.html">About</a>' + (getSession() ? '<a href="dashboard.html">Dashboard</a>' : "") + '<a href="login.html">Log in</a></p>' +
      "</div>";
  });

  /* ----- catalogue (built-ins + local uploads) ----- */
  var builtins = (window.WALLORA_WALLPAPERS || []).slice();
  var uploads = getUploads().map(function (u) {
    return { id: "upload/" + u.id, title: u.title, category: u.category, src: u.src, ext: u.ext || "png", uploaded: true };
  });
  var all = builtins.concat(uploads);
  var byId = {};
  all.forEach(function (w) { byId[w.id] = w; });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  var HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  var EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5S21.3 16.4 23 12c-1.7-4.4-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>';
  var DL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11m0 0 4.5-4.5M12 14 7.5 9.5"/><path d="M4 20h16"/></svg>';
  function downloadName(w) {
    var ext = w.ext || ((w.src.match(/\.([a-z0-9]+)(?:\?.*)?$/i) || [])[1] || "jpg");
    return w.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + ext;
  }
  var dimsCache = {};
  function fmtNum(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function statsRaw(w) {
    var h = 0, s = String(w.id);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 10007;
    var likes = 180 + (h % 8600);
    return { likes: likes, views: likes * 5 + (h % 900) };
  }
  function statsFor(w) {
    var r = statsRaw(w);
    return { likes: fmtNum(r.likes), views: fmtNum(r.views) };
  }
  function getLikes() {
    try { var v = JSON.parse(localStorage.getItem("wallora-likes") || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function saveLikes(list) { try { localStorage.setItem("wallora-likes", JSON.stringify(list)); } catch (e) { /* ignore */ } }

  /* ----- lightbox ----- */
  var dialog = document.getElementById("lightbox");
  var lbList = [], lbIndex = 0;
  function openLightbox(list, index) {
    if (!dialog) return;
    lbList = list; lbIndex = index;
    renderLightbox();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  function renderLightbox() {
    var item = lbList[lbIndex]; if (!item) return;
    var img = document.getElementById("lb-img");
    var title = document.getElementById("lb-title");
    var meta = document.getElementById("lb-cat");
    var dl = document.getElementById("lb-download");
    img.src = item.src; img.alt = item.title + " wallpaper";
    title.textContent = item.title;
    meta.textContent = (categoryById[item.category] || {}).label || item.category;
    dl.href = item.src;
    dl.download = downloadName(item);
    var st = statsFor(item);
    var statsEl = document.getElementById("lb-stats");
    if (statsEl) statsEl.textContent = st.likes + " likes · " + st.views + " views";
    var tagsEl = document.getElementById("lb-tags");
    if (tagsEl) {
      var words = item.title.split(/\s+/).filter(function (x) { return x.length > 3; }).slice(0, 4);
      var tags = [(categoryById[item.category] || {}).label || item.category].concat(words);
      tagsEl.innerHTML = tags.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("");
    }
    var counterEl = document.getElementById("lb-counter");
    if (counterEl) counterEl.textContent = (lbIndex + 1) + " / " + lbList.length;
    var label = (categoryById[item.category] || {}).label || item.category;
    var specCat = document.getElementById("lb-spec-cat");
    if (specCat) specCat.textContent = label;
    var fmtEl = document.getElementById("lb-format");
    if (fmtEl) fmtEl.textContent = (downloadName(item).split(".").pop() || "jpg").toUpperCase();
    var resEl = document.getElementById("lb-res");
    if (resEl) {
      if (dimsCache[item.src]) resEl.textContent = dimsCache[item.src];
      else {
        resEl.textContent = "—";
        var probe = new Image();
        probe.onload = function () {
          dimsCache[item.src] = probe.naturalWidth + " × " + probe.naturalHeight;
          if (lbList[lbIndex] === item) resEl.textContent = dimsCache[item.src];
        };
        probe.src = item.src;
      }
    }
    var liked = getLikes().indexOf(item.id) !== -1;
    var likeBtn = document.getElementById("lb-like");
    if (likeBtn) {
      likeBtn.classList.toggle("is-liked", liked);
      likeBtn.setAttribute("aria-pressed", liked ? "true" : "false");
      var lc = document.getElementById("lb-like-count");
      if (lc) lc.textContent = fmtNum(statsRaw(item).likes + (liked ? 1 : 0));
    }
    var followBtn = document.getElementById("lb-follow");
    if (followBtn) {
      var following = false;
      try { following = localStorage.getItem("wallora-follow-wallora") === "1"; } catch (e) { /* ignore */ }
      followBtn.textContent = following ? "Following" : "Follow";
      followBtn.setAttribute("aria-pressed", following ? "true" : "false");
    }
    var toastEl = document.getElementById("lb-toast");
    if (toastEl) toastEl.textContent = "";
    var relEl = document.getElementById("lb-related");
    if (relEl) {
      var rel = all.filter(function (w) { return w.category === item.category && w.id !== item.id; });
      if (rel.length < 3) rel = rel.concat(all.filter(function (w) { return w.category !== item.category && w.id !== item.id; }));
      rel = rel.slice(0, 3);
      relEl.innerHTML = rel.map(function (w) {
        return '<button type="button" class="lb-rel-item" data-rel="' + esc(w.id) + '" aria-label="Preview ' + esc(w.title) + '"><img src="' + esc(w.src) + '" alt="" loading="lazy"></button>';
      }).join("");
      relEl.querySelectorAll("[data-rel]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = byId[b.dataset.rel]; if (!t) return;
          var list = all.filter(function (w) { return w.category === t.category; });
          openLightbox(list.length ? list : [t], Math.max(0, list.findIndex(function (w) { return w.id === t.id; })));
        });
      });
    }
  }
  function stepLightbox(delta) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + delta + lbList.length) % lbList.length;
    renderLightbox();
  }
  if (dialog) {
    var closeBtn = dialog.querySelector("[data-close]");
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
    var prev = document.getElementById("lb-prev");
    var next = document.getElementById("lb-next");
    if (prev) prev.addEventListener("click", function () { stepLightbox(-1); });
    if (next) next.addEventListener("click", function () { stepLightbox(1); });
    var likeBtnEl = document.getElementById("lb-like");
    if (likeBtnEl) likeBtnEl.addEventListener("click", function () {
      var item = lbList[lbIndex]; if (!item) return;
      var likes = getLikes();
      var i = likes.indexOf(item.id);
      if (i === -1) likes.push(item.id); else likes.splice(i, 1);
      saveLikes(likes);
      renderLightbox();
    });
    var shareBtnEl = document.getElementById("lb-share");
    if (shareBtnEl) shareBtnEl.addEventListener("click", function () {
      var item = lbList[lbIndex]; if (!item) return;
      var url = new URL(location.href);
      url.search = ""; url.hash = "";
      url.searchParams.set("wallpaper", item.id);
      var toast = document.getElementById("lb-toast");
      function showToast(msg) { if (toast) toast.textContent = msg; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url.toString()).then(function () { showToast("Link copied — share this wallpaper."); })
          .catch(function () { showToast(url.toString()); });
      } else { showToast(url.toString()); }
    });
    var followBtnEl = document.getElementById("lb-follow");
    if (followBtnEl) followBtnEl.addEventListener("click", function () {
      var now = followBtnEl.getAttribute("aria-pressed") !== "true";
      try { localStorage.setItem("wallora-follow-wallora", now ? "1" : "0"); } catch (e) { /* ignore */ }
      followBtnEl.textContent = now ? "Following" : "Follow";
      followBtnEl.setAttribute("aria-pressed", now ? "true" : "false");
    });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
    });
  }

  /* ----- card rendering ----- */
  function renderCards(container, items) {
    if (!container) return;
    container.innerHTML = items.map(function (w) {
      var cat = categoryById[w.category] || { id: w.category, label: w.category };
      var st = statsFor(w);
      var fname = downloadName(w);
      return (
        '<article class="card pin">' +
        '<div class="pin-media">' +
        '<button type="button" class="card-media" data-open="' + esc(w.id) + '" aria-label="Preview ' + esc(w.title) + '">' +
        '<img src="' + esc(w.src) + '" alt="' + esc(w.title) + ' wallpaper" loading="lazy">' +
        '<span class="pin-shade"></span></button>' +
        '<div class="pin-top"><span class="pin-cat">' + esc(cat.label) + "</span>" +
        '<a class="pin-save" href="' + esc(w.src) + '" download="' + esc(fname) + '">Save</a></div>' +
        '<a class="pin-download" href="' + esc(w.src) + '" download="' + esc(fname) + '" aria-label="Download ' + esc(w.title) + '">' + DL_SVG + "</a>" +
        "</div>" +
        '<div class="pin-meta"><h3><button type="button" class="pin-title" data-open="' + esc(w.id) + '">' + esc(w.title) + "</button></h3>" +
        '<div class="pin-sub"><span class="avatar" aria-hidden="true">' + esc((w.title.charAt(0) || "W").toUpperCase()) + "</span>" +
        '<span class="pin-author">Wallora · ' + esc(cat.label) + "</span>" +
        '<span class="pin-stats"><span>' + HEART_SVG + st.likes + "</span><span>" + EYE_SVG + st.views + "</span></span></div></div>" +
        "</article>"
      );
    }).join("");
    container.querySelectorAll("[data-open]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = items.findIndex(function (w) { return w.id === btn.dataset.open; });
        openLightbox(items, Math.max(0, idx));
      });
    });
  }

  /* ----- header search (Pinterest bar) ----- */
  var headerSearch = document.getElementById("header-search");
  if (headerSearch) {
    headerSearch.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = headerSearch.querySelector("input").value.trim();
      location.href = q ? "gallery.html?search=" + encodeURIComponent(q) : "gallery.html";
    });
  }

  /* ----- topic chips ----- */
  var chipsEl = document.getElementById("category-chips");
  if (chipsEl) {
    var activeCat = page === "gallery.html" ? params.get("category") : null;
    var chipItems = [{ id: "", label: "All", href: "gallery.html" }].concat(
      categories.map(function (c) { return { id: c.id, label: c.label, href: "gallery.html?category=" + c.id }; })
    );
    chipsEl.innerHTML = chipItems.map(function (c) {
      var n = c.id ? all.filter(function (w) { return w.category === c.id; }).length : all.length;
      var isActive = c.id ? activeCat === c.id : (!activeCat && !params.get("search"));
      return '<a class="chip-link' + (isActive ? " active" : "") + '" href="' + c.href + '">' + esc(c.label) + '<span class="chip-count">' + n + "</span></a>";
    }).join("");
  }

  /* ----- gallery page ----- */
  var galleryGrid = document.getElementById("gallery-grid");
  if (galleryGrid) {
    var category = params.get("category");
    var search = (params.get("search") || "").trim().toLowerCase();
    var cat = categoryById[category];
    var eyebrow = document.getElementById("gallery-eyebrow");
    var titleEl = document.getElementById("gallery-title");
    var descEl = document.getElementById("gallery-desc");
    var searchInput = document.getElementById("gallery-search");
    var countEl = document.getElementById("gallery-count");
    var emptyEl = document.getElementById("gallery-empty");

    var base = cat ? all.filter(function (w) { return w.category === cat.id; }) : all.slice();
    if (eyebrow) eyebrow.textContent = cat ? "Category · " + cat.label : (search ? "Search results" : "The collection");
    if (titleEl) {
      if (cat) titleEl.innerHTML = '<em class="hm-serif grad">' + esc(cat.label) + "</em> wallpapers";
      else if (search) titleEl.innerHTML = 'Results for <em class="hm-serif grad">\u201c' + esc((params.get("search") || "").trim()) + "\u201d</em>";
      else titleEl.innerHTML = 'All <em class="hm-serif grad">wallpapers</em>';
    }
    if (descEl) {
      descEl.textContent = cat
        ? cat.description
        : (search
          ? "Showing titles that match your search across all " + categories.length + " categories."
          : all.length + " hand-picked wallpapers across " + categories.length + " categories \u2014 preview for free, save with a free account.");
    }
    if (searchInput) { searchInput.value = params.get("search") || ""; searchInput.placeholder = cat ? "Search in " + cat.label + "…" : "Search all wallpapers…"; }

    function applyFilter(q) {
      q = (q || "").trim().toLowerCase();
      var items = q ? base.filter(function (w) {
        var c = categoryById[w.category] || {};
        return w.title.toLowerCase().includes(q) ||
          String(c.label || "").toLowerCase().includes(q) ||
          String(w.category || "").toLowerCase().includes(q);
      }) : base;
      renderCards(galleryGrid, items);
      if (countEl) countEl.textContent = items.length + (items.length === 1 ? " wallpaper" : " wallpapers");
      if (emptyEl) emptyEl.hidden = items.length !== 0;
      return items;
    }
    applyFilter(search);
    if (searchInput) {
      var t;
      searchInput.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () { applyFilter(searchInput.value); }, 160);
      });
    }
  }

  /* ----- about contact form (demo: no backend) ----- */
  var contactForm = document.getElementById("contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = document.getElementById("contact-success");
      if (ok) ok.classList.add("show");
      contactForm.reset();
    });
  }

  /* ----- intro screen: infinite wallpaper scroll, sweeps away on scroll ----- */
  var intro = document.getElementById("intro");
  if (intro) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var introDone = false;
    function dismissIntro() {
      if (introDone) return;
      introDone = true;
      intro.classList.add("intro-hide");
      document.body.classList.remove("intro-locked");
      setTimeout(function () { intro.classList.add("intro-gone"); }, 950);
    }
    function showIntro() {
      if (reduced) return;
      introDone = false;
      intro.classList.remove("intro-hide", "intro-gone");
      document.body.classList.add("intro-locked");
    }
    if (reduced) {
      intro.remove();
    } else {
      document.body.classList.add("intro-locked");
      window.addEventListener("wheel", dismissIntro, { passive: true });
      window.addEventListener("touchmove", dismissIntro, { passive: true });
      window.addEventListener("keydown", function (e) {
        if (["ArrowDown", "PageDown", " ", "Enter"].indexOf(e.key) !== -1) dismissIntro();
      });
      var introBtn = document.getElementById("intro-explore");
      if (introBtn) introBtn.addEventListener("click", dismissIntro);
      intro.addEventListener("click", dismissIntro); // clicking anywhere on the intro also enters the collection
      setTimeout(dismissIntro, 20000); // safety: never trap the user
      // Back/forward-cache restores (and refreshes) must show the intro again
      window.addEventListener("pageshow", function (e) { if (e.persisted) showIntro(); });
    }
  }

  /* ----- deep link: ?wallpaper=<category/slug> opens that pin ----- */
  var deepId = params.get("wallpaper");
  if (deepId && byId[deepId] && dialog) {
    var deepItem = byId[deepId];
    var deepList = all.filter(function (w) { return w.category === deepItem.category; });
    if (!deepList.length) deepList = [deepItem];
    openLightbox(deepList, Math.max(0, deepList.findIndex(function (w) { return w.id === deepId; })));
  }

  /* ----- PWA (relative path, http(s) only) ----- */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").catch(function () { /* offline is optional */ });
    });
  }
})();
