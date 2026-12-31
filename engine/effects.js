import * as THREE from "three";
import { rng, clamp, ease, track, wobble } from "./math.js";
import { noiseGLSL, surface } from "./materials.js";

/*
 * Every effect is a pure function of its age in action seconds, so slow motion and single-frame rendering just work.
 * An effect returns { object?, update(age, ctx), shake?(age), screen?(age) }.
 * Colours are multiplied above 1 so that bloom picks them up.
 */
const hot = (c, k = 4) => new THREE.Color(c).multiplyScalar(k);
const at = (ctx, on) => (Array.isArray(on) ? new THREE.Vector3(...on) : (([n, p]) => { if (!ctx.actors[n]) throw Error(`effect on unknown actor "${n}"`); return ctx.actors[n].point(p ?? "chest"); })(on.split(".")));

/** Dust takes half of its colour from the air of the scene, so it is pale at dawn and dark at night. */
const airy = (ctx, c, k) => new THREE.Color(c ?? "#8d8278").lerp(ctx.air ?? new THREE.Color("#555555"), 0.55).multiplyScalar(k);

const VERT = /* glsl */ `
attribute vec3 aVel;attribute vec4 aData; // birth, life, size, seed
uniform float uT,uDrag,uG,uSize,uScale,uLoop,uSwirl;varying float vK,vS;varying vec3 vP;
void main(){
  float age=uT-aData.x;
  if(uLoop>0.)age=mod(uT+aData.x,aData.y);
  float k=age/aData.y;vK=(age<0.||k>1.)?-1.:k;vS=aData.w;
  float d=uDrag>0.?(1.-exp(-uDrag*age))/uDrag:age;
  vec3 p=position+aVel*d;p.y+=.5*uG*age*age;
  p+=uSwirl*vec3(sin(age*2.+aData.w*40.),sin(age*1.6+aData.w*23.)*.4,cos(age*1.8+aData.w*31.));
  if(uG<0.)p.y=max(p.y,.03);
  vP=p;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
  gl_PointSize=vK<0.?0.:clamp(uSize*aData.z*uScale/-v.z,0.,900.);
}`;
const FRAG = {
  spark: `float r=length(q);a=smoothstep(.5,.0,r);a*=a;`,
  block: `vec2 b=abs(q);a=step(max(b.x,b.y),.32);`,
  smoke: `float r=length(q);float n=c2cFbm(vec3(q*2.4+vS*30.,uT*.25+vS*9.));a=smoothstep(.5,.05,r)*smoothstep(.32,.72,n+.18)*.55;`,
};

