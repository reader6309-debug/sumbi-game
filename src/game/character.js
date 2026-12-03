// Characters: skinned GLB meshes built in Blender (blender/build_characters.py) in a
// chunky Animal-Crossing style, animated procedurally here so walk/run/idle blend
// continuously with speed (no popping between clips).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const cache = {};
export async function loadCharacterAssets(names) {
  const loader = new GLTFLoader();
  await Promise.all(names.map((n) => new Promise((res, rej) => loader.load(`/models/char_${n}.glb`, (g) => { cache[n] = g; res(); }, undefined, rej))));
}

// stylised treatment: a little wrap-around fill and a soft fresnel rim so they read like toys
function dressMaterial(m) {
  const extra = [];
  if (/jacket/.test(m.name)) extra.push('quilt');
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 Vd = normalize(vViewPosition);
        float fr = pow(1.0 - abs(dot(normal, Vd)), 3.0);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * 0.16 + vec3(1.0, 0.93, 0.82) * fr * 0.18;
      }`);
    if (extra.includes('quilt')) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vQY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQY = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vQY;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float q = abs(sin(vQY*40.0)); diffuseColor.rgb *= 0.8 + 0.2*smoothstep(0.0,0.4,q); }');
    }
  };
  m.customProgramCacheKey = () => 'char-' + extra.join(',');
  if (/eye_hi/.test(m.name)) { m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0.7; }
  if (/lens/.test(m.name)) { m.transparent = true; m.opacity = 0.75; }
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
  const down = 0.3 - 0.12 * r;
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
