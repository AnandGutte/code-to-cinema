import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, loadFilm, picture } from "../scripts/lib/env.mjs";
import { track, actionTime, rng } from "../engine/math.js";
import { poses, poseAt } from "../engine/poses.js";
import { cards } from "../engine/captions.js";
import { problems, KNOWN } from "../scripts/validate.mjs";
import { plan } from "../scripts/render.mjs";
import { words, loudness } from "../scripts/place.mjs";
import { lost } from "../scripts/hear.mjs";
import { srt } from "../scripts/captions.mjs";
import { read } from "../scripts/compare.mjs";
import { score, intensity } from "../scripts/sound.mjs";
import { compose, fx } from "../scripts/lib/synth.mjs";

const example = () => loadFilm(path.join(ROOT, "examples/smallest-guard"));
const copy = (film) => ({ ...film, shots: film.shots.map((s) => ({ ...s })) });
const c2c = (args, env = {}) => spawnSync(process.execPath, [path.join(ROOT, "c2c.mjs"), ...args], { encoding: "utf8", env: { ...process.env, ...env } });

test("keys: value between two times, held outside", () => {
  assert.equal(track([[0, 0], [2, 10, "linear"]], 1), 5); assert.equal(track([[1, 3]], 9), 3); assert.deepEqual(track([[0, [0, 0]], [1, [2, 4], "linear"]], 0.5), [1, 2]); assert.equal(track(undefined, 1, 7), 7);
});
test("slow motion never runs backwards and adds up", () => {
  const s = [[0, 1], [0.8, 1], [0.86, 0.06], [1.5, 0.12], [3, 0.5]]; let last = -1; for (let t = 0; t < 4; t += 0.01) { const a = actionTime(s, t); assert.ok(a > last); last = a; }
  assert.ok(Math.abs(actionTime(s, 0.8) - 0.8) < 1e-9); assert.equal(actionTime(null, 1.3), 1.3);
});
test("random numbers repeat for the same seed", () => { const a = rng("x"), b = rng("x"), c = rng("y"); const x = a(); assert.equal(x, b()); assert.notEqual(x, c()); });
test("every pose gives 20 finite joint values", () => { for (const n of Object.keys(poses)) for (const t of [0, 0.7, 3.3]) { const v = poseAt([[0, n]], t, (x) => x); assert.equal(v.length, 20); assert.ok(v.every(Number.isFinite), n); } });
test("a pose change arrives at the new pose", () => { const end = poseAt([[0, "idle"], [1, "kneel", 0.3]], 2, (x) => x); assert.deepEqual(end, poseAt([[0, "kneel"]], 2, (x) => x)); });

test("example and template have no mistakes", async () => { assert.deepEqual(problems(await example()), []); assert.deepEqual(problems(await loadFilm(path.join(ROOT, "templates/film"))), []); });
test("lists of known names are complete", () => { assert.ok(KNOWN.effect.includes("aura") && KNOWN.effect.includes("shake")); assert.equal(KNOWN.set.length, 5); assert.equal(KNOWN.mood.length, 6); assert.ok(KNOWN.face.includes("closed")); assert.ok(KNOWN.prop.includes("crate")); });
test("mistakes are found and a spelling is suggested", async () => {
  const f = copy(await example()); f.shots[0] = { ...f.shots[0], actors: { nib: { place: [0, 0, 0], pose: "atention" } }, fx: [{ type: "brst", on: "nobody" }] }; f.shots[1].id = f.shots[0].id;
  const p = problems(f).join("\n"); assert.match(p, /Did you mean "attention"/); assert.match(p, /Did you mean "burst"/); assert.match(p, /unknown actor "nobody"/); assert.match(p, /used twice/);
});

