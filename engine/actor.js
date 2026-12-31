import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rad, rng, lerp } from "./math.js";
import { poseAt } from "./poses.js";
import { surface, shadeMaterial } from "./materials.js";
import { Face } from "./face.js";

/** Body proportions as parts of the total height. */
const BUILDS = {
  small: { leg: 0.27, torso: 0.29, head: 0.4, tw: 0.37, td: 0.23, arm: 0.29, aw: 0.115, lw: 0.16, hw: 0.47 },
  standard: { leg: 0.34, torso: 0.33, head: 0.29, tw: 0.36, td: 0.21, arm: 0.36, aw: 0.12, lw: 0.155, hw: 0.33 },
  broad: { leg: 0.3, torso: 0.38, head: 0.26, tw: 0.5, td: 0.28, arm: 0.4, aw: 0.165, lw: 0.2, hw: 0.31 },
  giant: { leg: 0.27, torso: 0.43, head: 0.21, tw: 0.62, td: 0.4, arm: 0.54, aw: 0.21, lw: 0.23, hw: 0.27 },
};

const boxes = new Map();
function box(w, h, d, r = 0.18) {
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join();
  if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * r));
  return boxes.get(key);
}

/** One performer: skeleton, clothes and face, driven by poses. The origin is on the ground between the feet, facing +z. */
export class Actor {
  constructor(name, spec) {
    this.name = name;
    this.spec = spec;
    const H = (this.height = spec.height ?? 1.8);
    const kind = (this.kind = spec.kind ?? "hero");
    const b = Object.fromEntries(Object.entries(BUILDS[spec.build ?? (kind === "golem" ? "giant" : "standard")]).map(([k, v]) => [k, v * H]));
    this.b = b;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.J = {};
    this.meshes = [];
    this.swing = [];
    const joint = (id, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return (this.J[id] = g); };
    joint("hips", this.body, 0, b.leg, 0);
    joint("spine", this.J.hips, 0, 0, 0);
    joint("neck", this.J.spine, 0, b.torso, 0);
    for (const [k, s] of [["L", 1], ["R", -1]]) {
      joint("arm" + k, this.J.spine, s * (b.tw / 2 + b.aw / 2 + 0.004 * H), b.torso - b.aw * 0.55, 0);
      joint("fore" + k, this.J["arm" + k], 0, -b.arm / 2, 0);
      joint("hand" + k, this.J["fore" + k], 0, -b.arm / 2 + b.aw * 0.4, 0);
      joint("leg" + k, this.J.hips, s * b.lw * 0.62, 0, 0);
      joint("shin" + k, this.J["leg" + k], 0, -b.leg / 2, 0);
      const sole = joint("sole" + k, this.J["shin" + k], 0, -b.leg / 2, 0);
      sole.userData.reach = [-b.lw * 0.5, b.lw * 0.72];
    }
    ({ hero: () => this.dress(), golem: () => this.rocks(), shade: () => this.dress(true) })[kind]();
    this.root.traverse((o) => { if (o.isMesh && !o.userData.keep) { o.castShadow = kind !== "shade"; o.receiveShadow = kind !== "shade"; this.meshes.push(o); } });
  }

  add(joint, geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    this.J[joint].add(m);
    return m;
  }

