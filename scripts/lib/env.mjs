// Finds the programs this project needs. Nothing is downloaded or changed here.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const LOCAL = path.join(ROOT, ".c2c");
const settingsFile = path.join(LOCAL, "local.json");
export const settings = () => { try { return JSON.parse(fs.readFileSync(settingsFile, "utf8")); } catch { return {}; } };
export const saveSettings = (o) => { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(settingsFile, JSON.stringify({ ...settings(), ...o }, null, 1)); };

export class UserError extends Error {}
const works = (exe, arg) => { const r = spawnSync(exe, [arg], { encoding: "utf8", windowsHide: true }); return !r.error && r.status === 0 ? r.stdout.split("\n")[0].trim() : null; };

const HOW = { win32: "winget install Gyan.FFmpeg", darwin: "brew install ffmpeg", linux: "sudo apt install ffmpeg" }[process.platform] ?? "https://ffmpeg.org/download.html";
export function ffmpeg(tool = "ffmpeg") {
  const own = process.env[tool.toUpperCase() + "_PATH"];
  if (own) { if (works(own, "-version")) return own; throw new UserError(`${tool.toUpperCase()}_PATH points to "${own}", which does not run.`); }
  if (works(tool, "-version")) return tool;
  throw new UserError(`${tool} was not found.\n  Install it:  ${HOW}\n  Then open a new terminal. If it is installed somewhere unusual, set ${tool.toUpperCase()}_PATH.`);
}
export const version = (tool) => works(ffmpeg(tool), "-version");

/** Newest chrome-headless-shell from the shared puppeteer cache, else an installed Chrome, Edge or Chromium. */
export function browser() {
  if (process.env.BROWSER_PATH) { if (fs.existsSync(process.env.BROWSER_PATH)) return process.env.BROWSER_PATH; throw new UserError(`BROWSER_PATH points to "${process.env.BROWSER_PATH}", which does not exist.`); }
  const exe = process.platform === "win32" ? ".exe" : "", found = [];
  for (const dir of [path.join(LOCAL, "browser", "chrome-headless-shell"), path.join(os.homedir(), ".cache/puppeteer/chrome-headless-shell")]) if (fs.existsSync(dir)) for (const v of fs.readdirSync(dir)) for (const sub of fs.readdirSync(path.join(dir, v))) { const f = path.join(dir, v, sub, "chrome-headless-shell" + exe); if (fs.existsSync(f)) found.push([v.replace(/\D+/g, " ").trim().split(" ").map((n) => n.padStart(6, "0")).join("."), f]); }
  if (found.length) return found.sort((a, b) => (a[0] < b[0] ? 1 : -1))[0][1];
  const env = process.env, list = {
    win32: [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean).flatMap((d) => ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe", "Chromium/Application/chrome.exe"].map((f) => path.join(d, f))),
    darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium"],
    linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"],
  }[process.platform] ?? [];
  const f = list.find((x) => fs.existsSync(x));
  if (f) return f;
  throw new UserError("No browser was found.\n  Install Chrome, or let this project fetch a small headless one:  node c2c.mjs setup --browser\n  You can also set BROWSER_PATH.");
}

/** Folder of a film: a path, or a name inside films/ or examples/. */
export function filmDir(name) {
  if (!name) throw new UserError("Which film? Give a folder, or a name from films/ or examples/.");
  for (const d of [path.resolve(name), path.join(ROOT, "films", name), path.join(ROOT, "examples", name)]) if (fs.existsSync(path.join(d, "film.mjs"))) return d;
  throw new UserError(`No film.mjs found for "${name}".\n  Start one with:  node c2c.mjs new ${path.basename(name)}`);
}
export const loadFilm = async (dir) => { const f = path.join(dir, "film.mjs"); return (await import(pathToFileURL(f).href + `?v=${fs.statSync(f).mtimeMs}`)).default; };

export const FORMATS = { vertical: [1080, 1920], wide: [1920, 1080], square: [1080, 1080] };
export const QUALITY = {
  draft: { scale: 1 / 3, moments: 1, samples: 0, crf: 23 },
  preview: { scale: 0.5, moments: 1, samples: 4, crf: 20 },
  final: { scale: 1, moments: 6, samples: 4, crf: 15 },
};
export function picture(film, { quality = "final", format } = {}) {
  const f = FORMATS[format ?? film.format ?? "vertical"], q = QUALITY[quality];
  if (!f) throw new UserError(`Unknown format "${format ?? film.format}". Use ${Object.keys(FORMATS).join(", ")}.`);
  if (!q) throw new UserError(`Unknown quality "${quality}". Use ${Object.keys(QUALITY).join(", ")}.`);
  return { ...q, width: Math.round((f[0] * q.scale) / 2) * 2, height: Math.round((f[1] * q.scale) / 2) * 2 };
}

/** Small option reader: --name value, --flag, everything else in order. */
export function options(argv, flags = []) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith("--")) { const k = a.slice(2); o[k] = flags.includes(k) ? true : argv[++i]; if (o[k] === undefined) throw new UserError(`--${k} needs a value.`); } else o._.push(a); }
  return o;
}
export const run = (exe, args, o = {}) => { const r = spawnSync(exe, args, { encoding: "utf8", maxBuffer: 1 << 29, windowsHide: true, ...o }); if (r.error) throw r.error; if (r.status) throw Error(`${path.basename(exe)} failed: ${String(r.stderr).trim().split("\n").slice(-4).join("\n")}`); return r; };
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
