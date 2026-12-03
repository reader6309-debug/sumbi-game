// Procedural vegetation for Jeju scenes: ferns of the gotjawal floor and the
// broadleaf evergreens (Jeju's warm-temperate forest) around the skylight rim.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One fern = 7-9 arching fronds; each frond is a rachis with paired leaflets.
export function makeFern(rand) {
  const parts = [];
  const fronds = 7 + Math.floor(rand() * 3);
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * Math.PI * 2 + rand() * 0.4;
    const len = 0.55 + rand() * 0.35;
    const lift = 0.9 + rand() * 0.5;
    const segs = 9;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      // arching curve: rises then droops
      pts.push(new THREE.Vector3(0, Math.sin(t * Math.PI * 0.62) * lift * len * 0.9 - t * t * 0.18, t * len));
    }
    const verts = [], idx = [];
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const p = pts[i], prev = pts[i - 1];
      const dir = p.clone().sub(prev).normalize();
      const side = new THREE.Vector3(1, 0, 0);
      const w = Math.sin(t * Math.PI) * 0.13 * (1.0 - t * 0.4);
      for (const s of [-1, 1]) {
        const base = verts.length / 3;
        const tip = p.clone().add(side.clone().multiplyScalar(s * w)).add(dir.clone().multiplyScalar(-0.02)).add(new THREE.Vector3(0, -w * 0.35, 0));
        const a = prev.clone(), b = p.clone();
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z);
        idx.push(base, base + 1, base + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.rotateY(yaw);
    g.computeVertexNormals();
    parts.push(g);
  }
  const fern = mergeGeometries(parts);
  fern.computeVertexNormals();
  return fern;
}

// Broadleaf evergreen: leaning trunk, a few limbs, clustered leaf masses.
export function makeTree(rand, trunkMat, leafMat) {
  const tree = new THREE.Group();
  const h = 5 + rand() * 4;
  const lean = (rand() - 0.5) * 0.25;
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.26, h, 7, 4);
  trunkGeo.translate(0, h / 2, 0);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + Math.sin(y * 0.7 + rand()) * 0.12 + lean * y);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  tree.add(trunk);

  // Canopy: clusters of many small leaf cards, with normals pointing out from
  // each cluster centre so the crown shades like a soft mass but has a leafy edge.
  const verts = [], norms = [], cols = [];
  const clusters = 6 + Math.floor(rand() * 4);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < clusters; i++) {
    const r = 0.9 + rand() * 0.9;
    const c = new THREE.Vector3((rand() - 0.5) * 2.8 + lean * h, h * (0.7 + rand() * 0.32), (rand() - 0.5) * 2.8);
    // a limb from the trunk to the cluster
    const limbLen = Math.hypot(c.x - lean * h * 0.6, c.z);
    if (limbLen > 0.6) {
      const lg = new THREE.CylinderGeometry(0.04, 0.09, limbLen * 1.15, 5);
      lg.translate(0, limbLen * 0.575, 0);
      const limb = new THREE.Mesh(lg, trunkMat);
      limb.position.set(lean * h * 0.6, c.y - 0.9, 0);
      limb.quaternion.setFromUnitVectors(up, new THREE.Vector3(c.x - lean * h * 0.6, 0.9, c.z).normalize());
      limb.castShadow = true;
      tree.add(limb);
    }
    const leaves = 230;
    for (let k = 0; k < leaves; k++) {
      const d = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (d.lengthSq() > 1) { k--; continue; }
      d.normalize();
      const rr = r * (0.55 + 0.45 * Math.cbrt(rand()));
      const p = c.clone().add(new THREE.Vector3(d.x * rr, d.y * rr * 0.72, d.z * rr));
      const n = d.clone();
      // leaf: elongated diamond in a random plane roughly facing out
      const t1 = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(n).normalize();
      const t2 = n.clone().cross(t1).normalize();
      const L = 0.16 + rand() * 0.1, W = 0.07 + rand() * 0.04;
      const a = p.clone().addScaledVector(t1, -L), b = p.clone().addScaledVector(t2, W);
      const e = p.clone().addScaledVector(t1, L), f = p.clone().addScaledVector(t2, -W);
      const shade = 0.8 + 0.35 * rand() + 0.25 * d.y;
      const hue = rand();
      const col = [0.26 * shade * (0.9 + 0.2 * hue), 0.42 * shade, 0.16 * shade];
      for (const v of [a, b, e, a, e, f]) {
        verts.push(v.x, v.y, v.z); norms.push(n.x, n.y, n.z); cols.push(...col);
      }
    }
  }
  const canopyGeo = new THREE.BufferGeometry();
  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  canopyGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  canopyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const canopy = new THREE.Mesh(canopyGeo, leafMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  tree.add(canopy);
  return tree;
}
