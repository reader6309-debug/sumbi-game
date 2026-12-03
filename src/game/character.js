// Characters in the "slightly simple" style the plan settled on: clean rounded forms,
// readable silhouettes, real Jeju clothing (해녀 고무옷 with 수경, 갈옷), simple faces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

function cap(r, len, mat, seg = 10) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }

// quilted puffer torso: a lathe with horizontal ridges
function pufferGeo(h, r) {
  const pts = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = t * h;
    const shape = 0.82 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.2 * Math.pow(t, 6);
    const ridge = 1 + 0.045 * Math.abs(Math.sin(t * Math.PI * 5));
    pts.push(new THREE.Vector2(Math.max(0.02, r * shape * ridge), y));
  }
  pts.push(new THREE.Vector2(0.0, h));
  const g = new THREE.LatheGeometry(pts, 24);
  g.scale(1, 1, 0.78);
  return g;
}

export function buildCharacter(spec) {
  const M = {
    skin: std(spec.skin ?? 0xe8b896, 0.7),
    hair: std(spec.hairColor ?? 0x1b1714, 0.82),
    top: std(spec.topColor, spec.top === 'wetsuit' ? 0.62 : 0.85),
    bottom: std(spec.bottomColor ?? spec.topColor, spec.top === 'wetsuit' ? 0.62 : 0.9),
    shoe: std(spec.shoeColor ?? 0x222222, 0.6),
    eye: std(0x15110f, 0.15),
    white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    blush: new THREE.MeshStandardMaterial({ color: 0xe88a7a, roughness: 0.9, transparent: true, opacity: 0.45 }),
    accent: std(spec.accent ?? 0xd3a23a, 0.85),
  };
  const s = spec.scale ?? 1;
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);
  body.scale.setScalar(s);
  const hips = pivot(body, 0, 0.84, 0);

  // legs
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = pivot(hips, side * 0.095, 0, 0);
    const thigh = cap(0.075, 0.3, M.bottom); thigh.position.y = -0.2; hip.add(thigh);
    const knee = pivot(hip, 0, -0.4, 0);
    const shin = cap(0.064, 0.3, M.bottom); shin.position.y = -0.19; knee.add(shin);
    const shoeG = new THREE.CapsuleGeometry(0.07, 0.13, 4, 10); shoeG.rotateX(Math.PI / 2); shoeG.scale(1, 0.62, 1);
    const shoe = new THREE.Mesh(shoeG, M.shoe); shoe.position.set(0, -0.395, 0.045); shoe.castShadow = true; knee.add(shoe);
    legs.push({ hip, knee });
  }

  // torso
  const chest = pivot(hips, 0, 0.02, 0);
  let torso;
  if (spec.top === 'puffer') {
    torso = new THREE.Mesh(pufferGeo(0.56, 0.2), M.top);
    torso.castShadow = true;
  } else {
    torso = cap(0.165, 0.3, M.top, 14); torso.position.y = 0.27; torso.scale.set(1.08, 1, 0.8);
  }
  chest.add(torso);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 12), M.bottom);
  pelvis.scale.set(1.08, 0.72, 0.82); pelvis.position.y = 0.0; pelvis.castShadow = true; hips.add(pelvis);
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), M.top);
    shoulder.position.set(side * 0.185, 0.47, 0); shoulder.castShadow = true; chest.add(shoulder);
  }
  if (spec.top === 'wetsuit') {
    // seams and a coloured trim at the zip, as on many haenyeo suits
    const trim = std(spec.trim ?? 0x8a2f3a, 0.7);
    const zipT = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.012), trim); zipT.position.set(0, 0.3, 0.135); chest.add(zipT);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.018, 6, 24), std(0x2b2b2b, 0.5)); belt.rotation.x = Math.PI / 2; belt.scale.z = 0.8; belt.position.y = 0.05; chest.add(belt);
    // 납벨트 weights
    for (const a of [-0.6, 0.6, 2.4, -2.4]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.03), std(0x6b6b70, 0.35, { metalness: 0.6 })); w.position.set(Math.sin(a) * 0.17, 0.05, Math.cos(a) * 0.14); w.rotation.y = a; chest.add(w); }
  }
  if (spec.top === 'puffer') {
    // zip line and hem
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.5, 0.01), std(0x111522, 0.4)); zip.position.set(0, 0.29, 0.168); chest.add(zip);
  }
  if (spec.top === 'galot') {
    // 갈옷 jeogori: wrap collar (깃) and tie (고름)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 18, Math.PI), std(0x7b4a24, 0.9));
    collar.rotation.set(-1.25, 0, Math.PI); collar.position.set(0, 0.5, 0.03); chest.add(collar);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.01), std(0x7b4a24, 0.9)); tie.position.set(0.06, 0.32, 0.135); tie.rotation.z = 0.2; chest.add(tie);
  }
  const neck = cap(0.052, 0.04, spec.top === 'wetsuit' ? M.top : M.skin); neck.position.y = 0.6; chest.add(neck);

  // head
  const headP = pivot(chest, 0, 0.66, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 28, 20), M.skin);
  head.scale.set(1, 1.08, 1); head.position.y = 0.12; head.castShadow = true;
  headP.add(head);
  // face: eyes with catch-light, brows, small nose, blush, mouth
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), M.eye);
    eye.scale.set(0.85, 1.25, 0.5); eye.position.set(side * 0.055, 0.125, 0.142); headP.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), M.white); hl.position.set(side * 0.055 + 0.007, 0.137, 0.152); headP.add(hl);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 2, 6), M.hair);
    brow.rotation.z = Math.PI / 2 + side * (spec.browTilt ?? 0.12); brow.position.set(side * 0.058, 0.175, 0.142); headP.add(brow);
    const bl = new THREE.Mesh(new THREE.CircleGeometry(0.022, 14), M.blush); bl.position.set(side * 0.088, 0.085, 0.132); bl.rotation.y = side * 0.55; headP.add(bl);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M.skin); ear.scale.set(0.5, 1, 0.8); ear.position.set(side * 0.152, 0.11, 0); headP.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), M.skin); nose.position.set(0, 0.098, 0.153); headP.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 4, 12, Math.PI), std(0x7a3b33, 0.6));
  mouth.rotation.z = Math.PI; mouth.position.set(0, 0.062, 0.148); headP.add(mouth);
  if (spec.wrinkles) {
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0025, 3, 10, 1.4), std(0x9b6a50, 0.9));
      w.position.set(side * 0.06, 0.07, 0.142); w.rotation.z = side > 0 ? -0.6 : Math.PI - 0.8; headP.add(w);
    }
  }

  // hair
  const hairMat = M.hair;
  if (spec.hair === 'short') {
    // layered short cut: crown, back volume, side locks and a swept fringe
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.162, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    crown.scale.set(1.0, 0.95, 1.04); crown.position.set(0, 0.145, -0.008); headP.add(crown);
    const backV = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 12), hairMat); backV.scale.set(1.02, 0.9, 0.85); backV.position.set(0, 0.11, -0.04); headP.add(backV);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.07, 4, 8), hairMat);
      lock.scale.set(0.7, 0.8, 0.7); lock.position.set(side * 0.13, 0.12, 0.02); lock.rotation.set(0.1, 0, side * 0.1); headP.add(lock);
    }
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 3, 6), hairMat);
      t.position.set(-0.1 + i * 0.04, 0.215 - Math.abs(i - 2.5) * 0.006, 0.118);
      t.rotation.set(1.15, 0, -0.5 + i * 0.05); headP.add(t);
    }
  } else if (spec.hair === 'perm') {
    // 할망 파마: tight curls
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 0.5;
      if (Math.sin(a) > 0.55 && b > 0.9) continue; // keep the face clear
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), hairMat);
      c.position.set(Math.cos(a) * Math.sin(b) * 0.16, 0.14 + Math.cos(b) * 0.15, Math.sin(a) * Math.sin(b) * 0.16 - 0.015);
      if (c.position.z > 0.06 && c.position.y < 0.2) continue;
      headP.add(c);
    }
  } else if (spec.hair === 'cap') {
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.168, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), M.accent);
    beanie.position.y = 0.14; headP.add(beanie);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.157, 0.025, 8, 24), M.accent); cuff.rotation.x = Math.PI / 2; cuff.position.y = 0.165; headP.add(cuff);
  }
  if (spec.hood) {
    // wetsuit hood framing the face
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.175, 24, 16, Math.PI * 0.18, Math.PI * 1.64), M.top);
    hood.rotation.y = Math.PI / 2; hood.position.y = 0.12; hood.scale.set(1, 1.1, 1);
    headP.add(hood);
  }
  if (spec.goggles) {
    // 수경 pushed up on the forehead
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 30), std(0x222222, 0.5)); band.rotation.x = Math.PI / 2 - 0.35; band.position.y = 0.2; headP.add(band);
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 18), std(0x9fd0e0, 0.05, { metalness: 0.3, transparent: true, opacity: 0.7 }));
      lens.rotation.x = Math.PI / 2 - 0.5; lens.position.set(side * 0.048, 0.25, 0.135); headP.add(lens);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.008, 6, 18), std(0x333333, 0.5));
      rim.rotation.x = -0.5; rim.position.copy(lens.position); headP.add(rim);
    }
  }

  // arms
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = pivot(chest, side * 0.2, 0.47, 0);
    const upper = cap(0.057, 0.22, M.top); upper.position.y = -0.15; sh.add(upper);
    const elbow = pivot(sh, 0, -0.3, 0);
    const fore = cap(0.05, 0.2, spec.sleeves === 'short' ? M.skin : M.top); fore.position.y = -0.13; elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), spec.top === 'wetsuit' && spec.gloves ? M.top : M.skin);
    hand.scale.set(0.85, 1.1, 0.7); hand.position.y = -0.29; hand.castShadow = true; elbow.add(hand);
    sh.rotation.z = side * 0.12;
    arms.push({ sh, elbow });
  }

  // extras
  if (spec.scarf) {
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 10, 22), M.accent); sc.rotation.x = Math.PI / 2; sc.position.y = 0.56; chest.add(sc);
    const tail = cap(0.04, 0.2, M.accent); tail.scale.z = 0.5; tail.position.set(0.07, 0.42, 0.13); tail.rotation.z = 0.15; chest.add(tail);
  }
  if (spec.backpack) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14, 2, 2, 2), std(spec.backpack, 0.8));
    const p = bp.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 - 0.12 * (Math.abs(v.x) / 0.15) * (Math.abs(v.y) / 0.18); p.setXYZ(i, v.x * k, v.y, v.z * k); }
    bp.geometry.computeVertexNormals();
    bp.position.set(0, 0.32, -0.21); bp.castShadow = true; chest.add(bp);
    for (const side of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 4, 16, Math.PI), std(0x2b2b2b, 0.7)); st.rotation.y = Math.PI / 2; st.position.set(side * 0.11, 0.32, -0.02); chest.add(st); }
  }

  const rig = { root, body, hips, chest, headP, legs, arms, phase: Math.random() * 10, blend: 0 };
  root.userData.rig = rig;
  return root;
}