test("pieces cover every picture exactly once", async () => { const f = await example(), { pieces, frames } = plan(f, picture(f)); let n = 0; for (const p of pieces) { assert.equal(p.first, n); n = p.last + 1; } assert.equal(n, frames); assert.equal(new Set(pieces.map((p) => p.name)).size, pieces.length); });
test("a changed shot changes only its own pieces", async () => {
  const a = await example(), b = copy(a), i = 5; b.shots[i].shake = [[0, 0.3]]; const A = plan(a, picture(a)).pieces, B = plan(b, picture(b)).pieces, diff = B.filter((p, k) => p.name !== A[k].name);
  assert.ok(diff.length); assert.deepEqual([...new Set(diff.map((p) => p.shot))], [a.shots[i].id]);
});
test("a longer first shot keeps the pictures of later shots", async () => { const a = await example(), b = copy(a); b.shots[1].dur += 1; const A = new Set(plan(a, picture(a)).pieces.map((p) => p.name)), later = plan(b, picture(b)).pieces.filter((p) => p.shot === "strike"); assert.ok(later.length && later.every((p) => A.has(p.name))); });
test("size, captions and mouth movement are part of a piece's name", async () => { const f = await example(), n = (x) => plan(f, ...x).pieces[0].name, base = n([picture(f)]); assert.notEqual(base, n([picture(f, { quality: "draft" })])); assert.notEqual(base, n([picture(f), { captions: false }])); });

test("caption cards are short and in order", async () => { for (const s of (await example()).shots) for (const l of s.say ?? []) { let t = -1; for (const c of cards(l, s.dur)) { assert.ok(c.words.length <= 4); assert.ok(c.from >= t && c.to > c.from); t = c.from; } } });
test("subtitles are numbered and rise", async () => { const t = srt(await example()); assert.match(t, /^1\n00:00:00,150 --> /); const at = [...t.matchAll(/^(\d\d):(\d\d):(\d\d),(\d+) -->/gm)].map((m) => m[2] * 60 + +m[3] + m[4] / 1000); assert.deepEqual(at, [...at].sort((a, b) => a - b)); });
test("word times skip stage directions", () => { const text = "[calm] Hi you.", al = { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i / 10), character_end_times_seconds: [...text].map((_, i) => (i + 1) / 10) }, w = words(al, 2); assert.deepEqual(w.map((x) => x.w), ["Hi", "you."]); assert.ok(Math.abs(w[0].from - 2.7) < 1e-9); });
test("loudness curve opens for sound and closes for silence", () => { const x = new Float32Array(48000); for (let i = 12000; i < 24000; i++) x[i] = Math.sin(i / 20) * 0.5; const e = loudness(x); assert.ok(e[2] < 0.01 && e[17] > 0.8 && e[40] < 0.01); });
test("lost words are found", () => { assert.deepEqual(lost("[angry] Who guards this gate?", "who guards gate").map((x) => x[1]), ["this"]); assert.deepEqual(lost("The night shift.", "the night shift"), []); });

test("sound follows the effects of the film", async () => { const f = await example(), s = score(f), start = f.shots.slice(0, 8).reduce((a, x) => a + x.dur, 0); assert.ok(s.some(([t]) => Math.abs(t - (start + 0.8)) < 0.001)); assert.ok(intensity(f).every(([, v]) => v >= 0 && v <= 1)); });
test("music has the right length and is not silent", () => { const m = compose({ dur: 4, seed: 2 }); assert.ok(m.n >= 4 * 48000); assert.ok(m.L.some((v) => Math.abs(v) > 0.05)); assert.ok(m.L.every(Number.isFinite)); for (const k of Object.keys(fx)) { const x = fx[k](...(k === "hum" ? [0.5] : [])); assert.ok(x.every(Number.isFinite), k); } });
test("analytics exports: csv with total row, json, times", () => { assert.deepEqual(read('Title,Views,"Average view duration"\nA,10,0:20\nTotal,"1,200",0:38'), { Views: 1200, "Average view duration": 38 }); assert.deepEqual(read('{"views": 5, "title": "x"}'), { views: 5 }); });

