// 김녕굴의 큰 뱀 (기획안: 보스는 검은 숨에 씐 신성한 존재). 금빛 본래 몸은 가호에 막히고,
// 등에 덮인 검은 숨 갑옷만 깰 수 있다. 갑옷을 다 깨면 뱀이 쓰러지고 머리의 검은 탈이 드러난다.
// 탈을 깨면 검은 숨이 걷히고 뱀은 굴을 지키던 본래 모습으로 돌아간다.
import * as THREE from 'three';
import { Vox, voxMesh, voxMat } from './voxel.js';
import { sfx } from './audio.js';

const E = 1 / 8;
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const GOLD = [0xc8922a, 0xd8a83a, 0xe8bc4c, 0xf4d070];

function segmentVox(r, armored) {
  const v = new Vox();
  v.ball(0, r, 0, r, r * 0.92, r, (x, y, z) => (y < r * 0.55 ? 0xf0e0b0 : (x + z * 2 + y) % 4 === 0 ? 0xa8781e : GOLD[Math.floor(h3(x, y, z) * 4)]));
  return v;
}
function armorVox(r) {
  const v = new Vox();
  v.ball(0, r + 0.6, 0, r + 1.1, r * 0.8, r + 1.1, (x, y, z) => (Math.abs(Math.sin(x * 1.3 + z * 0.9)) < 0.12 ? 0x9a4ad8 : (x + y) % 3 === 0 ? 0x2a1e34 : 0x140e1a), (x, y) => y > r * 0.95);
  for (const sx of [-2, 2]) for (let k = 0; k < 3; k++) v.set(sx, Math.round(r * 1.9) + k, 0, k === 2 ? 0x6a2e8a : 0x1a1024); // little spikes
  return v;
}
function headVox() {
  const v = new Vox();
  v.ball(0, 4, 2, 5, 4, 7, (x, y, z) => (y < 2 ? 0xf0e0b0 : GOLD[Math.floor(h3(x, y, z) * 4)]));
  v.box(-2, 1, 8, 1, 2, 9, 0xf0e0b0);
  for (const sx of [-4, 3]) v.box(sx, 5, 5, sx, 6, 6, 0x0c0a08); // eye sockets (eyes are glowing quads)
  return v;
}
function maskVox() {
  const v = new Vox();
  v.ball(0, 5.2, 2.5, 5.8, 4.4, 7.6, (x, y, z) => (Math.abs(Math.sin(x * 1.1 + z * 0.7)) < 0.1 ? 0x9a4ad8 : 0x120c18), (x, y, z) => y >= 4);
  for (const sx of [-3, 2]) for (let k = 0; k < 5; k++) v.set(sx + (sx < 0 ? -k * 0.4 : k * 0.4) | 0, 9 + k, -1 - k, k > 3 ? 0x6a2e8a : 0x1a1024); // horns of black breath
  return v;
}

