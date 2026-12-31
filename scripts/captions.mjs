// c2c captions <film>     writes out/<film>.srt from the word times of the voices, or from the script when there are none
import fs from "node:fs";
import path from "node:path";
import { filmDir, loadFilm, options } from "./lib/env.mjs";
import { cards } from "../engine/captions.js";

const stamp = (s) => { const m = Math.max(0, Math.round(s * 1000)); return `${String(Math.floor(m / 3600000)).padStart(2, "0")}:${String(Math.floor(m / 60000) % 60).padStart(2, "0")}:${String(Math.floor(m / 1000) % 60).padStart(2, "0")},${String(m % 1000).padStart(3, "0")}`; };
export function srt(film, times = {}) {
  const out = []; let base = 0;
  film.shots.forEach((s, i) => { (s.say ?? []).forEach((l, k) => { for (const c of cards({ ...l, words: times[`${s.id ?? i}/${k}`] ?? l.words }, s.dur)) out.push([base + c.from, base + Math.min(c.to, s.dur), c.words.map((w) => w.w).join(" ")]); }); base += s.dur; });
  out.sort((a, b) => a[0] - b[0]); return out.map(([a, b, t], i) => `${i + 1}\n${stamp(a)} --> ${stamp(Math.max(a + 0.3, Math.min(b, out[i + 1]?.[0] ?? b)))}\n${t}\n`).join("\n");
}
export async function captions(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), m = path.join(dir, "voices/mouths.json"), text = srt(film, fs.existsSync(m) ? JSON.parse(fs.readFileSync(m, "utf8")).words : {}), file = path.join(dir, "out", path.basename(dir) + ".srt");
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); console.log(`${path.relative(process.cwd(), file)}  ${text.split("\n\n").length} captions`);
}
