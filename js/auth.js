/* MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. */
/* Wallora — demo auth. Accounts live only in this browser (localStorage).
   There is no server: this is a front-end demo, not real authentication. */
(function () {
  "use strict";

  var Store = window.WalloraStore;
  function $(sel) { return document.querySelector(sel); }
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var passwordRe = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

  function setInvalid(input, message) {
    if (!input) return;
    var field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", Boolean(message));
    var err = field.querySelector(".error-text");
    if (err && message) err.textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }
  function showNote(id, html) {
    var note = document.getElementById(id);
    if (!note) return;
    if (html === null) { note.classList.remove("show"); note.innerHTML = ""; return; }
    note.innerHTML = html;
    note.classList.add("show");
  }
  function redirectParam() {
    return new URLSearchParams(location.search).get("redirect") || "";
  }
  function afterAuth() {
    var dest = redirectParam().replace(/^gallery\.html/, "index.html");
    var allowed = /^(index|dashboard|about|credits)\.html(\?.*)?$/.test(dest) ||
      /^wallpapers\/[a-z0-9-]+\/[a-z0-9-]+\.html(\?.*)?$/.test(dest);
    return allowed ? dest : "dashboard.html";
  }

  /* carry the redirect through login <-> signup links */
  var redirect = redirectParam();
  if (redirect) {
    document.querySelectorAll("[data-redirect-link]").forEach(function (link) {
      var url = new URL(link.getAttribute("href"), location.href);
      url.searchParams.set("redirect", redirect);
      link.setAttribute("href", url.pathname.split("/").pop() + url.search);
    });
  }

  /* show / hide password */
  document.querySelectorAll("[data-show-for]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var input = document.getElementById(btn.dataset.showFor);
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
    });
  });

  /* ----- password strength (signup) ----- */
  var signupPass = document.getElementById("signup-password");
  var strength = document.getElementById("password-strength");
  if (signupPass && strength) {
    var bar = strength.querySelector("span");
    var label = strength.querySelector("p");
    signupPass.addEventListener("input", function () {
      var value = signupPass.value;
      strength.classList.toggle("show", value.length > 0);
      var score = 0;
      if (value.length >= 8) score++;
      if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
      if (/\d/.test(value)) score++;
      if (/[^A-Za-z0-9]/.test(value)) score++;
      if (value.length >= 12) score++;
      var pct = Math.min(100, score * 20);
      if (bar) {
        bar.style.width = pct + "%";
        bar.style.background = score <= 2 ? "#e60023" : score === 3 ? "#f59e0b" : "#16a34a";
      }
      if (label) label.textContent = score <= 2 ? "Weak \u2014 add upper, lower, number and a symbol" : score === 3 ? "Okay \u2014 a bit longer would be stronger" : "Strong password";
    });
  }

  /* ----- sign up ----- */
  var signup = document.getElementById("signup-form");
  if (signup) {
    signup.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = $("#signup-name"), username = $("#signup-username"), email = $("#signup-email");
      var pass = $("#signup-password"), confirm = $("#signup-confirm");
      var ok = true;
      function check(input, valid, msg) { setInvalid(input, valid ? "" : msg); if (!valid) ok = false; }

      check(name, name.value.trim().length >= 2, "Please enter your name.");
      check(username, /^[A-Za-z0-9_]{3,20}$/.test(username.value.trim()), "Use 3\u201320 letters, numbers or underscores.");
      check(email, emailRe.test(email.value.trim().toLowerCase()), "Please enter a valid email address.");
      check(pass, passwordRe.test(pass.value), "At least 8 characters with upper, lower, number and symbol.");
      check(confirm, confirm.value !== "" && confirm.value === pass.value, "Passwords do not match.");

      if (!ok) return;
      var users = Store.getUsers();
      if (users.some(function (u) { return u.email === email.value.trim().toLowerCase(); })) {
        setInvalid(email, "An account with this email already exists on this device. Try logging in.");
        return;
      }
      if (users.some(function (u) { return (u.username || "").toLowerCase() === username.value.trim().toLowerCase(); })) {
        setInvalid(username, "That username is taken on this device. Try another.");
        return;
      }
      var user = {
        name: name.value.trim(), username: username.value.trim(),
        email: email.value.trim().toLowerCase(), password: pass.value
      };
      users.push(user);
      Store.saveUsers(users);
      Store.setSession(user);
      location.href = afterAuth();
    });
  }

  /* ----- log in ----- */
  var login = document.getElementById("login-form");
  if (login) {
    login.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("#login-email"), pass = $("#login-password");
      var address = email.value.trim().toLowerCase();
      var valid = true;
      setInvalid(email, emailRe.test(address) ? "" : "Please enter a valid email address.");
      if (!emailRe.test(address)) valid = false;
      setInvalid(pass, pass.value ? "" : "Please enter your password.");
      if (!pass.value) valid = false;
      if (!valid) return;

      var user = Store.getUsers().find(function (u) { return u.email === address; });
      if (!user) {
        showNote("login-note", "No account for <strong>" + address.replace(/[<>&"]/g, "") + "</strong> on this device. " +
          '<a href="signup.html' + (redirect ? "?redirect=" + encodeURIComponent(redirect) : "") + '">Create one</a> \u2014 or use a different email.');
        return;
      }
      if (user.password !== pass.value) {
        showNote("login-note", "Incorrect password for this demo account. " + '<a href="#reset" id="reset-inline">Reset it</a> if you forgot it.');
        var inline = document.getElementById("reset-inline");
        if (inline) inline.addEventListener("click", function (ev) { ev.preventDefault(); openReset(address); });
        return;
      }
      showNote("login-note", null);
      Store.setSession(user);
      location.href = afterAuth();
    });
  }

  /* ----- forgot password (demo reset dialog) ----- */
  var resetDialog = document.getElementById("reset-dialog");
  var resetEmail = document.getElementById("reset-email");
  function openReset(address) {
    if (!resetDialog) return;
    if (resetEmail && address) resetEmail.value = address;
    showNote("reset-note", null);
    if (typeof resetDialog.showModal === "function") resetDialog.showModal();
    else resetDialog.setAttribute("open", "");
    if (resetEmail) resetEmail.focus();
  }
  var forgot = document.getElementById("forgot-link");
  if (forgot) forgot.addEventListener("click", function (e) {
    e.preventDefault();
    var email = $("#login-email");
    openReset(email ? email.value.trim().toLowerCase() : "");
  });
  var resetForm = document.getElementById("reset-form");
  if (resetForm) {
    resetForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("reset-email");
      var pass = document.getElementById("reset-password");
      var address = email.value.trim().toLowerCase();
      if (!emailRe.test(address)) { showNote("reset-note", "Enter the email you signed up with."); return; }
      if (!passwordRe.test(pass.value)) { showNote("reset-note", "New password needs 8+ characters with upper, lower, number and symbol."); return; }
      var users = Store.getUsers();
      var user = users.find(function (u) { return u.email === address; });
      if (!user) { showNote("reset-note", "No account for that email on this device."); return; }
      user.password = pass.value;
      Store.saveUsers(users);
      showNote("reset-note", "Password updated. You can log in now.");
      pass.value = "";
    });
  }
  var resetClose = document.getElementById("reset-close");
  if (resetClose) resetClose.addEventListener("click", function () { resetDialog.close(); });
})();
