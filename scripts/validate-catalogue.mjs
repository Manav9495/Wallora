#!/usr/bin/env node
// Validate the Wallora catalogue and generated site. Run: node scripts/validate-catalogue.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const errors = [];
const warn = [];
function load(file, key) {
  const ctx = { window: {} };
  new Function("window", fs.readFileSync(file, "utf8"))(ctx.window);
  return ctx.window[key];
}
const categories = load("js/data.js", "WALLORA_CATEGORIES");
const wallpapers = load("js/data.js", "WALLORA_WALLPAPERS");
const meta = load("js/image-meta.js", "WALLORA_IMAGE_META");
const catIds = new Set(categories.map((c) => c.id));

const ids = new Set();
for (const w of wallpapers) {
  if (ids.has(w.id)) errors.push(`duplicate id: ${w.id}`);
  ids.add(w.id);
  if (!catIds.has(w.category)) errors.push(`unknown category on ${w.id}: ${w.category}`);
  if (!fs.existsSync(w.src)) errors.push(`missing image: ${w.src}`);
  if (!meta[w.id]) errors.push(`missing image meta: ${w.id}`);
  if (!w.title || !w.src) errors.push(`incomplete entry: ${w.id}`);
}
for (const c of categories) {
  if (!wallpapers.some((w) => w.category === c.id)) warn.push(`category with no wallpapers: ${c.id}`);
}

const thumbDir = "assets/thumbs";
for (const w of wallpapers) {
  const slug = w.id.split("/")[1];
  for (const size of [480, 960]) {
    for (const ext of ["jpg", "avif"]) {
      const file = `${thumbDir}/${w.category}/${slug}-${size}.${ext}`;
      if (!fs.existsSync(file)) errors.push(`missing thumbnail: ${file}`);
    }
  }
}

// Every wallpaper should have a generated detail page.
for (const w of wallpapers) {
  const page = `wallpapers/${w.id}.html`;
  if (!fs.existsSync(page)) errors.push(`missing detail page: ${page}`);
}

// Local links and asset references in HTML files must resolve.
const htmlFiles = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "assets") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
})(".");
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const dir = path.dirname(file);
  const baseTag = html.match(/<base\s+href="([^"]+)"/i);
  const base = baseTag ? path.normalize(path.join(dir, baseTag[1])) : dir;
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    let target = match[1].split("#")[0].split("?")[0];
    if (!target || /^(https?:|mailto:|data:|javascript:|\/\/)/.test(target)) continue;
    if (target === "" || target.startsWith("#")) continue;
    const resolved = path.normalize(path.join(base, target));
    if (!fs.existsSync(resolved)) errors.push(`${file}: broken reference -> ${match[1]}`);
  }
}

// JavaScript files must parse.
for (const file of fs.readdirSync("js").filter((f) => f.endsWith(".js"))) {
  try { execFileSync("node", ["--check", `js/${file}`], { stdio: "pipe" }); }
  catch (e) { errors.push(`syntax error in js/${file}`); }
}

const counts = categories.reduce((acc, c) => { acc[c.id] = wallpapers.filter((w) => w.category === c.id).length; return acc; }, {});
console.log("catalogue:", wallpapers.length, "wallpapers,", categories.length, "categories");
console.log("per category:", counts);
console.log("html files checked:", htmlFiles.length);
if (warn.length) console.log("warnings:\n - " + warn.join("\n - "));
if (errors.length) {
  console.error("errors (" + errors.length + "):\n - " + errors.slice(0, 40).join("\n - "));
  process.exit(1);
}
console.log("all checks passed");
