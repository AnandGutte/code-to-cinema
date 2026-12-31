import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rng, rad } from "./math.js";
import { surface, noiseGLSL } from "./materials.js";

/** Light and air. key/rim: [colour, strength]. sun: direction the light comes from. */
export const moods = {
  moonlit: { sky: ["#0a1230", "#2c3f78", "#5a6fae"], sun: [-0.45, 0.62, -0.65], disc: ["#dfe8ff", 0.055, 2.6], stars: 1, clouds: 0.5, key: ["#a9bfff", 2.1], rim: ["#8fb0ff", 3.2], fill: ["#33406e", "#141420", 0.85], fog: ["#24335f", 0.021], exposure: 1.12, tint: [0.96, 1.0, 1.08] },
  dawn: { sky: ["#39507f", "#e59a72", "#ffd6a0"], sun: [0.5, 0.3, -0.8], disc: ["#fff0cf", 0.07, 4], stars: 0, clouds: 0.7, key: ["#ffd2a0", 3.2], rim: ["#ffb27a", 3.4], fill: ["#8f9ccb", "#5b4334", 1.15], fog: ["#e2a583", 0.013], exposure: 1.0, tint: [1.04, 1.0, 0.95] },
  dusk: { sky: ["#251a48", "#a4476a", "#ff9a5c"], sun: [-0.6, 0.22, -0.75], disc: ["#ffd39a", 0.09, 4], stars: 0.35, clouds: 0.8, key: ["#ffad75", 2.9], rim: ["#ff8f6a", 3.8], fill: ["#6a5a9c", "#3a2630", 1.0], fog: ["#8a4a63", 0.016], exposure: 1.02, tint: [1.04, 0.98, 1.0] },
  day: { sky: ["#3c78c8", "#8fc0ea", "#e4f1f7"], sun: [0.55, 0.75, 0.4], disc: ["#ffffff", 0.05, 5], stars: 0, clouds: 0.6, key: ["#fff1d8", 3.4], rim: ["#dcecff", 1.8], fill: ["#a9c8ee", "#7d7460", 1.25], fog: ["#bcd6e8", 0.008], exposure: 0.92, tint: [1, 1, 1] },
  storm: { sky: ["#0c1118", "#2b3642", "#53616c"], sun: [0.3, 0.7, -0.5], disc: ["#000000", 0.0, 0], stars: 0, clouds: 1.4, key: ["#b4c6d8", 1.5], rim: ["#cfe4ff", 3.4], fill: ["#46535f", "#1b1d20", 0.95], fog: ["#3a4650", 0.034], exposure: 1.08, tint: [0.96, 1.0, 1.04] },
  ember: { sky: ["#12080c", "#4a1712", "#c2481c"], sun: [0.4, 0.35, -0.8], disc: ["#ff8a4a", 0.08, 3], stars: 0, clouds: 1.2, key: ["#ff9d6b", 1.9], rim: ["#ff6a32", 4.2], fill: ["#5a2a2a", "#2a100a", 0.9], fog: ["#54201a", 0.026], exposure: 1.06, tint: [1.05, 0.97, 0.94] },
};

