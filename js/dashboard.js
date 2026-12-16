/* Wallora — dashboard: local uploads (stored in this browser, shown in galleries). */
(function () {
  "use strict";

  function $(sel) { return document.querySelector(sel); }
  function getSession() {
    try { return JSON.parse(localStorage.getItem("wallora-session") || "null"); } catch (e) { return null; }
  }
  function getUploads() {
    try {
      var list = JSON.parse(localStorage.getItem("wallora-uploads") || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  var session = getSession();
  if (!session) { location.href = "login.html?redirect=dashboard.html"; return; }
  var welcome = $("#dash-welcome");
  var userLine = $("#dash-user");
  if (welcome) welcome.textContent = "Welcome, " + session.name.split(" ")[0];
  if (userLine) {
    userLine.innerHTML = esc(session.email) + ' · <a href="login.html" id="switch-link">Switch account</a>';
  }

  var logout = $("#logout-btn");
  if (logout) {
    logout.addEventListener("click", function () {
      try { localStorage.removeItem("wallora-session"); } catch (e) { /* ignore */ }
      location.href = "index.html";
    });
  }

  var categorySelect = $("#upload-category");
  if (categorySelect && window.WALLORA_CATEGORIES) {
    categorySelect.innerHTML = window.WALLORA_CATEGORIES.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.label) + "</option>";
    }).join("");
  }

  var fileInput = $("#upload-file");
  var preview = $("#upload-preview");
  var previewUrl = null;
  if (fileInput && preview) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (file) {
        previewUrl = URL.createObjectURL(file);
        preview.src = previewUrl;
        preview.hidden = false;
      } else {
        preview.hidden = true;
      }
    });
  }

  function renderUploads() {
    var grid = $("#uploads-grid");
    var empty = $("#uploads-empty");
    if (!grid) return;
    var uploads = getUploads();
    grid.innerHTML = uploads.map(function (u) {
      var fname = u.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + (u.ext || "png");
      return (
        '<article class="card pin"><div class="pin-media">' +
        '<a class="card-media" href="' + esc(u.src) + '" download="' + esc(fname) + '">' +
        '<img src="' + esc(u.src) + '" alt="' + esc(u.title) + ' wallpaper"></a>' +
        '<div class="pin-top"><span class="pin-cat">' + esc(u.category) + "</span>" +
        '<a class="pin-save" href="' + esc(u.src) + '" download="' + esc(fname) + '">Save</a></div></div>' +
        '<div class="pin-meta"><h3 class="pin-title">' + esc(u.title) + "</h3>" +
        '<div class="pin-sub"><span class="avatar" aria-hidden="true">W</span>' +
        '<span class="pin-author">You · ' + esc(u.category) + "</span></div></div></article>"
      );
    }).join("");
    if (empty) empty.hidden = uploads.length !== 0;
  }
  renderUploads();

  var form = $("#upload-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var titleInput = $("#upload-title");
      var error = $("#upload-error"), success = $("#upload-success");
      if (error) error.classList.remove("show");
      if (success) success.classList.remove("show");

      var title = titleInput.value.trim();
      var file = fileInput.files && fileInput.files[0];
      if (!title || !file) {
        if (error) { error.textContent = "Please add a title and choose an image file."; error.classList.add("show"); }
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var ext = (file.type.split("/")[1] || "png").replace("jpeg", "jpg");
        var uploads = getUploads();
        uploads.unshift({
          id: String(Date.now()), title: title, category: categorySelect.value,
          src: String(reader.result), ext: ext
        });
        try {
          localStorage.setItem("wallora-uploads", JSON.stringify(uploads));
        } catch (err) {
          if (error) { error.textContent = "This image is too large to save in the browser demo (storage limit). Try a smaller file."; error.classList.add("show"); }
          return;
        }
        renderUploads();
        form.reset();
        if (preview) preview.hidden = true;
        if (success) { success.textContent = '"' + title + '" added — it now appears in its category gallery.'; success.classList.add("show"); }
      };
      reader.onerror = function () {
        if (error) { error.textContent = "Could not read that file. Please try another image."; error.classList.add("show"); }
      };
      reader.readAsDataURL(file);
    });
  }
})();
