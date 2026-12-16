/* Wallora — demo auth. Accounts live only in this browser (localStorage).
   There is no server: this is a front-end demo, not real authentication. */
(function () {
  "use strict";

  function $(sel) { return document.querySelector(sel); }
  function readUsers() {
    try { return JSON.parse(localStorage.getItem("wallora-users") || "[]"); } catch (e) { return []; }
  }
  function saveUsers(users) {
    try { localStorage.setItem("wallora-users", JSON.stringify(users)); } catch (e) { /* ignore */ }
  }
  function setSession(user) {
    try { localStorage.setItem("wallora-session", JSON.stringify({ name: user.name, email: user.email })); } catch (e) { /* ignore */ }
  }
  function setInvalid(input, message) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", Boolean(message));
    var err = field.querySelector(".error-text");
    if (err && message) err.textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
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

  var emailRe = /^[^ ]+@[^ ]+\.[a-z]{2,3}$/;
  function afterAuth() {
    var dest = new URLSearchParams(location.search).get("redirect") || "";
    return /^(index|gallery|dashboard|about)\.html(\?.*)?$/.test(dest) ? dest : "dashboard.html";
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
      check(username, /^[A-Za-z0-9_]{3,20}$/.test(username.value.trim()), "Use 3–20 letters, numbers or underscores.");
      check(email, emailRe.test(email.value.trim().toLowerCase()), "Please enter a valid email address.");
      check(pass, /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(pass.value),
        "At least 8 characters with upper, lower, number and symbol.");
      check(confirm, confirm.value !== "" && confirm.value === pass.value, "Passwords do not match.");

      if (!ok) return;
      var users = readUsers();
      if (users.some(function (u) { return u.email === email.value.trim().toLowerCase(); })) {
        setInvalid(email, "An account with this email already exists on this device. Try logging in.");
        return;
      }
      var user = {
        name: name.value.trim(), username: username.value.trim(),
        email: email.value.trim().toLowerCase(), password: pass.value
      };
      users.push(user); saveUsers(users); setSession(user);
      location.href = afterAuth();
    });
  }

  /* ----- log in ----- */
  var login = document.getElementById("login-form");
  if (login) {
    login.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("#login-email"), pass = $("#login-password");
      var formError = $("#login-error");
      var address = email.value.trim().toLowerCase();
      var valid = true;
      setInvalid(email, emailRe.test(address) ? "" : "Please enter a valid email address.");
      if (!emailRe.test(address)) valid = false;
      setInvalid(pass, pass.value ? "" : "Please enter your password.");
      if (!pass.value) valid = false;
      if (!valid) return;

      var user = readUsers().find(function (u) { return u.email === address; });
      if (user && user.password !== pass.value) {
        if (formError) { formError.textContent = "Incorrect password for this demo account."; formError.classList.add("show"); }
        return;
      }
      if (!user) {
        user = { name: address.split("@")[0].replace(/^\w/, function (c) { return c.toUpperCase(); }), username: "", email: address, password: pass.value };
        var users = readUsers(); users.push(user); saveUsers(users);
      }
      setSession(user);
      location.href = afterAuth();
    });
  }
})();
