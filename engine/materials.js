import * as THREE from "three";

const NOISE = /* glsl */ `
float c2cHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float c2cNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(c2cHash(i),c2cHash(i+vec3(1,0,0)),f.x),mix(c2cHash(i+vec3(0,1,0)),c2cHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(c2cHash(i+vec3(0,0,1)),c2cHash(i+vec3(1,0,1)),f.x),mix(c2cHash(i+vec3(0,1,1)),c2cHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float c2cFbm(vec3 p){return c2cNoise(p)*.5+c2cNoise(p*2.1+3.)*.27+c2cNoise(p*4.3+7.)*.15+c2cNoise(p*8.7)*.08;}`;
export const noiseGLSL = NOISE;

/**
 * Standard material with grain: colour, roughness and surface tilt vary with noise, so flat boxes catch the light like
 * cloth, stone or painted plastic. `heat` adds glowing cracks (0 = none).
 */
export function surface({ color = "#888888", rough = 0.7, metal = 0, grain = 0.12, bump = 0.25, scale = 6, coat = 0, glow = null, heat = null, instanced = false } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.35 });
  if (glow) { m.emissive = new THREE.Color(glow); m.emissiveIntensity = 3; }
  const uniforms = { uHeat: { value: heat ? 1 : 0 }, uHeatColor: { value: new THREE.Color(heat ?? "#000") }, uTime: { value: 0 } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vC2c;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vC2c = position;
        #ifdef USE_INSTANCING
          vC2c += instanceMatrix[3].xyz;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vC2c;uniform float uHeat,uTime;uniform vec3 uHeatColor;${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float c2cN=c2cFbm(vC2c*${scale.toFixed(2)});
        diffuseColor.rgb*=1.+(c2cN-.5)*${(grain * 2).toFixed(3)};`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(c2cN-.5)*.35,.05,1.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {vec3 q=vC2c*${scale.toFixed(2)};float e=.12;vec3 g=vec3(c2cFbm(q+vec3(e,0,0)),c2cFbm(q+vec3(0,e,0)),c2cFbm(q+vec3(0,0,e)))-c2cN;
         normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*${(bump * 4).toFixed(3)});}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        if(uHeat>0.){float v=abs(c2cFbm(vC2c*.95+2.)-.5);float mask=smoothstep(.42,.62,c2cNoise(vC2c*.55+9.));float c=smoothstep(.022,.0,v)*mask;
         float pulse=.75+.25*sin(uTime*3.+vC2c.y*4.);
         totalEmissiveRadiance+=uHeatColor*(c*6.+smoothstep(.09,.0,v)*mask*.28)*uHeat*pulse;}`);
  };
  m.customProgramCacheKey = () => `surface${scale}|${grain}|${bump}`;
  return m;
}

/** Near-black body with a bright edge, for shadows, spirits and silhouettes. Fades out towards the ground. */
export function shadeMaterial(color = "#7a5cff", { fade = 0.9 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: 1 }, uTime: { value: 0 }, uFade: { value: fade }, uAlpha: { value: 1 } },
    vertexShader: `varying vec3 vN,vV,vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 v=viewMatrix*w;vV=-v.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 uColor;uniform float uPower,uTime,uFade,uAlpha;varying vec3 vN,vV,vW;${NOISE}
      void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));
        float n=c2cFbm(vW*.9+vec3(0.,-uTime*.9,0.));
        float edge=pow(f,3.6)*(.35+n*1.4);
        vec3 col=vec3(.006,.004,.016)+uColor*(edge*2.1+smoothstep(.62,.8,n)*.1)*uPower;
        float a=uAlpha*smoothstep(0.,uFade,vW.y+n*uFade*.8-.1);
        if(a<.02)discard;gl_FragColor=vec4(col,a);}`,
  });
}
