<!-- MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. -->
# Wallora


> **Owned by [Manav Portfolio](https://manavportfolio.in)** — published under the
> manavportfolio.in domain. Personal project by Manav Tyagi. Educational and
> inspirational viewing is welcome; any other use requires prior written
> permission — contact [contact@manavportfolio.in](mailto:contact@manavportfolio.in) first.

**Your wall, your story.** Wallora is a hand-curated wallpaper gallery for phones and desktops — browse by category, preview in full screen, and download in one click.

> **Skills:** managed from the central book `MP-Design-Rull-Book` — the source of truth for every skill. Don't edit `skills/` here; update the book and run `node scripts/sync-skills.mjs --apply`.

## Features

- **12 categories, 91 wallpapers** — Abstract, AMOLED, Artwork, Cars, Cyberpunk, Games, Gradient, Minimal, Nature, Shows, Silhouette, Space
- **LightTunnel intro → All Wallpapers home** — the opening screen presents the live LightTunnel in a glass stage; it expands into the page backdrop and reveals the All Wallpapers feed (category chips, search, orientation filter, sorting, masonry grid) — automatically after a short beat, or immediately on scroll/click/tap
- **Full-screen preview lightbox** — prev/next navigation (arrow keys and swipe), likes, related wallpapers, resolution/format/license specs and one-click download at full resolution
- **Static wallpaper pages** — every wallpaper has its own SEO page at `wallpapers/<category>/<slug>.html` with title, preview, specs, download, share, like and related wallpapers
- **Live search + filters** — from the header or the explore toolbar, across titles and categories, with phone/desktop orientation filters and A–Z / random sorting
- **Editorial About page** and a **Credits & licensing page**
- **Dark-only Liquid Glass design** — every page shares an animated LightTunnel WebGL backdrop under dark glass cards, header dock, dialogs and panels
- **Accounts gate downloads & dashboard** — browsing and previewing are free; downloading needs a free account (guests get an account popup on download, on dashboard access, and every 12 minutes while browsing). Sign up / log in, and you're returned to exactly where you were. Everything is stored only in your browser (`localStorage` + IndexedDB); there is no server.
- **Dashboard uploads** — drag-and-drop, automatic downscaling of large photos, edit/delete, storage meter and a liked-wallpaper shelf
- **Installable, offline PWA** — service worker with a bounded image cache, install prompt and update toast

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
├── index.html            # The single feed page: intro → All Wallpapers, chips + search filter in place
├── about.html            # Story, owner profile, contact form (demo)
├── credits.html          # Credits, licensing and takedown contact
├── login.html            # Demo login + password reset dialog
├── signup.html           # Demo sign-up with validation + strength meter
├── dashboard.html        # Uploads, storage meter and liked wallpapers
├── 404.html
├── manifest.json         # PWA manifest (shortcuts included)
├── service-worker.js     # Offline cache (core + bounded image/font caches)
├── robots.txt / sitemap.xml
├── css/
│   └── main.css          # All styles (dark theme, Liquid Glass, LightTunnel background, responsive)
├── js/
│   ├── data.js           # Catalogue: categories + wallpapers + credits
│   ├── image-meta.js     # Generated: intrinsic size + orientation per wallpaper
│   ├── store.js          # Session, accounts, likes and IndexedDB uploads
│   ├── main.js           # Nav, gallery, lightbox, auth gate, PWA
│   ├── light-tunnel.js   # Shared LightTunnel WebGL background (all pages)
│   ├── auth.js           # Demo sign-up / login / reset validation
│   └── dashboard.js      # Uploads, edit/delete, storage meter, likes
├── skills/               # Project skills (prism, light-tunnel) synced to the main rule book
├── wallpapers/           # Generated SEO page per wallpaper
├── scripts/
│   ├── build-thumbnails.mjs  # 480/960 px JPG + AVIF thumbnails
│   ├── build-image-meta.mjs  # Regenerates js/image-meta.js
│   ├── build-pages.mjs       # Regenerates wallpaper pages + sitemap.xml
│   └── validate-catalogue.mjs
└── assets/
    ├── icons/            # favicon.svg, favicon.ico, icon-192.png, icon-512.png
    ├── og/               # Social preview image
    ├── thumbs/           # Generated responsive thumbnails
    └── wallpapers/
        ├── abstract/     # slug-named originals, e.g. mountain-blue.jpg
        ├── amoled/  artwork/  cars/  cyberpunk/  games/  gradient/
        └── minimal/  nature/  shows/  silhouette/  space/
```

## Adding a wallpaper

1. Drop the image into `assets/wallpapers/<category>/` with a slug name (`my-sunset.jpg`).
2. Add one entry to `WALLORA_WALLPAPERS` in `js/data.js`:

```js
{ "id": "nature/my-sunset", "title": "My Sunset", "category": "nature", "src": "assets/wallpapers/nature/my-sunset.jpg" }
```

3. Regenerate the derived files and validate:

```bash
node scripts/build-thumbnails.mjs   # requires macOS `sips`
node scripts/build-image-meta.mjs
node scripts/build-pages.mjs
node scripts/validate-catalogue.mjs
```

It then appears in the feed, category gallery, search, filters, counts, chips, sitemap and its own wallpaper page.

## Project skills

Reusable skills and their updates are kept in the root-level `skills/` folder
(one folder per skill, each with a `SKILL.md` and optional `references/`).

```
skills/
├── prism/          # Archived Prism WebGL backdrop (not loaded by the live site)
└── light-tunnel/   # LightTunnel backdrop: vanilla port, upstream React Bits source, props
```

New skills or updates go into `skills/` first. From there they are later synced
to the main rule book, [`MP-Design-Rull-Book`](https://github.com/Manav9495/MP-Design-Rull-Book),
and reused across the other project folders.

## Deploying

The site is static: upload the folder to any static host. Before deploying, replace the placeholder domain `https://wallora.example` in the canonical/Open Graph tags, `sitemap.xml`, `robots.txt` and `scripts/build-pages.mjs` with the real domain.

## Local storage

| Key | Purpose |
| --- | --- |
| `wallora-users` / `wallora-session` | Demo accounts and the signed-in session |
| `wallora-db` (IndexedDB) | Uploaded wallpapers (blobs) |
| `wallora-likes` | Wallpapers liked in the lightbox |
| `wallora-follow-wallora` | Follow state |
| `wallora-gate-at` (sessionStorage) | Last timed auth popup, so the 12-minute rule survives navigation |

## License

ManavPortfolio Proprietary License for the project - see [LICENSE](LICENSE). Wallpaper images keep their creators' rights and are documented in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md); see [credits.html](credits.html).

## Author

Made by [Manav Tyagi](https://manavportfolio.in/) · contact@manavportfolio.in · Wallora © 2026

## Licences

This repository is **mixed-license and source-available** - it is not open source.
The root [`LICENSE`](LICENSE) is the primary project licence (ManavPortfolio Proprietary); other Manav
Portfolio licences apply only to the content types described below, and
third-party material always keeps its original licence.

| Licence | How it applies to this project | Details |
| --- | --- | --- |
| ManavPortfolio Proprietary | Screens, flows, branding and copy in this repository are Manav Portfolio property. Educational and inspirational viewing is welcome; copying, redistribution or commercial reuse requires prior written permission. | [licensing-proprietary](https://manavportfolio.in/licensing-proprietary.html) |
| PolyForm Noncommercial | The website/application code in this repository may be run, copied and modified for noncommercial purposes. Commercial use requires prior written permission. | [licensing-polyform](https://manavportfolio.in/licensing-polyform.html) |
| CC BY-NC 4.0 | Applies to Manav Tyagi's original skill instructions and prompt collections; imported third-party skills keep their own licences (see THIRD-PARTY-NOTICES.md). | [licensing-cc-by-nc](https://manavportfolio.in/licensing-cc-by-nc.html) |
| CC BY-NC-ND 4.0 | Reference only — applies to original illustrations if any are added to this repository. | [licensing-cc-by-nc-nd](https://manavportfolio.in/licensing-cc-by-nc-nd.html) |

- Imported skills, libraries, fonts, icons and images keep their upstream licences
  and attribution - see [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- Skills are synced from the central
  [Manav Design Rule Book](https://github.com/Manav9495/MP-Design-Rull-Book);
  see [`RULE-BOOK.md`](RULE-BOOK.md).

For licensing or collaboration enquiries, write to
[contact@manavportfolio.in](mailto:contact@manavportfolio.in).

Copyright (c) 2026 Manav Tyagi · [manavportfolio.in](https://manavportfolio.in) · contact@manavportfolio.in

