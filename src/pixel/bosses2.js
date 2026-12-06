// 던전 보스 셋과 마지막 보스.
//  큰 새 (용머리 해안)   — 하늘을 돌다 붉은 원을 그리고 내리꽂는다. 날 때는 불씨만 닿고, 내려앉으면 빗창으로.
//  바위 거인 (영실)      — 돌 몸은 단단하다. 땅을 내려찍은 뒤 주먹이 박혀 있는 동안만 깰 수 있다.
//  검은 돌개바람 (섭지코지) — 빨아들이고 바람 칼날을 날린다. 숨을 내쉬며 잦아들 때 드러나는 속을 친다.
//  검은 숨의 근원 (마지막) — 3페이즈. 반이 깎이면 각성해 가득 차고, 다 깎이면 쓰러진 척하다 다른 모습으로 다시 일어난다.
import * as THREE from 'three';
import { Vox, voxMesh, voxMat } from './voxel.js';
import { sfx } from './audio.js';

const E = 1 / 8;
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const glow = (c, k = 2.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const FLASH = glow(0xffffff, 1), FLASH_WARM = glow(0xffe0b0, 1);

// ---------------------------------------------------------------- shared bits
// one boss: the big bar at the bottom. Several at once (우도 · 이세계): four small bars in a 2×2 block, each with its own name;
// a fallen one stays, greyed, until the whole fight is over
export function makeBar(name, sub, slot = null, tint = '') {
  if (slot != null) {
    const bar = document.createElement('div'); bar.className = `bossbar multi s${slot} hide ${tint}`;
    bar.innerHTML = `<b></b><div><i></i></div>`; bar.querySelector('b').textContent = name; document.body.appendChild(bar);
    return { el: bar, set: (f) => { bar.querySelector('i').style.width = `${Math.max(0, f) * 100}%`; },
      show: (on) => { if (on) { bar.classList.remove('hide', 'down'); bar.dataset.seen = '1'; } else if (bar.dataset.seen) bar.classList.add('down'); else bar.classList.add('hide'); },
      title: (t) => { bar.querySelector('b').textContent = t; }, remove: () => bar.remove() };
  }
  let bar = document.getElementById('bossbar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'bossbar'; document.body.appendChild(bar); }
  bar.className = 'hide';
  bar.innerHTML = `<b>${name}</b><small>${sub}</small><div><i></i></div>`;
  return { el: bar, set: (f) => { bar.querySelector('i').style.width = `${Math.max(0, f) * 100}%`; }, show: (on) => bar.classList.toggle('hide', !on), title: (t, s) => { bar.querySelector('b').textContent = t; if (s != null) bar.querySelector('small').textContent = s; }, remove: () => {} };
}
// telegraphs drawn on the ground: rings, discs, lines.
// 메아리 (ctx.echo — the bosses beyond the rift strike twice): every warned blow comes again a breath later, in orange, on the same ground
function telegraphs(scene, ctx = {}) {
  const list = [], echoes = [];
  const mat = (c = 0xff3a4a) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const keep = (m, dur, hit) => { scene.add(m); const t = { m, dur, t: 0, hit }; list.push(t); return t; };
  const later = (kind, a, dur) => { if (ctx.echo && !a.noEcho) echoes.push({ kind, a, at: dur + 0.3 }); };
  function disc(x, z, r, dur, y = 0.05, o = {}) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), mat(o.color)); m.position.set(x, y, z); later('disc', { x, z, r, y, ...o }, dur); return keep(m, dur, o.hit); }
  function ring(x, z, r, dur, y = 0.05, o = {}) { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.15, r, 40).rotateX(-Math.PI / 2), mat(o.color)); m.position.set(x, y, z); later('ring', { x, z, r, y, ...o }, dur); return keep(m, dur, o.hit); }
  function line(x, z, ang, len, w, dur, y = 0.05, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len).translate(0, len / 2, 0).rotateX(-Math.PI / 2), mat(o.color)); m.position.set(x, y, z); m.rotation.y = ang; later('line', { x, z, ang, len, w, y, ...o }, dur); return keep(m, dur, o.hit); }
  function inside(kind, a, P) { // is the player on the struck ground?
    if (kind !== 'line') return Math.hypot(P.x - a.x, P.y - a.z) < a.r;
    const dx = -Math.sin(a.ang), dz = -Math.cos(a.ang), rx = P.x - a.x, rz = P.y - a.z, along = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx);
    return along >= 0 && along <= a.len && side <= a.w / 2;
  }
  function update(dt) {
    for (const t of [...list]) { t.t += dt; t.m.material.opacity = 0.18 + 0.55 * Math.min(1, t.t / t.dur) * (0.7 + 0.3 * Math.sin(t.t * 18)); if (t.t >= t.dur) { scene.remove(t.m); list.splice(list.indexOf(t), 1); t.hit?.(); } }
    for (const e of [...echoes]) {
      e.at -= dt; if (e.at > 0) continue; echoes.splice(echoes.indexOf(e), 1);
      const a = { ...e.a, noEcho: true, color: 0xff8a2a }, D = 0.42;
      a.hit = () => { const P = P2(ctx.player); if (inside(e.kind, a, P)) ctx.hurt(2); ctx.spark?.(new THREE.Vector3(a.x, 0.3, a.z), 12, 'smoke'); ctx.shake?.(0.15); sfx('wall'); };
      if (e.kind === 'disc') disc(a.x, a.z, a.r, D, a.y, a); else if (e.kind === 'ring') ring(a.x, a.z, a.r, D, a.y, a); else line(a.x, a.z, a.ang, a.len, a.w, D, a.y, a);
    }
  }
  function clear() { for (const t of list) scene.remove(t.m); list.length = 0; echoes.length = 0; }
  return { disc, ring, line, update, clear };
}
// projectiles: straight shots and lobbed rocks. ctx.reach makes every shot fatter (hits from farther);
// ctx.echo fires each volley twice — the second a breath later, in orange (and a lobbed rock comes again at where you now stand)
function shots(scene, ctx) {
  const list = [], again = [], RK = ctx.reach ?? 1;
  function fire(x, z, vx, vz, o = {}) {
    const { r = 0.35, dmg = 2, life = 3, color = 0x9a4ad8, size = 0.18, y = 0.8, spin = 0, echo } = o;
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(size * RK), glow(echo ? 0xff8a2a : color, 2.2)); m.position.set(x, y, z); scene.add(m);
    list.push({ m, x, z, vx, vz, r: r * RK, dmg, life, spin });
    if (ctx.echo && !echo) again.push({ t: 0.28, f: () => fire(x, z, vx, vz, { ...o, echo: true }) });
  }
  function lob(x0, z0, x1, z1, o = {}) {
    const { dur = 1.1, dmg = 2, mesh, tg, echo } = o, r = (o.r ?? 0.9) * RK;
    const m = mesh ?? new THREE.Mesh(new THREE.DodecahedronGeometry(0.4), voxMat); m.castShadow = true; m.position.set(x0, 1.5, z0); scene.add(m);
    tg?.disc(x1, z1, r, dur, 0.05, { noEcho: true, color: echo ? 0xff8a2a : undefined });
    list.push({ m, lob: true, x0, z0, x1, z1, t: 0, dur, dmg, r, life: dur + 0.1 });
    if (ctx.echo && !echo) again.push({ t: 0.32, f: () => { const P = P2(ctx.player); lob(x0, z0, P.x, P.y, { ...o, mesh: mesh ? mesh.clone() : undefined, echo: true }); } });
  }
  function update(dt, P) {
    for (const a of [...again]) { a.t -= dt; if (a.t <= 0) { again.splice(again.indexOf(a), 1); a.f(); } }
    for (const s of [...list]) {
      s.life -= dt;
      if (s.lob) {
        s.t += dt; const k = Math.min(1, s.t / s.dur);
        s.m.position.set(s.x0 + (s.x1 - s.x0) * k, 1.5 + Math.sin(k * Math.PI) * 3.2 - k * 1.3, s.z0 + (s.z1 - s.z0) * k); s.m.rotation.x += dt * 6;
        if (k >= 1) { if (Math.hypot(P.x - s.x1, P.y - s.z1) < s.r) ctx.hurt(s.dmg); ctx.spark(new THREE.Vector3(s.x1, 0.3, s.z1), 14, 'smoke'); ctx.shake(0.18); sfx('wall'); scene.remove(s.m); list.splice(list.indexOf(s), 1); }
        continue;
      }
      s.x += s.vx * dt; s.z += s.vz * dt; s.m.position.x = s.x; s.m.position.z = s.z; s.m.rotation.y += dt * (6 + s.spin);
      if (Math.hypot(P.x - s.x, P.y - s.z) < s.r) { ctx.hurt(s.dmg); s.life = 0; }
      if (s.life <= 0) { scene.remove(s.m); list.splice(list.indexOf(s), 1); }
    }
  }
  function clear() { for (const s of list) scene.remove(s.m); list.length = 0; again.length = 0; }
  return { fire, lob, update, clear };
}
// once a fight starts there is no walking away: the ground tears open and a ring of basalt columns (주상절리)
// bursts up around the arena, one after another, cracks glowing with black breath. They sink back when it is over.
export function arenaLock(ctx, zone) {
  const ring = basaltRing(ctx, zone);
  let warned = false;
  return { update(dt, on, P) {
    ring.update(dt, on);
    if (!on) return;
    const dx = (P.x - zone.x) / (zone.rx - 0.2), dy = (P.y - zone.y) / (zone.ry - 0.2), r = Math.hypot(dx, dy);
    if (r > 1) { // step back inside
      const pl = ctx.player; pl.fx = zone.x + (dx / r) * (zone.rx - 0.2) - 0.5; pl.fy = zone.y + (dy / r) * (zone.ry - 0.2) - 0.5; pl.place?.();
      if (!warned) { warned = true; ctx.toast('현무암 기둥이 길을 막는다.', '싸움이 끝나기 전에는 나갈 수 없다'); setTimeout(() => { warned = false; }, 4000); }
    }
  } };
}
// a common frame: HP, start / leave / death reset, flashing on hit.
// In a fight of several (ctx.slot): its own small bar, no title of its own, no ring of its own (the whole fight has one), and
// it waits (ctx.hold) until the fight says go
function frame(ctx, { name, sub, hp, zone, onReset }) {
  hp = Math.round(hp * (ctx.power ?? 1)); // later bosses (more powers back) are sturdier
  name = ctx.name ?? name; sub = ctx.sub ?? sub;
  const st = { phase: ctx.done ? 'free' : 'sleep', mt: 0, hp, hpMax: hp, flash: 0, away: 0, started: false };
  const bar = makeBar(name, sub, ctx.slot ?? null, ctx.tint ?? '');
  const tg = telegraphs(ctx.scene, ctx), sh = shots(ctx.scene, ctx);
  const inZone = (x, y, m = 0) => ((x - zone.x) / (zone.rx + m)) ** 2 + ((y - zone.y) / (zone.ry + m)) ** 2 < 1;
  const wake = (P, m = -1.5) => !ctx.hold?.() && inZone(P.x, P.y, m);
  function start() { st.started = true; bar.show(true); bar.set(st.hp / st.hpMax); ctx.onStart?.(); if (ctx.slot == null) ctx.title(name, sub); ctx.shake(0.4); sfx('roar'); }
  function reset() { st.hp = st.hpMax; st.started = false; st.away = 0; bar.show(false); tg.clear(); sh.clear(); ctx.onReset?.(); onReset?.(); }
  const lock = ctx.ring === false ? null : arenaLock(ctx, zone);
  function watchLeave(dt, P) { lock?.update(dt, st.started && st.phase !== 'free' && st.phase !== 'dying', P); return false; }
  return { st, bar, tg, sh, inZone, wake, start, reset, watchLeave };
}
const P2 = (player) => new THREE.Vector2(player.fx + 0.5, player.fy + 0.5);

