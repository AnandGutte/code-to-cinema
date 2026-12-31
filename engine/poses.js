// Poses in degrees. Each pose is a function of action time, so cycles (breathing, running) live here too.
// arm: [forward, outward, elbow bend]   leg: [forward, outward, knee bend]
const s = Math.sin;
const P = (o) => ({ lean: 0, twist: 0, tilt: 0, nod: 0, turn: 0, cock: 0, L: [4, 6, 12], R: [4, 6, 12], l: [0, 3, 2], r: [0, 3, 2], pitch: 0, lift: 0, ...o });

export const poses = {
  idle: (t) => P({ lean: 1 + s(t * 2) * 0.9, nod: s(t * 2 + 0.6) * 1.2, L: [4 + s(t * 2) * 2, 8, 14], R: [4 - s(t * 2) * 2, 8, 14] }),
  attention: (t) => P({ lean: -2 + s(t * 2) * 0.4, L: [0, 4, 4], R: [0, 4, 4], l: [0, 1, 0], r: [0, 1, 0] }),
  guard: (t) => P({ lean: -1 + s(t * 1.8) * 0.6, L: [0, 6, 6], R: [42, 14, 62], l: [0, 6, 0], r: [0, 6, 0] }),
  proud: (t) => P({ lean: -7, nod: -6, twist: s(t) * 2, L: [-14, 38, 92], R: [-14, 38, 92], l: [4, 9, 2], r: [-4, 9, 2] }),
  crossed: (t) => P({ lean: -4 + s(t * 1.6) * 0.7, nod: 3, L: [56, -20, 96], R: [50, -16, 100], l: [2, 8, 2], r: [-2, 8, 2] }),
  look_up: (t) => P({ lean: -7, nod: -24 + s(t * 2), L: [2, 8, 10], R: [2, 8, 10] }),
  look_back: (t) => P({ twist: 24, turn: 52, lean: 2 + s(t * 2), L: [8, 8, 16], R: [-6, 10, 16] }),
  point: (t) => P({ lean: 6, twist: 14, R: [92 + s(t * 3), 4, 4], L: [-10, 14, 24], l: [14, 5, 8], r: [-14, 5, 6] }),
  one_finger: (t) => P({ lean: 1, nod: -4 + s(t * 2), R: [100, 2, 34], L: [2, 6, 8], l: [2, 4, 0], r: [-2, 4, 0] }),
  open_hand: (t) => P({ lean: -2, nod: -3, R: [98 + s(t * 2), 10, 2], L: [-6, 16, 12], l: [8, 7, 6], r: [-10, 7, 8] }),
  walk: (t) => { const w = t * 7.5, a = s(w); return P({ lean: 4, twist: a * 6, L: [-a * 30, 6, 18], R: [a * 30, 6, 18], l: [a * 30, 2, 8 + Math.max(0, -s(w + 1)) * 40], r: [-a * 30, 2, 8 + Math.max(0, s(w + 1)) * 40] }); },
  stomp: (t) => { const w = t * 3.4, a = s(w); return P({ lean: 12, twist: a * 9, nod: -8, L: [-a * 26 + 10, 24, 34], R: [a * 26 + 10, 24, 34], l: [a * 26, 9, 14 + Math.max(0, -s(w + 1)) * 44], r: [-a * 26, 9, 14 + Math.max(0, s(w + 1)) * 44] }); },
  run: (t) => { const w = t * 13, a = s(w); return P({ lean: 22, twist: a * 12, nod: -14, L: [-a * 62, 8, 78], R: [a * 62, 8, 78], l: [a * 56 + 6, 2, 16 + Math.max(0, -s(w + 1)) * 86], r: [-a * 56 + 6, 2, 16 + Math.max(0, s(w + 1)) * 86], lift: Math.abs(s(w)) * 0.05 }); },
  panic: (t) => { const w = t * 15, a = s(w); return P({ lean: 8, turn: s(t * 9) * 16, nod: -12, L: [168 + a * 14, 26, 24], R: [168 - a * 14, 26, 24], l: [a * 54 + 6, 3, 18 + Math.max(0, -s(w + 1)) * 80], r: [-a * 54 + 6, 3, 18 + Math.max(0, s(w + 1)) * 80], lift: Math.abs(s(w)) * 0.05 }); },
  ready: (t) => P({ lean: 14, twist: -18, nod: -10, L: [58, 14, 76 + s(t * 3) * 3], R: [24, 24, 104], l: [30, 9, 38], r: [-24, 9, 24] }),
  wind_up: () => P({ lean: -10, twist: -46, turn: 34, L: [64, 10, 36], R: [-58, 40, 104], l: [26, 8, 22], r: [-22, 8, 30] }),
  punch: () => P({ lean: 24, twist: 48, turn: -38, L: [-36, 20, 92], R: [98, 2, 2], l: [44, 6, 50], r: [-40, 6, 6] }),
  overhead: () => P({ lean: -20, nod: -14, L: [176, 12, 30], R: [176, 12, 30], l: [16, 10, 18], r: [-16, 10, 18] }),
  slam: () => P({ lean: 46, nod: -30, L: [82, 6, 4], R: [82, 6, 4], l: [34, 12, 62], r: [-22, 12, 34] }),
  reach_down: (t) => P({ lean: 38 + s(t * 2), nod: -8, R: [86, 6, 8], L: [-20, 30, 34], l: [18, 12, 34], r: [-14, 12, 24] }),
  slash: () => P({ lean: 10, twist: 62, turn: -44, L: [-20, 40, 24], R: [84, -30, 8], l: [32, 8, 40], r: [-34, 8, 10] }),
  block: () => P({ lean: -6, L: [96, -14, 82], R: [96, -14, 82], l: [18, 9, 28], r: [-18, 9, 28] }),
  roar: (t) => P({ lean: -14, nod: -20 + s(t * 34) * 1.6, L: [22, 58, 48], R: [22, 58, 48], l: [10, 14, 20], r: [-10, 14, 20] }),
  stagger: (t) => P({ lean: -24, nod: 10, tilt: s(t * 5) * 4, L: [48, 44, 26], R: [30, 50, 30], l: [28, 6, 10], r: [-22, 8, 46] }),
  kneel: (t) => P({ lean: 12 + s(t * 2), nod: 12, L: [34, 6, 40], R: [22, 8, 30], l: [84, 6, 92], r: [-4, 4, 96] }),
  cower: (t) => P({ lean: 26, nod: 14 + s(t * 30), L: [128, -8, 104], R: [128, -8, 104], l: [46, 6, 92], r: [38, 6, 88] }),
  cheer: (t) => P({ lean: -5, L: [166 + s(t * 10) * 12, 14, 12], R: [166 - s(t * 10) * 12, 14, 12], lift: Math.abs(s(t * 8)) * 0.08 }),
  float: (t) => P({ lean: -4, nod: -4, L: [8, 34 + s(t * 1.6) * 3, 14], R: [8, 34 - s(t * 1.6) * 3, 14], l: [6, 4, 18], r: [-8, 4, 34], lift: 0.42 + s(t * 1.6) * 0.04 }),
  loom: (t) => P({ lean: 14 + s(t * 1.5) * 1.5, nod: 6, L: [26, 58 + s(t * 1.5) * 3, 46], R: [26, 58 - s(t * 1.5) * 3, 46], l: [6, 10, 10], r: [-6, 10, 10] }),
  smash: () => P({ lean: 20, twist: -16, turn: 12, nod: -4, L: [98, -4, 4], R: [-34, 34, 60], l: [-20, 12, 20], r: [26, 12, 34] }),
  shrug: (t) => P({ cock: 10, nod: 2 + s(t * 2), L: [30, 28, 92], R: [30, 28, 92] }),
};

const flat = (p) => [p.lean, p.twist, p.tilt, p.nod, p.turn, p.cock, ...p.L, ...p.R, ...p.l, ...p.r, p.pitch, p.lift];

/** Joint values for a list of pose keys [[film time, name, blend seconds?], ...]. `at` turns film time into action time. */
export function poseAt(keys, t, at) {
  let out = null;
  for (const [start, name, blend = 0.28] of keys) {
    if (t < start && out) break;
    if (!poses[name]) throw Error(`unknown pose "${name}"`);
    const v = flat(poses[name](at(t)));
    if (!out) { out = v; continue; }
    const k = blend ? Math.min(1, (at(t) - at(start)) / blend) : 1;
    // quick start, small overshoot: the body arrives with weight
    const e = k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 2.6);
    out = out.map((a, i) => a + (v[i] - a) * e);
  }
  return out;
}
