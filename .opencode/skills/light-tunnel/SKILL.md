---
name: LightTunnel backdrop
description: Reuse React Bits' LightTunnel (swirling fibre-optic tunnel with comet pulses, cursor steering and click surge) as a site backdrop or framed intro stage. Use when a project wants the LightTunnel light effect, its props/colors, the React Bits install command `npx shadcn@latest add @react-bits/LightTunnel-JS-CSS`, or Wallora's vanilla WebGL2 port and glass-stage clip reveal. For the older red/wine Prism effect use the `prism` skill instead.
---

# LightTunnel backdrop

LightTunnel is a React Bits background: a swirling fibre-optic tunnel where
comet pulses of light race into depth, steered by the cursor, with a light surge
on click. Wallora ships a dependency-free vanilla WebGL2 port of it and keeps
the upstream React Bits source for reuse in React projects.

## Files

- `references/light-tunnel.js` — Wallora's vanilla WebGL2 port (same reference
  as `js/light-tunnel.js`). Mounts one fixed, non-interactive canvas, handles
  WebGL2 fallback, resize, reduced motion, intersection/visibility pausing,
  cursor steering, click surge, intro reveal, and exposes `window.LightTunnel`.
- `references/light-tunnel.css` — mount tokens (`--tunnel-base`,
  `--tunnel-veil`), `.tunnel-bg` / `.tunnel-canvas` / `.tunnel-fallback` /
  `::after` veil styles, and the optional framed intro-stage clip reveal.
- `references/upstream/LightTunnel.jsx` + `LightTunnel.css` — the upstream
  React Bits JS + CSS source (for React apps).

## Install (React / shadcn)

```bash
npx shadcn@latest add @react-bits/LightTunnel-JS-CSS
```

That pulls `LightTunnel.jsx` + `LightTunnel.css` (same code as
`references/upstream/`). Render it as a full-size background layer:

```jsx
import LightTunnel from './components/LightTunnel';

<div style={{ position: 'fixed', inset: 0, zIndex: -1 }}>
  <LightTunnel
    cableColor="#ff3355"
    pulseColor="#ffb3c1"
    tunnelColor="#5a0f2d"
    tunnelOpacity={0.28}
  />
</div>
```

Its container fills its parent (`width: 100%; height: 100%`), so the wrapper
must have a size. For a full-page backdrop use `position: fixed; inset: 0;
z-index: -1; pointer-events: none`.

## Vanilla integration (Wallora)

1. Put the mount as the first child of `<body>`:

   ```html
   <div class="tunnel-bg" aria-hidden="true"></div>
   ```

2. Load the script before `</body>`:

   ```html
   <script src="js/light-tunnel.js"></script>
   ```

   If no `.tunnel-bg` exists the script creates and inserts one automatically.
   Calling `LightTunnel.mount(element, options)` returns a controller with
   `setOptions(next)` and `destroy()`; the defaults live on
   `window.LightTunnel.defaults`.

3. Copy the tokens and mount rules from `references/light-tunnel.css` into the
   site CSS. Keep `html`/`body` backgrounds transparent so the fixed canvas
   shows behind glass surfaces. `.tunnel-bg` must stay `position: fixed;
   inset: 0; z-index: -1; pointer-events: none`.

4. If WebGL2 is unavailable or the context is lost, the script adds
   `.tunnel-fallback` and CSS shows the `--tunnel-base` gradient instead. Keep
   that fallback and the `::after` veil.

5. For the framed intro stage, add `body.intro-locked` while the intro is up and
   `body.intro-leaving` when dismissing:

   ```css
   body.intro-locked .tunnel-bg {
     clip-path: inset(var(--intro-inset-y) var(--intro-inset-x) round var(--intro-radius));
     transition: clip-path 0.95s cubic-bezier(0.76, 0, 0.24, 1);
   }
   body.intro-leaving .tunnel-bg { clip-path: inset(0 round 0); }
   ```

   Clipping expands the stage into the full-page backdrop without resizing the
   WebGL canvas.