test("voices: no cost without permission, never paid twice", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c2c voices ")), log = path.join(dir, "calls.txt"), fake = path.join(dir, "fake.mjs");
  fs.writeFileSync(fake, `import fs from "node:fs";fs.appendFileSync(${JSON.stringify(log)},process.argv[2]+"\\n");
    if(process.argv[2]==="user")console.log(JSON.stringify({tier:"test",character_count:0,character_limit:1000}));
    else{const t=JSON.parse(fs.readFileSync(0,"utf8")).text;console.log(JSON.stringify({audio_base64:Buffer.from("x").toString("base64"),alignment:{characters:[...t],character_start_times_seconds:[...t].map((_,i)=>i/20),character_end_times_seconds:[...t].map((_,i)=>(i+1)/20)}}))}`);
  fs.writeFileSync(path.join(dir, "film.mjs"), `export default {voices:{a:{id:"V"}},cast:{a:{}},shots:[{id:"s",dur:2,camera:{on:"a"},actors:{a:{place:[0,0,0]}},say:[{who:"a",at:0,text:"Hello there."}]}]}`);
  const env = { ELEVENLABS_CLI: fake }, calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").split("\n").filter((x) => x === "text-to-speech").length : 0);
  assert.match(c2c(["voice", dir, "plan"], env).stdout, /1 to make, about 12 credits/); assert.equal(calls(), 0);
  assert.equal(c2c(["voice", dir, "make"], env).status, 1); assert.equal(c2c(["voice", dir, "make", "--max", "11"], env).status, 1); assert.equal(calls(), 0);
  assert.equal(c2c(["voice", dir, "make", "--max", "12"], env).status, 0); assert.equal(calls(), 1);
  assert.match(c2c(["voice", dir, "make", "--max", "12"], env).stdout, /0 to make/); assert.equal(calls(), 1);
  assert.equal(c2c(["hear", dir], env).status, 1); fs.rmSync(dir, { recursive: true });
});
test("clear messages for wrong input", () => {
  let r = c2c(["render", "does-not-exist"]); assert.equal(r.status, 1); assert.match(r.stderr, /No film\.mjs found/); assert.doesNotMatch(r.stderr, /at .*\.mjs:\d+/);
  r = c2c(["dance"]); assert.match(r.stderr, /Unknown command/); r = c2c(["new", "../bad"]); assert.equal(r.status, 1); assert.match(c2c([]).stdout, /never uploads/);
});
test("a missing program gives install help", () => { const r = c2c(["doctor"], { FFMPEG_PATH: "/nowhere/ffmpeg", BROWSER_PATH: "/nowhere/chrome" }); assert.equal(r.status, 1); assert.match(r.stdout, /FFMPEG_PATH points to/); assert.match(r.stdout, /BROWSER_PATH points to/); });
test("engine is deterministic by construction", () => { for (const f of fs.readdirSync(path.join(ROOT, "engine"))) { const s = fs.readFileSync(path.join(ROOT, "engine", f), "utf8"); assert.doesNotMatch(s, /Math\.random\(/, f); } });
test("links between documents work", () => {
  const files = ["README.md", "ATTRIBUTION.md", ".claude/skills/code-to-cinema/SKILL.md", ...fs.readdirSync(path.join(ROOT, "docs")).filter((f) => f.endsWith(".md")).map((f) => "docs/" + f)];
  for (const f of files) for (const [, l] of fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g)) assert.ok(fs.existsSync(path.resolve(ROOT, path.dirname(f), l)), `${f} → ${l}`);
});
test("every pose, face, set, mood, prop and effect is documented", () => { const text = fs.readdirSync(path.join(ROOT, "docs")).map((f) => (f.endsWith(".md") ? fs.readFileSync(path.join(ROOT, "docs", f), "utf8") : "")).join("\n"); for (const k of ["pose", "face", "set", "mood", "prop", "effect"]) for (const n of KNOWN[k]) assert.ok(text.includes("`" + n + "`"), `${k} "${n}" has no documentation`); });

test("camera keys can hold their own values for wide pictures", async () => {
  const { solveCamera } = await import("../engine/camera.js"), key = { on: [0, 1, 0], size: 1, wide: { size: 2 } }, at = (aspect) => solveCamera(key, { actors: {}, facing: {}, aspect }).dist;
  assert.ok(Math.abs(at(16 / 9) / solveCamera({ ...key, wide: null }, { actors: {}, facing: {}, aspect: 16 / 9 }).dist - 2) < 1e-9);
  assert.equal(at(9 / 16), solveCamera({ on: [0, 1, 0], size: 1 }, { actors: {}, facing: {}, aspect: 9 / 16 }).dist);
});
