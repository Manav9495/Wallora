#!/usr/bin/env node
// Build responsive thumbnails for every wallpaper: 480/960 px, JPG + AVIF.
// Uses macOS `sips`. Output: assets/thumbs/<category>/<slug>-<size>.<ext>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wallpaperDir = path.join(root, "assets", "wallpapers");
const thumbDir = path.join(root, "assets", "thumbs");
const SIZES = [480, 960];
const FORMATS = [
  { ext: "jpg", format: "jpeg", quality: 72 },
  { ext: "avif", format: "avif", quality: 52 },
];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "thumbs" ? [] : walk(full);
    return /\.(jpe?g|webp|png)$/i.test(entry.name) ? [full] : [];
  });
}

const sources = walk(wallpaperDir);
const jobs = [];
for (const src of sources) {
  const category = path.basename(path.dirname(src));
  const slug = path.basename(src).replace(/\.[^.]+$/, "");
  const outDir = path.join(thumbDir, category);
  fs.mkdirSync(outDir, { recursive: true });
  for (const size of SIZES) {
    for (const f of FORMATS) {
      const out = path.join(outDir, `${slug}-${size}.${f.ext}`);
      if (!fs.existsSync(out)) jobs.push({ src, out, size, ...f });
    }
  }
}

let done = 0;
let failed = 0;
function worker() {
  const job = jobs.shift();
  if (!job) return;
  try {
    execFileSync("sips", ["-Z", String(job.size), "-s", "format", job.format,
      "-s", "formatOptions", String(job.quality), job.src, "--out", job.out], { stdio: "ignore" });
    done++;
  } catch {
    failed++;
  }
  worker();
}

const workers = Array.from({ length: 6 }, worker);
Promise.all(workers).then(() => {
  console.log(`thumbnails: ${done} built, ${failed} failed, ${jobs.length} queued`);
});
