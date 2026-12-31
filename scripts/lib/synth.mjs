// A small synthesizer: every sound is calculated, nothing is sampled. So films made with it carry no music licence questions.
import fs from "node:fs";
import { rng, clamp, lerp, track } from "../../engine/math.js";

export const SR = 48000;
const TAU = Math.PI * 2;

/** Stereo track that sounds are mixed into, with a separate send for the room. */
export class Mix {
  constructor(seconds) { this.n = Math.ceil(seconds * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.send = new Float32Array(this.n); }
  add(x, at, { gain = 1, pan = 0, room = 0.2 } = {}) {
    const s = Math.round(at * SR), l = gain * Math.cos((pan + 1) * Math.PI / 4) * 1.414, r = gain * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
    for (let i = Math.max(0, -s); i < x.length && s + i < this.n; i++) { this.L[s + i] += x[i] * l; this.R[s + i] += x[i] * r; this.send[s + i] += x[i] * gain * room; }
  }
  gain(curve) { for (let i = 0; i < this.n; i++) { const g = curve(i / SR); this.L[i] *= g; this.R[i] *= g; this.send[i] *= g; } return this; }
  /** Room: eight feedback delays with damping, mixed crosswise. */
  reverb({ time = 1.9, damp = 0.45, level = 1 } = {}) {
    const D = [1687, 1931, 2053, 2251, 2399, 2617, 2797, 3019], B = D.map((d) => new Float32Array(d)), P = D.map(() => 0), Z = D.map(() => 0), G = D.map((d) => 10 ** ((-3 * d) / (time * SR)));
    for (let i = 0; i < this.n; i++) {
      let sum = 0; const y = D.map((d, k) => { const v = B[k][P[k]]; Z[k] += (v - Z[k]) * (1 - damp); sum += Z[k]; return Z[k]; });
      for (let k = 0; k < 8; k++) { B[k][P[k]] = this.send[i] * 0.35 + (y[k] - sum * 0.25) * G[k]; P[k] = (P[k] + 1) % D[k]; }
      this.L[i] += (y[0] + y[2] + y[4] - y[6]) * 0.32 * level; this.R[i] += (y[1] + y[3] + y[5] - y[7]) * 0.32 * level;
    }
    return this;
  }
}

export const make = (dur, f) => { const x = new Float32Array(Math.ceil(dur * SR)); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i); return x; };
export const noise = (dur, seed = 1) => { const r = rng(seed); return make(dur, () => r() * 2 - 1); };
/** State-variable filter with a moving cutoff. kind: "low", "band" or "high". */
export function filter(x, cutoff, { kind = "low", q = 0.8 } = {}) {
  let low = 0, band = 0; const f = typeof cutoff === "function" ? cutoff : () => cutoff, y = new Float32Array(x.length); let g = 0;
  for (let i = 0; i < x.length; i++) {
    if (!(i & 15)) g = Math.tan(Math.PI * Math.min(0.45, f(i / SR) / SR));
    const h = 1 / (1 + g * (g + 1 / q)), v3 = x[i] - low, v1 = h * band + g * h * v3, v2 = low + g * v1; band = 2 * v1 - band; low = 2 * v2 - low;
    y[i] = kind === "low" ? v2 : kind === "band" ? v1 / q : x[i] - v1 / q - v2;
  }
  return y;
}
export const shape = (x, env) => { for (let i = 0; i < x.length; i++) x[i] *= env(i / SR, i / x.length); return x; };
export const sum = (...a) => { const y = new Float32Array(Math.max(...a.map((x) => x.length))); for (const x of a) for (let i = 0; i < x.length; i++) y[i] += x[i]; return y; };
export const drive = (x, k = 2) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / Math.tanh(k); return x; };
const adsr = (a, d) => (t) => Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d);
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Sound effects. Each returns samples; `s` is size (1 = person, 2+ = giant). */
export const fx = {
  boom: (s = 1, seed = 3) => { let ph = 0; const d = 1.1 + s * 0.6, body = make(d, (t) => { ph += (TAU * (34 + 85 * Math.exp(-t * 16)) / s ** 0.25) / SR; return Math.sin(ph) * adsr(0.002, 0.34 + s * 0.12)(t); }); return drive(sum(body, shape(filter(noise(d, seed), (t) => 240 + 2600 * Math.exp(-t * 18)), (t) => 0.85 * Math.exp(-t * 6)), shape(filter(noise(0.05, seed + 1), 2500, { kind: "high" }), (t) => 0.7 * Math.exp(-t * 90))), 1.7); },
  crack: (seed = 5) => shape(filter(noise(0.4, seed), 1800, { kind: "band", q: 0.7 }), (t) => Math.exp(-t * 26) + 0.35 * Math.exp(-Math.max(0, t - 0.06) * 30) * (t > 0.06)),
  whoosh: (d = 0.5, seed = 7, hi = 1900) => shape(filter(noise(d, seed), (t) => 250 + hi * Math.sin(Math.PI * clamp(t / d)) ** 2, { kind: "band", q: 1.1 }), (t, k) => Math.sin(Math.PI * k) ** 2 * 1.5),
  thud: (s = 1, seed = 9) => { let ph = 0; return sum(make(0.35 + s * 0.2, (t) => { ph += (TAU * (48 + 60 * Math.exp(-t * 30)) / s ** 0.3) / SR; return Math.sin(ph) * Math.exp(-t * (13 / s ** 0.5)); }), shape(filter(noise(0.2, seed), 700 / s ** 0.4), (t) => 0.7 * Math.exp(-t * 30))); },
  step: (seed = 1) => shape(filter(noise(0.12, seed), 900 + (seed % 5) * 120, { kind: "band", q: 0.8 }), (t) => Math.exp(-t * 45)),
  zap: (d = 0.5, seed = 11) => { const r = rng(seed); let g = 0, ph = 0; const gate = make(d, (t, i) => { if (i % 430 === 0) g = r() < 0.55 ? r() : 0; return g; }), n = noise(d, seed), y = make(d, (t, i) => { ph += (TAU * (90 + gate[i] * 60)) / SR; return (Math.sign(Math.sin(ph)) * 0.35 + n[i] * 0.8) * gate[i]; }); return shape(filter(y, 1400, { kind: "high" }), (t, k) => (1 - k) ** 0.7); },
  rise: (d = 1.5, seed = 13) => { let p1 = 0, p2 = 0; return sum(make(d, (t) => { const k = t / d, f = 110 * 2 ** (k * 2); p1 += (TAU * f) / SR; p2 += (TAU * f * 1.503) / SR; return (Math.sin(p1) + Math.sin(p2) * 0.6) * 0.3 * k ** 2; }), shape(filter(noise(d, seed), (t) => 400 + 6000 * (t / d) ** 2, { kind: "band", q: 1.4 }), (t, k) => 0.8 * k ** 2.4)); },
  hum: (d, power = () => 1, note = 38) => { const f = [1, 1.004, 1.498, 2.003].map((k) => hz(note) * k), ph = f.map(() => 0); const x = make(d, (t) => { let v = 0; f.forEach((q, i) => { ph[i] = (ph[i] + q / SR) % 1; v += (ph[i] * 2 - 1) * (i ? 0.6 : 1); }); return v * 0.3 * power(t); }); return filter(x, (t) => 200 + 900 * power(t) + 160 * Math.sin(t * 7), { q: 1.2 }); },
  roar: (d = 1.6, s = 2, seed = 15) => { let ph = 0; const n = filter(noise(d, seed), 60), base = 150 / s; const src = make(d, (t, i) => { ph = (ph + (base * (1 + 0.25 * Math.sin(Math.PI * clamp(t / d)) + n[i] * 1.8)) / SR) % 1; return ph * 2 - 1; }), br = noise(d, seed + 1), mix = make(d, (t, i) => src[i] + br[i] * 0.5), F = [430 / s ** 0.4, 900 / s ** 0.4, 2300 / s ** 0.3]; return drive(shape(sum(...F.map((f, i) => { const y = filter(mix, (t) => f * (0.8 + 0.5 * Math.sin(Math.PI * clamp(t / d))), { kind: "band", q: 3 }); return shape(y, () => [1, 0.7, 0.3][i]); }), filter(mix, 120)), (t, k) => Math.min(1, t / 0.12) * Math.min(1, (1 - k) / 0.35)), 2.2); },
  clatter: (d = 1.2, count = 26, seed = 17) => { const r = rng(seed), y = new Float32Array(Math.ceil(d * SR)); for (let i = 0; i < count; i++) { const a = Math.floor(r() ** 1.6 * (d - 0.12) * SR), f = 500 + r() * 2300, g = 0.2 + r() * 0.6, n = noise(0.09, seed + i); const p = shape(filter(n, f, { kind: "band", q: 5 }), (t) => Math.exp(-t * 60) * g); for (let j = 0; j < p.length; j++) y[a + j] += p[j]; } return y; },
  shimmer: (d = 1.6, note = 81, seed = 19) => { const r = rng(seed), P = Array.from({ length: 9 }, () => [hz(note + [0, 3, 7, 12, 15, 19][Math.floor(r() * 6)]) * (1 + (r() - 0.5) * 0.004), r() * d * 0.4, r()]); return make(d, (t) => P.reduce((v, [f, a, g]) => v + (t > a ? Math.sin(TAU * f * (t - a)) * Math.exp(-(t - a) * 3.4) * g * 0.16 * Math.min(1, (t - a) * 200) : 0), 0)); },
  creak: (d = 0.6, seed = 21) => { let ph = 0; const r = rng(seed), w = r() * 9; return filter(make(d, (t) => { ph = (ph + (70 + 40 * Math.sin(t * 9 + w) + 60 * t) / SR) % 1; return ph < 0.06 ? 1 : 0; }), 1300, { kind: "band", q: 4 }); },
};

