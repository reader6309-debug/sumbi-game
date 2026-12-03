// Voxel ("3D pixel") models: build a coloured grid in code, mesh only the visible faces,
// and darken each vertex by how enclosed it is (classic voxel ambient occlusion), so every
// little cube reads clearly under the real sun and shadows.
import * as THREE from 'three';
import { hash } from './pixelart.js';

export class Vox {
  constructor() { this.m = new Map(); }
  key(x, y, z) { return `${x},${y},${z}`; }
  set(x, y, z, c) { this.m.set(this.key(x | 0, y | 0, z | 0), c); return this; }
  del(x, y, z) { this.m.delete(this.key(x | 0, y | 0, z | 0)); }
  has(x, y, z) { return this.m.has(this.key(x, y, z)); }
  get(x, y, z) { return this.m.get(this.key(x, y, z)); }
  box(x0, y0, z0, x1, y1, z1, c) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const col = typeof c === 'function' ? c(x, y, z) : c; if (col != null) this.set(x, y, z, col); } return this; }
  ball(cx, cy, cz, rx, ry, rz, c, test) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + ((z + 0.5 - cz) / rz) ** 2;
      if (d <= 1 && (!test || test(x, y, z, d))) this.set(x, y, z, typeof c === 'function' ? c(x, y, z, d) : c);
    }
    return this;
  }
  line(x0, y0, z0, x1, y1, z1, r, c) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2);
    for (let i = 0; i <= n; i++) { const t = i / n; this.ball(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, r, r, r, c); }
    return this;
  }
}

const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const _c = new THREE.Color();

// size: metres per voxel; origin: voxel coordinate that maps to (0,0,0)
export function meshVox(vox, size = 1 / 8, origin = [0, 0, 0], opts = {}) {
  const pos = [], nor = [], col = [], idx = [];
  const occ = (x, y, z) => (vox.has(x, y, z) ? 1 : 0);
  for (const [k, c] of vox.m) {
    const [x, y, z] = k.split(',').map(Number);
    for (const f of FACES) {
      const [nx, ny, nz] = f.n;
      if (vox.has(x + nx, y + ny, z + nz)) continue;
      const base = pos.length / 3;
      const ao = [];
      for (const v of f.c) {
        // the two edge neighbours and the corner neighbour on the face's outer side
        const dx = v[0] ? 1 : -1, dy = v[1] ? 1 : -1, dz = v[2] ? 1 : -1;
        const ox = x + nx, oy = y + ny, oz = z + nz;
        let s1, s2, cr;
        if (nx) { s1 = occ(ox, y + dy, z); s2 = occ(ox, y, z + dz); cr = occ(ox, y + dy, z + dz); }
        else if (ny) { s1 = occ(x + dx, oy, z); s2 = occ(x, oy, z + dz); cr = occ(x + dx, oy, z + dz); }
        else { s1 = occ(x + dx, y, oz); s2 = occ(x, y + dy, oz); cr = occ(x + dx, y + dy, oz); }
        const a = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
        ao.push(a);
        pos.push((x + v[0] - origin[0]) * size, (y + v[1] - origin[1]) * size, (z + v[2] - origin[2]) * size);
        nor.push(nx, ny, nz);
        _c.set(c);
        // faint per-voxel variation keeps big surfaces from looking flat-filled
        const jitter = opts.jitter ?? 0.0;
        const j = 1 + (hash(x, y * 7 + z, 3) - 0.5) * jitter;
        const shade = (0.55 + 0.15 * a) * j * (ny > 0 ? 1.0 : ny < 0 ? 0.8 : 0.92);
        col.push(_c.r * shade, _c.g * shade, _c.b * shade);
      }
      // flip the quad diagonal so AO interpolates without artefacts
      if (ao[0] + ao[2] > ao[1] + ao[3]) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export const voxMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
export function voxMesh(vox, size, origin, opts) {
  const m = new THREE.Mesh(meshVox(vox, size, origin, opts), opts?.material ?? voxMat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
