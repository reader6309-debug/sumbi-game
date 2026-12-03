// 콜드 오픈 (기획안): 게임은 할망의 마지막 잠수로 시작한다. 맑은 아침에 갑자기 해무가 밀려오고,
// 플레이어는 할망을 조작해 검게 물든 바다 깊이 들어가 검은 숨과 싸운다. 숨이 바닥나는 순간 화면이 검어지고
// "사흘 후" 자막과 함께 주인공의 배가 포구에 닿는다.
import * as THREE from 'three';
import { WATER } from './map.js';

export const HALMANG = { skin: 0xb98262, hair: 0xd8d4cc, top: 0x1e2126, bottom: 0x1e2126, shoe: 0x1e2126, accent: 0x2f8a8a, collar: 0x2f8a8a, pat: 'stripe', pc: 0x2f8a8a, head: 'hood', hood: 0x1e2126, acc: ['tewak'] };

export function createIntro(ctx) {
  const { scene, player, map, combat } = ctx;
  const el = document.createElement('div'); el.id = 'intro';
  el.innerHTML = `<div class="logo"><h1>숨비</h1><p>바당에 남은 숨</p><small>아무 키나 누르세요</small></div><div class="cap"></div>`;
  document.body.appendChild(el);
  const cap = el.querySelector('.cap');
  const st = { stage: 'title', t: 0, fog: 0, spawnT: 0, spawned: 0, ending: false };
  const base = { near: ctx.scene.fog.near, far: ctx.scene.fog.far };

  function caption(lines, ms = 2600) {
    return new Promise((res) => {
      let i = 0;
      const next = () => {
        if (i >= lines.length) { cap.classList.remove('on'); setTimeout(res, 600); return; }
        cap.textContent = lines[i++]; cap.classList.remove('on'); void cap.offsetWidth; cap.classList.add('on');
        setTimeout(next, ms);
      };
      next();
    });
  }
  async function begin() {
    el.querySelector('.logo').classList.add('off');
    await caption(['제주, 구좌읍 하도리. 바람 한 점 없는 겨울 아침.'], 2600);
    el.classList.add('play');
    st.stage = 'shore';
    ctx.toast('오늘도 물질을 나간다.', '바다로 걸어 들어가자 · C 물속으로 · X 빗창');
  }
  addEventListener('keydown', function onKey(e) {
    if (st.stage !== 'title') return;
    e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', onKey, true); begin();
  }, true);

  function end() {
    if (st.ending) return; st.ending = true;
    el.classList.remove('play'); el.classList.add('dark');
    setTimeout(async () => {
      await caption(['숨이 다했다.', '그날, 할망은 끝내 물 밖으로 나오지 않았다.'], 2800);
      await caption(['사흘 후'], 2400);
      ctx.finish();
    }, 1600);
  }

  function update(dt, t) {
    if (st.stage === 'title') return true; // freeze gameplay behind the title
    const inSea = WATER(map.at(player.tx, player.ty));
    if (st.stage === 'shore' && inSea) { st.stage = 'sea'; st.t = 0; }
    if (st.stage === 'sea') {
      st.t += dt;
      // the sea fog (해무) rolls in and the water turns black
      st.fog = Math.min(1, st.fog + dt / 9);
      if (st.t > 3 && st.spawned < 9) {
        st.spawnT -= dt;
        if (st.spawnT <= 0) {
          st.spawnT = 2.4; st.spawned++;
          const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 2;
          const x = Math.max(1, Math.min(54, player.fx + 0.5 + Math.cos(a) * r)), y = Math.max(1, Math.min(8, player.fy + 0.5 + Math.sin(a) * r * 0.5));
          combat.spawn(x, y, Math.random() < 0.3 ? 'jar' : 'grunt');
          if (st.spawned === 1) ctx.toast('바다가… 검게 물든다.', '');
        }
      }
      if (st.t > 6) combat.st.breathWait = 0.6; // no catching breath in the fog
    }
    const f = st.fog;
    scene.fog.near = base.near + (3 - base.near) * f; scene.fog.far = base.far + (15 - base.far) * f;
    scene.fog.color.lerp(new THREE.Color(0xc8ccd0), f);
    ctx.grade.uniforms.uLift.value = 1 - f * 0.6;
    if (combat.st.hp <= 0 || (st.stage === 'sea' && combat.st.breath <= 0 && st.t > 20)) end();
    return false;
  }
  return { update, st, active: () => !st.ending || true, end };
}
