// Layout of 숨비마을 (modelled on 구좌읍 하도리, east Jeju).
// Axes: +x east, -z north. The sea lies to the north, as on Jeju's north-east coast;
// the village sits on a low basalt plain, carrot fields (구좌 당근) rise to the south.
import { fbm2, noise2, smooth, lerp } from './noise.js';

export const WORLD = 260; // terrain size in metres (square, centred on origin)

export function shoreZ(x) {
  return -38 + 5 * Math.sin(x * 0.045 + 1.0) + 3 * fbm2(x * 0.02, 7.3, 3);
}

// White-sand cove east of the village (하도 해수욕장 / 토끼섬 쪽)
export function coveMask(x, z) {
  return smooth(16, 30, x) * (1 - smooth(78, 95, x));
}

// ---- compounds: each is a yard enclosed by 울담 with a 초가 (안거리) and sometimes 밖거리 ----
// gap: side of the yard wall that opens to the alley (olle). 'n' = north (-z), 's' = south (+z)
export const COMPOUNDS = [
  { id: 'sundeok', name: '순덕 할망 집', x: -24, z: 22, rot: 0.05, w: 20, d: 15, gap: 'n', outer: true, olle: [[-24.5, 14.2], [-22.5, 10.5], [-24.0, 7.0], [-21.0, 3.6]] },
  { id: 'okja', name: '옥자 삼촌 집', x: -27, z: -13, rot: -0.07, w: 18, d: 13, gap: 's', outer: false },
  { id: 'h3', x: 21, z: -12, rot: 0.09, w: 19, d: 14, gap: 's', outer: true },
  { id: 'h4', x: 25, z: 15, rot: -0.04, w: 18, d: 14, gap: 'n', outer: false },
  { id: 'h5', x: -55, z: 3, rot: 0.12, w: 17, d: 13, gap: 'e', outer: false },
  { id: 'h6', x: 56, z: 4, rot: -0.1, w: 17, d: 13, gap: 'w', outer: true },
  { id: 'h7', x: -9.5, z: -16, rot: 0.03, w: 15, d: 12, gap: 's', outer: false },
  { id: 'h8', x: 40.5, z: -14, rot: -0.06, w: 16, d: 12, gap: 's', outer: false },
  { id: 'h9', x: -46, z: -14, rot: 0.08, w: 16, d: 12, gap: 's', outer: true },
  { id: 'h10', x: -6.8, z: 24.5, rot: -0.03, w: 12, d: 13, gap: 'e', outer: false },
  { id: 'h11', x: 14.5, z: 27, rot: 0.05, w: 14, d: 12, gap: 'w', outer: false },
  { id: 'h12', x: -43, z: 22, rot: -0.05, w: 16, d: 13, gap: 'n', outer: false },
  { id: 'h13', x: 43, z: 18, rot: 0.07, w: 16, d: 13, gap: 'n', outer: true },
];

// ---- paths (packed earth) as polylines with half-widths ----
export const PATHS = [
  { w: 1.45, pts: [[-75, 3], [-50, 2.5], [-30, 2.0], [-10, 1.6], [0, 2.0], [12, 2.6], [32, 2.2], [52, 3.5], [75, 4.5]] }, // 마을 안길
  { w: 1.5, pts: [[1.5, -36], [0.5, -28], [2.0, -18], [0.4, -8], [0.0, 2.0], [0.5, 8]] },                              // 갯가로 내려가는 길
  { w: 1.2, pts: [[-24.5, 14.2], [-22.5, 10.5], [-24.0, 7.0], [-21.0, 3.6]] },                                            // 순덕 할망 집 올레
  { w: 1.1, pts: [[-27, -6.2], [-27.5, -2], [-26, 1.8]] },
  { w: 1.1, pts: [[21, -4.8], [20.4, -1], [21.5, 2.4]] },
  { w: 1.1, pts: [[25, 7.8], [24.2, 4.4]] },
  { w: 1.3, pts: [[0.5, 8], [3, 24], [1, 44], [4, 70]] },                                                                // 밭으로 가는 길
];

export const PLAZA = { x: 1.5, z: 11.5, r: 6.5 }; // 폭낭 아래 쉼팡

function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
  const dx = wx - vx * t, dz = wz - vz * t;
  return Math.sqrt(dx * dx + dz * dz);
}

