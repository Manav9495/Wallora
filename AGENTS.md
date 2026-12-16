# Wallora — project rules (always remember)

- **Brand:** Wallora. Never reintroduce PixelCanvas / pixalCanvas / WallScape naming.
- **Dashboard links hidden for guests:** no Dashboard entry point (header nav, footer, home buttons) is shown to guests at all — it only appears after login/sign-up.
- **Dashboard is gated:** there is NO guest dashboard. The dashboard is only
  reachable after login or sign-up. Direct visits to `dashboard.html` without a
  session must redirect to `login.html?redirect=dashboard.html`.
- **Landing flow:** the website opens on the infinite-scroll intro screen; scrolling/clicking dismisses it straight onto the **All Wallpapers** screen (`index.html`) — no hero/categories sections in between. The intro must reappear on every refresh. There is no "Home" nav item (the brand logo links home); guest nav is Explore + About only (Dashboard appears after login). Explore points to `index.html` (the post-intro All Wallpapers screen) and stays highlighted on both `index.html` and `gallery.html` views — `gallery.html` exists only as the category/search/deep-link template behind the chips, not as a separate landing destination.
- **Wallpaper behaviour:** clicking a wallpaper always opens the pin popup
  (lightbox/details). Browsing and previewing are free for guests.
- **Downloads require an account:** guests clicking Save/Download (pin hover
  buttons or popup button) must get the auth-gate popup (login / sign-up)
  instead of a download. After login/sign-up, return the user to where they were.
- **Timed popup:** guests who stay browsing get the auth-gate popup every
  12 minutes (skip while any dialog is open, page hidden, or on auth pages).
- Auth is a browser-local demo (`localStorage` keys `wallora-users`,
  `wallora-session`) — no server. Don't claim otherwise in UI copy.
- Stack: static HTML/CSS/JS, catalogue in `js/data.js`, images in
  `assets/wallpapers/<category>/<slug>.jpg`. Keep paths relative for the PWA.
- After CSS/JS changes, bump the cache name in `service-worker.js`.
