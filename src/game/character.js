// Characters: skinned GLB meshes built in Blender (blender/build_characters.py) in a
// chunky Animal-Crossing style, animated procedurally here so walk/run/idle blend
// continuously with speed (no popping between clips).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const cache = {};
export async function loadCharacterAssets(names) {
  const loader = new GLTFLoader();
  await Promise.all(names.map((n) => new Promise((res, rej) => loader.load(`${import.meta.env.BASE_URL}models/char_${n}.glb`, (g) => { cache[n] = g; res(); }, undefined, rej))));
}

// Every character shares one body; outfits differ by material. A material named
// "base#pattern:rrggbb" gets that pattern drawn on the body in rest-pose space, so it
// moves with the cloth: stripe, wave (Jeju sea motif), dots, veins (검은 숨 glow), quilt.
const PATTERNS = {
  quilt: 'float q = abs(sin(P.y*40.0)); diffuseColor.rgb *= 0.8 + 0.2*smoothstep(0.0,0.4,q);',
  stripe: 'float b = step(fract(P.y*10.0+0.1), 0.22) * step(P.y, 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, b);',
  wave: 'float w = abs(fract(P.y*7.0 + 0.035*sin(P.x*38.0 + P.z*20.0)) - 0.5); float b = (1.0 - smoothstep(0.05, 0.075, w)) * step(P.y, 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, b);',
  dots: 'vec3 g = fract(P*16.0) - 0.5; float b = 1.0 - smoothstep(0.17, 0.22, length(g)); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, b*0.8);',
  veins: 'float n = cn(P*9.0)*0.6 + cn(P*21.0)*0.4; float v = pow(1.0 - abs(n*2.0 - 1.0), 10.0); diffuseColor.rgb = mix(diffuseColor.rgb, uC2, v*0.6); vVein = v;',
};
function dressMaterial(m) {
  const [base, pat] = m.name.split('#');
  const [pname, hex] = (pat || '').split(':');
  const code = PATTERNS[pname];
  m.onBeforeCompile = (s) => {
    s.uniforms.uC2 = { value: new THREE.Color('#' + (hex || 'ffffff')) };
    if (code) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; uniform vec3 uC2; float vVein = 0.0;
        float ch(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float cn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 P = vRest; ${code} }`);
      if (pname === 'veins') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uC2 * vVein * 1.6;');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 Vd = normalize(vViewPosition);
        float fr = pow(1.0 - abs(dot(normal, Vd)), 3.0);
        float lum = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
        reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.14 + vec3(1.0, 0.93, 0.82) * fr * 0.16 * (1.0 - 0.8*lum);
      }`);
  };
  m.customProgramCacheKey = () => 'char-' + (pname || '') + (hex || '');
  if (/eye_hi/.test(base)) { m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0.25; }
  if (/pupil/.test(base)) m.roughness = 0.15;
  if (/eye_glow/.test(base)) { m.emissive = m.color.clone(); m.emissiveIntensity = 2.2; }
  if (/lens/.test(base)) { m.transparent = true; m.opacity = 0.75; }
}

export function buildCharacter(name, scale = 1) {
  const src = cache[name];
  const root = SkeletonUtils.clone(src.scene);
  const wrap = new THREE.Group();
  root.scale.setScalar(scale);
  wrap.add(root);
  const bones = {};
  root.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      o.frustumCulled = false;
      o.material = o.material.clone();
      dressMaterial(o.material);
    }
  });
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Quaternion();
  root.getWorldQuaternion(rootInv).invert();
  const rest = {};
  for (const [n, b] of Object.entries(bones)) {
    const pw = new THREE.Quaternion();
    if (b.parent) b.parent.getWorldQuaternion(pw);
    pw.premultiply(rootInv);
    rest[n] = { q: b.quaternion.clone(), P: pw, Pi: pw.clone().invert(), pos: b.position.clone() };
  }
  const rig = { wrap, root, bones, rest, phase: Math.random() * 6, walk: 0, run: 0, lean: 0 };
  wrap.userData.rig = rig;
  return wrap;
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
// rotate a bone by euler angles in the character's rest axes (x: to its left, y: up, z: forward)
function pose(rig, name, x = 0, y = 0, z = 0) {
  const b = rig.bones[name], r = rig.rest[name];
  if (!b) return;
  _q.setFromEuler(_e.set(x, y, z, 'XYZ'));
  b.quaternion.copy(r.Pi).multiply(_q).multiply(r.P).multiply(r.q);
}