/** Particle cloud calculated on the graphics card. init(i, random) returns [position, velocity, birth, life, size]. */
function particles({ count, init, colors, look = "spark", drag = 0, gravity = 0, size = 0.1, loop = false, swirl = 0, additive = true, seed = 1, fadeIn = 0.08 }) {
  const r = rng(seed), g = new THREE.BufferGeometry(), P = [], V = [], D = [];
  for (let i = 0; i < count; i++) { const [p, v, birth, life, s] = init(i, r); P.push(...p); V.push(...v); D.push(birth, life, s, r()); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("aVel", new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute("aData", new THREE.Float32BufferAttribute(D, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: { value: 0 }, uDrag: { value: drag }, uG: { value: gravity }, uSize: { value: size }, uScale: { value: 1000 }, uLoop: { value: loop ? 1 : 0 }, uSwirl: { value: swirl }, uA: { value: colors[0] }, uB: { value: colors[1] ?? colors[0] }, uGain: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `uniform vec3 uA,uB;uniform float uT,uGain;varying float vK,vS;varying vec3 vP;${noiseGLSL}
      void main(){if(vK<0.)discard;vec2 q=gl_PointCoord-.5;float a;${FRAG[look]}
        a*=smoothstep(0.,${fadeIn.toFixed(3)},vK)*smoothstep(1.,.45,vK)*uGain;if(a<.004)discard;gl_FragColor=vec4(mix(uA,uB,clamp(vK*1.3+vS*.3-.15,0.,1.)),a);}`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false;
  return { object: o, set(t, ctx, gain = 1) { m.uniforms.uT.value = t; m.uniforms.uScale.value = ctx.pointScale; m.uniforms.uGain.value = gain; } };
}

const sphereDir = (r, up = 0) => { const a = r() * Math.PI * 2, y = r() * 2 - 1 + up, s = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))); return [Math.cos(a) * s, y, Math.sin(a) * s]; };

const glowShell = (color, frag, uniforms = {}, side = THREE.DoubleSide) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side,
  uniforms: { uT: { value: 0 }, uP: { value: 1 }, uColor: { value: hot(color, 1) }, ...uniforms },
  vertexShader: `varying vec2 vUv;varying vec3 vN,vV,vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vV=-v.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
  fragmentShader: `uniform float uT,uP;uniform vec3 uColor;varying vec2 vUv;varying vec3 vN,vV,vW;${noiseGLSL}void main(){float a=0.;vec3 c=uColor;${frag} if(a<.003)discard;gl_FragColor=vec4(c,a);}`,
});

export const effects = {
  /** Flame-like energy around an actor. power: number or keys in film time. */
  aura(o, ctx) {
    const color = o.color ?? "#6d7bff", A = ctx.actors[o.on.split(".")[0]], g = new THREE.Group(), H = A.height * A.root.scale.x, w = A.b.tw * A.root.scale.x;
    const shells = [0, 1, 2].map((i) => {
      const geo = new THREE.CylinderGeometry(w * (0.5 + i * 0.16), w * (1.12 + i * 0.3), H * (1.5 + i * 0.26), 40, 1, true); geo.translate(0, H * (0.72 + i * 0.1), 0);
      const m = new THREE.Mesh(geo, glowShell(color, `
        float n=c2cFbm(vec3(sin(vUv.x*6.2832)*2.2,vUv.y*2.4-uT*${(2.6 + i * 0.7).toFixed(1)},cos(vUv.x*6.2832)*2.2+${i * 5}.));
        float f=smoothstep(.38+vUv.y*.34,.78+vUv.y*.2,n+.16*uP);float e=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.2);
        a=f*(.25+e)*smoothstep(0.,.08,vUv.y)*(1.-smoothstep(.45,1.,vUv.y))*uP*${[0.5, 0.38, 0.13][i]};c=uColor*(1.3+f*2.4);`, {}, i < 2 ? THREE.BackSide : THREE.DoubleSide)); // mostly behind the body, so the face stays readable
      m.frustumCulled = false; g.add(m); return m;
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowShell(color, `vec2 q=(vUv-.5)*2.;float r=length(q);float n=c2cFbm(vec3(q*3.,uT*1.4));a=(exp(-pow((r-.55-.1*n)*7.,2.))*1.3+exp(-r*3.4)*.7)*smoothstep(1.,.7,r)*uP*.6;c=uColor*1.6;`));
    ring.scale.setScalar(w * 7); ring.position.y = 0.05; g.add(ring);
    const p = particles({ count: 90, seed: o.seed ?? 11, look: "block", loop: true, size: 0.036 * H, colors: [hot(color, 4), hot("#ffffff", 2.4)], swirl: 0.05 * H, init: (i, r) => { const a = r() * 6.28, d = w * (0.5 + r() * 1.1); return [[Math.cos(a) * d, r() * H * 0.2, Math.sin(a) * d], [0, H * (0.5 + r() * 0.9), 0], r() * 2, 0.7 + r() * 1.1, 0.35 + r() * 0.8]; } });
    g.add(p.object);
    const light = new THREE.PointLight(color, 0, H * 9, 1.7); g.add(light); light.position.set(0, H * 0.35, H * 0.7);
    return { object: g, update(age, c) {
      const k = Math.max(0, track(o.power ?? 1, c.t, 1)); g.visible = k > 0.01; const f = A.point("feet"); g.position.copy(f);
      for (const m of [...shells, ring]) { m.material.uniforms.uT.value = age; m.material.uniforms.uP.value = k; }
      p.set(age, c, Math.min(1, k)); light.intensity = k * H * H * 0.35 * (0.9 + 0.1 * wobble(age * 9));
    } };
  },

  /** Hit: flash, pressure ring, dust, sparks and camera shake. */
  burst(o, ctx) {
    const s = o.size ?? 1, color = o.color ?? "#ffd28a", g = new THREE.Group(); g.position.copy(at(ctx, o.on));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glowShell(color, `float f=abs(dot(normalize(vN),normalize(vV)));a=pow(1.-f,2.2)*uP;c=uColor*3.;`));
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), glowShell("#ffffff", `float f=abs(dot(normalize(vN),normalize(vV)));a=pow(f,1.6)*uP;c=mix(uColor,vec3(1.),.6)*5.;`, { uColor: { value: hot(color, 1) } }));
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glowShell(color, `float r=length(vUv-.5)*2.;float n=c2cFbm(vec3((vUv-.5)*9.,uT));a=exp(-pow((r-.86)*16.,2.))*(.5+n)*uP;c=uColor*3.5;`));
    ring.position.y = 0.12 - g.position.y;
    const dust = particles({ count: 70, seed: 3, look: "smoke", size: 2.3 * s, drag: 2.6, additive: false, colors: [airy(ctx, o.dust, 0.9), airy(ctx, o.dust, 0.6)], init: (i, r) => { const a = r() * 6.28; return [[Math.cos(a) * 0.4 * s, 0.1 - Math.min(g.position.y, 1.2 * s), Math.sin(a) * 0.4 * s], [Math.cos(a) * (3 + r() * 7) * s, r() * 2.2 * s, Math.sin(a) * (3 + r() * 7) * s], 0, 1 + r() * 1.3, 0.5 + r()]; } });
    const sparks = particles({ count: 150, seed: 5, look: "block", size: 0.085 * s, drag: 1.7, gravity: -7, colors: [hot("#fff6df", 7), hot(color, 5)], init: (i, r) => { const d = sphereDir(r, 0.25), v = (5 + r() * 13) * s; return [[0, 0, 0], d.map((x) => x * v), 0, 0.35 + r() * 0.9, 0.4 + r()]; } });
    const light = new THREE.PointLight(color, 0, 26 * s, 1.6);
    g.add(ball, core, ring, dust.object, sparks.object, light);
    return { object: g, update(age, c) {
      const on = age >= 0; g.visible = on; if (!on) return;
      const k = clamp(age / 0.55), e = ease.snap(k);
      ball.scale.setScalar((0.3 + e * 3.1) * s); ball.material.uniforms.uP.value = (1 - k) ** 2 * 0.9;
      core.scale.setScalar((0.35 + e * 0.9) * s); core.material.uniforms.uP.value = Math.max(0, 1 - age / 0.2) ** 1.5;
      const kr = clamp(age / 0.9); ring.scale.setScalar((0.6 + ease.out(kr) * 8) * s); ring.material.uniforms.uP.value = (1 - kr) ** 1.6; ring.material.uniforms.uT.value = age;
      dust.set(age, c, 0.8); sparks.set(age, c); light.intensity = 45 * s * s * Math.exp(-age * 9);
    }, shake: (age) => (age < 0 ? 0 : (o.shake ?? 1) * s ** 0.5 * Math.exp(-age * 5)), screen: (age) => ({ flash: age < 0 ? 0 : (o.flash ?? 0.55) * Math.exp(-age * 22) }) };
  },

  /** Curved blade of light that leaves the body and flies. */
  slash(o, ctx) {
    const color = o.color ?? "#ffd25a", s = o.size ?? 1, from = at(ctx, o.on), to = o.to ? at(ctx, o.to) : from.clone().add(new THREE.Vector3(0, 0, 8)), g = new THREE.Group();
    const geo = new THREE.RingGeometry(0.62, 1, 72, 6, -1.25, 2.5), m = new THREE.Mesh(geo, glowShell(color, `vec2 q=vW.xy;float ang=atan(vUv.y-.5,vUv.x-.5);float r=length(vUv-.5)*2.;float tip=smoothstep(1.25,.2,abs(ang));float n=c2cFbm(vec3(r*6.-uT*14.,ang*4.,uT*3.));a=tip*smoothstep(.62,.93,r)*(.55+n*.9)*uP;c=mix(uColor*3.,vec3(6.),smoothstep(.9,1.,r)*tip);`));
    g.add(m); const light = new THREE.PointLight(color, 0, 20, 1.6); g.add(light);
    return { object: g, update(age) {
      const T = o.travel ?? 0.4, k = age / T; g.visible = age >= 0 && k < 1.25; if (!g.visible) return;
      g.position.lerpVectors(from, to, ease.out(clamp(k))); g.lookAt(to.clone().add(to.clone().sub(from))); g.rotateY(-Math.PI / 2); g.rotateX(((o.tilt ?? 12) * Math.PI) / 180);
      m.scale.setScalar(s * (0.6 + 1.6 * ease.out(clamp(k)))); m.material.uniforms.uT.value = age; m.material.uniforms.uP.value = 1 - clamp((k - 0.95) / 0.3); light.intensity = 30 * s * (1 - clamp(k - 0.6));
    } };
  },

  /** Lightning between two points. */
  lightning(o, ctx) {
    const color = o.color ?? "#9fb4ff", g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: hot(color, 7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), light = new THREE.PointLight(color, 0, 24, 1.6); g.add(light);
    const unit = new THREE.BoxGeometry(1, 1, 1), bolts = Array.from({ length: (o.count ?? 3) * 11 }, () => { const m = new THREE.Mesh(unit, mat); m.frustumCulled = false; g.add(m); return m; });
    return { object: g, update(age, c) {
      const life = o.dur ?? 0.35; g.visible = age >= 0 && age < life; if (!g.visible) return;
      const a = at(c, o.on), b = o.to ? at(c, o.to) : null, r = rng(Math.floor(age * 18) + (o.seed ?? 1) * 91), n = 11; let q = 0;
      for (let k = 0; k < (o.count ?? 3); k++) {
        const end = b ?? a.clone().add(new THREE.Vector3(...sphereDir(r, 0.2)).multiplyScalar(o.reach ?? 2.4)); let p = a.clone(); const L = a.distanceTo(end);
        for (let i = 1; i <= n; i++) { const nx = a.clone().lerp(end, i / n); if (i < n) nx.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(L * 0.16)); const m = bolts[q++], w = (o.width ?? 0.035) * (1 - (i / n) * 0.6) * (k ? 0.6 : 1); m.position.lerpVectors(p, nx, 0.5); m.scale.set(w, w, p.distanceTo(nx) * 1.04); m.lookAt(nx); p = nx; }
      }
      mat.opacity = 1 - (age / life) ** 3; light.position.copy(a); light.intensity = 22 * (0.5 + r());
    }, shake: (age) => (age < 0 ? 0 : (o.shake ?? 0.25) * Math.exp(-age * 7)) };
  },

  /** Stones that jump, fly or float. mode: "throw" (default), "lift" (hang in the air), "hop" (ground trembles). */
  debris(o, ctx) {
    const n = o.count ?? 60, s = o.size ?? 1, r = rng(o.seed ?? 21), origin = at(ctx, o.on ?? [0, 0, 0]), spread = o.spread ?? 1.5, mode = o.mode ?? "throw", d = new THREE.Object3D();
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), surface({ color: o.color ?? "#6a6564", rough: 0.95, grain: 0.4, bump: 0.5, scale: 3 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    const P = Array.from({ length: n }, () => { const a = r() * 6.28, q = Math.sqrt(r()) * spread, v = 2.5 + r() * 6; return { x: Math.cos(a) * q, z: Math.sin(a) * q, vx: Math.cos(a) * v * s, vz: Math.sin(a) * v * s, vy: (4 + r() * 8) * s, size: (0.07 + r() ** 2 * 0.34) * s, spin: r() * 9 - 4, h: r(), late: r() }; });
    return { object: m, update(age) {
      m.visible = age >= 0; if (!m.visible) return;
      P.forEach((p, i) => {
        let x = origin.x + p.x, y = p.size * 0.3, z = origin.z + p.z, turn = p.spin;
        if (mode === "throw") { const y0 = Math.max(0, origin.y), land = (p.vy + Math.sqrt(p.vy ** 2 + 2 * 14 * y0)) / 14, t = Math.min(age, land); x += p.vx * t; z += p.vz * t; y += Math.max(0, y0 + p.vy * t - 7 * t * t); turn *= t; }
        else if (mode === "lift") { const k = ease.smooth(clamp((age - p.late * 0.5) / (o.rise ?? 1.6))); y += k * (0.3 + p.h * (o.height ?? 2.6)) + Math.sin(age * 1.4 + p.late * 9) * 0.05 * k; turn = p.spin * 0.12 * age * k + p.late * 6; }
        else { const f = (age * 5.2 + p.late) % 1; y += Math.sin(f * Math.PI) * 0.22 * p.h * s * (o.height ?? 1); turn = p.late * 6 + f * 0.4; }
        d.position.set(x, y, z); d.rotation.set(turn, turn * 0.7, p.late * 6); d.scale.setScalar(p.size); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      }); m.instanceMatrix.needsUpdate = true;
    } };
  },

  /** The actor breaks into blocks that fly, cool down and rise as embers. */
  shatter(o, ctx) {
    const A = ctx.actors[o.on.split(".")[0]], r = rng(o.seed ?? 31), per = o.per ?? 5, H = A.height * A.root.scale.x, dirX = o.push ?? [0, 0, 0], color = o.color ?? "#ff7a2f";
    const Q = [], v = new THREE.Vector3(), size = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (const mesh of A.meshes) { mesh.geometry.computeBoundingBox(); mesh.geometry.boundingBox.getSize(size); mesh.matrixWorld.decompose(v, q, sc); for (let i = 0; i < per; i++) { const p = new THREE.Vector3((r() - 0.5) * size.x, (r() - 0.5) * size.y, (r() - 0.5) * size.z).applyMatrix4(mesh.matrixWorld); Q.push({ p, s: Math.cbrt(size.x * size.y * size.z / per) * sc.x * (0.6 + r() * 0.6), v: [(r() - 0.5) * H * 1.3 + dirX[0], (r() * 0.9 + 0.1) * H * 0.9 + dirX[1], (r() - 0.5) * H * 1.3 + dirX[2]], a: r() * 6, w: r() * 8 - 4, l: r() }); } }
    const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), mat = surface({ color: A.spec.color && A.kind === "golem" ? A.spec.color : o.stone ?? "#4a4340", rough: 0.95, grain: 0.4, bump: 0.6, scale: 3, heat: color }), stone = new THREE.InstancedMesh(box, mat, Q.length), d = new THREE.Object3D();
    stone.castShadow = true; stone.frustumCulled = false; g.add(stone);
    const embers = particles({ count: 420, seed: 8, look: "block", size: 0.05 * Math.sqrt(H), drag: 1.1, gravity: 0.7, swirl: 0.35, colors: [hot("#ffd9a0", 6), hot(color, 4)], init: (i, rr) => { const p = Q[Math.floor(rr() * Q.length)]; return [p.p.toArray(), [(rr() - 0.5) * H, rr() * H * 0.5, (rr() - 0.5) * H].map((x, j) => x + dirX[j] * 0.4), rr() * 0.7, 1.2 + rr() * 2.2, 0.4 + rr()]; } });
    g.add(embers.object); const light = new THREE.PointLight(color, 0, H * 5, 1.5); light.position.copy(A.point("chest")); g.add(light);
    return { object: g, hides: A.name, update(age, c) {
      g.visible = age >= 0; if (!g.visible) return;
      Q.forEach((p, i) => {
        const t = age, x = p.p.x + p.v[0] * t, z = p.p.z + p.v[2] * t, y = Math.max(p.s * 0.4, p.p.y + p.v[1] * t - 6.5 * t * t), k = Math.max(0, 1 - Math.max(0, t - 0.35 - p.l * 0.9) / 1.1);
        d.position.set(x, y, z); d.rotation.set(p.a + p.w * t, p.a, p.w * t * 0.7); d.scale.setScalar(p.s * k * 0.97); d.updateMatrix(); stone.setMatrixAt(i, d.matrix);
      }); stone.instanceMatrix.needsUpdate = true; mat.userData.uniforms.uHeat.value = 0.4 + 2.6 * Math.exp(-age * 2.4); mat.userData.uniforms.uTime.value = age; embers.set(age, c); light.intensity = H * H * 3 * Math.exp(-age * 3);
    } };
  },

  /** Glowing cracks that run across the ground. */
  cracks(o, ctx) {
    const s = o.size ?? 4, m = new THREE.Mesh(new THREE.PlaneGeometry(s * 2, s * 2).rotateX(-Math.PI / 2), glowShell(o.color ?? "#ff7a2f", `vec2 q=(vUv-.5)*2.;float r=length(q),an=atan(q.y,q.x);float w=c2cFbm(vec3(q*3.,2.))-.5;float k=0.;for(int i=0;i<9;i++){float t=float(i)*.698+sin(float(i)*7.3)*.3;float d=abs(sin((an-t)*.5+w*.55))*r*2.;k=max(k,smoothstep(.034*(1.1-r),.0,d));}float grow=smoothstep(uP,uP-.18,r);a=k*grow*smoothstep(1.,.75,r)*exp(-uT*.5);c=uColor*5.;`)); m.position.copy(at(ctx, o.on)).setY(0.045);
    return { object: m, update(age) { m.visible = age >= 0; m.material.uniforms.uT.value = age; m.material.uniforms.uP.value = ease.out(clamp(age / 0.5)) * 1.1; } };
  },

  dust(o, ctx) {
    const s = o.size ?? 1, p = particles({ count: o.count ?? 40, seed: o.seed ?? 4, look: "smoke", size: 1.5 * s, drag: 2, additive: false, colors: [airy(ctx, o.color, 0.8)], init: (i, r) => { const a = r() * 6.28; return [[Math.cos(a) * 0.3 * s, 0.15, Math.sin(a) * 0.3 * s], [Math.cos(a) * (1 + r() * 3) * s, r() * s, Math.sin(a) * (1 + r() * 3) * s], r() * (o.spread ?? 0.1), 0.8 + r(), 0.5 + r()]; } }); p.object.position.copy(at(ctx, o.on)).setY(0);
    return { object: p.object, update: (age, c) => p.set(age, c, 0.8), shake: (age) => (age < 0 ? 0 : (o.shake ?? 0) * Math.exp(-age * 6)) };
  },

  /** Air that is never empty: "embers", "fireflies", "snow", "rain", "leaves" or "mist" around the subject. */
  air(o, ctx) {
    const R = o.radius ?? 9, k = o.amount ?? 1, kind = o.kind ?? "embers", c0 = o.color;
    const K = {
      embers: { count: 130, look: "block", size: 0.045, swirl: 0.35, colors: [hot(c0 ?? "#ff9a4a", 5), hot(c0 ?? "#ff5a2a", 4)], v: (r) => [(r() - 0.5) * 0.7, 0.4 + r() * 0.9, (r() - 0.5) * 0.7], life: 5 },
      fireflies: { count: 60, look: "spark", size: 0.13, swirl: 0.7, colors: [hot(c0 ?? "#d9ff8a", 4)], v: (r) => [(r() - 0.5) * 0.4, (r() - 0.5) * 0.3, (r() - 0.5) * 0.4], life: 5 },
      snow: { count: 420, look: "spark", size: 0.075, swirl: 0.3, colors: [new THREE.Color(1.3, 1.4, 1.6)], v: (r) => [0.5 + r() * 0.5, -1.2 - r(), (r() - 0.5) * 0.4], life: 6, top: true },
      rain: { count: 900, look: "spark", size: 0.05, swirl: 0, colors: [new THREE.Color(0.7, 0.85, 1.1)], v: (r) => [0.8, -13 - r() * 3, 0], life: 0.8, top: true },
      leaves: { count: 60, look: "block", size: 0.11, swirl: 0.8, additive: false, colors: [new THREE.Color(c0 ?? "#c9682f"), new THREE.Color("#8a3f22")], v: (r) => [1.1 + r(), -0.5 - r() * 0.5, (r() - 0.5) * 0.6], life: 7, top: true },
      mist: { count: 26, look: "smoke", size: 5.5, swirl: 0.6, additive: false, colors: [new THREE.Color(c0 ?? "#8fa3cc").multiplyScalar(0.42)], v: (r) => [0.3 + r() * 0.3, 0.03, 0], life: 11, low: true, fadeIn: 0.35 },
    }[kind]; if (!K) throw Error(`unknown air "${kind}"`);
    const p = particles({ ...K, count: Math.round(K.count * k), loop: true, seed: o.seed ?? 17, init: (i, r) => { const v = K.v(r), life = K.life * (0.6 + r() * 0.6); return [[(r() - 0.5) * 2 * R - v[0] * life / 2, K.top ? 3 + r() * R * 0.9 : K.low ? 0.3 + r() * 0.7 : r() * R * 0.55, (r() - 0.5) * 2 * R], v, r() * life, life, 0.4 + r()]; } });
    return { object: p.object, update(age, c) { p.object.position.set(c.focus.x, 0, c.focus.z); p.set(c.action + 40, c, o.gain ?? 1); } };
  },

  /** Black and white ink frames. Use for two or three frames on the biggest hit. */
  ink: (o) => ({ update() {}, screen: (age, dt) => ({ ink: dt >= 0 && dt < (o.dur ?? 0.125) ? 1 + (Math.floor(dt * 24) % 2) : 0 }) }),
  flash: (o) => ({ update() {}, screen: (age) => ({ flash: age < 0 ? 0 : (o.power ?? 1) * Math.exp(-age * (o.fall ?? 12)) }) }),
  speedlines: (o) => ({ update() {}, screen: (age, dt) => ({ speed: dt >= 0 && dt < (o.dur ?? 0.5) ? (o.power ?? 1) * Math.sin(Math.PI * clamp(dt / (o.dur ?? 0.5))) ** 0.4 : 0 }) }),
  shake: (o) => ({ update() {}, shake: (age, dt) => (dt < 0 || dt > (o.dur ?? 0.6) ? 0 : (o.power ?? 1) * (1 - dt / (o.dur ?? 0.6))) }),
};

/** Torch flames of a set, drawn as one particle cloud each. */
export function torches(list) {
  const g = new THREE.Group(), all = list.map(([x, y, z, k], n) => {
    const f = particles({ count: 26, seed: n + 2, look: "spark", loop: true, size: 0.62 * k ** 0.5, swirl: 0.03, colors: [hot("#ffc46a", 2.2), hot("#ff4a12", 1.5)], init: (i, r) => [[(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16], [(r() - 0.5) * 0.2, 0.7 + r() * 0.7, (r() - 0.5) * 0.2], r(), 0.45 + r() * 0.4, 0.5 + r() * 0.7] });
    f.object.position.set(x, y, z); g.add(f.object); return f;
  });
  return { object: g, update: (t, ctx) => all.forEach((f, i) => f.set(t + i * 0.37 + 5, ctx, 0.75)) };
}