/** Air of a place, for the whole length. */
export function ambience(d, mood, seed = 23) {
  const wind = filter(noise(d, seed), (t) => 260 + 170 * Math.sin(t * 0.7) + 90 * Math.sin(t * 1.9 + 1), { q: 0.7 }), level = { storm: 0.5, summit: 0.4, ember: 0.32 }[mood] ?? 0.2, a = [shape(wind, (t) => level * (0.8 + 0.2 * Math.sin(t * 0.43)))];
  if (mood === "moonlit" || mood === "dusk") a.push(make(d, (t) => { const c = (t * 0.83) % 1, on = c < 0.34 ? Math.max(0, Math.sin(c * TAU * 14)) : 0; return Math.sin(TAU * 4350 * t) * on * 0.012; }));
  if (mood === "storm") a.push(shape(filter(noise(d, seed + 3), 3800, { kind: "high" }), () => 0.05));
  if (mood === "ember") a.push(shape(fx.clatter(d, Math.ceil(d * 9), seed + 5), () => 0.12));
  return sum(...a);
}

const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10] };
export const KEY = { C: 48, "C#": 49, D: 50, Eb: 51, E: 52, F: 53, "F#": 54, G: 55, Ab: 56, A: 57, Bb: 58, B: 59 };
const pad = (notes, d) => { const V = notes.flatMap((m) => [0.997, 1, 1.0035].map((k) => [hz(m) * k, Math.abs(Math.sin(m * 9.1 + k * 77))])); const x = make(d, (t) => { let v = 0; for (const [f, p] of V) v += (((f * t + p) % 1) * 2 - 1); return v / V.length; }); return shape(filter(x, (t) => 420 + 500 * Math.sin(Math.PI * clamp(t / d)), { q: 0.7 }), (t, k) => Math.min(1, t / 0.6) * Math.min(1, (1 - k) / 0.18)); };
const pluck = (m, d = 0.5, bright = 2600) => { let ph = 0; const f = hz(m); return shape(filter(make(d, () => { ph = (ph + f / SR) % 1; return (ph < 0.5 ? 1 : -1) * 0.4 + (ph * 2 - 1) * 0.4; }), (t) => 260 + bright * Math.exp(-t * 13), { q: 1 }), (t, k) => Math.exp(-t * 6) * Math.min(1, (1 - k) * 12) * Math.min(1, t * 400)); };
const bell = (m, d = 1.8) => { const f = hz(m); return make(d, (t) => (Math.sin(TAU * f * t + 1.4 * Math.sin(TAU * f * 3.01 * t) * Math.exp(-t * 7)) * 0.5 + Math.sin(TAU * f * 2 * t) * 0.14) * Math.exp(-t * 2.6) * Math.min(1, t * 300)); };
const kick = (deep = 1) => { let ph = 0; return make(0.5, (t) => { ph += (TAU * (42 / deep + 110 * Math.exp(-t * 34))) / SR; return Math.sin(ph) * Math.exp(-t * 8) + (t < 0.004 ? 0.3 : 0); }); };
const hat = (seed, open = 0) => shape(filter(noise(0.05 + open * 0.2, seed), 7500, { kind: "high" }), (t) => Math.exp(-t * (open ? 18 : 80)) * 0.6);
const snare = (seed) => sum(shape(filter(noise(0.22, seed), 1700, { kind: "band", q: 0.6 }), (t) => Math.exp(-t * 20)), make(0.14, (t) => Math.sin(TAU * 185 * t) * Math.exp(-t * 26) * 0.5));

