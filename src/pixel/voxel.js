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
  // greedy (on unless opts.greedy === false): faces that look exactly alike — same colour, no corner shading — in one flat run become one quad.
  // Only for things with no per-voxel jitter; the picture is identical, the triangles far fewer.
  const merge = opts.greedy !== false && !opts.jitter ? new Map() : null;
  for (const [k, c] of vox.m) {
    const [x, y, z] = k.split(',').map(Number);
    for (let fi = 0; fi < 6; fi++) {
      const f = FACES[fi];
      const [nx, ny, nz] = f.n;
      if (vox.has(x + nx, y + ny, z + nz)) continue;
      if (merge) { // fully lit face (no neighbour on any of its 8 surrounding outer cells)? then it can join a run
        const ox = x + nx, oy = y + ny, oz = z + nz; let lit = true;
        for (let a = -1; a <= 1 && lit; a++) for (let b = -1; b <= 1 && lit; b++) { if (!a && !b) continue; if (nx ? occ(ox, y + a, z + b) : ny ? occ(x + a, oy, z + b) : occ(x + a, y + b, oz)) lit = false; }
        if (lit) { const d = nx ? 0 : ny ? 1 : 2, pl = [x, y, z][d], key = `${fi}|${pl}|${c}`; let L = merge.get(key); if (!L) merge.set(key, (L = { fi, d, pl, c, cells: new Set() })); const U = d === 0 ? y : x, V = d === 2 ? y : z; L.cells.add(`${U},${V}`); continue; }
      }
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
  if (merge) for (const L of merge.values()) {
    const f = FACES[L.fi], [nx, ny, nz] = f.n, cells = L.cells;
    _c.set(L.c); const shade = 1.0 * (ny > 0 ? 1.0 : ny < 0 ? 0.8 : 0.92); // a = 3 (fully lit): 0.55 + 0.15 * 3 = 1.0
    const r = _c.r * shade, g = _c.g * shade, bl = _c.b * shade;
    const list = [...cells].map((q) => q.split(',').map(Number)).sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    for (const [u0, v0] of list) {
      if (!cells.has(`${u0},${v0}`)) continue;
      let u1 = u0 + 1; while (cells.has(`${u1},${v0}`)) u1++;
      let v1 = v0 + 1; for (;;) { let ok = true; for (let u = u0; u < u1; u++) if (!cells.has(`${u},${v1}`)) { ok = false; break; } if (!ok) break; v1++; }
      for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) cells.delete(`${u},${v}`);
      const base = pos.length / 3;
      for (const cv of f.c) { // the face's own corner order (winding), stretched over the run
        const U = cv[L.d === 0 ? 1 : 0] ? u1 : u0, V = cv[L.d === 2 ? 1 : 2] ? v1 : v0, P = L.pl + cv[L.d];
        const X = L.d === 0 ? P : U, Y = L.d === 1 ? P : L.d === 0 ? U : V, Z = L.d === 2 ? P : V;
        pos.push((X - origin[0]) * size, (Y - origin[1]) * size, (Z - origin[2]) * size); nor.push(nx, ny, nz); col.push(r, g, bl);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// half-resolution copy of a voxel model (for things seen from afar): each 2×2×2 block becomes one voxel of its commonest colour
export function halfVox(v, min = 1) {
  const cells = new Map();
  for (const [k, c] of v.m) {
    const [x, y, z] = k.split(',').map(Number), K = `${Math.floor(x / 2)},${Math.floor(y / 2)},${Math.floor(z / 2)}`;
    let e = cells.get(K); if (!e) cells.set(K, (e = { n: 0, cols: new Map() }));
    e.n++; e.cols.set(c, (e.cols.get(c) ?? 0) + 1);
  }
  const out = new Vox();
  for (const [K, e] of cells) {
    if (e.n < min) continue;
    let best = null, bn = -1; for (const [c, n] of e.cols) if (n > bn) { bn = n; best = c; }
    out.m.set(K, best);
  }
  return out;
}
export const voxMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
export function voxMesh(vox, size, origin, opts) {
  const m = new THREE.Mesh(meshVox(vox, size, origin, opts), opts?.material ?? voxMat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
