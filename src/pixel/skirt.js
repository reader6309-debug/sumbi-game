// 지도 바깥의 땅: 지도 가장자리 너머로 땅이 자연스럽게 이어지게 한다.
// 가장자리가 바다면 바다가 그대로 이어지고, 땅이면 들판이 완만한 언덕으로 솟아 숲과 바위로 덮인다.
// 다른 지역으로 가는 길목에서는 길이 지평선까지 이어진다 — 지역에서 지역으로, 땅을 밟고 걸어가는 느낌.
import * as THREE from 'three';
import { W, H, T, WATER } from './map.js';
import { hash } from './pixelart.js';
import { meshVox, voxMat } from './voxel.js';
import * as VM from './voxmodels.js';

const R = 30; // how far the land runs past the edge
function noise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const COL = {
  grass: [0x8cbd68, 0x6c9c55, 0x4e7a3e], meadow: [0xa9a65c, 0x86844a, 0x5e6a36], sand: [0xf0e4be, 0xd8c89a, 0x9aa070],
  rock: [0x5c6270, 0x474c58, 0x3a4048], soil: [0x6e4e36, 0x5a4a30, 0x4e6a3a], path: [0xe4cc96, 0xd2b882, 0xc8ac78],
};
const kindOf = (t, inland) => (t === T.SAND || t === T.SHALLOW ? 'sand' : t === T.ROCK || t === T.LIME ? 'rock' : t === T.SOIL || t === T.FIELD ? 'soil' : t === T.PATH || t === T.YARD ? 'path' : inland ? 'meadow' : 'grass');

