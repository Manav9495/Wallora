---
name: Prism backdrop
description: Reuse Wallora's archived Prism WebGL2 backdrop (vanilla port of React Bits Prism) as a full-page animated background or framed intro stage. Use when a project needs the red/wine Prism light, its glass-stage clip reveal, fallback gradient, pointer tilt, or reduced-motion behavior.
---

# Prism backdrop

This is the archived Prism implementation that Wallora used before switching to
LightTunnel. It is a dependency-free WebGL2 port of React Bits' Prism. Keep it
for reuse; it is no longer loaded by the live Wallora pages.

## Files

- `references/prism.js` — the vanilla WebGL2 renderer. It mounts `.prism-bg`,
  creates the canvas, compiles the shader, handles resize, visibility, pointer
  tilt, reduced motion, and the one-time ignition.
- `references/prism.css` — the mount, fallback gradient, veil, canvas, and
  intro-stage clip-path rules.

## Integrate

1. Add the mount as the first child of `<body>`:

   ```html
   <div class="prism-bg" aria-hidden="true"></div>
   ```

2. Load the renderer before `</body>`:

   ```html
   <script src="js/prism.js"></script>
   ```

3. Add the tokens and mount styles from `references/prism.css` to the site CSS.
   Keep `html`/`body` backgrounds transparent so the fixed canvas shows through
   the glass surfaces. The host must stay `position: fixed; inset: 0;
   z-index: -1; pointer-events: none`.

4. If WebGL2 is unavailable the script adds `.prism-fallback`; the CSS gradient
   on `.prism-bg` then becomes the visible backdrop. Do not remove that fallback.

5. To use the framed intro reveal, add `body.intro-locked` while the intro is up
   and `body.intro-leaving` when dismissing:

   ```css
   body.intro-locked .prism-bg {
     clip-path: inset(var(--intro-inset-y) var(--intro-inset-x) round var(--intro-radius));
     transition: clip-path 0.95s cubic-bezier(0.76, 0, 0.24, 1);
   }
   body.intro-leaving .prism-bg { clip-path: inset(0 round 0); }
   ```

   The clip expands the stage into the full-page background without resizing the
   WebGL canvas.

## Wallora brand settings

`references/prism.js` ships with the Wallora palette:

```js
colors: ["#3d0b1e", "#e60023", "#ff3355", "#ff8a3d", "#ffb3c1", "#5a0f2d"],
saturation: 1.25,
animationType: "rotate",
interactive: true,
intro: true,
```

The shader is intentionally low-resolution (`resolution` ~0.62 desktop / 0.5
mobile, DPR capped at 1.5). Keep those caps if the page is long or has many
images.

## Notes

- `prefers-reduced-motion: reduce` removes the intro and stops motion, but the
  static Prism still renders.
- The renderer pauses when the tab is hidden or the host leaves the viewport.
- The canvas is decorative: always keep `aria-hidden="true"` and
  `pointer-events: none`.
- This Prism is not the same effect as LightTunnel. If a project wants the
  tunnel, use the `light-tunnel` skill instead.
