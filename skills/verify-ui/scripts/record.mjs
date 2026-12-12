#!/usr/bin/env node
// Record a short demo video of a UI change for the owner to watch before anything merges.
// Usage: node record.mjs <url> <out.mp4> [--steps steps.mjs] [--crop <css selector>]
//          [--viewport 1280x800] [--scheme light|dark] [--max 45]
//
// The steps module (optional) drives the change on screen. It may export:
//   setup(context)   before the page opens: stub the network with synthetic data (context.route)
//   default(page)    after the page loads: click, type, press keys and wait so the change is visible
// --crop measures the element once, after load; keep it in view during the steps.
// Needs `playwright` or `playwright-core` resolvable from the current project, and ffmpeg on PATH.
// Set CHROME_PATH to use an installed Chrome instead of Playwright's own browser.
// Synthetic data only: never record real accounts, secrets, account IDs or personal data.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args.splice(i, 2)[1];
};
const stepsPath = opt("steps");
const crop = opt("crop");
const [vw, vh] = opt("viewport", "1280x800").split("x").map(Number);
const colorScheme = opt("scheme", "light");
const maxSeconds = Number(opt("max", "45"));
const [url, out] = args;
if (!url || !out || !vw || !vh) {
  console.error("Usage: node record.mjs <url> <out.mp4> [--steps steps.mjs] [--crop selector] [--viewport WxH] [--scheme light|dark] [--max 45]");
  process.exit(2);
}

const require = createRequire(join(process.cwd(), "noop.js"));
const loadPlaywright = () => {
  for (const name of ["playwright", "playwright-core"]) {
    try { return require(name); } catch { /* try the next package */ }
  }
  console.error("Install playwright (or playwright-core) in this project first.");
  process.exit(2);
};
const { chromium } = loadPlaywright();
const steps = stepsPath ? await import(pathToFileURL(resolve(stepsPath)).href) : {};

mkdirSync(dirname(resolve(out)), { recursive: true });
const videoDir = mkdtempSync(join(tmpdir(), "demo-video-"));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let webm;
let box = null;
const started = Date.now();
try {
  const context = await browser.newContext({
    viewport: { width: vw, height: vh },
    colorScheme,
    recordVideo: { dir: videoDir, size: { width: vw, height: vh } },
  });
  if (steps.setup) await steps.setup(context);
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  if (crop) {
    const el = page.locator(crop).first();
    await el.scrollIntoViewIfNeeded();
    box = await el.boundingBox();
    if (!box) throw new Error(`--crop ${crop}: element not visible`);
  }
  await page.waitForTimeout(800); // let the first frame settle so the video opens on the real screen
  if (steps.default) await steps.default(page);
  await page.waitForTimeout(800);
  webm = await page.video().path();
  await context.close(); // finishes writing the video file
} finally {
  await browser.close();
}

const seconds = (Date.now() - started) / 1000;
const even = (n) => Math.max(2, Math.floor(n / 2) * 2); // H.264 needs even dimensions
const filters = [];
if (box) {
  const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
  filters.push(`crop=${even(Math.min(box.width, vw - x))}:${even(Math.min(box.height, vh - y))}:${x}:${y}`);
}
filters.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
try {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-vf", filters.join(","), "-t", String(maxSeconds),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", resolve(out)], { stdio: "inherit" });
  rmSync(videoDir, { recursive: true, force: true });
  console.log(`Saved ${out} (${Math.min(seconds, maxSeconds).toFixed(1)} s${box ? `, cropped to ${crop}` : ""})`);
} catch {
  // ffmpeg missing or failed: keep the raw recording so the work isn't lost.
  const fallback = resolve(out).replace(/\.mp4$/i, "") + ".webm";
  renameSync(webm, fallback);
  console.error(`ffmpeg failed or is missing; kept the raw WebM at ${fallback} (not cropped).`);
  process.exit(1);
}
if (seconds > maxSeconds) console.error(`Recording ran ${seconds.toFixed(1)} s; the MP4 stops at ${maxSeconds} s. Shorten the steps.`);
if (seconds < 10) console.error(`Recording is only ${seconds.toFixed(1)} s; add pauses so the change is easy to follow.`);
