// c2c validate <film>     finds mistakes before anything is drawn. Reads only; also used by render and by the tests.
import fs from "node:fs";
import path from "node:path";
import { ROOT, UserError, filmDir, loadFilm, options, clock } from "./lib/env.mjs";
import { poses } from "../engine/poses.js";

// names come straight from the engine files, so this list can never fall behind them
const names = (file, head) => { const src = fs.readFileSync(path.join(ROOT, "engine", file), "utf8"), body = src.slice(src.indexOf(head) + head.length); return [...body.slice(0, body.indexOf("\n};")).matchAll(/^ {2}(\w+)(?::|\()/gm)].map((m) => m[1]); };
export const KNOWN = { pose: Object.keys(poses), face: names("face.js", "export const expressions = {"), effect: names("effects.js", "export const effects = {"), set: names("world.js", "export const sets = {"), mood: names("world.js", "export const moods = {"), prop: names("world.js", "export const props = {"), size: ["extreme", "close", "medium", "cowboy", "full", "wide", "vast"] };
const SHOT = ["id", "dur", "camera", "actors", "fx", "say", "light", "shake", "speed", "handheld", "blur", "bloom", "exposure", "saturation", "tint", "world", "custom", "music", "sfx", "note"];

export function problems(film) {
  const out = [], bad = (where, text) => out.push(`${where}: ${text}`), near = (w, list) => { const d = (a, b) => { const m = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); return m[a.length][b.length]; }; const best = list.map((x) => [d(String(w), x), x]).sort((a, b) => a[0] - b[0])[0]; return best && best[0] <= 3 ? ` Did you mean "${best[1]}"?` : ` Known: ${list.join(", ")}.`; };
  const need = (where, kind, v) => { if (v !== undefined && !KNOWN[kind].includes(v)) bad(where, `unknown ${kind} "${v}".${near(v, KNOWN[kind])}`); };
  const cast = Object.keys(film.cast ?? {}), actor = (where, on) => { if (typeof on !== "string") return; for (const n of on.split("+").map((x) => x.trim().split(".")[0])) if (!cast.includes(n)) bad(where, `unknown actor "${n}".${near(n, cast)}`); };
  const keys = (where, k, dur) => { if (!Array.isArray(k) || !Array.isArray(k[0])) return; for (let i = 1; i < k.length; i++) if (k[i][0] < k[i - 1][0]) bad(where, `times must rise, but ${k[i][0]} comes after ${k[i - 1][0]}`); };
  if (!Array.isArray(film?.shots) || !film.shots.length) return ["film: needs a list of shots"];
  need("world", "set", film.world?.set); need("world", "mood", film.world?.mood); for (const [n] of film.world?.props ?? []) need("world.props", "prop", n);
  const ids = new Set();
  film.shots.forEach((s, i) => {
    const w = `shot ${i + 1} "${s.id ?? "?"}"`; if (!s.id) bad(w, "needs an id"); if (ids.has(s.id)) bad(w, "this id is used twice"); ids.add(s.id);
    if (!(s.dur > 0)) return bad(w, "needs a duration above 0"); if (!s.camera) bad(w, "needs a camera");
    for (const k of Object.keys(s)) if (!SHOT.includes(k)) bad(w, `unknown field "${k}".${near(k, SHOT)}`);
    need(w, "set", s.world?.set); need(w, "mood", s.world?.mood);
    for (const c of [s.camera ?? []].flat()) { if (c.on === undefined) bad(w, "a camera key needs `on`"); actor(`${w} camera`, c.on); if (typeof c.size === "string") need(`${w} camera`, "size", c.size); if (c.t > s.dur) bad(`${w} camera`, `key at ${c.t} s, but the shot ends at ${s.dur} s`); }
    for (const [n, a] of Object.entries(s.actors ?? {})) { actor(w, n); const p = `${w} ${n}`; for (const [, x] of typeof a.pose === "string" ? [[0, a.pose]] : a.pose ?? []) need(p, "pose", x); for (const [, x] of Array.isArray(a.face) ? a.face : a.face ? [[0, a.face]] : []) need(p, "face", x); for (const f of ["place", "look", "pose", "face", "scale", "power"]) keys(`${p} ${f}`, a[f]); if (a.place === undefined) bad(p, "needs a place [x, z, turn]"); }
    for (const e of s.fx ?? []) { need(w, "effect", e.type); actor(`${w} ${e.type}`, e.on); if (typeof e.on === "string" && !s.actors?.[e.on.split(".")[0]]) bad(`${w} ${e.type}`, `"${e.on.split(".")[0]}" is not in this shot`); if ((e.at ?? 0) > s.dur) bad(`${w} ${e.type}`, `starts at ${e.at} s, after the shot ends`); }
    for (const l of s.say ?? []) { if (!l.text) bad(w, "a line without text"); if (!(l.at >= 0) || l.at >= s.dur) bad(w, `the line "${l.text}" starts outside the shot`); if (l.who !== "narrator" && !cast.includes(l.who)) bad(w, `unknown speaker "${l.who}"`); }
    keys(`${w} speed`, s.speed); keys(`${w} shake`, s.shake);
  });
  return out;
}

/** Advice, not errors: things that make viewers leave or captions unreadable. */
export function advice(film) {
  const out = [], total = film.shots.reduce((a, s) => a + s.dur, 0);
  film.shots.forEach((s) => { if (s.dur > 5) out.push(`"${s.id}" lasts ${s.dur} s. Give the camera a second move, or cut it`); for (const l of s.say ?? []) { const n = l.text.replace(/\[[^\]]*\]/g, "").trim().split(/\s+/).length, room = s.dur - l.at; if (n / room > 4.6) out.push(`"${s.id}": ${n} words in ${room.toFixed(1)} s are hard to read`); } });
  if (!(film.shots[0].say ?? []).some((l) => l.at < 1)) out.push("nothing is said or written in the first second");
  if (film.shots[0].dur > 3.5) out.push("the first shot is long; a cut before 3.5 s keeps more viewers");
  return { out, total };
}

export async function validate(argv) {
  const o = options(argv), dir = filmDir(o._[0]), film = await loadFilm(dir), bad = problems(film);
  if (bad.length) throw new UserError(`${bad.length} problem(s):\n  - ${bad.join("\n  - ")}`);
  const { out, total } = advice(film); console.log(`No mistakes. ${film.shots.length} shots, ${clock(total)}.`); if (out.length) console.log("Worth a look:\n  - " + out.join("\n  - "));
}
