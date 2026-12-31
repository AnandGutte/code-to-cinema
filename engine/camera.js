import * as THREE from "three";
import { rad, lerp, ease, wobble, clamp } from "./math.js";

/** How much of the subject fills the picture, as a multiple of the subject's height. */
export const sizes = { extreme: 0.3, close: 0.52, medium: 0.9, cowboy: 1.25, full: 1.6, wide: 2.9, vast: 5.5 };
const AIM = { extreme: "head", close: "head", medium: "chest", cowboy: "chest" };

/**
 * A camera key says what to look at and how, not where the camera stands:
 *   { t, on: "hero", size: "close", yaw: 20, pitch: -8, side: 0, up: 0, roll: 0, lens: 35 }
 * yaw 0 is in front of the subject, 90 its left side, 180 behind. pitch < 0 looks up from below.
 * `wide: { … }` replaces single values in wide and square films, for example { wide: { size: 1.2 } }.
 * The distance follows from size, lens and picture format, so one film works upright and wide.
 */
export function solveCamera(raw, { actors, facing, aspect }) {
  const key = aspect >= 1 && raw.wide ? { ...raw, ...raw.wide } : raw;
  const size = typeof key.size === "number" ? key.size : sizes[key.size ?? "medium"];
  if (!size) throw Error(`unknown shot size "${key.size}"`);
  let target = new THREE.Vector3(), height = key.height ?? 2, base = 0;
  if (Array.isArray(key.on)) target.set(...key.on);
  else {
    const list = key.on.split("+").map((s) => { const [n, p] = s.trim().split("."); if (!actors[n]) throw Error(`camera looks at unknown actor "${n}"`); return [actors[n], p]; });
    for (const [a, p] of list) {
      const point = p ?? AIM[key.size] ?? (size < 0.75 ? "head" : size < 1.4 ? "chest" : null);
      const v = point ? a.point(point) : a.point("feet").add(new THREE.Vector3(0, a.height * a.root.scale.x * 0.5, 0));
      target.addScaledVector(v, 1 / list.length);
    }
    height = key.height ?? Math.max(...list.map(([a]) => a.height * a.root.scale.x));
    base = key.world ? 0 : facing[list[0][0].name] ?? 0;
  }
  const fov = 2 * Math.atan(12 / (key.lens ?? 35)); // full frame, 24 mm high
  const frame = size * height * (aspect < 1 ? 1.6 : 1.2);
  const dist = frame / 2 / Math.tan(fov / 2);
  const yaw = rad(base + (key.yaw ?? 0)), pitch = rad(key.pitch ?? 0);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  target.addScaledVector(right, (key.side ?? 0) * frame * aspect).add(new THREE.Vector3(0, (key.up ?? 0) * frame, 0));
  const pos = target.clone().addScaledVector(dir, dist);
  return { pos, target, fov: (fov * 180) / Math.PI, roll: key.roll ?? 0, dist };
}

export function placeCamera(camera, keys, t, ctx, { shake = 0, handheld = 0.35 } = {}) {
  const list = Array.isArray(keys) ? keys : [keys];
  let i = 0;
  while (i < list.length - 1 && t >= (list[i + 1].t ?? 0)) i++;
  const a = solveCamera(list[i], ctx), b = list[i + 1] ? solveCamera(list[i + 1], ctx) : a;
  const t0 = list[i].t ?? 0, t1 = list[i + 1]?.t ?? t0 + 1;
  const k = ease[list[i + 1]?.ease ?? "smooth"](clamp((t - t0) / (t1 - t0)));
  const pos = a.pos.lerp(b.pos, k), target = a.target.lerp(b.target, k), dist = lerp(a.dist, b.dist, k), T = ctx.film, S = ctx.steady ?? T; // shake holds still within one picture, otherwise motion blur turns it into stripes
  const h = handheld * 0.006 * dist;
  pos.y = Math.max(0.12, pos.y);
  pos.add(new THREE.Vector3(wobble(T * 0.8, 1), wobble(T * 0.9, 2), wobble(T * 0.7, 3)).multiplyScalar(h));
  target.add(new THREE.Vector3(wobble(S * 9, 4), wobble(S * 11, 5), 0).multiplyScalar(shake * 0.045 * dist));
  camera.position.copy(pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  camera.rotateZ(rad(lerp(a.roll, b.roll, k) + wobble(S * 13, 6) * shake * 1.6));
  camera.fov = lerp(a.fov, b.fov, k);
  camera.aspect = ctx.aspect;
  camera.near = Math.max(0.03, dist * 0.02);
  camera.far = 900;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return { target, dist, fov: camera.fov };
}
