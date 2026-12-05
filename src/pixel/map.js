// 숨비마을 tile map (1 tile = 16 px = 1 m). North (sea) is the top row.
// Layout follows 구좌읍 하도리: basalt foreshore with a 불턱 and a small 포구 (도대불) to the west,
// a white-sand beach to the east, stone-walled yards on both sides of the village road,
// the 폭낭 plaza in the middle, and carrot / 월동무 fields to the south.
// W, H are live: the open island (jeju.js) resizes them before anything else reads them
export let W = 56, H = 44;
export function setDims(w, h) { W = w; H = h; }
export const T = { DEEP: 0, SEA: 1, SHALLOW: 2, SAND: 3, ROCK: 4, GRASS: 5, PATH: 6, YARD: 7, SOIL: 8, FIELD: 9, CAVE: 10, CWALL: 11, LIME: 12, FOREST: 13, MEADOW: 14, ALPINE: 15, ICE: 16 }; // ICE: a frozen stream — solid ground
export const WATER = (t) => t <= T.SHALLOW;

export function shoreRow(x) { return Math.round(8 + Math.sin(x * 0.23) * 0.8 + Math.sin(x * 0.07 + 1) * 1.0); }


// 표지판: nudged onto the nearest free tile beside the given spot. lines = [[제주어/안내, 풀이], ...]
export function placeSigns(m, list) {
  const taken = (x, y) => m.objects.some((o) => o.kind !== 'tuft' && o.kind !== 'eoksae' && Math.abs(o.x - x - 0.5) < 0.9 && Math.abs(o.y - y - 0.5) < 0.9);
  for (const sg of list) {
    let best = null;
    for (let r = 0; r <= 3 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r && !best; dx++) {
      const x = sg.x + dx, y = sg.y + dy, t = m.at(x, y);
      if (WATER(t) || m.walls.has(`${x},${y}`) || taken(x, y) || (t === T.PATH && !sg.onPath)) continue;
      if (m.height && m.height(x, y) > 0.3 && !sg.onHill) continue;
      best = [x, y];
    }
    if (best) m.objects.push({ kind: 'sign', x: best[0] + 0.5, y: best[1] + 0.5, title: sg.title, lines: sg.lines, icon: sg.icon });
  }
}

