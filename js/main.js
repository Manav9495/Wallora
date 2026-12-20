/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* Wallora — shared UI: nav, footer, gallery, lightbox, auth gate, PWA. */
(function () {
  "use strict";

  var Store = window.WalloraStore || {};
  var categories = window.WALLORA_CATEGORIES || [];
  var categoryById = {};
  categories.forEach(function (c) { categoryById[c.id] = c; });
  var META = window.WALLORA_IMAGE_META || {};

  var params = new URLSearchParams(location.search);
  var page = location.pathname.split("/").pop() || "index.html";
  var IS_AUTH_PAGE = page === "login.html" || page === "signup.html";

  /* ----- small helpers ----- */
  function byId(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function debounce(fn, wait) {
    var timer;
    return function () {
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(null, args); }, wait);
    };
  }

  /* ----- toast ----- */
  var toastEl = null;
  function toast(message, action) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "app-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = "<span>" + esc(message) + "</span>";
    if (action) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = action.label;
      btn.addEventListener("click", action.onClick);
      toastEl.appendChild(btn);
    }
    toastEl.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove("show"); }, action ? 12000 : 4000);
  }

  /* ----- session ----- */
  var session = Store.getSession ? Store.getSession() : null;
  /* Detail pages live in wallpapers/<category>/ and set this global. */
  var pagePath = window.WALLORA_PAGE_PATH || page;

  /* ----- nav ----- */
  var links = [{ label: "Explore", href: "index.html", key: "explore" }];
  links.push({ label: "About", href: "about.html", key: "about.html" });
  if (session) links.push({ label: "Dashboard", href: "dashboard.html", key: "dashboard.html" });
  var isExplorePage = page === "index.html" || pagePath.indexOf("wallpapers/") === 0;
  document.querySelectorAll("[data-nav]").forEach(function (nav) {
    nav.innerHTML = links.map(function (l) {
      var active = l.key === "explore" ? isExplorePage : page === l.key;
      return '<a class="nav-link' + (active ? " active" : "") + '" href="' + l.href + '"' + (active ? ' aria-current="page"' : "") + ">" + l.label + "</a>";
    }).join("");
  });

  var authLink = document.querySelector("[data-auth-link]");
  if (authLink && session) {
    authLink.href = "dashboard.html";
    authLink.textContent = "Hi, " + String(session.name || "there").split(" ")[0];
  }

  /* ----- footer ----- */
  var installPrompt = null;
  function renderFooter() {
    document.querySelectorAll("[data-footer]").forEach(function (footer) {
      footer.innerHTML =
        '<div class="footer-inner">' +
        "<p><span class=\"footer-brand\">Wallora</span>\u00a9 " + new Date().getFullYear() + " \u2014 Made by Manav Tyagi</p>" +
        '<span class="footer-links">' +
        '<a href="index.html">Explore</a><a href="about.html">About</a><a href="credits.html">Credits</a>' +
        (session ? '<a href="dashboard.html">Dashboard</a>' : '<a href="login.html">Log in</a>') +
        '<button class="footer-install" type="button" data-install hidden>Install app</button>' +
        (session ? '<button class="footer-logout" type="button" data-logout>Log out</button>' : "") +
        "</span></div>";
      var installBtn = footer.querySelector("[data-install]");
      if (installBtn) {
        installBtn.hidden = !installPrompt;
        installBtn.addEventListener("click", function () {
          if (!installPrompt) return;
          installPrompt.prompt();
          installPrompt.userChoice.then(function () { installPrompt = null; renderFooter(); });
        });
      }
      var logout = footer.querySelector("[data-logout]");
      if (logout) logout.addEventListener("click", function () {
        Store.clearSession();
        location.href = "index.html";
      });
    });
  }
  renderFooter();

  /* ----- auth gate (project rule, see AGENTS.md) -----
     - Dashboard only after login/sign-up (no guest dashboard)
     - Guests: wallpaper click opens the pin popup; downloading needs an account
     - Guests browsing idle get this popup every 12 minutes (persisted per tab) */
  var authGate = null;
  var GATE_KEY = "wallora-gate-at";
  var GATE_EVERY = 12 * 60 * 1000;
  var gateMemoryAt = 0;
  function gateShownAt() {
    try { var stored = Number(sessionStorage.getItem(GATE_KEY)) || 0; if (stored) return stored; } catch (e) { /* ignore */ }
    return gateMemoryAt;
  }
  function markGate() {
    gateMemoryAt = Date.now();
    try { sessionStorage.setItem(GATE_KEY, String(gateMemoryAt)); } catch (e) { /* ignore */ }
  }
  function openAuthGate(reason) {
    if (session) return;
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
    var redirect = isDash ? "dashboard.html" : pagePath + location.search;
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
    markGate();
    if (typeof authGate.showModal === "function") authGate.showModal();
    else authGate.setAttribute("open", "");
    var first = authGate.querySelector(".btn");
    if (first) first.focus();
  }
  document.addEventListener("click", function (e) {
    if (session) return;
    var target = e.target && e.target.closest ? e.target : null;
    if (!target) return;
    var download = target.closest("a[download], [data-requires-account]");
    if (download) { e.preventDefault(); openAuthGate("download"); return; }
    var dash = target.closest('a[href="dashboard.html"]');
    if (dash) { e.preventDefault(); openAuthGate("dashboard"); }
  }, true);
  function maybeTimedGate() {
    if (session || IS_AUTH_PAGE || document.hidden) return;
    if (document.querySelector("dialog[open]")) return;
    if (document.body.classList.contains("intro-locked")) return;
    var shownAt = gateShownAt();
    if (!shownAt) { markGate(); return; }
    if (Date.now() - shownAt < GATE_EVERY) return;
    openAuthGate("timed");
  }
  setTimeout(maybeTimedGate, 8000);
  setInterval(maybeTimedGate, 60 * 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) maybeTimedGate(); });

  if (!session) {
    document.querySelectorAll('a[href="dashboard.html"]').forEach(function (el) { el.remove(); });
  }

  /* ----- catalogue (built-ins + local uploads) ----- */
  var builtins = (window.WALLORA_WALLPAPERS || []).slice();
  var uploads = [];
  var all = builtins.slice();
  var itemById = {};
  function rebuild() {
    all = builtins.concat(uploads);
    itemById = {};
    all.forEach(function (w) { itemById[w.id] = w; });
  }
  rebuild();

  function slugOf(w) { return String(w.id).split("/")[1] || ""; }
  function hasThumbs(w) {
    if (w.uploaded) return false;
    if (!META[w.id]) return false;
    return /^assets\/wallpapers\//.test(String(w.src));
  }
  function thumbUrl(w, size, ext) {
    return "assets/thumbs/" + w.category + "/" + slugOf(w) + "-" + size + "." + ext;
  }

  var HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  var EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5S21.3 16.4 23 12c-1.7-4.4-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>';
  var DL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11m0 0 4.5-4.5M12 14 7.5 9.5"/><path d="M4 20h16"/></svg>';
  var PHONE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm5 17.2a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z"/></svg>';

  function extOf(w) {
    return w.ext || ((String(w.src).match(/\.([a-z0-9]+)(?:\?.*)?$/i) || [])[1] || "jpg");
  }
  function downloadName(w) {
    return String(w.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + extOf(w);
  }
  function authorOf(w) { return w.author || "Wallora"; }
  function licenseOf(w) { return w.license || "Personal use"; }

  function statsRaw(w) {
    var h = 0, s = String(w.id);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 10007;
    var likes = w.uploaded ? 0 : 180 + (h % 8600);
    return { likes: likes, views: w.uploaded ? 0 : likes * 5 + (h % 900) };
  }
  function fmtNum(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function statsFor(w) {
    var r = statsRaw(w);
    var liked = Store.isLiked ? Store.isLiked(w.id) : false;
    return { likes: fmtNum(r.likes + (liked ? 1 : 0)), views: fmtNum(r.views) };
  }
  function metaOf(w) { return META[w.id] || null; }
  function orientationOf(w) { var m = metaOf(w); return m ? m.o : ""; }
  function resolutionOf(w) { var m = metaOf(w); return m ? m.w + " \u00d7 " + m.h : "\u2014"; }

  function pictureHTML(w, opts) {
    opts = opts || {};
    var alt = esc(w.title) + " wallpaper";
    var sizes = opts.sizes || "(max-width: 720px) 45vw, 300px";
    var loading = opts.eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
    var m = metaOf(w);
    var dims = m ? ' width="' + m.w + '" height="' + m.h + '"' : "";
    var decode = ' decoding="async"';
    if (!hasThumbs(w)) {
      return '<img src="' + esc(w.src) + '" alt="' + alt + '"' + dims + loading + decode + ">";
    }
    return '<picture>' +
      '<source type="image/avif" srcset="' + thumbUrl(w, 480, "avif") + " 480w, " + thumbUrl(w, 960, "avif") + ' 960w" sizes="' + sizes + '">' +
      '<img src="' + thumbUrl(w, 480, "jpg") + '" srcset="' + thumbUrl(w, 480, "jpg") + " 480w, " + thumbUrl(w, 960, "jpg") + ' 960w" sizes="' + sizes + '" alt="' + alt + '"' + dims + loading + decode + ">" +
      "</picture>";
  }

  /* ----- lightbox ----- */
  var dialog = byId("lightbox");
  var lbList = [], lbIndex = 0, lbReturnFocus = null;
  function openLightbox(list, index) {
    if (!dialog) return;
    if (!lbList.length) lbReturnFocus = document.activeElement;
    lbList = list.slice();
    lbIndex = index;
    renderLightbox();
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    var close = dialog.querySelector("[data-close]");
    if (close) close.focus();
  }
  function closeLightbox() {
    if (!dialog || !dialog.open) return;
    dialog.close();
  }
  function syncDeepLink(id) {
    if (!window.history || !history.replaceState) return;
    var url = new URL(location.href);
    if (id) url.searchParams.set("wallpaper", id);
    else url.searchParams.delete("wallpaper");
    history.replaceState(null, "", url.toString());
  }
  function renderLightbox() {
    var item = lbList[lbIndex];
    if (!item) return;
    var img = byId("lb-img");
    var source = byId("lb-source");
    var thumbs = hasThumbs(item);
    var sizes = "(max-width: 900px) 92vw, 60vw";
    if (source) {
      if (thumbs) {
        source.srcset = thumbUrl(item, 480, "avif") + " 480w, " + thumbUrl(item, 960, "avif") + " 960w";
        source.sizes = sizes;
        source.parentNode.querySelectorAll("source").forEach(function (s) { if (s !== source) s.remove(); });
      } else {
        source.removeAttribute("srcset");
        source.removeAttribute("sizes");
      }
    }
    if (img) {
      img.alt = item.title + " wallpaper";
      var m = metaOf(item);
      if (m) { img.width = m.w; img.height = m.h; }
      else { img.removeAttribute("width"); img.removeAttribute("height"); }
      if (thumbs) {
        /* AVIF stays for capable browsers; JPEG fallback never pulls multi-MB originals. */
        img.src = thumbUrl(item, 960, "jpg");
        img.srcset = thumbUrl(item, 480, "jpg") + " 480w, " + thumbUrl(item, 960, "jpg") + " 960w";
        img.sizes = sizes;
      } else {
        img.removeAttribute("srcset");
        img.removeAttribute("sizes");
        img.src = item.src;
      }
    }
    var title = byId("lb-title");
    if (title) title.textContent = item.title;
    var catLabel = (categoryById[item.category] || {}).label || item.category;
    var cat = byId("lb-cat");
    if (cat) cat.textContent = catLabel;
    var author = authorOf(item);
    var authorName = byId("lb-author-name");
    if (authorName) authorName.textContent = author;
    var avatar = byId("lb-avatar");
    if (avatar) avatar.textContent = (author.charAt(0) || "W").toUpperCase();
    var dl = byId("lb-download");
    if (dl) { dl.href = item.src; dl.download = downloadName(item); }
    var detail = byId("lb-detail");
    if (detail) {
      var canDetail = !item.uploaded && /^assets\/wallpapers\//.test(String(item.src));
      detail.hidden = !canDetail;
      if (canDetail) detail.href = "wallpapers/" + item.id + ".html";
    }
    var st = statsFor(item);
    var statsEl = byId("lb-stats");
    if (statsEl) statsEl.textContent = st.likes + " likes \u00b7 " + st.views + " views";
    var tagsEl = byId("lb-tags");
    if (tagsEl) {
      var words = String(item.title).split(/\s+/).filter(function (x) { return x.length > 3; }).slice(0, 4);
      tagsEl.innerHTML = [catLabel].concat(words).map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("");
    }
    var counterEl = byId("lb-counter");
    if (counterEl) counterEl.textContent = (lbIndex + 1) + " / " + lbList.length;
    var specCat = byId("lb-spec-cat");
    if (specCat) specCat.textContent = catLabel;
    var fmtEl = byId("lb-format");
    if (fmtEl) fmtEl.textContent = extOf(item).toUpperCase();
    var resEl = byId("lb-res");
    if (resEl) resEl.textContent = resolutionOf(item);
    var licenseEl = byId("lb-license");
    if (licenseEl) licenseEl.textContent = licenseOf(item);
    var likeBtn = byId("lb-like");
    var liked = Store.isLiked ? Store.isLiked(item.id) : false;
    if (likeBtn) {
      likeBtn.classList.toggle("is-liked", liked);
      likeBtn.setAttribute("aria-pressed", liked ? "true" : "false");
      var lc = byId("lb-like-count");
      if (lc) lc.textContent = fmtNum(statsRaw(item).likes + (liked ? 1 : 0));
    }
    var followBtn = byId("lb-follow");
    if (followBtn) {
      var following = Store.isFollowing ? Store.isFollowing() : false;
      followBtn.textContent = following ? "Following" : "Follow";
      followBtn.setAttribute("aria-pressed", following ? "true" : "false");
    }
    var toastEl = byId("lb-toast");
    if (toastEl) toastEl.textContent = "";
    var relEl = byId("lb-related");
    if (relEl) {
      var rel = all.filter(function (w) { return w.category === item.category && w.id !== item.id; });
      if (rel.length < 3) rel = rel.concat(all.filter(function (w) { return w.category !== item.category && w.id !== item.id; }));
      rel = rel.slice(0, 3);
      relEl.innerHTML = rel.map(function (w) {
        return '<button type="button" class="lb-rel-item" data-rel="' + esc(w.id) + '" aria-label="Preview ' + esc(w.title) + '">' + pictureHTML(w, { sizes: "90px" }) + "</button>";
      }).join("");
      relEl.querySelectorAll("[data-rel]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = itemById[b.dataset.rel];
          if (!t) return;
          var list = all.filter(function (w) { return w.category === t.category; });
          if (!list.length) list = [t];
          openLightbox(list, Math.max(0, list.findIndex(function (w) { return w.id === t.id; })));
        });
      });
    }
    syncDeepLink(item.id);
  }
  function stepLightbox(delta) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + delta + lbList.length) % lbList.length;
    renderLightbox();
  }
  if (dialog) {
    var closeBtn = dialog.querySelector("[data-close]");
    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
    var prev = byId("lb-prev");
    var next = byId("lb-next");
    if (prev) prev.addEventListener("click", function () { stepLightbox(-1); });
    if (next) next.addEventListener("click", function () { stepLightbox(1); });
    var likeBtnEl = byId("lb-like");
    if (likeBtnEl) likeBtnEl.addEventListener("click", function () {
      var item = lbList[lbIndex];
      if (!item || !Store.toggleLike) return;
      Store.toggleLike(item.id);
      renderLightbox();
      var again = byId("lb-like");
      if (again) again.focus();
    });
    var shareBtnEl = byId("lb-share");
    if (shareBtnEl) shareBtnEl.addEventListener("click", function () {
      var item = lbList[lbIndex];
      if (!item) return;
      var url = new URL(location.href);
      url.search = ""; url.hash = "";
      url.searchParams.set("wallpaper", item.id);
      var toastFn = function (msg) { var t = byId("lb-toast"); if (t) t.textContent = msg; };
      if (navigator.share) {
        navigator.share({ title: item.title + " \u2014 Wallora", url: url.toString() }).catch(function () { /* cancelled */ });
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url.toString()).then(function () { toastFn("Link copied \u2014 share this wallpaper."); })
          .catch(function () { toastFn(url.toString()); });
      } else toastFn(url.toString());
    });
    var followBtnEl = byId("lb-follow");
    if (followBtnEl) followBtnEl.addEventListener("click", function () {
      var now = followBtnEl.getAttribute("aria-pressed") !== "true";
      if (Store.setFollowing) Store.setFollowing(now);
      followBtnEl.textContent = now ? "Following" : "Follow";
      followBtnEl.setAttribute("aria-pressed", now ? "true" : "false");
    });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeLightbox(); });
    dialog.addEventListener("close", function () {
      if (lbList.length) syncDeepLink(null);
      if (lbReturnFocus && document.contains(lbReturnFocus)) lbReturnFocus.focus();
      lbReturnFocus = null;
    });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
    });
    var touchX = null;
    dialog.addEventListener("touchstart", function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
    dialog.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var delta = e.changedTouches[0].clientX - touchX;
      if (Math.abs(delta) > 55) stepLightbox(delta < 0 ? 1 : -1);
      touchX = null;
    }, { passive: true });
  }

  /* ----- card rendering ----- */
  function renderCards(container, items) {
    if (!container) return;
    container.innerHTML = items.map(function (w) {
      var cat = categoryById[w.category] || { id: w.category, label: w.category };
      var st = statsFor(w);
      var orientation = orientationOf(w);
      var badge = orientation === "portrait" ? PHONE_SVG + "Phone" : orientation === "landscape" ? "Desktop" : orientation ? "Square" : "";
      return (
        '<article class="card pin">' +
        '<div class="pin-media">' +
        '<button type="button" class="card-media" data-open="' + esc(w.id) + '" aria-label="Preview ' + esc(w.title) + '">' +
        pictureHTML(w) +
        '<span class="pin-shade"></span></button>' +
        '<div class="pin-top"><span class="pin-cat">' + esc(cat.label) + "</span>" +
        '<a class="pin-save" href="' + esc(w.src) + '" download="' + esc(downloadName(w)) + '">Save</a></div>' +
        '<a class="pin-download" href="' + esc(w.src) + '" download="' + esc(downloadName(w)) + '" aria-label="Download ' + esc(w.title) + '">' + DL_SVG + "</a>" +
        "</div>" +
        '<div class="pin-meta"><h3><button type="button" class="pin-title" data-open="' + esc(w.id) + '">' + esc(w.title) + "</button></h3>" +
        '<div class="pin-sub"><span class="avatar" aria-hidden="true">' + esc((authorOf(w).charAt(0) || "W").toUpperCase()) + "</span>" +
        '<span class="pin-author">' + esc(authorOf(w)) + " \u00b7 " + esc(cat.label) + "</span>" +
        (badge ? '<span class="pin-res">' + badge + "</span>" : "") +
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

  /* ----- one-page feed: chips + search + filters all work in place ----- */
  var galleryGrid = byId("gallery-grid");
  var galleryState = {
    category: params.get("category") || "",
    query: (params.get("search") || "").trim(),
    orientation: "",
    sort: "featured"
  };

  function sortItems(items) {
    if (galleryState.sort === "az") return items.slice().sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (galleryState.sort === "za") return items.slice().sort(function (a, b) { return b.title.localeCompare(a.title); });
    if (galleryState.sort === "random") return items.slice().sort(function () { return Math.random() - 0.5; });
    return items;
  }
  function syncFeedUrl() {
    if (!window.history || !history.replaceState) return;
    var url = new URL(location.href);
    if (galleryState.category) url.searchParams.set("category", galleryState.category);
    else url.searchParams.delete("category");
    if (galleryState.query) url.searchParams.set("search", galleryState.query);
    else url.searchParams.delete("search");
    history.replaceState(null, "", url.toString());
  }
  function updateHero() {
    var cat = categoryById[galleryState.category];
    var query = galleryState.query.trim();
    var eyebrow = byId("gallery-eyebrow");
    var titleEl = byId("gallery-title");
    var descEl = byId("gallery-desc");
    var searchInput = byId("gallery-search");
    if (eyebrow) eyebrow.textContent = cat ? "Category \u00b7 " + cat.label : (query ? "Search results" : "The collection");
    if (titleEl) {
      if (cat) titleEl.innerHTML = '<em class="hm-serif grad">' + esc(cat.label) + "</em> wallpapers";
      else if (query) titleEl.innerHTML = 'Results for <em class="hm-serif grad">\u201c' + esc(query) + "\u201d</em>";
      else titleEl.innerHTML = 'All <em class="hm-serif grad">wallpapers</em>';
    }
    if (descEl) {
      descEl.textContent = cat
        ? cat.description
        : (query
          ? "Showing titles that match your search across all " + categories.length + " categories."
          : all.length + " hand-picked wallpapers across " + categories.length + " categories \u2014 preview for free, save with a free account.");
    }
    if (searchInput) {
      if (searchInput.value !== galleryState.query) searchInput.value = galleryState.query;
      searchInput.placeholder = cat ? "Search in " + cat.label + "\u2026" : "Search all wallpapers\u2026";
    }
    renderChips();
  }
  function applyFilter(q) {
    if (typeof q === "string") galleryState.query = q;
    var query = galleryState.query.trim().toLowerCase();
    var items = all.filter(function (w) {
      if (galleryState.category && w.category !== galleryState.category) return false;
      if (!query) return true;
      var c = categoryById[w.category] || {};
      return String(w.title).toLowerCase().indexOf(query) !== -1 ||
        String(c.label || "").toLowerCase().indexOf(query) !== -1 ||
        String(w.category || "").toLowerCase().indexOf(query) !== -1;
    });
    if (galleryState.orientation) {
      items = items.filter(function (w) { return orientationOf(w) === galleryState.orientation; });
    }
    items = sortItems(items);
    renderCards(galleryGrid, items);
    var countEl = byId("gallery-count");
    if (countEl) countEl.textContent = items.length + (items.length === 1 ? " wallpaper" : " wallpapers");
    var emptyEl = byId("gallery-empty");
    if (emptyEl) emptyEl.hidden = items.length !== 0;
    var clear = byId("clear-filters");
    if (clear) clear.hidden = !(galleryState.category || galleryState.query || galleryState.orientation || galleryState.sort !== "featured");
    return items;
  }

  /* ----- header search: filter in place on the feed, otherwise open it ----- */
  var headerSearch = byId("header-search");
  if (headerSearch) {
    headerSearch.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = headerSearch.querySelector("input").value.trim();
      if (galleryGrid) {
        galleryState.category = "";
        applyFilter(q);
        updateHero();
        syncFeedUrl();
      } else {
        location.href = q ? "index.html?search=" + encodeURIComponent(q) : "index.html";
      }
    });
  }

  /* ----- category chips ----- */
  function renderChips() {
    var chipsEl = byId("category-chips");
    if (!chipsEl) return;
    var chipItems = [{ id: "", label: "All" }].concat(
      categories.map(function (c) { return { id: c.id, label: c.label }; })
    );
    chipsEl.innerHTML = chipItems.map(function (c) {
      var n = c.id ? all.filter(function (w) { return w.category === c.id; }).length : all.length;
      var isActive = c.id ? galleryState.category === c.id : !galleryState.category;
      var href = c.id ? "index.html?category=" + c.id : "index.html";
      return '<a class="chip-link' + (isActive ? " active" : "") + '" href="' + href + '" data-chip="' + c.id + '"' +
        (isActive ? ' aria-current="page"' : "") + ">" + esc(c.label) + '<span class="chip-count">' + n + "</span></a>";
    }).join("");
    chipsEl.querySelectorAll("[data-chip]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        if (!galleryGrid) return; // other pages: follow the link to the feed
        e.preventDefault();
        galleryState.category = link.getAttribute("data-chip");
        galleryState.query = "";
        var headerInput = headerSearch && headerSearch.querySelector("input");
        if (headerInput) headerInput.value = "";
        applyFilter();
        updateHero();
        syncFeedUrl();
      });
    });
  }
  renderChips();

  if (galleryGrid) {
    var searchInput = byId("gallery-search");
    if (searchInput) searchInput.addEventListener("input", debounce(function () {
      applyFilter(searchInput.value);
      updateHero();
      syncFeedUrl();
    }, 160));
    var orientationSel = byId("filter-orientation");
    if (orientationSel) orientationSel.addEventListener("change", function () {
      galleryState.orientation = orientationSel.value;
      applyFilter();
    });
    var sortSel = byId("filter-sort");
    if (sortSel) sortSel.addEventListener("change", function () {
      galleryState.sort = sortSel.value;
      applyFilter();
    });
    var shuffleBtn = byId("shuffle-btn");
    if (shuffleBtn) shuffleBtn.addEventListener("click", function () {
      galleryState.sort = "random";
      if (sortSel) sortSel.value = "random";
      applyFilter();
    });
    var clearBtn = byId("clear-filters");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      galleryState = { category: "", query: "", orientation: "", sort: "featured" };
      if (orientationSel) orientationSel.value = "";
      if (sortSel) sortSel.value = "featured";
      var headerInput = headerSearch && headerSearch.querySelector("input");
      if (headerInput) headerInput.value = "";
      applyFilter();
      updateHero();
      syncFeedUrl();
    });
    updateHero();
    applyFilter();
  }

  /* ----- hero counts ----- */
  function renderCounts() {
    document.querySelectorAll("[data-count]").forEach(function (el) {
      var key = el.getAttribute("data-count");
      if (key === "wallpapers") el.textContent = all.length;
      if (key === "categories") el.textContent = categories.length;
    });
  }
  renderCounts();

  /* ----- contact form (demo: no backend) ----- */
  var contactForm = byId("contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = byId("contact-success");
      if (ok) ok.classList.add("show");
      contactForm.reset();
    });
  }

  /* ----- intro screen: LightTunnel stage that recedes into the backdrop, then the feed opens ----- */
  var intro = byId("intro");
  if (intro) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var introDone = false;
    var SCROLL_KEYS = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " ", "Spacebar"];
    var safetyTimer = null;
    var autoTimer = null;
    var revealTimer = null;
    var hideTimer = null;
    var siblings = [document.querySelector(".skip-link"), document.querySelector(".site-header"), byId("main"), document.querySelector("[data-footer]")].filter(Boolean);
    function setBackgroundInert(value) {
      siblings.forEach(function (el) {
        if (value) el.setAttribute("inert", "");
        else el.removeAttribute("inert");
      });
    }
    function pinTop() {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
    function keepAtTop() {
      if (!intro.classList.contains("intro-gone")) pinTop();
    }
    function blockScroll(e) {
      if (e.type === "keydown" && SCROLL_KEYS.indexOf(e.key) === -1) return;
      e.preventDefault();
    }
    function stopBlockingScroll() {
      window.removeEventListener("wheel", blockScroll);
      window.removeEventListener("touchmove", blockScroll);
      window.removeEventListener("keydown", blockScroll);
      window.removeEventListener("scroll", keepAtTop);
    }
    function dismissIntro() {
      if (introDone) return;
      introDone = true;
      clearTimeout(safetyTimer);
      clearTimeout(autoTimer);
      clearTimeout(revealTimer);
      intro.classList.add("intro-hide");
      document.body.classList.add("intro-leaving");
      /* Swallow the dismissing wheel / touch / key gesture while the stage
         expands, so the feed opens at the top. */
      window.addEventListener("wheel", blockScroll, { passive: false });
      window.addEventListener("touchmove", blockScroll, { passive: false });
      window.addEventListener("keydown", blockScroll);
      window.addEventListener("scroll", keepAtTop, { passive: true });
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        stopBlockingScroll();
        pinTop();
        intro.classList.add("intro-gone");
        document.body.classList.remove("intro-locked", "intro-leaving");
        document.body.classList.add("intro-reveal");
        setBackgroundInert(false);
        var main = document.getElementById("main");
        if (main) main.focus({ preventScroll: true });
        clearTimeout(revealTimer);
        revealTimer = setTimeout(function () {
          document.body.classList.remove("intro-reveal");
        }, 900);
      }, 1000);
    }
    function autoDismiss() {
      if (document.hidden) {
        autoTimer = setTimeout(autoDismiss, 1500);
        return;
      }
      dismissIntro();
    }
    function showIntro() {
      if (reduced) return;
      introDone = false;
      clearTimeout(safetyTimer);
      clearTimeout(autoTimer);
      clearTimeout(revealTimer);
      clearTimeout(hideTimer);
      stopBlockingScroll();
      intro.classList.remove("intro-hide", "intro-gone", "intro-ready");
      document.body.classList.remove("intro-leaving", "intro-reveal");
      document.body.classList.add("intro-locked");
      setBackgroundInert(true);
      pinTop();
      window.addEventListener("scroll", keepAtTop, { passive: true });
      safetyTimer = setTimeout(dismissIntro, 20000);
      autoTimer = setTimeout(autoDismiss, 2800);
      void intro.offsetWidth;
      intro.classList.add("intro-ready");
      intro.focus({ preventScroll: true });
    }
    if (reduced) {
      intro.remove();
      document.body.classList.remove("intro-locked", "intro-leaving", "intro-reveal");
    } else {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      showIntro();
      window.addEventListener("wheel", dismissIntro, { passive: true });
      window.addEventListener("touchmove", dismissIntro, { passive: true });
      window.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || SCROLL_KEYS.indexOf(e.key) !== -1) dismissIntro();
      });
      var introBtn = byId("intro-explore");
      if (introBtn) introBtn.addEventListener("click", dismissIntro);
      intro.addEventListener("click", dismissIntro);
      window.addEventListener("pageshow", function (e) { if (e.persisted) showIntro(); });
    }
  }

  /* ----- deep link: ?wallpaper=<category/slug> opens that pin ----- */
  function openDeepLink() {
    var deepId = params.get("wallpaper");
    if (!deepId || !itemById[deepId] || !dialog) return;
    var deepItem = itemById[deepId];
    var deepList = all.filter(function (w) { return w.category === deepItem.category; });
    if (!deepList.length) deepList = [deepItem];
    openLightbox(deepList, Math.max(0, deepList.findIndex(function (w) { return w.id === deepId; })));
  }

  /* ----- uploads (async: IndexedDB) ----- */
  function loadUploads() {
    if (!Store.listUploads) return Promise.resolve();
    return Store.migrateLegacyUploads()
      .then(function () { return Store.listUploads(); })
      .then(function (records) {
        uploads = (records || []).map(function (u) {
          var src = u.blob ? URL.createObjectURL(u.blob) : u.src;
          return {
            id: "upload/" + u.id, title: u.title, category: u.category, src: src,
            ext: u.ext || "png", uploaded: true, bytes: u.bytes || 0, createdAt: u.createdAt || 0
          };
        });
        rebuild();
        renderChips();
        renderCounts();
        if (galleryGrid) applyFilter(galleryState.query);
        lbList = lbList.map(function (w) { return itemById[w.id]; }).filter(Boolean);
        openDeepLink();
      });
  }

  /* ----- detail page actions (share / like) ----- */
  document.querySelectorAll("[data-share-url]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = btn.getAttribute("data-share-url");
      if (navigator.share) {
        navigator.share({ title: document.title, url: url }).catch(function () { /* cancelled */ });
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { toast("Link copied."); }).catch(function () { toast(url); });
      } else toast(url);
    });
  });
  document.querySelectorAll("[data-like-id]").forEach(function (btn) {
    var id = btn.getAttribute("data-like-id");
    var countEl = btn.parentNode.querySelector("[data-like-count]");
    var item = itemById[id];
    var base = item ? statsRaw(item).likes : 0;
    function sync() {
      var liked = Store.isLiked ? Store.isLiked(id) : false;
      btn.setAttribute("aria-pressed", liked ? "true" : "false");
      btn.textContent = liked ? "\u2665 Liked" : "\u2661 Like";
      if (countEl) countEl.textContent = fmtNum(base + (liked ? 1 : 0));
    }
    btn.addEventListener("click", function () { if (Store.toggleLike) { Store.toggleLike(id); sync(); } });
    sync();
  });

  /* ----- PWA ----- */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").then(function (reg) {
        reg.addEventListener("updatefound", function () {
          var worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", function () {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              toast("A new Wallora version is ready.", { label: "Reload", onClick: function () { location.reload(); } });
            }
          });
        });
      }).catch(function () { /* offline is optional */ });
    });
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installPrompt = e;
    renderFooter();
  });
  window.addEventListener("appinstalled", function () { installPrompt = null; renderFooter(); });
  window.addEventListener("offline", function () { toast("You're offline \u2014 cached pages and wallpapers still work."); });

  openDeepLink();
  loadUploads();
})();
