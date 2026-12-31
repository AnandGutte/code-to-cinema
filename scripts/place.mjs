// c2c place <film>     after `voice make`: puts every line on its second and writes
//   voices/placed.json   what the sound mix plays and when
//   voices/mouths.json   how loud each speaker is, 48 values a second (moves the mouths), and when each word is spoken (captions)
import fs from "node:fs";
import path from "node:path";
import { UserError, filmDir, loadFilm, options } from "./lib/env.mjs";
import { lines } from "./voice.mjs";
import { load } from "./sound.mjs";
import { SR } from "./lib/synth.mjs";

const RATE = 48;
/** Loudness curve 0 … 1 of a voice; the loudest 6 % count as fully open, so shouting and whispering both move the mouth. */
export function loudness(x) {
  const hop = SR / RATE, n = Math.floor(x.length / hop), raw = Array.from({ length: n }, (_, i) => { let q = 0; for (let j = 0; j < hop * 2; j++) q += (x[i * hop + j] ?? 0) ** 2; return Math.sqrt(q / hop / 2); });
  const top = [...raw].sort((a, b) => b - a)[Math.floor(n * 0.06)] || 1, y = raw.map((v) => Math.min(1, v / top) ** 0.75); return y.map((v, i) => ((y[i - 1] ?? 0) + 2 * v + (y[i + 1] ?? 0)) / 4);
}
/** Word times from the letter times the voice service returns. Stage directions in [brackets] are skipped. */
export function words(al, at, speed = 1, from = 0) {
  const text = al.characters.join("").replace(/\[[^\]]*\]/g, (q) => " ".repeat(q.length));
  return [...text.matchAll(/\S+/g)].filter((m) => /[\p{L}\p{N}]/u.test(m[0])).map((m) => ({ w: m[0], from: at + (al.character_start_times_seconds[m.index] - from) / speed, to: at + (al.character_end_times_seconds[m.index + m[0].length - 1] - from) / speed }));
}

export async function place(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), all = Object.fromEntries(lines(film, dir).map((l) => [l.key, l])), total = film.shots.reduce((a, s) => a + s.dur, 0), placed = [], level = {}, W = {}; let base = 0, late = 0;
  if (!Object.keys(all).length) throw new UserError("This film has no voices yet. See docs/voice-and-audio.md.");
  film.shots.forEach((s, i) => { (s.say ?? []).forEach((l, k) => {
    const key = `${s.id ?? i}/${k}`, v = all[key]; if (!v) return; if (!fs.existsSync(v.file)) throw new UserError(`The line "${l.text}" has no voice yet. Run:  node c2c.mjs voice ${o._[0]} make --max …`);
    const speed = l.speed ?? 1, pitch = l.pitch ?? 1, [x] = load(v.file, { speed, pitch }), at = base + l.at, dur = x.length / SR, e = loudness(x), curve = (level[l.who] ??= new Float32Array(Math.ceil(total * RATE) + 2));
    e.forEach((q, j) => { const n = Math.round(at * RATE) + j; if (n < curve.length) curve[n] = Math.max(curve[n], q); });
    placed.push({ file: path.basename(v.file), at, speed, pitch, gain: l.gain ?? 1, pan: l.pan ?? 0 });
    const al = JSON.parse(fs.readFileSync(v.file.replace(/mp3$/, "json"), "utf8")).alignment; if (al) W[key] = words(al, l.at, speed);
    const over = l.at + dur - s.dur; if (over > 0.05 && i === film.shots.length - 1) late++; console.log(`${key.padEnd(18)} ${at.toFixed(2).padStart(6)} - ${(at + dur).toFixed(2).padStart(6)}  ${l.text}${over > 0.05 ? `   (runs ${over.toFixed(2)} s into the next shot)` : ""}`);
  }); base += s.dur; });
  const V = path.join(dir, "voices"); fs.writeFileSync(path.join(V, "placed.json"), JSON.stringify(placed, null, 1));
  fs.writeFileSync(path.join(V, "mouths.json"), JSON.stringify({ mouths: Object.fromEntries(Object.entries(level).map(([k, v]) => [k, { rate: RATE, data: Buffer.from(Uint8Array.from(v, (q) => Math.round(Math.min(1, q) * 255))).toString("base64") }])), words: W }));
  if (late) console.log("The last line is longer than the film. Give the last shot more time."); console.log(`Next:  node c2c.mjs sound ${o._[0]}`);
}
