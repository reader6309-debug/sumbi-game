// 엔딩: 검은 숨의 근원이 흩어진 뒤, 하도리 바닷가. 해 질 녘 바다 위로 할망의 숨결이 떠올라 마지막 인사를 건넨다.
import * as THREE from 'three';
import { skippable } from './skip.js';
import { buildCharacter } from './voxmodels.js';
import { sfx, playMusic } from './audio.js';
import { HALMANG } from './intro.js';

export function playEnding(ctx) {
  const { scene, player, hero, world } = ctx;
  const n = (s) => ctx.fill(s);
  playMusic('ending', { loop: false, fade: 3 });
  document.body.classList.add('cinema');
  const lb = document.querySelector('#lb'); lb?.classList.add('on');

  // 할망: the same body, made of warm light, standing on the sea
  const ghost = buildCharacter(HALMANG);
  const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.5).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  ghost.traverse((o) => { if (o.isMesh) o.material = gm; });
  ghost.scale.setScalar(1.3); ghost.rotation.y = 0; // faces the shore
  const gx = player.fx + 0.5, gz = player.fy + 0.5 - 5.5;
  ghost.position.set(gx, -1.2, gz); scene.add(ghost);
  const halo = new THREE.PointLight(0xffd08a, 0, 9, 1.4); halo.position.set(gx, 1.2, gz); scene.add(halo);
  const motes = [];
  const moteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.86, 0.55).multiplyScalar(2.4), transparent: true, depthWrite: false });
  const geo = new THREE.OctahedronGeometry(0.05);

  const st = { t: 0, phase: 'rise', done: false };
  const credits = document.createElement('div'); credits.id = 'credits'; document.body.appendChild(credits);
  credits.innerHTML = `<div class="roll">
    <h1>숨비</h1><p class="sub">바다에 남은 숨</p>
    <h3>만든 이</h3><p>by HJ</p>
    <h3>음악</h3><p>Tanner Helland — free-music (CC BY)</p>
    <h3>글꼴</h3><p>Galmuri — Minseo Lee (OFL)</p>
    <h3>고마운 분들</h3><p>제주의 해녀 삼춘들<br>섬의 일만 팔천 신<br>그리고 ${world}의 ${hero.name}</p>
    <h3>헌사</h3><p>오래도록 아이들에게 모험을 건네준<br>「젤다의 전설」과 닌텐도에 존경을 담아</p>
    <p class="end">할망의 숨결은 아직 섬 곳곳에 흩어져 있다.</p>
    <p class="tbc">— 끝 —</p>
  </div>`;

  const lines = [
    ['…{name:아야}.', '…{name:아야}.'],
    ['무사 영 울엄시니. 할망은 이디 이시켜.', '왜 이렇게 울고 있니. 할머니는 여기 있단다.'],
    ['느가 네 신을 다 깨웠구나. 큰 뱀님도, 큰 새도, 바위 장군도, 영등할망 바람꺼정.', '네가 네 신을 모두 깨웠구나. 큰 뱀님도, 큰 새도, 바위 장군도, 영등할망의 바람까지.'],
    ['바당 깊은 디서 돌아오지 못헌 숨덜도, 이제사 집으로 돌아가는 거여.', '바다 깊은 곳에서 돌아오지 못한 숨들도, 이제야 집으로 돌아가는 거란다.'],
    ['할망 숨은 끊어진 게 아니라, 이 섬에 흩어진 거여. 바당에도, 오름에도, 돌담 틈에도.', '할머니 숨은 끊어진 게 아니라 이 섬에 흩어진 거란다. 바다에도, 오름에도, 돌담 틈에도.'],
    ['육지서 그 먼 바당 건너왕, 할망 대신 이 섬을 지켜 줘서 고맙다.', '육지에서 그 먼 바다를 건너와 할머니 대신 이 섬을 지켜 줘서 고맙구나.'],
    ['{name:아야}, 숨 크게 쉬라. 이젠 느가 이 섬의 숨이여.', '{name:아야}, 숨 크게 쉬어라. 이제는 네가 이 섬의 숨이란다.'],
  ];

  function update(dt, t) {
    st.t += dt;
    if (st.phase === 'rise') {
      const k = Math.min(1, st.t / 5);
      ghost.position.y = -1.2 + 1.2 * (1 - (1 - k) ** 3); gm.opacity = 0.7 * k; halo.intensity = 6 * k;
      if (Math.random() < dt * 20) { const m = new THREE.Mesh(geo, moteMat); m.position.set(gx + (Math.random() - 0.5) * 1.2, ghost.position.y + Math.random() * 1.6, gz + (Math.random() - 0.5) * 0.8); m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4); scene.add(m); motes.push(m); }
      if (k >= 1) { st.phase = 'talk'; sfx('sumbi'); ctx.say(n('순덕 할망'), lines.map(([a, b]) => [n(a), n(b)]), () => { st.phase = 'scatter'; st.t = 0; sfx('sumbi'); }); }
    }
    if (st.phase === 'talk') { ghost.position.y = Math.sin(t * 1.3) * 0.05; }
    if (st.phase === 'scatter') { // she breaks into forty lights that fly out over the island
      const k = Math.min(1, st.t / 4);
      gm.opacity = 0.7 * (1 - k); halo.intensity = 6 * (1 - k) + 1;
      if (st.t < 2.5) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, moteMat); m.position.set(gx + (Math.random() - 0.5), 0.3 + Math.random() * 1.8, gz + (Math.random() - 0.5) * 0.6); const a = Math.random() * 6.28; m.userData.v = new THREE.Vector3(Math.cos(a) * 3, 1.5 + Math.random() * 2, Math.sin(a) * 3 + 2); m.scale.setScalar(1.6); scene.add(m); motes.push(m); }
      if (k >= 1 && !st.rolled) { st.rolled = true; scene.remove(ghost); credits.classList.add('on'); setTimeout(finish, 52000); }
    }
    for (let i = motes.length - 1; i >= 0; i--) { const m = motes[i]; m.position.addScaledVector(m.userData.v, dt); m.userData.v.y *= 0.995; m.rotation.y += dt * 3; if (m.position.y > 9) { scene.remove(m); motes.splice(i, 1); } }
  }
  function finish() {
    if (st.done) return; st.done = true; offSkip?.();
    credits.classList.add('out'); lb?.classList.remove('on'); document.body.classList.remove('cinema');
    setTimeout(() => { credits.remove(); ctx.onDone(); }, 1500);
  }
  const offSkip = skippable(() => finish()); // Esc 길게: the whole ending, from the first frame
  return { update, busy: () => !st.done };
}
