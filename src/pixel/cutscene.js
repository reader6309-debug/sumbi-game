// 컷신: 레터박스 · 카메라 연출 · 인물 걸음 · 자막과 나레이션 · 장 제목.
// 대본은 async 함수다. 도우미는 Promise를 돌려주고, 매 프레임 update(dt)가 그것을 진행한다.
// Esc를 길게 누르면 건너뛴다: 그때부터 모든 기다림이 즉시 끝나고, 대본은 마지막 상태까지 단숨에 흘러간다.
import * as THREE from 'three';
import { sfx } from './audio.js';

export function createCutscene({ camera, fill = (t) => t }) {
  const el = document.createElement('div'); el.id = 'cut'; el.className = 'hide';
  el.innerHTML = `<i class="bar top"></i><i class="bar bot"></i><div class="veil"></div><div class="white"></div>
    <div class="narr"><p></p><small></small></div>
    <div class="sub"><b></b><p></p><small></small><em>E</em></div>
    <div class="cards"></div>
    <div class="chapter"><small></small><h1></h1><p></p></div>
    <div class="skip"><span>Esc 길게 눌러 건너뛰기</span><i></i></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const st = { active: false, skip: false, hold: 0, holding: false };
  const cam = { on: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), follow: null };
  let jobs = [], advance = null;

  // ---- frame-driven jobs (each resolves a promise when done)
  function job(dur, fn) {
    return new Promise((res) => {
      if (st.skip || dur <= 0) { fn?.(1, 0); res(); return; }
      jobs.push({ t: 0, dur, fn, res });
    });
  }
  const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
  const wait = (s) => job(s, null);
  function tween(dur, fn, e = ease) { return job(dur, (k, dt) => fn(e(k), dt)); }

  // ---- camera
  function shot(pos, look, dur = 0, e = ease) {
    cam.on = true; cam.follow = null;
    const p0 = cam.pos.clone(), l0 = cam.look.clone(), p1 = new THREE.Vector3(...pos), l1 = new THREE.Vector3(...look);
    if (dur <= 0) { cam.pos.copy(p1); cam.look.copy(l1); return Promise.resolve(); }
    return tween(dur, (k) => { cam.pos.lerpVectors(p0, p1, k); cam.look.lerpVectors(l0, l1, k); }, e);
  }
  // keep the camera on an actor (offset in world units) until the next shot
  function follow(actor, off, lookUp = 0.7, lag = 3) { cam.on = true; cam.follow = { actor, off: new THREE.Vector3(...off), lookUp, lag }; }

  // ---- actors: walk along waypoints (tile coords), facing where they go
  const DIR = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  function place(a) { a.place(); if (a.cutY != null) a.group.position.y = a.cutY; }
  function walk(a, pts, speed = 2.4, run = false) {
    const path = [[a.fx, a.fy], ...pts]; let len = 0; const seg = [];
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(d); len += d; }
    a.yawWant = null; a.run = run;
    const end = () => { a.moving = 0; a.run = false; const [x, y] = path[path.length - 1]; a.fx = x; a.fy = y; a.tx = Math.round(x); a.ty = Math.round(y); place(a); };
    if (st.skip || len < 1e-3) { end(); return Promise.resolve(); }
    return job(len / speed, (k) => {
      let d = k * len, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const [x0, y0] = path[i], [x1, y1] = path[i + 1], f = seg[i] ? Math.min(1, d / seg[i]) : 1;
      a.fx = x0 + (x1 - x0) * f; a.fy = y0 + (y1 - y0) * f; a.dir = DIR(x1 - x0, y1 - y0); a.moving = 1;
      place(a);
      if (k >= 1) end();
    }).then(end);
  }
  function face(a, dir) { a.yawWant = null; a.dir = dir; }

  // ---- words
  function typeInto(p, text, cps = 26) {
    const full = fill(text); let n = 0; p.textContent = '';
    if (st.skip) { p.textContent = full; return { done: () => true, finish() {} }; }
    const h = setInterval(() => { n++; p.textContent = full.slice(0, n); if (n >= full.length) clearInterval(h); }, 1000 / cps);
    return { done: () => n >= full.length, finish() { clearInterval(h); n = full.length; p.textContent = full; } };
  }
  // a line of dialogue at the bottom: who · words (Jeju) · gloss. E to go on (or it moves on by itself)
  function say(who, text, gloss = '', { auto = 0 } = {}) {
    if (st.skip) return Promise.resolve();
    const box = $('.sub'); box.classList.toggle('voice', who === '@voice');
    $('.sub b').textContent = who === '@voice' ? '' : fill(who); $('.sub b').style.display = who && who !== '@voice' ? '' : 'none';
    $('.sub small').textContent = gloss ? fill(gloss) : '';
    box.classList.add('on'); sfx('talk');
    const tw = typeInto($('.sub p'), text);
    const hold = auto || 2.4 + fill(text).length * 0.075;
    return new Promise((res) => {
      let t = 0;
      const fin = () => { advance = null; box.classList.remove('on'); setTimeout(res, 180); };
      advance = () => { if (!tw.done()) { tw.finish(); return; } fin(); };
      jobs.push({ t: 0, dur: 1e9, fn: (k, dt) => { t += dt; if (t > hold + 1.2 && tw.done() && advance) fin(); return !advance; }, res: () => {} });
    });
  }
  // narration: big centred words, over the picture or over black
  function narr(text, sub = '', hold = 0) {
    if (st.skip) return Promise.resolve();
    const n = $('.narr'); n.querySelector('p').textContent = fill(text); n.querySelector('small').textContent = fill(sub);
    n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
    const h = hold || 3.0 + fill(text).length * 0.07;
    return new Promise((res) => {
      advance = () => { advance = null; n.classList.remove('on'); setTimeout(res, 500); };
      job(h, null).then(() => { if (advance) advance(); });
    });
  }
  function fade(to, dur = 1, white = false) {
    const v = $(white ? '.white' : '.veil'); const from = +(v.style.opacity || 0);
    return tween(dur, (k) => { v.style.opacity = String(from + (to - from) * k); }, (k) => k);
  }
  function bars(on) { el.classList.toggle('bars', on); }
  function chapter(kicker, title, sub, hold = 4.2) {
    if (st.skip) return Promise.resolve();
    const c = $('.chapter'); c.querySelector('small').textContent = kicker; c.querySelector('p').textContent = fill(sub);
    c.querySelector('h1').innerHTML = [...title].map((ch, i) => `<span style="animation-delay:${0.3 + i * 0.12}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); sfx('chime');
    return wait(hold).then(() => { c.classList.add('off'); return wait(0.9); }).then(() => c.classList.remove('on', 'off'));
  }

  // a row of illustrated cards (a memory): each comes in after the last, then E or time moves on
  function cards(list, hold = 0) {
    if (st.skip) return Promise.resolve();
    const box = $('.cards');
    box.innerHTML = list.map((k, i) => `<div style="animation-delay:${0.2 + i * 0.55}s"><img src="${k.icon}"><b>${k.title}</b><small>${k.sub}</small><em>${k.place}</em></div>`).join('');
    box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    list.forEach((_, i) => setTimeout(() => sfx('blip'), 200 + i * 550));
    const h = hold || 2.6 + list.length * 1.1;
    return new Promise((res) => {
      advance = () => { advance = null; box.classList.remove('on'); setTimeout(res, 500); };
      job(h, null).then(() => { if (advance) advance(); });
    });
  }
  // ---- input while a scene runs: E/Space/Enter moves the words on, holding Esc skips. Nothing reaches the game.
  function onKey(e) {
    if (!st.active) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown') {
      if (e.code === 'Escape') { st.holding = true; return; }
      if (!e.repeat && ['KeyE', 'Space', 'Enter', 'KeyZ'].includes(e.code)) advance?.();
    } else if (e.code === 'Escape') st.holding = false;
  }
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);

  // ---- run a script
  async function play(script, { onSkip } = {}) {
    st.active = true; st.skip = false; st.hold = 0; jobs = []; advance = null;
    el.classList.remove('hide'); document.body.classList.add('cinema', 'cutting');
    cam.pos.copy(camera.position); cam.look.set(0, 0, 0);
    const c = { wait, tween, shot, follow, walk, face, say, narr, fade, bars, chapter, cards, place, get skipping() { return st.skip; } };
    try { await script(c); } catch (err) { console.error(err); }
    if (st.skip) onSkip?.();
    for (const s of ['.sub', '.narr', '.chapter', '.cards']) $(s).classList.remove('on', 'off');
    $('.veil').style.opacity = '0'; $('.white').style.opacity = '0';
    bars(false); cam.on = false; cam.follow = null; st.active = false; st.holding = false; advance = null;
    document.body.classList.remove('cinema', 'cutting');
    setTimeout(() => { if (!st.active) el.classList.add('hide'); }, 800);
  }
  function skipNow() {
    if (st.skip) return; st.skip = true; sfx('iris');
    const list = jobs; jobs = [];
    for (const j of list) { try { j.fn?.(1, 0); } catch (e) { /* skipping */ } j.res(); }
    advance?.();
  }

  function update(dt) {
    if (!st.active) return;
    // hold Esc for a second to skip
    st.hold = st.holding ? st.hold + dt : Math.max(0, st.hold - dt * 2);
    $('.skip i').style.width = `${Math.min(1, st.hold) * 100}%`; el.classList.toggle('holding', st.hold > 0.05);
    if (st.hold >= 1) skipNow();
    for (const j of [...jobs]) {
      j.t += dt; const k = Math.min(1, j.t / j.dur);
      const stop = j.fn ? j.fn(k, dt) : false;
      if (k >= 1 || stop) { jobs.splice(jobs.indexOf(j), 1); j.res(); }
    }
    if (cam.follow) {
      const { actor, off, lookUp, lag } = cam.follow, g = actor.group.position, a = Math.min(1, dt * lag);
      cam.pos.lerp(new THREE.Vector3(g.x + off.x, g.y + off.y, g.z + off.z), a);
      cam.look.lerp(new THREE.Vector3(g.x, g.y + lookUp, g.z), a);
    }
  }
  return { play, update, cam, active: () => st.active, skipping: () => st.skip };
}
