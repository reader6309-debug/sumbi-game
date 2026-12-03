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
    tRefl: { value: null }, uRefMat: { value: new THREE.Matrix4() }, uHasRefl: { value: 0 },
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
      uniform sampler2D tRefl; uniform mat4 uRefMat; uniform float uHasRefl;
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
        // planar reflection of the village, sky and sun, rippled by the wave normal
        if (uHasRefl > 0.5) {
          vec4 rc = uRefMat * vec4(vWP.x, 0.0, vWP.z, 1.0);
          rc.xy += n.xz * rc.w * 0.045;
          vec3 rr = texture2DProj(tRefl, rc).rgb;
          skyC = rr;
        }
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
        col = mix(col, skyC, fres*0.92 + 0.06);
        alpha = max(alpha, fres*0.95);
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
  // ---- planar reflection (adapted from three's Reflector) ----
  const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
  uniforms.tRefl.value = rt.texture;
  const vcam = new THREE.PerspectiveCamera();
  const N_ = new THREE.Vector3(0, 1, 0), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const camPos = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), view = new THREE.Vector3(), target = new THREE.Vector3();
  sea.userData.reflect = (renderer, scene, camera, scale = 0.5) => {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(64, Math.floor(size.x * scale)), h = Math.max(64, Math.floor(size.y * scale));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camPos.setFromMatrixPosition(camera.matrixWorld);
    if (camPos.y <= 0.05) { uniforms.uHasRefl.value = 0; return; }
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(camPos);
    view.copy(camPos).negate().reflect(N_).negate();
    target.copy(look).negate().reflect(N_).negate();
    vcam.position.copy(view);
    vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(N_);
    vcam.lookAt(target);
    vcam.far = camera.far; vcam.near = camera.near;
    vcam.updateMatrixWorld();
    vcam.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.uRefMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    // oblique near plane: clip everything below the water surface
    plane.setFromNormalAndCoplanarPoint(N_, new THREE.Vector3(0, 0.02, 0)).applyMatrix4(vcam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = vcam.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + e[8]) / e[0]; q.y = (Math.sign(clip.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14];
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    const prevT = renderer.getRenderTarget(), prevXr = renderer.xr.enabled, prevSh = renderer.shadowMap.autoUpdate;
    sea.visible = false; renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, vcam);
    renderer.setRenderTarget(prevT); renderer.xr.enabled = prevXr; renderer.shadowMap.autoUpdate = prevSh;
    sea.visible = true; uniforms.uHasRefl.value = 1;
  };
  return sea;
}
