import * as THREE from "three";
import { clamp, track, actionTime, wobble, lerp, ease, rad } from "./math.js";
import { Actor } from "./actor.js";
import { buildWorld, makeSky, moods } from "./world.js";
import { Lights } from "./lights.js";
import { placeCamera } from "./camera.js";
import { effects, torches } from "./effects.js";
import { Post } from "./post.js";
import { drawCaption } from "./captions.js";

/** A steady clock per shot, taken from its name: moving a shot in the film does not change how it looks. */
export const shotClock = (id) => ([...String(id)].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381) % 6000) / 100;

/** Holds one film. seek(time) draws any moment without having drawn the ones before it. */
export class Film {
  constructor(def, { width, height, moments = 1, samples = 4, voices = null, captions = true }) {
    Object.assign(this, { def, width, height, moments, voices, captions });
    this.fps = def.fps ?? 24;
    const gl = document.createElement("canvas"), r = (this.renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true }));
    r.setPixelRatio(1); r.setSize(width, height, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = true;
    this.gl = gl; this.post = new Post(r, width, height, { samples });
    this.canvas = document.createElement("canvas"); this.canvas.width = width; this.canvas.height = height; this.g = this.canvas.getContext("2d", { willReadFrequently: false });
    let t = 0; this.starts = def.shots.map((s) => { const a = t; t += s.dur; return a; }); this.duration = t; this.places = new Map(); this.index = -1;
    this.colors = Object.fromEntries(Object.entries(def.cast ?? {}).map(([k, v]) => [k, v.caption ?? "#ffd35c"]));
  }

  /** Sets are built once per combination of set and mood and then kept. */
  place(world) {
    const key = JSON.stringify(world);
    if (!this.places.has(key)) {
      const mood = world.mood ?? "moonlit"; if (!moods[mood]) throw Error(`unknown mood "${mood}"`);
      const scene = new THREE.Scene(), sky = makeSky(mood), w = buildWorld(world); scene.add(sky, w.group);
      const m = moods[mood]; scene.fog = new THREE.FogExp2(m.fog[0], (world.fog ?? 1) * m.fog[1]);
      const pm = new THREE.PMREMGenerator(this.renderer), es = new THREE.Scene(); es.add(makeSky(mood)); scene.environment = pm.fromScene(es, 0.04, 0.1, 10).texture; scene.environmentIntensity = mood === "day" ? 0.7 : 0.9;
      const lights = new Lights(scene, mood, w.flames), fire = torches(w.flames); scene.add(fire.object);
      const actors = {}; for (const [name, spec] of Object.entries(this.def.cast ?? {})) { actors[name] = new Actor(name, spec); actors[name].root.visible = false; scene.add(actors[name].root); }
      this.places.set(key, { scene, sky, lights, fire, actors, mood: m });
    }
    return this.places.get(key);
  }

  open(i) {
    const s = this.def.shots[i];
    if (this.live) { this.live.place.scene.remove(this.live.group); this.live.group.traverse((o) => { o.geometry?.dispose(); if (o.material) for (const m of [o.material].flat()) m.dispose(); }); }
    const place = this.place({ ...this.def.world, ...s.world }), group = new THREE.Group(); place.scene.add(group);
    for (const a of Object.values(place.actors)) a.root.visible = false;
    this.live = { s, place, group, at: (t) => actionTime(s.speed, t), fx: null, base: this.starts[i], clock: shotClock(s.id ?? i) };
    this.index = i;
    this.facing = Object.fromEntries(Object.entries(s.actors ?? {}).map(([n, a]) => [n, track(a.place, 0, [0, 0, 0])[2] ?? 0]));
    // effects start from the pose their actor has at that moment
    this.live.fx = (s.fx ?? []).map((o) => { if (!effects[o.type]) throw Error(`unknown effect "${o.type}"`); this.stage(o.at ?? 0); const e = effects[o.type](o, { actors: place.actors, t: 0, air: place.scene.fog.color }); if (e.object) group.add(e.object); return { ...e, o }; });
  }

  /** Puts all performers where they are at shot time t. */
  stage(t) {
    const { s, place, at, base, clock } = this.live, A = place.actors, action = at(t);
    for (const [name, o] of Object.entries(s.actors ?? {})) {
      const a = A[name]; if (!a) throw Error(`shot "${s.id}" uses unknown actor "${name}"`);
      const from = o.from ?? 0; a.root.visible = t >= from && t < (o.until ?? 1e9);
      const T = clock + t, line = (s.say ?? []).find((l) => l.who === name && t >= l.at && t < (l.cards?.at(-1)?.to ?? l.at + (l.dur ?? 3)));
      let talk = 0;
      if (this.voices?.[name]) { const v = this.voices[name], i = (base + t) * v.rate, k = Math.floor(i); talk = lerp(v.level[k] ?? 0, v.level[k + 1] ?? 0, i - k); }
      else if (line && line.cards) { const w = line.cards.flatMap((c) => c.words).find((q) => t >= q.from && t < q.to); if (w) talk = 0.25 + 0.75 * Math.abs(Math.sin((t - w.from) * 21)); }
      let face = "calm"; for (const [ft, f] of Array.isArray(o.face) ? o.face : [[0, o.face ?? "calm"]]) if (t >= ft) face = f;
      const seed = name.length * 1.7, b = (T + seed * 0.6) % 3.3, blink = b < 0.16 ? Math.sin((b / 0.16) * Math.PI) : 0;
      a.update({ t, action: action + (o.phase ?? seed), at: (x) => at(x) + (o.phase ?? seed), pose: typeof o.pose === "string" ? [[0, o.pose]] : o.pose ?? [[0, "idle"]], place: track(o.place, t, [0, 0, 0]), face, talk, look: track(o.look, t, [0, 0]), blink, scale: track(o.scale, t, 1), wind: track(o.wind ?? this.def.world?.wind, t, 0.35) });
      if (a.shade) { a.shade.uniforms.uAlpha.value = track(o.alpha, t, 1); a.shade.uniforms.uPower.value = track(o.power, t, 1); }
      if (o.flat) { a.root.scale.z *= 0.02; a.root.updateMatrixWorld(true); }
      if (a.heat) a.heat.userData.uniforms.uHeat.value = track(o.heat, t, 1);
    }
  }

  /**
   * Looks for staging mistakes at one moment: scenery between camera and subject, a speaker outside the picture,
   * a camera inside a wall. Returns short sentences.
   */
  inspect(T) {
    this.seek(T); const { s, place } = this.live, t = T - this.live.base, out = [], ray = new THREE.Raycaster(), cam = this.camera, p = new THREE.Vector3(), scenery = this.live.place.solid ??= place.scene.children.flatMap((o) => (o.isGroup ? o.children.filter((m) => m.isInstancedMesh && !m.userData.effect) : []));
    const seen = (point) => { p.copy(point); const d = p.distanceTo(cam.position); ray.set(cam.position, p.clone().sub(cam.position).normalize()); ray.near = 0; ray.far = d * 0.97; return !ray.intersectObjects(scenery, false).length; };
    const watch = new Set(); for (const c of [s.camera].flat()) if (typeof c.on === "string") for (const n of c.on.split("+")) watch.add(n.trim().split(".")[0]);
    const line = (s.say ?? []).find((l) => t >= l.at && t < (l.cards?.at(-1)?.to ?? l.at + 2)); const list = new Set([...watch, ...(line && s.actors?.[line.who] ? [line.who] : [])]);
    for (const n of list) { const a = place.actors[n]; if (!a?.root.visible) continue; if (!["head", "chest", "feet"].some((k) => seen(a.point(k)))) out.push(`scenery hides ${n}`); }
    if (line && s.actors?.[line.who] && place.actors[line.who].root.visible) { const q = place.actors[line.who].point("head").project(cam); if (Math.abs(q.x) > 1.02 || Math.abs(q.y) > 1.02 || q.z > 1) out.push(`${line.who} speaks outside the picture`); }
    return out;
  }

  find(T) { let i = this.starts.length - 1; while (i > 0 && T < this.starts[i] - 1e-6) i--; return i; }

  seek(T) {
    const i = this.find(T); if (i !== this.index) this.open(i);
    const { s, place, at, fx, base, clock } = this.live, t0 = T - base, n = this.moments, shutter = 0.5 / this.fps;
    for (const l of s.say ?? []) if (!l.cards) drawCaption(this.g, 10, 10, [l], -1, {}, s.dur);
    let screen = { flash: 0, ink: 0, speed: 0 }, frame;
    const camera = (this.camera ??= new THREE.PerspectiveCamera());
    this.post.render(n, (k) => {
      const t = Math.min(s.dur - 1e-4, t0 + (n > 1 ? (k / n) * shutter : 0)), action = at(t); this.stage(t);
      let shake = track(s.shake, t, 0); screen = { flash: 0, ink: 0, speed: 0 };
      for (const e of fx) { const st = e.o.at ?? 0, age = action - at(st), dt = t - st; if (e.shake) shake += e.shake(age, dt); if (e.screen) { const q = e.screen(age, dt); for (const key in q) screen[key] = Math.max(screen[key], q[key]); } }
      const ctx = { actors: place.actors, facing: this.facing, aspect: this.width / this.height, film: clock + t, steady: clock + t0 };
      frame = placeCamera(camera, s.camera, t, ctx, { shake, handheld: s.handheld ?? 0.35 });
      const fxc = { ...ctx, t, action, focus: frame.target, pointScale: this.height / 2 / Math.tan(rad(frame.fov) / 2) };
      for (const e of fx) { const age = action - at(e.o.at ?? 0); e.update(age, fxc); if (e.hides && age >= 0) place.actors[e.hides].root.visible = false; }
      place.fire.update(clock + action, fxc); place.lights.update(camera, frame, clock + t, Object.fromEntries(Object.entries(s.light ?? {}).map(([k2, v]) => [k2, k2 === "sun" || k2 === "frontColor" ? v : track(v, t)])));
      place.sky.material.uniforms.uTime.value = clock + t;
      s.custom?.({ THREE, scene: place.scene, group: this.live.group, actors: place.actors, camera, t, action, film: this });
      return { scene: place.scene, camera, focus: frame.dist, blur: s.blur ?? 0.55 };
    }, { exposure: place.mood.exposure * track(s.exposure, t0, 1), tint: s.tint ?? place.mood.tint, time: clock + t0, ...screen, fade: this.fade(T), bloom: s.bloom, saturation: s.saturation });
    this.g.drawImage(this.gl, 0, 0);
    if (this.captions) drawCaption(this.g, this.width, this.height, s.say ?? [], t0, this.colors, s.dur);
    return this.canvas;
  }

  fade(T) { const [a = 0, b = 0] = this.def.fade ?? []; return Math.min(a ? ease.smooth(clamp(T / a + 0.02)) : 1, b ? ease.smooth(clamp((this.duration - T) / b)) : 1); }
}
