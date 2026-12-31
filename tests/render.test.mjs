// Draws a real, very small film: needs FFmpeg and a browser.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { ROOT, run, ffmpeg } from "../scripts/lib/env.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c2c film ")), film = path.join(dir, "film.mjs"), out = path.join(dir, "out"), store = path.join(out, "pieces"), base = path.basename(dir);
const c2c = (...a) => { const r = spawnSync(process.execPath, [path.join(ROOT, "c2c.mjs"), ...a], { encoding: "utf8" }); assert.equal(r.status, 0, r.stdout + r.stderr); return r.stdout; };
const pieces = () => (fs.existsSync(store) ? fs.readdirSync(store).filter((f) => f.endsWith(".mp4") && !f.includes(".part")) : []);
const pictures = (f) => createHash("sha1").update(run(ffmpeg(), ["-v", "error", "-i", f, "-map", "0:v", "-f", "framemd5", "-"]).stdout).digest("hex");
const args = ["render", dir, "--quality", "draft", "--workers", "1"], file = path.join(out, `${base}_360x640.mp4`);
test.before(() => { fs.copyFileSync(path.join(ROOT, "templates/film/film.mjs"), film); });
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
let first;

test("contact sheet", () => { const o = c2c("sheet", dir); assert.match(o, /9 pictures/); assert.doesNotMatch(o, /LOOK/); assert.ok(fs.statSync(path.join(out, "sheet.jpg")).size > 20000); });
test("a stopped render keeps its pieces and continues", async () => {
  const p = spawn(process.execPath, [path.join(ROOT, "c2c.mjs"), ...args], { stdio: "ignore" }); const t0 = Date.now(); while (pieces().length < 2 && Date.now() - t0 < 240000) await new Promise((ok) => setTimeout(ok, 60)); p.kill("SIGKILL"); await new Promise((ok) => (p.exitCode !== null || p.signalCode ? ok() : p.on("exit", ok)));
  const kept = pieces(); assert.ok(kept.length >= 2); assert.ok(!fs.existsSync(file)); const times = kept.map((f) => fs.statSync(path.join(store, f)).mtimeMs);
  const o = c2c(...args); assert.match(o, /pictures are ready, drawing/); assert.deepEqual(kept.map((f) => fs.statSync(path.join(store, f)).mtimeMs), times); first = pictures(file);
});
test("the finished file is right", () => { const r = spawnSync(process.execPath, [path.join(ROOT, "c2c.mjs"), "check", dir, "--file", file], { encoding: "utf8" }).stdout; assert.match(r, /ok\s+240 pictures, 240 expected/); assert.match(r, /ok\s+loudness/); assert.match(r, /ok\s+no black gaps/); });
test("nothing changed: nothing is drawn, same pictures", () => { assert.match(c2c(...args), /drawing 0/); assert.equal(pictures(file), first); });
test("one changed shot: only this shot is drawn", () => { fs.writeFileSync(film, fs.readFileSync(film, "utf8").replace('color: "#ffa030"', 'color: "#40a0ff"')); const o = c2c(...args); assert.match(o, /drawing 72: power/); assert.notEqual(pictures(file), first); });
test("wide format from the same file", () => { assert.match(c2c("frame", dir, "1", "--format", "wide", "--quality", "draft"), /1 picture/); });
test("captions and package", () => { c2c("captions", dir); assert.ok(fs.readFileSync(path.join(out, base + ".srt"), "utf8").includes("-->")); assert.match(c2c("package", dir, "--file", file), /Nothing was uploaded/); assert.equal(fs.readdirSync(path.join(out, "package")).length, 5); });
