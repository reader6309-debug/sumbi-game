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
  for (const [id, hh, ww] of [['cheonjiyeon', 3.6, 2.0], ['jeongbang', 3.0, 2.6], ['cheonjeyeon', 2.8, 1.8]]) { const p = P(id); if (p) add(p, waterfall(p, hh, ww)); }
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
        l.g = new THREE.Group(); l.anims = cur = []; const solid = (x, y) => { const k = `${x},${y}`; if (!world.solids.has(k)) { world.solids.add(k); l.solids.push(k); } };
        try { l.build(l.g, solid); } catch (e) { console.error(e); }
        cur = null;
        if (!l.p.noSign) { // a wooden board with the place's name, on dry ground nearby, facing the road
          for (const [dx, dy] of [[-3, 5], [3, 5], [-5, 3], [5, 3], [0, 7], [-6, 6], [6, 6]]) { const x = Math.round(l.x) + dx, y = Math.round(l.y) + dy; if (!map.inb(x, y) || WATER(map.typ[map.idx(x, y)]) || world.solids.has(`${x},${y}`) || map.walls.has(`${x},${y}`)) continue;
            const sg = new THREE.Group(); sg.add(voxMesh(VM.signVox(), E, [0, 0, 0])); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), new THREE.MeshStandardMaterial({ map: ctx.paintSign(THREE, l.p.name.split(' · ')[l.p.id === 'gwandeok' ? 1 : 0] ?? l.p.name), roughness: 0.9 })); face.position.set(E / 2, 9 * E, E + 0.004); sg.add(face);
            sg.position.set(x + 0.5, surf(x + 0.5, y + 0.5), y + 0.5); l.g.add(sg); solid(x, y); break; }
        } l.g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(l.g); }
      else if (l.g && d > 130) { scene.remove(l.g); l.g.traverse((o) => o.geometry?.dispose?.()); l.g = null; for (const k of l.solids) world.solids.delete(k); l.solids = []; }
    }
  }
  return { update, list: L };
}