export function makeSky(mood) {
  const m = moods[mood], u = { uTop: m.sky[0], uMid: m.sky[1], uLow: m.sky[2], uDisc: m.disc[0] };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: new THREE.Color(v) }])), uSun: { value: new THREE.Vector3(...m.sun).normalize() }, uSize: { value: m.disc[1] }, uGlow: { value: m.disc[2] }, uStars: { value: m.stars }, uClouds: { value: m.clouds }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `uniform vec3 uTop,uMid,uLow,uDisc,uSun;uniform float uSize,uGlow,uStars,uClouds,uTime;varying vec3 vD;${noiseGLSL}
      void main(){vec3 d=normalize(vD);float h=d.y;
        vec3 c=mix(uLow,uMid,smoothstep(-.02,.2,h));c=mix(c,uTop,smoothstep(.14,.75,h));
        float s=acos(clamp(dot(d,uSun),-1.,1.));
        c+=uDisc*(exp(-s*7.)*.22+exp(-s*2.4)*.1)*step(.001,uSize);
        vec2 q=d.xz/(abs(h)+.16);
        float cl=smoothstep(.5,.86,c2cFbm(vec3(q*1.5+uTime*.012,uTime*.02))+.06)*smoothstep(.0,.16,h)*uClouds;
        float disc=smoothstep(uSize,uSize*.93,s)*step(.001,uSize);
        vec3 g=floor(d*190.);float st=step(.9972,c2cHash(g))*smoothstep(.05,.4,h)*(.6+.4*sin(uTime*3.+c2cHash(g+4.)*40.));
        c+=vec3(.9,.95,1.)*st*uStars*(1.-clamp(cl,0.,1.));
        c=mix(c,uDisc*uGlow*(.86+.14*c2cFbm(d*24.)),disc);
        c=mix(c,mix(uMid,uDisc,.25)*(.55+exp(-s*3.)*1.6),clamp(cl*.75,0.,.9));
        gl_FragColor=vec4(c,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.userData.keep = true;
  return mesh;
}

const dummy = new THREE.Object3D();

/** Collects thousands of blocks and draws each kind in a single call. */
export class Builder {
  constructor(group, seed) { this.group = group; this.r = rng(seed); this.lists = new Map(); this.flames = []; this.seed = seed; }

  block(mat, w, h, d, x, y, z, { ry = 0, rx = 0, rz = 0, tone = 0.14, round = 0.1, shape = "box" } = {}) {
    const key = `${shape}|${JSON.stringify(mat)}|${round}`;
    if (!this.lists.has(key)) this.lists.set(key, { mat, round, shape, items: [] });
    this.lists.get(key).items.push([w, h, d, x, y, z, rx, ry, rz, 1 + (this.r() - 0.5) * tone * 2]);
  }

  flush() {
    const c = new THREE.Color();
    for (const { mat, round, shape, items } of this.lists.values()) {
      const geo = { box: () => new RoundedBoxGeometry(1, 1, 1, 2, round), cone: () => new THREE.ConeGeometry(0.5, 1, 7), rock: () => new THREE.IcosahedronGeometry(0.55, 1), cylinder: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14), pyramid: () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4) }[shape]();
      const m = new THREE.InstancedMesh(geo, surface({ ...mat }), items.length);
      items.forEach(([w, h, d, x, y, z, rx, ry, rz, k], i) => {
        dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(w, h, d); dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, c.setRGB(k, k, k));
      });
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }
}

const STONE = { color: "#77747c", rough: 0.92, grain: 0.35, bump: 0.6, scale: 2.4 };
const WOOD = { color: "#6d4a2f", rough: 0.85, grain: 0.35, bump: 0.45, scale: 3 };
const DARKWOOD = { color: "#3d2a1d", rough: 0.85, grain: 0.35, bump: 0.45, scale: 3 };
const PLASTER = { color: "#c9b391", rough: 0.95, grain: 0.2, bump: 0.3, scale: 2 };
const ROOF = { color: "#8a3f35", rough: 0.85, grain: 0.3, bump: 0.4, scale: 3 };
const LEAF = { color: "#3f6b3c", rough: 0.95, grain: 0.5, bump: 0.8, scale: 3 };
const IRON = { color: "#3a3d44", rough: 0.5, metal: 0.7, grain: 0.2, bump: 0.2, scale: 4 };

/** Things a set is made of. Every function takes the builder, a position and options. */
export const props = {
  wall(b, { x = 0, z = 0, w = 10, h = 5, d = 1.2, gap = null, crenel = true, stone = STONE }) {
    const bh = 0.62, bw = 1.25;
    for (let row = 0; row * bh < h; row++) for (let i = -1; i <= w / bw; i++) {
      const cx = x - w / 2 + (i + 0.5 + (row % 2) * 0.5) * bw;
      if (cx < x - w / 2 || cx > x + w / 2 || (gap && Math.abs(cx - gap[0]) < gap[1] / 2 + 0.3 && row * bh < gap[2])) continue;
      b.block(stone, bw * 0.985, bh * 0.98, d + (b.r() - 0.5) * 0.14, cx, (row + 0.5) * bh, z, { tone: 0.2 });
    }
    if (crenel) for (let i = 0; i < w / 1.7; i++) b.block(stone, 0.95, 0.95, d * 1.06, x - w / 2 + 0.6 + i * 1.7, h + 0.55, z, { tone: 0.18 });
  },
  tower(b, { x = 0, z = 0, w = 3.4, h = 8, roof = true, stone = STONE }) {
    const bh = 0.72, n = Math.ceil(h / bh);
    for (let row = 0; row < n; row++) for (const [sx, sz, along] of [[0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, 1]]) for (let i = 0; i < 3; i++) {
      const o = (i - 1) * (w / 3) + (row % 2 ? 0.12 : -0.12);
      b.block(stone, along ? 0.6 : w / 3 * 0.985, bh * 0.98, along ? w / 3 * 0.985 : 0.6, x + (along ? sx * (w / 2 - 0.3) : o), (row + 0.5) * bh, z + (along ? o : sz * (w / 2 - 0.3)), { tone: 0.2 });
    }
    b.block(stone, w * 1.18, 0.5, w * 1.18, x, h + 0.3, z);
    if (roof) b.block(ROOF, w * 1.3, w * 1.15, w * 1.3, x, h + 0.55 + w * 0.57, z, { shape: "pyramid", tone: 0.05 });
    b.block({ color: "#1a1410", glow: "#ff9a3d" }, 0.5, 0.95, 0.08, x, h * 0.62, z + w / 2 + 0.02, { tone: 0 });
  },
  gate(b, { x = 0, z = 0, w = 4.4, h = 4.4 }) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) b.block(WOOD, w / 8 * 0.94, h, 0.24, x + s * (w / 16 + (i * w) / 8), h / 2, z, { tone: 0.16 });
      for (const y of [0.2, 0.52, 0.84]) b.block(IRON, w / 2 * 0.94, 0.17, 0.34, x + s * w / 4, h * y, z, { tone: 0.05 });
      b.block(STONE, 0.7, h + 0.5, 1.7, x + s * (w / 2 + 0.3), (h + 0.5) / 2, z);
    }
    b.block(STONE, w + 1.9, 0.75, 1.8, x, h + 0.45, z);
  },
  house(b, { x = 0, z = 0, w = 4, h = 3, d = 4, ry = 0, wall = PLASTER, roof = ROOF, lit = true }) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (px, py, pz) => [x + px * c + pz * s, py, z - px * s + pz * c];
    const put = (m, W, H, D, px, py, pz, o = {}) => b.block(m, W, H, D, ...at(px, py, pz), { ry, ...o });
    put(wall, w, h, d, 0, h / 2, 0, { round: 0.02, tone: 0.06 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(DARKWOOD, 0.26, h, 0.26, sx * w / 2, h / 2, sz * d / 2);
    put(DARKWOOD, w + 0.2, 0.22, d + 0.2, 0, h, 0);
    for (let i = 0; i < 6; i++) put(roof, w * 1.24 * (1 - i / 6.4), h * 0.155, d * 1.18, 0, h + 0.12 + i * h * 0.145, 0, { tone: 0.12 });
    put(DARKWOOD, w * 0.24, h * 0.62, 0.14, -w * 0.18, h * 0.31, d / 2 + 0.03);
    put(lit ? { color: "#2a1a0c", glow: "#ffb055" } : { color: "#20262e" }, w * 0.2, h * 0.24, 0.12, w * 0.24, h * 0.58, d / 2 + 0.03, { tone: 0 });
    put(DARKWOOD, w * 0.26, 0.1, 0.24, w * 0.24, h * 0.44, d / 2 + 0.06);
  },
  tree(b, { x = 0, z = 0, h = 5, color = LEAF.color }) {
    b.block(DARKWOOD, h * 0.09, h * 0.5, h * 0.09, x, h * 0.25, z);
    for (let i = 0; i < 4; i++) b.block({ ...LEAF, color }, h * (0.62 - i * 0.12), h * 0.2, h * (0.62 - i * 0.12), x + (b.r() - 0.5) * h * 0.06, h * (0.42 + i * 0.17), z + (b.r() - 0.5) * h * 0.06, { ry: b.r() * 2, tone: 0.2, round: 0.16 });
  },
  rock(b, { x = 0, z = 0, s = 1 }) { b.block(STONE, s * (0.8 + b.r() * 0.6), s * (0.6 + b.r() * 0.6), s, x, s * 0.22, z, { shape: "rock", ry: b.r() * 6, tone: 0.2 }); },
  pillar(b, { x = 0, z = 0, h = 5, broken = false }) {
    b.block(STONE, 1.3, 0.4, 1.3, x, 0.2, z);
    const n = Math.ceil((broken ? h * (0.35 + b.r() * 0.4) : h) / 0.8);
    for (let i = 0; i < n; i++) b.block(STONE, 0.92, 0.79, 0.92, x + (b.r() - 0.5) * 0.04, 0.4 + (i + 0.5) * 0.8, z, { ry: b.r() * 0.1, tone: 0.16 });
    if (!broken) b.block(STONE, 1.4, 0.4, 1.4, x, 0.6 + n * 0.8, z);
  },
  torch(b, { x = 0, y = 0, z = 0, h = 1.9, post = true, power = 1 }) {
    if (post) b.block(DARKWOOD, 0.13, h, 0.13, x, y + h / 2, z);
    b.block(IRON, 0.34, 0.24, 0.34, x, y + h + 0.06, z);
    b.flames.push([x, y + h + 0.2, z, power]);
  },
  banner(b, { x = 0, y = 4, z = 0, w = 0.9, h = 2.2, color = "#7a2f3a" }) {
    b.block(DARKWOOD, w * 1.3, 0.1, 0.1, x, y, z);
    b.block({ color, rough: 0.95, grain: 0.2, bump: 0.3, scale: 5 }, w, h, 0.05, x, y - h / 2, z, { tone: 0.05 });
    b.block({ color: "#d9b25a", rough: 0.6 }, w * 0.36, w * 0.36, 0.07, x, y - h * 0.42, z, { rz: Math.PI / 4, tone: 0 });
  },
  fence(b, { x = 0, z = 0, w = 6, ry = 0 }) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i <= w; i++) b.block(WOOD, 0.16, 1, 0.16, x + (i - w / 2) * c, 0.5, z - (i - w / 2) * s, { tone: 0.2 });
    for (const y of [0.4, 0.8]) b.block(WOOD, w, 0.12, 0.08, x, y, z, { ry });
  },
  steps(b, { x = 0, z = 0, w = 6, n = 5 }) { for (let i = 0; i < n; i++) b.block(STONE, w, 0.25, 0.5, x, 0.125 + i * 0.25, z - i * 0.45); },
  crate(b, { x = 0, z = 0, s = 0.9, ry = 0 }) { b.block(WOOD, s, s, s, x, s / 2, z, { ry }); for (const y of [0.12, 0.88]) b.block(DARKWOOD, s * 1.05, s * 0.12, s * 1.05, x, s * y, z, { ry }); },
};

function ground(b, { size = 26, color = "#5d5a5c", tile = 1.15, path = null }) {
  // near tiles are real blocks, so light and shadows break on their edges
  const n = Math.ceil(size / tile);
  for (let i = -n / 2; i < n / 2; i++) for (let j = -n / 2; j < n / 2; j++) {
    const x = (i + 0.5 + (j & 1) * 0.5) * tile, z = (j + 0.5) * tile;
    if (Math.hypot(x, z) > size / 2) continue;
    b.block({ color, rough: 0.94, grain: 0.35, bump: 0.55, scale: 2.2 }, tile * 0.975, 0.4, tile * 0.975, x, -0.2 + (b.r() - 0.5) * 0.05, z, { tone: 0.17, round: 0.09 });
  }
}

function mountains(b, color, r = 95) {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + b.r() * 0.2, h = 22 + b.r() * 34, d = r + b.r() * 40;
    b.block({ color, rough: 1, grain: 0.3, bump: 0.2, scale: 0.12 }, h * 1.5, h, h * 1.5, Math.sin(a) * d, h * 0.38, Math.cos(a) * d, { shape: "cone", ry: b.r() * 3, tone: 0.1 });
  }
}

/** Ready places. A film can also list its own things: world.props = [["tower", {x: 3, z: -4}], ...]. */
export const sets = {
  gate(b) {
    ground(b, { size: 46, color: "#66615f" });
    props.wall(b, { x: 0, z: -7, w: 34, h: 6.2, gap: [0, 4.4, 5] });
    props.gate(b, { x: 0, z: -6.7 });
    for (const s of [-1, 1]) {
      props.tower(b, { x: s * 5.4, z: -6.6, h: 8.6 });
      props.torch(b, { x: s * 3.1, z: -4.7, h: 2.1 });
      props.banner(b, { x: s * 9.6, y: 5.6, z: -6.3 });
      props.torch(b, { x: s * 9.6, z: -5.2, h: 1.9, power: 0.8 });
      for (let i = 0; i < 5; i++) props.tree(b, { x: s * (14 + b.r() * 14), z: 13 + i * 4 + b.r() * 3, h: 4 + b.r() * 4, color: "#2f4a3c" });
    }
    for (let i = 0; i < 26; i++) props.rock(b, { x: (b.r() - 0.5) * 44, z: 7 + b.r() * 22, s: 0.3 + b.r() * 1.3 });
    mountains(b, "#313c5c");
  },
  village(b) {
    ground(b, { size: 44, color: "#8a7660" });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      props.house(b, { x: s * (7.2 + (i % 2) * 0.8), z: 6 - i * 6.4, w: 4.4, h: 3 + b.r() * 0.9, d: 4.6, ry: -s * Math.PI / 2, roof: { ...ROOF, color: ["#8a3f35", "#54607c", "#7a5a34", "#4f6a4a"][(i + (s > 0 ? 1 : 0)) % 4] } });
      props.torch(b, { x: s * 4, z: 3.4 - i * 6.4, h: 1.8, power: 0.7 });
      props.tree(b, { x: s * (12 + b.r() * 6), z: 8 - i * 7, h: 5 + b.r() * 3 });
    }
    props.tower(b, { x: 0, z: -22, w: 5, h: 13 });
    for (let i = 0; i < 6; i++) props.crate(b, { x: (i % 2 ? 1 : -1) * (4.3 + b.r() * 0.5), z: 5 - i * 3, s: 0.6 + b.r() * 0.4, ry: b.r() });
    mountains(b, "#6d7590");
  },
  arena(b) {
    ground(b, { size: 30, color: "#a08a68", tile: 1.4 });
    for (let k = 0; k < 4; k++) for (let i = 0; i < 40 + k * 6; i++) {
      const a = (i / (40 + k * 6)) * Math.PI * 2, r = 15 + k * 1.7;
      b.block(STONE, (r * Math.PI * 2) / (40 + k * 6) * 0.98, 1.5 + k * 1.1, 1.7, Math.sin(a) * r, (1.5 + k * 1.1) / 2, Math.cos(a) * r, { ry: a, tone: 0.14 });
      if (k && b.r() > 0.45) b.block({ color: ["#7a4038", "#3e5a72", "#7c6a3c", "#54684a"][Math.floor(b.r() * 4)], rough: 0.9 }, 0.55, 0.9, 0.45, Math.sin(a) * r, 1.95 + k * 1.1, Math.cos(a) * r, { ry: a, tone: 0.3, round: 0.2 });
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; props.pillar(b, { x: Math.sin(a) * 22.5, z: Math.cos(a) * 22.5, h: 9 }); if (i % 2) props.torch(b, { x: Math.sin(a) * 13.6, z: Math.cos(a) * 13.6, h: 1.9 }); }
    mountains(b, "#7a6a72");
  },
  summit(b) {
    ground(b, { size: 24, color: "#8b93a3" });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; props.pillar(b, { x: Math.sin(a) * 9.5, z: Math.cos(a) * 9.5, h: 5.6, broken: i % 3 === 0 }); }
    for (let i = 0; i < 60; i++) { const a = b.r() * 7, r = 11.5 + b.r() * 6; b.block({ color: "#dfe7f2", rough: 0.8, grain: 0.1, bump: 0.3, scale: 1.5 }, 1.5 + b.r() * 3, 1.5 + b.r() * 2, 1.5 + b.r() * 3, Math.sin(a) * r, -0.9, Math.cos(a) * r, { shape: "rock", ry: b.r() * 6, tone: 0.06 }); }
    props.torch(b, { x: -3.6, z: -3.6 }); props.torch(b, { x: 3.6, z: -3.6 });
    mountains(b, "#8794b5", 70);
  },
  empty(b) { ground(b, { size: 40 }); mountains(b, "#4a5672"); },
};

export function buildWorld(world) {
  const group = new THREE.Group(), b = new Builder(group, world.seed ?? 7), set = world.set ?? "gate";
  if (!sets[set]) throw Error(`unknown set "${set}"`);
  sets[set](b);
  for (const [name, o] of world.props ?? []) { if (!props[name]) throw Error(`unknown prop "${name}"`); props[name](b, o); }
  b.flush();
  const far = new THREE.Mesh(new THREE.CircleGeometry(300, 48).rotateX(-Math.PI / 2), surface({ color: { village: "#6d6a4c", arena: "#6b5c48", summit: "#c5cedb" }[set] ?? "#3c4340", rough: 1, grain: 0.5, bump: 0.3, scale: 0.35 }));
  far.position.y = -0.24; far.receiveShadow = true; group.add(far);
  return { group, flames: b.flames };
}
