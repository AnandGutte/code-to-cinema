import * as THREE from "three";
import { clamp } from "./math.js";

/** eye: open amount, brow: inner end down (+) or up (-), mouth: curve (+ smile), wide, gap (open without talking) */
export const expressions = {
  calm: { eye: 0.8, brow: 0, mouth: 0.05, wide: 0.7 },
  soft_smile: { eye: 0.85, brow: -0.1, mouth: 0.55, wide: 0.9 },
  worried: { eye: 1, brow: -0.75, mouth: -0.4, wide: 0.7 },
  shock: { eye: 1.3, brow: -0.55, mouth: 0, wide: 0.6, gap: 0.65, pupil: 0.62 },
  angry: { eye: 0.72, brow: 0.9, mouth: -0.45, wide: 1, teeth: 1 },
  smug: { eye: 0.55, brow: 0.35, mouth: 0.6, wide: 0.8, lop: 0.5 },
  laugh: { eye: 0.12, brow: -0.2, mouth: 0.9, wide: 1.2, gap: 0.6 },
  bored: { eye: 0.42, brow: 0.05, mouth: -0.1, wide: 0.7 },
  focus: { eye: 0.62, brow: 0.55, mouth: -0.08, wide: 0.55 },
  closed: { eye: 0, brow: 0, mouth: 0.05, wide: 0.6 },
};

/** Drawn face on a transparent plane. Redrawn only when something changed. */
export class Face {
  constructor({ iris = "#2b1b14", brow = "#2a1a12", w, h, glow = false }) {
    this.o = { iris, brow, glow };
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 384;
    this.g = this.canvas.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const mat = glow
      ? new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, color: new THREE.Color(5, 5, 5) })
      : new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, depthWrite: false, roughness: 0.4 });
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    this.mesh.userData.keep = true;
    this.key = "";
  }

  draw(name, { talk = 0, blink = 0, look = [0, 0] } = {}) {
    const x = expressions[name];
    if (!x) throw Error(`unknown face "${name}"`);
    const q = (v) => Math.round(v * 40) / 40;
    const open = q(x.eye * (1 - blink)), gap = q(Math.max(x.gap ?? 0, 0) * (talk > 0 ? 0.35 : 1) + talk * 0.95), lx = q(look[0]), ly = q(look[1]);
    const key = [name, open, gap, lx, ly].join();
    if (key === this.key) return;
    this.key = key;
    const g = this.g, { iris, brow, glow } = this.o;
    g.clearRect(0, 0, 384, 384);
    g.lineCap = "round"; g.lineJoin = "round";
    for (const side of [-1, 1]) {
      const cx = 192 + side * 74, cy = 172, w = 27, h = Math.max(4, 38 * open);
      if (open < 0.12) {
        g.strokeStyle = glow ? iris : "#1c120e"; g.lineWidth = 10;
        g.beginPath(); g.moveTo(cx - w, cy + 4); g.quadraticCurveTo(cx, cy + (x.mouth > 0.5 ? -14 : 14), cx + w, cy + 4); g.stroke();
      } else if (glow) {
        g.fillStyle = iris; g.beginPath(); g.moveTo(cx - side * 36, cy + 14 * open); g.lineTo(cx + side * 36, cy - 24 * open); g.lineTo(cx + side * 28, cy + 20 * open); g.closePath(); g.fill();
      } else {
        g.save(); g.beginPath(); g.roundRect(cx - w, cy - h, w * 2, h * 2, Math.min(w, h)); g.clip();
        g.fillStyle = "#fbf7ee"; g.fillRect(cx - w, cy - h, w * 2, h * 2);
        const p = x.pupil ?? 1, px = cx + lx * 11, py = cy + ly * 12;
        g.fillStyle = iris; g.beginPath(); g.ellipse(px, py, 19 * p, 28 * p, 0, 0, 7); g.fill();
        g.fillStyle = "#0b0706"; g.beginPath(); g.ellipse(px, py + 2, 11 * p, 17 * p, 0, 0, 7); g.fill();
        g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(px + 7, py - 12, 6, 8, 0, 0, 7); g.fill();
        g.fillStyle = "rgba(20,8,6,.28)"; g.fillRect(cx - w, cy - h, w * 2, 9);
        g.restore();
        g.strokeStyle = "#1c120e"; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - w, cy - h + 6); g.quadraticCurveTo(cx, cy - h - 7, cx + w, cy - h + 6); g.stroke();
      }
      if (!glow) {
        const by = 112 - Math.max(0, x.eye - 0.9) * 40 + (x.lop && side > 0 ? -14 : 0);
        g.strokeStyle = brow; g.lineWidth = 15; g.beginPath();
        g.moveTo(cx - side * 33, by + x.brow * 19); g.lineTo(cx + side * 33, by - x.brow * 11); g.stroke();
      }
    }
    const mw = 38 * x.wide, my = 268, c = x.mouth * 24;
    if (gap > 0.08) {
      const mh = 10 + 40 * gap;
      g.fillStyle = glow ? iris : "#3a0f12"; g.beginPath();
      g.moveTo(192 - mw, my - c * 0.4); g.quadraticCurveTo(192, my - 8 - c * 0.2, 192 + mw, my - c * 0.4); g.quadraticCurveTo(192 + mw * 0.7, my + mh, 192, my + mh); g.quadraticCurveTo(192 - mw * 0.7, my + mh, 192 - mw, my - c * 0.4); g.fill();
      if (!glow) {
        g.save(); g.clip(); g.fillStyle = "#fff8ee"; g.fillRect(192 - mw, my - 20, mw * 2, 18 + clamp(gap) * 6);
        g.fillStyle = "#c94f55"; g.beginPath(); g.ellipse(192, my + mh, mw * 0.6, 12, 0, 0, 7); g.fill(); g.restore();
      }
    } else if (x.teeth && !glow) {
      g.fillStyle = "#fff8ee"; g.strokeStyle = "#2a1210"; g.lineWidth = 7; g.beginPath(); g.roundRect(192 - mw, my - 11, mw * 2, 24, 8); g.fill(); g.stroke();
      g.lineWidth = 3; g.beginPath(); for (let i = 1; i < 5; i++) { const xx = 192 - mw + (mw * 2 * i) / 5; g.moveTo(xx, my - 11); g.lineTo(xx, my + 13); } g.stroke();
    } else {
      g.strokeStyle = glow ? iris : "#3a1612"; g.lineWidth = 11; g.beginPath(); g.moveTo(192 - mw, my - c * 0.5 + (x.lop ? 8 : 0)); g.quadraticCurveTo(192, my + c, 192 + mw, my - c * 0.5 - (x.lop ? 8 : 0)); g.stroke();
    }
    this.tex.needsUpdate = true;
  }
}
