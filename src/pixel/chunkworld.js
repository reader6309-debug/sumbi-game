// 열린 섬 그리기: 플레이어 둘레만 32×32칸 조각(chunk)으로 자세히 만들고, 멀리는 섬 전체를 낮은 해상도로 그린다.
// 조각마다: 높낮이 땅(픽셀 아트 텍스처) · 밭담 · 초가 · 나무 · 억새 · 바위 · 연대. 멀어지면 버린다.
import * as THREE from 'three';
import { T, WATER } from './map.js';
import { Vox, meshVox, voxMat, halfVox } from './voxel.js';
import * as VM from './voxmodels.js';
import { buildWater, windClock } from './world3d.js';
import { applyXray } from './xray.js';

const CH = 32, PXT = 8;            // tiles per chunk, texture pixels per tile
const NEAR = 2, KEEP = 3;          // chunk rings kept detailed / before unloading
const S = 1 / 16, E = 1 / 8;
const PAL = {
  [T.DEEP]: [0x40586a, 0x3a5062], [T.SEA]: [0x8a9a8a, 0x7e8e80], [T.SHALLOW]: [0xd9cfa2, 0xcfc596], [T.SAND]: [0xf4e8c4, 0xece0b6],
  [T.ROCK]: [0x545a66, 0x4a505c], [T.GRASS]: [0x8cbd68, 0x80b25e], [T.PATH]: [0xdcc28e, 0xd2b884], [T.YARD]: [0xd8bf8a, 0xceb47e],
  [T.SOIL]: [0x6e4e36, 0x664830], [T.FIELD]: [0x9a8a4e, 0x8e7e44], [T.FOREST]: [0x4e6a3a, 0x445e32], [T.MEADOW]: [0xb4a860, 0xaa9e56],
  [T.ALPINE]: [0x86906a, 0x7a8460], [T.ICE]: [0xcfe2ec, 0xbcd2e0], // frozen stream
};
const RANK = { [T.ICE]: 3, [T.DEEP]: 0, [T.SEA]: 1, [T.SHALLOW]: 2, [T.SAND]: 3, [T.ROCK]: 4, [T.SOIL]: 5, [T.FIELD]: 5, [T.MEADOW]: 6, [T.YARD]: 6, [T.PATH]: 7, [T.GRASS]: 7, [T.FOREST]: 8, [T.ALPINE]: 8 };
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

