// Small, dependency-free helpers. Everything is a pure function of its input, so any frame can be drawn on its own.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const rad = (deg) => (deg * Math.PI) / 180;

export const ease = {
  linear: (k) => k,
  smooth: (k) => k * k * (3 - 2 * k),
  in: (k) => k * k * k,
  out: (k) => 1 - (1 - k) ** 3,
  snap: (k) => 1 - (1 - k) ** 5,
  back: (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,
};

/** Seeded random generator: the same seed always gives the same film. */
export function rng(seed = 1) {
  let s = (typeof seed === "string" ? [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) : seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth one-dimensional noise between -1 and 1. */
export function wobble(t, seed = 0) {
  return (Math.sin(t * 1.7 + seed * 12.9) + Math.sin(t * 2.9 + seed * 4.1) * 0.6 + Math.sin(t * 5.3 + seed * 7.7) * 0.3) / 1.9;
}

const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k));

/** Value of a key list [[time, value, ease?], ...] at time t. A plain value is returned unchanged. */
export function track(keys, t, fallback = 0) {
  if (keys === undefined || keys === null) return fallback;
  if (!Array.isArray(keys) || !Array.isArray(keys[0])) return keys;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, how = "smooth"] = keys[i];
    if (t < t1) {
      const [t0, v0] = keys[i - 1];
      return mix(v0, v1, ease[how]((t - t0) / (t1 - t0)));
    }
  }
  return keys.at(-1)[1];
}

/**
 * Slow motion. `speed` is [[time, rate], ...]; the rate changes in a straight line between keys.
 * Returns the action time that has passed after `t` seconds of film.
 */
export function actionTime(speed, t) {
  if (!speed) return t;
  let sum = 0;
  let [t0, r0] = speed[0];
  if (t <= t0) return t * r0;
  sum = t0 * r0;
  for (let i = 1; i < speed.length; i++) {
    const [t1, r1] = speed[i];
    const end = Math.min(t, t1);
    const rEnd = t1 === t0 ? r1 : lerp(r0, r1, (end - t0) / (t1 - t0));
    sum += ((r0 + rEnd) / 2) * (end - t0);
    if (t <= t1) return sum;
    [t0, r0] = [t1, r1];
  }
  return sum + (t - t0) * r0;
}