// speed: m/s along the ground. talk: 0..1 gesture amount.
export function animateCharacter(rig, dt, t, speed, talk = 0) {
  const run = Math.min(1, speed / 4.5);
  rig.blend += ((speed > 0.1 ? 1 : 0) - rig.blend) * Math.min(1, dt * 8);
  rig.phase += dt * (speed > 0.1 ? 2.2 + speed * 1.15 : 0);
  const w = rig.blend, p = rig.phase;
  const swing = (0.55 + 0.3 * run) * w;
  rig.legs[0].hip.rotation.x = Math.sin(p) * swing;
  rig.legs[1].hip.rotation.x = -Math.sin(p) * swing;
  rig.legs[0].knee.rotation.x = Math.max(0, -Math.sin(p - 0.9)) * (0.9 + run * 0.6) * w;
  rig.legs[1].knee.rotation.x = Math.max(0, Math.sin(p - 0.9)) * (0.9 + run * 0.6) * w;
  rig.arms[0].sh.rotation.x = -Math.sin(p) * swing * 0.8;
  rig.arms[1].sh.rotation.x = Math.sin(p) * swing * 0.8;
  rig.arms[0].elbow.rotation.x = -(0.25 + 0.35 * run) * w - 0.08;
  rig.arms[1].elbow.rotation.x = -(0.25 + 0.35 * run) * w - 0.08;
  const breathe = Math.sin(t * 1.6 + rig.phase * 0) * 0.008;
  rig.hips.position.y = 0.84 + Math.abs(Math.cos(p)) * 0.045 * w - 0.02 * w + breathe;
  rig.chest.rotation.x = 0.06 * w + run * 0.1;
  rig.chest.rotation.y = Math.sin(p) * 0.08 * w;
  rig.headP.rotation.x = -0.05 * w;
  if (talk > 0) {
    rig.arms[1].sh.rotation.x = -0.5 - 0.25 * Math.sin(t * 3.1);
    rig.arms[1].elbow.rotation.x = -0.9;
    rig.headP.rotation.z = Math.sin(t * 2.3) * 0.06;
    rig.headP.rotation.x = Math.sin(t * 3.7) * 0.05;
  } else {
    rig.headP.rotation.z *= 0.9;
  }
}
