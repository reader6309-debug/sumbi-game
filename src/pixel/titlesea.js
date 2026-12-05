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

export function createTitleSea(ctx) {
  const { scene, map, camera } = ctx;
  const boat = new THREE.Group();
  const hull = voxMesh(deokpan(), 1 / 16, [0, 0, 0]); hull.castShadow = false; hull.receiveShadow = false; boat.add(hull);
  // 괭이갈매기 따라오는 배: a few gulls ride the wind over the stern
  const gulls = [0, 1, 2].map((i) => { const g = faunaModel('gull'); g.scale.setScalar(0.85); scene.add(g); return { g, ph: i * 2.1, r: 3 + i * 1.3, h: 4.2 + i * 0.8 }; });
  boat.scale.setScalar(1.25);
  scene.add(boat);
  // far off, two more sails on the same evening sea, and a skein of birds crossing the light
  const others = [[38, -26, 0.55, 0.9], [70, 34, 0.42, 1.25]].map(([ahead, side, sc, ph]) => { const g = new THREE.Group(); const m = voxMesh(deokpan(), 1 / 16, [0, 0, 0]); m.castShadow = false; g.add(m); g.scale.setScalar(sc * 1.25); scene.add(g); return { g, ahead, side, ph }; });
  const flock = Array.from({ length: 9 }, (_, i) => { const g = faunaModel('gull'); g.scale.setScalar(0.9); scene.add(g); return { g, i }; });
  // dust of light: little motes drifting in the low sun around the boat
  const NM = 120, mp = new Float32Array(NM * 3), ms = Array.from({ length: NM }, () => [Math.random() * 100, Math.random(), Math.random()]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dotc = document.createElement('canvas'); dotc.width = dotc.height = 32; { const g = dotc.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(0.35, 'rgba(255,210,150,0.55)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dotc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
  motes.frustumCulled = false; scene.add(motes);
  // 윤슬: the sun's road of glitter on the water, from the horizon right up to the boat
  const NG = 420, gp = new Float32Array(NG * 3), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  const glit = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.55, map: new THREE.CanvasTexture(dotc), color: new THREE.Color(1.0, 0.85, 0.6).multiplyScalar(4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 }));
  glit.frustumCulled = false; glit.renderOrder = 5; glit.material.depthTest = false; scene.add(glit); // drawn over the water it lies on
  const placeGlint = (i, cx, cz, sx2, sz2) => { const d = 6 + Math.pow(Math.random(), 0.7) * 220, w = (Math.random() - 0.5) * (1.2 + d * 0.09);
    gp[i * 3] = cx + sx2 * d - sz2 * w; gp[i * 3 + 1] = 0.3; gp[i * 3 + 2] = cz + sz2 * d + sx2 * w; };
  // a wake: soft white foam strips behind
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  const wake = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), foamMat.clone()); scene.add(m); wake.push({ m, t: i / 14 }); }

  // the course: from far out in the north sea straight toward 한라산, coming in past 하도's waters
  const [sx, sy] = map.summit;
  // the course is laid with the sun: the boat sails toward 한라산 with the low winter sun just beside the summit,
  // so the island stands dark against the gold and the light pours over the ridge
  let dir = new THREE.Vector2(0, -1), P0 = new THREE.Vector2(sx, sy), yaw = 0, laid = false;
  function lay() {
    const sd = ctx.sunDir?.(); if (!sd) return; const sunAz = Math.atan2(sd.z, sd.x);
    let pick = null;
    for (const off of [0.16, -0.16, 0.3, -0.3, 0.5, -0.5, 0.8]) { // the first bearing that has open sea behind it
      const ang0 = sunAz + Math.PI + off, ux = Math.cos(ang0), uy = Math.sin(ang0); // start on the far side from the sun
      let ox = sx, oy = sy, best = -1;
      for (let k = 0; k < 1400; k++) {
        const x = Math.round(sx + ux * k), y = Math.round(sy + uy * k);
        if (!map.inb(x, y) || x < 12 || y < 12 || x > map.W - 12 || y > map.H - 12) break;
        const i = map.idx(x, y), dl = WATER(map.typ[i]) ? (map.dLand?.[i] ?? 0) : -1;
        if (dl > best) { best = dl; ox = x; oy = y; }
        if (dl >= 70) break;
      }
      if (best >= 40) { pick = [ox, oy]; break; }
    }
    if (!pick) pick = [sx + 300, sy + 300];
    P0.set(pick[0], pick[1]); dir.set(sx - pick[0], sy - pick[1]).normalize(); yaw = Math.atan2(dir.x, dir.y); laid = true;
  }
  let s = 0;
  const pos = new THREE.Vector3();
  function update(dt, t) {
    if (!laid) lay();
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
    for (const o of others) { const q = s * 0.8 + o.ahead; const ox2 = P0.x + dir.x * q - dir.y * o.side, oz2 = P0.y + dir.y * q + dir.x * o.side;
      o.g.position.set(ox2, Math.sin(t * 1.0 + o.ph) * 0.05 - 0.1, oz2); o.g.rotation.set(Math.sin(t * 0.8 + o.ph) * 0.04, yaw, Math.sin(t + o.ph) * 0.05, 'YXZ'); }
    for (const f of flock) { // a loose V, crossing from right to left far ahead, high in the gold
      const k = ((t * 0.018 + 0.3) % 1), row = Math.ceil(f.i / 2), sd = f.i % 2 ? 1 : -1;
      const ax = p.x + dir.x * 46 - dir.y * (40 - k * 80), az = p.y + dir.y * 46 + dir.x * (40 - k * 80);
      f.g.position.set(ax + dir.x * row * 1.6 * sd - dir.y * row * 1.4, 9 + row * 0.25 + Math.sin(t * 2 + f.i) * 0.15, az + dir.y * row * 1.6 * sd + dir.x * row * 1.4);
      f.g.rotation.set(0, yaw + Math.PI / 2, 0.1); const fl = Math.sin(t * 7 + f.i) * 0.5; f.g.children[1].rotation.z = fl; f.g.children[2].rotation.z = -fl;
    }
    for (let i = 0; i < NM; i++) { const [a, b, c] = ms[i];
      const r = 3 + b * 14, an = a + t * 0.03 * (b - 0.5);
      mp[i * 3] = p.x - dir.x * 6 + Math.cos(an) * r; mp[i * 3 + 1] = 0.6 + c * 4 + Math.sin(t * 0.4 + a) * 0.3; mp[i * 3 + 2] = p.y - dir.y * 6 + Math.sin(an) * r; }
    mg.attributes.position.needsUpdate = true;
    { const sd = ctx.sunDir?.(); if (sd) { const L = Math.hypot(sd.x, sd.z) || 1, sx2 = sd.x / L, sz2 = sd.z / L, cp = camera.position;
      for (let i = 0; i < NG; i++) if (gp[i * 3 + 1] === 0 || Math.random() < 0.35) placeGlint(i, cp.x, cp.z, sx2, sz2); // re-strewn every frame: it twinkles
      gg.attributes.position.needsUpdate = true; } }
    // the camera sits low, behind and off the boat's shoulder, looking past her to the island on the horizon
    // framed on the sun: the boat stands a little left of the low sun, the title between them
    const sd = ctx.sunDir?.(); const L = sd ? Math.hypot(sd.x, sd.z) || 1 : 1, az = sd ? Math.atan2(sd.z / L, sd.x / L) : Math.atan2(dir.y, dir.x);
    const cb = az - 0.3, cx = p.x - Math.cos(cb) * 22, cz = p.y - Math.sin(cb) * 22;
    camera.position.set(cx + Math.sin(t * 0.2) * 0.4, 1.9 + Math.sin(t * 0.5) * 0.1, cz);
    const la = az - 0.14; camera.lookAt(cx + Math.cos(la) * 120, 6.5, cz + Math.sin(la) * 120);
    if (camera.fov !== 20) { camera.fov = 20; camera.updateProjectionMatrix(); } // a long lens: the mountain stands tall over the water
    return p;
  }
  return { update, boat };
}
