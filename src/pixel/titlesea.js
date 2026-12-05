// 시작 화면의 바다: 덕판배 한 척이 물마루를 타고 제주로 간다. 수평선 위로 한라산과 섬의 기슭이 떠 있다.
// (덕판배 — 제주의 옛 돛배. 두 돛대에 띠·무명 돛을 달고, 뱃머리에 넓적한 '덕판'을 댔다.)
import * as THREE from 'three';
import { Vox, voxMesh } from './voxel.js';
import { WATER } from './map.js';
import { faunaModel } from './fauna.js';

function deokpan() {
  const v = new Vox();
  const WOOD = [0x6a4a2e, 0x7a5636, 0x5a3e26], DARK = 0x3a2818;
  const wood = (x, y, z) => WOOD[(Math.abs(x * 3 + y * 7 + z) % 3)];
  // hull: long and broad, flat-bottomed, rising to a square bow plank (덕판) and a raised stern
  for (let z = -22; z <= 22; z++) {
    const w = Math.round(7.5 - Math.pow(Math.abs(z) / 22, 2.4) * 4.5);
    const lift = Math.round(Math.pow(Math.abs(z) / 22, 3) * 4);
    for (let x = -w; x <= w; x++) {
      v.set(x, lift, z, wood(x, 0, z));                            // bottom
      if (Math.abs(x) === w) for (let y = lift; y <= 6 + lift; y++) v.set(x, y, z, y === 6 + lift ? DARK : wood(x, y, z)); // sides, a dark gunwale
    }
  }
  v.box(-4, 4, 22, 4, 11, 23, (x, y) => (y === 11 ? DARK : 0x8a6440)); // 덕판: the broad bow board
  v.box(-5, 5, -23, 5, 12, -22, (x, y) => (y === 12 ? DARK : 0x7a5636)); // stern
  v.box(-6, 5, -14, 6, 5, 14, (x, z) => (Math.abs(z) % 4 === 0 ? DARK : 0x8a6644)); // deck planks
  // masts and two big square sails of cloth, battened
  const mast = (z, h) => v.box(0, 6, z, 0, 6 + h, z, 0x4a3420);
  mast(6, 46); mast(-10, 36);
  const sail = (z, y0, y1, half, bow) => {
    for (let y = y0; y <= y1; y++) for (let x = -half; x <= half; x++) {
      const b = Math.round(Math.sin(((y - y0) / (y1 - y0)) * Math.PI) * bow * (1 - (x / half) ** 2 * 0.4));
      v.set(x, y, z + 1 + b, (y - y0) % 6 === 0 ? 0x8a7a5a : ((x + y) & 3) ? 0xe8dcc0 : 0xdccfae);
    }
  };
  sail(6, 14, 50, 11, 3); sail(-10, 12, 40, 8, 2);
  // a little flag, rope, a 테왁 hung at the stern, two figures at the oars
  v.box(0, 53, 6, 0, 53, 9, 0xb83a2a); v.box(0, 52, 6, 0, 52, 8, 0xb83a2a);
  v.ball(6, 8, -19, 1.6, 1.6, 1.6, 0xe86a2a);
  for (const [x, z] of [[-2, -17], [3, 16]]) { v.box(x, 6, z, x + 1, 12, z + 1, 0xe8e0cc); v.ball(x + 0.5, 14, z + 0.5, 1.6, 1.6, 1.6, 0xc89070); v.box(x - 1, 15, z - 1, x + 2, 15, z + 2, 0xd8c890); }
  return v;
}

