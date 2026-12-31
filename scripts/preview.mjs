// c2c preview <film> [--format wide] [--every 2]
// Keeps one browser warm and watches film.mjs. After every save it draws a new contact sheet within seconds.
import fs from "node:fs";
import path from "node:path";
import { filmDir, loadFilm, picture, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { serve, openPage } from "./lib/studio.mjs";
import { problems, advice } from "./validate.mjs";

export async function preview(argv) {
  const o = options(argv, ["once"]), dir = filmDir(o._[0]), file = path.join(dir, "film.mjs"), tmp = path.join(dir, "out", "preview"), s = await serve(dir); let page = null, last = 0, seen = {};
  fs.mkdirSync(tmp, { recursive: true });
  const draw = async () => {
    const film = await loadFilm(dir), bad = problems(film); if (bad.length) return console.log(`not drawn, ${bad.length} problem(s):\n  - ${bad.join("\n  - ")}`);
    const pic = picture(film, { quality: "draft", format: o.format }), t0 = performance.now();
    page ??= await openPage(s.url); await page.call("open", { width: pic.width, height: pic.height, moments: 1, samples: 0, version: Date.now(), voices: fs.existsSync(path.join(dir, "voices/mouths.json")) });
    let t = 0, n = 0, drawn = 0; const now = {};
    for (const [i, shot] of film.shots.entries()) {
      const key = JSON.stringify([film.world, film.cast, shot, pic], (k, v) => (typeof v === "function" ? String(v) : v)), id = String(shot.id ?? i); now[id] = { key, n };
      const same = seen[id]?.key === key && seen[id].n === n; // only shots that changed are drawn again
      for (let k = 0; k < 3; k++, n++) if (!same) { fs.writeFileSync(path.join(tmp, `${String(n).padStart(4, "0")}.jpg`), Buffer.from(await page.call("still", { t: t + shot.dur * ((k + 0.5) / 3) }), "base64")); for (const text of await page.call("inspect", { t: t + shot.dur * ((k + 0.5) / 3) })) console.log(`LOOK  shot "${id}": ${text}`); drawn++; }
      t += shot.dur;
    }
    seen = now; for (const f of fs.readdirSync(tmp)) if (parseInt(f) >= n) fs.rmSync(path.join(tmp, f));
    const tall = pic.height > pic.width, cols = tall ? 9 : 3, out = path.join(dir, "out", "preview.jpg");
    run(ffmpeg(), ["-v", "error", "-y", "-i", path.join(tmp, "%04d.jpg"), "-vf", `scale=${tall ? 270 : 560}:-2,tile=${cols}x${Math.ceil(n / cols)}:padding=6:color=0x202028`, "-frames:v", "1", "-q:v", "3", out]);
    console.log(`${path.relative(process.cwd(), out)}  ${drawn} new pictures in ${((performance.now() - t0) / 1000).toFixed(1)} s, film ${clock(t)}`); for (const a of advice(film).out) console.log("  - " + a);
  };
  try {
    do { const m = fs.statSync(file).mtimeMs; if (m !== last) { last = m; try { await draw(); } catch (e) { console.log(String(e.message ?? e).split("\n").slice(0, 6).join("\n")); await page?.close(); page = null; seen = {}; } if (!o.once) console.log("watching film.mjs, Ctrl+C stops"); } if (!o.once) await new Promise((ok) => setTimeout(ok, 400)); } while (!o.once);
  } finally { await page?.close(); s.close(); }
}
