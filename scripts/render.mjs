// c2c render <film> [--quality final|preview|draft] [--format vertical|wide|square] [--workers 3] [--out file.mp4] [--no-captions] [--no-sound] [--fresh]
//
// The film is drawn in short pieces. A piece is named after everything that shapes its pictures: engine, cast, set, shot
// and settings. Finished pieces are kept in out/pieces, so a crash loses at most a few pieces, a second run continues where
// the first one stopped, and after a change only the shots that really changed are drawn again.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { ROOT, UserError, filmDir, loadFilm, picture, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { serve, openPage } from "./lib/studio.mjs";
import { problems } from "./validate.mjs";
import { sound as mix } from "./sound.mjs";

const PIECE = 36; // pictures
const sha = (...x) => { const h = createHash("sha1"); for (const v of x) h.update(typeof v === "string" || Buffer.isBuffer(v) ? v : JSON.stringify(v, (k, q) => (typeof q === "function" ? q.toString() : q)) ?? ""); return h.digest("hex").slice(0, 14); };

/** Splits a film into pieces, each with a name that changes only when its pictures would change. */
export function plan(film, pic, { captions = true, mouths = null } = {}) {
  const fps = film.fps ?? 24, engine = sha(...fs.readdirSync(path.join(ROOT, "engine")).sort().map((f) => fs.readFileSync(path.join(ROOT, "engine", f))));
  const total = film.shots.reduce((a, s) => a + s.dur, 0), frames = Math.round(total * fps), pieces = []; let t = 0;
  film.shots.forEach((s, i) => {
    const a = Math.round(t * fps), z = Math.min(frames, Math.round((t + s.dur) * fps)), voice = mouths && Object.entries(mouths.mouths).map(([k, v]) => [k, sha(Buffer.from(v.data, "base64").subarray(Math.floor((a / fps) * v.rate), Math.ceil((z / fps) * v.rate) + 1))]);
    const words = mouths && Object.entries(mouths.words ?? {}).filter(([k]) => k.startsWith(`${s.id ?? i}/`));
    for (let f = a; f < z; f += PIECE) {
      const last = Math.min(z, f + PIECE) - 1, near = (film.fade ?? [])[0] > f / fps || (film.fade ?? [])[1] > total - last / fps;
      // a shot may start between two pictures: only that offset matters, not its place in the film
      const cast = Object.keys(s.actors ?? {}).map((n) => [n, film.cast[n]]), who = (s.say ?? []).map((l) => film.cast?.[l.who]?.caption);
      const looks = near ? [film.fade, f, last, total] : [];
      pieces.push({ first: f, last, shot: s.id ?? i, name: `${String(s.id ?? i).replace(/[^\w-]/g, "_")}_${f - a}_${sha(engine, film.world, { ...s }, cast, who, voice, words, [f - a, last - a, fps, (a / fps - t).toFixed(5)], pic, captions, looks)}` });
    }
    t += s.dur;
  });
  return { pieces, frames, fps, total };
}

