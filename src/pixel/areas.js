// 새 지역: 네 던전 가운데 셋과 마지막 섬.
//  용머리 해안 (바다의 신당) — 마을 동쪽 끝 길. 검은 숨에 홀린 큰 새 → 자맥질
//  영실 (돌의 신당) — 오름 들녘 남쪽. 얼음 내(자맥질로 건넘), 오백장군 바위 → 바위 거인 → 돌담 세우기
//  섭지코지 (바람의 신당) — 영실 동쪽. 맞바람 골짜기(돌담 뒤에 숨어 건넘) → 검은 돌개바람 → 방패연
//  검은 숨의 섬 — 마을 앞바다 너머(자맥질). 갈라진 땅(방패연) → 검은 숨의 근원
import { W, H, T, WATER, placeSigns } from './map.js';
import { buildRiftMap } from './rift.js';

const hash = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

function base(name, fill) {
  const g = new Uint8Array(W * H).fill(fill);
  const MW = W, MH = H; // kept: on the island W/H later mean the whole island
  const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? fill : g[y * MW + x]);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; };
  const rect = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, t); };
  const disc = (cx, cy, rx, ry, t) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) set(x, y, t); };
  const walls = new Set();
  const objects = [];
  const M = { g, at, set, rect, disc, walls, objects, yards: [], name, height: () => 0, zones: {}, exits: [] };
  // a winding path of a given width between points
  M.path = (pts, w = 2, t = T.PATH) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * (k / n), y = ay + (by - ay) * (k / n); rect(Math.round(x - w / 2), Math.round(y - w / 2), w, w, t); }
    }
  };
  M.free = (x, y) => !WATER(at(x, y)) && !walls.has(`${x},${y}`) && at(x, y) !== T.PATH && !objects.some((o) => Math.abs(o.x - x - 0.5) < 1 && Math.abs(o.y - y - 0.5) < 1);
  M.inArena = (x, y) => { const z = M.zones.boss; return z && ((x + 0.5 - z.x) / (z.rx + 1.5)) ** 2 + ((y + 0.5 - z.y) / (z.ry + 1.5)) ** 2 < 1; };
  return M;
}
// sprinkle trees / rocks over free tiles of a kind, avoiding paths, arenas and a keep-out test
function scatter(M, kind, tile, density, seed, extra = {}, keep = () => false) {
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (M.at(x, y) !== tile || !M.free(x, y) || M.inArena(x, y) || keep(x, y)) continue;
    if (hash(x, y, seed) < density) M.objects.push({ kind, x: x + 0.3 + hash(x, y, seed + 1) * 0.4, y: y + 0.4 + hash(x, y, seed + 2) * 0.3, ...extra });
  }
}