## Props

All props are optional; the vanilla port accepts the same keys plus `dpr`
(defaults to `min(devicePixelRatio, 1.5)` in Wallora, capped at 1.5; upstream
defaults to the device DPR capped at 2 in resize).

| Prop | Default | Notes |
| --- | --- | --- |
| `cableColor` | `'#ffffff'` | Colour of the fibre lines; Wallora uses `'#ff3355'` |
| `pulseColor` | `'#ffffff'` | Colour of comet pulses; Wallora uses `'#ffb3c1'` |
| `tunnelColor` | `'#ffffff'` | Colour of the tunnel body glow; Wallora uses `'#5a0f2d'` |
| `tunnelOpacity` | `0` | 0–1 body glow strength; Wallora uses `0.28` |
| `speed` | `0.1` | Time/drift speed |
| `flowDirection` | `'inward'` | `'inward'` or `'outward'` |
| `pulseSpeed` | `2` | Pulse travel speed |
| `pulseLength` | `0.28` | 0.02–1 |
| `pulseBlend` | `0.6` | 0–1 head/tail proportions |
| `pulseWidth` | `1` | 0.1–3 |
| `pulseDensity` | `0.5` | 0–1 chance a cable carries a pulse |
| `cableCount` | `56` | 4–200 cables around the tunnel |
| `thickness` | `0.35` | 0.05–2 cable thickness |
| `rimWidth` | `0.15` | 0–1 halo spread |
| `waviness` | `0.3` | Angular wave along depth |
| `sway` | `0.5` | Slow rotational sway |
| `bend` | `0.4` | Bend of cables around depth |
| `size` | `1` | Scale of the tunnel |
| `centerX` / `centerY` | `0` | Offset relative to the smaller viewport side |
| `glow` | `1` | Pulse bloom strength |
| `fadeNear` / `fadeFar` | `0.5` / `2` | Radial fade bounds |
| `brightness` | `1` | Overall light intensity |
| `colorVariance` | `true` | Per-cable shade variation |
| `grain` | `false` | Film grain toggle |
| `grainIntensity` | `0.05` | Grain amount |
| `opacity` | `1` | Final light opacity, 0–1 |
| `mouseInteraction` | `true` | Cursor steers/bends the tunnel |
| `mouseStrength` | `0.1` | Steering strength |
| `clickSurge` | `true` | Click sends a light ring down the tunnel |
| `intro` | `true` | Centre-out reveal over 1.8s on mount |
| `variation` | `0` | Seed offset |
| `lightMode` | `false` | Ink/screen overlay mode for light backgrounds |
| `dpr` | device DPR (capped 2; Wallora 1.5) | Render scale |

## Wallora brand settings

Wallora calls the port with its defaults: `cableColor: '#ff3355'`,
`pulseColor: '#ffb3c1'`, `tunnelColor: '#5a0f2d'`, `tunnelOpacity: 0.28`,
`speed: 0.1`, `pulseSpeed: 2`, `pulseDensity: 0.5`, `cableCount: 56`,
`mouseInteraction: true`, `mouseStrength: 0.1`, `clickSurge: true`,
`intro: true`, `colorVariance: true`, `grain: false`, and
`dpr: min(devicePixelRatio, 1.5)`.

## Notes

- `prefers-reduced-motion: reduce` renders one static frame and stops the
  animation loop; the intro clip reveal is disabled in CSS.
- The renderer pauses when the tab is hidden or the host leaves the viewport.
- The canvas is decorative: keep `aria-hidden="true"` and
  `pointer-events: none` on the host/canvas.
- The WebGL2 shader is a single full-screen triangle; keep the DPR cap (1.5–2)
  and low-resolution strategy on long pages with many images.
- `LightTunnel` is not the same effect as Prism. See the `prism` skill for the
  archived red/wine Prism backdrop.
