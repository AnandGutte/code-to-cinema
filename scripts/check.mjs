// c2c check <film> [--file film.mp4]     looks for everything that can be measured in a finished file
import fs from "node:fs";
import path from "node:path";
import { UserError, filmDir, loadFilm, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { problems, advice } from "./validate.mjs";

export function measure(file) {
  const j = JSON.parse(run(ffmpeg("ffprobe"), ["-v", "error", "-count_packets", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_packets,pix_fmt,duration:format=duration,size", "-of", "json", file]).stdout), v = j.streams.find((s) => s.codec_type === "video"), a = j.streams.find((s) => s.codec_type === "audio"), [n, d] = v.r_frame_rate.split("/").map(Number);
  const err = run(ffmpeg(), ["-hide_banner", "-nostats", "-i", file, "-filter_complex", `[0:v]scale=270:-2,split=3[a][b][c];[a]blackdetect=d=0.12:pix_th=0.06[x];[b]freezedetect=n=0.0006:d=0.5[y];[c]select='gt(scene,0.38)+eq(n,0)',showinfo[z]${a ? ";[0:a]ebur128=peak=true[s]" : ""}`, "-map", "[x]", "-f", "null", "-", "-map", "[y]", "-f", "null", "-", "-map", "[z]", "-f", "null", "-", ...(a ? ["-map", "[s]", "-f", "null", "-"] : [])]).stderr;
  const tail = err.split("Summary:").at(-1);
  return { width: v.width, height: v.height, fps: n / d, frames: Number(v.nb_read_packets), duration: Number(j.format.duration), size: Number(j.format.size), codec: v.codec_name, pix: v.pix_fmt, audio: a?.codec_name, audioDuration: a && Number(a.duration),
    black: [...err.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]), frozen: [...err.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => Number(m[1])), jumps: [...err.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1])),
    loudness: a ? Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(tail)?.[1]) : null, peak: a ? Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(tail)?.[1]) : null };
}

export async function check(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), out = path.join(dir, "out"), file = o.file ?? (fs.existsSync(out) ? fs.readdirSync(out).filter((f) => f.startsWith(path.basename(dir) + "_") && f.endsWith(".mp4")).map((f) => path.join(out, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] : null);
  if (!file || !fs.existsSync(file)) throw new UserError(`No finished film yet. Run:  node c2c.mjs render ${o._[0]}`);
  const m = measure(file), total = film.shots.reduce((a, s) => a + s.dur, 0), fps = film.fps ?? 24, want = Math.round(total * fps), cuts = []; let t = 0, bad = 0; for (const s of film.shots) { cuts.push(t); for (const e of s.fx ?? []) if (["burst", "ink", "flash", "lightning", "shatter", "aura", "slash"].includes(e.type)) cuts.push([t + (e.at ?? 0), t + s.dur]); t += s.dur; }
  const line = (ok, text) => { if (!ok) bad++; console.log(`  ${ok ? "ok  " : "LOOK"}  ${text}`); }, planned = (x) => cuts.some((c) => (Array.isArray(c) ? x > c[0] - 0.1 && x < c[1] : Math.abs(x - c) < 0.1));
  console.log(path.relative(process.cwd(), file)); line(!problems(film).length, "film file without mistakes");
  line(m.frames === want, `${m.frames} pictures, ${want} expected`); line(Math.abs(m.fps - fps) < 0.01, `${m.fps} pictures per second`); line(m.pix === "yuv420p" && m.codec === "h264", `${m.width}x${m.height}, ${m.codec}, ${m.pix}`); line(m.width >= 1080 || m.height >= 1080, "full size");
  const black = m.black.filter(([a]) => a > 0.35 && a < total - 0.4), frozen = m.frozen.filter((x) => x < total - 0.6), odd = m.jumps.filter((x) => !planned(x));
  line(!black.length, black.length ? `black at ${black.map(([a]) => clock(a)).join(", ")}` : "no black gaps"); line(!frozen.length, frozen.length ? `picture stands still at ${frozen.map(clock).join(", ")}` : "picture never freezes"); line(!odd.length, odd.length ? `hard jump away from a cut at ${odd.map(clock).join(", ")}` : "hard jumps only at cuts and big effects");
  if (m.audio) { line(Math.abs(m.audioDuration - m.duration) < 0.12, `sound ${clock(m.audioDuration)}, picture ${clock(m.duration)}`); line(m.loudness > -17 && m.loudness < -11.5, `loudness ${m.loudness} LUFS (about -14 is usual)`); line(m.peak <= -0.5, `highest peak ${m.peak} dB`); } else line(false, "no sound");
  for (const a of advice(film).out) console.log(`  tip   ${a}`); console.log(bad ? `\n${bad} thing(s) to look at. Numbers find faults, they do not judge the film: watch it once from start to end.` : "\nAll measurements are fine. Now watch it once from start to end: numbers do not see a wrong hand or a hidden face.");
  if (bad) process.exitCode = 1;
}
