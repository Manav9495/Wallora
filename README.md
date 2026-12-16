# Wallora

**Your wall, your story.** Wallora is a hand-curated wallpaper gallery for phones and desktops — browse by category, preview in full screen, and download in one click.

## Features

- **12 categories, 91 wallpapers** — Abstract, AMOLED, Artwork, Cars, Cyberpunk, Games, Gradient, Minimal, Nature, Shows, Silhouette, Space
- **Intro → All Wallpapers home** — the opening screen is an infinite-scrolling wallpaper marquee; scrolling, clicking or tapping sweeps it away to reveal the All Wallpapers feed (category chips, search, framed hero collage, masonry grid)
- **Full-screen preview lightbox** — prev/next navigation (arrow keys work too), likes, related wallpapers and one-click download at full resolution
- **Live search** — from the header or the explore toolbar, across titles and categories, or scoped inside a category
- **Editorial About page** — the Wallora story, owner profile and contact form
- **Dark mode** — follows your system setting, with a manual toggle that remembers your choice
- **Accounts gate downloads & dashboard** — browsing and previewing are free; downloading needs a free account (guests get an account popup on download, on dashboard access, and every 12 minutes while browsing). Sign up / log in, upload from the dashboard, and you're returned to where you were. Everything is stored only in your browser (`localStorage`); there is no server.
- **Installable PWA** — works offline after the first visit (service worker + manifest, all relative paths)

## Run it

No build step, no dependencies — it's plain HTML/CSS/JS. Serve the folder over HTTP:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly via `file://` works for browsing too (the service worker only registers over HTTP).

## Project structure

```
.
├── index.html          # Home: intro screen → All Wallpapers feed
├── gallery.html        # Template for categories and search (?category=amoled, ?search=moon)
├── about.html          # Story, owner profile, contact form (demo)
├── login.html          # Demo login
├── signup.html         # Demo sign-up with validation
├── dashboard.html      # Local uploads (browser storage)
├── 404.html
├── manifest.json       # PWA manifest
├── service-worker.js   # PWA offline cache
├── css/
│   └── main.css        # All styles (light/dark themes, responsive)
├── js/
│   ├── data.js         # Catalogue: categories + wallpapers
│   ├── main.js         # Nav, theme, gallery rendering, lightbox, auth gate, PWA
│   ├── auth.js         # Demo sign-up / login validation
│   └── dashboard.js    # Local upload handling
└── assets/
    ├── icons/          # favicon.svg, favicon.ico, icon-192.png, icon-512.png
    └── wallpapers/
        ├── abstract/   # slug-named files, e.g. mountain-blue.jpg
        ├── amoled/  artwork/  cars/  cyberpunk/  games/  gradient/
        └── minimal/  nature/  shows/  silhouette/  space/
```

## Adding a wallpaper

1. Drop the image into `assets/wallpapers/<category>/` with a slug name (`my-sunset.jpg`).
2. Add one entry to `WALLORA_WALLPAPERS` in `js/data.js`:

```js
{ "id": "nature/my-sunset", "title": "My Sunset", "category": "nature", "src": "assets/wallpapers/nature/my-sunset.jpg" }
```

It automatically appears in the feed, category gallery, search, counts and chips.

## Local storage keys

| Key | Purpose |
| --- | --- |
| `wallora-users` / `wallora-session` | Demo accounts and the signed-in session |
| `wallora-uploads` | Wallpapers uploaded from the dashboard |
| `wallora-likes` | Wallpapers liked in the lightbox |
| `wallora-theme` | Light/dark preference |

## License

Apache License 2.0 — see [LICENSE](LICENSE).

## Author

Made by [Manav Tyagi](https://manavportfolio.in/) · contact@manavportfolio.in · Wallora © 2026