export function buildSkirt(scene, map) {
  if (map.cave) return null;
  const inland = !!map.inland;
  const at = (x, y) => map.at(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y)));
  // roads leaving the map: corridors that keep going past the edge
  const roads = (map.exits ?? []).map((e) => {
    const T2 = e.tiles ?? Array.from({ length: e.x1 - e.x0 + 1 }, (_, i) => [e.x0 + i, e.y]);
    const xs = T2.map(([x]) => x), ys = T2.map(([, y]) => y), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
    const side = x0 <= 0 ? 'w' : x1 >= W ? 'e' : y0 <= 0 ? 'n' : 's';
    return { side, a0: side === 'w' || side === 'e' ? y0 : x0, a1: side === 'w' || side === 'e' ? y1 : x1, sea: e.need === 'final' };
  });
  // how much of a road (0..1) a point outside the map is on
  function roadAt(x, z) {
    let best = 0;
    for (const r of roads) {
      if (r.sea) continue;
      const out = r.side === 'w' ? -x : r.side === 'e' ? x - W : r.side === 'n' ? -z : z - H; if (out < -0.01) continue;
      const along = r.side === 'w' || r.side === 'e' ? z : x, mid = (r.a0 + r.a1) / 2, half = (r.a1 - r.a0) / 2 + 0.15 + out * 0.03;
      const wig = Math.sin(out * 0.35) * Math.min(1, out / 6) * 1.2; // the road bends a little once it's away from the map
      best = Math.max(best, 1 - THREE.MathUtils.smoothstep(Math.abs(along - mid - wig), half, half + 0.7));
    }
    return best;
  }
  // land (1) or sea (0) beyond this point, judged from a stretch of the nearest edge
  function landAt(x, z) {
    if (inland) return 1;
    const cx = Math.floor(Math.max(0, Math.min(W - 1, x))), cz = Math.floor(Math.max(0, Math.min(H - 1, z)));
    let n = 0, l = 0;
    for (let k = -3; k <= 3; k++) { const tx = x < 0 || x > W ? cx : cx + k, tz = x < 0 || x > W ? cz + k : cz; n++; if (!WATER(at(tx, tz))) l++; }
    return l / n;
  }
  const dOut = (x, z) => Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - H));
  function height(x, z) {
    const d = dOut(x, z); if (d <= 0) return 0;
    const L = THREE.MathUtils.smoothstep(landAt(x, z), 0.3, 0.7), rd = roadAt(x, z), n = noise(x * 0.17, z * 0.17, 7);
    let land = d < 1.2 ? 0 : Math.min(6, ((d - 1.2) / 9) ** 1.35 * 4.2) * (0.55 + 0.9 * n) + Math.sin(x * 0.4 + z * 0.3) * 0.08 * Math.min(1, d / 3);
    land = land * (1 - rd * 0.85);
    return land * L + -1.4 * (1 - L) * Math.min(1, d / 2);
  }
  function colorAt(x, z, h, out) {
    const cx = Math.max(0, Math.min(W - 1, Math.floor(x))), cz = Math.max(0, Math.min(H - 1, Math.floor(z)));
    let k = kindOf(at(cx, cz), inland);
    if (WATER(at(cx, cz))) k = 'sand';
    const d = dOut(x, z); if (d > 3 && k !== 'rock') k = inland ? 'meadow' : 'grass'; // further out, the shore gives way to fields
    const P = COL[k], n = noise(x * 0.5, z * 0.5, 3);
    const c = new THREE.Color(P[0]).lerp(new THREE.Color(P[1]), n * 0.7).lerp(new THREE.Color(P[2]), Math.min(1, h / 5) * 0.8);
    const rd = roadAt(x, z); if (rd > 0) c.lerp(new THREE.Color(n > 0.5 ? COL.path[0] : COL.path[1]), rd);
    if (landAt(x, z) < 0.5) c.lerp(new THREE.Color(0x3a5a66), 0.6); // seabed under the water
    out.copy(c);
  }

  // ---- ground: a heightfield ring around the map
  const nx = W + 2 * R, nz = H + 2 * R;
  const g = new THREE.PlaneGeometry(nx, nz, nx, nz); g.rotateX(-Math.PI / 2); g.translate(W / 2, 0, H / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = height(x, z); p.setY(i, h); colorAt(x, z, h, c); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = g.index.array, keep = [];
  for (let k = 0; k < idx.length; k += 3) {
    const cxm = (p.getX(idx[k]) + p.getX(idx[k + 1]) + p.getX(idx[k + 2])) / 3, czm = (p.getZ(idx[k]) + p.getZ(idx[k + 1]) + p.getZ(idx[k + 2])) / 3;
    if (cxm > 0.02 && cxm < W - 0.02 && czm > 0.02 && czm < H - 0.02) continue; // the map itself draws the inside
    keep.push(idx[k], idx[k + 1], idx[k + 2]);
  }
  g.setIndex(keep); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const ground = new THREE.Mesh(g, mat); ground.receiveShadow = true; ground.position.y = -0.005; scene.add(ground);

  // ---- trees, rocks and grass on the land beyond, thicker the further out (never on the road)
  const S = 1 / 16, E = 1 / 8;
  const kinds = [
    { geos: [31, 32, 33].map((k) => meshVox(VM.pine(k), S)), p: inland ? 0.07 : 0.1, sc: [1.1, 1.7], min: 2.2 },
    { geos: [41, 42].map((k) => meshVox(VM.rock(k, 5), E)), p: 0.05, sc: [0.6, 1.4], min: 1.5 },
    { geos: [51, 52, 53].map((k) => meshVox(VM.tuft(k), S)), p: 0.22, sc: [1, 1.6], min: 0.8 },
  ];
  const lists = kinds.map((k) => k.geos.map(() => []));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let z = -R + 1; z < H + R - 1; z++) for (let x = -R + 1; x < W + R - 1; x++) {
    const cx = x + 0.5, cz = z + 0.5, d = dOut(cx, cz); if (d < 0.8) continue;
    if (landAt(cx, cz) < 0.6 || roadAt(cx, cz) > 0.05 || roadAt(cx + 1.5, cz) > 0.05 || roadAt(cx - 1.5, cz) > 0.05 || roadAt(cx, cz + 1.5) > 0.05 || roadAt(cx, cz - 1.5) > 0.05) continue;
    const r = hash(x, z, 91), dens = Math.min(1.6, 0.5 + d / 10);
    let acc = 0;
    for (let k = 0; k < kinds.length; k++) {
      const K = kinds[k]; acc += K.p * dens;
      if (r < acc && d >= K.min) {
        const j = Math.floor(hash(x, z, 92) * K.geos.length), s = K.sc[0] + (K.sc[1] - K.sc[0]) * hash(x, z, 93);
        const px = cx + (hash(x, z, 94) - 0.5) * 0.6, pz = cz + (hash(x, z, 95) - 0.5) * 0.6;
        m4.compose(new THREE.Vector3(px, height(px, pz) - 0.02, pz), q.setFromAxisAngle(up, hash(x, z, 96) * 6.28), new THREE.Vector3(s, s, s));
        lists[k][j].push(m4.clone()); break;
      }
    }
  }
  const meshes = [];
  kinds.forEach((K, k) => K.geos.forEach((geo, j) => {
    const L = lists[k][j]; if (!L.length) return;
    const im = new THREE.InstancedMesh(geo, voxMat, L.length); L.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = k === 0; im.receiveShadow = true;
    scene.add(im); meshes.push(im);
  }));
  return { ground, material: mat, meshes };
}