export function pathMask(x, z) {
  let m = 0;
  for (const p of PATHS) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const d = segDist(x, z, p.pts[i][0], p.pts[i][1], p.pts[i + 1][0], p.pts[i + 1][1]);
      const wob = p.w * (1 + 0.25 * (noise2(x * 0.6, z * 0.6) - 0.5));
      m = Math.max(m, 1 - smooth(wob * 0.55, wob, d));
    }
  }
  const pd = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  m = Math.max(m, 1 - smooth(PLAZA.r - 1.5, PLAZA.r, pd));
  return m;
}

// local <-> world for a compound
export function toLocal(c, x, z) {
  const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  return [dx * cs - dz * sn, dx * sn + dz * cs];
}
export function toWorld(c, lx, lz) {
  const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
  return [c.x + lx * cs + lz * sn, c.z - lx * sn + lz * cs];
}

function rawHeight(x, z) {
  const d = z - shoreZ(x); // >0 inland
  const cove = coveMask(x, z);
  // inland plain rising gently toward 오름 country in the south
  let land = 0.55 + 3.2 * smooth(0, 120, d) + 0.35 * fbm2(x * 0.025, z * 0.025, 4) + 0.12 * fbm2(x * 0.15, z * 0.15, 2);
  // rocky basalt foreshore (갯바위): broken, knobbly, just above and below the tide line
  const knob = Math.pow(Math.abs(fbm2(x * 0.22, z * 0.22, 4)), 0.8) * 1.3 + 0.3 * fbm2(x * 0.9, z * 0.9, 2);
  const rocky = lerp(-1.6, 0.45, smooth(-14, 3, d)) + knob * (1 - smooth(1, 6, d)) * smooth(-18, -6, d);
  // sand: smooth, gentle slope into emerald shallows
  const sand = lerp(-1.1, 0.5, smooth(-20, 6, d)) + 0.04 * fbm2(x * 0.3, z * 0.3, 2);
  let shore = lerp(rocky, sand, cove);
  // sea floor
  const deep = -1.6 - Math.max(0, -d - 12) * 0.16 + 0.8 * fbm2(x * 0.05, z * 0.05, 3) * smooth(-14, -30, d);
  let h;
  if (d > 4) h = lerp(shore, land, smooth(4, 14, d));
  else if (d > -14) h = shore;
  else h = lerp(shore, Math.max(deep, -9), smooth(-14, -24, d));
  if (d > 4 && d <= 14) h = lerp(shore, land, smooth(4, 14, d));
  return Math.max(h, -9);
}

export function heightAt(x, z) {
  let h = rawHeight(x, z);
  // flatten compounds and paths slightly so buildings sit level
  for (const c of COMPOUNDS) {
    const [lx, lz] = toLocal(c, x, z);
    const m = (1 - smooth(c.w * 0.5 - 1, c.w * 0.5 + 3, Math.abs(lx))) * (1 - smooth(c.d * 0.5 - 1, c.d * 0.5 + 3, Math.abs(lz)));
    if (m > 0) h = lerp(h, c.padH ?? (c.padH = rawHeight(c.x, c.z)), m);
  }
  const pm = pathMask(x, z);
  if (pm > 0 && h > 0.3) h -= 0.06 * pm;
  return h;
}

// is the ground at (x,z) wet sea (player cannot walk there before learning to swim)
export const SEA_LEVEL = 0.0;

// ---- 밭 (fields) south of the village, each enclosed by 밭담 ----
// 구좌 is Jeju's carrot country; in December the carrot and 월동무 fields are green.
export const FIELDS = [
  { x0: -70, z0: 34, x1: -42, z1: 58, crop: 'carrot' },
  { x0: -39, z0: 36, x1: -10, z1: 60, crop: 'radish' },
  { x0: 8, z0: 34, x1: 36, z1: 56, crop: 'carrot' },
  { x0: 39, z0: 32, x1: 70, z1: 54, crop: 'fallow' },
  { x0: -66, z0: 62, x1: -30, z1: 88, crop: 'carrot' },
  { x0: 8, z0: 60, x1: 44, z1: 86, crop: 'radish' },
];
export function fieldAt(x, z) {
  for (const f of FIELDS) if (x > f.x0 + 1 && x < f.x1 - 1 && z > f.z0 + 1 && z < f.z1 - 1) return f;
  return null;
}
