// 흩어진 숨결: small motes of 할망's breath hidden in corners of every area.
// Positions are chosen once per area (out-of-the-way tiles you can actually walk to) and kept in the save.
import * as THREE from 'three';
import { sfx } from './audio.js';

export const WISP_COUNT = { village: 8, oreum: 10, cave: 5, cliff: 3, yeongsil: 2, wind: 2, jeju: 16 }; // the island: 16 by the named places + 굴 5 + 할망 1 + 신당 12 (용왕 제단 포함) + 보스 4 + 오름 정상 1 + 할망의 마지막 물질 1 = 40 // + 할망 1 · 신당 4 · 오름 정상 1 · 보스 4 = 40
export const WISP_TOTAL = Object.values(WISP_COUNT).reduce((a, b) => a + b, 0); // 33

const START = { village: [20, 20], oreum: [26, 3], cave: [7, 5] };

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function createWisps(ctx) {
  const { scene, map, world, W, H, bag, mapName, player, passable, forbidden } = ctx;
  bag.wispPos ??= {}; bag.wisps ??= [];
  const n = WISP_COUNT[mapName] ?? 0;

  // ---- choose spots once: BFS from a fixed start, prefer tucked-away tiles (many solid neighbours), spread apart
  if (n && !bag.wispPos[mapName] && ctx.spots) bag.wispPos[mapName] = ctx.spots(n); // the island picks its own (one by each named place)
  if (n && !bag.wispPos[mapName]) {
    const [sx, sy] = START[mapName] ?? map.spawnAt ?? [W >> 1, H >> 1];
    const seen = new Uint8Array(W * H), q = [[sx, sy]]; seen[sy * W + sx] = 1;
    const cand = [];
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h];
      if (!forbidden(x, y)) {
        let tuck = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !passable(x + dx, y + dy, x, y)) tuck++;
        cand.push({ x, y, tuck, d: h });
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx] || !passable(nx, ny, x, y)) continue;
        seen[ny * W + nx] = 1; q.push([nx, ny]);
      }
    }
    const r = rng([...mapName].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    cand.forEach((c) => { c.score = c.tuck * 2 + Math.min(c.d, 900) / 120 + r() * 3; });
    cand.sort((a, b) => b.score - a.score);
    const picked = [];
    for (const minD of [9, 7, 5, 3]) {
      for (const c of cand) {
        if (picked.length >= n) break;
        if (Math.hypot(c.x - sx, c.y - sy) < 5) continue;
        if (picked.every((p) => Math.hypot(p.x - c.x, p.y - c.y) >= minD)) picked.push(c);
      }
      if (picked.length >= n) break;
    }
    bag.wispPos[mapName] = picked.map((p) => [p.x, p.y]);
  }

  // ---- visuals
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(190,240,255,.95)'); grd.addColorStop(0.45, 'rgba(120,200,255,.35)'); grd.addColorStop(1, 'rgba(90,160,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const list = [];
  for (const [x, y] of bag.wispPos[mapName] ?? []) {
    const id = `${mapName}:${x},${y}`;
    if (bag.wisps.includes(id)) continue;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const base = (map.surface ? map.surface(x + 0.5, y + 0.5) : map.height(x, y)) + 0.7;
    spr.position.set(x + 0.5, base, y + 0.5); spr.scale.setScalar(0.7); scene.add(spr);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8f4ff).multiplyScalar(2.5) }));
    core.position.copy(spr.position); scene.add(core);
    list.push({ id, x, y, spr, core, base, ph: (x * 7 + y * 13) % 10 });
  }

  function collect(w) {
    bag.wisps.push(w.id); bag.sum = (bag.sum ?? 0) + 1;
    scene.remove(w.spr); scene.remove(w.core); list.splice(list.indexOf(w), 1);
    sfx('chime'); ctx.hud(); ctx.spark?.(w.spr.position.clone(), 18, 'holy');
    const left = remaining();
    ctx.toast(`흩어진 숨결 한 줌 · ${bag.sum} / 40`, left ? `이 지역에 ${left}줌 남음` : '이 지역의 숨결은 다 모았다');
    ctx.onCollect?.(bag.sum);
  }
  function update(dt, t) {
    for (const w of [...list]) {
      const k = Math.sin(t * 2 + w.ph);
      w.spr.position.y = w.base + k * 0.12; w.core.position.y = w.spr.position.y;
      w.spr.scale.setScalar(0.62 + 0.14 * Math.sin(t * 3.3 + w.ph)); w.core.rotation.y = t * 2;
      if (Math.hypot(player.fx - w.x, player.fy - w.y) < 0.7) collect(w);
    }
  }
  function remaining(name = mapName) { return (bag.wispPos[name] ?? []).filter(([x, y]) => !bag.wisps.includes(`${name}:${x},${y}`)).length; }
  function nearest() { let b = null, bd = 1e9; for (const w of list) { const d = Math.hypot(w.x - player.tx, w.y - player.ty); if (d < bd) { bd = d; b = w; } } return b; }
  // which other area still hides some? unknown areas (never visited) count as 'some left'
  function elsewhere() { return (ctx.areas ?? Object.keys(WISP_COUNT)).filter((m) => m !== mapName && (!bag.wispPos[m] || remaining(m) > 0)); }
  return { update, nearest, remaining, elsewhere, list };
}
