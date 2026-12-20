/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* Wallora — dashboard: uploads in IndexedDB, edit/delete, storage meter, likes. */
(function () {
  "use strict";

  var Store = window.WalloraStore;
  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function fmtBytes(n) {
    if (!n) return "0 KB";
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }

  var session = Store.getSession();
  if (!session) { location.href = "login.html?redirect=dashboard.html"; return; }
  var welcome = $("#dash-welcome");
  var userLine = $("#dash-user");
  if (welcome) welcome.textContent = "Welcome, " + String(session.name || "there").split(" ")[0];
  if (userLine) {
    userLine.innerHTML = esc(session.email) + ' \u00b7 <a href="login.html" id="switch-link">Switch account</a>';
    var switchLink = $("#switch-link");
    if (switchLink) switchLink.addEventListener("click", function (e) {
      e.preventDefault();
      Store.clearSession();
      location.href = "login.html";
    });
  }

  var logout = $("#logout-btn");
  if (logout) logout.addEventListener("click", function () {
    Store.clearSession();
    location.href = "index.html";
  });

  var categorySelect = $("#upload-category");
  var editCategory = $("#edit-category");
  var categories = window.WALLORA_CATEGORIES || [];
  [categorySelect, editCategory].forEach(function (select) {
    if (!select) return;
    select.innerHTML = categories.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.label) + "</option>";
    }).join("");
  });

  /* ----- file pick + preview + drag & drop ----- */
  var fileInput = $("#upload-file");
  var preview = $("#upload-preview");
  var dropzone = $("#upload-dropzone");
  var pickedFile = null;
  var previewUrl = null;
  function setFile(file) {
    pickedFile = file || null;
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    if (preview && file) {
      previewUrl = URL.createObjectURL(file);
      preview.src = previewUrl;
      preview.hidden = false;
    } else if (preview) preview.hidden = true;
    var nameEl = $("#upload-file-name");
    if (nameEl) nameEl.textContent = file ? file.name + " \u00b7 " + fmtBytes(file.size) : "No file chosen";
  }
  if (fileInput) fileInput.addEventListener("change", function () {
    setFile(fileInput.files && fileInput.files[0]);
  });
  if (dropzone) {
    ["dragenter", "dragover"].forEach(function (type) {
      dropzone.addEventListener(type, function (e) { e.preventDefault(); dropzone.classList.add("is-drag"); });
    });
    ["dragleave", "drop"].forEach(function (type) {
      dropzone.addEventListener(type, function (e) { e.preventDefault(); dropzone.classList.remove("is-drag"); });
    });
    dropzone.addEventListener("drop", function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && /^image\//.test(file.type)) setFile(file);
    });
  }

  /* Downscale large photos before storing them in the browser. */
  function prepareBlob(file) {
    return new Promise(function (resolve) {
      if (!/^image\//.test(file.type) || file.size < 900 * 1024) { resolve(file); return; }
      var url = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        var max = 2200;
        var scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) { resolve(blob || file); }, "image/jpeg", 0.85);
      };
      image.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      image.src = url;
    });
  }

  /* ----- render uploads ----- */
  var uploadUrls = {};
  function uploadCard(u, url) {
    var ext = u.ext || "png";
    var fname = slug(u.title) + "." + ext;
    return (
      '<article class="card pin" data-upload="' + esc(u.id) + '"><div class="pin-media">' +
      '<a class="card-media" href="' + esc(url) + '" download="' + esc(fname) + '">' +
      '<img src="' + esc(url) + '" alt="' + esc(u.title) + ' wallpaper" loading="lazy" decoding="async"></a>' +
      '<div class="pin-top"><span class="pin-cat">' + esc(u.category) + "</span>" +
      '<a class="pin-save" href="' + esc(url) + '" download="' + esc(fname) + '">Save</a></div></div>' +
      '<div class="pin-meta"><h3 class="pin-title">' + esc(u.title) + "</h3>" +
      '<div class="upload-item-meta">' + fmtBytes(u.bytes || 0) + " \u00b7 " + esc(ext.toUpperCase()) + "</div>" +
      '<div class="upload-item-actions">' +
      '<button type="button" data-action="edit">Edit</button>' +
      '<a href="' + esc(url) + '" download="' + esc(fname) + '">Download</a>' +
      '<button type="button" data-action="delete" class="danger">Delete</button>' +
      "</div></div></article>"
    );
  }
  function renderUploads() {
    var grid = $("#uploads-grid");
    var empty = $("#uploads-empty");
    if (!grid) return Promise.resolve();
    return Store.listUploads().then(function (uploads) {
      Object.keys(uploadUrls).forEach(function (id) {
        if (!uploads.some(function (u) { return String(u.id) === id; })) {
          URL.revokeObjectURL(uploadUrls[id]);
          delete uploadUrls[id];
        }
      });
      grid.innerHTML = uploads.map(function (u) {
        if (!uploadUrls[u.id]) uploadUrls[u.id] = URL.createObjectURL(u.blob);
        return uploadCard(u, uploadUrls[u.id]);
      }).join("");
      if (empty) empty.hidden = uploads.length !== 0;
      var count = $("#uploads-count");
      if (count) count.textContent = uploads.length;
      return uploads;
    });
  }
  function renderStorage() {
    var bar = $("#storage-bar");
    var label = $("#storage-label");
    var detail = $("#storage-detail");
    if (!bar) return;
    Promise.all([Store.estimate(), Store.listUploads()]).then(function (results) {
      var est = results[0];
      var used = results[1].reduce(function (sum, u) { return sum + (u.bytes || 0); }, 0);
      var quota = est.quota || 0;
      var pct = quota ? Math.min(100, ((est.usage || used) / quota) * 100) : 0;
      bar.style.width = Math.max(pct, used ? 2 : 0) + "%";
      if (label) label.textContent = fmtBytes(used) + " of uploads";
      if (detail) detail.textContent = quota ? fmtBytes(est.usage) + " used of ~" + fmtBytes(quota) + " available to this site" : "Storage estimate unavailable in this browser";
    });
  }

  var grid = $("#uploads-grid");
  if (grid) {
    grid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var card = btn.closest("[data-upload]");
      var id = card.getAttribute("data-upload");
      if (btn.dataset.action === "delete") {
        if (!confirm("Delete this upload? This cannot be undone.")) return;
        Store.removeUpload(id).then(function () { renderUploads(); renderStorage(); });
      }
      if (btn.dataset.action === "edit") {
        Store.listUploads().then(function (uploads) {
          var u = uploads.find(function (x) { return String(x.id) === id; });
          if (!u) return;
          var dialog = $("#edit-dialog");
          $("#edit-id").value = id;
          $("#edit-title").value = u.title;
          if (editCategory) editCategory.value = u.category;
          if (dialog) {
            if (typeof dialog.showModal === "function") dialog.showModal();
            else dialog.setAttribute("open", "");
            $("#edit-title").focus();
          }
        });
      }
    });
  }
  var editForm = $("#edit-form");
  if (editForm) editForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var id = $("#edit-id").value;
    var title = $("#edit-title").value.trim();
    if (!title) return;
    Store.listUploads().then(function (uploads) {
      var u = uploads.find(function (x) { return String(x.id) === id; });
      if (!u) return;
      u.title = title;
      u.category = editCategory ? editCategory.value : u.category;
      return Store.updateUpload(u).then(function () {
        var dialog = $("#edit-dialog");
        if (dialog) dialog.close();
        renderUploads();
      });
    });
  });
  var editCancel = $("#edit-cancel");
  if (editCancel) editCancel.addEventListener("click", function () {
    var dialog = $("#edit-dialog");
    if (dialog) dialog.close();
  });
  var editDialog = $("#edit-dialog");
  if (editDialog) editDialog.addEventListener("click", function (e) {
    if (e.target === editDialog) editDialog.close();
  });

  /* ----- upload form ----- */
  var form = $("#upload-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var titleInput = $("#upload-title");
      var error = $("#upload-error"), success = $("#upload-success");
      if (error) error.classList.remove("show");
      if (success) success.classList.remove("show");
      var title = titleInput.value.trim();
      var file = pickedFile || (fileInput.files && fileInput.files[0]);
      if (!title || !file) {
        if (error) { error.textContent = "Please add a title and choose an image file."; error.classList.add("show"); }
        return;
      }
      if (!/^image\//.test(file.type)) {
        if (error) { error.textContent = "That file is not an image. Choose a JPG, PNG, WebP or AVIF."; error.classList.add("show"); }
        return;
      }
      prepareBlob(file).then(function (blob) {
        var ext = ((blob.type || file.type).split("/")[1] || "png").replace("jpeg", "jpg");
        return Store.addUpload({
          id: String(Date.now()), title: title, category: categorySelect ? categorySelect.value : "abstract",
          blob: blob, ext: ext, bytes: blob.size, createdAt: Date.now()
        });
      }).then(function () {
        return renderUploads();
      }).then(function () {
        form.reset();
        setFile(null);
        renderStorage();
        if (success) { success.textContent = '"' + title + '" added \u2014 it now appears in its category gallery.'; success.classList.add("show"); }
      }).catch(function () {
        if (error) { error.textContent = "Could not save that image. Try a smaller file."; error.classList.add("show"); }
      });
    });
  }
  renderUploads().then(renderStorage);

  /* ----- liked wallpapers ----- */
  var likedGrid = $("#liked-grid");
  if (likedGrid) {
    var wallpapers = window.WALLORA_WALLPAPERS || [];
    var likes = Store.getLikes();
    var liked = wallpapers.filter(function (w) { return likes.indexOf(w.id) !== -1; });
    var likedEmpty = $("#liked-empty");
    if (likedEmpty) likedEmpty.hidden = liked.length !== 0;
    var likedCount = $("#likes-count");
    if (likedCount) likedCount.textContent = liked.length;
    likedGrid.innerHTML = liked.map(function (w) {
      var m = (window.WALLORA_IMAGE_META || {})[w.id];
      var dims = m ? ' width="' + m.w + '" height="' + m.h + '"' : "";
      return '<a class="pin-media" href="wallpapers/' + esc(w.id) + '.html" style="display:block">' +
        '<img src="assets/thumbs/' + esc(w.category) + "/" + esc(w.id.split("/")[1]) + '-480.jpg" alt="' + esc(w.title) + ' wallpaper" loading="lazy" decoding="async"' + dims + ">" +
        "</a>";
    }).join("");
  }
})();