// ------------------------------------------------------------------ 용머리 해안 · 바다의 신당
export function buildCliffMap() {
  const M = base('cliff', T.GRASS);
  const { set, rect, disc, at } = M;
  // sea wraps the north and the west; a basalt foreshore and layered sandstone cliffs (용머리)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const coast = 9 + Math.sin(x * 0.21) * 1.4 + Math.sin(x * 0.07 + 2) * 1.6;
    const westCoast = 7 + Math.sin(y * 0.25) * 1.3;
    if (y < coast - 2.5 || x < westCoast - 2.5) set(x, y, T.SEA);
    else if (y < coast - 1.2 || x < westCoast - 1.2) set(x, y, T.SHALLOW);
    else if (y < coast + 1.2 || x < westCoast + 1.2) set(x, y, T.ROCK);
  }
  // the dragon's head: a long tongue of stone pointing into the sea, its tip the arena
  disc(17, 13, 9, 6.2, T.ROCK);
  disc(17, 13, 7.6, 5.0, T.SAND);
  M.zones.boss = { x: 17, y: 13, rx: 7.2, ry: 4.8, door: [[25, 17], [25, 18], [25, 19]] };
  rect(23, 15, 4, 6, T.ROCK); rect(24, 17, 3, 3, T.PATH);
  // road from the village (east edge) to the shrine and on to the headland
  M.path([[55, 21.5], [44, 21.5], [36, 24], [30, 20], [25, 18]], 2);
  // 바다의 신당: an altar ringed by low basalt walls, a 불턱 and a 해녀 tewak drying rack
  const sx = 40, sy = 27;
  M.objects.push({ kind: 'altar', x: sx + 0.5, y: sy + 0.5 }, { kind: 'bulteok', x: sx - 4.5, y: sy + 3.5 }, { kind: 'teu', x: sx + 5, y: sy + 4.5 });
  for (let a = 0; a < Math.PI * 2; a += 0.38) { const x = Math.round(sx + Math.cos(a) * 3.4), y = Math.round(sy + Math.sin(a) * 2.6); if (!(y < sy && Math.abs(x - sx) < 2)) M.walls.add(`${x},${y}`); }
  M.path([[sx, 22.5], [sx, sy - 1]], 2);
  // cliff edges: a row of sea-stacks and fallen blocks along the shore
  for (let x = 10; x < W; x += 2) { const y = Math.round(9 + Math.sin(x * 0.21) * 1.4 + Math.sin(x * 0.07 + 2) * 1.6) + 1; if (at(x, y) === T.ROCK && hash(x, y, 4) < 0.6 && !M.inArena(x, y)) M.objects.push({ kind: 'rock', x: x + 0.5, y: y + 0.5 }); }
  scatter(M, 'pine', T.GRASS, 0.07, 11, {}, (x, y) => y < 14);
  scatter(M, 'eoksae', T.GRASS, 0.16, 12);
  scatter(M, 'tuft', T.GRASS, 0.12, 13);
  scatter(M, 'camellia', T.GRASS, 0.03, 14);
  for (const [x, y] of [[50, 33], [30, 36], [12, 34]]) M.objects.push({ kind: 'harubang', x: x + 0.5, y: y + 0.5, ry: 0.4 });
  M.exits.push({ tiles: [[55, 21], [55, 22]], to: 'village', spawn: [53, 21], dir: 'left', label: '하도리' });
  M.enemySpots = [[33, 22], [28, 26], [45, 30], [22, 24], [36, 33]];
  M.spawnAt = [53, 21];
  placeSigns(M, [
    { x: 46, y: 20, title: '용머리 해안', lines: [['용머리 해안 · 바다의 신당', ''], ['바위가 용의 머리처럼 바다로 뻗어 나갔다. 끝에서 검은 날개 소리가 들린다.', '']] },
    { x: 38, y: 23, title: '바다의 신당', lines: [['바다의 신당: 해녀들이 물질 가기 전 무사를 빌던 곳', ''], ['요즘은 검은 숨에 홀린 큰 새가 바다 위를 맴돈다고 한다.', '']] },
    { x: 28, y: 21, title: '용머리 끝', lines: [['이 너머 용머리 끝 · 큰 새의 둥지', ''], ['날아오를 때는 불씨(C)를 던지고, 내려앉으면 빗창(X)으로!', '']] },
  ]);
  return M;
}

// ------------------------------------------------------------------ 영실 · 돌의 신당
export function buildYeongsilMap() {
  const M = base('yeongsil', T.GRASS);
  const { rect, disc, set } = M;
  // a valley of standing stones (오백장군) under Halla's south-west cliffs; snow lies deep
  M.path([[26.5, 0], [26.5, 8], [22, 13]], 2);
  // the cold stream: too fast and icy to wade — only a 자맥질 swimmer crosses
  for (let x = 0; x < W; x++) { const y = 15 + Math.sin(x * 0.18) * 1.5; for (let k = -1; k <= 1; k++) set(x, Math.round(y + k), k === 0 ? T.SEA : T.SHALLOW); }
  M.path([[22, 19], [26, 24], [30, 27], [34, 30]], 2);
  // the stone giant's basin, ringed by pillars
  disc(30, 33, 8.6, 6.2, T.ROCK);
  disc(30, 33, 7.0, 4.8, T.SOIL);
  M.zones.boss = { x: 30, y: 33, rx: 6.8, ry: 4.6, door: [[33, 27], [34, 27], [35, 27]] };
  for (let a = 0; a < Math.PI * 2; a += 0.33) { const x = 30 + Math.cos(a) * 8.0, y = 33 + Math.sin(a) * 5.7; if (!(y < 29 && x > 31 && x < 37)) M.objects.push({ kind: 'pillar', x: x + 0.5, y: y + 0.5, s: hash(Math.round(x), Math.round(y), 3) }); }
  // 오백장군: two long rows of stone generals along the valley
  for (let i = 0; i < 18; i++) { const x = 4 + i * 2.6, y = 5 + Math.sin(i * 0.9) * 1.2; if (Math.abs(x - 26.5) > 2.5) M.objects.push({ kind: 'pillar', x, y: y + 0.5, s: hash(i, 1, 4) }); }
  for (let i = 0; i < 9; i++) { const x = 4 + i * 2.2, y = 24 + Math.sin(i) * 2; M.objects.push({ kind: 'pillar', x, y, s: hash(i, 2, 4) }); }
  // 돌의 신당 by the stream's south bank
  M.objects.push({ kind: 'altar', x: 14.5, y: 21.5 }, { kind: 'cairn', x: 12.5, y: 20.5 }, { kind: 'cairn', x: 16.5, y: 20.5 });
  scatter(M, 'pine', T.GRASS, 0.11, 21, {}, (x, y) => (y > 12 && y < 19));
  scatter(M, 'tuft', T.GRASS, 0.1, 22);
  scatter(M, 'rock', T.GRASS, 0.025, 23);
  // road on east to 섭지코지
  M.path([[38, 33], [48, 34.5], [55, 34.5]], 2);
  M.exits.push({ y: 0, x0: 26, x1: 27, to: 'oreum', spawn: [26, H - 2], dir: 'up', label: '오름 들녘' });
  M.exits.push({ tiles: [[55, 34], [55, 35]], to: 'wind', spawn: [2, 21], dir: 'right', label: '섭지코지' });
  M.enemySpots = [[20, 10], [32, 9], [24, 22], [12, 26], [40, 22]];
  M.spawnAt = [26, 2];
  placeSigns(M, [
    { x: 29, y: 3, title: '영실', lines: [['영실 · 돌의 신당', ''], ['설문대할망의 오백 아들이 바위가 되어 섰다는 골짜기.', '']] },
    { x: 24, y: 12, title: '얼음 내', lines: [['한겨울, 내가 꽁꽁 얼어붙었다.', ''], ['얼음 위로 걸어서 건널 수 있다. 미끄러우니 조심.', '']] },
    { x: 33, y: 25, title: '장군 바위 골', lines: [['이 아래 바위 거인이 잠들어 있다.', ''], ['땅을 내려찍기 전에 바닥이 붉게 빛난다. 피했다가 등의 빛나는 틈을 쳐라!', '']] },
  ]);
  return M;
}

