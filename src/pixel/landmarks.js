// 명소: 섬의 이름난 곳마다 그곳만의 모습 — 가까이 가면 지어지고 멀어지면 치운다.
//  읍성·진성(돌 성벽과 문루) · 관덕정 · 폭포(천지연·정방·천제연) · 주상절리 · 외돌개 · 용두암 · 삼성혈 · 성산 일출봉의 바위 봉우리 ·
//  산방굴 · 비자나무 숲의 늙은 나무 · 도깨비도로 · 형제섬. 모두 조선 때 있던 자연과 고을만.
import * as THREE from 'three';
import { Vox, voxMesh, meshVox, voxMat } from './voxel.js';
import * as VM from './voxmodels.js';
import { WATER } from './map.js';

const E = 1 / 8, S16 = 1 / 16;
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const BAS = (x, y, z) => { const r = h3(x, y, z); return r < 0.12 ? 0x23262c : r < 0.55 ? 0x33373f : r < 0.9 ? 0x40444d : 0x50555f; };

function column(seed, h, R = 3.3) { // a basalt column (주상절리): hexagonal, jointed, broken crown
  const v = new Vox(), top = h - 1 - Math.floor(h3(seed, 7, 1) * 3);
  for (let y = 0; y < h; y++) for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
    const q = Math.max(Math.abs(x) * 0.866 + Math.abs(z) * 0.5, Math.abs(z)); if (q > R) continue;
    if (y > top && h3(x, y, z + seed) < 0.55) continue;
    v.set(x, y, z, y % 7 === 0 && q > R - 1.1 ? 0x1c1e23 : BAS(x + seed, y, z));
  }
  return v;
}
function rock(seed, rx, ry, rz) { const v = new Vox(); v.ball(0, ry, 0, rx, ry, rz, (x, y, z) => BAS(x + seed, y, z)); return v; }

