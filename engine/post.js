import * as THREE from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { noiseGLSL } from "./materials.js";

const V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

/** Picture finish: focus blur, motion blur from in-between moments, bloom, colour, vignette, grain and screen effects. */
export class Post {
  constructor(renderer, w, h, { samples = 4, taps = 24 } = {}) {
    this.r = renderer; this.w = w; this.h = h;
    const T = (o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.scene = T({ samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.focus = T(); this.sum = T({ type: THREE.FloatType }); this.out = T();
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.55, 1.15);
    this.dof = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, tD: { value: null }, uNear: { value: 0.1 }, uFar: { value: 900 }, uFocus: { value: 5 }, uAmount: { value: 0.6 }, uAspect: { value: w / h } }, vertexShader: V, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tC,tD;uniform float uNear,uFar,uFocus,uAmount,uAspect;varying vec2 vUv;
        float Z(vec2 u){float d=texture2D(tD,u).x;return uNear*uFar/(uFar-d*(uFar-uNear));}
        float coc(float z){return clamp(abs(z-uFocus)/z*uAmount*.016-.0009,0.,.011);}
        void main(){float z=Z(vUv),c=coc(z);vec3 s=texture2D(tC,vUv).rgb;float w=1.;
          for(int i=1;i<${taps};i++){float f=float(i),r=sqrt(f/${taps}.)*.011;float a=f*2.39996;vec2 o=vec2(cos(a),sin(a)*uAspect)*r;float z2=Z(vUv+o),c2=coc(z2);
            float k=step(r,z2<z-.05?c2:min(c,c2+.0004));s+=min(texture2D(tC,vUv+o).rgb,vec3(14.))*k;w+=k;}
          gl_FragColor=vec4(s/w,1.);}` }));
    this.add = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tC: { value: null }, uW: { value: 1 } }, vertexShader: V, fragmentShader: `uniform sampler2D tC;uniform float uW;varying vec2 vUv;void main(){gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(40.))*uW,1.);}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true }));
    this.final = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, uExposure: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uTime: { value: 0 }, uFlash: { value: 0 }, uInk: { value: 0 }, uSpeed: { value: 0 }, uFade: { value: 1 }, uSat: { value: 1.1 }, uRes: { value: new THREE.Vector2(w, h) } }, vertexShader: V, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tC;uniform float uExposure,uTime,uFlash,uInk,uSpeed,uFade,uSat;uniform vec3 uTint;uniform vec2 uRes;varying vec2 vUv;${noiseGLSL}
        vec3 film(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} // Narkowicz fit of the ACES curve
        void main(){vec2 q=vUv-.5;float r=dot(q,q);vec2 ca=q*r*.0075;
          vec3 c=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
          c=film(c*uExposure*uTint);float l=dot(c,vec3(.2126,.7152,.0722));
          c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),.32);
          c+=mix(vec3(.0,.008,.022),vec3(.012,.004,.0),smoothstep(.0,.7,l))*.8;
          c*=1.-smoothstep(.12,.62,r)*.55;
          c+=uFlash;
          if(uSpeed>0.){float a=atan(q.y*uRes.y/uRes.x,q.x);float n=c2cNoise(vec3(a*34.,floor(uTime*24.),3.));float k=smoothstep(.66,.8,n)*smoothstep(.09,.3,r)*uSpeed;c=mix(c,vec3(1.),k*.75);}
          if(uInk>0.){float e=smoothstep(.2,.24,l);c=vec3(uInk>1.5?1.-e:e);}
          c=pow(max(c,0.),vec3(1./2.2));
          c+=(c2cHash(vec3(gl_FragCoord.xy,fract(uTime)*91.))-.5)*.03*step(uInk,.5);
          gl_FragColor=vec4(c*uFade,1.);}` }));
  }

  /** Draws one or more in-between moments and finishes the picture on the canvas. */
  render(moments, draw, look) {
    const r = this.r;
    r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear();
    for (let i = 0; i < moments; i++) {
      const { scene, camera, focus, blur } = draw(i);
      r.setRenderTarget(this.scene); r.setClearColor(0, 1); r.clear(); r.render(scene, camera);
      const u = this.dof.material.uniforms; u.tC.value = this.scene.texture; u.tD.value = this.scene.depthTexture; u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = focus; u.uAmount.value = blur;
      r.setRenderTarget(this.focus); this.dof.render(r);
      this.add.material.uniforms.tC.value = this.focus.texture; this.add.material.uniforms.uW.value = 1 / moments;
      r.autoClear = false; r.setRenderTarget(this.sum); this.add.render(r); r.autoClear = true;
    }
    this.bloom.strength = look.bloom ?? 0.4;
    this.bloom.render(r, null, this.sum, 0, false); // adds the glow into `sum`
    const f = this.final.material.uniforms; f.tC.value = this.sum.texture;
    f.uExposure.value = look.exposure; f.uTint.value.set(...look.tint); f.uTime.value = look.time; f.uFlash.value = look.flash; f.uInk.value = look.ink; f.uSpeed.value = look.speed; f.uFade.value = look.fade; f.uSat.value = look.saturation ?? 1.1;
    r.setRenderTarget(null); this.final.render(r);
  }
}
