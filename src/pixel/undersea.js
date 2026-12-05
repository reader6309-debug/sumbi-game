// 바닷속 (물질): 자맥질로 물속에 들면 바닥까지 내려가 헤엄친다. 숨이 다하기 전에 올라와야 한다 (숨비소리).
//  · 바다 밑: 감태·모자반 숲, 현무암 바위, 남쪽 바다의 연산호, 자리돔 떼
//  · 물질: 바위에 붙은 전복, 소라, 구살(성게)을 딴다 (E)
//  · 용왕 제단 (성산 앞바다 밑): 조개 짝 맞추기 — 바닷속 신당
//  · 할망의 마지막 물질 (하도 앞바다 밑 궤): 할망이 남긴 숨을 따라 들어가는 이야기 굴
import * as THREE from 'three';
import { Vox, voxMesh, voxMat } from './voxel.js';
import { WATER, T } from './map.js';
import { toTile } from './jeju.js';
import { sfx } from './audio.js';
import { createSeaLife } from './fauna.js';

const S16 = 1 / 16, E = 1 / 8;
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const BASs = [0x23262c, 0x2e3238, 0x3a3e46, 0x484c56];

export function createUndersea(ctx) {
  const { scene, map, world, player, combat, bag } = ctx;
  const { W, H } = map;
  const st = { on: false, t: 0, warn: false };
  const rawH = (x, y) => { const X = Math.max(0, Math.min(W - 1, Math.floor(x))), Y = Math.max(0, Math.min(H - 1, Math.floor(y))), fx = x - X, fy = y - Y; const a = map.rawH(X, Y), b = map.rawH(Math.min(W - 1, X + 1), Y), c = map.rawH(X, Math.min(H - 1, Y + 1)), d = map.rawH(Math.min(W - 1, X + 1), Math.min(H - 1, Y + 1)); return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy; };
  const FLOOR = -6.2; // as deep as a 해녀 goes
  const depthAt = (fx, fy) => Math.max(rawH(fx + 0.5, fy + 0.5) + 0.35, FLOOR);
  const seaAt = (x, y) => map.inb(x, y) && WATER(map.typ[map.idx(x, y)]) && !map.distMask?.[map.idx(x, y)]; // the open sea (the hand-made places keep their own shallows)
  // where the sea's places go is fixed by the sea itself, not by whether you can swim yet (they were missing for anyone who loaded before 자맥질)
  const swimT = (t) => t === T.SHALLOW || t === T.SEA;
  const canDive = (x, y) => seaAt(x, y) && map.rawH(x, y) < -1.0 && (map.dLand?.[map.idx(x, y)] ?? 9) >= 2;
  bag.mulj ??= {}; // harvested spots

  // ------------------------------------------------------------ the look of being under the sea
  const veil = document.createElement('div'); veil.id = 'undersea'; veil.innerHTML = '<i class="rays"></i><i class="motes"></i><div class="gauge"><b>물속</b><span></span></div>'; document.body.appendChild(veil);
  const saved = {};
  function enter() {
    if (st.on) return;
    st.on = true; st.t = 0; st.warn = false; veil.classList.add('on'); sfx('splash'); ctx.onEnter?.();
    saved.fog = scene.fog.color.getHex(); saved.near = scene.fog.near; saved.far = scene.fog.far; saved.bg = scene.background?.clone?.() ?? null;
    if (world.water) world.water.visible = false;
    ctx.weatherHide?.(true);
  }
  function exit(quiet) {
    if (!st.on) return;
    st.on = false; veil.classList.remove('on'); ctx.onExit?.();
    scene.fog.color.setHex(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far; if (saved.bg) scene.background = saved.bg;
    if (world.water) world.water.visible = true;
    ctx.weatherHide?.(false);
    if (!quiet) { sfx('sumbi'); ctx.toast?.('호오이— 숨비소리', ''); }
  }
  const deep = new THREE.Color(0x0e3a48), mid = new THREE.Color(0x1d6474);

  // ------------------------------------------------------------ the sea floor, made near you (16×16 patches)
  const CH = 16, patches = new Map();
  const G = {};
  function kelpGeo(k) { const v = new Vox(); const h = 10 + k * 5; for (let y = 0; y < h; y++) { const x = Math.round(Math.sin(y * 0.5 + k) * 1.2); v.set(x, y, 0, y % 4 === 0 ? 0x5a6a2a : k % 2 ? 0x6a5a22 : 0x3e5a2a); if (y % 3 === 1) v.set(x + 1, y, 0, 0x7a6a2a); } return voxMesh(v, S16 * 1.3, [0, 0, 0]).geometry; }
  function coralGeo(k) { const v = new Vox(), cols = [[0xe86a8a, 0xf2a0b0], [0xf0904a, 0xf8c070], [0xa070d0, 0xc8a0f0]][k % 3]; for (let b = 0; b < 6; b++) { let x = 0, z = 0; for (let y = 0; y < 7; y++) { x += Math.round(h3(b, y, k) * 2 - 1); z += Math.round(h3(y, b, k) * 2 - 1); v.set(x, y, z, y > 4 ? cols[1] : cols[0]); } } return voxMesh(v, S16 * 1.2, [0, 0, 0]).geometry; }
  function rockGeo(k) { const v = new Vox(); v.ball(0, 2, 0, 4 + k, 3 + (k % 2), 3.5 + k * 0.5, (x, y, z) => (y > 3 && h3(x, y, z) < 0.3 ? 0x3e5a3a : BASs[Math.floor(h3(x + k, y, z) * 4)])); return voxMesh(v, S16 * 1.4, [0, 0, 0]).geometry; }
  function abaloneMesh() { const v = new Vox(); v.ball(0, 1, 0, 3.4, 1.4, 2.6, (X, Y, Z) => (Y > 1 ? ((X + Z) & 1 ? 0x5a6a48 : 0x6e7e56) : 0xd8c8a8)); for (const [a, b] of [[-2, 1], [0, 2], [2, 1]]) v.set(a, 3, b, 0xa8e8d8); return voxMesh(v, S16, [0, 0, 0]); }
  function soraMesh() { const v = new Vox(); for (let k = 0; k < 6; k++) { const r = 2.6 - k * 0.42; v.ball(0, k, 0, r, 0.6, r, (X, Y, Z) => ((Math.atan2(Z, X) * 3 + Y) % 2 > 1 ? 0xb88a5a : 0xd8b088)); } v.set(2, 1, 0, 0x6a4a3a); v.set(-2, 1, 1, 0x6a4a3a); return voxMesh(v, S16, [0, 0, 0]); }
  function urchinMesh() { const v = new Vox(); v.ball(0, 2, 0, 2.2, 2, 2.2, 0x1a1020); for (let k = 0; k < 14; k++) { const a = k * 2.4, b = (k % 5) * 0.6 - 1.2; v.set(Math.round(Math.cos(a) * 3.6), Math.round(2 + b * 1.5), Math.round(Math.sin(a) * 3.6), 0x2a1838); } return voxMesh(v, S16, [0, 0, 0]); }
  const kelpMat = voxMat.clone(); kelpMat.onBeforeCompile = (sh) => { sh.uniforms.uT = { value: 0 }; kelpMat.userData.sh = sh; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw = position.y * 0.9; vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.); transformed.x += sin(uT * 1.4 + wp.x * 0.7 + wp.z * 0.4) * sw * 0.18; transformed.z += cos(uT * 1.1 + wp.z * 0.6) * sw * 0.12;'); };
  const items = []; // harvestable things currently made
  function buildPatch(px, py) {
    const grp = new THREE.Group(), lists = new Map(), mine = [];
    const put = (geo, m, x, y, z, s = 1, ry = 0) => { const k = geo.uuid + m.uuid; if (!lists.has(k)) lists.set(k, { geo, m, l: [] }); lists.get(k).l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); };
    G.kelp ??= [0, 1, 2, 3].map(kelpGeo); G.coral ??= [0, 1, 2].map(coralGeo); G.rock ??= [0, 1, 2].map(rockGeo);
    const south = py * CH > 760;
    for (let y = py * CH; y < py * CH + CH; y++) for (let x = px * CH; x < px * CH + CH; x++) {
      if (!seaAt(x, y)) continue; const hh = map.rawH(x, y); if (hh < FLOOR - 3 || hh > -0.5) continue;
      const r = h3(x, y, 5), r2 = h3(x, y, 6), wx = x + 0.2 + r2 * 0.6, wz = y + 0.2 + h3(x, y, 7) * 0.6, fy = rawH(wx, wz);
      if (r < 0.10) put(G.kelp[(r2 * 4) | 0], kelpMat, wx, fy, wz, 0.9 + r2 * 0.8, r * 6);
      else if (r < 0.14) put(G.rock[(r2 * 3) | 0], voxMat, wx, fy - 0.1, wz, 0.8 + r2, r * 6);
      else if (south && r < 0.19) put(G.coral[(r2 * 3) | 0], voxMat, wx, fy, wz, 0.9 + r2 * 0.6, r * 6);
      else if (r < 0.2 && !bag.mulj[`${x},${y}`]) { // something to take
        const kind = r2 < 0.4 ? 'jeonbok' : r2 < 0.75 ? 'sora' : 'gusal';
        const m = kind === 'jeonbok' ? abaloneMesh() : kind === 'sora' ? soraMesh() : urchinMesh(); m.position.set(wx, fy + 0.02, wz); m.rotation.y = r * 6; grp.add(m);
        const it = { x, y, wx, wz, kind, m }; items.push(it); mine.push(it);
      }
    }
    for (const { geo, m, l } of lists.values()) { const im = new THREE.InstancedMesh(geo, m, l.length); l.forEach((mx, k) => im.setMatrixAt(k, mx)); im.castShadow = false; im.receiveShadow = true; grp.add(im); }
    scene.add(grp);
    return { grp, mine };
  }
  function streamPatches() {
    const cx = Math.floor(player.fx / CH), cy = Math.floor(player.fy / CH);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const k = `${cx + dx},${cy + dy}`; if (!patches.has(k)) { patches.set(k, buildPatch(cx + dx, cy + dy)); return; } } // one a frame
    for (const [k, p] of patches) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - cx) > 3 || Math.abs(b - cy) > 3) { scene.remove(p.grp); for (const it of p.mine) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); } patches.delete(k); } }
  }
  // 자리돔 떼: small dark-blue fish that school round you while you are down
  const fish = [];
  const fishGeo = new THREE.BoxGeometry(0.12, 0.07, 0.04), fishMat = new THREE.MeshStandardMaterial({ color: 0x2a3e6a, roughness: 0.5, metalness: 0.2 });
  const school = new THREE.InstancedMesh(fishGeo, fishMat, 46); school.frustumCulled = false; school.visible = false; scene.add(school);
  for (let i = 0; i < 46; i++) fish.push({ p: new THREE.Vector3(), v: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5), ph: Math.random() * 6 });
  const dummy = new THREE.Object3D();
  // 돌돔 · 쥐치 · 벵에돔 · 문어 · 보름달물해파리, and if you stay down long enough, a 붉은바다거북
  const seaLife = createSeaLife({ scene, depthAt: (x, y) => depthAt(x, y), onSee: (k) => ctx.onSee?.(k) });

  // ------------------------------------------------------------ 용왕 제단 (성산 앞바다 밑): 조개 짝 맞추기
  const shrine = (() => {
    const [tx, ty] = toTile(33.4590, 126.9480);
    let best = null, bd = 1e9; for (let dy = -80; dy <= 80; dy += 2) for (let dx = -80; dx <= 80; dx += 2) { const x = Math.round(tx + dx), y = Math.round(ty + dy); if (!seaAt(x, y) || !swimT(map.typ[map.idx(x, y)])) continue; const hh = map.rawH(x, y); if (hh > -2.2 || hh < FLOOR + 0.6) continue; let ok = true; for (let k = -3; k <= 3 && ok; k++) for (let j = -3; j <= 3; j++) if (!seaAt(x + j, y + k) || !swimT(map.typ[map.idx(x + j, y + k)]) || map.rawH(x + j, y + k) < FLOOR + 0.3) { ok = false; break; } if (!ok) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = [x, y]; } }
    return best ? { id: 'yongwang', name: '용왕 제단', cx: best[0], cy: best[1] } : null;
  })();
  const clams = [];
  const sstate = { open: [], matched: new Set(), lock: 0 };
  if (shrine) {
    const done = ctx.saved.shrines?.yongwang;
    const g = new THREE.Group(); scene.add(g);
    const altarV = new Vox(); altarV.box(-8, 0, -4, 8, 4, 4, (x, y, z) => BASs[Math.floor(h3(x, y, z) * 4)]); altarV.ball(0, 9, 0, 3, 3, 3, 0xe8e0f0); // a pearl on a stone table
    const altar = voxMesh(altarV, S16, [0, 0, 0]); altar.position.set(shrine.cx + 0.5, depthAt(shrine.cx, shrine.cy - 3) - 0.35, shrine.cy - 2.5); g.add(altar);
    const glow = new THREE.PointLight(0xc8e8ff, 2.2, 6, 1.6); glow.position.set(shrine.cx + 0.5, altar.position.y + 1, shrine.cy - 2.5); g.add(glow);
    const colors = [0xff8aa0, 0x8ad0ff, 0xffd870, 0xa0f0b0];
    const deck = [0, 0, 1, 1, 2, 2, 3, 3].sort(() => Math.random() - 0.5);
    for (let i = 0; i < 8; i++) {
      const x = shrine.cx - 3 + (i % 4) * 2, y = shrine.cy + Math.floor(i / 4) * 2, base = depthAt(x, y) - 0.35;
      const shell = new THREE.Group(); shell.position.set(x + 0.5, base, y + 0.5); g.add(shell);
      const bv = new Vox(); bv.ball(0, 1, 0, 4, 1.2, 3.4, (X, Y, Z) => ((X + 8) % 3 ? 0xd8c8b0 : 0xb8a890)); const bottom = voxMesh(bv, S16, [0, 0, 0]); shell.add(bottom);
      const lid = new THREE.Group(); lid.position.set(0, 0.12, -0.2); shell.add(lid); const lv = new Vox(); lv.ball(0, 1, 3, 4, 1.4, 3.4, (X, Y, Z) => ((X + 8) % 3 ? 0xe8d8c0 : 0xc8b8a0)); lid.add(voxMesh(lv, S16, [0, 0, 0]));
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: colors[deck[i]], emissive: new THREE.Color(colors[deck[i]]).multiplyScalar(0.6), roughness: 0.2 })); pearl.position.y = 0.16; shell.add(pearl);
      clams.push({ x, y, c: deck[i], lid, open: done ? 1 : 0, want: done ? 1 : 0, pearl });
      if (done) sstate.matched.add(i);
    }
  }
  function clamAct(i) {
    if (ctx.saved.shrines?.yongwang || sstate.lock > 0 || sstate.matched.has(i) || sstate.open.includes(i)) return;
    clams[i].want = 1; sstate.open.push(i); sfx('blip');
    if (sstate.open.length === 2) {
      const [a, b] = sstate.open;
      if (clams[a].c === clams[b].c) { sstate.matched.add(a); sstate.matched.add(b); sstate.open = []; sfx('pick');
        if (sstate.matched.size === 8) { sfx('chime'); setTimeout(() => ctx.say('용왕 제단', [['여덟 조개가 모두 짝을 찾아 입을 벌렸다.', ''], ['"바다는 준 만큼 돌려준다. 욕심 내지 말라."', '— 용왕의 목소리를 닮은 물결'], ['해녀들이 물에 들기 전에 용왕께 빌던 말이 떠올랐다.', '']], () => { ctx.saved.shrines = ctx.saved.shrines ?? {}; ctx.saved.shrines.yongwang = true; ctx.reward?.({ id: 'yongwang', name: '용왕 제단' }); }), 600); } }
      else { sstate.lock = 1.1; }
    }
  }

  // ------------------------------------------------------------ 할망의 마지막 물질: 하도 앞바다 밑의 궤 (이야기 굴)
  const story = (() => {
    const home = ctx.home; if (!home) return null;
    let best = null, bd = 1e9;
    for (let dy = -60; dy <= 10; dy++) for (let dx = -40; dx <= 40; dx++) { const x = Math.round(home[0] + dx), y = Math.round(home[1] + dy); if (!seaAt(x, y) || !swimT(map.typ[map.idx(x, y)])) continue; const hh = map.rawH(x, y); if (hh > -1.8 || hh < FLOOR + 0.3 || (map.dLand?.[map.idx(x, y)] ?? 0) < 3) continue;
      let ok = true; for (let k = 0; k <= 12 && ok; k++) { const yy = y - k; if (!seaAt(x, yy) || !swimT(map.typ[map.idx(x, yy)]) || map.rawH(x, yy) < FLOOR + 0.2) ok = false; } if (!ok) continue; // the 궤 runs north and must stay where a 해녀 can swim
      const d = Math.hypot(dx, dy + 20); if (d < bd) { bd = d; best = [x, y]; } }
    return best ? { x: best[0], y: best[1] } : null;
  })();
  const cave = { g: null, done: !!bag.halmangCave, trail: [], jelly: [] };
  const caveMat = voxMat.clone(); caveMat.transparent = true; // the 궤's arch: thinned to a ghost while you swim inside, so the rock never fills the screen
  if (story) {
    const g = new THREE.Group(); scene.add(g); cave.g = g;
    // the 궤: a low arch of black rock on the sea floor, a long tunnel, a chamber with a pocket of air at the end
    const L = 9, base = depthAt(story.x, story.y) - 0.35;
    const seg = (k) => { const v = new Vox(); for (let z = 0; z < 8; z++) for (let a = 0; a <= Math.PI; a += 0.08) { const r = 14 + Math.sin((k * 8 + z) * 0.3) * 2; v.set(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.9), -z, BASs[Math.floor(h3(k * 8 + z, a * 10, 1) * 4)]); v.set(Math.round(Math.cos(a) * (r + 1)), Math.round(Math.sin(a) * (r + 1) * 0.9), -z, BASs[0]); } return voxMesh(v, S16 * 2, [0, 0, 0]); };
    for (let k = 0; k < L; k++) { const m = seg(k); m.material = caveMat; m.position.set(story.x + 0.5, depthAt(story.x, story.y - k) - 0.4, story.y + 0.5 - k); g.add(m); }
    const endBase = depthAt(story.x, story.y - L - 2.75) - 0.4;
    { const v = new Vox(); for (let a = 0; a < Math.PI * 2; a += 0.05) for (let rr = 0; rr < 3; rr++) { const R = 26 + rr; v.set(Math.round(Math.cos(a) * R), Math.round(Math.abs(Math.sin(a * 3)) * 6 + rr * 3), Math.round(Math.sin(a) * R), BASs[(rr + 1) % 4]); } const m = voxMesh(v, S16 * 2, [0, 0, 0]); m.position.set(story.x + 0.5, endBase, story.y + 0.5 - L - 2.75); g.add(m); } // the chamber wall
    const glowA = new THREE.PointLight(0x8cf0ff, 0, 7, 1.4); glowA.position.set(story.x + 0.5, endBase + 1.2, story.y - L + 0.5 - 2.8); g.add(glowA); cave.glow = glowA;
    // the air pocket and what is left in it: 할망's float and her 빗창
    const tv = new Vox(); tv.ball(0, 3, 0, 5, 3.5, 5, 0xf28a1a); for (let i = -4; i <= 4; i += 2) tv.box(i, -4, 0, i, 0, 0, 0x6a5a3a);
    const tewak = voxMesh(tv, S16, [0, 0, 0]); tewak.position.set(story.x + 0.5, endBase + 0.3, story.y + 0.5 - L - 2.8); g.add(tewak); cave.tewak = tewak;
    cave.end = [story.x, story.y - L - 3];
    // the trail of her breath, from the shore down to the mouth: small blue motes
    if (!cave.done) for (let k = 0; k < 18; k++) { const t = k / 17, x = ctx.home[0] + (story.x - ctx.home[0]) * t, y = ctx.home[1] - 6 + (story.y + 1 - ctx.home[1] + 6) * t; const mote = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9cf0ff).multiplyScalar(2) })); mote.position.set(x + 0.5, -0.2, y + 0.5); g.add(mote); cave.trail.push(mote); }
    // 검은 해파리: drifting black jellies in the tunnel — touch one and it stings the breath out of you
    for (let k = 0; k < 6; k++) { const j = new THREE.Group(); const bell = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1838, emissive: new THREE.Color(0x6a2a9a), emissiveIntensity: 0.5, transparent: true, opacity: 0.85 })); j.add(bell); for (let i = 0; i < 5; i++) { const ten = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: 0x5a2a7a })); ten.position.set(Math.cos(i * 1.3) * 0.15, -0.25, Math.sin(i * 1.3) * 0.15); j.add(ten); } g.add(j); cave.jelly.push({ g: j, x: story.x + 0.5 + (k % 2 ? 0.6 : -0.6), y0: story.y - 1.5 - k * 1.7, ph: k * 1.3 }); }
  }
  function storyEnd() {
    bag.halmangCave = true; cave.done = true; for (const m of cave.trail) m.visible = false;
    for (const j of cave.jelly) j.g.visible = false; // her breath has cleared the 궤: the black jellies are gone
    ctx.onStory?.(); // main plays the memory scene and gives her 빗창
  }

  // ------------------------------------------------------------ per frame
  let acc = 0;
  function update(dt, t) {
    kelpMat.userData.sh && (kelpMat.userData.sh.uniforms.uT.value = t);
    acc += dt; if (acc > 0.05) { acc = 0; if (Math.hypot(player.fx - (st.lastX ?? 0), player.fy - (st.lastY ?? 0)) > 4 || patches.size < 25) { const near = WATER(map.at(player.tx, player.ty)) || map.dCoast?.[map.idx(player.tx, player.ty)] < 30; if (near) streamPatches(); } }
    for (const c of clams) { c.open += (c.want - c.open) * Math.min(1, dt * 8); c.lid.rotation.x = -c.open * 1.1; c.pearl.visible = c.open > 0.3; }
    if (sstate.lock > 0) { sstate.lock -= dt; if (sstate.lock <= 0) { for (const i of sstate.open) clams[i].want = 0; sstate.open = []; } }
    if (cave.g) {
      { const inside = st.on && story && Math.abs(player.fx - story.x) < 3 && player.fy < story.y + 1.5 && player.fy > story.y - 13; caveMat.opacity += ((inside ? 0.28 : 1) - caveMat.opacity) * Math.min(1, dt * 4); caveMat.depthWrite = caveMat.opacity > 0.95; }
      for (const [k, m] of cave.trail.entries()) { m.position.y = -0.3 + Math.sin(t * 2 + k) * 0.15; m.material.color.setScalar(1.2 + Math.sin(t * 3 + k * 0.5)); }
      if (cave.glow) cave.glow.intensity = st.on && Math.hypot(player.fx - cave.end[0], player.fy - cave.end[1]) < 16 ? 2 + Math.sin(t * 2) * 0.4 : 0;
      for (const j of cave.jelly) { if (!j.g.visible) continue; if (cave.done) { j.g.visible = false; continue; } const y = j.y0 + Math.sin(t * 0.6 + j.ph) * 1.2, x = j.x + Math.cos(t * 0.4 + j.ph) * 0.8; j.g.position.set(x, depthAt(x - 0.5, y - 0.5) + 0.6 + Math.sin(t * 1.7 + j.ph) * 0.2, y); j.g.scale.y = 1 + Math.sin(t * 3 + j.ph) * 0.15;
        if (st.on && Math.hypot(player.fx + 0.5 - x, player.fy + 0.5 - y) < 0.55 && combat.st.inv <= 0) { combat.st.breath = Math.max(0, combat.st.breath - 30); combat.hurt(1); ctx.toast?.('검은 해파리에 쏘였다!', '숨이 확 빠져나간다'); } }
      if (st.on && !cave.done && Math.hypot(player.fx - cave.end[0], player.fy - cave.end[1]) < 1.6) storyEnd();
    }
    seaLife.update(dt, t, st.on, player.group.position, player.fx, player.fy);
    if (!st.on) { school.visible = false; return; }
    st.t += dt;
    // breath: the deeper and the longer, the quicker it goes. At the end, you are pushed up, coughing.
    const depth = -depthAt(player.fx, player.fy);
    combat.st.breathWait = 0.8; combat.st.breath = Math.max(0, combat.st.breath - (4.2 + depth * 0.35) * dt * (ctx.breathMul?.() ?? 1));
    if (cave.end && Math.hypot(player.fx - cave.end[0], player.fy - cave.end[1]) < 2.2) combat.st.breath = Math.min(combat.st.breathMax, combat.st.breath + 40 * dt); // the pocket of air at the end of the 궤
    if (combat.st.breath < combat.st.breathMax * 0.25 && !st.warn) { st.warn = true; ctx.toast?.('숨이 차오른다', '어서 물 위로 · C (자맥질)'); }
    if (combat.st.breath <= 0) { exit(true); combat.hurt(1); ctx.toast?.('숨이 다해 물 위로 떠올랐다', '콜록… 숨비소리도 못 냈다'); return; }
    if (!WATER(map.at(player.tx, player.ty))) { exit(); return; }
    // colour of the water: brighter in the shallows, darker deep down
    const k = Math.min(1, depth / 6); scene.fog.color.copy(mid).lerp(deep, k); scene.fog.near = 1.5; scene.fog.far = 26 - k * 8; scene.background = scene.fog.color.clone();
    veil.querySelector('.gauge span').textContent = `${Math.round(depth * 3)} m`;
    // fish
    school.visible = true; const P = player.group.position;
    fish.forEach((f, i) => {
      const home = new THREE.Vector3(P.x + Math.sin(t * 0.3 + i) * 2.4, P.y + 0.8 + Math.sin(t * 0.7 + i * 0.3) * 0.5, P.z + Math.cos(t * 0.25 + i * 0.7) * 2.4);
      if (f.p.lengthSq() === 0 || f.p.distanceTo(P) > 8) f.p.copy(home).add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5));
      f.v.lerp(home.clone().sub(f.p).multiplyScalar(0.6), Math.min(1, dt * 1.5)); f.p.addScaledVector(f.v, dt);
      dummy.position.copy(f.p); dummy.rotation.set(0, Math.atan2(f.v.x, f.v.z), 0); dummy.updateMatrix(); school.setMatrixAt(i, dummy.matrix);
    });
    school.instanceMatrix.needsUpdate = true;
  }
  function tryAct(fx, fy) {
    if (!st.on) return false;
    const ci = clams.findIndex((c) => Math.abs(c.x - fx) <= 0.5 && Math.abs(c.y - fy) <= 0.5) ;
    const cj = ci >= 0 ? ci : clams.findIndex((c) => Math.hypot(c.x - player.fx, c.y - player.fy) < 1.1);
    if (cj >= 0) { clamAct(cj); return true; }
    if (shrine && Math.hypot(player.fx - shrine.cx, player.fy - (shrine.cy - 3)) < 1.6) { ctx.say('용왕 제단', ctx.saved.shrines?.yongwang ? [['진주가 고요히 빛난다.', '']] : [['바다 밑 돌상 위에 커다란 진주가 놓였다. 해녀들이 물질 전에 빌던 용왕의 제단이다.', ''], ['앞에 조개 여덟이 입을 다물고 있다. 두 개씩 열어 같은 빛깔의 진주를 짝지어 보자.', ''], ['짝이 안 맞으면 다시 닫힌다. 어디에 무엇이 있었는지 기억하자. (조개 앞에서 E)', '']]); return true; }
    const it = items.filter((q) => Math.hypot(q.wx - 0.5 - player.fx, q.wz - 0.5 - player.fy) < 1.3).sort((a, b) => Math.hypot(a.wx - player.fx, a.wz - player.fy) - Math.hypot(b.wx - player.fx, b.wz - player.fy))[0];
    if (it) {
      bag.mulj[`${it.x},${it.y}`] = 1; it.m.parent?.remove(it.m); items.splice(items.indexOf(it), 1); sfx('pick');
      const id = it.kind === 'jeonbok' ? 'rawJeonbok' : it.kind === 'sora' ? 'sora' : 'gusal'; bag.food[id] = (bag.food[id] ?? 0) + 1; ctx.hud?.(); ctx.stats?.add('picks', id);
      ctx.toast?.(it.kind === 'jeonbok' ? '빗창으로 전복을 떼어 냈다' : it.kind === 'sora' ? '소라를 망사리에 담았다' : '구살(성게)을 땄다', '보따리에 넣었다 · F로 먹거나 장에 판다');
      return true;
    }
    return false;
  }
  return { update, enter, exit, active: () => st.on, caveEndPos: () => cave.tewak?.getWorldPosition(new THREE.Vector3()), canDive, depthAt, tryAct, shrine, story, caveDone: () => cave.done, sites: () => [shrine && { x: shrine.cx, y: shrine.cy, t: ctx.saved.shrines?.yongwang ? 'done' : 'dang' }, story && !cave.done && { x: story.x, y: story.y, t: 'cave' }].filter(Boolean) };
}