/**
 * Writes an original piece for a length and an intensity curve (0 silence … 1 full), so music follows the story.
 * style "cinematic": low strings, big drums, bells. style "groove": soft keys, bass and a light beat for tutorials.
 */
export function compose({ dur, key = "D", mode = "minor", bpm = 92, seed = 1, intensity = [[0, 0.5]], style = "cinematic", hits = [] }) {
  const m = new Mix(dur + 3), beat = 60 / bpm, bar = beat * 4, root = KEY[key], S = SCALE[mode], r = rng(seed), I = (t) => track(intensity, t, 0.5);
  const deg = (d, o = 0) => root + 12 * o + S[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7), chord = (d, o = 0) => [0, 2, 4].map((k) => deg(d + k, o));
  const prog = style === "groove" ? [[0, 5, 2, 6], [0, 3, 5, 4], [5, 2, 0, 6]][seed % 3] : [[0, 5, 2, 6], [0, 5, 3, 4], [0, 2, 5, 4]][seed % 3];
  const motif = Array.from({ length: 8 }, () => [Math.floor(r() * 5) + (r() > 0.6 ? 2 : 0), r() > 0.35]);
  for (let b = 0; b * bar < dur; b++) {
    const t0 = b * bar, d = prog[b % 4], v = I(t0 + 0.02); if (v < 0.02) continue;
    if (style === "cinematic") {
      m.add(pad([...chord(d, -1), deg(d, -2)], bar * 1.12), t0, { gain: 0.36 * Math.min(1, v * 1.5), room: 0.5 });
      if (v > 0.25) for (let i = 0; i < 8; i++) m.add(pluck(deg(d, -2) + (i % 4 === 3 ? 12 : 0), 0.32, 700 + v * 1500), t0 + (i * beat) / 2, { gain: 0.3 * v, pan: i % 2 ? 0.2 : -0.2, room: 0.15 });
      if (v > 0.45) for (let i = 0; i < 16; i++) if ((i * 5 + b) % 3 !== 1) m.add(pluck(deg(d + [0, 2, 4, 2][i % 4], 0), 0.2, 1800 * v), t0 + (i * beat) / 4, { gain: 0.15 * v, pan: Math.sin(i) * 0.6, room: 0.3 });
      if (v > 0.5) for (const [q, g] of [[0, 1], [1.5, 0.55], [2, 0.8], [3.5, 0.6], ...(v > 0.8 ? [[2.75, 0.5], [3.75, 0.55]] : [])]) m.add(kick(1.25), t0 + q * beat, { gain: 0.75 * g * v, room: 0.35 });
      if (v > 0.65) for (const q of [1, 3]) m.add(snare(b * 4 + q), t0 + q * beat, { gain: 0.32 * v, room: 0.4 });
      motif.forEach(([n, on], i) => { if (on && v > 0.3 && (b + i) % 2 === 0) m.add(bell(deg(d + n, 1)), t0 + (i * beat) / 2, { gain: 0.1 + 0.08 * v, pan: Math.sin(i * 2) * 0.5, room: 0.6 }); });
    } else {
      m.add(pad(chord(d), bar * 1.1), t0, { gain: 0.2 * Math.min(1, v * 1.4), room: 0.4 });
      for (const [q, g] of [[0, 1], [1.75, 0.5], [2.5, 0.7]]) for (const [i, n] of [...chord(d), deg(d + 6)].entries()) m.add(bell(n + (i === 0 ? 12 : 0), 1.1), t0 + q * beat + i * 0.012, { gain: 0.085 * g * (0.5 + v), pan: (i - 1.5) * 0.25, room: 0.35 });
      if (v > 0.3) for (const [q, o] of [[0, 0], [1.5, 0], [2, 0], [3.25, 7]]) m.add(pluck(deg(d, -2) + o, 0.45, 500), t0 + q * beat, { gain: 0.42 * v, room: 0.05 });
      if (v > 0.4) { for (const q of [0, 2.5]) m.add(kick(1), t0 + q * beat, { gain: 0.5 * v, room: 0.05 }); for (const q of [1, 3]) m.add(snare(b * 8 + q), t0 + q * beat, { gain: 0.2 * v, room: 0.2 }); }
      if (v > 0.55) for (let i = 0; i < 8; i++) m.add(hat(b * 9 + i, i === 7 ? 1 : 0), t0 + (i + (i % 2 ? 0.12 : 0)) * beat / 2, { gain: (i % 2 ? 0.1 : 0.16) * v, pan: 0.25, room: 0.1 });
      motif.forEach(([n, on], i) => { if (on && v > 0.5 && b % 4 > 1) m.add(pluck(deg(d + n, 1), 0.4, 1500), t0 + (i * beat) / 2, { gain: 0.1 * v, pan: -0.3, room: 0.5 }); });
    }
  }
  for (const h of hits) m.add(fx.boom(2, 40), h, { gain: 0.5, room: 0.5 });
  return m.gain((t) => clamp(I(t) * 4) * clamp((dur - t) / 0.4)).reverb({ time: style === "cinematic" ? 2.6 : 1.5 });
}

/** Writes 16-bit stereo and returns the peak before it was limited. */
export function save(file, L, R = L, { peak = 0.94 } = {}) {
  let top = 1e-9; for (let i = 0; i < L.length; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]));
  const g = top > peak ? peak / top : 1, b = Buffer.alloc(44 + L.length * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; i++) { b.writeInt16LE(Math.round(clamp(L[i] * g, -1, 1) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(clamp(R[i] * g, -1, 1) * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b); return top;
}
export { clamp, lerp, track };