export function buildMap() {
  const g = new Uint8Array(W * H).fill(T.GRASS);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const MW = W, MH = H; // this map's own size, kept: on the island W/H later mean the whole island
  const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? T.GRASS : g[y * MW + x];
  const rect = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, t); };
  const walls = new Set(); const wall = (x, y) => walls.add(`${x},${y}`); const unwall = (x, y) => walls.delete(`${x},${y}`);
  const objects = [];

  // ---- sea and shore
  for (let x = 0; x < W; x++) {
    const s = shoreRow(x);
    for (let y = 0; y < s; y++) set(x, y, y < s - 5 ? T.DEEP : y < s - 2 ? T.SEA : T.SHALLOW);
    for (let y = s; y < s + 3; y++) set(x, y, x < 31 ? T.ROCK : T.SAND);
    if (x >= 31 && x < 52) set(x, s + 3, T.SAND);
  }
  // tide-pool rocks poking out of the shallows on the basalt side
  for (const [x, dy] of [[3, -1], [9, -2], [13, -1], [17, -2], [22, -1], [25, -2], [28, -1]]) set(x, shoreRow(x) + dy, T.ROCK);

  // ---- village road (east–west) and the lane down to the shore and up to the fields
  rect(2, 21, 52, 2, T.PATH);
  rect(26, shoreRow(26) + 1, 2, 22 - shoreRow(26), T.PATH);
  rect(26, 23, 2, 21, T.PATH); // lane south past the fields toward the oreum country
  rect(23, 18, 8, 7, T.PATH); // plaza
  objects.push({ kind: 'poknang', x: 27, y: 19.6 });
  for (const [x, y] of [[24, 19], [30, 19], [24, 23], [30, 23]]) objects.push({ kind: 'bench', x: x + 0.5, y: y + 0.5 });

  // ---- yards: walls with a gap toward the road, a 초가 at the back, 장독대, 정낭 at the gap
  const yards = [
    { id: 'okja', x: 3, y: 13, side: 'n' }, { id: 'h2', x: 13, y: 13, side: 'n' }, { id: 'h3', x: 33, y: 13, side: 'n' }, { id: 'h4', x: 43, y: 13, side: 'n' },
    { id: 'h5', x: 3, y: 24, side: 's' }, { id: 'sundeok', x: 13, y: 24, side: 's' }, { id: 'h7', x: 33, y: 24, side: 's' }, { id: 'h8', x: 43, y: 24, side: 's' },
  ];
  for (const yd of yards) {
    const w = 9, h = 7;
    rect(yd.x + 1, yd.y + 1, w - 2, h - 2, T.YARD);
    for (let i = 0; i < w; i++) { wall(yd.x + i, yd.y); wall(yd.x + i, yd.y + h - 1); }
    for (let j = 0; j < h; j++) { wall(yd.x, yd.y + j); wall(yd.x + w - 1, yd.y + j); }
    // gap faces the road: north-row yards open south, south-row yards open north
    const gy = yd.side === 'n' ? yd.y + h - 1 : yd.y;
    const gx = yd.x + 4;
    unwall(gx, gy); unwall(gx + 1, gy);
    // little olle from the gap to the road
    for (let y = Math.min(gy, 21); y <= Math.max(gy, 22); y++) { set(gx, y, T.PATH); set(gx + 1, y, T.PATH); }
    // house at the back of the yard, facing the gap
    const hy = yd.side === 'n' ? yd.y + 1 : yd.y + h - 4;
    objects.push({ kind: 'house', x: yd.x + 2, y: hy, w: 5, d: 3, face: yd.side === 'n' ? 's' : 'n', id: yd.id });
    objects.push({ kind: 'jeongnang', yard: yd.id, x: gx + 1, y: gy + 0.5, poles: yd.id === 'sundeok' ? 3 : yd.id === 'okja' ? 1 : 0 });
    const jx = yd.x + 7, jy = yd.side === 'n' ? yd.y + 5 : yd.y + 1.6;
    if (yd.id === 'h3') { // 갈옷 옷방: persimmon-dyed cloth drying on a line, a shop sign by the gate
      objects.push({ kind: 'clothesline', x: yd.x + 5.6, y: yd.y + 4.4 });
      objects.push({ kind: 'shopsign', x: gx - 0.5, y: gy + 1.4 });
    } else objects.push({ kind: 'jars', x: jx + 0.2, y: jy + 0.4 });
    objects.push({ kind: 'camellia', x: yd.x + 1.6, y: yd.side === 'n' ? yd.y + 5.2 : yd.y + 1.8, big: false });
    if (yd.id === 'sundeok') objects.push({ kind: 'heobeok', x: yd.x + 3.3, y: yd.y + 2.4 });
    yd.gate = { x: gx + 1, y: gy };
    yd.door = { x: yd.x + 4.5, y: yd.side === 'n' ? yd.y + 4.6 : yd.y + 2.4 };
  }

  // ---- olle walls lining the road between yards
  for (let x = 2; x < 54; x++) for (const y of [20, 23]) {
    const nearYard = yards.some((yd) => x >= yd.x - 1 && x <= yd.x + 9 && ((y === 20 && yd.side === 'n') || (y === 23 && yd.side === 's')));
    const lane = x >= 23 && x <= 30;
    if (!nearYard && !lane && at(x, y) === T.GRASS) wall(x, y);
  }

  // ---- fields south: 밭담 around black volcanic soil with carrot rows
  const fields = [[3, 31, 10, 9, 'carrot'], [15, 31, 10, 9, 'radish'], [30, 31, 10, 9, 'carrot'], [42, 31, 10, 9, 'fallow']];
  for (const [x0, y0, w, h, crop] of fields) {
    rect(x0 + 1, y0 + 1, w - 2, h - 2, crop === 'fallow' ? T.SOIL : T.FIELD);
    for (let i = 0; i < w; i++) { wall(x0 + i, y0); wall(x0 + i, y0 + h - 1); }
    for (let j = 0; j < h; j++) { wall(x0, y0 + j); wall(x0 + w - 1, y0 + j); }
    unwall(x0 + 4, y0); unwall(x0 + 5, y0);
    if (crop !== 'fallow') for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) objects.push({ kind: crop, x: x + 0.5, y: y + 0.55 });
  }

  // ---- shore features
  const bs = shoreRow(20);
  objects.push({ kind: 'bulteok', x: 20.5, y: bs + 1.2 });
  const ps = shoreRow(6);
  objects.push({ kind: 'dodaebul', x: 7.5, y: ps + 0.6 });
  for (let y = ps - 4; y <= ps; y++) wall(9, y); // breakwater into the sea
  for (const x of [8, 10]) wall(x, ps - 4);
  objects.push({ kind: 'teu', x: 6.5, y: ps - 1.6 });
  // 원담: a stone fish-trap arc in the shallows off the beach
  for (let a = 0; a <= 10; a++) { const t = a / 10 * Math.PI; wall(Math.round(43 + Math.cos(t) * 5), Math.round(shoreRow(43) - 1 - Math.sin(t) * 2.5)); }
  for (const [x, dy] of [[12, 0], [15, 1], [24, 0], [29, 1], [5, 1], [18, 2]]) objects.push({ kind: 'rock', x: x + 0.5, y: shoreRow(x) + dy + 0.5 });
  // 돌하르방 pair guarding the road into the village, 방사탑 at the village edges
  objects.push({ kind: 'harubang', x: 2.5, y: 20.5, ry: Math.PI / 2 }, { kind: 'harubang', x: 2.5, y: 23.5, ry: Math.PI / 2 });
  objects.push({ kind: 'harubang', x: 53.5, y: 20.5, ry: -Math.PI / 2 }, { kind: 'harubang', x: 53.5, y: 23.5, ry: -Math.PI / 2 });
  objects.push({ kind: 'bangsatap', x: 11.5, y: 11.5 }, { kind: 'bangsatap', x: 41.5, y: 29.5 });

  // ---- trees: coastal pines, a border of pines around the edges, camellias here and there
  const r = (n) => (Math.sin(n * 91.7) * 43758.5) % 1;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const edge = x < 2 || x > W - 3 || y > H - 3;
    if (edge && at(x, y) === T.GRASS && !walls.has(`${x},${y}`) && Math.abs(r(x * 7 + y)) > 0.85 && (x + y) % 3 === 0) objects.push({ kind: 'pine', x: x + 0.5 + (r(x + y * 3) * 0.3), y: y + 0.6 }); // (the village now opens onto the whole island: only a few pines at its edge, never a wall of trunks)
  }
  for (const [x, y] of [[33, 11], [36, 11], [46, 11], [50, 12], [12, 11], [2, 11], [52, 18], [22, 27], [32, 28], [53, 26]]) if (at(x, y) === T.GRASS) objects.push({ kind: 'pine', x: x + 0.5, y: y + 0.6 });
  for (const [x, y] of [[22, 15], [31, 15], [12, 20], [41, 19], [22, 29], [41, 28], [53, 21]]) if (at(x, y) === T.GRASS && !walls.has(`${x},${y}`)) objects.push({ kind: 'camellia', x: x + 0.5, y: y + 0.6, big: true });

  // grass tufts and flowers scattered on open grass
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (at(x, y) === T.GRASS && !walls.has(`${x},${y}`) && Math.abs(r(x * 13.1 + y * 7.7)) < 0.18) objects.push({ kind: 'tuft', x: x + 0.2 + Math.abs(r(x + y)) * 0.6, y: y + 0.3 + Math.abs(r(x * y + 1)) * 0.5 });

  // the village road runs on east to 용머리 해안 (바다의 신당)
  for (const y of [21, 22]) for (let x = 50; x < W; x++) if (at(x, y) !== T.PATH && !walls.has(`${x},${y}`)) set(x, y, T.PATH);
  for (let i = objects.length - 1; i >= 0; i--) { const o = objects[i]; if (o.x >= 50 && o.y >= 20.6 && o.y <= 23.4) objects.splice(i, 1); } // keep the road east clear (trees, signs)
  const M = { g, at, walls, objects, yards, name: 'village', height: () => 0, exits: [{ y: H - 1, x0: 26, x1: 27, to: 'oreum', spawn: [26, 1], dir: 'down', label: '오름 들녘' },
    { tiles: [[55, 21], [55, 22]], to: 'cliff', spawn: [53, 21], dir: 'left', label: '용머리 해안' },
    { tiles: [[24, 3], [25, 3], [26, 3], [27, 3]], to: 'final', spawn: [28, 41], dir: 'up', label: '우도', need: 'final' }] };
  const ps2 = shoreRow(6), bs2 = shoreRow(20);
  placeSigns(M, [
    { x: 50, y: 19, title: '동쪽 길', lines: [['→ 용머리 해안 · 바다의 신당', ''], ['큰길을 따라 동쪽 끝으로 가면 바다 절벽이 나온다.', '']] },
    { x: 24, y: 24, title: '하도리', lines: [['어서 오세요, 하도리', ''], ['← 불턱 · 포구      ↑ 갯가      → 갈옷집 · 원담', ''], ['↓ 보리밭 · 오름 들녘', '']] },
    { x: 17, y: bs2 + 2, title: '불턱', lines: [['불턱 · 해녀들이 물질 전후로 불을 피워 몸을 녹이던 돌담 쉼터', ''], ['여기서 물질 기술도 배우고 마을 소식도 나눴어요.', '']] },
    { x: 5, y: ps2 + 2, title: '도대불', lines: [['도대불 · 밤바다에 나간 배가 돌아올 때 길을 밝혀 주던 옛 등대', ''], ['밤이 되면 불이 켜집니다.', '']] },
    { x: 41, y: shoreRow(41) + 1, title: '원담', lines: [['원담 · 바다에 돌을 둥글게 쌓아 물고기를 잡던 담', ''], ['밀물에 들어온 물고기가 썰물이면 담 안에 갇혀요.', '']] },
    { x: 31, y: 17, onPath: true, title: '폭낭', lines: [['마을 폭낭(팽나무)', ''], ['여름이면 그늘에 모여 쉬고, 마을 일을 의논하던 자리', '']] },
    { x: 24, y: 30, title: '보리밭', lines: [['검은 흙 보리밭에 밭담을 둘렀어요.', ''], ['바람이 돌 틈으로 빠져나가서 담이 무너지지 않아요.', '']] },
    { x: 2, y: 22, onPath: true, title: '← 종달리', lines: [['← 종달리 · 지미봉', ''], ['(아직은 갈 수 없다)', '']] },
    { x: 53, y: 22, onPath: true, title: '하도 해변 →', lines: [['하도 갯가 · 철새 오는 곳 →', ''], ['(아직은 갈 수 없다)', '']] },
    { x: 22, y: 23, title: '현상금 방', lines: [['관아에서 내건 방', '']] },
    { x: 6, y: 23, title: '고씨네', lines: [['고씨네 집', ''], ['정낭은 E로 걸거나 내릴 수 있다.', '']] },
    { x: 36, y: 23, title: '양씨네', lines: [['양씨네 집', '']] },
    { x: 46, y: 23, title: '부씨네', lines: [['부씨네 집', '']] },
    { x: 28, y: 41, title: '↓ 오름 들녘', lines: [['억새 들판 · 제주마 목장 · 본향당', '']] },
  ]);
  return M;
}

