#!/usr/bin/env node
// Generate a static SEO page per wallpaper (wallpapers/<category>/<slug>.html)
// plus sitemap.xml. Run: node scripts/build-pages.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://wallora.example"; // replace with the real domain before deploying
const TODAY = new Date().toISOString().slice(0, 10);

function load(file, key) {
  const ctx = { window: {} };
  new Function("window", fs.readFileSync(path.join(root, file), "utf8"))(ctx.window);
  return ctx.window[key];
}
const categories = load("js/data.js", "WALLORA_CATEGORIES");
const wallpapers = load("js/data.js", "WALLORA_WALLPAPERS");
const meta = load("js/image-meta.js", "WALLORA_IMAGE_META");
const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]));

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const slugOf = (id) => id.split("/")[1];
const thumb = (w, size, ext) => `assets/thumbs/${w.category}/${slugOf(w.id)}-${size}.${ext}`;
const extOf = (w) => (w.src.match(/\.([a-z0-9]+)$/i) || [])[1] || "jpg";
const downloadName = (w) => w.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + extOf(w);
const authorOf = (w) => w.author || "Wallora";
const licenseOf = (w) => w.license || "Personal use";

function page(w) {
  const cat = categoryById[w.category] || { label: w.category };
  const m = meta[w.id] || { w: 1080, h: 1920 };
  const url = `${SITE}/wallpapers/${w.id}.html`;
  const imageUrl = `${SITE}/${w.src}`;
  /* Social cards use the 960px JPEG thumb (well under platform size limits) instead of the multi-MB original. */
  const ogImage = `${SITE}/${thumb(w, 960, "jpg")}`;
  const ogW = m.w >= m.h ? 960 : Math.round((960 * m.w) / m.h);
  const ogH = m.w >= m.h ? Math.round((960 * m.h) / m.w) : 960;
  const related = wallpapers.filter((x) => x.category === w.category && x.id !== w.id).slice(0, 4);
  const description = `${w.title} wallpaper in the ${cat.label} category \u2014 ${m.w} \u00d7 ${m.h}. Preview it free and download the full-resolution image on Wallora.`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ImageObject",
    name: `${w.title} wallpaper`,
    description,
    contentUrl: imageUrl,
    thumbnailUrl: `${SITE}/${thumb(w, 480, "jpg")}`,
    width: m.w,
    height: m.h,
    encodingFormat: "image/" + extOf(w).replace("jpg", "jpeg"),
    creator: { "@type": "Person", name: authorOf(w) },
    creditText: authorOf(w),
    isPartOf: { "@type": "WebSite", name: "Wallora", url: SITE },
    mainEntityOfPage: url
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/index.html` },
      { "@type": "ListItem", position: 2, name: cat.label, item: `${SITE}/index.html?category=${w.category}` },
      { "@type": "ListItem", position: 3, name: w.title, item: url }
    ]
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <base href="../../">
  <title>${esc(w.title)} Wallpaper \u2014 ${esc(cat.label)} | Wallora</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#07070d">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Wallora">
  <meta property="og:title" content="${esc(w.title)} Wallpaper \u2014 ${esc(cat.label)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="${ogW}">
  <meta property="og:image:height" content="${ogH}">
  <meta property="og:image:alt" content="${esc(w.title)} wallpaper">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(w.title)} Wallpaper \u2014 ${esc(cat.label)}">
  <meta name="twitter:image" content="${ogImage}">
  <meta name="twitter:image:alt" content="${esc(w.title)} wallpaper">
  <link rel="icon" type="image/svg+xml" href="assets/icons/favicon.svg">
  <link rel="icon" type="image/x-icon" href="assets/icons/favicon.ico" sizes="any">
  <link rel="apple-touch-icon" href="assets/icons/icon-192.png">
  <link rel="manifest" href="manifest.json">
  <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:ital,opsz,wght@0,14..32,400..900;1,14..32,400..900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/main.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumbLd)}</script>
  <script>window.WALLORA_PAGE_PATH = "wallpapers/${w.id}.html";</script>
</head>
<body>
  <div class="tunnel-bg" aria-hidden="true"></div>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">W</span><span class="brand-name">Wallora</span></a>
      <nav class="site-nav" data-nav aria-label="Primary"></nav>
      <form class="header-search" id="header-search" role="search" action="index.html">
        <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.8-3.8"></path></svg>
        <input type="search" name="search" placeholder="Search wallpapers" aria-label="Search wallpapers" autocomplete="off">
      </form>
      <div class="header-actions">
        <a class="btn btn-small" data-auth-link href="login.html">Log in</a>
      </div>
    </div>
  </header>

  <main class="wp-page" id="main" tabindex="-1">
    <nav class="wp-breadcrumb" aria-label="Breadcrumb">
      <a href="index.html">Home</a> <span aria-hidden="true">/</span>
      <a href="index.html?category=${w.category}">${esc(cat.label)}</a> <span aria-hidden="true">/</span>
      <span aria-current="page">${esc(w.title)}</span>
    </nav>
    <div class="wp-layout">
      <div class="wp-media">
        <picture>
          <source type="image/avif" srcset="${thumb(w, 480, "avif")} 480w, ${thumb(w, 960, "avif")} 960w" sizes="(max-width: 900px) 92vw, 60vw">
          <img src="${thumb(w, 960, "jpg")}" srcset="${thumb(w, 480, "jpg")} 480w, ${thumb(w, 960, "jpg")} 960w" sizes="(max-width: 900px) 92vw, 60vw" width="${m.w}" height="${m.h}" alt="${esc(w.title)} wallpaper" fetchpriority="high" decoding="async">
        </picture>
      </div>
      <div class="wp-info">
        <span class="chip">${esc(cat.label)}</span>
        <h1>${esc(w.title)}</h1>
        <p class="lede">A free ${esc(cat.label.toLowerCase())} wallpaper by ${esc(authorOf(w))}. Preview it here, then save the full-resolution image for your phone or desktop.</p>
        <div class="lb-author">
          <span class="avatar avatar-lg" aria-hidden="true">${esc(authorOf(w).charAt(0).toUpperCase())}</span>
          <div class="lb-author-text"><strong>${esc(authorOf(w))}</strong><p>Curated on Wallora</p></div>
        </div>
        <dl class="wp-specs">
          <div><dt>Resolution</dt><dd>${m.w} \u00d7 ${m.h}</dd></div>
          <div><dt>Format</dt><dd>${extOf(w).toUpperCase()}</dd></div>
          <div><dt>Category</dt><dd>${esc(cat.label)}</dd></div>
          <div><dt>License</dt><dd>${esc(licenseOf(w))}</dd></div>
        </dl>
        <div class="wp-actions">
          <a class="btn" href="${w.src}" download="${downloadName(w)}">Download wallpaper</a>
          <button class="wp-share" type="button" data-share-url="${url}">Share</button>
          <div class="wp-like-wrap">
            <button class="wp-like" type="button" data-like-id="${w.id}" aria-pressed="false">\u2661 Like</button>
            <span data-like-count></span>
          </div>
        </div>
        <p class="form-hint">Downloads need a free account \u2014 you will be asked to log in and returned to this wallpaper.</p>
      </div>
    </div>

    ${related.length ? `<section class="wp-related" aria-labelledby="related-heading">
      <h2 id="related-heading">More ${esc(cat.label)} wallpapers</h2>
      <div class="wp-related-grid">
        ${related.map((r) => `<a href="wallpapers/${r.id}.html"><picture><source type="image/avif" srcset="${thumb(r, 480, "avif")} 480w, ${thumb(r, 960, "avif")} 960w" sizes="(max-width: 900px) 45vw, 260px"><img src="${thumb(r, 480, "jpg")}" srcset="${thumb(r, 480, "jpg")} 480w, ${thumb(r, 960, "jpg")} 960w" sizes="(max-width: 900px) 45vw, 260px" alt="${esc(r.title)} wallpaper" loading="lazy" decoding="async"${meta[r.id] ? ` width="${meta[r.id].w}" height="${meta[r.id].h}"` : ""}></picture><span>${esc(r.title)}</span></a>`).join("\n        ")}
      </div>
    </section>` : ""}
  </main>

  <footer class="site-footer" data-footer></footer>
  <script src="js/data.js"></script>
  <script src="js/image-meta.js"></script>
  <script src="js/store.js"></script>
  <script src="js/main.js"></script>
  <script src="js/light-tunnel.js"></script>
</body>
</html>
`;
}

for (const w of wallpapers) {
  if (!/^assets\/wallpapers\//.test(w.src)) continue;
  const dir = path.join(root, "wallpapers", w.category);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, slugOf(w.id) + ".html"), page(w));
}

const staticPages = ["index.html", "about.html", "credits.html"];
const urls = staticPages.map((p) => ({ loc: `${SITE}/${p}`, priority: "1.0" }))
  .concat(wallpapers.filter((w) => /^assets\/wallpapers\//.test(w.src)).map((w) => ({ loc: `${SITE}/wallpapers/${w.id}.html`, priority: "0.7" })));
fs.writeFileSync(path.join(root, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${TODAY}</lastmod><priority>${u.priority}</priority></url>`).join("\n") +
  "\n</urlset>\n");

console.log(`generated ${wallpapers.length} wallpaper pages + sitemap.xml (${urls.length} urls)`);