export function createBoss(ctx) {
  const { scene, map, player } = ctx;
  const Z = map.zones.boss;
  const done = !!ctx.saved.bossDone;
  const N = 16, SP = 0.62;
  const ARMORED = [2, 4, 6, 8, 10, 12], AHP = 7, MASK = 10; // a real fight: 42 armor + a 10-point mask
  const g = new THREE.Group(); scene.add(g);
  const mat = voxMat.clone(); mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0;
  const segs = [];
  for (let i = 0; i < N; i++) {
    const r = i === 0 ? 0 : 4 - Math.max(0, i - 9) * 0.35;
    const m = i === 0 ? voxMesh(headVox(), E, [0, 0, 0]) : voxMesh(segmentVox(r), E, [0, 0, 0]);
    m.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; } });
    g.add(m);
    const s = { m, r: i === 0 ? 0.6 : r * E, armor: null, ahp: 0 };
    if (!done && ARMORED.includes(i)) { const a = voxMesh(armorVox(r), E, [0, 0, 0]); a.castShadow = true; m.add(a); s.armor = a; s.ahp = AHP; }
    segs.push(s);
  }
  const head = segs[0];
  const mask = done ? null : voxMesh(maskVox(), E, [0, 0, 0]); if (mask) { mask.castShadow = true; head.m.add(mask); }
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(done ? 0xffd870 : 0xff3a5a).multiplyScalar(3) });
  for (const sx of [-3.5, 3.5]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(E * 1.4, E * 1.4), eyeMat); e.position.set(sx * E, 5.6 * E, 6.4 * E); e.rotation.y = sx < 0 ? -0.6 : 0.6; head.m.add(e); }
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 6).translate(0, 3, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a5a).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  lane.position.y = 0.04; scene.add(lane);
  const auraLight = new THREE.PointLight(done ? 0xffd890 : 0x9a4ad8, done ? 3 : 2.5, 9, 1.6); scene.add(auraLight);

  // trail-following body
  const trail = [];
  const hp = new THREE.Vector2(Z.x + 5, Z.y), hv = new THREE.Vector2(-1, 0);
  for (let i = 0; i < 400; i++) trail.push(new THREE.Vector2(hp.x + i * 0.05, hp.y));
  const st = { phase: done ? 'free' : 'sleep', mt: 0, ang: 0, aim: new THREE.Vector2(), headY: 0, maskHp: MASK, flash: 0, stunned: 0, summonT: 6, wave: 0, awake: false };

  // UI: boss bar
  const bar = document.createElement('div'); bar.id = 'bossbar'; bar.className = 'hide';
  bar.innerHTML = '<b>김녕굴 큰 뱀</b><small>검은 숨에 홀린 굴의 수호신</small><div><i></i></div>'; document.body.appendChild(bar);
  const armorLeft = () => segs.reduce((a, s) => a + Math.max(0, s.ahp), 0) + (mask ? st.maskHp : 0);
  const armorMax = ARMORED.length * AHP + MASK;
  const drawBar = () => { bar.querySelector('i').style.width = `${(armorLeft() / armorMax) * 100}%`; };

  function inArena(x, y) { return ((x - Z.x) / (Z.rx - 1.2)) ** 2 + ((y - Z.y) / (Z.ry - 1.0)) ** 2 < 1; }
  function startFight() {
    st.phase = 'circle'; st.mt = 0; bar.classList.remove('hide'); drawBar();
    ctx.seal(true);
    ctx.title('김녕굴 큰 뱀', '검은 숨에 홀린 굴의 수호신');
    ctx.shake(0.4); sfx('roar');
  }
  function sparkle(p, n, col) { ctx.spark(p, n, col); }

  // a hit from the 빗창 or 불씨 at world (x, z). returns true if the snake took it (or blocked it)
  function hit(x, z, dmg, src) {
    if (st.phase === 'free' || st.phase === 'sleep') return false;
    // head mask, only while the snake lies stunned
    if (mask && mask.visible && Math.hypot(x - head.m.position.x, z - head.m.position.z) < 1.0) {
      if (st.phase !== 'stunned') { ctx.toast('검은 탈이 꿈쩍도 하지 않는다.', '먼저 몸을 덮은 검은 갑옷부터 깨자.'); sparkle(head.m.position.clone().setY(1), 6, 'holy'); return true; }
      st.maskHp -= dmg; st.flash = 0.2; ctx.shake(0.2); sparkle(head.m.position.clone().setY(1), 12, 'smoke'); drawBar();
      if (st.maskHp <= 0) purify();
      return true;
    }
    for (const s of segs) {
      if (Math.hypot(x - s.m.position.x, z - s.m.position.z) > s.r + 0.55) continue;
      if (s.armor && s.ahp > 0) {
        s.ahp -= dmg; st.flash = 0.15; ctx.shake(0.15); sparkle(s.m.position.clone().setY(0.9), 10, 'smoke');
        sfx('hit');
        if (s.ahp <= 0) { sfx('burst'); s.armor.visible = false; sparkle(s.m.position.clone().setY(0.9), 24, 'smoke'); ctx.toast('검은 갑옷이 부서졌다!', `남은 갑옷 ${segs.filter((q) => q.ahp > 0).length}개`); }
        drawBar();
        if (segs.every((q) => q.ahp <= 0) && st.phase !== 'stunned') { st.phase = 'stunned'; st.mt = 0; ctx.toast('큰 뱀이 쓰러졌다!', '지금이다, 머리의 검은 탈을 노려라!'); ctx.shake(0.5); }
        return true;
      }
      // golden body: the divine protection turns the blow aside
      sparkle(s.m.position.clone().setY(0.9), 8, 'holy'); sfx('block');
      if (!hit.warned) { hit.warned = true; ctx.toast('금빛 비늘은 가호에 지켜지고 있다.', '검은 갑옷만 노리자.'); }
      return true;
    }
    return false;
  }
  // 각성: at half strength the black breath floods back — all armor regrows, it moves and strikes harder
  function awaken() {
    st.awake = true; st.phase = 'recoil'; st.mt = -1.2; st.wave = Math.max(st.wave, 2);
    for (const s of segs) if (s.armor) { s.ahp = AHP; s.armor.visible = true; }
    eyeMat.color.setRGB(1, 0.1, 0.25).multiplyScalar(4); auraLight.color.set(0xd8203a); auraLight.intensity = 5;
    ctx.shake(0.7); sfx('roar'); for (const s of segs) sparkle(s.m.position.clone().setY(1), 10, 'smoke');
    ctx.title('큰 뱀이 각성했다', '검은 숨이 갑옷을 다시 두른다'); drawBar();
    bar.querySelector('b').textContent = '김녕굴 큰 뱀 · 각성';
  }
  function purify() {
    st.phase = 'free'; st.mt = 0; mask.visible = false; bar.classList.add('hide');
    eyeMat.color.setRGB(1, 0.85, 0.44).multiplyScalar(3); auraLight.color.set(0xffd890);
    ctx.shake(0.6); sparkle(head.m.position.clone().setY(1.2), 40, 'gold');
    ctx.onDefeat();
  }

  function setBody() {
    // head follows the virtual head point; segments sit at fixed arc-lengths along the trail
    let d = 0, k = 0;
    for (let i = 0; i < N; i++) {
      const want = i * SP;
      while (k < trail.length - 1 && d + trail[k].distanceTo(trail[k + 1]) < want) { d += trail[k].distanceTo(trail[k + 1]); k++; }
      const a = trail[k], b = trail[Math.min(trail.length - 1, k + 1)];
      const f = Math.min(1, Math.max(0, (want - d) / (a.distanceTo(b) || 1)));
      const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
      const s = segs[i];
      const prev = i === 0 ? null : segs[i - 1].m.position;
      s.m.position.set(x, i === 0 ? st.headY : 0, y);
      if (prev) s.m.rotation.y = Math.atan2(prev.x - x, prev.z - y);
    }
    head.m.rotation.y = Math.atan2(hv.x, hv.y);
  }
  setBody();
  if (done) { st.phase = 'free'; mask?.removeFromParent(); }

  function update(dt, t) {
    const P = new THREE.Vector2(player.fx + 0.5, player.fy + 0.5);
    st.mt += dt; st.flash = Math.max(0, st.flash - dt); mat.emissiveIntensity = st.flash > 0 ? 0.9 : 0;
    auraLight.position.set(head.m.position.x, 1.5, head.m.position.z);
    let speed = 0, target = null;
    if (st.phase === 'sleep') {
      // coiled, breathing; wakes when you step into the arena
      st.ang += dt * 0.15; target = new THREE.Vector2(Z.x + Math.cos(st.ang) * 2.4, Z.y + Math.sin(st.ang) * 1.6); speed = 0.6;
      if (inArena(P.x, P.y) && Math.hypot(P.x - Z.x, P.y - Z.y) < Z.rx - 1.5) startFight();
    } else if (st.phase === 'circle') {
      if (!st.awake && armorLeft() <= armorMax / 2) awaken();
      const rage = (st.awake ? 0.5 : 0) + (1 - armorLeft() / armorMax) * 0.5; // faster and meaner as the armor falls, much more once awake
      st.ang += dt * (0.6 + rage * 0.5); target = new THREE.Vector2(Z.x + Math.cos(st.ang) * (Z.rx - 2.6), Z.y + Math.sin(st.ang) * (Z.ry - 1.8)); speed = 4.2 + rage * 2;
      if (st.mt > 2.4 - rage && hp.distanceTo(P) < 9) { st.phase = 'rear'; st.mt = 0; }
    } else if (st.phase === 'rear') {
      st.aim.copy(P).sub(hp).normalize(); hv.lerp(st.aim, Math.min(1, dt * 6));
      st.headY = Math.min(1.1, st.headY + dt * 2.5); speed = 0;
      if (st.mt > (st.awake ? 0.62 : 0.8)) { st.phase = 'lunge'; st.mt = 0; sfx('swing'); }
    } else if (st.phase === 'lunge') {
      hv.copy(st.aim); speed = 15; st.headY = Math.max(0.15, st.headY - dt * 4);
      if (hp.distanceTo(P) < 0.85) ctx.hurt(st.awake ? 4 : 3);
      if (st.mt > 0.42 || !inArena(hp.x + hv.x * 0.6, hp.y + hv.y * 0.6)) { st.phase = 'recoil'; st.mt = 0; ctx.shake(0.25); }
    } else if (st.phase === 'recoil') {
      speed = 0; st.headY = Math.max(0, st.headY - dt * 2);
      if (st.mt > 0.7) { st.phase = 'circle'; st.mt = 0; }
    } else if (st.phase === 'stunned') {
      speed = 0; st.headY = Math.max(0, st.headY - dt * 2);
      head.m.rotation.z = Math.sin(t * 3) * 0.1;
      if (st.mt > 6.5) { // it wakes and the armor grows back
        st.phase = 'circle'; st.mt = 0; ctx.toast('검은 숨이 다시 엉겨 붙는다!', '갑옷이 되살아났다 · 쓰러졌을 때 탈을 노리자');
        for (const s of segs) if (s.armor) { s.ahp = 3; s.armor.visible = true; } drawBar();
      }
    } else if (st.phase === 'free') {
      st.ang += dt * 0.25; target = new THREE.Vector2(Z.x + Math.cos(st.ang) * 3.2, Z.y + Math.sin(st.ang) * 2.0); speed = 1.2;
      st.headY = 0.5 + Math.sin(t * 1.5) * 0.2;
    }
    if (['circle', 'rear', 'lunge', 'recoil'].includes(st.phase)) { st.summonT -= dt; if (st.summonT <= 0) { ctx.summon(st.wave++); st.summonT = Math.max(7, 12 - st.wave); } }
    if (target) { const want = target.clone().sub(hp).normalize(); hv.lerp(want, Math.min(1, dt * 3)).normalize(); }
    if (speed > 0) {
      hp.addScaledVector(hv, speed * dt);
      trail.unshift(hp.clone()); if (trail.length > 400) trail.pop();
    }
    setBody();
    // telegraph
    lane.material.opacity = st.phase === 'rear' ? 0.2 + 0.5 * Math.min(1, st.mt / 0.8) : 0;
    lane.position.set(hp.x, 0.04, hp.y); lane.rotation.y = Math.atan2(st.aim.x, st.aim.y) + Math.PI;
    // body contact
    if (st.phase !== 'free' && st.phase !== 'sleep' && st.phase !== 'stunned') for (let i = 1; i < N; i++) { const s = segs[i].m.position; if (Math.hypot(P.x - s.x, P.y - s.z) < segs[i].r + 0.3) { ctx.hurt(2); break; } }
    // black breath seeping from armor
    if (st.phase !== 'free') for (const s of segs) if (s.armor && s.ahp > 0 && Math.random() < dt * 6) sparkle(s.m.position.clone().setY(0.9), 1, 'smoke');
    if (st.phase === 'free' && Math.random() < dt * 8) sparkle(segs[Math.floor(Math.random() * N)].m.position.clone().setY(0.8), 1, 'gold');
  }
  function retreat() { st.summonT = 6; st.wave = 0; if (st.awake) { st.awake = false; for (const s of segs) if (s.armor) { s.ahp = AHP; s.armor.visible = true; } st.maskHp = MASK; eyeMat.color.setRGB(1, 0.23, 0.35).multiplyScalar(3); auraLight.color.set(0x9a4ad8); auraLight.intensity = 2.5; bar.querySelector('b').textContent = '김녕굴 큰 뱀'; } st.phase = 'sleep'; st.mt = 0; st.headY = 0; bar.classList.add('hide'); ctx.seal(false); }
  return { retreat, segPos: () => segs.map((q) => ({ x: q.m.position.x, z: q.m.position.z })), update, hit, st, isFree: () => st.phase === 'free', bar };
}