// ---------------------------------------------------------------- 오름 지대 (south of the village)
// A grassland of 억새 (silver grass) at its December best, a stone-walled 제주마 pasture,
// a 본향당 under its sacred tree, and an oreum climbed by a coir-matted spiral trail.
export const OREUM = { cx: 36, cy: 20, r: 10, top: 6 };
export function oreumHeight(x, y) {
  const d = Math.hypot(x + 0.5 - OREUM.cx, y + 0.5 - OREUM.cy);
  if (d >= OREUM.r) return 0;
  let h = OREUM.top * Math.pow(1 - d / OREUM.r, 0.85);
  if (d < 2.6) h -= (2.6 - d) * 0.9; // 굼부리: the crater bowl on top
  return Math.round(h * 4) / 4;
}
let TRAIL_PTS = null;
function coneH(x, y) {
  const d = Math.hypot(x - OREUM.cx, y - OREUM.cy);
  if (d >= OREUM.r) return 0;
  let h = OREUM.top * Math.pow(1 - d / OREUM.r, 0.85);
  if (d < 2.6) h -= (2.6 - d) * 0.9;
  return h;
}
// height of the oreum surface at a continuous point (tile units), the trail cut in flat
export function oreumSurface(x, y) {
  let h = coneH(x, y);
  if (h <= 0 || !TRAIL_PTS) return Math.max(0, h);
  let best = 1e9, th = 0;
  for (let i = 0; i < TRAIL_PTS.length; i += 2) { const p = TRAIL_PTS[i], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < best) { best = d; th = p.h; } }
  const d = Math.sqrt(best);
  if (d < 0.6) return th;
  if (d < 1.6) { const t = (d - 0.6); return th + (h - th) * t * t * (3 - 2 * t); }
  return h;
}
export function trailDist(x, y) { let best = 1e9; if (!TRAIL_PTS) return best; for (let i = 0; i < TRAIL_PTS.length; i++) { const p = TRAIL_PTS[i], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < best) best = d; } return Math.sqrt(best); }
export function buildOreumMap() {
  const g = new Uint8Array(W * H).fill(T.GRASS);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const MW = W, MH = H; // this map's own size, kept: on the island W/H later mean the whole island
  const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? T.GRASS : g[y * MW + x];
  const rect = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, t); };
  const walls = new Set(); const wall = (x, y) => walls.add(`${x},${y}`); const unwall = (x, y) => walls.delete(`${x},${y}`);
  const objects = [];
  const heights = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) heights[y * W + x] = oreumHeight(x, y);

  // lane from the village, branching west to the shrine and pasture, east to the oreum
  rect(26, 0, 2, H, T.PATH); // lane: village (north) → 영실 (south)
  rect(8, 12, 20, 2, T.PATH);
  rect(8, 12, 2, 10, T.PATH);
  // spiral trail up the oreum: heights rise gently along it
  const trail = [], trailPts = [];
  for (let k = 0; k <= 240; k++) {
    const a = Math.PI * 0.95 + k / 240 * Math.PI * 1.9, rr = OREUM.r - 0.6 - k / 240 * (OREUM.r - 3.2);
    trailPts.push({ x: OREUM.cx + Math.cos(a) * rr, y: OREUM.cy + Math.sin(a) * rr, h: 0.25 + (k / 240) * (OREUM.top - 0.8) });
  }
  for (let k = 0; k <= 60; k++) {
    const a = Math.PI * 0.95 + k / 60 * Math.PI * 1.9, rr = OREUM.r - 0.6 - k / 60 * (OREUM.r - 3.2);
    const x = Math.round(OREUM.cx - 0.5 + Math.cos(a) * rr), y = Math.round(OREUM.cy - 0.5 + Math.sin(a) * rr);
    const key = `${x},${y}`;
    if (!trail.length || trail[trail.length - 1].key !== key) trail.push({ x, y, key });
  }
  TRAIL_PTS = trailPts;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) heights[y * W + x] = oreumSurface(x + 0.5, y + 0.5);
  // join the trail foot to the lane
  for (let x = 27; x <= trail[0].x; x++) set(x, trail[0].y, T.PATH);
  for (let y = Math.min(trail[0].y, 12); y <= Math.max(trail[0].y, 12); y++) set(27, y, T.PATH);
  // crater rim lookout
  const top = trail[trail.length - 1];
  const lookout = [top.x, top.y]; // 정상 전망대
  // 동백 숲 속 이름 없는 돌무더기: a quiet place nobody explains (an easter egg, it changes nothing in the story)
  const memorial = [50, 39];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3; objects.push({ kind: 'camellia', x: memorial[0] + 0.5 + Math.cos(a) * 2.3, y: memorial[1] + 0.5 + Math.sin(a) * 1.9 }); }
  objects.push({ kind: 'cairn', x: memorial[0] + 0.5, y: memorial[1] + 0.5 });
  objects.push({ kind: 'cavemouth', x: 48.5, y: 7.2 }); // 거문오름 분화구 숲: the way down into the lava tubes

  // 제주마 pasture (west), stone-walled
  const px0 = 3, py0 = 24, pw = 18, ph = 13;
  for (let i = 0; i < pw; i++) { wall(px0 + i, py0); wall(px0 + i, py0 + ph - 1); }
  for (let j = 0; j < ph; j++) { wall(px0, py0 + j); wall(px0 + pw - 1, py0 + j); }
  unwall(px0 + 5, py0); unwall(px0 + 6, py0);
  for (let y = 22; y < 24; y++) for (const x of [8, 9]) set(x, y, T.PATH);
  objects.push({ kind: 'horse', x: 8.5, y: 28.5, coat: 'chestnut', id: 'horse1' }, { kind: 'horse', x: 14.5, y: 31.5, coat: 'black', id: 'horse2' }, { kind: 'horse', x: 11.5, y: 34.5, coat: 'bay', id: 'horse3' });

  // 본향당 (north-west): sacred tree hung with 물색 cloth, an altar, a low stone ring
  const sx = 9, sy = 6;
  objects.push({ kind: 'sintree', x: sx + 0.5, y: sy + 0.5 });
  objects.push({ kind: 'altar', x: sx + 0.5, y: sy + 2.5 });
  for (let a = 0; a < Math.PI * 2; a += 0.35) { const x = Math.round(sx + Math.cos(a) * 4), y = Math.round(sy + 0.5 + Math.sin(a) * 3.4); if (y < sy + 3) wall(x, y); }
  rect(sx - 1, sy + 3, 3, 3, T.PATH);
  for (let y = sy + 3; y < 12; y++) set(sx, y, T.PATH);

  // trees around the edges (곰솔 and camellia); 억새 grows in drifts, leaving open meadow between
  const drift = (x, y) => 0.5 + 0.28 * Math.sin(x * 0.31 + Math.sin(y * 0.17) * 2) + 0.22 * Math.sin(y * 0.27 - x * 0.12 + 1.3);
  const r = (n) => Math.abs((Math.sin(n * 91.7) * 43758.5) % 1);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const edge = x < 2 || x > W - 3 || y > H - 3;
    const free = at(x, y) === T.GRASS && !walls.has(`${x},${y}`) && heights[y * W + x] === 0;
    if (edge && free && r(x * 7 + y) > 0.8 && (x + y) % 3 === 0 && !(y < 2 && x > 23 && x < 30)) objects.push({ kind: 'pine', x: x + 0.5, y: y + 0.6 });
    else if (free && !edge && drift(x, y) > 0.62 && at(x, y) === T.GRASS && !(x > px0 - 1 && x < px0 + pw && y > py0 - 1 && y < py0 + ph)) {
      for (let k = 0; k < 2; k++) objects.push({ kind: 'eoksae', x: x + 0.1 + r(x + y + k * 9) * 0.8, y: y + 0.1 + r(x * y + 1 + k * 5) * 0.8 });
    }
    else if (free && x > px0 && x < px0 + pw - 1 && y > py0 && y < py0 + ph - 1 && r(x * 3 + y) < 0.35) objects.push({ kind: 'tuft', x: x + 0.3, y: y + 0.5 });
  }
  for (let k = 0; k < 40; k++) { // a few 억새 on the oreum slopes, kept clear of the trail
    const a = r(k * 1.7) * Math.PI * 2, d = 2.8 + r(k * 2.3) * (OREUM.r - 3.2);
    const x = OREUM.cx - 0.5 + Math.cos(a) * d, y = OREUM.cy - 0.5 + Math.sin(a) * d;
    if (trailPts.every((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) > 1.8)) objects.push({ kind: 'eoksae', x, y, onHill: true });
  }
  for (const [x, y] of [[22, 6], [30, 4], [45, 34], [24, 38], [50, 8]]) objects.push({ kind: 'camellia', x: x + 0.5, y: y + 0.6, big: true });

  const trailSet = new Set(trail.map((p) => p.key));
  const M = { g, at, walls, objects, yards: [], name: 'oreum', heights, trail: trailSet, trailPts, inland: true, lookout, memorial,
    height: (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? 0 : heights[y * MW + x],
    surface: oreumSurface,
    exits: [{ y: 0, x0: 26, x1: 27, to: 'village', spawn: [26, H - 2], dir: 'up', label: '하도리' },
      { y: H - 1, x0: 26, x1: 27, to: 'yeongsil', spawn: [26, 1], dir: 'down', label: '영실' },
      { tiles: [[48, 7], [49, 7]], to: 'cave', spawn: [7, 3], dir: 'down', label: '불의 신당' }] };
  placeSigns(M, [
    { x: 46, y: 9, title: '굴 입구 비석', lines: [['비석에 새긴 글: "거문오름 불길이 바다로 흘러간 길"', ''], ['오름에서 흘러나온 용암이 바다까지 흐르며 굴을 여럿 만들었다고 한다.', ''], ['땅 아래로 이어진 굴 입구. 불의 신당이 잠들어 있다고 한다.', '']] },
    { x: lookout[0] + 1, y: lookout[1] + 1, onHill: true, title: '오름 정상', lines: [['오름 정상', ''], ['들녘이 한눈에 내려다보인다. (M 지도)', '']] },
    { x: 28, y: 13, title: '갈림길', lines: [['↑ 하도리    ← 본향당 · 제주마 목장    → 오름 오르는 길', '']] },
    { x: 10, y: 22, title: '제주마 목장', lines: [['제주마 목장', ''], ['나라에 바치는 귀한 말(공마)이니 놀라게 하지 마세요.', ''], ['말 앞에서 E를 누르면 올라탈 수 있다.', '']] },
    { x: 11, y: 10, title: '본향당', lines: [['본향당: 마을을 지키는 본향신을 모신 당', ''], ['신목에 물색 천을 걸고 무사를 빌었어요. 조용히 들어가세요.', '']] },
    { x: trail[0].x - 1, y: trail[0].y - 1, title: '오름 오르는 길', lines: [['오름 오르는 길 · 정상까지', ''], ['송이는 밟으면 부서지니 길로만 다니세요.', ''], ['길에 검은 숨이 새어 나오는 구멍이 있어요. 조심!', '']] },
  ]);
  return M;
}