// speed m/s; talk 0..1; turn = angular velocity (rad/s) for leaning into turns
export function animateCharacter(rig, dt, t, speed, talk = 0, turn = 0) {
  const k = Math.min(1, dt * 7);
  const walkT = Math.min(1, speed / 1.0), runT = Math.min(1, Math.max(0, (speed - 2.4) / 1.8));
  rig.walk += (walkT - rig.walk) * k;
  rig.run += (runT - rig.run) * k;
  rig.lean += (Math.max(-0.45, Math.min(0.45, -turn * 0.07 * Math.min(1, speed / 3))) - rig.lean) * k;
  const w = rig.walk, r = rig.run;
  // short legs take quick steps
  rig.phase += dt * (speed > 0.05 ? 6.0 + speed * 1.9 : 0);
  const p = rig.phase, s = Math.sin(p), c = Math.cos(p);
  const legA = (0.6 + 0.35 * r) * w;
  const breathe = Math.sin(t * 2.1);

  pose(rig, 'thigh.L', -s * legA);
  pose(rig, 'thigh.R', s * legA);
  pose(rig, 'shin.L', Math.max(0, Math.sin(p + 1.4)) * (0.8 + 0.6 * r) * w);
  pose(rig, 'shin.R', Math.max(0, Math.sin(p + 1.4 + Math.PI)) * (0.8 + 0.6 * r) * w);
  pose(rig, 'foot.L', -Math.max(0, -s) * 0.35 * w);
  pose(rig, 'foot.R', -Math.max(0, s) * 0.35 * w);

  // arms: hang relaxed, swing opposite the legs, pump when running
  const armA = (0.55 + 0.5 * r) * w;
  const down = 0.12 - 0.08 * r;
  const wave = talk * (0.7 + 0.3 * Math.sin(t * 4.2));
  pose(rig, 'upperarm.L', s * armA, 0, -down + 0.03 * breathe);
  pose(rig, 'upperarm.R', -s * armA - wave, 0, down - 0.03 * breathe - talk * 0.1);
  pose(rig, 'forearm.L', -(0.2 + 1.1 * r) * w - 0.1);
  pose(rig, 'forearm.R', -(0.2 + 1.1 * r) * w - 0.1 - talk * 1.0);

  // body: bounce, forward lean when running, stride twist, lean into turns
  const hips = rig.bones.hips;
  if (hips) hips.position.copy(rig.rest.hips.pos).add(_v.set(0, (Math.abs(c) * 0.045 - 0.015) * w + breathe * 0.004 * (1 - w), 0));
  pose(rig, 'hips', 0, s * 0.14 * w, rig.lean * 0.7);
  pose(rig, 'spine', 0.06 * w + 0.16 * r, -s * 0.1 * w, -rig.lean * 0.25);
  pose(rig, 'chest', 0.02 * breathe * (1 - w), -s * 0.06 * w, 0);
  // head: idle glances, nods while talking, steady while moving
  const glance = (1 - w) * (talk ? 0 : Math.sin(t * 0.37) * Math.sin(t * 0.23) * 0.6);
  pose(rig, 'neck', -0.05 * r, glance * 0.5, 0);
  pose(rig, 'head', talk * Math.sin(t * 5.3) * 0.07 - 0.03 * w, glance * 0.5, talk * Math.sin(t * 2.7) * 0.08 - rig.lean * 0.25);
}