// 주상절리 기둥: a six-sided basalt column with a broken top and a few glowing cracks
function columnVox(seed, h) {
  const v = new Vox(), R = 3.3;
  const shade = (x, y, z) => { const r = h3(x + seed, y, z); return r < 0.12 ? 0x23262c : r < 0.55 ? 0x33373f : r < 0.9 ? 0x40444d : 0x50555f; };
  for (let y = 0; y < h; y++) {
    const top = h - 1 - Math.floor(h3(seed, 7, 1) * 3);
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
      const q = Math.max(Math.abs(x) * 0.866 + Math.abs(z) * 0.5, Math.abs(z)); // hexagon
      if (q > R) continue;
      if (y > top && h3(x, y, z + seed) < 0.55) continue; // broken, uneven crown
      const band = y % 7 === 0 && q > R - 1.1; // horizontal joints
      v.set(x, y, z, band ? 0x1c1e23 : shade(x, y, z));
    }
  }
  // black-breath cracks running up one face
  let cx = Math.round(h3(seed, 3, 3) * 4 - 2);
  if (seed % 2) for (let y = 3; y < h - 4; y++) { if (h3(seed, y, 9) < 0.3) cx += h3(seed, y, 8) < 0.5 ? -1 : 1; cx = Math.max(-2, Math.min(2, cx)); if (h3(seed, y, 4) < 0.7) v.set(cx, y, 3, y % 3 ? 0x5a2a88 : 0x7a3ab8); }
  return v;
}
function basaltRing(ctx, zone) {
  const surf = (x, z) => (ctx.ground ? ctx.ground(x, z) : ctx.map?.surface ? ctx.map.surface(x, z) : 0);
  const geos = [0, 1, 2].map((k) => { const v = columnVox(k * 13 + 1, 22 + k * 4); return { v, h: (22 + k * 4) * E }; });
  const meshes = geos.map((g) => ({ g, im: null, list: [] }));
  const rx = zone.rx + 0.55, ry = zone.ry + 0.55, per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const n = Math.ceil(per / 0.78), cols = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, j = (h3(i, 1, 2) - 0.5) * 0.25;
    const x = zone.x + Math.cos(a) * (rx + j), z = zone.y + Math.sin(a) * (ry + j), k = i % 3;
    // tall at the back, knee-high on the camera side so the fight stays in view
    const south = Math.max(0, Math.sin(a)), hs = 1 - south * 0.72 + (h3(i, 7, 7) - 0.5) * 0.15;
    cols.push({ a, x, z, k, hs, crackOn: h3(i, 8, 8) < 0.35, s: 0.8 + h3(i, 4, 4) * 0.3, ry: h3(i, 5, 5) * 6.28, tilt: (h3(i, 6, 6) - 0.5) * 0.18, y0: surf(x, z), up: 0, delay: 0 });
  }
  for (const m of meshes) { m.list = cols.filter((c) => c.k === meshes.indexOf(m)); m.im = new THREE.InstancedMesh(voxMesh(m.g.v, E, [0, 0, 0]).geometry, voxMat, Math.max(1, m.list.length)); m.im.castShadow = m.im.receiveShadow = true; m.im.visible = false; ctx.scene.add(m.im); }
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a4ad8).multiplyScalar(2.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const crack = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.08, 96).rotateX(-Math.PI / 2), glowMat); // the seam that splits open first
  crack.scale.set(rx, 1, ry); crack.position.set(zone.x, surf(zone.x, zone.y) + 0.04, zone.y); crack.visible = false; ctx.scene.add(crack);
  let state = 'down', t = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  function draw() {
    for (const m of meshes) {
      let any = false;
      m.list.forEach((c, i) => {
        const h = m.g.h * c.s * c.hs, y = c.y0 - h * (1 - c.up) - 0.15;
        e.set(c.tilt * c.up, c.ry, c.tilt * 0.6 * c.up); q.setFromEuler(e);
        m4.compose(new THREE.Vector3(c.x, y, c.z), q, new THREE.Vector3(c.s, c.s * c.hs, c.s)); m.im.setMatrixAt(i, m4); if (c.up > 0.01) any = true;
      });
      m.im.instanceMatrix.needsUpdate = true; m.im.visible = any;
    }
  }
  function update(dt, on) {
    t += dt;
    if (on && state === 'down') { // the seam glows, the ground shakes, then the columns burst up in a wave around the ring
      state = 'rising'; t = 0; crack.visible = true; ctx.shake(0.5); sfx('rumble');
      const P = P2(ctx.player), a0 = Math.atan2(P.y - zone.y, P.x - zone.x);
      for (const c of cols) { let d = Math.abs(((c.a - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI); c.delay = 0.45 + d / Math.PI * 0.9 + h3(c.x, c.z, 1) * 0.08; c.burst = false; }
      if (!watched.warn) { watched.warn = 1; setTimeout(() => ctx.toast('땅이 갈라지며 현무암 기둥이 솟았다!', '싸움이 끝나기 전에는 나갈 수 없다'), 3200); }
    }
    if (!on && (state === 'rising' || state === 'up')) { state = 'sinking'; t = 0; sfx('rumble'); }
    if (state === 'rising' || state === 'up') {
      glowMat.opacity = state === 'up' ? Math.max(0.08, glowMat.opacity - dt * 0.6) : Math.min(0.75, t * 2);
      let all = true;
      for (const c of cols) {
        const k = (t - c.delay) / 0.32;
        if (k <= 0) { all = false; continue; }
        if (!c.burst) { c.burst = true; ctx.spark(new THREE.Vector3(c.x, c.y0 + 0.2, c.z), 7, 'smoke'); if (Math.random() < 0.25) sfx('wall'); ctx.shake(0.12); }
        c.up = k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // overshoot, then settle
        if (k < 1) all = false;
      }
      if (all && state === 'rising') { state = 'up'; t = 0; }
      draw();
    } else if (state === 'sinking') {
      glowMat.opacity = Math.max(0, glowMat.opacity - dt);
      let any = false;
      for (const c of cols) { c.up = Math.max(0, c.up - dt * (0.6 + h3(c.x, 2, c.z) * 0.6)); if (c.up > 0) any = true; else if (c.burst) { c.burst = false; ctx.spark(new THREE.Vector3(c.x, c.y0 + 0.1, c.z), 4, 'smoke'); } }
      draw(); if (!any) { state = 'down'; crack.visible = false; }
    }
  }
  const watched = {};
  return { update };
}

// ---------------------------------------------------------------- 큰 새
function birdVox() {
  const v = new Vox();
  const feather = (x, y, z) => (h3(x, y, z) < 0.15 ? 0x3a2450 : h3(x, y, z) < 0.5 ? 0x1a1424 : 0x241a30);
  v.ball(0, 6, 0, 4, 3.6, 7, feather);                         // body
  v.ball(0, 8.5, 7, 2.8, 2.6, 2.8, feather);                    // head
  v.box(-1, 7, 10, 1, 8, 13, 0xe0a030); v.box(0, 7, 14, 0, 7, 14, 0xc07820); // beak
  for (const sx of [-2, 2]) v.set(sx, 9, 9, 0xff3a5a);          // eyes
  for (let z = -10; z < -5; z++) v.box(-2 + ((z + 10) >> 1), 6, z, 2 - ((z + 10) >> 1), 6, z, 0x120c1a); // tail fan
  for (const sx of [-2, 2]) v.box(sx, 0, 1, sx, 3, 1, 0xc07820); // legs
  return v;
}
function wingVox(side) {
  const v = new Vox();
  for (let x = 0; x < 15; x++) { const w = 7 - Math.abs(x - 5) * 0.45; for (let z = -Math.round(w); z <= Math.round(w * 0.6); z++) v.set(side * x, 0, z, (x + z) % 4 === 0 ? 0x5a2a8a : x > 11 ? 0x0e0a14 : 0x1e1628); }
  return v;
}
export function createBird(ctx) {
  const { scene, player } = ctx, Z = ctx.zone;
  const F = frame(ctx, { name: '검은 숨의 큰 새', sub: ctx.island ? '산방산 꼭대기를 맴도는 바다새의 왕' : '용머리 해안을 맴도는 바다새의 왕', hp: 50, zone: Z });
  const { st, bar, tg, sh } = F;
  const g = new THREE.Group(); scene.add(g);
  const body = voxMesh(birdVox(), E, [0, 0, 0]); body.castShadow = true; g.add(body);
  const wings = [-1, 1].map((s) => { const w = voxMesh(wingVox(s), E, [0, 0, 0]); w.position.set(s * 0.45, 0.85, 0); w.castShadow = true; g.add(w); return w; });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })); scene.add(shadow);
  g.scale.setScalar(1.25);
  const RK = ctx.reach ?? 1; // 이세계: every blow reaches farther
  const pos = new THREE.Vector3(...(ctx.home ? [ctx.home[0], 0, ctx.home[1]] : [Z.x, 0, Z.y])); let ang = ctx.home ? Math.atan2(ctx.home[1] - Z.y, ctx.home[0] - Z.x) : 0, alt = 0, aim = new THREE.Vector2();
  if (ctx.done) { st.phase = 'free'; }
  const plumeGeo = new THREE.BoxGeometry(0.12, 0.12, 0.62), plumeMat = new THREE.MeshStandardMaterial({ color: 0x2a1a3a, emissive: 0x6a3aa8, emissiveIntensity: 0.6, roughness: 0.7 });
  const plume = () => new THREE.Mesh(plumeGeo, plumeMat); // a falling black feather
  function hit(x, z, dmg, src) {
    if (!st.started || st.phase === 'free' || st.phase === 'dying') return false;
    if (Math.hypot(x - pos.x, z - pos.z) > 1.6 + (alt > 0.8 ? 0.6 : 0)) return false;
    if (alt > 0.8 && src !== 'fire' && src !== 'arrow') { if (!hit.warn) { hit.warn = 1; ctx.toast('높이 날아 빗창이 닿지 않는다.', '불씨(C)를 던지거나, 내려앉을 때를 노리자'); } return false; }
    st.hp -= dmg; st.flash = 0.15; sfx('hit'); ctx.spark(pos.clone().setY(alt + 1), 10, 'smoke'); bar.set(st.hp / st.hpMax);
    if (st.hp <= 0) { st.phase = 'dying'; st.mt = 0; tg.clear(); sh.clear(); }
    return true;
  }
  function update(dt, t) {
    const P = P2(player);
    st.mt += dt; st.flash = Math.max(0, st.flash - dt);
    tg.update(dt); sh.update(dt, P);
    const rage = st.started ? 1 - st.hp / st.hpMax : 0;
    if (st.phase === 'sleep') { alt = 0.2; ang += dt * 0.3; if (F.wake(P)) { st.phase = 'fly'; st.mt = 0; F.start(); } }
    else if (st.phase === 'fly') { // short circling between volleys — it never waits long
      ang += dt * (0.9 + rage * 0.6); alt += (3.2 - alt) * Math.min(1, dt * 2.5);
      pos.x += (Z.x + Math.cos(ang) * (Z.rx - 2) - pos.x) * Math.min(1, dt * 2); pos.z += (Z.y + Math.sin(ang) * (Z.ry - 1.5) - pos.z) * Math.min(1, dt * 2);
      if (st.mt > 0.75 - rage * 0.3) { st.vol = (st.vol ?? 0) + 1; st.phase = st.vol % 3 === 0 ? 'mark' : 'storm'; st.mt = 0; st.shot = 0; }
    } else if (st.phase === 'storm') { // 3–4 attacks at once: aimed fan + falling feathers + a burst ring (+ a second fan when angry)
      const fan = (spread, n, sp) => { const a0 = Math.atan2(P.y - pos.z, P.x - pos.x); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * spread; sh.fire(pos.x, pos.z, Math.cos(a) * sp, Math.sin(a) * sp, { color: 0x6a3aa8, dmg: 1, y: 1.2, size: 0.14 }); } };
      if (st.shot === 0 && st.mt > 0.25) {
        st.shot = 1; sfx('swing'); fan(0.2, rage > 0.5 ? 7 : 5, 9);
        const rain = rage > 0.5 ? 4 : 3; // black feathers fall where you stand and where you'd dodge to
        for (let i = 0; i < rain; i++) { const a = Math.random() * Math.PI * 2, r = i ? 1.8 + Math.random() * 1.6 : 0; const x = Math.max(Z.x - Z.rx + 1, Math.min(Z.x + Z.rx - 1, P.x + Math.cos(a) * r)), z = Math.max(Z.y - Z.ry + 1, Math.min(Z.y + Z.ry - 1, P.y + Math.sin(a) * r)); sh.lob(pos.x, pos.z, x, z, { dur: 0.85 - rage * 0.15, dmg: 2, r: 0.95, tg, mesh: plume() }); }
      }
      if (st.shot === 1 && st.mt > 0.6) { st.shot = 2; const n = 12, o = Math.random(); for (let i = 0; i < n; i++) { const a = ((i + o) / n) * Math.PI * 2; sh.fire(pos.x, pos.z, Math.cos(a) * 6.5, Math.sin(a) * 6.5, { color: 0x4a2a78, dmg: 1, y: 1.0, size: 0.13 }); } sfx('vent'); }
      if (st.shot === 2 && st.mt > 0.95 && rage > 0.35) { st.shot = 3; fan(0.3, 4, 10); sfx('swing'); }
      if (st.mt > 1.15) { st.phase = 'fly'; st.mt = 0; }
    } else if (st.phase === 'mark') { // a red circle where you stand — and feathers rain around it — then it dives
      if (st.mt < 0.05 && !st.marked) { st.marked = 1; aim.set(P.x, P.y); tg.disc(aim.x, aim.y, 1.3 * RK, 0.7 - rage * 0.2); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.random(); sh.lob(pos.x, pos.z, aim.x + Math.cos(a) * 2.4, aim.y + Math.sin(a) * 2.4, { dur: 0.7, dmg: 2, r: 0.9, tg, mesh: plume() }); } }
      if (st.mt > 0.7 - rage * 0.2) { st.marked = 0; st.phase = 'dive'; st.mt = 0; sfx('swing'); }
    } else if (st.phase === 'dive') {
      const k = Math.min(1, st.mt / 0.26); pos.x += (aim.x - pos.x) * k; pos.z += (aim.y - pos.z) * k; alt = 3.2 * (1 - k);
      if (k >= 1) { if (Math.hypot(P.x - aim.x, P.y - aim.y) < 1.3 * RK) ctx.hurt(2); ctx.shake(0.3); ctx.spark(pos.clone().setY(0.3), 18, 'smoke'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; sh.fire(pos.x, pos.z, Math.cos(a) * 5, Math.sin(a) * 5, { color: 0x4a2a78, dmg: 1, y: 0.5, size: 0.12, life: 0.9 }); } st.phase = 'ground'; st.mt = 0; }
    } else if (st.phase === 'ground') { // tired on the sand: hit it now
      alt = 0; if (st.mt > 2.1 - rage * 0.5) { st.phase = 'fly'; st.mt = 0; }
    } else if (st.phase === 'dying') {
      alt = Math.max(0, alt - dt * 2); g.rotation.z = Math.min(1.2, st.mt * 0.8);
      if (st.mt > 1.8) { st.phase = 'free'; bar.show(false); g.rotation.z = 0; purifyLook(); ctx.onDefeat(); }
    } else if (st.phase === 'free') { // purified: a white seabird resting on the rocks
      alt = 0.1; ang += dt * 0.2;
    }
    if (F.watchLeave(dt, P)) { st.phase = 'sleep'; alt = 0.2; }
    const flap = st.phase === 'ground' || st.phase === 'sleep' || st.phase === 'free' ? 0.15 * Math.sin(t * 2) : Math.sin(t * (st.phase === 'dive' ? 4 : 9)) * 0.6;
    wings[0].rotation.z = flap; wings[1].rotation.z = -flap;
    g.position.set(pos.x, alt, pos.z); g.rotation.y = st.phase === 'fly' ? -ang : Math.atan2(P.x - pos.x, P.y - pos.z);
    if (st.phase !== 'free') body.material = st.flash > 0 ? FLASH : voxMat;
    shadow.position.set(pos.x, 0.04, pos.z); shadow.scale.setScalar(1 + alt * 0.15); shadow.material.opacity = 0.3 - alt * 0.05;
  }
  const WHITE = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.8 });
  function purifyLook() { body.material = WHITE; wings.forEach((w) => { w.material = WHITE; }); }
  if (ctx.done) purifyLook();
  return { update, hit, st, bar, retreat: () => { F.reset(); st.phase = 'sleep'; }, isFree: () => st.phase === 'free', purifyLook, where: () => ({ x: pos.x, z: pos.z, y: alt }), frac: () => Math.max(0, st.hp / st.hpMax) };
}