export async function render(argv) {
  const o = options(argv, ["no-captions", "no-sound", "fresh", "quiet"]), dir = filmDir(o._[0]), film = await loadFilm(dir), pic = picture(film, { quality: o.quality, format: o.format });
  const bad = problems(film); if (bad.length) throw new UserError(`The film file has ${bad.length} problem(s):\n  - ${bad.join("\n  - ")}`);
  const mouthFile = path.join(dir, "voices/mouths.json"), mouths = fs.existsSync(mouthFile) ? JSON.parse(fs.readFileSync(mouthFile, "utf8")) : null, captions = !o["no-captions"];
  const out = path.join(dir, "out"), store = path.join(out, "pieces"), FF = ffmpeg(); fs.mkdirSync(store, { recursive: true });
  const { pieces, frames, fps, total } = plan(film, pic, { captions, mouths });
  if (o.fresh) for (const p of pieces) fs.rmSync(path.join(store, p.name + ".mp4"), { force: true });
  const todo = pieces.filter((p) => !fs.existsSync(path.join(store, p.name + ".mp4"))), count = todo.reduce((a, p) => a + p.last - p.first + 1, 0), t0 = performance.now(); let done = 0;
  console.log(`${film.title ?? path.basename(dir)}: ${clock(total)}, ${frames} pictures, ${pic.width}x${pic.height}, ${fps} per second`);
  console.log(count === frames ? `drawing ${count} pictures in ${todo.length} pieces` : `${frames - count} pictures are ready, drawing ${count}: ${[...new Set(todo.map((p) => p.shot))].join(", ") || "nothing"}`);

  if (todo.length) {
    const encoders = new Map(), s = await serve(dir, (job, n, data) => new Promise((ok, no) => { const e = encoders.get(job); if (!e) return no(Error("unknown job")); done++; e.stdin.write(data, (err) => (err ? no(err) : ok())); }));
    const queue = [...todo], fails = new Map(), workers = Math.min(Number(o.workers ?? (pic.scale < 1 ? 2 : 3)), todo.length); let lastNote = 0;
    const note = () => { const now = performance.now(); if (o.quiet || !done || now - lastNote < 5000) return; lastNote = now; const sec = (now - t0) / 1000; console.log(`  ${done} of ${count} pictures, ${(done / sec).toFixed(1)} per second, about ${clock((count - done) / (done / sec || 1))} left`); };
    const work = async (id) => {
      let page = null;
      while (queue.length) {
        const p = queue.shift(), job = `w${id}`, tmp = path.join(store, `${p.name}.part.mp4`), had = done;
        try {
          page ??= await openPage(s.url, { width: pic.width, height: pic.height, moments: pic.moments, samples: pic.samples, voices: !!mouths, captions });
          const e = spawn(FF, ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", String(pic.crf), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", tmp], { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
          let err = ""; e.stderr.on("data", (d) => (err += d)); e.stdin.on("error", () => {}); const ended = new Promise((ok) => e.on("close", ok));
          encoders.set(job, e); const tick = setInterval(note, 1000);
          try { await page.call("run", { job, first: p.first, last: p.last }); } finally { clearInterval(tick); encoders.delete(job); e.stdin.end(); }
          if (await ended) throw Error(err);
          fs.renameSync(tmp, path.join(store, p.name + ".mp4")); // a piece counts only when it is complete
        } catch (error) {
          done = Math.min(done, had); fs.rmSync(tmp, { force: true }); await page?.close(); page = null;
          const n = (fails.get(p.name) ?? 0) + 1; fails.set(p.name, n);
          if (n >= 3) { queue.length = 0; throw Error(`shot "${p.shot}" failed three times: ${error.message}\nFinished pieces are kept; run the same command again to continue.`); }
          console.log(`  a browser stopped in shot "${p.shot}", trying this piece again`); queue.unshift(p);
        }
      }
      await page?.close();
    };
    try { await Promise.all(Array.from({ length: workers }, (_, i) => work(i))); } finally { s.close(); }
  }

  const list = path.join(store, `list_${process.pid}.txt`), silent = path.join(out, `picture_${pic.width}x${pic.height}.mp4`), file = path.resolve(o.out ?? path.join(out, `${path.basename(dir)}_${pic.width}x${pic.height}.mp4`));
  fs.writeFileSync(list, pieces.map((p) => `file '${p.name}.mp4'`).join("\n"));
  run(FF, ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", silent]); fs.rmSync(list);
  const sound = path.join(out, "sound.wav"), withSound = !o["no-sound"], age = (f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);
  if (withSound && age(sound) < Math.max(age(path.join(dir, "film.mjs")), age(path.join(dir, "voices/placed.json")), age(path.join(ROOT, "scripts/sound.mjs")), age(path.join(ROOT, "scripts/lib/synth.mjs")))) await mix([dir]);
  if (withSound) run(FF, ["-v", "error", "-y", "-i", silent, "-i", sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-t", String(frames / fps), "-movflags", "+faststart", file]); else fs.copyFileSync(silent, file);
  const sec = (performance.now() - t0) / 1000;
  console.log(`${path.relative(process.cwd(), file)}  ${withSound ? "with sound" : "without sound"}, ${clock(sec)} of work`);
  fs.appendFileSync(path.join(out, "renders.log"), JSON.stringify({ when: new Date().toISOString(), size: [pic.width, pic.height], frames, drawn: count, seconds: Math.round(sec), workers: Number(o.workers ?? 0) || undefined }) + "\n");
}
