// c2c hear <film> --yes [--file mix.mp4]
// Plays the finished mix to speech recognition (ElevenLabs Scribe, your signed-in CLI) and lists the words of the script that
// did not survive the effects. The sound is uploaded to ElevenLabs and costs a few credits, so it runs only with --yes.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { UserError, filmDir, loadFilm, options, ffmpeg, run } from "./lib/env.mjs";
import { cli } from "./voice.mjs";

const clean = (t) => t.toLowerCase().replace(/\[[^\]]*\]/g, " ").replace(/[^\p{L}\p{N}' ]/gu, " ").split(/\s+/).filter(Boolean);
/** Words of the script in order that are missing in what was heard (longest common order). */
export function lost(script, heard) {
  const a = clean(script), b = clean(heard), T = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const out = []; let i = 0, j = 0; while (i < a.length) { if (j < b.length && a[i] === b[j]) { i++; j++; } else if (j < b.length && T[i][j + 1] >= T[i + 1][j]) j++; else out.push([i, a[i++]]); } return out;
}
export async function hear(argv) {
  const o = options(argv, ["yes"]), dir = filmDir(o._[0]), film = await loadFilm(dir), src = o.file ?? path.join(dir, "out/sound.wav"); if (!fs.existsSync(src)) throw new UserError("No sound yet. Run:  node c2c.mjs sound " + o._[0]);
  if (!o.yes) throw new UserError("This uploads the sound to ElevenLabs and costs a few credits. Add --yes to allow it.");
  const tmp = path.join(os.tmpdir(), `c2c_hear_${process.pid}.mp3`); run(ffmpeg(), ["-v", "error", "-y", "-i", src, "-vn", "-b:a", "128k", tmp]);
  let r; try { r = cli(["speech-to-text", "convert", "--model-id", "scribe_v2", "--file", tmp, "--timestamps-granularity", "word"]); } finally { fs.rmSync(tmp, { force: true }); }
  for (const w of r.words.filter((x) => x.type === "word")) console.log(`${w.start.toFixed(2).padStart(7)}  ${w.text}`);
  const text = film.shots.flatMap((s) => (s.say ?? []).filter((l) => film.voices?.[l.who]).map((l) => l.spoken ?? l.text)).join(" "), miss = lost(text, r.text);
  console.log(miss.length ? `\nNot understood: ${miss.map(([, w]) => w).join(", ")}\nLower the effect on top of it, or move it, then mix again.` : "\nEvery word was understood.");
}