// ---------------------------------------------------------------- 바위 거인 (오백장군)
function giantVox() {
  const v = new Vox();
  const stone = (x, y, z) => { const r = h3(x >> 1, y >> 1, z >> 1); return r < 0.2 ? 0x3e424a : r < 0.6 ? 0x5a5e68 : 0x6e7380; };
  v.box(-6, 10, -4, 6, 24, 4, stone);                  // torso
  v.box(-4, 25, -3, 4, 31, 3, stone);                   // head
  v.box(-3, 27, 4, -1, 29, 4, 0xffb040); v.box(1, 27, 4, 3, 29, 4, 0xffb040); // eyes
  for (let y = 11; y < 24; y++) { const x = Math.round(Math.sin(y * 0.7) * 3); v.set(x, y, 5, 0x9a4ad8); if (y % 3 === 0) v.set(x + 1, y, 5, 0x6a2e9a); } // black-breath veins across the chest
  v.box(-7, 22, -3, -6, 26, 3, 0x2a2e36); v.box(6, 22, -3, 7, 26, 3, 0x2a2e36); // heavy shoulders
  for (const sx of [-1, 1]) { v.box(sx * 3 - 2, 0, -3, sx * 3 + 2, 9, 3, stone); }                   // legs
  for (let y = 12; y < 22; y++) v.set(0, y, -5, y % 3 === 0 ? 0xffd070 : 0xff8a30);                   // glowing crack on the back
  v.box(-1, 22, -5, 1, 22, -5, 0xffd070);
  return v;
}
function armVox() { const v = new Vox(); v.box(-2, -14, -2, 2, 0, 2, (x, y, z) => (h3(x, y, z) < 0.3 ? 0x3e424a : 0x5e626c)); v.box(-3, -19, -3, 3, -14, 3, 0x4a4e58); v.box(-3, -19, 3, 3, -17, 3, 0x9a4ad8); return v; }
export function createGiant(ctx) {
  const { scene, player } = ctx, Z = ctx.zone;
  const F = frame(ctx, { name: '오백장군 바위 거인', sub: '검은 숨에 깨어난 장군 바위', hp: 58, zone: Z });
  const { st, bar, tg, sh } = F;
  const g = new THREE.Group(); scene.add(g);
  const body = voxMesh(giantVox(), E, [0, 0, 0]); body.castShadow = true; g.add(body);
  const arms = [-1, 1].map((s) => { const a = voxMesh(armVox(), E, [0, 0, 0]); a.position.set(s * 1.05, 2.9, 0); a.castShadow = true; g.add(a); return a; });
  g.scale.setScalar(1.5);
  const veinLight = new THREE.PointLight(0x9a4ad8, 3, 6, 1.6); veinLight.position.set(0, 2.2, 0.8); g.add(veinLight);
  const RK = ctx.reach ?? 1;
  const pos = new THREE.Vector2(...(ctx.home ?? [Z.x, Z.y + 1])); let face = 0;
  function hit(x, z, dmg, src) {
    if (!st.started || st.phase === 'free' || st.phase === 'dying') return false;
    if (Math.hypot(x - pos.x, z - pos.y) > 1.9) return false;
    if (st.phase !== 'stuck') { ctx.spark(new THREE.Vector3(x, 1, z), 6, 'holy'); sfx('block'); if (!hit.warn) { hit.warn = 1; ctx.toast('단단한 돌 몸에 튕겨 나간다!', '땅을 내려찍고 주먹이 박혔을 때를 노리자'); } return true; }
    st.hp -= dmg * (src === 'fire' ? 0.7 : 1.3); st.flash = 0.15; sfx('hit'); ctx.spark(new THREE.Vector3(x, 1.2, z), 12, 'smoke'); bar.set(st.hp / st.hpMax);
    if (st.hp <= 0) { st.phase = 'dying'; st.mt = 0; tg.clear(); sh.clear(); }
    return true;
  }
  let slamAt = null;
  function update(dt, t) {
    const P = P2(player);
    st.mt += dt; st.flash = Math.max(0, st.flash - dt); tg.update(dt); sh.update(dt, P);
    const rage = st.started ? 1 - st.hp / st.hpMax : 0;
    const d = Math.hypot(P.x - pos.x, P.y - pos.y);
    if (st.phase === 'sleep') { if (F.wake(P)) { st.phase = 'walk'; st.mt = 0; F.start(); } }
    else if (st.phase === 'walk') {
      // once awake it hunts you across all of 영실: far away it breaks into a thundering run
      const far = d > 7 ? Math.min(2.4, (d - 7) * 0.4 + 1.2) : 0;
      const v = new THREE.Vector2(P.x - pos.x, P.y - pos.y).normalize().multiplyScalar((1.3 + rage + far) * dt); if (d > 1.8) pos.add(v);
      pos.x = Math.max(1.5, Math.min(ctx.W - 2.5, pos.x)); pos.y = Math.max(1.5, Math.min(ctx.H - 2.5, pos.y));
      if (far && Math.random() < dt * 2.2) { ctx.shake(0.12); sfx('wall'); }
      face = Math.atan2(P.x - pos.x, P.y - pos.y);
      if (st.mt > 1.2 && d < 3.2 * RK) { st.phase = 'raise'; st.mt = 0; slamAt = new THREE.Vector2(pos.x + Math.sin(face) * 1.6, pos.y + Math.cos(face) * 1.6); tg.ring(slamAt.x, slamAt.y, 2.4 * RK, 1.05 - rage * 0.25); }
      else if (st.mt > (d > 6 ? 1.6 : 2.6)) { st.phase = 'throw'; st.mt = 0; }
    } else if (st.phase === 'raise') {
      arms.forEach((a) => { a.rotation.x = -Math.min(2.6, st.mt * 3); });
      if (st.mt > 1.05 - rage * 0.25) { st.phase = 'slam'; st.mt = 0; }
    } else if (st.phase === 'slam') {
      arms.forEach((a) => { a.rotation.x = -2.6 + Math.min(1, st.mt * 8) * 3.6; });
      if (st.mt > 0.12 && !st.did) { st.did = 1; ctx.shake(0.6); sfx('wall'); ctx.spark(new THREE.Vector3(slamAt.x, 0.2, slamAt.y), 26, 'smoke'); if (Math.hypot(P.x - slamAt.x, P.y - slamAt.y) < 2.4 * RK) ctx.hurt(2); }
      if (st.mt > 0.3) { st.did = 0; st.phase = 'stuck'; st.mt = 0; ctx.toast('주먹이 땅에 박혔다!', '지금이다, 빗창으로 쳐라!'); }
    } else if (st.phase === 'stuck') {
      if (st.mt > 2.8 - rage * 0.8) { st.phase = 'walk'; st.mt = 0; arms.forEach((a) => { a.rotation.x = 0; }); }
    } else if (st.phase === 'throw') {
      if (st.mt > 0.6 && !st.did) { st.did = 1; const n = rage > 0.5 ? 3 : 1; for (let i = 0; i < n; i++) sh.lob(pos.x, pos.y, P.x + (i - (n - 1) / 2) * 1.6, P.y + (i ? 1 : 0), { dur: 1.2, dmg: 2, r: 1.0, tg }); sfx('swing'); }
      if (st.mt > 1.4) { st.did = 0; st.phase = 'walk'; st.mt = 0; }
    } else if (st.phase === 'dying') {
      g.rotation.x = Math.min(1.4, st.mt * 0.9); if (st.mt > 2) { st.phase = 'free'; bar.show(false); ctx.onDefeat(); }
    }
    // no calming down by walking away: the giant follows you anywhere in 영실 until one of you falls
    if (st.phase === 'walk') { const s = Math.sin(t * 6) * 0.3; arms[0].rotation.x = s; arms[1].rotation.x = -s; }
    g.position.set(pos.x, 0, pos.y); g.rotation.y = face;
    body.material = st.flash > 0 ? FLASH_WARM : voxMat;
    if (st.phase === 'free') { g.rotation.x = 0; g.rotation.y = 0.6; }
  }
  if (ctx.done) st.phase = 'free';
  return { update, hit, st, bar, retreat: () => { F.reset(); st.phase = 'sleep'; pos.set(...(ctx.home ?? [Z.x, Z.y + 1])); }, isFree: () => st.phase === 'free', where: () => ({ x: pos.x, z: pos.y, y: 0 }), frac: () => Math.max(0, st.hp / st.hpMax) };
}