// ------------------------------------------------------------------ 섭지코지 · 바람의 신당
export function buildWindMap() {
  const M = base('wind', T.GRASS);
  const { set, rect, disc } = M;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = 4 + Math.sin(x * 0.19) * 1.2, s = H - 5 + Math.sin(x * 0.23 + 1) * 1.2, e = W - 4 + Math.sin(y * 0.3) * 1.0;
    if (y < n - 1 || y > s + 1 || x > e + 1) set(x, y, T.SEA); else if (y < n || y > s || x > e) set(x, y, T.ROCK);
  }
  // the gale gully: walled in by basalt, the wind howls straight down it from the east
  const g0 = 10, g1 = 36, gy0 = 17, gy1 = 25;
  for (let x = g0; x <= g1; x++) { M.walls.add(`${x},${gy0}`); M.walls.add(`${x},${gy1}`); }
  rect(g0, gy0 + 1, g1 - g0 + 1, gy1 - gy0 - 1, T.SAND);
  M.zones.gale = { x0: g0, x1: g1, y0: gy0 + 1, y1: gy1 - 1, dir: -1 }; // pushes toward -x (west)
  // 바람막이 돌담 (real Jeju windbreaks): short stubs, staggered, far apart — the gust comes in beats (main.js),
  // so you dash in the lull from the lee of one to the next, and raise your own 돌담 where the gap is too long
  const breaks = [[17, 19], [17, 20], [23, 23], [23, 22], [31, 19], [31, 20]];
  for (const [x, y] of breaks) M.walls.add(`${x},${y}`);
  M.zones.galeRocks = breaks;
  // 협자연대: the Joseon beacon platform that really stands on 섭지코지, at the gully's mouth; 방사탑 along the cliff
  M.objects.push({ kind: 'bangsatap', x: g1 + 2.5, y: gy0 - 1.5 }, { kind: 'bangsatap', x: g1 + 2.5, y: gy1 + 2.5 });
  M.path([[1, 21], [g0, 21]], 2); M.path([[g1, 21], [40, 21]], 2);
  for (let y = 0; y < H; y++) if (y <= gy0 || y >= gy1) { M.walls.add(`${g1},${y}`); M.walls.add(`${g1 + 1},${y}`); } // cliffs: the gully is the only way east
  disc(45, 21, 7.6, 6.0, T.ROCK); disc(45, 21, 6.2, 4.8, T.SAND);
  M.zones.boss = { x: 45, y: 21, rx: 6.0, ry: 4.6, door: [[38, 20], [38, 21], [38, 22]] };
  // 바람의 신당: windmills of rope and cloth, a 방사탑 (stone tower against ill wind)
  M.objects.push({ kind: 'bangsatap', x: 6.5, y: 12.5 }, { kind: 'altar', x: 5.5, y: 15.5 }, { kind: 'bangsatap', x: 6.5, y: 28.5 });
  for (const [x, y] of [[48, 9], [52, 30], [20, 9], [26, 31]]) M.objects.push({ kind: 'harubang', x: x + 0.5, y: y + 0.5, ry: 2.6 });
  scatter(M, 'eoksae', T.GRASS, 0.3, 31, {}, (x, y) => y > 16 && y < 26 && x < 40);
  scatter(M, 'tuft', T.GRASS, 0.14, 32);
  M.exits.push({ tiles: [[0, 21], [0, 22]], to: 'yeongsil', spawn: [53, 34], dir: 'left', label: '영실' });
  M.enemySpots = [[16, 11], [42, 14], [42, 28], [30, 12], [30, 29]];
  M.spawnAt = [2, 21];
  placeSigns(M, [
    { x: 4, y: 18, title: '섭지코지', lines: [['섭지코지 · 바람의 신당', ''], ['바닷바람이 골짜기를 따라 거꾸로 분다.', '']] },
    { x: g0 - 2, y: 19, title: '맞바람 골', lines: [['바람이 숨을 쉬듯 몰아쳤다 잦아든다.', ''], ['억새가 눕기 시작하면 곧 돌풍이다. 잦아들 때 달려서(Shift) 바람막이 돌담 뒤로 숨자.', ''], ['돌담 사이가 너무 멀면, 내 돌담(C)을 세워 쉬어 가자.', '']] },
  ]);
  return M;
}

