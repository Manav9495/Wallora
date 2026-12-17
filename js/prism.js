/* Wallora — shared Prism WebGL2 backdrop (vanilla port of React Bits' Prism).
   Mounts one fixed, non-interactive canvas behind every page. The CSS layer owns
   the fallback gradient, vignette and grain; this file only paints the light. */
(function () {
  "use strict";

  var host = document.querySelector(".prism-bg");
  if (!host) {
    host = document.createElement("div");
    host.className = "prism-bg";
    host.setAttribute("aria-hidden", "true");
    document.body.insertBefore(host, document.body.firstChild);
  }
  if (host.dataset.prismMounted === "true") return;
  host.dataset.prismMounted = "true";

  var canvas = document.createElement("canvas");
  canvas.className = "prism-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  canvas.addEventListener("webglcontextlost", function (event) {
    event.preventDefault();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    host.classList.add("prism-fallback");
  });

  var gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power"
  });
  if (!gl) {
    host.classList.add("prism-fallback");
    return;
  }

  var INTRO_SECONDS = 1.4;
  var PALETTE_SIZE = 64;
  var HUE_W = [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114];
  var HUE_U = [0.701, -0.587, -0.114, -0.299, 0.413, -0.114, -0.3, -0.588, 0.886];
  var HUE_V = [0.168, -0.331, 0.5, 0.328, 0.035, -0.5, -0.497, 0.296, 0.201];

  var VERTEX = "#version 300 es\n" +
    "void main() {\n" +
    "  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));\n" +
    "  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);\n" +
    "}";

  var FRAGMENT = "#version 300 es\n" +
    "precision highp float;\n" +
    "uniform vec2 uResolution;\n" +
    "uniform mat3 uRay;\n" +
    "uniform float uGlow;\n" +
    "uniform vec2 uOffset;\n" +
    "uniform float uColorFreq;\n" +
    "uniform float uCenterShift;\n" +
    "uniform float uInvBaseHalf;\n" +
    "uniform float uInvHeight;\n" +
    "uniform float uMinAxis;\n" +
    "uniform float uPxScale;\n" +
    "uniform sampler2D uPalette;\n" +
    "uniform int uUsePalette;\n" +
    "uniform float uTime;\n" +
    "uniform float uNoise;\n" +
    "uniform float uSaturation;\n" +
    "uniform mat3 uHue;\n" +
    "uniform int uUseHue;\n" +
    "uniform float uLight;\n" +
    "uniform float uNeutral;\n" +
    "out vec4 outColor;\n" +
    "\n" +
    "const vec4 PHASE_COS = vec4(1.0, 0.5403023058681398, -0.4161468365471424, -0.9899924966004454);\n" +
    "const vec4 PHASE_SIN = vec4(0.0, 0.8414709848078965, 0.9092974268256817, 0.1411200080598672);\n" +
    "\n" +
    "float rand(vec2 co) {\n" +
    "  return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453123);\n" +
    "}\n" +
    "\n" +
    "float pyramid(vec3 p) {\n" +
    "  vec3 q = vec3(abs(p.x) * uInvBaseHalf, abs(p.y) * uInvHeight, abs(p.z) * uInvBaseHalf);\n" +
    "  return max((q.x + q.y + q.z - 1.0) * uMinAxis * 0.5773502691896258, -p.y);\n" +
    "}\n" +
    "\n" +
    "vec3 grade(vec3 col, vec2 seed) {\n" +
    "  col += (rand(seed) - 0.5) * uNoise;\n" +
    "  col = clamp(col, 0.0, 1.0);\n" +
    "  float L = dot(col, vec3(0.2126, 0.7152, 0.0722));\n" +
    "  col = clamp(mix(vec3(L), col, uSaturation), 0.0, 1.0);\n" +
    "  if (uUseHue == 1) col = clamp(uHue * col, 0.0, 1.0);\n" +
    "  return col;\n" +
    "}\n" +
    "\n" +
    "void main() {\n" +
    "  vec2 f = (gl_FragCoord.xy - 0.5 * uResolution - uOffset) * uPxScale;\n" +
    "  vec3 origin = uRay * vec3(f, 0.0);\n" +
    "  vec3 axis = uRay[2];\n" +
    "  float z = 5.0;\n" +
    "  vec4 o = vec4(0.0);\n" +
    "  for (int i = 0; i < 100; i++) {\n" +
    "    vec3 p = origin + axis * z;\n" +
    "    float d = 0.1 + 0.2 * abs(pyramid(p + vec3(0.0, uCenterShift, 0.0)));\n" +
    "    z -= d;\n" +
    "    float phase = (p.y + z) * uColorFreq;\n" +
    "    vec4 band = sin(phase) * PHASE_COS + cos(phase) * PHASE_SIN + 1.0;\n" +
    "    if (uUsePalette == 1) band.rgb = texture(uPalette, vec2(phase * 0.15915494309189535, 0.5)).rgb * 2.0;\n" +
    "    o += band / d;\n" +
    "  }\n" +
    "  vec4 raw = o * o * uGlow / 1e5;\n" +
    "  vec4 e = exp(2.0 * raw);\n" +
    "  vec4 mapped = (e - 1.0) / (e + 1.0);\n" +
    "  vec2 seed = gl_FragCoord.xy + vec2(uTime);\n" +
    "  if (uLight > 0.5) {\n" +
    "    float peak = max(raw.r, max(raw.g, raw.b));\n" +
    "    vec3 hue = grade(raw.rgb / max(peak, 1e-6), seed);\n" +
    "    vec3 ink = pow(hue, vec3(1.5)) * mix(0.86, 0.32, uNeutral);\n" +
    "    float strength = max(mapped.r, max(mapped.g, mapped.b)) * mapped.a;\n" +
    "    float cover = clamp(strength * 0.95 + (rand(seed.yx) - 0.5) * uNoise * 0.5, 0.0, 1.0);\n" +
    "    outColor = vec4(ink * cover, cover);\n" +
    "  } else {\n" +
    "    outColor = vec4(grade(mapped.rgb, seed) * mapped.a, mapped.a);\n" +
    "  }\n" +
    "}";

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function compile(type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function link() {
    var vertex = compile(gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    var program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    var uniforms = {};
    var count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) {
      var info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program: program, uniforms: uniforms };
  }

  var shader = link();
  if (!shader) {
    host.classList.add("prism-fallback");
    return;
  }
  var u = shader.uniforms;
  var vao = gl.createVertexArray();
  var paletteTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, paletteTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PALETTE_SIZE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var view = { width: 1, height: 1, scale: 1 };
  var pose = { yaw: 0, pitch: 0, roll: 0 };
  var pointer = { x: 0, y: 0, inside: false };
  var settings = {
    height: 3.5,
    baseWidth: 5.5,
    animationType: "rotate",
    glow: 1,
    offsetX: 0,
    offsetY: 0,
    noise: 0,
    scale: 3.6,
    hueShift: 0,
    colorFrequency: 1,
    colors: [],
    saturation: 1.5,
    timeScale: 0.5,
    interactive: true,
    hoverStrength: 2,
    inertia: 0.05,
    intro: true,
    resolution: window.innerWidth <= 760 ? 0.5 : 0.62,
    lightMode: document.documentElement.dataset.theme === "light",
    dpr: Math.min(window.devicePixelRatio || 1, 1.5)
  };
  var time = 0;
  var introClock = settings.intro && !reduce ? 0 : 1;
  var raf = 0;
  var last = 0;
  var visible = true;
  var paletteKey = "";

  function syncThemeMode() {
    var light = document.documentElement.dataset.theme === "light";
    if (settings.lightMode === light) return;
    settings.lightMode = light;
    draw();
    wake();
  }
  if ("MutationObserver" in window) {
    new MutationObserver(syncThemeMode).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
  }

  function rotation(yaw, pitch, roll) {
    var cy = Math.cos(yaw);
    var sy = Math.sin(yaw);
    var cx = Math.cos(pitch);
    var sx = Math.sin(pitch);
    var cz = Math.cos(roll);
    var sz = Math.sin(roll);
    return [
      cy * cz + sy * sx * sz,
      cx * sz,
      -sy * cz + cy * sx * sz,
      -cy * sz + sy * sx * cz,
      cx * cz,
      sy * sz + cy * sx * cz,
      sy * cx,
      -sx,
      cy * cx
    ];
  }

  function multiply(a, b) {
    var out = new Array(9);
    for (var c = 0; c < 3; c++) {
      for (var r = 0; r < 3; r++) {
        out[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
      }
    }
    return out;
  }

  function orientation() {
    var tilt = rotation(pose.yaw, pose.pitch, pose.roll);
    if (settings.animationType === "rotate") {
      var t = time * settings.timeScale;
      var c0 = Math.cos(t);
      var c1 = Math.cos(t + 33);
      var c2 = Math.cos(t + 11);
      return multiply(tilt, [c0, 0, c2, 0, 1, 0, c1, 0, c0]);
    }
    if (settings.animationType === "3drotate") {
      var t3 = time * settings.timeScale;
      return multiply(tilt, rotation(t3 * 0.55, Math.sin(t3 * 0.6 + 0.6) * 0.6, Math.sin(t3 * 0.35 + 1.9) * 0.5));
    }
    return tilt;
  }

  function syncPalette() {
    var key = settings.colors.join(",");
    if (key === paletteKey) return;
    paletteKey = key;
    if (!settings.colors.length) {
      gl.bindTexture(gl.TEXTURE_2D, paletteTexture);
      return;
    }
    var probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    var stops = settings.colors.map(function (value) {
      if (!probe) return [255, 255, 255];
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "#000000";
      probe.fillStyle = String(value);
      probe.fillRect(0, 0, 1, 1);
      var data = probe.getImageData(0, 0, 1, 1).data;
      return [data[0], data[1], data[2]];
    });
    var data = new Uint8Array(PALETTE_SIZE * 4);
    for (var i = 0; i < PALETTE_SIZE; i++) {
      var position = (i / PALETTE_SIZE) * stops.length;
      var index = Math.floor(position);
      var a = stops[index % stops.length];
      var b = stops[(index + 1) % stops.length];
      var t = position - index;
      var k = t * t * (3 - 2 * t);
      for (var c = 0; c < 3; c++) data[i * 4 + c] = Math.round(a[c] + (b[c] - a[c]) * k);
      data[i * 4 + 3] = 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, paletteTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PALETTE_SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  function draw() {
    syncPalette();
    var half = settings.baseWidth * 0.5;
    var ignite = introClock * introClock * (3 - 2 * introClock);
    var c = Math.cos(settings.hueShift);
    var sn = Math.sin(settings.hueShift);
    gl.bindVertexArray(vao);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(shader.program);
    gl.uniform2f(u.uResolution, canvas.width, canvas.height);
    gl.uniformMatrix3fv(u.uRay, false, orientation());
    gl.uniform1f(u.uGlow, settings.glow * ignite * ignite);
    gl.uniform2f(u.uOffset, settings.offsetX * view.scale, -settings.offsetY * view.scale);
    gl.uniform1f(u.uColorFreq, settings.colorFrequency);
    gl.uniform1f(u.uCenterShift, settings.height * 0.25);
    gl.uniform1f(u.uInvBaseHalf, 1 / half);
    gl.uniform1f(u.uInvHeight, 1 / settings.height);
    gl.uniform1f(u.uMinAxis, Math.min(half, settings.height));
    gl.uniform1f(u.uPxScale, 1 / (canvas.height * 0.1 * settings.scale));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, paletteTexture);
    gl.uniform1i(u.uPalette, 0);
    gl.uniform1i(u.uUsePalette, settings.colors.length ? 1 : 0);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uNoise, settings.noise);
    gl.uniform1f(u.uSaturation, settings.saturation);
    gl.uniformMatrix3fv(
      u.uHue,
      false,
      HUE_W.map(function (w, i) { return w + HUE_U[i] * c + HUE_V[i] * sn; })
    );
    gl.uniform1i(u.uUseHue, Math.abs(settings.hueShift) > 0.0001 ? 1 : 0);
    gl.uniform1f(u.uLight, settings.lightMode ? 1 : 0);
    gl.uniform1f(u.uNeutral, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function resize() {
    var width = Math.max(1, host.clientWidth);
    var height = Math.max(1, host.clientHeight);
    view.width = width;
    view.height = height;
    var dpr = Math.min(settings.dpr || window.devicePixelRatio || 1, 2);
    var fit = Math.sqrt(700000 / Math.max(1, width * height * dpr * dpr));
    view.scale = dpr * Math.min(settings.resolution, fit);
    canvas.width = Math.max(1, Math.round(width * view.scale));
    canvas.height = Math.max(1, Math.round(height * view.scale));
    draw();
    wake();
  }

  function isPaused() {
    return document.hidden || !visible || document.body.classList.contains("intro-locked");
  }

  function frame(now) {
    raf = 0;
    if (isPaused()) {
      last = 0;
      return;
    }
    if (Math.round(view.width * view.scale) !== canvas.width) {
      resize();
      return;
    }
    var dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60;
    last = now;
    if (!reduce) time += dt;
    if (introClock < 1) introClock = Math.min(1, introClock + dt / INTRO_SECONDS);
    var hover = settings.animationType === "hover";
    var aim = pointer.inside && !reduce && (hover || settings.interactive);
    var reach = (hover ? 0.6 : 0.09) * settings.hoverStrength;
    var yaw = aim ? -pointer.x * reach : 0;
    var pitch = aim ? pointer.y * reach : 0;
    var follow = 1 - Math.pow(1 - settings.inertia, dt * 60);
    pose.yaw += (yaw - pose.yaw) * follow;
    pose.pitch += (pitch - pose.pitch) * follow;
    pose.roll += (0 - pose.roll) * (1 - Math.pow(0.9, dt * 60));
    draw();
    var settling = Math.abs(yaw - pose.yaw) + Math.abs(pitch - pose.pitch) + Math.abs(pose.roll) > 0.0001;
    var spinning = !reduce && !hover && settings.animationType !== "static" && settings.timeScale > 0;
    var busy = spinning || settling || introClock < 1 || (!reduce && settings.noise > 0);
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!raf && !isPaused()) raf = requestAnimationFrame(frame);
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch") return;
    var rect = host.getBoundingClientRect();
    var x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    var y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    pointer.inside = Math.abs(x) <= 1 && Math.abs(y) <= 1;
    pointer.x = clamp(x, -1, 1);
    pointer.y = clamp(y, -1, 1);
    if (settings.interactive || settings.animationType === "hover") wake();
  }

  function onPointerLeave() {
    pointer.inside = false;
    wake();
  }

  function onVisibility() {
    last = 0;
    wake();
  }

  var resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  if ("IntersectionObserver" in window) {
    var intersection = new IntersectionObserver(function (entries) {
      visible = entries.some(function (entry) { return entry.isIntersecting; });
      if (visible) {
        last = 0;
        wake();
      }
    });
    intersection.observe(host);
  }
  var bodyObserver = new MutationObserver(function () {
    last = 0;
    wake();
  });
  bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("blur", onPointerLeave);
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  wake();
})();