// ---------------------------------------------------------------- 검은 돌개바람
export function createWhirl(ctx) {
  const { scene, player } = ctx, Z = ctx.zone;
  const F = frame(ctx, { name: '검은 돌개바람', sub: '거꾸로 부는 바람의 한가운데', hp: 30, zone: Z });
  const { st, bar, tg, sh } = F;
  const g = new THREE.Group(); scene.add(g);
  const rings = [];
  for (let i = 0; i < 9; i++) {
    const r = 0.35 + i * 0.16;
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08 + i * 0.01, 6, 22).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3a2a50 : 0x1a1426, transparent: true, opacity: 0.75 }));
    m.position.y = 0.25 + i * 0.32; g.add(m); rings.push(m);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), glow(0xb06ae0, 2.6)); core.position.y = 1.4; g.add(core);
  const RK = ctx.reach ?? 1;
  const pos = new THREE.Vector2(...(ctx.home ?? [Z.x, Z.y])); let drift = ctx.home ? 1.6 : 0;
  function hit(x, z, dmg, src) {
    if (!st.started || st.phase === 'free' || st.phase === 'dying') return false;
    if (Math.hypot(x - pos.x, z - pos.y) > 1.5) return false;
    if (st.phase !== 'exhale') { ctx.spark(new THREE.Vector3(x, 1, z), 6, 'holy'); sfx('block'); if (!hit.warn) { hit.warn = 1; ctx.toast('바람에 튕겨 나간다!', '돌개바람이 숨을 내쉬며 잦아들 때 속을 치자'); } return true; }
    st.hp -= dmg; st.flash = 0.15; sfx('hit'); bar.set(st.hp / st.hpMax); ctx.spark(new THREE.Vector3(pos.x, 1.4, pos.y), 10, 'smoke');
    if (st.hp <= 0) { st.phase = 'dying'; st.mt = 0; tg.clear(); sh.clear(); }
    return true;
  }
  function update(dt, t) {
    const P = P2(player);
    st.mt += dt; st.flash = Math.max(0, st.flash - dt); tg.update(dt); sh.update(dt, P);
    const rage = st.started ? 1 - st.hp / st.hpMax : 0;
    let pull = 0;
    if (st.phase === 'sleep') { if (F.wake(P)) { st.phase = 'spin'; st.mt = 0; F.start(); } }
    else if (st.phase === 'spin') {
      drift += dt * (0.5 + rage * 0.4); { const c = Math.cos(drift), s = Math.sin(drift * 1.3), r = Math.max(1, Math.hypot(c, s)); pos.set(Z.x + (c / r) * (Z.rx - 2.5), Z.y + (s / r) * (Z.ry - 1.6)); } // (its wandering loop stays inside the ring)
      pull = 3.2 + rage * 1.6;
      if (st.mt > 1.5 && Math.random() < dt * 0.8) { const n = 3 + Math.round(rage * 3); const a0 = Math.atan2(P.y - pos.y, P.x - pos.x); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.3; sh.fire(pos.x, pos.y, Math.cos(a) * 6, Math.sin(a) * 6, { color: 0xc8d8f0, dmg: 1, y: 0.6, size: 0.16 }); } sfx('swing'); st.mt = 0.6; }
      if (st.t2 === undefined) st.t2 = 0; st.t2 += dt;
      if (st.t2 > 7 - rage * 2) { st.t2 = 0; st.phase = 'gather'; st.mt = 0; tg.ring(pos.x, pos.y, 2.6 * RK, 1.0); }
    } else if (st.phase === 'gather') { // breathes in hard, then a burst all round
      pull = 6.5;
      if (st.mt > 1.0) { if (Math.hypot(P.x - pos.x, P.y - pos.y) < 2.6 * RK) ctx.hurt(2); ctx.shake(0.4); sfx('roar'); st.phase = 'exhale'; st.mt = 0; ctx.toast('바람이 잦아들었다!', '지금 속을 쳐라!'); }
    } else if (st.phase === 'exhale') { // spent: the core sinks and shows
      if (st.mt > 3.0 - rage) { st.phase = 'spin'; st.mt = 0; }
    } else if (st.phase === 'dying') {
      rings.forEach((r, i) => { r.scale.setScalar(Math.max(0.01, 1 - st.mt * 0.5 + i * 0.02)); });
      if (st.mt > 2) { st.phase = 'free'; bar.show(false); g.visible = false; ctx.onDefeat(); }
    }
    if (F.watchLeave(dt, P)) { st.phase = 'sleep'; pos.set(Z.x, Z.y); }
    // suction: pulls you in unless a 돌담 stands between you and it
    if (pull && ctx.push) {
      const dx = pos.x - P.x, dy = pos.y - P.y, d = Math.hypot(dx, dy);
      if (d > 0.6 && d < 7 * RK && !ctx.sheltered(P.x, P.y, pos.x, pos.y)) ctx.push((dx / d) * pull * (1 - d / (8 * RK)), (dy / d) * pull * (1 - d / (8 * RK)), dt);
      if (d < 0.9 * RK && st.phase !== 'exhale') ctx.hurt(1);
    }
    const spinSp = st.phase === 'exhale' ? 1.5 : st.phase === 'gather' ? 16 : 9;
    rings.forEach((r, i) => { r.rotation.y += dt * spinSp * (1 + i * 0.1); r.position.x = Math.sin(t * 3 + i) * 0.08 * i; r.position.z = Math.cos(t * 3 + i) * 0.08 * i; r.material.opacity = st.phase === 'exhale' ? 0.25 : 0.75; });
    core.position.y = st.phase === 'exhale' ? 0.6 : 1.4;
    core.material.color.setRGB(0.69, 0.42, 0.88).multiplyScalar(st.phase === 'exhale' ? 3.5 : 2.6);
    g.position.set(pos.x, 0, pos.y);
  }
  if (ctx.done) { st.phase = 'free'; g.visible = false; }
  return { update, hit, st, bar, retreat: () => { F.reset(); st.phase = 'sleep'; pos.set(...(ctx.home ?? [Z.x, Z.y])); }, isFree: () => st.phase === 'free', where: () => ({ x: pos.x, z: pos.y, y: 0 }), frac: () => Math.max(0, st.hp / st.hpMax) };
}

