// c2c setup [--browser]     installs the packages, looks for FFmpeg and a browser, measures which graphics path is fastest
// c2c doctor                the same checks without changing anything
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, LOCAL, UserError, options, ffmpeg, version, browser, saveSettings, settings } from "./lib/env.mjs";

const ok = (t) => console.log(`  ok       ${t}`), no = (t) => console.log(`  missing  ${t}`), info = (t) => console.log(`  note     ${t}`);
const has = (p) => fs.existsSync(path.join(ROOT, "node_modules", p, "package.json"));

async function checks({ tune = false } = {}) {
  let bad = 0; const v = process.versions.node.split(".").map(Number);
  if (v[0] >= 20) ok(`Node.js ${process.versions.node}`); else { no(`Node.js 20 or newer (this is ${process.versions.node}): https://nodejs.org`); bad++; }
  for (const t of ["ffmpeg", "ffprobe"]) try { ffmpeg(t); ok(version(t).replace(/ Copyright.*/, "")); } catch (e) { no(e.message.replaceAll("\n", "\n           ")); bad++; }
  for (const p of ["three", "puppeteer-core", "@fontsource/lexend"]) if (has(p)) ok(`${p} ${JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules", p, "package.json"))).version}`); else { no(`package ${p}: run  node c2c.mjs setup`); bad++; }
  let exe = null; try { exe = browser(); ok(`browser ${path.basename(exe)}`); } catch (e) { no(e.message.replaceAll("\n", "\n           ")); bad++; }
  if (exe && has("three") && has("puppeteer-core")) bad += await graphics(tune);
  const el = spawnSync(process.platform === "win32" ? "elevenlabs.cmd" : "elevenlabs", ["--version"], { encoding: "utf8", shell: process.platform === "win32", windowsHide: true });
  info(el.status === 0 ? `ElevenLabs CLI ${el.stdout.trim().split(" ").at(-1)} (optional, for voices)` : "ElevenLabs CLI not installed. Optional: films work with captions and code-made sound");
  return bad;
}

/** Draws a small test picture on every graphics path and remembers the fastest. */
async function graphics(tune) {
  const { serve, openPage, ANGLE } = await import("./lib/studio.mjs"), dir = path.join(ROOT, "templates", "film"), s = await serve(dir), list = tune ? ANGLE : [settings().angle ?? ANGLE[0]], found = [];
  for (const angle of list) {
    let p; try {
      const t0 = performance.now(); p = await openPage(s.url, { width: 360, height: 640, moments: 1, samples: 4 }, angle); await p.call("still", { t: 0.5 });
      const first = performance.now() - t0, gpu = await p.call("gpu"); found.push({ angle, first, gpu }); info(`graphics "${angle}": first picture after ${(first / 1000).toFixed(1)} s, ${gpu.replace(/^ANGLE \(|\)$/g, "").slice(0, 80)}`);
    } catch (e) { info(`graphics "${angle}" does not work here (${e.message.split("\n")[0].slice(0, 90)})`); } finally { await p?.close(); }
  }
  s.close(); if (!found.length) { no("3D graphics in the browser. Update the graphics driver, or see docs/troubleshooting.md"); return 1; }
  const soft = (f) => /swiftshader|llvmpipe|basic render/i.test(f.gpu), best = found.sort((a, b) => soft(a) - soft(b) || a.first - b.first)[0]; if (tune) saveSettings({ angle: best.angle, gpu: best.gpu });
  if (soft(best)) info("no graphics card in use: everything works, but drawing is many times slower"); else ok(`3D graphics "${best.angle}"`);
  return 0;
}

export async function setup(argv) {
  const o = options(argv, ["browser"]); console.log("Code to Cinema: setup\n");
  if (!["three", "puppeteer-core", "@fontsource/lexend"].every(has)) { console.log("  installing packages …"); const r = spawnSync("npm", [fs.existsSync(path.join(ROOT, "package-lock.json")) ? "ci" : "install", "--no-fund", "--no-audit"], { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" }); if (r.status) throw new UserError("npm could not install the packages. Check the internet connection and run setup again."); }
  if (o.browser) { console.log("  fetching a headless browser (about 100 MB) …"); const r = spawnSync("npx", ["--yes", "@puppeteer/browsers", "install", "chrome-headless-shell@stable", "--path", path.join(LOCAL, "browser")].map((a) => (process.platform === "win32" && /\s/.test(a) ? `"${a}"` : a)), { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" }); if (r.status) throw new UserError("The browser could not be downloaded."); }
  const bad = await checks({ tune: true });
  if (bad) throw new UserError(`${bad} thing(s) are missing. Fix the lines marked "missing" and run setup again.`);
  console.log("\nReady. Try:\n  node c2c.mjs sheet smallest-guard\n  node c2c.mjs new my-first-film");
}
export async function doctor() { console.log("Code to Cinema: doctor\n"); const bad = await checks(); if (bad) throw new UserError(`${bad} problem(s) found.`); console.log("\nEverything is ready."); }
