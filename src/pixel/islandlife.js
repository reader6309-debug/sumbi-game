// 섬의 삶 (열린 섬):
//  · 들판의 검은 숨 — 섬 곳곳의 자리에서, 다가가면 나타나고 멀어지면 사라진다. 높이 올라갈수록 큰 놈이 많고 단단하다.
//  · 흩어진 숨결 — 이름난 곳 근처 구석에 하나씩.
//  · 꼭대기 보따리 — 이름난 오름과 한라산 꼭대기에 누군가 두고 간 보따리. 높고 험할수록 좋은 것이 들어 있다.
//  · 산비탈의 먹을거리 — 표고버섯 · 더덕.
import * as THREE from 'three';
import { Vox, voxMesh } from './voxel.js';
import { T, WATER } from './map.js';
import { sfx } from './audio.js';

const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function createIslandLife(ctx) {
  const { scene, map, world, player, combat, bag, toast, hud } = ctx;
  const { W, H } = map;
  const metres = (x, y) => map.elev[map.idx(Math.max(0, Math.min(W - 1, Math.round(x))), Math.max(0, Math.min(H - 1, Math.round(y))))] * 40;
  const walk = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && !WATER(map.at(x, y)) && !map.walls.has(`${x},${y}`) && !world.solids.has(`${x},${y}`);
  const steep = (x, y) => Math.abs(map.surface(x + 1.5, y + 0.5) - map.surface(x - 0.5, y + 0.5)) + Math.abs(map.surface(x + 0.5, y + 1.5) - map.surface(x + 0.5, y - 0.5)) > 1.6;
  const inDistrict = (x, y) => !!map.distMask?.[map.idx(x, y)];
  const home = ctx.home ?? [0, 0];
  bag.caches ??= {}; bag.forage2 ??= {};

  // ------------------------------------------------------------ 들판의 검은 숨
  const spots = [];
  for (let y = 20; y < H - 20; y += 34) for (let x = 20; x < W - 20; x += 38) {
    const sx = x + Math.floor(hash(x, y, 1) * 22) - 11, sy = y + Math.floor(hash(x, y, 2) * 20) - 10;
    if (!walk(sx, sy) || inDistrict(sx, sy) || steep(sx, sy) || Math.hypot(sx - home[0], sy - home[1]) < 60) continue;
    spots.push({ x: sx, y: sy, m: metres(sx, sy), e: [], cool: 0 });
  }
  for (let y = 10; y < H - 10; y += 22) for (let x = 10; x < W - 10; x += 24) { // the mountain: denser, and harder the higher you go
    const sx = x + Math.floor(hash(x, y, 3) * 14) - 7, sy = y + Math.floor(hash(x, y, 4) * 12) - 6, m = metres(sx, sy);
    if (m < 380 || !walk(sx, sy) || inDistrict(sx, sy) || steep(sx, sy)) continue;
    if (spots.some((s) => Math.hypot(s.x - sx, s.y - sy) < 16)) continue;
    spots.push({ x: sx, y: sy, m, e: [], cool: 0 });
  }
  function kindsFor(m, i) {
    const r = hash(i, Math.round(m), 9);
    if (m > 900) return r < 0.45 ? 'brute' : r < 0.75 ? 'grunt' : 'jar';
    if (m > 380) return r < 0.28 ? 'brute' : r < 0.68 ? 'grunt' : 'jar';
    return r < 0.06 ? 'brute' : r < 0.62 ? 'grunt' : 'jar';
  }
  let spawnT = 0;
  function updateFoes(dt) {
    spawnT -= dt; if (spawnT > 0) return; spawnT = 0.5;
    if (ctx.calm?.()) { for (const s of spots) { for (const e of s.e) if (!e.dying) combat.despawn(e); s.e = []; s.had = false; } return; } // the island at peace: none come back
    const late = ctx.late?.(), px = player.fx, py = player.fy;
    let active = spots.reduce((n, s) => n + s.e.length, 0);
    for (const s of spots) {
      s.e = s.e.filter((e) => combat.enemies.includes(e)); // the ones you killed are gone
      if (!s.e.length && s.had) { s.had = false; s.cool = late ? 60 : 110; }
      s.cool = Math.max(0, s.cool - 0.5);
      const d = Math.hypot(s.x - px, s.y - py);
      if (s.e.length && d > 70) { for (const e of s.e) if (!e.dying) combat.despawn(e); s.e = []; s.had = false; continue; } // left far behind: fade from the world
      if (!s.e.length && s.cool <= 0 && d < 36 && d > 17 && active < 16) {
        const n = (s.m > 700 ? 2 : 1) + (late ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const e = combat.spawn(s.x + 0.5 + (k ? (hash(k, s.x) - 0.5) * 2.4 : 0), s.y + 0.5 + (k ? (hash(s.y, k) - 0.5) * 2.4 : 0), kindsFor(s.m, s.x + k));
          if (s.m > 300) e.hp = Math.round(e.hp * (1 + (s.m - 300) / 1100)); // the mountain's black breath is thicker
          s.e.push(e); active++;
        }
        s.had = true;
      }
    }
  }

  // ------------------------------------------------------------ 흩어진 숨결: 이름난 곳마다 하나, 그 곁의 구석에
  function wispSpots(n) {
    const kinds = ['sight', 'falls', 'beach', 'forest', 'valley', 'cliff', 'maze', 'oreum'];
    const P = (map.places ?? []).filter((p) => kinds.includes(p.kind) && !(p.kind === 'oreum' && (p.h ?? 0) < 100)).sort((a, b) => hash(a.x | 0, a.y | 0, 5) - hash(b.x | 0, b.y | 0, 5));
    const out = [];
    for (const p of P) {
      if (out.length >= n) break;
      if (out.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 60)) continue;
      let best = null, bs = -1;
      for (let k = 0; k < 60; k++) {
        const a = hash(k, p.x | 0, 6) * 6.283, r = 3 + hash(k, p.y | 0, 7) * 9, x = Math.round(p.x + Math.cos(a) * r), y = Math.round(p.y + Math.sin(a) * r);
        if (!walk(x, y) || inDistrict(x, y)) continue;
        let tuck = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!walk(x + dx, y + dy)) tuck++;
        if (tuck > bs && tuck < 6) { bs = tuck; best = [x, y]; }
      }
      if (best) out.push(best);
    }
    return out;
  }

  // ------------------------------------------------------------ 꼭대기 보따리
  const caches = [];
  const tops = (map.places ?? []).filter((p) => p.kind === 'oreum' && (p.h ?? 0) >= 100).map((p) => ({ id: p.id, name: p.name.split(' · ')[0], x: p.x, y: p.y, h: p.h, r: Math.max(5, (p.r ?? 0.3) * 25) }));
  if (map.summit) tops.push({ id: 'halla', name: '한라산 백록담', x: map.summit[0], y: map.summit[1] + 12, h: 1947, r: 14, halla: true });
  function bundleVox(rich) { // a cairn of basalt with a cloth bundle tied on top
    const v = new Vox(), B = [0x3a3e46, 0x4c515c, 0x5c626e];
    for (let y = 0; y < 5; y++) { const r = 4 - y * 0.6; v.ball(0, y + 0.5, 0, r, 0.6, r, (X, Y, Z) => B[Math.floor(hash(X + 9, Y, Z + 9) * 3)]); }
    const cloth = rich ? 0x8a2a3a : 0x2f4a7a, knot = rich ? 0xd8a030 : 0xe8d8b0;
    v.ball(0, 7.5, 0, 2.8, 2.2, 2.6, (X, Y, Z) => ((X + Y + Z) % 4 === 0 ? new THREE.Color(cloth).multiplyScalar(0.8).getHex() : cloth));
    v.box(-1, 10, 0, 1, 10, 0, knot); v.set(-2, 11, 0, knot); v.set(2, 11, 0, knot);
    return v;
  }
  for (const tp of tops) {
    let best = null, bh = -1;
    for (let dy = -Math.ceil(tp.r); dy <= tp.r; dy++) for (let dx = -Math.ceil(tp.r); dx <= tp.r; dx++) {
      const x = Math.round(tp.x + dx), y = Math.round(tp.y + dy); if (!walk(x, y)) continue;
      const hh = map.surface(x + 0.5, y + 0.5); if (hh > bh) { bh = hh; best = [x, y]; }
    }
    if (!best) continue;
    const [x, y] = best, rich = tp.h >= 200;
    // a small bald top round the cairn, a little longer on the side the camera looks from, so the bundle is never lost in the trees
    map.keep ??= new Uint8Array(map.typ.length);
    for (let dy = -4; dy <= 8; dy++) for (let dx = -5; dx <= 5; dx++) {
      const inRing = Math.hypot(dx, dy) <= 3.2 || (dy > 0 && Math.abs(dx) <= 2 + dy / 3); // the camera looks from the south: keep that side open
      if (inRing && map.inb(x + dx, y + dy)) map.keep[map.idx(x + dx, y + dy)] = 1;
    }
    const g = new THREE.Group(); g.add(voxMesh(bundleVox(rich), 1 / 12, [0, 0, 0])); g.position.set(x + 0.5, map.surface(x + 0.5, y + 0.5), y + 0.5); scene.add(g);
    const glow = new THREE.PointLight(rich ? 0xffc870 : 0xa8d8ff, 0, 3.5, 1.6); glow.position.y = 1; g.add(glow);
    world.solids.add(`${x},${y}`);
    caches.push({ ...tp, x, y, g, glow, open: !!bag.caches[tp.id] });
  }
  function reward(c) {
    bag.caches[c.id] = true; c.open = true; sfx('get');
    const don = Math.round(8 + c.h / 10); bag.don = (bag.don ?? 0) + don;
    const food = c.h >= 300 ? ['deodeok', 'pyogo', 'omegi'] : c.h >= 180 ? ['pyogo', 'omegi'] : ['gyul', 'bing'];
    for (const f of food) bag.food[f] = (bag.food[f] ?? 0) + 1;
    const names = { deodeok: '더덕', pyogo: '표고버섯', omegi: '오메기떡', gyul: '진상 귤', bing: '빙떡' };
    hud(); ctx.stats?.inc('summits');
    if (c.halla) { // the top of the island: a whole shell more, for good
      ctx.grow?.(); ctx.onHalla?.(); ctx.fanfare?.({ icon: ctx.icon, kicker: '한라산 꼭대기 · 백록담', title: '설문대할망의 보따리', desc: `엽전 ${don} · ${food.map((f) => names[f]).join(' · ')} · 체력 한 칸이 영원히 늘었다 · 전설의 갑옷 「한라 산신의 숨결이 깃든 갑옷」을 입었다` });
    } else toast(`${c.name} 꼭대기의 보따리를 풀었다`, `엽전 ${don} · ${food.map((f) => names[f]).join(' · ')}`);
  }
  // ------------------------------------------------------------ 산비탈의 먹을거리 (표고는 숲 그늘, 더덕은 풀 비탈)
  const forage = [];
  const fgeo = { pyogo: null, deodeok: null };
  function forageMesh(kind) {
    const v = new Vox();
    if (kind === 'pyogo') { v.box(0, 0, 0, 0, 1, 0, 0xe8dcc0); v.ball(0, 2.4, 0, 2.2, 0.9, 2.2, (X, Y, Z) => ((X * X + Z * Z) % 3 ? 0x7a4a2a : 0xd8c8a8)); }
    else { v.box(0, 0, 0, 0, 3, 0, 0x5a7a3a); for (const [a, b] of [[-1, 2], [1, 3], [0, 4]]) v.set(a, b, 0, 0x6a9a48); v.set(0, -1, 0, 0xc8a878); }
    return voxMesh(v, 1 / 14, [0, 0, 0]);
  }
  for (let y = 12; y < H - 12; y += 17) for (let x = 12; x < W - 12; x += 19) {
    const sx = x + Math.floor(hash(x, y, 11) * 10) - 5, sy = y + Math.floor(hash(x, y, 12) * 10) - 5, m = metres(sx, sy);
    if (m < 260 || m > 1500 || !walk(sx, sy) || inDistrict(sx, sy) || hash(sx, sy, 13) < 0.45) continue;
    const kind = map.typ[map.idx(sx, sy)] === T.FOREST ? 'pyogo' : 'deodeok', id = `${sx},${sy}`;
    if (bag.forage2[id]) continue;
    forage.push({ x: sx, y: sy, kind, id, mesh: null });
  }
  function updateForage() { // made when you come near, so the whole island is not filled with meshes
    for (const f of forage) {
      const d = Math.hypot(f.x - player.fx, f.y - player.fy);
      if (!f.mesh && d < 40 && !bag.forage2[f.id]) { f.mesh = forageMesh(f.kind); f.mesh.position.set(f.x + 0.5, map.surface(f.x + 0.5, f.y + 0.5), f.y + 0.5); scene.add(f.mesh); }
      else if (f.mesh && d > 55) { scene.remove(f.mesh); f.mesh = null; }
    }
  }

  function tryAct(fx, fy) {
    for (const c of caches) if (!c.open && Math.abs(c.x - fx) + Math.abs(c.y - fy) <= 1 && Math.hypot(c.x - player.tx, c.y - player.ty) < 1.6) { reward(c); return true; }
    for (const c of caches) if (c.open && c.x === fx && c.y === fy) { toast(`${c.name} 꼭대기`, '이미 푼 보따리 · 바람만 지나간다'); return true; }
    const f = forage.find((q) => q.mesh && Math.hypot(q.x - fx, q.y - fy) < 0.6 || q.mesh && q.x === player.tx && q.y === player.ty);
    if (f) { bag.forage2[f.id] = 1; scene.remove(f.mesh); f.mesh = null; bag.food[f.kind] = (bag.food[f.kind] ?? 0) + 1; sfx('pick'); hud(); ctx.stats?.add('picks', f.kind); toast(f.kind === 'pyogo' ? '표고버섯을 땄다' : '더덕을 캤다', 'F로 먹는다 · 보따리에 넣어 두었다'); return true; }
    return false;
  }
  let acc = 0;
  function update(dt, t) {
    updateFoes(dt);
    acc += dt; if (acc > 0.5) { acc = 0; updateForage(); }
    for (const c of caches) {
      const near = Math.hypot(c.x - player.fx, c.y - player.fy) < 30;
      c.g.visible = near || c.open; c.glow.intensity = c.open ? 0 : near ? 1.6 + Math.sin(t * 3) * 0.5 : 0;
      if (!c.open && near && Math.random() < dt * 3) ctx.spark?.(new THREE.Vector3(c.x + 0.5 + (Math.random() - 0.5) * 0.6, map.surface(c.x + 0.5, c.y + 0.5) + 1.2, c.y + 0.5), 1, 'gold');
    }
  }
  return { update, tryAct, wispSpots, caches, spots, nearestCache: () => caches.filter((c) => !c.open).sort((a, b) => Math.hypot(a.x - player.fx, a.y - player.fy) - Math.hypot(b.x - player.fx, b.y - player.fy))[0] ?? null };
}
