// 제주 섬 하나: 실제 해안선과 실제 명소 위치로 만든 큰 열린 세계 (1칸 = 40m).
// 높이: 한라산을 가운데 둔 방패 화산 + 실제 오름들(실제 비고) + 이름 없는 작은 오름들 + 잔물결.
// 땅: 바닷가 현무암 · 모래 해변 → 밭담 밭과 마을 → 중산간 억새 초원과 목장 → 곶자왈 숲 → 한라산 숲 → 고지대 관목 → 백록담.
// 길: 마을과 마을을 잇는 길(해안 길), 한라산 오르는 길. 모두 같은 지도 인터페이스(at · height · surface · walls)를 따른다.
import { T, WATER, setDims } from './map.js';
import { COAST, PROJ, WORLD_W, WORLD_H } from './data/coast.js';
import { PLACES, SUMMIT, ISLETS } from './data/places.js';

export const M_PER_UNIT = PROJ.mPerTile; // 1 tile = 1 game unit = 40 m, heights in the same units (true ratio)
export const toTile = (lat, lon) => [(lon - PROJ.lon0) * PROJ.kx, (PROJ.lat0 - lat) * PROJ.ky];

function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.28 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.17;

export function buildJejuMap({ progress, districts = [] } = {}) {
  const W = WORLD_W, H = WORLD_H, N = W * H;
  setDims(W, H);
  const idx = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  progress?.('섬의 모양을 그린다');

  // ---- 1. land mask from the real coastline (scanline, even-odd)
  const land = new Uint8Array(N);
  for (const ring of COAST) {
    const n = ring.length / 2, ys = [];
    for (let y = 0; y < H; y++) {
      const cy = y + 0.5; ys.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = ring[i * 2], yi = ring[i * 2 + 1], xj = ring[j * 2], yj = ring[j * 2 + 1];
        if ((yi > cy) !== (yj > cy)) ys.push(xi + ((cy - yi) / (yj - yi)) * (xj - xi));
      }
      if (!ys.length) continue;
      ys.sort((a, b) => a - b);
      for (let k = 0; k + 1 < ys.length; k += 2) { const x0 = Math.max(0, Math.ceil(ys[k] - 0.5)), x1 = Math.min(W - 1, Math.floor(ys[k + 1] - 0.5)); for (let x = x0; x <= x1; x++) land[idx(x, y)] ^= 1; }
    }
  }

  // ---- 2. distance to the coast (land) and to the land (sea): two-pass chamfer
  function chamfer(src) { // distance (tiles) from cells where src(i) is true
    const d = new Float32Array(N).fill(1e6);
    for (let i = 0; i < N; i++) if (src(i)) d[i] = 0;
    const A = 1, B = 1.4142;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); let v = d[i]; if (x > 0) v = Math.min(v, d[i - 1] + A); if (y > 0) { v = Math.min(v, d[i - W] + A); if (x > 0) v = Math.min(v, d[i - W - 1] + B); if (x < W - 1) v = Math.min(v, d[i - W + 1] + B); } d[i] = v; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = idx(x, y); let v = d[i]; if (x < W - 1) v = Math.min(v, d[i + 1] + A); if (y < H - 1) { v = Math.min(v, d[i + W] + A); if (x < W - 1) v = Math.min(v, d[i + W + 1] + B); if (x > 0) v = Math.min(v, d[i + W - 1] + B); } d[i] = v; }
    return d;
  }
  progress?.('바닷가에서 한라산까지 재어 본다');
  const dCoast = chamfer((i) => !land[i]);   // for land
  const dLand = chamfer((i) => !!land[i]);    // for sea

  // ---- places in tile coords
  const P = PLACES.map((p) => { const [x, y] = toTile(p.lat, p.lon); return { ...p, x, y, rT: (p.r ?? 0) * 1000 / M_PER_UNIT }; });
  const byKind = (k) => P.filter((p) => p.kind === k);
  const [sx, sy] = toTile(SUMMIT.lat, SUMMIT.lon);

  // ---- 3. elevation (metres first, then units)
  progress?.('한라산과 오름을 쌓는다');
  const elev = new Float32Array(N);
  const oreums = byKind('oreum').map((o) => ({ x: o.x, y: o.y, h: o.h, r: Math.max(6, o.r * 1000 / M_PER_UNIT), crater: !!o.crater, sheer: !!o.sheer, lake: !!o.lake, name: o.name, id: o.id }));
  // small unnamed hills scattered over the 중산간 (there are hundreds of oreum on Jeju)
  for (let k = 0; k < 900 && oreums.length < 150; k++) {
    const x = 60 + hash(k, 1, 7) * (W - 120), y = 60 + hash(k, 2, 7) * (H - 120), i = idx(Math.floor(x), Math.floor(y));
    if (!land[i] || dCoast[i] < 45) continue;
    const ds = Math.hypot(x - sx, y - sy); if (ds < 70) continue;
    if (oreums.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 18)) continue;
    oreums.push({ x, y, h: 30 + hash(k, 3, 7) * 90, r: 9 + hash(k, 4, 7) * 12, crater: hash(k, 5, 7) < 0.35, small: true });
  }
  const cliffs = [...byKind('cliff'), ...byKind('falls')];
  const beaches = byKind('beach');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (!land[i]) { const d = dLand[i]; elev[i] = (d <= 16 ? -(0.6 + d * 0.35) : -Math.min(14, 6.2 + (d - 16) * 0.25)) * 40; continue; } // the sea floor, deep enough to swim down into (the sea is drawn deeper than true scale so a 해녀 has room): a wide shelf, then the dark drop
    const dc = dCoast[i], ds = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
    const t = dc / (dc + ds * 1.05);
    let e = SUMMIT.h * Math.pow(t, 1.75) + 1 + (fbm(x / 40, y / 40, 3) - 0.5) * 24 * Math.min(1, dc / 30);
    e += Math.max(0, Math.min(4, dc * 0.6));
    elev[i] = e;
  }
  // oreum cones (added in their bounding boxes)
  for (const o of oreums) {
    const R = o.r, x0 = Math.max(0, Math.floor(o.x - R)), x1 = Math.min(W - 1, Math.ceil(o.x + R)), y0 = Math.max(0, Math.floor(o.y - R)), y1 = Math.min(H - 1, Math.ceil(o.y + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = idx(x, y), d = Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y) / R; if (d >= 1) continue;
      let k = o.sheer ? Math.pow(1 - d, 0.75) : Math.pow(1 - d * d, 1.5);
      if (o.crater && d < 0.42) k -= (o.sheer ? 0.55 : 0.45) * Math.pow(1 - d / 0.42, 1.3);
      const add = o.h * k;
      if (land[i]) elev[i] += add; else if (add > 6) { elev[i] = add - 4; land[i] = 1; } // 일출봉 stands in the sea
    }
  }
  // 산방산 정상: a level shelf of rock on top of the bell-shaped mountain — the great bird's nest
  let birdArena = null; const sanbangTrail = []; let udoLane = null;
  { const o = oreums.find((q) => q.id === 'sanbang'); if (o) {
    const top = elev[idx(Math.round(o.x), Math.round(o.y))] - 6, R = 11;
    for (let y = Math.floor(o.y - R - 4); y <= o.y + R + 4; y++) for (let x = Math.floor(o.x - R - 4); x <= o.x + R + 4; x++) {
      if (!inb(x, y)) continue; const i = idx(x, y), d = Math.hypot(x + 0.5 - o.x, y + 0.5 - o.y);
      if (d < R) elev[i] = top + (fbm(x / 3, y / 3, 9) - 0.5) * 1.2; else if (d < R + 4) elev[i] = Math.min(elev[i], top + (d - R) * 6);
    }
    birdArena = { x: o.x, y: o.y, rx: 8.5, ry: 6.2, base: top / M_PER_UNIT };
    // a stepped trail up the bell (the real mountain has its path to 산방굴사 on the south face): down whichever side falls lowest
    let bestA = Math.PI / 2, bestE = Infinity;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const ex = Math.round(o.x + Math.cos(a) * (R + 26)), ey = Math.round(o.y + Math.sin(a) * (R + 26)); if (!inb(ex, ey) || !land[idx(ex, ey)]) continue; const e = elev[idx(ex, ey)] + (Math.abs(a - Math.PI / 2) < 0.8 ? -40 : 0); if (e < bestE) { bestE = e; bestA = a; } }
    const ux = Math.cos(bestA), uy = Math.sin(bestA), L = R + 26, endE = elev[idx(Math.round(o.x + ux * L), Math.round(o.y + uy * L))];
    for (let k = R - 3; k <= L; k += 0.5) for (let w = -1.5; w <= 1.5; w += 0.5) {
      const x = Math.round(o.x + ux * k - uy * w), y = Math.round(o.y + uy * k + ux * w); if (!inb(x, y) || !land[idx(x, y)]) continue;
      const f = Math.max(0, (k - (R - 3)) / (L - (R - 3))), e = top + (endE - top) * f; elev[idx(x, y)] = e; sanbangTrail.push(idx(x, y));
    }

  } }
  // the 백록담 crater at the summit
  for (let y = Math.floor(sy - 14); y <= sy + 14; y++) for (let x = Math.floor(sx - 14); x <= sx + 14; x++) {
    if (!inb(x, y)) continue; const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy) / 12; if (d >= 1) continue;
    elev[idx(x, y)] -= 110 * Math.pow(1 - d, 1.2) - 25 * Math.max(0, 1 - d * 1.6);
  }
  // sea cliffs and sandy beaches
  for (const c of cliffs) {
    const R = 28; for (let y = Math.floor(c.y - R); y <= c.y + R; y++) for (let x = Math.floor(c.x - R); x <= c.x + R; x++) {
      if (!inb(x, y)) continue; const i = idx(x, y); if (!land[i]) continue; const d = Math.hypot(x - c.x, y - c.y) / R; if (d >= 1) continue;
      if (dCoast[i] <= 1.5) elev[i] = Math.max(elev[i], 22 * (1 - d) + 2); else elev[i] = Math.max(elev[i], 30 * (1 - d));
    }
  }
  const sandAt = new Uint8Array(N);
  for (const b of beaches) {
    const R = Math.max(10, b.rT); for (let y = Math.floor(b.y - R); y <= b.y + R; y++) for (let x = Math.floor(b.x - R); x <= b.x + R; x++) {
      if (!inb(x, y)) continue; const i = idx(x, y); const d = Math.hypot(x - b.x, y - b.y) / R; if (d >= 1) continue;
      if (land[i] && dCoast[i] < 9) { sandAt[i] = 1; elev[i] = Math.min(elev[i], 0.5 + dCoast[i] * 0.6); }
      else if (!land[i] && dLand[i] < 14) elev[i] = Math.max(elev[i], -(0.3 + dLand[i] * 0.22) * 40); // gentle sandy bay
    }
  }
  // metres → game units
  for (let i = 0; i < N; i++) elev[i] /= M_PER_UNIT;

  // ---- 4. land cover
  progress?.('숲과 들과 밭을 나눈다');
  const typ = new Uint8Array(N);
  const forests = byKind('forest');
  const forestAt = (x, y) => { for (const f of forests) { const r = f.rT * (0.85 + vnoise(x / 18, y / 18, 11) * 0.35); if (Math.hypot(x - f.x, y - f.y) < r) return f; } return null; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (!land[i]) { const d = dLand[i]; typ[i] = d <= 2.5 ? T.SHALLOW : d <= 14 ? T.SEA : T.DEEP; continue; }
    const m = elev[i] * M_PER_UNIT, dc = dCoast[i];
    if (sandAt[i]) { typ[i] = T.SAND; continue; }
    if (dc <= 2.2) { typ[i] = T.ROCK; continue; }
    if (m > 1450) { typ[i] = T.ALPINE; continue; }
    if (m > 620) { typ[i] = T.FOREST; continue; }
    if (forestAt(x, y)) { typ[i] = T.FOREST; continue; }
    if (m > 210 || (m > 120 && vnoise(x / 30, y / 30, 5) > 0.55)) { typ[i] = T.MEADOW; continue; }
    typ[i] = T.GRASS;
  }

  // ---- 4b. hand-made places (마을 · 신당 들녘 · 보스 터) set into the island at their real spots
  // A district is a small map built by its own builder; its tiles, walls and heights replace the island's in its rectangle,
  // and the ground around it eases toward it so there is no seam.
  const distMask = new Uint8Array(N), walls0 = [];
  const D = districts.map((d, k) => {
    const L = d.local, LW = L.W ?? 56, LH = L.H ?? 44;
    let [ax, ay] = d.anchorTile ?? toTile(d.lat, d.lon);
    if (d.snapCoast) { // slide the anchor to the nearest shore tile (the village's own shore row lines up with the real coast)
      let best = 1e9, bx = ax, by = ay;
      for (let y = Math.floor(ay - 40); y <= ay + 40; y++) for (let x = Math.floor(ax - 40); x <= ax + 40; x++) { if (!inb(x, y)) continue; const i = idx(x, y); if (land[i] && dCoast[i] <= 1.5) { const dd = Math.hypot(x - ax, y - ay); if (dd < best) { best = dd; bx = x; by = y; } } }
      ax = bx; ay = by;
    }
    const ox = Math.round(ax - d.anchorLocal[0]), oy = Math.round(ay - d.anchorLocal[1]);
    let base = d.base;
    if (base == null) { let sum = 0, n = 0; for (let y = 0; y < LH; y += 4) for (let x = 0; x < LW; x += 4) { const X = x + ox, Y = y + oy; if (inb(X, Y) && land[idx(X, Y)]) { sum += elev[idx(X, Y)]; n++; } } base = n ? sum / n : 0; } // (heights are already in units here)
    return { ...d, k, ox, oy, base, LW, LH };
  });
  for (const d of D) {
    const L = d.local, lh = (x, y) => (L.surface ? L.surface(x + 0.5, y + 0.5) : L.height(x, y));
    const M = 14; // blend margin (tiles)
    for (let y = -M; y < d.LH + M; y++) for (let x = -M; x < d.LW + M; x++) {
      const X = x + d.ox, Y = y + d.oy; if (!inb(X, Y)) continue; const i = idx(X, Y);
      const inside = x >= 0 && y >= 0 && x < d.LW && y < d.LH;
      if (inside) {
        const t = L.at(x, y); typ[i] = t; distMask[i] = d.k + 1;
        if (WATER(t) && d.base > 0.8) { typ[i] = T.LIME; land[i] = 1; elev[i] = d.base + Math.max(0, lh(x, y)) - 0.12; } // a stream up in the hills (영실's 얼음 내) is frozen over: flat ice you walk straight across, never a pit to fall into
        else if (WATER(t)) { land[i] = 0; elev[i] = Math.min(elev[i], -1.2); }
        else { land[i] = 1; elev[i] = d.base + lh(x, y); }
        if (L.walls.has(`${x},${y}`)) walls0.push(i);
      } else if (land[i]) {
        const dx = Math.max(-x, x - d.LW + 1, 0), dy = Math.max(-y, y - d.LH + 1, 0), w = Math.min(1, Math.hypot(dx, dy) / M), k = w * w * (3 - 2 * w);
        elev[i] = elev[i] * k + d.base * (1 - k);
      }
    }
  }

  const walls = new Uint8Array(N);   // 돌담 · 밭담 · 성벽
  for (const i of walls0) walls[i] = 1;
  const solid = new Uint8Array(N);   // houses and big trees (static solids)
  const houses = [], towers = [];
  const inDistrict = (x, y) => D.some((d) => x >= d.ox - 6 && y >= d.oy - 6 && x < d.ox + d.LW + 6 && y < d.oy + d.LH + 6);
  const settle = P.filter((p) => ['village', 'town', 'port'].includes(p.kind) && !inDistrict(p.x, p.y));
  for (const s of settle) {
    const R = s.kind === 'town' ? 18 : 13, cx = Math.round(s.x), cy = Math.round(s.y);
    // walled towns (읍성 · 진성): a ring of basalt with four gates
    if (s.kind === 'town') {
      for (let a = 0; a < 720; a++) { const t = (a / 720) * Math.PI * 2, x = Math.round(cx + Math.cos(t) * R), y = Math.round(cy + Math.sin(t) * R * 0.8); if (!inb(x, y) || !land[idx(x, y)]) continue; const gate = [0, 180, 360, 540].some((g) => Math.abs(a - g) < 9); if (!gate) walls[idx(x, y)] = 1; }
    }
    // houses in their stone-walled yards (7×6), on a jittered grid, never in the sea or up a cliff
    for (let gy = -R + 3; gy <= R - 6; gy += 8) for (let gx = -R + 3; gx <= R - 7; gx += 9) {
      if (hash(gx + cx, gy + cy, 21) < 0.28) continue;
      const x0 = cx + gx + Math.floor(hash(gx, gy, 22) * 2), y0 = cy + gy;
      let ok = Math.hypot(gx + 3.5, (gy + 3) / 0.8) < R - 3;
      for (let y = y0; y <= y0 + 5 && ok; y++) for (let x = x0; x <= x0 + 6 && ok; x++) { if (!inb(x, y)) { ok = false; break; } const i = idx(x, y); if (!land[i] || typ[i] === T.ROCK || typ[i] === T.SAND || Math.abs(elev[i] - elev[idx(x0, y0)]) > 0.35) ok = false; }
      if (!ok) continue;
      for (let y = y0; y <= y0 + 5; y++) for (let x = x0; x <= x0 + 6; x++) { const i = idx(x, y), edge = y === y0 || y === y0 + 5 || x === x0 || x === x0 + 6; typ[i] = T.YARD; if (edge && !(y === y0 + 5 && (x === x0 + 3 || x === x0 + 4))) walls[i] = 1; }
      const h = { x: x0 + 1, y: y0 + 1, w: 5, d: 3, seed: hash(x0, y0, 23), village: s.id };
      houses.push(h); for (let y = h.y; y < h.y + h.d; y++) for (let x = h.x; x < h.x + h.w; x++) solid[idx(x, y)] = 1;
    }
  }
  for (const b of byKind('beacon')) towers.push({ x: b.x, y: b.y });

  // ---- 6. roads: walk between neighbouring settlements over the easiest ground (A*), plus the Hallasan trails
  progress?.('마을과 마을을 잇는 길을 낸다');
  const road = new Uint8Array(N);
  // A* on a coarse grid (4 tiles a step), then the route is drawn back at full detail
  const CS = 4, CW = Math.ceil(W / CS), CH = Math.ceil(H / CS), CN = CW * CH;
  const cElev = new Float32Array(CN), cOk = new Uint8Array(CN), cCost = new Float32Array(CN);
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    const x = Math.min(W - 1, cx * CS + 2), y = Math.min(H - 1, cy * CS + 2), i = idx(x, y), ci = cy * CW + cx;
    cElev[ci] = elev[i]; cOk[ci] = land[i] && !solid[i] ? 1 : 0; cCost[ci] = (typ[i] === T.ROCK ? 0.8 : 0) + (typ[i] === T.FOREST ? 0.6 : 0) + (dCoast[i] < 4 ? 0.8 : 0);
  }
  const cRoad = new Uint8Array(CN);
  function astar(ax, ay, bx, by, uphill = 1) {
    const s0 = Math.floor(ay / CS) * CW + Math.floor(ax / CS), t0 = Math.floor(by / CS) * CW + Math.floor(bx / CS);
    const tx = t0 % CW, ty = (t0 / CW) | 0;
    const g = new Float32Array(CN).fill(Infinity), from = new Int32Array(CN).fill(-1), done = new Uint8Array(CN);
    const hf = [], hi = [];
    const push = (i, f) => { hf.push(f); hi.push(i); let c = hf.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (hf[p] <= hf[c]) break; [hf[p], hf[c]] = [hf[c], hf[p]]; [hi[p], hi[c]] = [hi[c], hi[p]]; c = p; } };
    const pop = () => { const top = hi[0], lf = hf.pop(), li = hi.pop(); if (hf.length) { hf[0] = lf; hi[0] = li; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < hf.length && hf[l] < hf[m]) m = l; if (r < hf.length && hf[r] < hf[m]) m = r; if (m === c) break; [hf[m], hf[c]] = [hf[c], hf[m]]; [hi[m], hi[c]] = [hi[c], hi[m]]; c = m; } } return top; };
    cOk[s0] = cOk[t0] = 1; g[s0] = 0; push(s0, 0);
    while (hf.length) {
      const i = pop(); if (done[i]) continue; done[i] = 1; if (i === t0) break;
      const x = i % CW, y = (i / CW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= CW || ny >= CH) continue; const j = ny * CW + nx;
        if (!cOk[j] || done[j]) continue;
        const slope = Math.abs(cElev[j] - cElev[i]) / CS;
        const c = (dx && dy ? 1.414 : 1) * (1 + slope * 30 * uphill + cCost[j] - (cRoad[j] ? 0.5 : 0));
        const ng = g[i] + c; if (ng < g[j]) { g[j] = ng; from[j] = i; push(j, ng + Math.hypot(nx - tx, ny - ty) * 0.6); }
      }
    }
    if (from[t0] < 0) return null;
    const pts = []; for (let i = t0; i >= 0; i = from[i]) { cRoad[i] = 1; pts.push([(i % CW) * CS + 2, ((i / CW) | 0) * CS + 2]); if (i === s0) break; }
    // smooth the coarse route (Chaikin) and trace it tile by tile
    let q = pts; for (let k = 0; k < 3; k++) { const n = [q[0]]; for (let j = 0; j + 1 < q.length; j++) { const [x0, y0] = q[j], [x1, y1] = q[j + 1]; n.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]); } n.push(q[q.length - 1]); q = n; }
    const out = [];
    for (let j = 0; j + 1 < q.length; j++) { const [x0, y0] = q[j], [x1, y1] = q[j + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); if (inb(x, y)) out.push(idx(x, y)); } }
    return out;
  }
  const paint = (path, w = 1) => { if (!path) return; for (const i of path) { if (distMask[i]) continue; const x = i % W, y = (i / W) | 0; for (let dy = 0; dy <= w; dy++) for (let dx = 0; dx <= w; dx++) { if (!inb(x + dx, y + dy)) continue; const j = idx(x + dx, y + dy); if (!land[j] || solid[j]) continue; road[j] = 1; walls[j] = 0; if (typ[j] !== T.SAND) typ[j] = T.PATH; } } };
  // ring road: settlements in order around the island
  const ring = settle.filter((s) => dCoast[idx(Math.round(s.x), Math.round(s.y))] < 160).sort((a, b) => Math.atan2(a.y - sy, a.x - sx) - Math.atan2(b.y - sy, b.x - sx));
  for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; if (Math.hypot(a.x - b.x, a.y - b.y) < 420) paint(astar(a.x, a.y, b.x, b.y), 1); }
  // inland roads to the mountain towns and the trails up Hallasan
  const byId = Object.fromEntries(P.map((p) => [p.id, p]));
  const link = (a, b, w = 1, up = 1) => { const A = byId[a], B = byId[b]; if (A && B) paint(astar(A.x, A.y, B.x, B.y, up), w); };
  link('pyoseonv', 'seongeup'); link('seongeup', 'susan'); link('jejumok', 'bangseon'); link('bangseon', 'eorimok', 0, 0.6);
  link('eorimok', 'witse', 0, 0.4); link('witse', 'baengnok', 0, 0.3); link('seongpanak', 'baengnok', 0, 0.3); link('jocheon', 'seongpanak', 0, 0.6);
  link('jungmun', 'yeongsil', 0, 0.5); link('yeongsil', 'witse', 0, 0.4); link('hamdeok', 'geomun', 0); link('geomun', 'nokgomaru', 0); link('hallim', 'saebyeol', 0);
  link('jejumok', 'dokkaebi', 0);

  // ---- 7. 밭담 fields in the lowland: jittered cells walled with basalt, a gap on one side
  progress?.('밭담을 쌓는다');
  const CELL = 11;
  const cellOf = (x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let best = 1e9, id = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const px = (cx + k + hash(cx + k, cy + j, 31) * 0.9) * CELL, py = (cy + j + hash(cx + k, cy + j, 32) * 0.9) * CELL, d = (px - x) ** 2 + (py - y) ** 2; if (d < best) { best = d; id = (cx + k) * 7919 + (cy + j); } } return id; };
  const field = new Int32Array(N).fill(-1);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = idx(x, y); if (typ[i] === T.GRASS && !road[i] && !distMask[i]) field[i] = cellOf(x, y); }
  const crop = new Uint8Array(N); // 0 none, 1 보리, 2 조, 3 메밀, 4 무, 5 쉬는 밭(풀)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = idx(x, y), f = field[i]; if (f < 0) continue;
    if (field[i + 1] !== f || field[i + W] !== f) { if (hash(x, y, 33) > 0.06 && hash(x >> 2, y >> 2, 34) > 0.16 && (field[i + 1] >= 0 || field[i + W] >= 0)) walls[i] = 1; continue; } // 밭담 with 올레 gaps every so often: no field closes you in
    const c = 1 + Math.floor(hash(f, 0, 34) * 5); crop[i] = c; typ[i] = c === 5 ? T.GRASS : c === 4 ? T.SOIL : T.FIELD;
  }
  // the 산방산 trail is a path, with no field walls across it
  for (const i of sanbangTrail) { road[i] = 1; walls[i] = 0; solid[i] = 0; if (typ[i] !== T.SAND) typ[i] = T.PATH; }
  // 우도 lies across a channel of open sea: keep one swimmable lane (no deep water) between it and the main island, toward 성산
  for (const d of D) {
    if (d.name !== 'final') continue;
    const prev = new Int32Array(N).fill(-1), q = []; let head = 0, goal = -1;
    for (let y = d.oy; y < d.oy + d.LH; y++) for (let x = d.ox; x < d.ox + d.LW; x++) { const i = idx(x, y); if (inb(x, y) && WATER(typ[i])) { prev[i] = i; q.push(i); } }
    while (head < q.length && goal < 0) { const c = q[head++], cx = c % W, cy = (c / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (prev[n] !== -1) continue;
        if (land[n] && !distMask[n]) { if (nx < d.ox - 30) { prev[n] = c; goal = n; break; } continue; } /* the main island's shore, not 우도's own */ if (!WATER(typ[n]) || distMask[n]) continue; prev[n] = c; q.push(n); } }
    udoLane = [goal, q.length, head];
    for (let c = goal; c >= 0 && prev[c] !== c; c = prev[c]) { const cx = c % W, cy = (c / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!inb(cx + dx, cy + dy)) continue; const n = idx(cx + dx, cy + dy); if (typ[n] === T.DEEP) { typ[n] = T.SEA; elev[n] = Math.max(elev[n], -6.5); } } }
  }
  // nor box in a village: no field wall right along a hand-made place's edge, so its lanes open onto the island
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = idx(x, y); if (!walls[i] || distMask[i]) continue; if (distMask[i - 1] || distMask[i + 1] || distMask[i - W] || distMask[i + W] || distMask[i - W - 1] || distMask[i - W + 1] || distMask[i + W - 1] || distMask[i + W + 1]) walls[i] = 0; }
  // field walls never cut a road
  for (let i = 0; i < N; i++) if (road[i] && !distMask[i]) walls[i] = 0;

  // ---- tile queries
  const at = (x, y) => (inb(x, y) ? typ[idx(x, y)] : T.DEEP);
  const height = (x, y) => (inb(x, y) ? Math.max(0, elev[idx(x, y)]) : 0);
  const rawH = (x, y) => (inb(x, y) ? elev[idx(x, y)] : -1);
  // smooth ground height at a world point (tile centres at +0.5)
  function surface(wx, wz) {
    const x = wx - 0.5, z = wz - 0.5, x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const h00 = rawH(x0, z0), h10 = rawH(x0 + 1, z0), h01 = rawH(x0, z0 + 1), h11 = rawH(x0 + 1, z0 + 1);
    return Math.max(0, h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz);
  }
  const wallSet = { has: (k) => { const c = k.indexOf(','); const x = +k.slice(0, c), y = +k.slice(c + 1); return inb(x, y) && walls[idx(x, y)] === 1; }, add: (k) => { const [x, y] = k.split(',').map(Number); if (inb(x, y)) walls[idx(x, y)] = 1; }, delete: (k) => { const [x, y] = k.split(',').map(Number); if (inb(x, y)) walls[idx(x, y)] = 0; }, [Symbol.iterator]: function* () {} };

  const start = byId.hado;
  return {
    name: 'jeju', open: true, W, H, typ, elev, land, walls: wallSet, wallBits: walls, solidBits: solid, road, crop, dCoast, dLand, districts: D, distMask, birdArena, udoLane,
    at, height, surface, rawH, objects: [], yards: [], zones: {}, exits: [], places: P, oreums, houses, towers, islets: ISLETS.map((s) => ({ ...s, xy: toTile(s.lat, s.lon) })),
    summit: [sx, sy], spawnAt: [Math.round(start.x), Math.round(start.y) + 4], idx, inb, hash,
  };
}