export const SHADOW_LAYER = 30; // seen only by the sun's shadow camera
export function createIslandWorld(scene, map, sky, { snow, eco = false } = {}) {
  sky?.sun?.shadow?.camera.layers.enable(SHADOW_LAYER);
  const { W, H, hash } = map;
  const solidsDyn = new Set(), treeSolid = new Uint8Array(W * H);
  const solids = {
    has(k) { if (solidsDyn.has(k)) return true; const c = k.indexOf(','), x = +k.slice(0, c), y = +k.slice(c + 1); if (!map.inb(x, y)) return true; const i = y * W + x; return map.solidBits[i] === 1 || treeSolid[i] === 1; },
    add(k) { solidsDyn.add(k); }, delete(k) { solidsDyn.delete(k); },
  };
  const anims = [], lights = [], horses = [];
  const paperMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0xffb060, emissiveIntensity: 0 });
  const mats = { paper: paperMat, pool: new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, depthWrite: false }) };

  // ---- the sea: one water surface over everything, coloured by depth, foam along every shore
  const water = buildWater({ typ: map.typ, PW: W, PH: H }, sky); scene.add(water);

  // ---- the far island: a coarse mesh so Hallasan and the coast are always on the horizon
  const FS = eco ? 6 : 4, fw = Math.floor(W / FS) + 1, fh = Math.floor(H / FS) + 1; // (절전: the far island coarser — it lies under the fog anyway)
  const fpos = new Float32Array(fw * fh * 3), fcol = new Float32Array(fw * fh * 3);
  const c3 = new THREE.Color();
  for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
    const x = Math.min(W - 1, i * FS), y = Math.min(H - 1, j * FS), k = j * fw + i, t = map.at(x, y);
    fpos.set([x + 0.5, Math.max(-3, map.rawH(x, y)) - 0.35, y + 0.5], k * 3);
    c3.setHex((PAL[t] ?? PAL[T.GRASS])[0]); if (WATER(t)) c3.setHex(0x2e4a5a); fcol.set([c3.r, c3.g, c3.b], k * 3);
  }
  const fidx = []; for (let j = 0; j < fh - 1; j++) for (let i = 0; i < fw - 1; i++) { const a = j * fw + i, b = a + 1, c = a + fw, d = c + 1; fidx.push(a, c, b, b, c, d); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fcol, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
  const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const farU = { uC: { value: new THREE.Vector2() }, uR: { value: (NEAR + 0.5) * CH } };
  farMat.onBeforeCompile = (sh) => { // the detailed chunks draw the middle; the coarse island only the distance
    Object.assign(sh.uniforms, farU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFarW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFarW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFarW; uniform vec2 uC; uniform float uR;').replace('void main() {', 'void main() {\n if (max(abs(vFarW.x - uC.x), abs(vFarW.z - uC.y)) < uR) discard;');
  };
  snow?.(farMat, 'ground');
  const far = new THREE.Mesh(fg, farMat); far.receiveShadow = true; scene.add(far);

  // ---- shared voxel geometry for decorations
  const geoOf = (v, s) => meshVox(v, s, [0, 0, 0], { greedy: true }); // same picture, flat same-colour runs as one quad
  // each has a lighter twin for things further than a short walk away: the same tree built at half the voxel detail
  // (a 곰솔 is ~10 000 triangles up close, ~2 500 from afar — at that distance a voxel is under two pixels either way)
  // and a third, lighter still, for the far hillsides deep in the haze (each voxel there is a pixel or two at most)
  const LO = new Map(), LO2 = new Map();
  const twin = (hi, lo, lo2) => { LO.set(hi, lo); if (lo2) LO2.set(hi, lo2); return hi; };
  const G = {
    pine: [11, 12, 13, 14].map((k) => { const l = VM.pine(k, 1); return twin(geoOf(VM.pine(k), S), geoOf(l, E), geoOf(halfVox(l, 2), E * 2)); }),
    broad: [1, 2, 3].map((k) => { const l = VM.camellia(k, 1); return twin(geoOf(VM.camellia(k), S), geoOf(l, E), geoOf(halfVox(l, 2), E * 2)); }),
    rock: [21, 22, 23].map((k) => { const v = VM.rock(k, 5); return twin(geoOf(v, E), geoOf(halfVox(v, 3), E * 2)); }),
    tuft: [1, 2, 3, 4].map((k) => geoOf(VM.tuft(k), S)),
    eoksae: [1, 2, 3, 4].map((k) => { const v = halfVox(VM.eoksae(k)); return twin(geoOf(VM.eoksae(k), S), geoOf(v, E), geoOf(halfVox(v), E * 2)); }),
    radish: [1, 2].map((k) => geoOf(VM.radish(k), S)),
  };
  // full detail within 16 tiles of you, the light twin to 44, the lightest beyond.
  // 절전: full detail only right round you (8), the light twin to 26 — past that a tree is a few dozen pixels and the tilt-shift blurs it anyway
  let HI_R = eco ? 8 : 16, MID_R = eco ? 26 : 44, ECO = eco;
  const windMat = voxMat.clone();
  windMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windClock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp0 = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 wp0 = vec3(0.0);
      #endif
      float hh = max(position.y, 0.0); float gust = 0.6 + 0.4 * sin(uWind * 0.8 + wp0.x * 0.15 + wp0.z * 0.1);
      transformed.x += sin(uWind * 2.1 + wp0.x * 0.9 + wp0.z * 0.6) * gust * hh * hh * 0.22; transformed.z += cos(uWind * 1.7 + wp0.x * 0.5) * gust * hh * hh * 0.12;`);
  };
  snow?.(windMat); applyXray(windMat); applyXray(paperMat);
  const houseGeo = [0, 1, 2, 3].map((k) => { const { V, P } = VM.choga(5, 3, k); return { v: geoOf(V, S), p: geoOf(P, S) }; });

  // ---- one chunk
  const chunks = new Map();
  const surf = (x, z) => map.surface(x, z);
  function bakeTexture(cx, cy) {
    const n = CH + 1, size = n * PXT, cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'), img = g.createImageData(size, size), d = img.data;
    const x0 = cx * CH, y0 = cy * CH;
    for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
      const X = x0 + tx, Y = y0 + ty, t = map.at(X, Y), pal = PAL[t] ?? PAL[T.GRASS], base = rgb(pal[0]), alt = rgb(pal[1]);
      const r = RANK[t] ?? 5, up = map.at(X, Y - 1), lf = map.at(X - 1, Y), dn = map.at(X, Y + 1), rt = map.at(X + 1, Y);
      const e = map.rawH(X, Y), cool = Math.min(0.18, Math.max(0, e - 8) * 0.006);
      for (let py = 0; py < PXT; py++) for (let px = 0; px < PXT; px++) {
        const gx = X * PXT + px, gy = Y * PXT + py, h = hash(gx, gy, 5);
        let c = h < 0.5 ? base : alt, k = 1 + (hash(gx >> 1, gy >> 1, 6) - 0.5) * 0.12;
        if (h > 0.93) k *= 1.12; else if (h < 0.05) k *= 0.86;                                            // speckles
        if (t === T.FIELD && (gy % 3 === 0)) k *= 0.82;                                                    // furrows
        if (t === T.SOIL && (gy % 2 === 0) && (gx % 4 < 2)) { c = [96, 140, 70]; k = 1; }                  // 무 leaves in rows
        if (t === T.MEADOW && hash(gx, gy, 7) > 0.8) c = [214, 200, 150];                                  // pale 억새 plumes
        if (t === T.FOREST && hash(gx >> 1, gy >> 1, 8) > 0.82) c = [104, 82, 56];                          // leaf litter
        if (t === T.ROCK && hash(gx >> 1, gy >> 1, 9) > 0.86) c = [40, 42, 48];                             // pores in the basalt
        // a darker rim where a lower ground type meets this one (the classic tile edge)
        if ((py === 0 && (RANK[up] ?? 5) > r) || (px === 0 && (RANK[lf] ?? 5) > r) || (py === PXT - 1 && (RANK[dn] ?? 5) > r) || (px === PXT - 1 && (RANK[rt] ?? 5) > r)) k *= 0.78;
        const o = ((ty * PXT + py) * size + tx * PXT + px) * 4;
        d[o] = Math.min(255, c[0] * k * (1 - cool * 0.5)); d[o + 1] = Math.min(255, c[1] * k * (1 - cool * 0.2)); d[o + 2] = Math.min(255, c[2] * k * (1 + cool)); d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }
  function groundGeo(cx, cy) {
    const n = CH + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), ind = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = cx * CH + i, Y = cy * CH + j, k = j * n + i;
      pos.set([X + 0.5, map.rawH(Math.min(W - 1, X), Math.min(H - 1, Y)), Y + 0.5], k * 3);
      uv.set([(i + 0.5) / n, 1 - (j + 0.5) / n], k * 2);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; ind.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
    return g;
  }
  function buildChunk(cx, cy) {
    const grp = new THREE.Group(), own = [];
    const tex = bakeTexture(cx, cy), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }); snow?.(mat, 'ground');
    const gm = new THREE.Mesh(groundGeo(cx, cy), mat); gm.receiveShadow = true; gm.userData.tag = 'ground'; grp.add(gm); own.push(gm.geometry, tex, mat);
    // decorations
    const lists = new Map(); const put = (geo, x, z, s = 1, ry = 0, m = voxMat, dy = 0) => { const key = geo.uuid + m.uuid; if (!lists.has(key)) lists.set(key, { geo, m, list: [] }); lists.get(key).list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, surf(x, z) + dy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s))); };
    const wallV = new Vox(); let walls = 0;
    const x0 = cx * CH, y0 = cy * CH;
    for (let y = y0; y < y0 + CH; y++) for (let x = x0; x < x0 + CH; x++) {
      if (!map.inb(x, y)) continue;
      const i = y * W + x, t = map.typ[i], r = hash(x, y, 41), r2 = hash(x, y, 42), wx = x + 0.3 + r2 * 0.4, wz = y + 0.3 + hash(x, y, 43) * 0.4;
      if (map.distMask?.[i]) continue; // hand-made places draw their own walls, trees and houses
      if (map.keep?.[i]) continue; // a 당's swept ground: its own 돌담 and 신목, nothing else
      if (map.wallBits[i]) { VM.addWallTile(wallV, x, y, { base: Math.round(map.rawH(x, y) * 8) - 2, courses: 3 }); walls++; continue; }
      if (map.solidBits[i] || map.road[i]) { if (map.road[i] && t !== T.SAND && r < 0.03) put(G.tuft[r2 * 4 | 0], wx, wz, 0.8); continue; }
      // no tree trunk may stand where people pass: beside a road, or on the edge of a village (its lanes run out into the island here)
      let open = false; for (let dy = -3; dy <= 3 && !open; dy++) for (let dx = -3; dx <= 3 && !open; dx++) { if (!map.inb(x + dx, y + dy)) continue; const j = (y + dy) * W + x + dx; if (map.distMask?.[j] || (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && map.road[j])) open = true; }
      if (t === T.FOREST) {
        const m = map.rawH(x, y) * 40, dense = (m > 1100 ? 0.12 : 0.3) * (open ? 0.35 : 1);
        if (r < dense) { const big = r2 < 0.5; put(m > 900 || r2 < 0.3 ? G.pine[(r2 * 4) | 0] : G.broad[(r2 * 3) | 0], wx, wz, big ? 1.5 + r * 2 : 1.0 + r * 1.5, r2 * 6.28); if (big && !open) treeSolid[i] = 1; }
        else if (r < dense + 0.12) put(G.tuft[(r2 * 4) | 0], wx, wz, 1.2);
      } else if (t === T.MEADOW) {
        if (r < 0.32) put(G.eoksae[(r2 * 4) | 0], wx, wz, 1.1 + r2 * 0.4, r * 6.28, windMat);
        else if (r < 0.34) put(G.rock[(r2 * 3) | 0], wx, wz, 0.6 + r2 * 0.6, r2 * 6);
      } else if (t === T.GRASS) {
        if (r < 0.06) put(G.tuft[(r2 * 4) | 0], wx, wz, 1); else if (r < 0.075 && map.dCoast[i] > 6 && !open) { put(G.pine[(r2 * 4) | 0], wx, wz, 1.3 + r2, r * 6); treeSolid[i] = 1; }
      } else if (t === T.SOIL) { if (r < 0.5) put(G.radish[(r2 * 2) | 0], x + 0.5, y + 0.5, 1, r * 6); }
      else if (t === T.ROCK) { if (r < 0.1) put(G.rock[(r2 * 3) | 0], wx, wz, 0.5 + r2 * 0.9, r2 * 6); }
      else if (t === T.ALPINE) { if (r < 0.12) put(G.tuft[(r2 * 4) | 0], wx, wz, 0.9); else if (r < 0.15) put(G.pine[(r2 * 4) | 0], wx, wz, 0.7 + r2 * 0.5, r * 6); else if (r < 0.17) put(G.rock[(r2 * 3) | 0], wx, wz, 0.6 + r2 * 0.5, r * 6); }
    }
    const lod = [];
    for (const { geo, m, list } of lists.values()) {
      const grass = G.tuft.includes(geo) || G.eoksae.includes(geo) || G.radish.includes(geo); // tufts and 억새 throw no sun-shadow worth drawing (thousands of them)
      const kind = ['tuft', 'eoksae', 'radish', 'pine', 'broad', 'rock'].find((k) => G[k]?.includes(geo)) ?? 'deco';
      const im = new THREE.InstancedMesh(geo, m, list.length); im.castShadow = !grass; im.receiveShadow = true; im.userData.tag = kind + ':hi'; grp.add(im);
      const loGeo = LO.get(geo);
      if (!loGeo) { list.forEach((mx, k) => im.setMatrixAt(k, mx)); continue; }
      const lo = new THREE.InstancedMesh(loGeo, m, list.length); lo.castShadow = false; lo.receiveShadow = true; lo.userData.tag = kind + ':lo'; grp.add(lo);
      im.castShadow = false;
      if (!grass) { // the sun's shadow of every one of them comes from the light twin: a shadow-only copy no camera ever draws
        const sh = new THREE.InstancedMesh((ECO && LO2.get(geo)) || loGeo, m, list.length); list.forEach((mx, k) => sh.setMatrixAt(k, mx)); // (절전: the lightest twin casts the shadow — at the shadow map's size it is the same silhouette)
        sh.castShadow = true; sh.receiveShadow = false; sh.layers.set(SHADOW_LAYER); grp.add(sh);
      }
      const xz = new Float32Array(list.length * 2); list.forEach((mx, k) => { xz[k * 2] = mx.elements[12]; xz[k * 2 + 1] = mx.elements[14]; });
      const lo2Geo = LO2.get(geo);
      const lo2 = lo2Geo ? new THREE.InstancedMesh(lo2Geo, m, list.length) : null; if (lo2) { lo2.castShadow = false; lo2.receiveShadow = true; lo2.userData.tag = kind + ':lo2'; grp.add(lo2); }
      lod.push({ hi: im, lo, lo2, list, xz, nNear: -1 });
    }
    if (walls) { const wg = meshVox(wallV, E, [0, 0, 0], { greedy: true }); const wm = new THREE.Mesh(wg, voxMat); wm.castShadow = wm.receiveShadow = true; wm.userData.tag = 'walls'; grp.add(wm); own.push(wg); }
    // houses
    for (const h of map.houses) {
      if (h.x < x0 || h.x >= x0 + CH || h.y < y0 || h.y >= y0 + CH) continue;
      const hg = houseGeo[Math.floor(h.seed * 4)], hm = new THREE.Group(); hm.userData.tag = 'house';
      const v = new THREE.Mesh(hg.v, voxMat); v.castShadow = v.receiveShadow = true; hm.add(v); hm.add(new THREE.Mesh(hg.p, paperMat));
      hm.position.set(h.x + h.w / 2, surf(h.x + h.w / 2, h.y + h.d / 2), h.y + h.d / 2); grp.add(hm);
    }
    // 연대: a stone beacon platform
    for (const b of map.towers) {
      if (b.x < x0 || b.x >= x0 + CH || b.y < y0 || b.y >= y0 + CH) continue;
      const v = new Vox(); for (let k = 0; k < 6; k++) v.box(-14 + k, k * 2, -14 + k, 14 - k, k * 2 + 1, 14 - k, (X, Y, Z) => ((X + Y + Z) % 3 ? 0x4a4e58 : 0x5c606a));
      const m = new THREE.Mesh(meshVox(v, E, [0, 0, 0]), voxMat); m.castShadow = true; m.position.set(b.x, surf(b.x, b.y), b.y); grp.add(m); own.push(m.geometry);
    }
    scene.add(grp);
    const c = { grp, own, lod, x0, y0 };
    relodChunk(c, lodAt.x, lodAt.y, true);
    return c;
  }
  // near ones full detail, the rest the light twin — re-sorted only as you walk on
  const lodAt = { x: -1e9, y: -1e9 };
  function relodChunk(c, px, py, force) {
    const dx = Math.max(c.x0 - px, 0, px - (c.x0 + CH)), dy = Math.max(c.y0 - py, 0, py - (c.y0 + CH));
    const dist = Math.hypot(dx, dy);
    for (const L of c.lod) {
      const reach = L.lo2 ? MID_R : HI_R; // past this, everything in the chunk is the lightest it gets
      if (dist > reach + 1 && L.nNear === 0 && !force) continue; // all far, and still all far
      let h = 0, l = 0, l2 = 0; const R2 = HI_R * HI_R, M2 = MID_R * MID_R;
      for (let k = 0; k < L.list.length; k++) {
        const ex = L.xz[k * 2] - px, ez = L.xz[k * 2 + 1] - py, d2 = ex * ex + ez * ez;
        if (d2 < R2) L.hi.setMatrixAt(h++, L.list[k]); else if (d2 < M2 || !L.lo2) L.lo.setMatrixAt(l++, L.list[k]); else L.lo2.setMatrixAt(l2++, L.list[k]);
      }
      L.hi.count = h; L.lo.count = l; L.hi.visible = h > 0; L.lo.visible = l > 0; L.nNear = L.lo2 ? h + l : h;
      L.hi.instanceMatrix.needsUpdate = L.lo.instanceMatrix.needsUpdate = true;
      L.hi.boundingSphere = L.lo.boundingSphere = null; // culled by where they stand now
      if (L.lo2) { L.lo2.count = l2; L.lo2.visible = l2 > 0; L.lo2.instanceMatrix.needsUpdate = true; L.lo2.boundingSphere = null; }
    }
  }
  function relod(px, py) {
    if (Math.hypot(px - lodAt.x, py - lodAt.y) < 3) return;
    lodAt.x = px; lodAt.y = py;
    for (const c of chunks.values()) relodChunk(c, px, py, false);
  }
  function drop(key) { const c = chunks.get(key); if (!c) return; scene.remove(c.grp); for (const o of c.own) o.dispose?.(); c.grp.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); chunks.delete(key); }

  // ---- stream around the focus: nearest first, one chunk per frame
  let lastC = '';
  function update(fx, fz, force = false) {
    relod(fx, fz);
    const ccx = Math.floor(fx / CH), ccy = Math.floor(fz / CH);
    farU.uC.value.set((ccx + 0.5) * CH, (ccy + 0.5) * CH); farU.uR.value = (NEAR + 0.5) * CH - 0.5;
    const key = `${ccx},${ccy}`;
    if (key !== lastC) { lastC = key; for (const k of [...chunks.keys()]) { const [a, b] = k.split(',').map(Number); if (Math.max(Math.abs(a - ccx), Math.abs(b - ccy)) > KEEP) drop(k); } }
    let todo = null, best = 1e9;
    for (let dy = -NEAR; dy <= NEAR; dy++) for (let dx = -NEAR; dx <= NEAR; dx++) {
      const a = ccx + dx, b = ccy + dy; if (a < 0 || b < 0 || a * CH >= W || b * CH >= H) continue;
      const k = `${a},${b}`; if (chunks.has(k)) continue;
      const d = Math.hypot(dx, dy); if (d < best) { best = d; todo = [a, b, k]; }
    }
    // the far mesh covers a ring only once every chunk inside it exists
    const missing = !!todo;
    farU.uR.value = missing ? 0 : (NEAR + 0.5) * CH - 0.5;
    const n = force ? 99 : 1;
    for (let k = 0; k < n && todo; k++) {
      chunks.set(todo[2], buildChunk(todo[0], todo[1]));
      todo = null; best = 1e9;
      for (let dy = -NEAR; dy <= NEAR; dy++) for (let dx = -NEAR; dx <= NEAR; dx++) { const a = ccx + dx, b = ccy + dy; if (a < 0 || b < 0 || a * CH >= W || b * CH >= H) continue; const kk = `${a},${b}`; if (chunks.has(kk)) continue; const d = Math.hypot(dx, dy); if (d < best) { best = d; todo = [a, b, kk]; } }
    }
    if (!todo) farU.uR.value = (NEAR + 0.5) * CH - 0.5;
  }
  // the settings' 화질 switch: new reaches for the detail rings (the shadow twins follow as chunks are rebuilt)
  function setEco(e) { ECO = e; HI_R = e ? 8 : 16; MID_R = e ? 26 : 44; for (const c of chunks.values()) relodChunk(c, lodAt.x, lodAt.y, true); }
  return { ground: far, hill: null, water, solids, lights, anims, mats, matsList: [mats], horses, update, chunks, open: true, setEco };
}
