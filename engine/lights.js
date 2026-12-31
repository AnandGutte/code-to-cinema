import * as THREE from "three";
import { moods } from "./world.js";
import { wobble, rad } from "./math.js";

/** Key light from the sky, a rim light that always stands behind the subject as the camera sees it, soft fill, and torches. */
export class Lights {
  constructor(scene, mood, flames) {
    const m = (this.m = moods[mood]);
    this.key = new THREE.DirectionalLight(m.key[0], m.key[1]);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.035; this.key.shadow.radius = 5;
    this.rim = new THREE.DirectionalLight(m.rim[0], m.rim[1]);
    this.front = new THREE.DirectionalLight("#ffffff", 0);
    this.fill = new THREE.HemisphereLight(m.fill[0], m.fill[1], m.fill[2]);
    this.dir = new THREE.Vector3(...m.sun).normalize();
    scene.add(this.key, this.key.target, this.rim, this.rim.target, this.front, this.front.target, this.fill);
    this.flames = flames;
    this.pool = Array.from({ length: 4 }, () => { const p = new THREE.PointLight("#ff8a3a", 0, 13, 2); scene.add(p); return p; });
  }

  update(camera, focus, T, o = {}) {
    const { key = 1, rim = 1, fill = 1, front = 0, frontColor = "#fff2e0", side = 38, torches = 1 } = o;
    const span = Math.max(3.2, Math.min(30, focus.dist * 1.25));
    const d = o.sun ? new THREE.Vector3(...o.sun).normalize() : this.dir;
    this.key.intensity = this.m.key[1] * key;
    this.key.position.copy(focus.target).addScaledVector(d, 60);
    this.key.target.position.copy(focus.target);
    const c = this.key.shadow.camera;
    if (c.right !== span) { c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 130; c.updateProjectionMatrix(); }
    const back = new THREE.Vector3().subVectors(focus.target, camera.position); back.y = 0; back.normalize();
    const across = new THREE.Vector3(back.z, 0, -back.x);
    this.rim.intensity = this.m.rim[1] * rim;
    this.rim.position.copy(focus.target).addScaledVector(back, 10).addScaledVector(across, Math.tan(rad(side)) * 10).add(new THREE.Vector3(0, 7, 0));
    this.rim.target.position.copy(focus.target);
    this.front.intensity = front; this.front.color.set(frontColor);
    this.front.position.copy(focus.target).addScaledVector(back, -10).addScaledVector(across, 7).add(new THREE.Vector3(0, 5, 0));
    this.front.target.position.copy(focus.target);
    this.fill.intensity = this.m.fill[2] * fill;
    const near = [...this.flames].sort((a, b) => Math.hypot(a[0] - focus.target.x, a[2] - focus.target.z) - Math.hypot(b[0] - focus.target.x, b[2] - focus.target.z));
    this.pool.forEach((p, i) => { const f = near[i]; if (!f) { p.intensity = 0; return; } p.position.set(f[0], f[1] + 0.3, f[2] + 0.25); p.intensity = 26 * f[3] * torches * (0.86 + 0.14 * wobble(T * 7, i + f[0])); });
  }
}
