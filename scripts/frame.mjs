// c2c frame <film> <seconds> [more seconds] [--quality preview] [--format wide] [--out file.jpg]     single pictures
// c2c sheet <film> [--per 3] [--shots a,b]                                                            one small picture for every part of every shot
import fs from "node:fs";
import path from "node:path";
import { filmDir, loadFilm, picture, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { serve, openPage } from "./lib/studio.mjs";

async function take(dir, times, pic, o = {}) {
  const s = await serve(dir), t0 = performance.now(); let p;
  try {
    p = await openPage(s.url, { width: pic.width, height: pic.height, moments: pic.moments, samples: pic.samples, voices: fs.existsSync(path.join(dir, "voices/mouths.json")), ...o });
    const out = [], notes = []; for (const t of times) { out.push(Buffer.from(await p.call("still", { t }), "base64")); notes.push(await p.call("inspect", { t })); }
    if (p.problems.length) console.warn("browser says:\n" + p.problems.slice(0, 6).join("\n"));
    return { out, notes, info: p.info, seconds: (performance.now() - t0) / 1000 };
  } finally { await p?.close(); s.close(); }
}

export async function frame(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), times = o._.slice(1).map(Number), pic = picture(film, { quality: o.quality ?? "preview", format: o.format });
  const { out, seconds } = await take(dir, times, pic); fs.mkdirSync(path.join(dir, "out"), { recursive: true });
  out.forEach((b, i) => { const f = o.out && times.length === 1 ? o.out : path.join(dir, "out", `frame_${times[i].toFixed(2)}.jpg`); fs.writeFileSync(f, b); console.log(path.relative(process.cwd(), f)); });
  console.log(`${out.length} picture(s) in ${seconds.toFixed(1)} s`);
}

export async function sheet(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), per = Number(o.per ?? 3), only = o.shots?.split(","), pic = picture(film, { quality: "draft", format: o.format });
  let t = 0; const at = []; film.shots.forEach((s, i) => { const id = String(s.id ?? i); if (!only || only.includes(id)) for (let k = 0; k < per; k++) at.push([t + s.dur * ((k + 0.5) / per), id]); t += s.dur; });
  const { out, notes, seconds } = await take(dir, at.map((x) => x[0]), pic), tmp = path.join(dir, "out", "sheet_tmp"); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  out.forEach((b, i) => fs.writeFileSync(path.join(tmp, `${String(i).padStart(4, "0")}.jpg`), b));
  const cols = Number(o.cols ?? (pic.width < pic.height ? per * Math.max(1, Math.round(9 / per)) : per)), rows = Math.ceil(out.length / cols), file = path.join(dir, "out", o.name ?? "sheet.jpg");
  run(ffmpeg(), ["-v", "error", "-y", "-i", path.join(tmp, "%04d.jpg"), "-vf", `scale=${pic.width < pic.height ? 270 : 560}:-2,tile=${cols}x${rows}:padding=6:color=0x202028`, "-frames:v", "1", "-q:v", "3", file]);
  fs.rmSync(tmp, { recursive: true, force: true });
  at.forEach(([time, id], i) => { if (i % per === 0) console.log(`row ${Math.floor(i / cols) + 1}, picture ${(i % cols) + 1}: shot "${id}" from ${clock(time)}`); });
  notes.forEach((n, i) => n.forEach((text) => console.log(`LOOK  shot "${at[i][1]}" at ${clock(at[i][0])}: ${text}`)));
  console.log(`${path.relative(process.cwd(), file)}  (${out.length} pictures in ${seconds.toFixed(1)} s)`);
}
