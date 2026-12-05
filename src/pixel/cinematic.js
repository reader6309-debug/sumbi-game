// 장면 연출: 지역에 들어설 때 큰 지역 이름 카드와 내려앉는 카메라, 장면을 넘길 때 물빛 테두리의
// 홍채(iris) 전환, 신당 능력을 얻을 때 레터박스·빛기둥·능력 카드.
import * as THREE from 'three';
import { skippable } from './skip.js';
import { sfx } from './audio.js';

export function createCinematic({ scene, player }) {
  const root = document.createElement('div');
  root.innerHTML = `
    <div id="iris"></div>
    <div id="lb"><i></i><i></i></div>
    <div id="area"><small></small><h1></h1><em></em></div>
    <div id="get"><img><small></small><h1></h1><p></p></div>`;
  document.body.append(...root.children);
  const $ = (s) => document.querySelector(s);
  const iris = $('#iris');
  const cam = { zoom: 1, lift: 0, focus: 0 }; // read by the camera each frame
  const st = { r: 0, rTo: 0, rT: 1, rDur: 1, rFrom: 0, onIris: null, raise: 0, busy: 0 };
  const maxR = () => Math.hypot(innerWidth, innerHeight) * 0.62;

  function setR(r) {
    st.r = r;
    iris.style.background = r >= maxR() - 1 ? 'transparent'
      : `radial-gradient(circle at 50% 54%, transparent ${r}px, rgba(140,240,224,.85) ${r + 2}px, rgba(40,120,130,.9) ${r + 7}px, #05070a ${r + 16}px)`;
  }
  // close the iris down on the player, then run fn
  function irisClose(fn, dur = 0.9) { sfx('iris'); st.rFrom = st.r; st.rTo = 0; st.rT = 0; st.rDur = dur; st.onIris = fn; }
  function irisOpen(dur = 1.2, fn) { st.rFrom = st.r; st.rTo = maxR(); st.rT = 0; st.rDur = dur; st.onIris = fn; }

  // ---------------------------------------------------------------- 지역 이름 카드
  function areaTitle(name, sub, hold = 3.2) { sfx('chime');
    const el = $('#area');
    el.querySelector('h1').innerHTML = [...name].map((c, i) => `<span style="animation-delay:${0.25 + i * 0.09}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    el.querySelector('small').textContent = sub;
    el.classList.remove('on', 'off'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(areaTitle.h); areaTitle.h = setTimeout(() => el.classList.add('off'), hold * 1000);
  }
  // camera floats down from high above when a map opens
  let swoop = null;
  function arrive(name, sub) {
    setR(0); irisOpen(1.6);
    swoop = { t: 0, dur: 3.2 };
    setTimeout(() => areaTitle(name, sub), 700);
  }

  // ---------------------------------------------------------------- 신당 능력 획득
  const pillarMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.85, 0.5).multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 7, 24, 1, true), pillarMat);
  const rays = new THREE.Group();
  const rayMat = pillarMat.clone();
  for (let i = 0; i < 10; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.6), rayMat); r.position.y = 1.3;
    const g = new THREE.Group(); g.rotation.y = (i / 10) * Math.PI * 2; g.rotation.z = 0.5; g.add(r); rays.add(g);
  }
  pillar.visible = rays.visible = false; scene.add(pillar, rays);
  let fan = null;
  function fanfare({ icon, kicker, title, desc }, done) {
    if (fan) { const old = fan; fan = null; old.T.forEach(clearTimeout); old.off(); old.done?.(); } // a new fanfare closes the one still showing (it never leaves its skip behind)
    st.busy = 1; const T = [setTimeout(() => sfx('get'), 1000)];
    $('#lb').classList.add('on');
    const me = fan = { t: 0, done, T };
    fan.off = skippable(() => { if (!fan) return; fan.T.forEach(clearTimeout); fan.t = 5.79; const gg = $('#get'); gg.classList.remove('on', 'off'); $('#lb').classList.remove('on'); }, () => fan === me);
    player.dir = 'down';
    const g = $('#get');
    g.querySelector('img').src = icon; g.querySelector('small').textContent = kicker;
    g.querySelector('h1').textContent = title; g.querySelector('p').textContent = desc;
    T.push(setTimeout(() => { g.classList.remove('off'); g.classList.add('on'); }, 1100));
    T.push(setTimeout(() => { g.classList.add('off'); }, 4600));
    T.push(setTimeout(() => { g.classList.remove('on', 'off'); $('#lb').classList.remove('on'); }, 5300));
  }

  setR(maxR());
  function update(dt, t) {
    // iris
    if (st.rT < st.rDur) {
      st.rT += dt; const k = Math.min(1, st.rT / st.rDur), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      setR(st.rFrom + (st.rTo - st.rFrom) * e);
      if (k >= 1 && st.onIris) { const f = st.onIris; st.onIris = null; f(); }
    }
    // camera
    let zoom = 1, lift = 0;
    if (swoop) {
      swoop.t += dt; const k = Math.min(1, swoop.t / swoop.dur), e = 1 - (1 - k) ** 3;
      zoom = 2.4 - 1.4 * e; lift = (1 - e) * 4;
      if (k >= 1) swoop = null;
    }
    if (fan) {
      fan.t += dt; const f = fan.t;
      const inK = Math.min(1, f / 0.9), outK = Math.max(0, Math.min(1, (f - 4.8) / 0.9));
      const e = (1 - (1 - inK) ** 3) * (1 - outK * outK * (3 - 2 * outK));
      zoom = 1 - 0.55 * e;
      st.raise = f > 0.5 && f < 5.0 ? Math.min(1, (f - 0.5) / 0.3) : Math.max(0, st.raise - dt * 3);
      const glow = Math.max(0, Math.min(1, (f - 0.6) / 0.4)) * (1 - Math.max(0, Math.min(1, (f - 4.2) / 0.8)));
      pillar.visible = rays.visible = glow > 0.01;
      pillar.position.set(player.group.position.x, player.group.position.y + 3.4, player.group.position.z);
      rays.position.set(player.group.position.x, player.group.position.y + 0.9, player.group.position.z);
      pillarMat.opacity = 0.32 * glow; rayMat.opacity = 0.45 * glow * (0.8 + 0.2 * Math.sin(t * 9));
      rays.rotation.y = t * 0.9; pillar.scale.set(1 + Math.sin(t * 3) * 0.05, 1, 1 + Math.sin(t * 3) * 0.05);
      if (f > 5.8) { const fd = fan.done; fan.off(); fan = null; st.busy = 0; st.raise = 0; fd?.(); }
    }
    cam.zoom = zoom; cam.lift = lift;
    // raised arms (item-get pose)
    if (st.raise > 0) {
      const rig = player.model.userData.rig;
      rig.arms[0].rotation.x = rig.arms[1].rotation.x = -3.0 * st.raise;
      rig.arms[0].rotation.z = -0.25 * st.raise; rig.arms[1].rotation.z = 0.25 * st.raise;
    }
  }
  return { cam, update, irisClose, irisOpen, arrive, areaTitle, fanfare, busy: () => !!st.busy || st.rT < st.rDur && st.rTo === 0 };
}