export function createLandmarks(ctx) {
  const { scene, map, world, player } = ctx;
  const { W, H } = map;
  const surf = (x, y) => map.surface(x, y);
  let cur = null; const anim = (f) => cur?.push(f); // each place keeps its own little animations
  const L = [];
  const add = (p, build) => L.push({ x: p.x, y: p.y, p, build, g: null, solids: [] });
  const by = (id) => map.places?.find((q) => q.id === id);

  // ---- 읍성 · 진성: a ring of stacked stone, a gate with its 문루 to the south
  function fortress(p, size = 9) {
    return (G, solid) => {
      const v = new Vox(), cx = Math.round(p.x), cy = Math.round(p.y);
      for (let a = 0; a < 360; a += 2) {
        const r = a * Math.PI / 180, sq = 1 / Math.max(Math.abs(Math.cos(r)), Math.abs(Math.sin(r))) ** 0.6; // a rounded square
        const x = Math.round(cx + Math.cos(r) * size * sq), y = Math.round(cy + Math.sin(r) * size * sq);
        if (Math.sin(r) > 0.985) continue; // the south gate (its 문루)
        if (Math.abs(Math.cos(r)) > 0.985) continue; // east and west gates: open ways through, as the 진성 had
        if (map.inb(x, y) && !WATER(map.typ[map.idx(x, y)]) && !map.road?.[map.idx(x, y)]) { VM.addWallTile(v, x, y, { base: Math.round(surf(x + 0.5, y + 0.5) * 8) - 2, courses: 6 }); solid(x, y); } // a road through the wall keeps its way open
      }
      const m = new THREE.Mesh(meshVox(v, E, [0, 0, 0]), voxMat); m.castShadow = m.receiveShadow = true; G.add(m);
      // 문루: two stone piers and a tiled roof over the gate
      const gx = cx, gy = cy + size + 0.5, gh = surf(gx + 0.5, gy);
      const roof = new Vox();
      for (const s of [-2, 2]) roof.box(s * 8 - 3, 0, -3, s * 8 + 3, 14, 3, (x, y, z) => BAS(x, y, z));
      roof.box(-20, 15, -6, 20, 16, 6, 0x5a2a20); for (let k = 0; k < 4; k++) roof.box(-22 + k, 17 + k, -8 + k, 22 - k, 17 + k, 8 - k, k % 2 ? 0x2e3036 : 0x3a3c44);
      for (const s of [-1, 1]) roof.box(s * 14 - 1, 0, -1, s * 14 + 1, 15, 1, 0xa8302a);
      const rm = voxMesh(roof, S16, [0, 0, 0]); rm.position.set(gx + 0.5, gh, gy); G.add(rm);
      for (const dx of [-1, 0, 1]) solid(gx + dx, cy + size); // the 문루 stands on the gate row itself: its piers and low roof are solid, so nobody stands inside them
    };
  }
  // ---- 관덕정: a broad pavilion on a stone platform, red pillars, a deep hipped roof
  function pavilion(p) {
    return (G, solid) => {
      const v = new Vox(), X = Math.round(p.x) + 2, Y = Math.round(p.y) - 2;
      v.box(-26, 0, -18, 26, 3, 18, (x, y, z) => BAS(x, y, z));
      for (let i = -3; i <= 3; i++) for (const z of [-14, 14]) v.box(i * 8 - 1, 4, z - 1, i * 8 + 1, 26, z + 1, 0xa8302a);
      for (const z of [-6, 6]) for (const i of [-3, 3]) v.box(i * 8 - 1, 4, z - 1, i * 8 + 1, 26, z + 1, 0xa8302a);
      v.box(-28, 27, -16, 28, 29, 16, 0x3a6a5a); // 단청 beam
      for (let k = 0; k < 8; k++) v.box(-34 + k * 2, 30 + k * 2, -22 + k * 2, 34 - k * 2, 31 + k * 2, 22 - k * 2, k % 2 ? 0x2e3036 : 0x3c3e46);
      v.box(-14, 46, -2, 14, 47, 2, 0x26282c);
      const m = voxMesh(v, S16, [0, 0, 0]); m.position.set(X + 0.5, surf(X + 0.5, Y + 0.5), Y + 0.5); G.add(m);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) === 2 || Math.abs(dy) === 1) solid(X + dx, Y + dy);
    };
  }
  // ---- 폭포: a black cliff with columns, a white falling sheet, a pool and mist
  function waterfall(p, height = 3.2, width = 2.2) {
    return (G, solid) => {
      const X = Math.round(p.x), Y = Math.round(p.y) - 2, base = surf(X + 0.5, Y + 2.5);
      for (let i = -4; i <= 4; i++) { const c = voxMesh(column(i * 7 + 3, Math.round((height + 0.8 + h3(i, 1, 2) * 0.8) * 8)), E, [0, 0, 0]); c.position.set(X + 0.5 + i * 0.75, base - 0.3, Y + 0.2 + Math.abs(i) * 0.12); G.add(c); solid(X + i, Y); }
      const tc = document.createElement('canvas'); tc.width = 32; tc.height = 128; const g = tc.getContext('2d');
      for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) { const r = h3(x, y, 3); g.fillStyle = r < 0.3 ? 'rgba(200,230,240,.75)' : r < 0.8 ? 'rgba(240,250,255,.9)' : 'rgba(170,210,225,.6)'; g.fillRect(x, y, 1, 1); }
      const t = new THREE.CanvasTexture(tc); t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(width, height + 0.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.92, depthWrite: false }));
      sheet.position.set(X + 0.5, base + height / 2 - 0.1, Y + 0.9); G.add(sheet);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f6a7a, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 }));
      pool.scale.set(1.3, 1, 0.8); pool.position.set(X + 0.5, base + 0.04, Y + 2.2); G.add(pool);
      const foam = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.0, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
      foam.position.set(X + 0.5, base + 0.07, Y + 1.3); G.add(foam);
      for (let dy = 1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) solid(X + dx, Y + dy);
      anim((tt) => { t.offset.y = -tt * 1.6; foam.scale.setScalar(1 + Math.sin(tt * 6) * 0.08); foam.material.opacity = 0.4 + Math.sin(tt * 5) * 0.1; });
    };
  }

  // ---- 큰 폭포 (정방 · 천지연), modelled on the real places:
  //  정방 — a tall, dark sea-cliff of jointed basalt, brown-grey and streaked, 곰솔 on its brow; the water leaps from a notch
  //         in two white streams straight down onto the boulders of the shore and runs into the sea (a rainbow in the spray).
  //  천지연 — a deep half-bowl of black basalt in a gorge choked with green: thin threads down its left, two falls on its right
  //         (a slim one and the main one) into a still emerald pool, pale boulders at the water's edge.
  const GF = {
    jeongbang: { w: 22, h: 6.2, d: 6, front: 3, rock: [0x2c2e33, 0x3a3c42, 0x4a4b50, 0x5a5550, 0x6a5e54, 0x4e4038], lichen: 0x7a7468, moss: [0x3f6a2c, 0x527a34], top: [0x47702e, 0x5a8a38, 0x3c6428], trees: 'pine', falls: [[0.7, 1.6, 1.0], [-0.75, 0.85, 0.85]], trickles: [], pool: false },
    cheonjiyeon: { w: 17, h: 5.4, d: 7, front: 6, rock: [0x232529, 0x2e3035, 0x3a3c41, 0x484a4e, 0x5e6260, 0x707670], lichen: 0x8e958a, moss: [0x3a6a2a, 0x4e8a36, 0x2f5a22], top: [0x3f7a2c, 0x56963a, 0x6aa844, 0x2f6324], trees: 'broad', falls: [[3.2, 1.1, 1.0], [1.7, 0.42, 0.9]], trickles: [-1.2, -2.0, -2.6, -3.3], pool: true },
  };
  // where it stands: 정방 on the shore (its feet in the surf), 천지연 nearby in the open — never on a 당, a boss's ground or a village
  function fallsSite(p, kind) {
    const C = GF[kind], hw = Math.ceil(C.w / 2) + 1;
    const ok = (cx, fy) => {
      for (let y = fy - C.d - 1; y <= fy + C.front + 6; y++) for (let x = cx - hw; x <= cx + hw; x++) { // (and a few rows of open ground in front to stand and look from)
        if (!map.inb(x, y)) return false; const i = map.idx(x, y);
        if (map.distMask?.[i] || map.keep?.[i]) return false;
        if (y > fy + C.front + 1) continue;
        if (y <= fy && WATER(map.typ[i])) return false; // the cliff stands on dry land
        if (kind === 'cheonjiyeon' && WATER(map.typ[i])) return false;
      }
      return true;
    };
    const X0 = Math.round(p.x), Y0 = Math.round(p.y);
    if (kind === 'jeongbang') { // the shore below the place: the cliff's foot two or three tiles from the sea
      let best = null, bd = 1e9;
      for (let dx = -18; dx <= 18; dx++) for (let dy = -6; dy <= 26; dy++) {
        const cx = X0 + dx, fy = Y0 + dy; if (!map.inb(cx, fy + 4)) continue;
        if (WATER(map.typ[map.idx(cx, fy + 1)]) || !WATER(map.typ[map.idx(cx, fy + 3)])) continue;
        const d = Math.abs(dx) * 1.5 + Math.abs(dy); if (d < bd && ok(cx, fy)) { bd = d; best = [cx, fy]; }
      }
      if (best) return best;
    }
    for (let d = 0; d <= 40; d += 2) for (let k = 0; k < Math.max(1, 8 * d); k++) {
      const a = (k / Math.max(1, 8 * d)) * Math.PI * 2, cx = Math.round(X0 + Math.cos(a) * d), fy = Math.round(Y0 + Math.sin(a) * d);
      if (ok(cx, fy)) return [cx, fy];
    }
    return [X0, Y0];
  }
  // the falling water: streaks of white that pour down, two layers sliding at different speeds (so it shimmers, not slides)
  function fallTex(seed) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
    for (let x = 0; x < 64; x++) {
      const col = h3(x, seed, 1), base = 0.45 + col * 0.55;
      for (let y = 0; y < 256; y++) {
        const clump = 0.55 + 0.45 * Math.sin(y * 0.09 + h3(x, 3, seed) * 6.28) * Math.sin(y * 0.023 + col * 9);
        const a = Math.max(0, Math.min(1, base * (0.55 + clump * 0.6) - (h3(x, y >> 3, seed) < 0.08 ? 0.5 : 0)));
        const w = 225 + Math.round(30 * h3(x, y, seed + 2));
        g.fillStyle = `rgba(${w - 18},${w - 4},${w},${a.toFixed(3)})`; g.fillRect(x, y, 1, 1);
      }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; return t;
  }
  function sheet(width, height, lip, tex, opacity, rep) { // leaps out over the lip, then drops and spreads
    const geo = new THREE.PlaneGeometry(width, height, 2, 16), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), t = Math.min(1, Math.max(0, 1 - (y / height + 0.5))); // 0 at the lip, 1 at the foot (clamped: a hair past the foot made pow() of a negative — NaN — in the thin trickles)
      P.setX(i, P.getX(i) * (1 + t * 0.45)); P.setZ(i, lip * Math.pow(1 - t, 2.2) + t * 0.15);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.noShadow = true; tex.repeat.set(rep[0], rep[1]); return m;
  }
  function softDot() {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(240,248,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
  }
  function grandFalls(kind, cx, fy) {
    const C = GF[kind], J = kind === 'jeongbang';
    return (G, solid) => {
      const HW = C.w * 4, HV = Math.round(C.h * 8), DV = C.d * 8; // in voxels (1/8 tile)
      let base = 1e9; for (let x = cx - C.w / 2; x <= cx + C.w / 2; x++) base = Math.min(base, surf(x + 0.5, fy + 0.5)); base -= 0.35;
      const fallsX = C.falls.map((f) => f[0] * 8); // voxel x of each fall
      // the face: where along z (north is −) the rock front stands at column x, height y
      const sm = (x, f, sd) => { const i = Math.floor(x / f), t = x / f - i, a = h3(i, sd, 1), b = h3(i + 1, sd, 1); return a + (b - a) * t * t * (3 - 2 * t); }; // smooth 1-D noise
      // 정방: a long wall with great buttresses; 천지연: a deep half-bowl whose arms come round the pool
      const bowl = (x) => J ? Math.round((sm(x + 300, 11, 3) - 0.5) * 7 - 3 * Math.exp(-(((x - fallsX[0]) / 20) ** 2)))
        : -Math.round(30 * (1 - (x / HW) ** 2) + (sm(x + 300, 9, 4) - 0.5) * 4);
      const colW = 3;
      const faceZ = (x, y) => {
        const ci = Math.floor((x + 400) / colW), jag = Math.floor(h3(ci, Math.floor(y / (J ? 9 : 6)), J ? 5 : 6) * (J ? 4 : 3)); // the columns stand proud or sunk, in courses
        let z = bowl(x) - jag;
        for (const fx of fallsX) if (Math.abs(x - fx) < 6) z -= Math.round(3 * (1 - Math.abs(x - fx) / 6)); // a worn slot behind each fall
        if (y > HV - 4) z += 1; // the brow overhangs a little
        return z;
      };
      const topAt = (x, z) => { // a ragged brow; it rolls down to the ground at the sides and behind like a hillside
        const ex = Math.min(1, (HW - Math.abs(x)) / (J ? 26 : 34)), ez = Math.min(1, (z + DV) / 26);
        let k = Math.min(ex, ez); k = k * k * (3 - 2 * k);
        let h = Math.round((HV + (sm(x + 500, 13, 8) - 0.5) * (J ? 6 : 10)) * k + (h3(x >> 2, z >> 2, 7) - 0.5) * 2);
        for (const fx of fallsX) if (Math.abs(x - fx) < 4 && z > -10) h -= 2 + (z > -4 ? 1 : 0); // the notch the water pours from
        return h;
      };
      const solidAt = (x, y, z) => y >= 0 && y <= topAt(x, z) && z <= faceZ(x, y) && z >= -DV && Math.abs(x) <= HW;
      const v = new Vox();
      const wet = (x) => fallsX.some((fx) => Math.abs(x - fx) < 5);
      const rockCol = (x, y, z) => {
        const r = h3(x, y, z), ci = Math.floor((x + 400) / colW);
        if ((x + 400) % colW === 0 && r < 0.7) return 0x18191c; // the joint between columns
        if (wet(x) && y < HV - 2) return r < 0.5 ? 0x15171a : 0x22252a; // black and wet behind the water
        if (h3(ci, y >> 3, 11) < (J ? 0.18 : 0.26) && r < 0.8) return C.lichen; // pale weathered patches
        return C.rock[Math.floor(h3(ci, y >> 2, z) * C.rock.length * 0.999)];
      };
      for (let x = -HW; x <= HW; x++) for (let z = -DV; z <= 3; z++) {
        const top = topAt(x, z); if (top < 0) continue;
        for (let y = 0; y <= top; y++) {
          if (!solidAt(x, y, z)) continue;
          const open = !solidAt(x + 1, y, z) || !solidAt(x - 1, y, z) || !solidAt(x, y + 1, z) || !solidAt(x, y, z + 1) || !solidAt(x, y, z - 1) || (y > 0 && !solidAt(x, y - 1, z));
          if (!open) continue;
          const exposedUp = !solidAt(x, y + 1, z);
          let c;
          if (y >= top - 1 && exposedUp) c = C.top[Math.floor(h3(x, z, 3) * C.top.length * 0.999)]; // the green brow
          else if (exposedUp) c = C.moss[Math.floor(h3(x, y, z) * C.moss.length * 0.999)]; // moss on every ledge
          else c = rockCol(x, y, z);
          v.set(x, y, z, c);
        }
      }
      // ivy and fern hanging down the face from the brow (and from ledges on 천지연)
      for (let x = -HW + 6; x <= HW - 6; x += 1) {
        if (wet(x) || h3(x, 5, 9) > (J ? 0.32 : 0.7)) continue;
        const len = 3 + Math.floor(h3(x, 6, 9) * (J ? 14 : 22)), top = topAt(x, faceZ(x, HV - 2)) - 1;
        for (let k = 0; k < len; k++) { const y = top - k; if (y < 1) break; const z = faceZ(x, y) + 1; if (!v.has(x, y, z)) v.set(x, y, z, C.moss[(k + x) % C.moss.length]); }
      }
      const cm = new THREE.Mesh(meshVox(v, E, [0, 0, 0]), voxMat); cm.position.set(cx + 0.5, base, fy + 1); G.add(cm);
      // the land the cliff covers is rock: nobody walks into it
      for (let y = fy - C.d; y <= fy; y++) for (let x = Math.floor(cx - C.w / 2); x <= Math.ceil(cx + C.w / 2); x++) {
        const xv = Math.round((x + 0.5 - cx - 0.5) * 8), zv = Math.round((y + 0.5 - fy - 1) * 8);
        if (Math.abs(xv) <= HW && zv <= faceZ(xv, 6) + 2 && topAt(xv, zv) > 6) solid(x, y);
      }
      // trees on the brow: 곰솔 on 정방, a crowd of evergreen broadleaves round 천지연
      const nT = J ? 9 : 16;
      for (let i = 0; i < nT; i++) {
        const u = (i + 0.5) / nT, x = Math.round((u * 2 - 1) * (HW - 8) + (h3(i, 1, 4) - 0.5) * 6);
        if (fallsX.some((fx) => Math.abs(x - fx) < 7)) continue;
        const z = -8 - Math.floor(h3(i, 2, 4) * (J ? 14 : 26)), top = topAt(x, z); if (top < HV * 0.6) continue;
        const t = voxMesh(J ? VM.pine(31 + i) : VM.camellia(41 + i), 1 / 16, [0, 0, 0]);
        t.position.set(cx + 0.5 + x / 8, base + top / 8, fy + 1 + z / 8); t.scale.setScalar(J ? 1.4 + h3(i, 3, 4) * 0.9 : 1.6 + h3(i, 3, 4) * 1.1); t.rotation.y = h3(i, 4, 4) * 6.28; G.add(t);
      }
      // the water itself
      let groundY = -1e9; for (let y = fy + 1; y <= fy + C.front; y++) for (let x = Math.floor(cx - C.w / 3); x <= Math.ceil(cx + C.w / 3); x++) groundY = Math.max(groundY, surf(x + 0.5, y + 0.5));
      if (J) groundY = Math.max(0.05, Math.min(groundY, base + 0.6)); groundY += 0.04; // the water lies on the ground in front, never under it
      const H = C.h + (base - groundY) * 8 / 8 + 0.3;
      const texA = fallTex(J ? 3 : 7), texB = fallTex(J ? 4 : 8), streams = [];
      for (const [fx, w, op] of C.falls) {
        const zF = fy + 1 + (faceZ(fx * 8, HV - 3) + 1) / 8;
        const back = sheet(w * 0.9, H, 0.35, texB.clone(), op * 0.55, [w * 0.8, 1.5]); back.position.set(cx + 0.5 + fx, groundY + H / 2, zF + 0.05);
        const front = sheet(w, H, 0.5, texA.clone(), op * 0.9, [w, 1.2]); front.position.set(cx + 0.5 + fx, groundY + H / 2, zF + 0.18);
        back.material.map.needsUpdate = front.material.map.needsUpdate = true;
        G.add(back, front); streams.push({ back, front, fx, zF, w });
      }
      for (const tx of C.trickles) { // 천지연's left side: threads of water down the black rock
        const zF = fy + 1 + (faceZ(tx * 8, HV - 6) + 1) / 8, th = sheet(0.14 + h3(tx, 1, 1) * 0.1, H - 0.4, 0.05, texB.clone(), 0.55, [0.3, 1.8]);
        th.material.map.needsUpdate = true; th.position.set(cx + 0.5 + tx, groundY + (H - 0.4) / 2, zF + 0.05); G.add(th); streams.push({ back: th, front: th, fx: tx, zF, w: 0.15, thin: true });
      }
      // at its feet: 천지연's emerald pool / 정방's surf-washed boulders
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }); const foams = [];
      if (C.pool) {
        const sh = new THREE.Shape(); const R = [C.w * 0.42, C.front + 1.6];
        for (let k = 0; k <= 40; k++) { const a = Math.PI * (k / 40), r = 1 + (h3(k, 2, 3) - 0.5) * 0.12; const x = Math.cos(a) * R[0] * r, y = -(Math.sin(a) * R[1] * r + 0.3); k ? sh.lineTo(x, y) : sh.moveTo(x, y); } // (−y: laid flat it reaches toward you)
        const deep = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x137e74, roughness: 0.1, metalness: 0.12, transparent: true, opacity: 0.9 }));
        deep.position.set(cx + 0.5 + 0.8, groundY + 0.06, fy + 1.0 - 2.4); G.add(deep);
        const shallow = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x74d8c6, transparent: true, opacity: 0.42, depthWrite: false }));
        shallow.scale.set(1.06, 1, 1.08); shallow.position.set(cx + 0.5 + 0.8, groundY + 0.04, fy + 1.0 - 2.45); shallow.userData.noShadow = true; G.add(shallow);
        for (let y = fy - 2; y <= fy + C.front - 1; y++) for (let x = Math.floor(cx + 0.8 - R[0]); x <= Math.ceil(cx + 0.8 + R[0]); x++) {
          const ex = (x + 0.5 - cx - 1.3) / R[0], ey = (y + 0.5 - (fy + 1 - 2.4)) / R[1]; if (ey >= 0 && ex * ex + ey * ey < 1.0) solid(x, y);
        }
      }
      for (const st of streams) if (!st.thin) for (let k = 0; k < 3; k++) {
        const f = new THREE.Mesh(new THREE.CircleGeometry(st.w * (0.5 + k * 0.35), 18).rotateX(-Math.PI / 2), foamMat.clone()); f.userData.noShadow = true;
        f.position.set(cx + 0.5 + st.fx + (k - 1) * 0.2, groundY + 0.02 + k * 0.01, st.zF + 0.5 + k * 0.25); G.add(f); foams.push({ f, k, ph: h3(st.fx, k, 1) * 6 });
      }
      const boulders = J ? 26 : 7;
      for (let i = 0; i < boulders; i++) {
        const bx = J ? (h3(i, 1, 8) - 0.5) * C.w * 0.9 : C.w * (0.3 + h3(i, 1, 8) * 0.18), bz = J ? 0.6 + h3(i, 2, 8) * (C.front + 0.5) : 1 + h3(i, 2, 8) * (C.front - 1);
        if (!J && i < 2) continue;
        const sz = J ? 3 + Math.floor(h3(i, 3, 8) * 5) : 5 + Math.floor(h3(i, 3, 8) * 4);
        const rv = new Vox(); rv.ball(0, sz * 0.6, 0, sz, sz * 0.7, sz * 0.9, (x, y, z) => J ? BAS(x + i, y, z) : (h3(x, y, z) < 0.3 ? 0x8a877c : h3(x, y, z) < 0.7 ? 0x9e9b90 : 0xb0ada2));
        const bm = voxMesh(rv, E, [0, 0, 0]); bm.position.set(cx + 0.5 + bx, groundY - 0.25, fy + 1 + bz); bm.rotation.y = h3(i, 4, 8) * 6; G.add(bm);
        if (sz > 4) solid(Math.floor(cx + 0.5 + bx), Math.floor(fy + 1 + bz));
      }
      if (J) { // the water runs off the rocks into the sea in white ribbons
        for (let k = 0; k < 4; k++) {
          const r = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + k * 0.15, C.front + 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texB.clone(), transparent: true, opacity: 0.45, depthWrite: false }));
          r.material.map.needsUpdate = true; r.material.map.repeat.set(0.6, 1.5); r.userData.noShadow = true;
          r.position.set(cx + 0.5 + C.falls[0][0] + (k - 1.5) * 0.7, groundY + 0.06, fy + 1 + (C.front + 1.5) / 2 + 0.3); r.rotation.y = (k - 1.5) * 0.12; G.add(r); streams.push({ ribbon: r });
        }
        for (let y = fy + 1; y <= fy + 2; y++) for (let x = Math.floor(cx + C.falls[1][0] - 1); x <= Math.ceil(cx + C.falls[0][0] + 1); x++) solid(x, y); // under the falling water
      }
      // spray: a soft cloud rising and drifting at each foot, and a faint rainbow in 정방's spray
      const N = Math.round((J ? 150 : 110) * (ctx.eco?.() ? 0.55 : 1)), pos = new Float32Array(N * 3), seeds = []; // (절전: a thinner spray)
      for (let i = 0; i < N; i++) { const st = streams[i % C.falls.length]; seeds.push({ x: cx + 0.5 + st.fx + (h3(i, 1, 2) - 0.5) * st.w * 1.6, z: st.zF + 0.4 + h3(i, 2, 2) * 1.2, ph: h3(i, 3, 2), sp: 0.25 + h3(i, 4, 2) * 0.35 }); }
      const mist = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: softDot(), size: ctx.eco?.() ? 0.92 : 1.05, transparent: true, opacity: 0.36, depthWrite: false, color: 0xeef6ff, sizeAttenuation: true }));
      G.add(mist);
      let bow = null;
      if (J) {
        const rg = new THREE.TorusGeometry(2.4, 0.16, 6, 48, Math.PI), cols = [];
        const band = [[1, 0.25, 0.25], [1, 0.6, 0.2], [1, 0.95, 0.3], [0.35, 1, 0.4], [0.3, 0.6, 1], [0.6, 0.35, 1]];
        const P2 = rg.attributes.position; for (let i = 0; i < P2.count; i++) { const r = Math.hypot(P2.getX(i), P2.getY(i)); const b = band[Math.max(0, Math.min(5, Math.floor((r - 2.24) / 0.32 * 6)))]; cols.push(...b); }
        rg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        bow = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
        bow.position.set(cx + 0.5 + C.falls[0][0] - 0.6, groundY + 0.1, fy + 2.2); bow.userData.noShadow = true; G.add(bow);
      }
      anim((tt) => {
        for (const st of streams) {
          if (st.ribbon) { st.ribbon.material.map.offset.y = tt * 0.9; continue; }
          st.front.material.map.offset.y = tt * 1.9; if (st.back !== st.front) st.back.material.map.offset.y = tt * 1.25 + 0.37;
        }
        for (const q of foams) { const k = 0.5 + 0.5 * Math.sin(tt * 4 + q.ph + q.k); q.f.scale.setScalar(0.92 + k * 0.16 + q.k * 0.05); q.f.material.opacity = 0.32 + k * 0.25 - q.k * 0.08; }
        for (let i = 0; i < N; i++) { const s0 = seeds[i], life = (tt * s0.sp + s0.ph) % 1; pos[i * 3] = s0.x + Math.sin(tt * 0.7 + i) * 0.3 * life; pos[i * 3 + 1] = groundY + 0.1 + life * (J ? 2.4 : 1.6); pos[i * 3 + 2] = s0.z + life * 1.1; }
        mist.geometry.attributes.position.needsUpdate = true;
        if (bow) bow.material.opacity = 0.1 + 0.07 * Math.sin(tt * 0.6);
      });
    };
  }
  // ---- 주상절리 · 용머리: hexagonal columns standing along the shore, stepping down into the sea
  function columns(p, n = 14) {
    return (G, solid) => {
      const cx = Math.round(p.x), cy = Math.round(p.y);
      let k = 0;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -8; dx <= 8; dx++) {
        const x = cx + dx, y = cy + dy; if (!map.inb(x, y)) continue; const i = map.idx(x, y), dc = map.dCoast?.[i] ?? 9, wet = WATER(map.typ[i]);
        if (k > n * 3 || h3(x, y, 9) < 0.45 || (!wet && dc > 3) || (wet && (map.dLand?.[i] ?? 9) > 3)) continue;
        const hh = Math.round(10 + h3(x, y, 2) * 22 - (wet ? 6 : 0));
        const c = voxMesh(column(x * 3 + y, hh), E, [0, 0, 0]); c.position.set(x + 0.5 + (h3(x, y, 4) - 0.5) * 0.3, wet ? -0.9 : surf(x + 0.5, y + 0.5) - 0.4, y + 0.5); G.add(c); if (!wet) solid(x, y); k++;
      }
    };
  }
  // ---- 외돌개: one tall rock standing alone in the sea
  function stack(p, hh = 4.6) {
    return (G) => {
      let best = null, bd = 99; for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy; if (!map.inb(x, y) || !WATER(map.typ[map.idx(x, y)])) continue; const d = Math.abs((map.dLand?.[map.idx(x, y)] ?? 9) - 3); if (d < bd) { bd = d; best = [x, y]; } }
      if (!best) return; const v = new Vox();
      for (let y = 0; y < hh * 8; y++) { const r = 4.5 - y * 0.05 + Math.sin(y * 0.4) * 0.6; v.ball(Math.sin(y * 0.11) * 1.2, y + 0.5, 0, r, 0.55, r * 0.9, (x, yy, z) => (yy > hh * 8 - 4 && h3(x, yy, z) < 0.5 ? 0x4a6a3a : BAS(x, yy, z))); }
      const m = voxMesh(v, E, [0, 0, 0]); m.position.set(best[0] + 0.5, -1.2, best[1] + 0.5); G.add(m);
    };
  }
  // ---- 용두암: a dragon's head rearing out of the sea, mouth to the sky
  function dragonRock(p) {
    return (G) => {
      let best = null, bd = 99; for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy; if (!map.inb(x, y) || !WATER(map.typ[map.idx(x, y)])) continue; const d = Math.abs((map.dLand?.[map.idx(x, y)] ?? 9) - 2); if (d < bd) { bd = d; best = [x, y]; } }
      if (!best) return; const v = new Vox();
      for (let t = 0; t <= 1; t += 0.02) { const x = -6 + t * 10, y = t * 26 + Math.sin(t * 3) * 3, z = Math.sin(t * 2.2) * 2, r = 4.2 - t * 1.6; v.ball(x, y, z, r, r, r, (X, Y, Z) => BAS(X, Y, Z)); } // the neck
      v.ball(6, 27, 0, 4.2, 3, 3.4, (X, Y, Z) => BAS(X, Y, Z)); // the head
      v.ball(10, 30, 0, 3, 1.6, 2.6, (X, Y, Z) => BAS(X, Y, Z)); v.ball(10, 26, 0, 2.6, 1.2, 2.2, (X, Y, Z) => BAS(X, Y, Z)); // jaws, open
      v.set(6, 30, 3, 0xd8c8a0); v.set(6, 30, -3, 0xd8c8a0); // eyes worn into the stone
      const m = voxMesh(v, S16 * 1.4, [0, 0, 0]); m.position.set(best[0] + 0.5, -0.9, best[1] + 0.5); m.rotation.y = -0.6; G.add(m);
    };
  }
  // ---- 삼성혈: three holes in the earth, a low wall round them, old pines
  function threeHoles(p) {
    return (G, solid) => {
      const X = Math.round(p.x), Y = Math.round(p.y);
      for (const [dx, dy] of [[-1, 0], [1, -0.4], [0.2, 1]]) { const pit = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x121214 })); pit.position.set(X + 0.5 + dx, surf(X + 0.5, Y + 0.5) + 0.03, Y + 0.5 + dy); G.add(pit); const rim = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a5a48 })); rim.position.copy(pit.position).setY(pit.position.y + 0.01); G.add(rim); }
      const v = new Vox(); for (let a = 0; a < 360; a += 4) { const r = a * Math.PI / 180, x = Math.round(X + Math.cos(r) * 3.5), y = Math.round(Y + Math.sin(r) * 3.5); if (Math.sin(r) > 0.95) continue; VM.addWallTile(v, x, y, { base: Math.round(surf(x + 0.5, y + 0.5) * 8) - 2, courses: 2 }); solid(x, y); }
      const m = new THREE.Mesh(meshVox(v, E, [0, 0, 0]), voxMat); G.add(m);
      for (const [dx, dy] of [[-3, -3], [3, -2.5], [-2.5, 2.5]]) { const t = voxMesh(VM.pine(dx * 7 + dy, 3), S16 * 1.3, [0, 0, 0]); t.position.set(X + dx + 0.5, surf(X + dx, Y + dy), Y + dy + 0.5); G.add(t); }
    };
  }
  // ---- 성산 일출봉: a crown of rock spires round the crater's rim
  function crown(p) {
    return (G) => {
      const r = Math.max(6, (p.r ?? 0.6) * 25 * 0.7);
      for (let a = 0; a < 360; a += 14) {
        const t = a * Math.PI / 180, x = p.x + Math.cos(t) * r, y = p.y + Math.sin(t) * r * 0.9; if (!map.inb(Math.round(x), Math.round(y))) continue;
        const hh = 14 + h3(a, 1, 1) * 18, v = new Vox();
        for (let yy = 0; yy < hh; yy++) { const rr = 3.4 * (1 - yy / hh) + 0.6; v.ball(0, yy + 0.5, 0, rr, 0.55, rr, (X, Y, Z) => (Y > hh - 3 && h3(X, Y, Z) < 0.4 ? 0x5a7a46 : BAS(X + a, Y, Z))); }
        const m = voxMesh(v, E, [0, 0, 0]); m.position.set(x, surf(x, y) - 0.2, y); G.add(m);
      }
    };
  }
  // ---- 산방굴: a dark grotto in the south face of 산방산, a spring dripping inside
  function grotto(p) {
    return (G) => {
      let best = null, bh = -1; for (let dy = 4; dy <= 18; dy++) for (let dx = -6; dx <= 6; dx++) { const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy; if (!map.inb(x, y) || WATER(map.typ[map.idx(x, y)])) continue; const hh = surf(x + 0.5, y + 0.5); const slope = surf(x + 0.5, y - 0.5) - hh; if (slope > 0.6 && hh > bh) { bh = hh; best = [x, y]; } }
      if (!best) return; const [x, y] = best;
      const arch = new THREE.Mesh(new THREE.CircleGeometry(0.9, 18, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0c0c10 })); arch.position.set(x + 0.5, surf(x + 0.5, y) + 0.2, y + 0.1); arch.scale.set(1.3, 1.2, 1); G.add(arch);
      const lamp = new THREE.PointLight(0xffc070, 1.6, 3, 2); lamp.position.set(x + 0.5, surf(x + 0.5, y) + 0.6, y - 0.2); G.add(lamp);
      anim((tt) => { lamp.intensity = 1.4 + Math.sin(tt * 7) * Math.sin(tt * 3.1) * 0.3; });
    };
  }
  // ---- 비자나무 숲: a few very old, very broad trees
  function oldTrees(p) {
    return (G, solid) => {
      for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 3 + h3(k, 2, 3) * 7, x = Math.round(p.x + Math.cos(a) * r), y = Math.round(p.y + Math.sin(a) * r); if (!map.inb(x, y) || WATER(map.typ[map.idx(x, y)])) continue; const t = voxMesh(VM.poknang(3), S16 * 1.6, [0, 0, 0]); t.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); t.rotation.y = a; G.add(t); solid(x, y); }
    };
  }

  // a 진성 whose ring would cut through one of the hand-made places (하도 마을 …) or a boss's ground stands just outside it instead,
  // on the nearest open ground — same 마을, but it no longer walls off the lanes
  const clearOf = (cx, cy, r) => {
    let land = 0, n = 0;
    for (let y = cy - r - 6; y <= cy + r + 6; y++) for (let x = cx - r - 6; x <= cx + r + 6; x++) { // a few tiles of open ground between it and the village
      if (!map.inb(x, y)) return false; const i = map.idx(x, y);
      if (map.distMask?.[i] || map.keep?.[i]) return false;
      if (Math.abs(x - cx) <= r + 2 && Math.abs(y - cy) <= r + 2) { n++; if (!WATER(map.typ[i])) land++; }
    }
    return land > n * 0.7 && !WATER(map.typ[map.idx(cx, cy + r)]); // mostly dry, and a dry gate
  };
  function settle(p, r) {
    const cx = Math.round(p.x), cy = Math.round(p.y);
    if (clearOf(cx, cy, r)) return p;
    for (let d = 2; d <= 48; d += 2) for (let k = 0; k < 8 * d; k++) {
      const a = (k / (8 * d)) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
      if (clearOf(x, y, r)) return { ...p, x, y };
    }
    return p;
  }
  // ---- what stands where
  const P = (id) => by(id);
  for (const [id, r] of [['jocheon', 7], ['byeolbang', 9], ['susan', 8], ['seongeup', 13], ['seogwi', 7], ['daejeong', 11], ['myeongwol', 8], ['aewol', 7]]) { const p0 = P(id); if (!p0) continue; const p = settle(p0, r); add(p, fortress(p, r)); }
  for (const [id, fn] of [['jejumok', (p) => fortress(p, 12)]]) { const p = P(id); if (p) add(p, fn(p)); }
  { const p = P('jejumok'); if (p) add({ ...p, id: 'gwandeok' }, pavilion(p)); }
  for (const id of ['jeongbang', 'cheonjiyeon']) {
    const p = P(id); if (!p) continue;
    const C = GF[id], [cx, fy] = fallsSite(p, id);
    // its ground is the waterfall's: no field walls, no stray trees growing through the rock, no other place built on it
    for (let y = fy - C.d - 1; y <= fy + C.front + 1; y++) for (let x = cx - Math.ceil(C.w / 2) - 1; x <= cx + Math.ceil(C.w / 2) + 1; x++) {
      if (!map.inb(x, y)) continue; const i = map.idx(x, y); map.keep[i] = 1; if (map.wallBits) map.wallBits[i] = 0; if (map.solidBits) map.solidBits[i] = 0;
    }
    add({ ...p, x: cx, y: fy + C.front + 3 }, grandFalls(id, cx, fy));
    L[L.length - 1].scenic = { x0: cx - C.w / 2 - 3, x1: cx + C.w / 2 + 3, y0: fy + 1, y1: fy + C.front + 14 }; // stand in front of it and the view lifts to take it all in
  }
  { const p = P('cheonjeyeon'); if (p) add(p, waterfall(p, 2.8, 1.8)); }
  for (const id of ['daepo', 'yongmeori', 'namwon', 'suwolbong']) { const p = P(id); if (p) add(p, columns(p, id === 'daepo' ? 22 : 12)); }
  { const p = P('oedolgae'); if (p) add(p, stack(p)); }
  { const p = P('yongduam'); if (p) add(p, dragonRock(p)); }
  { const p = P('samseong'); if (p) add(p, threeHoles(p)); }
  { const p = map.places?.find((q) => /성산 일출봉/.test(q.name)); if (p) add(p, crown(p)); }
  { const p = map.places?.find((q) => /산방산/.test(q.name)); if (p) add(p, grotto(p)); }
  { const p = P('bija'); if (p) add(p, oldTrees(p)); }

  let acc = 0;
  function update(dt, t) {
    for (const l of L) if (l.g) for (const f of l.anims) f(t);
    acc += dt; if (acc < 0.6) return; acc = 0;
    for (const l of L) {
      const d = Math.hypot(l.x - player.fx, l.y - player.fy);
      if (!l.g && d < 90) {
        l.g = new THREE.Group(); l.g.userData.tag = 'landmark:' + (l.p.id ?? ''); l.anims = cur = []; const solid = (x, y) => { const k = `${x},${y}`; if (!world.solids.has(k)) { world.solids.add(k); l.solids.push(k); } };
        try { l.build(l.g, solid); } catch (e) { console.error(e); }
        cur = null;
        if (!l.p.noSign) { // a wooden board with the place's name, on dry ground nearby, facing the road
          for (const [dx, dy] of [[-3, 5], [3, 5], [-5, 3], [5, 3], [0, 7], [-6, 6], [6, 6]]) { const x = Math.round(l.x) + dx, y = Math.round(l.y) + dy; if (!map.inb(x, y) || WATER(map.typ[map.idx(x, y)]) || world.solids.has(`${x},${y}`) || map.walls.has(`${x},${y}`)) continue;
            const sg = new THREE.Group(); sg.add(voxMesh(VM.signVox(), E, [0, 0, 0])); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), new THREE.MeshStandardMaterial({ map: ctx.paintSign(THREE, l.p.name.split(' · ')[l.p.id === 'gwandeok' ? 1 : 0] ?? l.p.name), roughness: 0.9 })); face.position.set(E / 2, 9 * E, E + 0.004); sg.add(face);
            sg.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); l.g.add(sg); solid(x, y); break; }
        } l.g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(l.g); }
      else if (l.g && d > 130) { scene.remove(l.g); l.g.traverse((o) => o.geometry?.dispose?.()); l.g = null; for (const k of l.solids) world.solids.delete(k); l.solids = []; }
    }
  }
  // 경치 자리: how much the camera should look up at a great sight from where you stand (0 … 1, eased at the edges)
  function scenic(px, py) {
    let k = 0;
    for (const l of L) {
      const z = l.scenic; if (!z || !l.g) continue;
      const ex = Math.min(px - z.x0, z.x1 - px), ey = Math.min(py - z.y0, z.y1 - py); if (ex <= 0 || ey <= 0) continue;
      k = Math.max(k, Math.min(1, ex / 3, ey / 3));
    }
    return k;
  }
  return { update, list: L, scenic };
}
