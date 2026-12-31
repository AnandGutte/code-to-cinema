// c2c sound <film> [--stems]     effects, ambience, music and voices in one mix: out/sound.wav
// Effects follow the picture on their own: every burst, slash, step and roar in the film file has its sound at the same moment.
import fs from "node:fs";
import path from "node:path";
import { filmDir, loadFilm, options, ffmpeg, run, clock } from "./lib/env.mjs";
import { SR, Mix, fx, ambience, compose, save, clamp } from "./lib/synth.mjs";
import { actionTime } from "../engine/math.js";

/** Film second at which `action` seconds have passed after `from` (slow motion stretches effects). */
const filmTime = (speed, from, action, dur) => { if (!speed) return from + action; const goal = actionTime(speed, from) + action; let a = from, b = dur; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (actionTime(speed, m) < goal) a = m; else b = m; } return b; };

/** List of sounds for a film: [second, samples, options]. */
export function score(film) {
  const out = [], put = (t, x, o) => out.push([t, x, o]); let base = 0;
  film.shots.forEach((s, si) => {
    const size = (n) => Math.max(0.6, (film.cast?.[n]?.height ?? 1.8) / 1.9);
    for (const [k, e] of (s.fx ?? []).entries()) {
      const t = base + (e.at ?? 0), z = e.size ?? 1, seed = si * 20 + k + 1;
      if (e.type === "burst") { put(t, fx.boom(z, seed), { gain: 0.75, room: 0.45 }); put(t, fx.crack(seed), { gain: 0.5, room: 0.4 }); put(t - 0.35, fx.whoosh(0.38, seed), { gain: 0.3 }); }
      else if (e.type === "slash") { put(t - 0.06, fx.whoosh(0.5, seed, 3600), { gain: 0.6, pan: -0.2, room: 0.35 }); put(t, fx.shimmer(1.4, 84, seed), { gain: 0.4, room: 0.6 }); }
      else if (e.type === "lightning") put(t, fx.zap((e.dur ?? 0.35) + 0.15, seed), { gain: 0.3, pan: 0.2, room: 0.4 });
      else if (e.type === "aura") { const d = s.dur - (e.at ?? 0), p = Array.isArray(e.power) ? e.power : [[0, e.power ?? 1]], at = (x) => { let v = p[0][1]; for (let i = 1; i < p.length; i++) if (x >= p[i - 1][0]) v = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * clamp((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return v; }; put(t, fx.hum(d, (x) => at(x + (e.at ?? 0)) * clamp((d - x) / 0.15)), { gain: 0.34, room: 0.3 }); const up = p.find((q) => q[1] > 0.5); put(base + (up?.[0] ?? 0), fx.shimmer(1.8, 79, seed), { gain: 0.45, room: 0.6 }); }
      else if (e.type === "shatter") { put(t, fx.boom(2.4, seed), { gain: 0.6, room: 0.5 }); put(t + 0.05, fx.clatter(1.9, 60, seed), { gain: 0.8, room: 0.5 }); }
      else if (e.type === "cracks") put(t, fx.clatter(0.8, 24, seed), { gain: 0.5, room: 0.3 });
      else if (e.type === "debris") put(t, fx.clatter(Math.min(1.8, s.dur), e.mode === "lift" ? 12 : 30, seed), { gain: e.mode === "lift" ? 0.2 : 0.4, room: 0.25 });
      else if (e.type === "ink" || e.type === "flash") put(t, fx.crack(seed), { gain: 0.3 });
      else if (e.type === "speedlines") put(t, fx.whoosh(e.dur ?? 0.5, seed, 2600), { gain: 0.4 });
      else if (e.type === "dust" && e.at !== undefined) put(t, fx.thud(z, seed), { gain: 0.5, room: 0.3 });
    }
    for (const [n, a] of Object.entries(s.actors ?? {})) {
      const z = size(n), keys = typeof a.pose === "string" ? [[0, a.pose]] : a.pose ?? [];
      keys.forEach(([t, pose], i) => {
        const end = Math.min(s.dur, keys[i + 1]?.[0] ?? s.dur), rate = { walk: 7.5, run: 13, panic: 15, stomp: 3.4 }[pose];
        if (rate) for (let q = 0.2, k = 0; ; q += Math.PI / rate, k++) { const at = filmTime(s.speed, t, q, s.dur); if (at >= end - 0.01) break; put(base + at, pose === "stomp" ? fx.thud(z, k + si) : fx.step(k + si + n.length), { gain: pose === "stomp" ? 0.62 : 0.22, pan: k % 2 ? 0.15 : -0.15, room: 0.3 }); }
        if (pose === "roar" && film.cast[n]?.kind === "golem") put(base + t, fx.roar(Math.min(1.7, end - t), z ** 0.6), { gain: 0.42, room: 0.5 });
        if (["punch", "smash", "slam", "slash", "overhead"].includes(pose) && i) put(base + t - 0.05, fx.whoosh(0.35, si + i, 1500 / z ** 0.3), { gain: 0.45 });
        if (pose === "loom" && z > 3 && i) put(base + Math.max(0, t - 1), fx.rise(1.6, si + 3), { gain: 0.4, room: 0.4 });
      });
    }
    for (const x of s.sfx ?? []) { if (!fx[x.type]) throw Error(`shot "${s.id}": unknown sound "${x.type}". Known: ${Object.keys(fx).join(", ")}`); put(base + x.at, fx[x.type](...(x.args ?? [])), { gain: x.gain ?? 0.5, pan: x.pan ?? 0, room: x.room ?? 0.3 }); }
    base += s.dur;
  });
  return out;
}

/** Music strength per shot: `music: 0 … 1` on a shot, otherwise from what happens in it. */
export function intensity(film) {
  const keys = []; let t = 0;
  film.shots.forEach((s) => { const big = (s.fx ?? []).some((e) => ["burst", "shatter", "slash"].includes(e.type)), mid = (s.fx ?? []).some((e) => ["aura", "lightning", "debris"].includes(e.type)), v = s.music ?? (big ? 0.95 : mid ? 0.65 : 0.35); keys.push([t + Math.min(0.12, s.dur * 0.1), v], [t + s.dur - Math.min(0.08, s.dur * 0.1), v]); t += s.dur; });
  return keys;
}

export async function sound(argv) {
  const o = options(argv, ["stems", "no-music"]), dir = filmDir(o._[0]), film = await loadFilm(dir), total = film.shots.reduce((a, s) => a + s.dur, 0), out = path.join(dir, "out"), t0 = performance.now(); fs.mkdirSync(out, { recursive: true });
  const effects = new Mix(total); for (const [t, x, q] of score(film)) effects.add(x, t, q); effects.reverb({ time: 1.7 });
  const air = new Mix(total); air.add(ambience(total, film.world?.mood), 0, { gain: 1, room: 0 });
  const own = path.join(dir, film.music?.file ?? "music.wav"), music = new Mix(total);
  if (film.music !== false && !o["no-music"]) {
    if (fs.existsSync(own)) { const [L, R] = load(own); music.L.set(L.subarray(0, music.n)); music.R.set(R.subarray(0, music.n)); }
    else { const m = compose({ dur: total, ...film.music, intensity: intensity(film) }); music.L.set(m.L.subarray(0, music.n)); music.R.set(m.R.subarray(0, music.n)); }
  }
  // voices, and a gentle dip of everything else while somebody speaks
  const voices = new Mix(total), list = path.join(dir, "voices/placed.json"), duck = new Float32Array(voices.n).fill(1);
  if (fs.existsSync(list)) for (const v of JSON.parse(fs.readFileSync(list, "utf8"))) { const [L] = load(path.join(dir, "voices", v.file), v); voices.add(L, v.at, { gain: v.gain ?? 1, pan: v.pan ?? 0, room: v.room ?? 0.06 }); const a = Math.max(0, Math.round((v.at - 0.12) * SR)), z = Math.min(duck.length, Math.round((v.at + L.length / SR + 0.15) * SR)); duck.fill(0.5, a, z); }
  let g = 1; for (let i = 0; i < duck.length; i++) { g += (duck[i] - g) * 0.0004; duck[i] = g; } voices.reverb({ time: 1.1 });
  const L = new Float32Array(voices.n), R = new Float32Array(voices.n), lv = { effects: 0.8, air: 0.55, music: 0.6, voices: 1.15, ...film.levels };
  for (let i = 0; i < L.length; i++) { L[i] = voices.L[i] * lv.voices + duck[i] * (effects.L[i] * lv.effects + air.L[i] * lv.air + music.L[i] * lv.music); R[i] = voices.R[i] * lv.voices + duck[i] * (effects.R[i] * lv.effects + air.R[i] * lv.air + music.R[i] * lv.music); L[i] = Math.tanh(L[i] * 0.9); R[i] = Math.tanh(R[i] * 0.9); }
  const raw = path.join(out, "sound_raw.wav"), file = path.join(out, "sound.wav"); save(raw, L, R);
  if (o.stems) for (const [n, m] of Object.entries({ effects, air, music, voices })) save(path.join(out, `stem_${n}.wav`), m.L, m.R);
  // usual loudness for phone apps (-14 LUFS), peaks below -1 dB.
  // One gain for the whole film, so quiet moments stay quiet; the limiter only catches peaks.
  const loud = Number(/I:\s+(-?[\d.]+) LUFS/.exec(run(ffmpeg(), ["-hide_banner", "-nostats", "-i", raw, "-af", "ebur128", "-f", "null", "-"]).stderr.split("Summary:").at(-1))?.[1] ?? -14);
  run(ffmpeg(), ["-v", "error", "-y", "-i", raw, "-af", `volume=${(-14 - loud).toFixed(2)}dB,aresample=192000,alimiter=limit=0.78:level=false:attack=2:release=60`, "-ar", String(SR), "-t", String(total), file]); fs.rmSync(raw);
  console.log(`${path.relative(process.cwd(), file)}  ${clock(total)}, made in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

export function load(file, { from = 0, to, speed = 1, pitch = 1 } = {}) {
  const af = [`aresample=${SR}`, ...(pitch !== 1 ? [`asetrate=${SR * pitch}`, `aresample=${SR}`] : []), ...(Math.abs(speed / pitch - 1) > 1e-3 ? [`atempo=${speed / pitch}`] : [])].join(",");
  const r = run(ffmpeg(), ["-v", "error", ...(from ? ["-ss", String(from)] : []), ...(to ? ["-to", String(to)] : []), "-i", file, "-af", af, "-ac", "2", "-f", "f32le", "-"], { encoding: "buffer" }).stdout, x = new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + (r.length & ~7))), n = x.length / 2, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = x[i * 2]; R[i] = x[i * 2 + 1]; } return [L, R];
}