  dress(asShade = false) {
    const s = this.spec, b = this.b, H = this.height;
    const shade = asShade ? (this.shade = shadeMaterial(s.color, { fade: H * 0.16 })) : null;
    const mat = (o) => shade ?? surface(o);
    const skin = mat({ color: s.skin ?? "#e2a877", rough: 0.5, grain: 0.05, bump: 0.05, coat: 0.25 });
    const top = mat({ color: s.top ?? "#3c5f8a", rough: 0.88, grain: 0.14, bump: 0.3, scale: 22 / H });
    const trim = mat({ color: s.trim ?? "#d9b25a", rough: 0.42, metal: 0.55, grain: 0.1, bump: 0.12 });
    const legs = mat({ color: s.legs ?? "#33302e", rough: 0.9, grain: 0.14, bump: 0.3, scale: 22 / H });
    const boot = mat({ color: s.boots ?? "#3b2517", rough: 0.6, grain: 0.2, bump: 0.25, coat: 0.2 });
    const hair = mat({ color: s.hairColor ?? "#2c1a12", rough: 0.6, grain: 0.25, bump: 0.4, scale: 18 / H });
    const metal = mat({ color: s.metal ?? "#8d95a3", rough: 0.34, metal: 0.85, grain: 0.16, bump: 0.16 });

    this.add("spine", box(b.tw, b.torso, b.td), top, 0, b.torso / 2);
    this.add("spine", box(b.tw * 1.05, b.torso * 0.13, b.td * 1.1, 0.25), boot, 0, b.torso * 0.13);
    this.add("spine", box(b.torso * 0.17, b.torso * 0.17, b.td * 0.12, 0.25), trim, 0, b.torso * 0.13, b.td * 0.56);
    this.add("spine", box(b.tw * 0.62, b.torso * 0.12, b.td * 1.06, 0.3), trim, 0, b.torso * 0.96);
    if (s.tabard) {
      const cloth = mat({ color: s.tabard, rough: 0.92, grain: 0.14, bump: 0.3, scale: 24 / H });
      this.add("spine", box(b.tw * 0.56, b.torso * 0.86, b.td * 0.08, 0.3), cloth, 0, b.torso * 0.5, b.td * 0.53);
      const flap = this.add("hips", box(b.tw * 0.52, b.leg * 0.62, b.td * 0.07, 0.3), cloth, 0, -b.leg * 0.26, b.td * 0.5);
      this.swing.push({ o: flap, amp: 5, seed: 3 });
    }
    this.add("hips", box(b.tw * 0.96, b.leg * 0.24, b.td * 0.98), legs, 0, -b.leg * 0.02);

    for (const [k, sgn] of [["L", 1], ["R", -1]]) {
      this.add("arm" + k, box(b.aw, b.arm * 0.56, b.aw), top, 0, -b.arm * 0.2);
      this.add("fore" + k, box(b.aw * 0.92, b.arm * 0.36, b.aw * 0.92), s.sleeves === "short" ? skin : top, 0, -b.arm * 0.14);
      this.add("fore" + k, box(b.aw * 1.1, b.arm * 0.12, b.aw * 1.1, 0.25), trim, 0, -b.arm * 0.31);
      this.add("hand" + k, box(b.aw * 0.98, b.aw * 0.98, b.aw * 0.98, 0.28), s.gloves ? mat({ color: s.gloves, rough: 0.7 }) : skin, 0, -b.aw * 0.1);
      this.add("leg" + k, box(b.lw, b.leg * 0.56, b.lw), legs, 0, -b.leg * 0.25);
      this.add("shin" + k, box(b.lw * 0.98, b.leg * 0.5, b.lw * 0.98), boot, 0, -b.leg * 0.25);
      this.add("shin" + k, box(b.lw * 1.06, b.leg * 0.17, b.lw * 1.45, 0.3), boot, 0, -b.leg * 0.415, b.lw * 0.16);
      if (s.pads) this.add("arm" + k, box(b.aw * 1.55, b.aw * 0.8, b.aw * 1.6, 0.35), metal, sgn * b.aw * 0.12, b.aw * 0.25);
    }

    // head
    const hw = b.hw, hh = b.head * 0.9, hd = hw * 0.9, cy = hh / 2 + b.head * 0.05;
    this.headCenter = cy;
    this.add("neck", box(hw * 0.4, b.head * 0.2, hw * 0.4), skin, 0, 0);
    this.add("neck", box(hw, hh, hd, 0.2), skin, 0, cy);
    this.face = new Face({ iris: s.eyes ?? (asShade ? s.glow ?? "#ffffff" : "#3a2415"), brow: s.brows ?? s.hairColor ?? "#2c1a12", w: hw * 0.98, h: hw * 0.98, glow: asShade });
    this.face.mesh.position.set(0, cy - hh * 0.03, hd / 2 + 0.002 * H);
    this.J.neck.add(this.face.mesh);
    if (!asShade && s.ears !== false) for (const sg of [1, -1]) this.add("neck", box(hw * 0.1, hh * 0.24, hd * 0.2, 0.4), skin, sg * hw * 0.52, cy - hh * 0.04);
    this.hairdo(s.hair ?? "short", hair, hw, hh, hd, cy);
    this.headwear(s.hat, { metal, trim, boot, mat }, hw, hh, hd, cy);

    if (s.cape) this.cloth(mat({ color: s.cape, rough: 0.92, grain: 0.14, bump: 0.3, scale: 20 / H }), b.tw * 1.04, b.torso + b.leg * 0.72);
    if (s.scarf) {
      const c = mat({ color: s.scarf, rough: 0.95, grain: 0.18, bump: 0.45, scale: 26 / H });
      this.add("spine", box(b.tw * 0.8, b.torso * 0.2, b.td * 1.3, 0.45), c, 0, b.torso * 1.0);
      let parent = this.J.spine, y = b.torso * 0.98, z = -b.td * 0.62;
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group(); g.position.set(i ? 0 : b.tw * 0.24, y, z); parent.add(g);
        const m = new THREE.Mesh(box(b.tw * 0.24, b.torso * 0.3, b.td * 0.12, 0.4), c); m.position.y = -b.torso * 0.14; g.add(m);
        this.swing.push({ o: g, amp: 15, seed: 5 + i * 0.35, base: i ? 6 : 34 });
        parent = g; y = -b.torso * 0.28; z = 0;
      }
    }
    if (s.prop) this.hold(s.prop, { metal, trim, boot, mat });
  }

  hairdo(style, mat, w, h, d, cy) {
    if (style === "none") return;
    const top = cy + h / 2, r = rng(this.name);
    if (this.spec.hat) { this.add("neck", box(w * 1.05, h * 0.5, d * 0.4, 0.3), mat, 0, cy, -d * 0.35); return; } // a hat covers the rest
    this.add("neck", box(w * 1.07, h * 0.3, d * 1.08, 0.35), mat, 0, top - h * 0.07, -d * 0.02);
    this.add("neck", box(w * 1.06, h * 0.72, d * 0.42, 0.3), mat, 0, cy + h * 0.1, -d * 0.36);
    if (style === "short") for (const s of [-1, 0, 1]) this.add("neck", box(w * 0.34, h * 0.16, d * 0.16, 0.4), mat, s * w * 0.31, top - h * 0.16, d * 0.5).rotation.z = s * 0.2 + 0.1;
    if (style === "spiky") for (let i = 0; i < 11; i++) {
      const m = this.add("neck", box(w * 0.26, h * 0.42, w * 0.22, 0.4), mat, (r() - 0.5) * w * 0.9, top + h * 0.08, (r() - 0.55) * d * 0.95);
      m.rotation.set((r() - 0.5) * 0.9 - 0.2, r() * 3, -m.position.x / w * 1.3);
    }
    if (style === "bun") this.add("neck", box(w * 0.46, h * 0.4, w * 0.46, 0.45), mat, 0, top + h * 0.1, -d * 0.24);
    if (style === "long") this.add("neck", box(w * 1.04, h * 1.25, d * 0.26, 0.4), mat, 0, cy - h * 0.38, -d * 0.52);
  }

  headwear(hat, { metal, trim, boot, mat }, w, h, d, cy) {
    if (!hat) return;
    const top = cy + h / 2, g = (this.hat = new THREE.Group());
    g.position.set(0, top - h * 0.2, 0);
    this.J.neck.add(g);
    const put = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    if (hat === "kettle") {
      put(new THREE.CylinderGeometry(w * 0.44, w * 0.64, h * 0.36, 20), metal, 0, h * 0.2, 0);
      put(new THREE.SphereGeometry(w * 0.44, 20, 10, 0, 7, 0, Math.PI / 2), metal, 0, h * 0.36, 0).scale.y = 0.55;
      put(new THREE.CylinderGeometry(w * 0.92, w * 0.98, h * 0.07, 28), metal, 0, h * 0.02, 0);
      put(new THREE.TorusGeometry(w * 0.635, w * 0.035, 8, 28), trim, 0, h * 0.07, 0).rotation.x = Math.PI / 2;
    } else if (hat === "helm") {
      put(box(w * 1.16, h * 0.46, d * 1.18, 0.35), metal, 0, h * 0.2, -d * 0.02);
      put(box(w * 1.18, h * 0.86, d * 0.6, 0.25), metal, 0, -h * 0.16, -d * 0.34);
      put(box(w * 0.16, h * 0.34, d * 0.1, 0.3), trim, 0, h * 0.02, d * 0.58);
      put(box(w * 0.16, h * 0.26, d * 1.3, 0.4), trim, 0, h * 0.46, -d * 0.02);
    } else if (hat === "hood") {
      const c = mat({ color: this.spec.cape ?? "#444444", rough: 0.95, grain: 0.18, bump: 0.4 });
      put(box(w * 1.2, h * 0.5, d * 1.16, 0.45), c, 0, h * 0.14, -d * 0.06);
      put(box(w * 1.2, h * 1.05, d * 0.5, 0.4), c, 0, -h * 0.24, -d * 0.4);
      for (const s of [-1, 1]) put(box(w * 0.14, h * 0.9, d * 0.9, 0.45), c, s * w * 0.55, -h * 0.24, -d * 0.02);
    } else if (hat === "crown") {
      put(new THREE.CylinderGeometry(w * 0.56, w * 0.52, h * 0.2, 8, 1, true), trim, 0, h * 0.24, 0).material.side = THREE.DoubleSide;
      for (let i = 0; i < 8; i++) put(new THREE.ConeGeometry(w * 0.09, h * 0.26, 4), trim, Math.sin(i * Math.PI / 4) * w * 0.54, h * 0.44, Math.cos(i * Math.PI / 4) * w * 0.54);
    } else throw Error(`unknown hat "${hat}"`);
  }

  cloth(mat, w, len) {
    let parent = this.J.spine, y = this.b.torso * 0.96, z = -this.b.td * 0.6;
    const n = 6;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(); g.position.set(0, y, z); parent.add(g);
      const m = new THREE.Mesh(box(w * lerp(1, 1.35, i / n), (len / n) * 1.12, this.b.td * 0.09, 0.4), mat); m.position.y = -len / n / 2; g.add(m);
      this.swing.push({ o: g, amp: 4 + i * 1.6, seed: i * 0.5, base: i ? 3 : 9 });
      parent = g; y = -len / n; z = 0;
    }
  }

  hold(prop, { metal, trim, boot, mat }) {
    const H = this.height, hand = this.J["hand" + (prop.hand ?? "R")], g = (this.prop = new THREE.Group());
    hand.add(g);
    const put = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    const wood = mat({ color: "#7a5230", rough: 0.8, grain: 0.3, bump: 0.3 });
    if (prop.type === "spear") {
      put(new THREE.CylinderGeometry(H * 0.014, H * 0.014, H * 1.25, 8), wood, 0, H * 0.18, 0);
      put(new THREE.ConeGeometry(H * 0.045, H * 0.16, 4), metal, 0, H * 0.88, 0).scale.z = 0.4;
      put(new THREE.CylinderGeometry(H * 0.026, H * 0.026, H * 0.05, 8), trim, 0, H * 0.79, 0);
      this.level = g; // stays upright while the arm moves
    } else if (prop.type === "lantern") {
      put(new THREE.TorusGeometry(H * 0.03, H * 0.007, 6, 16), metal, 0, -H * 0.05, 0);
      put(box(H * 0.12, H * 0.02, H * 0.12, 0.3), metal, 0, -H * 0.085, 0);
      put(box(H * 0.12, H * 0.025, H * 0.12, 0.3), metal, 0, -H * 0.235, 0);
      for (const x of [-1, 1]) for (const z of [-1, 1]) put(box(H * 0.014, H * 0.14, H * 0.014, 0.3), metal, x * H * 0.05, -H * 0.16, z * H * 0.05);
      const f = put(box(H * 0.07, H * 0.11, H * 0.07, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(prop.color ?? "#ffb45a").multiplyScalar(5) }), 0, -H * 0.16, 0);
      f.userData.keep = true;
      this.lamp = new THREE.PointLight(prop.color ?? "#ffb45a", 1.5 * H * H, H * 9, 1.6); this.lamp.position.set(0, -H * 0.12, H * 0.22); g.add(this.lamp);
      this.level = g;
    } else if (prop.type === "sword") {
      put(box(H * 0.035, H * 0.62, H * 0.014, 0.3), metal, 0, H * 0.42, 0);
      put(box(H * 0.16, H * 0.03, H * 0.035, 0.3), trim, 0, H * 0.1, 0);
      g.rotation.x = Math.PI / 2;
    } else if (prop.type === "shield") {
      put(new THREE.CylinderGeometry(H * 0.2, H * 0.2, H * 0.03, 24), metal, 0, 0, 0).rotation.x = Math.PI / 2;
      put(new THREE.SphereGeometry(H * 0.05, 12, 8), trim, 0, 0, H * 0.02);
      g.position.z = this.b.aw * 0.8;
    } else throw Error(`unknown prop "${prop.type}"`);
  }

  rocks() {
    const s = this.spec, b = this.b, H = this.height, r = rng(this.name + H);
    const mat = (this.heat = surface({ color: s.color ?? "#4a4340", rough: 0.95, grain: 0.5, bump: 0.9, scale: 9 / H, heat: s.heat ?? "#ff5a1f" }));
    const rock = (joint, w, h, d, x, y, z, detail = 1) => {
      const g = new THREE.IcosahedronGeometry(0.62, detail).toNonIndexed(), p = g.attributes.position, seed = r() * 99;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + Math.sin(X * 7 + seed) * 0.09 + Math.sin(Y * 9 + seed * 2) * 0.09 + Math.sin(Z * 8 + seed * 3) * 0.09;
        // pull the ball towards a box: blocky, but broken
        const sq = (v) => Math.sign(v) * Math.min(0.5, Math.abs(v) * 1.28 * n);
        p.setXYZ(i, sq(X) * w, sq(Y) * h, sq(Z) * d);
      }
      g.computeVertexNormals();
      const m = this.add(joint, g, mat, x, y, z); m.rotation.y = (r() - 0.5) * 0.25; m.rotation.z = (r() - 0.5) * 0.12; return m;
    };
    rock("spine", b.tw * 1.12, b.torso * 0.72, b.td * 1.2, 0, b.torso * 0.68, 0, 2);
    rock("spine", b.tw * 0.72, b.torso * 0.5, b.td * 0.95, 0, b.torso * 0.22, 0);
    rock("spine", b.tw * 0.6, b.torso * 0.5, b.td * 0.8, 0, b.torso * 0.86, -b.td * 0.42);
    rock("hips", b.tw * 0.66, b.leg * 0.4, b.td * 0.9, 0, 0, 0);
    for (const [k, sg] of [["L", 1], ["R", -1]]) {
      rock("arm" + k, b.aw * 1.75, b.aw * 1.5, b.aw * 1.75, sg * b.aw * 0.1, b.aw * 0.18, 0);
      rock("arm" + k, b.aw, b.arm * 0.5, b.aw, 0, -b.arm * 0.26, 0);
      rock("fore" + k, b.aw * 1.4, b.arm * 0.46, b.aw * 1.4, 0, -b.arm * 0.16, 0);
      rock("hand" + k, b.aw * 1.55, b.aw * 1.25, b.aw * 1.55, 0, -b.aw * 0.35, 0);
      for (let i = 0; i < 3; i++) rock("hand" + k, b.aw * 0.42, b.aw * 0.8, b.aw * 0.42, (i - 1) * b.aw * 0.5, -b.aw * 1.05, b.aw * 0.35);
      rock("leg" + k, b.lw * 1.15, b.leg * 0.62, b.lw * 1.15, 0, -b.leg * 0.24, 0);
      rock("shin" + k, b.lw * 1.35, b.leg * 0.56, b.lw * 1.45, 0, -b.leg * 0.24, b.lw * 0.1);
    }
    for (let i = 0; i < 7; i++) {
      const g = new THREE.ConeGeometry(b.aw * (0.28 + r() * 0.2), b.aw * (1.1 + r() * 0.9), 5), m = this.add("spine", g, mat, (r() - 0.5) * b.tw * 0.95, b.torso * (0.92 + r() * 0.12), -b.td * (0.25 + r() * 0.4));
      m.rotation.set(-0.5 - r() * 0.6, r() * 3, -m.position.x / b.tw);
    }
    const w = b.hw, h = b.head;
    this.headCenter = h * 0.42;
    rock("neck", w * 1.1, h * 0.72, w * 1.05, 0, h * 0.52, w * 0.12, 2);
    rock("neck", w * 1.25, h * 0.26, w * 0.7, 0, h * 0.78, w * 0.42);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, h * 0.3, w * 0.1); this.J.neck.add(this.jaw);
    const jaw = rock("neck", w * 1.0, h * 0.3, w * 0.95, 0, 0, 0); this.jaw.add(jaw); jaw.position.set(0, -h * 0.06, w * 0.22);
    const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.heat ?? "#ff5a1f").multiplyScalar(7) });
    const mouth = new THREE.Mesh(box(w * 0.72, h * 0.12, w * 0.5, 0.3), hot); mouth.position.set(0, h * 0.33, w * 0.4); mouth.userData.keep = true; this.J.neck.add(mouth);
    for (const sg of [-1, 1]) {
      const e = new THREE.Mesh(box(w * 0.22, h * 0.09, w * 0.1, 0.4), hot); e.position.set(sg * w * 0.27, h * 0.61, w * 0.68); e.rotation.z = sg * 0.32; e.userData.keep = true; this.J.neck.add(e);
      const horn = this.add("neck", new THREE.ConeGeometry(w * 0.13, h * 0.95, 6), mat, sg * w * 0.56, h * 1.0, -w * 0.02); horn.rotation.z = -sg * 0.55;
    }
    this.hot = hot;
  }

  /** Puts the performer in place for one moment. `at` converts film time to action time. */
  update({ t, action, at, pose, place, face, talk, look, blink, scale = 1, wind = 0.4 }) {
    const [x, z, deg = 0, y = 0] = place;
    this.root.position.set(x, y, z);
    this.root.rotation.y = rad(deg);
    this.root.scale.setScalar(scale);
    const v = poseAt(pose, t, at), J = this.J;
    J.spine.rotation.set(rad(v[0]), rad(v[1]), rad(v[2]));
    J.neck.rotation.set(rad(v[3] + (look?.[1] ?? 0)), rad(v[4] + (look?.[0] ?? 0)), rad(v[5]));
    J.armL.rotation.set(rad(-v[6]), 0, rad(v[7])); J.foreL.rotation.x = rad(-v[8]);
    J.armR.rotation.set(rad(-v[9]), 0, rad(-v[10])); J.foreR.rotation.x = rad(-v[11]);
    J.legL.rotation.set(rad(-v[12]), 0, rad(v[13])); J.shinL.rotation.x = rad(v[14]);
    J.legR.rotation.set(rad(-v[15]), 0, rad(-v[16])); J.shinR.rotation.x = rad(v[17]);
    this.body.rotation.x = rad(v[18]);
    this.body.position.y = 0;
    this.root.updateMatrixWorld(true);
    // stand on the lowest foot, so nobody floats or sinks
    let low = Infinity;
    const p = new THREE.Vector3();
    for (const k of ["soleL", "soleR"]) for (const dz of J[k].userData.reach) low = Math.min(low, this.root.worldToLocal(J[k].localToWorld(p.set(0, 0, dz))).y);
    this.body.position.y = -low + v[19] * this.height;
    for (const w of this.swing) w.o.rotation.x = rad((w.base ?? 0) + Math.sin(action * 2.6 - w.seed * 2.2) * w.amp * (0.4 + wind) + wind * w.amp * 0.8 + Math.max(0, v[0]) * (w.base ? 0.4 : -0.3));
    if (this.level) { this.root.updateMatrixWorld(true); const q = new THREE.Quaternion(); this.level.parent.getWorldQuaternion(q).invert(); this.level.quaternion.copy(q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(deg)))); }
    if (this.face) this.face.draw(face, { talk, blink, look: look ? [look[0] / 60, look[1] / 60] : [0, 0] });
    if (this.jaw) this.jaw.rotation.x = 0.06 + talk * 0.5;
    if (this.heat) this.heat.userData.uniforms.uTime.value = action;
    if (this.shade) this.shade.uniforms.uTime.value = action;
    this.root.updateMatrixWorld(true);
  }

  /** World position of a named point: "head", "chest", "feet", "handL", "handR" or "top". */
  point(name = "chest", out = new THREE.Vector3()) {
    const b = this.b;
    if (name === "head") return this.J.neck.localToWorld(out.set(0, this.headCenter, 0));
    if (name === "chest") return this.J.spine.localToWorld(out.set(0, b.torso * 0.6, 0));
    if (name === "top") return this.J.neck.localToWorld(out.set(0, b.head * 1.2, 0));
    if (name === "feet") return this.root.localToWorld(out.set(0, 0, 0));
    if (this.J[name]) return this.J[name].getWorldPosition(out);
    throw Error(`unknown body point "${name}"`);
  }
}
