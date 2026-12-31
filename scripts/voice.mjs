// c2c voice <film> status          plan and credits left (free)
// c2c voice <film> plan            which lines are missing and what they would cost (free)
// c2c voice <film> make --max 500  makes the missing lines. Without --max nothing is made
//
// Uses the ElevenLabs CLI you signed in to yourself. No key is read, stored or printed. A line that exists is never paid for twice.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { UserError, filmDir, loadFilm, options } from "./lib/env.mjs";

const onWindows = process.platform === "win32";
function command() {
  if (process.env.ELEVENLABS_CLI) return [process.env.ELEVENLABS_CLI, []];
  // the npm start script cannot take JSON safely on Windows, so call the program behind it
  if (onWindows) { const f = path.join(process.env.APPDATA ?? "", "npm/node_modules/@elevenlabs/cli/node_modules/@elevenlabs/cli-win32-x64/elevenlabs.exe"); if (fs.existsSync(f)) return [f, []]; }
  return ["elevenlabs", []];
}
export function cli(args, input) {
  const [exe, pre] = command(), js = /\.m?js$/.test(exe), r = spawnSync(js ? process.execPath : exe, [...(js ? [exe] : pre), ...args, "--format", "json"], { input, encoding: "utf8", maxBuffer: 1 << 28, windowsHide: true });
  if (r.error) throw new UserError("The ElevenLabs CLI was not found.\n  Install it, then sign in yourself:  npm install -g @elevenlabs/cli   and   elevenlabs auth login\n  Voices are optional: films work without them.");
  if (r.status) throw new UserError(`ElevenLabs answered with an error: ${(r.stderr || r.stdout).slice(0, 400)}`);
  return JSON.parse(r.stdout);
}
const credits = () => { const s = cli(["user", "subscription", "get"]); return { tier: s.tier, left: s.character_limit - s.character_count, used: s.character_count }; };

/** Every spoken line of a film with the file name its content leads to. */
export function lines(film, dir) {
  const out = [];
  film.shots.forEach((s, i) => (s.say ?? []).forEach((l, k) => {
    const v = film.voices?.[l.who]; if (!v) return; const model = film.voices.model ?? "eleven_v4", text = l.spoken ?? l.text, body = { text, model_id: model, ...(v.settings ? { voice_settings: v.settings } : {}) };
    const name = `${s.id ?? i}_${k}_${createHash("sha1").update(v.id + JSON.stringify(body)).digest("hex").slice(0, 8)}`;
    out.push({ key: `${s.id ?? i}/${k}`, who: l.who, voice: v.id, body, name, file: path.join(dir, "voices", name + ".mp3"), cost: text.length });
  }));
  return out;
}

export async function voice(argv) {
  const o = options(argv), dir = filmDir(o._[0]), what = o._[1] ?? "plan", film = await loadFilm(dir);
  if (what === "status") { const c = credits(); return console.log(`plan ${c.tier}, ${c.left} credits left`); }
  if (!film.voices) throw new UserError('This film has no voices. Add for example:\n  voices: { model: "eleven_v4", hero: { id: "VOICE_ID" } }\nSee docs/voice-and-audio.md. Without voices the film uses captions.');
  const all = lines(film, dir), todo = all.filter((l) => !fs.existsSync(l.file)), cost = todo.reduce((a, l) => a + l.cost, 0);
  console.log(`${all.length - todo.length} lines ready, ${todo.length} to make, about ${cost} credits (one per character)`); for (const l of todo) console.log(`  ${l.who.padEnd(10)} ${String(l.cost).padStart(4)}  ${l.body.text}`);
  if (what === "plan" || !todo.length) return; if (what !== "make") throw new UserError(`Unknown step "${what}". Use status, plan or make.`);
  if (o.max === undefined) throw new UserError(`Nothing was made. Allow the cost first:  node c2c.mjs voice ${o._[0]} make --max ${cost}`);
  if (cost > Number(o.max)) throw new UserError(`Nothing was made: ${cost} credits are more than your limit of ${o.max}.`);
  const before = credits(); if (before.left < cost) throw new UserError(`Nothing was made: only ${before.left} credits are left.`); fs.mkdirSync(path.join(dir, "voices"), { recursive: true });
  for (const l of todo) { const j = cli(["text-to-speech", "convert_with_timestamps", "--voice-id", l.voice, "--output-format", "mp3_44100_192", "--json", "-"], JSON.stringify(l.body)); fs.writeFileSync(l.file.replace(/mp3$/, "json"), JSON.stringify({ text: l.body.text, alignment: j.alignment })); fs.writeFileSync(l.file, Buffer.from(j.audio_base64, "base64")); console.log(`made ${l.name}`); }
  console.log(`credits used: ${credits().used - before.used}\nNext:  node c2c.mjs place ${o._[0]}`);
}
