// 숨비마을 tile map (1 tile = 16 px = 1 m). North (sea) is the top row.
// Layout follows 구좌읍 하도리: basalt foreshore with a 불턱 and a small 포구 (도대불) to the west,
// a white-sand beach to the east, stone-walled yards on both sides of the village road,
// the 폭낭 plaza in the middle, and carrot / 월동무 fields to the south.
export const W = 56, H = 44;
export const T = { DEEP: 0, SEA: 1, SHALLOW: 2, SAND: 3, ROCK: 4, GRASS: 5, PATH: 6, YARD: 7, SOIL: 8, FIELD: 9 };
export const WATER = (t) => t <= T.SHALLOW;

export function shoreRow(x) { return Math.round(8 + Math.sin(x * 0.23) * 0.8 + Math.sin(x * 0.07 + 1) * 1.0); }

export function buildMap() {
  const g = new Uint8Array(W * H).fill(T.GRASS);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? T.GRASS : g[y * W + x];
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
  rect(26, 23, 2, 9, T.PATH);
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
    objects.push({ kind: 'jeongnang', x: gx + 1, y: gy + 0.5, poles: yd.id === 'sundeok' ? 3 : yd.id === 'okja' ? 1 : 0 });
    const jx = yd.x + 7, jy = yd.side === 'n' ? yd.y + 5 : yd.y + 1.6;
    objects.push({ kind: 'jars', x: jx + 0.2, y: jy + 0.4 });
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
  objects.push({ kind: 'sign', x: 25.4, y: 24.6, text: '숨비마을 · 하도리' });
  // 돌하르방 pair guarding the road into the village, 방사탑 at the village edges
  objects.push({ kind: 'harubang', x: 2.5, y: 20.5, ry: Math.PI / 2 }, { kind: 'harubang', x: 2.5, y: 23.5, ry: Math.PI / 2 });
  objects.push({ kind: 'harubang', x: 53.5, y: 20.5, ry: -Math.PI / 2 }, { kind: 'harubang', x: 53.5, y: 23.5, ry: -Math.PI / 2 });
  objects.push({ kind: 'bangsatap', x: 11.5, y: 11.5 }, { kind: 'bangsatap', x: 41.5, y: 29.5 });

  // ---- trees: coastal pines, a border of pines around the edges, camellias here and there
  const r = (n) => (Math.sin(n * 91.7) * 43758.5) % 1;
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const edge = x < 2 || x > W - 3 || y > H - 3;
    if (edge && at(x, y) === T.GRASS && !walls.has(`${x},${y}`) && Math.abs(r(x * 7 + y)) > 0.25) objects.push({ kind: 'pine', x: x + 0.5 + (r(x + y * 3) * 0.3), y: y + 0.6 });
  }
  for (const [x, y] of [[33, 11], [36, 11], [46, 11], [50, 12], [12, 11], [2, 11], [52, 18], [22, 27], [32, 28], [53, 26]]) if (at(x, y) === T.GRASS) objects.push({ kind: 'pine', x: x + 0.5, y: y + 0.6 });
  for (const [x, y] of [[22, 15], [31, 15], [12, 20], [41, 19], [22, 29], [41, 28], [53, 21]]) if (at(x, y) === T.GRASS && !walls.has(`${x},${y}`)) objects.push({ kind: 'camellia', x: x + 0.5, y: y + 0.6, big: true });

  // grass tufts and flowers scattered on open grass
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (at(x, y) === T.GRASS && !walls.has(`${x},${y}`) && Math.abs(r(x * 13.1 + y * 7.7)) < 0.35) objects.push({ kind: 'tuft', x: x + 0.2 + Math.abs(r(x + y)) * 0.6, y: y + 0.3 + Math.abs(r(x * y + 1)) * 0.5 });

  return { g, at, walls, objects, yards };
}
