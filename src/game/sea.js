// Jeju sea: clear water whose colour comes from depth — pale emerald over white sand,
// teal over basalt, deep navy offshore — with sun glints, sky fresnel and shore foam.
import * as THREE from 'three';
import { WORLD, heightAt } from './world.js';

export function buildSea(skyUniforms) {
  // depth texture sampled from the terrain height function
  const N = 256;
  const data = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - 0.5) * WORLD, z = (j / (N - 1) - 0.5) * WORLD;
    data[j * N + i] = heightAt(x, z);
  }
  const hTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.FloatType);
  hTex.magFilter = hTex.minFilter = THREE.LinearFilter;
  hTex.needsUpdate = true;

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, hTex: { value: null }, world: { value: WORLD },
    sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() },
    zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, night: { value: 0 },
  }]);
  uniforms.hTex.value = hTex;
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: true,
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      uniform float uTime; varying vec3 vWP;
      void main(){
        vec3 p = position;
        vec4 wp = modelMatrix*vec4(p,1.0);
        // long north-easterly swell + chop
        wp.y += 0.09*sin(dot(wp.xz, vec2(0.21,0.34)) - uTime*1.1) + 0.05*sin(dot(wp.xz, vec2(-0.5,0.27)) - uTime*1.7);
        vWP = wp.xyz;
        vec4 mvPosition = viewMatrix*wp;
        gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime, world, night; uniform sampler2D hTex;
      uniform vec3 sunDir, sunCol, zen, hor; varying vec3 vWP;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }
      float waves(vec2 p){
        float t = uTime;
        return vn(p*0.55 + vec2(t*0.18, t*0.11))*0.5 + vn(p*1.3 - vec2(t*0.23, -t*0.15))*0.3 + vn(p*3.1 + vec2(-t*0.4, t*0.33))*0.2;
      }
      void main(){
        vec2 uv = vWP.xz / world + 0.5;
        float ground = (uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) ? -10.0 : texture2D(hTex, uv).r;
        float depth = max(vWP.y - ground, 0.0);
        // normals from animated noise
        float e = 0.08; vec2 p = vWP.xz;
        float w0 = waves(p);
        vec3 n = normalize(vec3(-(waves(p+vec2(e,0))-w0)/e*0.35, 1.0, -(waves(p+vec2(0,e))-w0)/e*0.35));
        vec3 V = normalize(cameraPosition - vWP);
        float fres = 0.02 + 0.98*pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 R = reflect(-V, n);
        vec3 skyC = mix(hor, zen, pow(clamp(R.y,0.0,1.0), 0.45));
        // water body colour by depth (Beer–Lambert-ish)
        vec3 shallow = vec3(0.42, 0.84, 0.78);
        vec3 mid = vec3(0.06, 0.50, 0.58);
        vec3 deep = vec3(0.02, 0.13, 0.25);
        vec3 body = mix(shallow, mid, 1.0-exp(-depth*0.55));
        body = mix(body, deep, 1.0-exp(-depth*0.16));
        float lightAmt = clamp(sunDir.y*2.5+0.15, 0.08, 1.0);
        body *= mix(vec3(0.12,0.15,0.25), sunCol*0.55+0.45, lightAmt) ;
        float alpha = 1.0 - exp(-depth*0.75);
        alpha = clamp(alpha*0.9 + 0.03, 0.0, 0.97);
        vec3 col = body;
        // sun glitter
        float spec = pow(max(dot(R, sunDir), 0.0), 220.0) * 14.0 + pow(max(dot(R, sunDir), 0.0), 18.0)*0.25;
        col += sunCol * spec * step(0.0, sunDir.y);
        col = mix(col, skyC, fres*0.85);
        alpha = max(alpha, fres*0.9);
        // shore foam: thin lines that ride the swell
        float f = smoothstep(0.22, 0.0, depth) * (0.55 + 0.45*sin(depth*28.0 - uTime*2.2 + vn(p*0.8)*6.0));
        f *= smoothstep(0.35, 0.75, vn(p*2.2 + uTime*0.3));
        float fl = clamp(sunDir.y*3.0+0.25, 0.12, 1.0);
        col = mix(col, vec3(0.95,0.97,0.96)*fl, clamp(f,0.0,1.0)*0.6);
        alpha = max(alpha, f*0.6);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(1600, 1600, 220, 220);
  geo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(geo, mat);
  sea.renderOrder = 2;
  sea.name = 'sea';
  sea.userData.update = (t) => {
    uniforms.uTime.value = t;
    uniforms.sunDir.value.copy(skyUniforms.sunDir.value);
    uniforms.sunCol.value.copy(skyUniforms.sunCol.value);
    uniforms.zen.value.copy(skyUniforms.zen.value);
    uniforms.hor.value.copy(skyUniforms.hor.value);
    uniforms.night.value = skyUniforms.night.value;
  };
  return sea;
}