export function createTitleSea({ scene, map, camera }) {
  const boat = new THREE.Group();
  const hull = voxMesh(deokpan(), 1 / 16, [0, 0, 0]); hull.castShadow = false; hull.receiveShadow = false; boat.add(hull);
  // 괭이갈매기 따라오는 배: a few gulls ride the wind over the stern
  const gulls = [0, 1, 2].map((i) => { const g = faunaModel('gull'); g.scale.setScalar(0.85); scene.add(g); return { g, ph: i * 2.1, r: 3 + i * 1.3, h: 4.2 + i * 0.8 }; });
  boat.scale.setScalar(1.25);
  scene.add(boat);
  // a wake: soft white foam strips behind
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  const wake = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), foamMat.clone()); scene.add(m); wake.push({ m, t: i / 14 }); }

  // the course: from far out in the north sea straight toward 한라산, coming in past 하도's waters
  const [sx, sy] = map.summit;
  // from the south, off 서귀포: the side where 한라산 rises steepest straight out of the sea
  const ang0 = 75 * Math.PI / 180, ux = Math.cos(ang0), uy = Math.sin(ang0);
  let ox = sx, oy = sy, best = -1; // the open water farthest from any shore along that line
  for (let k = 0; k < 1400; k++) {
    const x = Math.round(sx + ux * k), y = Math.round(sy + uy * k);
    if (!map.inb(x, y) || x < 12 || y < 12 || x > map.W - 12 || y > map.H - 12) break;
    const i = map.idx(x, y), dl = WATER(map.typ[i]) ? (map.dLand?.[i] ?? 0) : -1;
    if (dl > best) { best = dl; ox = x; oy = y; }
    if (dl >= 120) break; // far enough out that the whole mountain stands on the horizon, near enough to see the shore
  }
  const dir = new THREE.Vector2(sx - ox, sy - oy).normalize();
  const P0 = new THREE.Vector2(ox, oy);
  const yaw = Math.atan2(dir.x, dir.y);
  boat.rotation.y = yaw;
  let s = 0;
  const pos = new THREE.Vector3();
  function update(dt, t) {
    s += dt * 0.55; if (s > 30) s = 0; // a slow sail in; quietly begins again long before landfall
    const p = P0.clone().addScaledVector(dir, s);
    pos.set(p.x, Math.sin(t * 1.1) * 0.06 - 0.12, p.y);
    boat.position.copy(pos);
    boat.rotation.set(Math.sin(t * 0.9) * 0.045, yaw + Math.sin(t * 0.37) * 0.03, Math.sin(t * 1.1 + 1) * 0.05, 'YXZ');
    for (const w of wake) {
      w.t += dt * 0.12; if (w.t > 1) w.t -= 1;
      const back = 3.2 + w.t * 9, side = (w.t * 9 + 1) * 0.22 * (wake.indexOf(w) % 2 ? 1 : -1);
      w.m.position.set(p.x - dir.x * back - dir.y * side, 0.03, p.y - dir.y * back + dir.x * side);
      w.m.scale.setScalar(1 + w.t * 2.2); w.m.material.opacity = 0.32 * (1 - w.t);
    }
    for (const q of gulls) {
      const a = t * (0.35 + q.r * 0.03) + q.ph, gx = p.x - dir.x * 2 + Math.cos(a) * q.r, gz = p.y - dir.y * 2 + Math.sin(a) * q.r * 0.6;
      q.g.position.set(gx, q.h + Math.sin(t * 0.8 + q.ph) * 0.4, gz); q.g.rotation.set(0, a + Math.PI, 0.3);
      const f = Math.sin(t * 6 + q.ph) * (Math.sin(t * 0.6 + q.ph) > 0.3 ? 0.5 : 0.06); q.g.children[1].rotation.z = f; q.g.children[2].rotation.z = -f;
    }
    // the camera sits low, behind and off the boat's shoulder, looking past her to the island on the horizon
    const cx = p.x - dir.x * 22 - dir.y * 8, cz = p.y - dir.y * 22 + dir.x * 8;
    camera.position.set(cx + Math.sin(t * 0.2) * 0.4, 1.9 + Math.sin(t * 0.5) * 0.1, cz);
    const lx = p.x + dir.x * 120 + dir.y * 22, lz = p.y + dir.y * 120 - dir.x * 22;
    camera.lookAt(lx, 6.5, lz);
    if (camera.fov !== 20) { camera.fov = 20; camera.updateProjectionMatrix(); } // a long lens: the mountain stands tall over the water
    return p;
  }
  return { update, boat };
}