// ------------------------------------------------------------------ 검은 숨의 섬
export function buildFinalMap() {
  const M = base('final', T.ROCK);
  const { set, rect, disc } = M;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot((x + 0.5 - 28) / 25, (y + 0.5 - 22) / 19);
    if (d > 1) set(x, y, T.SEA); else if (d > 0.93) set(x, y, T.SHALLOW); else if (d > 0.86) set(x, y, T.SAND);
  }
  // a crater ringed by black cliffs; two clefts you can only cross on a kite (방패연)
  disc(28, 18, 9.5, 7.2, T.SOIL);
  M.zones.boss = { x: 28, y: 18, rx: 9.0, ry: 6.8, door: [[27, 26], [28, 26], [29, 26]] };
  for (let a = 0; a < Math.PI * 2; a += 0.12) { const x = Math.round(28 + Math.cos(a) * 10.4), y = Math.round(18 + Math.sin(a) * 8.0); if (!(y > 24 && Math.abs(x - 28) < 2)) M.walls.add(`${x},${y}`); }
  M.path([[28, 40], [28, 26]], 2);
  for (const cy of [36, 31]) for (let x = 0; x < W; x++) { M.set(x, cy, T.CWALL); M.set(x, cy + 1, T.CWALL); } // 갈라진 땅: solid black chasms (main.js makes CWALL solid)
  M.zones.clefts = [36, 31];
  scatter(M, 'rock', T.ROCK, 0.06, 41, {}, (x, y) => y > 30 && y < 38);
  scatter(M, 'pine', T.SAND, 0.05, 42);
  M.exits.push({ tiles: [[27, 42], [28, 42], [29, 42]], to: 'village', spawn: [26, 5], dir: 'down', label: '하도 앞바다' });
  M.enemySpots = [[20, 39], [36, 39], [16, 28], [40, 28]];
  M.spawnAt = [28, 41];
  placeSigns(M, [
    { x: 30, y: 39, title: '우도', lines: [['바다 안개 너머의 작은 섬. 모든 검은 숨이 여기서 흘러나온다.', ''], ['갈라진 땅은 방패연(C)으로 건너자.', '']] },
  ]);
  return M;
}

export const NEW_AREAS = {
  cliff: { build: buildCliffMap, title: ['용머리 해안', '바다의 신당 · 검은 날개가 맴도는 절벽'], music: 'oreum' },
  yeongsil: { build: buildYeongsilMap, title: ['영실', '돌의 신당 · 오백장군 바위 골짜기'], music: 'oreum' },
  wind: { build: buildWindMap, title: ['섭지코지', '바람의 신당 · 거꾸로 부는 바람'], music: 'oreum' },
  final: { build: buildFinalMap, title: ['우도', '모든 검은 숨이 흘러나오는 곳'], music: 'cave' },
  rift: { build: buildRiftMap, title: ['이세계', '시공 너머 · 검은 숨이 태어난 곳'], music: 'fog' }, // (not on the island: through the 정낭 문 in 우도's crater)
};