// ---------------------------------------------------------------- 검은 숨의 근원 (3 phases)
function rootVox(form) {
  const v = new Vox();
  const dark = (x, y, z) => { const r = h3(x, y, z); return form === 2 ? (r < 0.12 ? 0xff7a2a : r < 0.25 ? 0x5a1a10 : 0x1a0c10) : (r < 0.1 ? 0x6a3aa8 : r < 0.5 ? 0x140e1c : 0x1e1628); };
  // a towering shrouded figure: a 해녀 shadow grown huge, its 물수건 streaming like smoke
  v.ball(0, 14, 0, 7, 14, 5, dark, (x, y) => y > 2);
  v.ball(0, 30, 0, 4.6, 4.8, 4.4, dark);
  v.box(-5, 33, -5, 5, 35, 4, form === 2 ? 0x2a0a08 : 0x0e0a14);              // 물수건 band
  for (const sx of [-2, 2]) v.box(sx - (sx < 0 ? 1 : 0), 30, 4, sx + (sx > 0 ? 1 : 0), 31, 4, form === 2 ? 0xffd070 : 0xff3a5a); // eyes
  if (form === 2) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; for (let k = 0; k < 7; k++) v.set(Math.round(Math.cos(a) * (5 + k)), 36 + k, Math.round(Math.sin(a) * (3 + k * 0.6)), k > 4 ? 0xffb040 : 0x2a0a08); } // crown of black flame
  return v;
}
function handVox(form) { const v = new Vox(); v.ball(0, 0, 0, 3.4, 2.4, 4, (x, y, z) => (h3(x, y, z) < 0.15 ? (form === 2 ? 0xff7a2a : 0x6a3aa8) : 0x140e1c)); for (let i = -2; i <= 2; i++) v.box(i * 1.4 | 0, -1, 3, i * 1.4 | 0, 0, 6, 0x0e0a14); return v; }
export function createRoot(ctx) {
  const { scene, player } = ctx, Z = ctx.zone;
  const HP = [45, 45, 60].map((h) => Math.round(h * 5 * (ctx.power ?? 1) * (ctx.hpMul ?? 1))); // 다섯 배로 질기다 (이세계에서 다시 일어선 것은 hpMul로: 밸런스 0.7)
  const REACH = 2.5; // and every blow of it reaches two and a half times as far (내리치기 · 검은 구슬 · 검은 불길)
  const RIFT = !!ctx.rift; // 이세계: new blows (검은 별비 · 시공의 균열 · 되감기), and in its last form every blow comes twice
  const fctx = { ...ctx, power: 1 };
  const F = frame(fctx, { name: '검은 숨의 근원', sub: '섬을 덮은 모든 검은 숨의 뿌리', hp: HP[0], zone: Z });
  const { st, bar, tg, sh } = F;
  st.stage = 0; // 0: 첫 모습 · 1: 각성 · 2: 다른 모습 (최종)
  const g = new THREE.Group(); scene.add(g);
  let body, hands = [];
  function build(form) {
    if (body) g.remove(body); hands.forEach((h) => scene.remove(h));
    body = voxMesh(rootVox(form), E, [0, 0, 0]); body.castShadow = true; g.add(body);
    hands = [-1, 1].map(() => { const h = voxMesh(handVox(form), E, [0, 0, 0]); h.castShadow = true; scene.add(h); return h; });
    g.scale.setScalar(form === 2 ? 1.55 : 1.25);
  }
  build(0);
  const aura = new THREE.PointLight(0x9a4ad8, 4, 14, 1.4); aura.position.y = 3; g.add(aura);
  const pos = new THREE.Vector2(Z.x, Z.y - 2);
  let beamAng = 0, beam = null, summonT = 10;
  function hit(x, z, dmg, src) {
    if (!st.started || ['free', 'dying', 'fake', 'rise'].includes(st.phase)) return false;
    if (Math.hypot(x - pos.x, z - pos.y) > 2.2) { // the hands can be struck too (it flinches)
      for (const h of hands) if (Math.hypot(x - h.position.x, z - h.position.z) < 1) { st.hp -= dmg * 0.5; st.flash = 0.1; sfx('hit'); bar.set(st.hp / st.hpMax); check(); return true; }
      return false;
    }
    st.hp -= dmg; st.flash = 0.15; sfx('hit'); ctx.spark(new THREE.Vector3(x, 1.5, z), 10, 'smoke'); bar.set(st.hp / st.hpMax);
    check(); return true;
  }
  function check() {
    if (st.stage === 0 && st.hp <= st.hpMax / 2) { // 1차 각성: 가득 차고 훨씬 세진다
      st.stage = 1; st.hp = st.hpMax = HP[1]; bar.set(1); bar.title('검은 숨의 근원 · 각성', '검은 숨이 다시 차오른다');
      aura.color.set(0xd8203a); aura.intensity = 7; ctx.shake(0.7); sfx('roar'); ctx.title('검은 숨의 근원이 각성했다', '더 빠르고, 더 사납다'); tg.clear(); sh.clear(); st.phase = 'idle'; st.mt = -1;
    } else if (st.stage === 1 && st.hp <= 0) { st.phase = 'fake'; st.mt = 0; tg.clear(); sh.clear(); bar.set(0); }
    else if (st.stage === 2 && st.hp <= 0) { st.phase = 'dying'; st.mt = 0; tg.clear(); sh.clear(); }
  }
  function attack(rage) {
    const P = P2(player), r = Math.random();
    if (RIFT) { // beyond the rift it has more to throw at you, and less time between
      const q = Math.random(), s = st.stage;
      if (q < 0.28) { st.phase = 'starfall'; st.mt = 0; st.did = 0; return; }
      if (s >= 1 && q < 0.5) { st.phase = 'cross'; st.mt = 0; st.did = 0; st.crossA = Math.random() * Math.PI; return; }
      if (s === 2 && q < 0.66) { st.phase = 'pull'; st.mt = 0; st.did = 0; return; }
    }
    if (st.stage === 2 && r < 0.3) { st.phase = 'beam'; st.mt = 0; beamAng = Math.atan2(P.x - pos.x, P.y - pos.y) - 1.2; return; }
    if (r < 0.45) { st.phase = 'slam'; st.mt = 0; st.marks = []; const n = st.stage ? 3 : 2; for (let i = 0; i < n; i++) { const m = new THREE.Vector2(P.x + (i ? (Math.random() - 0.5) * 4 : 0), P.y + (i ? (Math.random() - 0.5) * 3 : 0)); st.marks.push(m); tg.disc(m.x, m.y, 1.4 * REACH, 1.0 - rage * 0.2); } return; }
    st.phase = 'orbs'; st.mt = 0;
  }
  function update(dt, t) {
    const P = P2(player);
    st.mt += dt; st.flash = Math.max(0, st.flash - dt); tg.update(dt); sh.update(dt, P);
    const rage = st.stage === 0 ? 0.1 : st.stage === 1 ? 0.5 : 0.8;
    const dmg = st.stage === 2 ? 4 : st.stage === 1 ? 3 : 2;
    fctx.echo = RIFT && st.stage === 2; // its true form, beyond the rift: every warned blow and every volley comes twice
    if (st.phase === 'sleep') { if (F.wake(P, -2)) { st.phase = 'idle'; st.mt = 0; F.start(); } }
    else if (st.phase === 'idle') {
      pos.x += Math.sign(P.x - pos.x) * Math.min(Math.abs(P.x - pos.x), dt * (0.6 + rage)); // drifts after you, slowly
      if (st.mt > 1.6 - rage) attack(rage); // (이세계에서도 같은 숨 고르기: 밸런스)
      summonT -= dt; if (summonT <= 0) { summonT = 16 - st.stage * 3; ctx.summon(st.stage); }
    } else if (st.phase === 'slam') {
      if (st.mt > 1.0 - rage * 0.2 && !st.did) { st.did = 1; for (const m of st.marks) { if (Math.hypot(P.x - m.x, P.y - m.y) < 1.4 * REACH) { ctx.hurt(dmg); break; } } ctx.shake(0.5); sfx('wall'); for (const m of st.marks) ctx.spark(new THREE.Vector3(m.x, 0.3, m.y), 16, 'smoke'); }
      if (st.mt > 1.6) { st.did = 0; st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'orbs') {
      const n = st.stage === 2 ? 14 : st.stage === 1 ? 10 : 6;
      if (st.mt > 0.4 && !st.did) { st.did = 1; const a0 = t; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; sh.fire(pos.x, pos.y, Math.cos(a) * 4.2, Math.sin(a) * 4.2, { color: st.stage === 2 ? 0xff7a2a : 0x9a4ad8, dmg: dmg - 1, y: 1.0, life: 4 * REACH, r: 0.35 * REACH, size: 0.18 * REACH }); } sfx('swing'); }
      if (st.stage && st.mt > 1.0 && st.did === 1) { st.did = 2; const d = new THREE.Vector2(P.x - pos.x, P.y - pos.y).normalize(); sh.fire(pos.x, pos.y, d.x * 7, d.y * 7, { color: 0xff3a5a, dmg, y: 1.0, size: 0.26 * REACH, r: 0.35 * REACH, life: 3 * REACH }); }
      if (st.mt > 1.6) { st.did = 0; st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'starfall') { // 검은 별비: black stars fall where you stand and all round you
      if (!st.did) { st.did = 1; const n = 8 + st.stage * 4; sfx('vent');
        for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, rr = i ? 1.5 + Math.random() * 5 : 0, x = Math.max(Z.x - Z.rx + 1, Math.min(Z.x + Z.rx - 1, P.x + Math.cos(a) * rr)), z = Math.max(Z.y - Z.ry + 1, Math.min(Z.y + Z.ry - 1, P.y + Math.sin(a) * rr));
          sh.lob(pos.x, pos.y, x, z, { dur: 1.0 + i * 0.06, dmg, r: 1.0, tg }); } }
      if (st.mt > 1.9) { st.did = 0; st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'cross') { // 시공의 균열: lines of black fire split out from it, then split again, turned
      const k = st.stage === 2 ? 6 : 4, L = 9 * REACH, Wd = 0.9 * REACH;
      const wave = (a0) => { for (let i = 0; i < k; i++) tg.line(pos.x, pos.y, a0 + (i / k) * Math.PI * 2, L, Wd, 0.95, 0.05, { hit: () => { const rel = new THREE.Vector2(P2(player).x - pos.x, P2(player).y - pos.y), ang = a0 + (i / k) * Math.PI * 2, d = new THREE.Vector2(-Math.sin(ang), -Math.cos(ang)), along = rel.dot(d), side = Math.abs(rel.x * d.y - rel.y * d.x); if (along > 0 && along < L && side < Wd / 2) ctx.hurt(dmg); ctx.shake(0.12); } }); };
      if (st.did === 0) { st.did = 1; wave(st.crossA); sfx('swing'); }
      if (st.did === 1 && st.mt > 1.15) { st.did = 2; wave(st.crossA + Math.PI / k); sfx('swing'); }
      if (st.mt > 2.5) { st.did = 0; st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'pull') { // 되감기: it breathes everything back in — you included — while a ring of orbs breaks outward
      const rel = new THREE.Vector2(pos.x - P.x, pos.y - P.y), d = rel.length();
      if (st.mt < 2.4 && d > 1.2 && ctx.push) ctx.push((rel.x / d) * 4.2, (rel.y / d) * 4.2, dt);
      if (d < 2.0) ctx.hurt(dmg);
      if (!st.did && st.mt > 0.6) { st.did = 1; tg.ring(pos.x, pos.y, 2.0 * REACH, 1.6); }
      if (st.did === 1 && st.mt > 1.2) { st.did = 2; const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + t; sh.fire(pos.x, pos.y, Math.cos(a) * 3.4, Math.sin(a) * 3.4, { color: 0xff7a2a, dmg: dmg - 1, y: 1.0, life: 5 * REACH, r: 0.35 * REACH, size: 0.2 * REACH }); } sfx('roar'); }
      if (st.mt > 2.8) { st.did = 0; st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'beam') { // a sweeping line of black fire (final form only)
      if (!beam) { beam = tg.line(pos.x, pos.y, beamAng, 12 * REACH, 1.0 * REACH, 0.9); }
      if (st.mt > 0.9) {
        beamAng += dt * 1.4; beam.m.rotation.y = beamAng; beam.t = beam.dur; beam.m.material.opacity = 0.85;
        const rel = new THREE.Vector2(P.x - pos.x, P.y - pos.y), dir = new THREE.Vector2(Math.sin(beamAng), Math.cos(beamAng));
        const along = rel.dot(dir), side = Math.abs(rel.x * dir.y - rel.y * dir.x);
        if (along > 0 && along < 12 * REACH && side < 0.6 * REACH) ctx.hurt(dmg);
      }
      if (st.mt > 3.2) { st.phase = 'idle'; st.mt = 0; beam = null; tg.clear(); }
    } else if (st.phase === 'fake') { // 쓰러진 척: it sinks, the music fades, then…
      g.position.y = -Math.min(1.5, st.mt * 0.8); aura.intensity = Math.max(0, 7 - st.mt * 3);
      if (st.mt > 0.1 && !st.said) { st.said = 1; bar.show(false); ctx.toast('검은 숨이 흩어진다…', '끝났나?'); ctx.fakeOut?.(); }
      if (st.mt > 4.2) { st.phase = 'rise'; st.mt = 0; build(2); st.stage = 2; st.hp = st.hpMax = HP[2]; aura.color.set(0xff7a2a); sfx('roar'); ctx.shake(1); ctx.title('검은 숨의 근원 · 본래의 모습', '바다를 삼킨 불꽃'); ctx.onForm?.(2); bar.title('검은 숨의 근원 · 본래의 모습', '마지막이다'); }
    } else if (st.phase === 'rise') {
      g.position.y = -1.5 + Math.min(1.5, st.mt * 1.2); aura.intensity = Math.min(9, st.mt * 4);
      if (st.mt > 1.6) { g.position.y = 0; bar.show(true); bar.set(1); st.phase = 'idle'; st.mt = 0; }
    } else if (st.phase === 'dying') {
      g.position.y = -Math.min(3, st.mt * 0.6); aura.color.set(0xffe0a0); if (Math.random() < dt * 20) ctx.spark(new THREE.Vector3(pos.x + (Math.random() - 0.5) * 3, 2, pos.y), 3, 'gold');
      if (st.mt > 4) { st.phase = 'free'; bar.show(false); g.visible = false; hands.forEach((h) => { h.visible = false; }); ctx.onDefeat(); }
    }
    if (st.phase !== 'fake' && st.phase !== 'rise' && st.phase !== 'dying' && F.watchLeave(dt, P)) { st.phase = 'sleep'; st.stage = 0; build(0); st.hp = st.hpMax = HP[0]; aura.color.set(0x9a4ad8); aura.intensity = 4; bar.title('검은 숨의 근원', '섬을 덮은 모든 검은 숨의 뿌리'); }
    // hands hover at its sides, swinging toward the marks when slamming
    hands.forEach((h, i) => {
      const s = i ? 1 : -1, tgt = st.phase === 'slam' && st.marks?.[i] ? st.marks[i] : new THREE.Vector2(pos.x + s * 2.6, pos.y + 0.6);
      const y = st.phase === 'slam' ? (st.mt < 0.9 ? 2.2 : Math.max(0.2, 2.2 - (st.mt - 0.9) * 20)) : 1.2 + Math.sin(t * 2 + i) * 0.2;
      h.position.lerp(new THREE.Vector3(tgt.x, y, tgt.y), Math.min(1, dt * 6)); h.visible = g.visible;
    });
    g.position.x = pos.x; g.position.z = pos.y; g.rotation.y = Math.atan2(P.x - pos.x, P.y - pos.y) * 0.3;
    body.material = st.flash > 0 ? FLASH : voxMat;
  }
  if (ctx.done) { st.phase = 'free'; g.visible = false; hands.forEach((h) => { h.visible = false; }); }
  return { update, hit, st, bar, retreat: () => { F.reset(); st.phase = 'sleep'; st.stage = 0; build(0); st.hp = st.hpMax = HP[0]; g.position.y = 0; aura.color.set(0x9a4ad8); }, isFree: () => st.phase === 'free', where: () => ({ x: pos.x, z: pos.y, y: 0 }), frac: () => Math.max(0, st.hp / st.hpMax), stage: () => st.stage };
}
