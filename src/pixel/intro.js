// 튜토리얼 겸 콜드 오픈: 할망의 마지막 물질 (기획안).
// 새 월드마다 반드시 거친다. 할 일 하나를 끝내야 다음 할 일이 열린다.
// 마지막 할 일을 마치면 해무가 밀려오고 검은 숨이 솟구친다. 숨이 다하면 "사흘 뒤" → 본 이야기.
import * as THREE from 'three';
import { skippable } from './skip.js';
import { WATER } from './map.js';
import { sfx, playMusic } from './audio.js';

export const HALMANG = { skin: 0xb98262, hair: 0xd8d4cc, top: 0xd9d3c4, bottom: 0xd9d3c4, shoe: 0xb98262, accent: 0xe0dccf, collar: 0xe0dccf, head: 'mulsugeon', acc: ['tewak'] }; // 흰 물적삼과 물소중이, 물수건

export function createIntro(ctx) {
  const { scene, player, map, combat, bag } = ctx;
  const el = document.createElement('div'); el.id = 'intro'; el.className = 'dim';
  el.innerHTML = '<div class="cap"></div>';
  document.body.appendChild(el);
  const goal = document.createElement('div'); goal.id = 'goal'; goal.className = 'hide'; document.body.appendChild(goal);
  const cap = el.querySelector('.cap');
  const base = { near: scene.fog.near, far: scene.fog.far };
  const st = { stage: 'opening', step: -1, waiting: false, t: 0, fog: 0, spawnT: 0, spawned: 0, ending: false, kills: 0, moved: 0, ran: 0, startBag: 0, mapSeen: false };

  const K = ctx.keyName;
  const kbd = (id) => `<kbd>${K(id)}</kbd>`;
  const arrows = () => `<div class="pad"><kbd>${K('up')}</kbd><br><kbd>${K('left')}</kbd><kbd>${K('down')}</kbd><kbd>${K('right')}</kbd></div>`;
  const STEPS = [
    { text: '갯가로 걸어 보자', hint: () => `${arrows()}방향키를 눌러 걷는다 · 누르고 있으면 계속 걷는다`, done: () => st.moved >= 3 },
    { text: '달려 보자', hint: () => `${arrows()}${kbd('run')} 를 누른 채로 방향키 · 돌담 앞에서 달리면 <b class="gold">훌쩍 넘는다</b> (말을 타고도)`, done: () => st.ran > 0.8 },
    { text: '갯바위의 보말이나 소라를 주워 보자', hint: () => `미니맵 <b class="gold">★</b>을 따라 북쪽 갯바위로 · <b class="gold">반짝이는 것</b> 옆에서 ${kbd('act')}`, done: () => bag.bomal + bag.gujaenggi + bag.meyeok > st.startBag },
    { text: '주운 것을 먹어 숨을 채워 보자', hint: () => `<kbd>F</kbd> 보따리를 열고 ↑↓로 고른 뒤 ${kbd('act')} · 음식마다 채워 주는 <b class="gold">체력</b>과 <b class="gold">숨</b>이 다르다`, done: () => st.ate },
    { text: '지도를 펼쳐 보자', hint: () => `${kbd('map')} · 한 번 더 누르면 닫힌다`, done: () => st.mapSeen && !ctx.mapOpen() },
    { text: '바다로 들어가자', hint: () => `${arrows()}미니맵 <b class="gold">★</b> 쪽 물가로 걸어 들어간다`, done: () => WATER(map.at(player.tx, player.ty)) },
    { text: '검은 숨을 빗창으로 물리치자', hint: () => `${kbd('attack')} · 연달아 누르면 3연타`, done: () => st.kills >= 2 },
  ];

  function showGoal() {
    const s = STEPS[st.step];
    goal.innerHTML = `<small>할 일 ${st.step + 1} / ${STEPS.length}</small><b>${s.text}</b><span>${s.hint()}</span><em>튜토리얼을 마쳐야 다른 곳으로 갈 수 있다</em>`;
    goal.classList.remove('hide', 'done', 'in'); void goal.offsetWidth; goal.classList.add('in');
  }
  function nextStep() {
    st.step++; st.waiting = false;
    if (st.step === 6) { // the black breath shows itself for the last lesson
      for (let i = 0; i < 2; i++) { const e = combat.spawn(player.fx + 0.5 + (i ? 2.5 : -2.5), Math.max(1.5, player.fy - 1.5), 'grunt'); e.hp = 2; }
      ctx.toast('물빛이… 검다?', '');
    }
    if (st.step >= STEPS.length) { goal.classList.add('hide'); beginFog(); return; }
    showGoal();
  }
  function caption(lines, ms = 2600) {
    return new Promise((res) => {
      let i = 0, h = 0, over = false;
      const off = skippable(() => { over = true; clearTimeout(h); cap.classList.remove('on'); res('skip'); }, () => !over);
      const next = () => {
        if (over) return;
        if (i >= lines.length) { over = true; off(); cap.classList.remove('on'); setTimeout(res, 600); return; }
        cap.textContent = lines[i++]; cap.classList.remove('on'); void cap.offsetWidth; cap.classList.add('on');
        h = setTimeout(next, ms);
      };
      next();
    });
  }
  (async () => {
    playMusic('tutorial');
    st.startBag = bag.bomal + bag.gujaenggi + bag.meyeok;
    await caption(['조선, 제주목 동쪽 바닷마을 하도. 동지를 앞둔 섣달 아침.', '해녀 순덕 할망은 오늘도 물질에 나선다.'], 2800);
    el.classList.remove('dim'); el.classList.add('play');
    st.stage = 'tutorial';
    nextStep();
  })();

  function beginFog() {
    st.stage = 'fog'; st.t = 0;
    playMusic('fog', { fade: 3 });
    ctx.toast('바다가… 검게 물든다.', '검은 숨이 몰려온다 · 버틸 수 있을 만큼 버티자');
    st.spawnT = 1.2; st.gap = 3.0; st.final = 0;
    combat.st.floorHp = 1; combat.st.noHeal = true; // she is not killed by a blow: the dark takes her when she has nothing left
  }
  function end() {
    if (st.ending) return; st.ending = true;
    goal.classList.add('hide');
    const toDark = () => { el.classList.remove('play'); el.classList.add('dark'); };
    playMusic('prologue', { fade: 2.5 }); // a quiet tune under her last breath and the words after — never silence
    if (ctx.lastBreath) { st.fog = 0.6; ctx.lastBreath(() => { toDark(); after(); }); return; } // a last look at her before the dark
    toDark(); after();
  }
  function after() {
    setTimeout(async () => {
      if (await caption(['숨이 다했다.', '그날, 순덕 할망은 끝내 물 밖으로 나오지 않았다.'], 3000) !== 'skip') await caption(['그리고 며칠이 지났다.'], 2600);
      ctx.finish();
    }, 1800);
  }

  let lastTile = `${player.tx},${player.ty}`, prevEnemies = 0;
  function update(dt) {
    if (st.ending) return;
    const k = `${player.tx},${player.ty}`;
    if (k !== lastTile) { lastTile = k; st.moved++; }
    if (player.run && player.moving) st.ran += dt;
    if (ctx.mapOpen()) st.mapSeen = true;
    const forage = bag.bomal + bag.gujaenggi + bag.meyeok; if (forage < (st.forage ?? 0)) st.ate = true; st.forage = forage;
    const alive = combat.enemies.filter((e) => !e.dying).length;
    if (alive < prevEnemies) st.kills += prevEnemies - alive;
    prevEnemies = alive;
    if (st.stage === 'tutorial' && !st.waiting && STEPS[st.step]?.done()) {
      st.waiting = true; sfx('pick'); goal.classList.add('done');
      setTimeout(nextStep, 700);
    }
    if (st.stage === 'fog') {
      st.t += dt;
      // the haze only thickens a little while she fights; the grey comes at the very end
      if (!st.final) st.fog = Math.min(0.34 + 0.12 * Math.min(1, st.t / 60), st.fog + dt / 10);
      // the black breath comes slowly, then faster and faster, more at once, from every side
      st.spawnT -= dt;
      const alive = combat.enemies.filter((e) => !e.dying).length;
      if (st.spawnT <= 0 && !st.final && alive < 26) {
        st.gap = Math.max(0.28, st.gap * 0.86); st.spawnT = st.gap;
        const n = st.t < 14 ? 1 : st.t < 30 ? 2 : 3;
        for (let k = 0; k < n; k++) {
          st.spawned++;
          const a = Math.random() * Math.PI * 2, r = 3.2 + Math.random() * 2.4;
          const kind = st.t > 22 && Math.random() < 0.22 ? 'brute' : Math.random() < 0.3 ? 'jar' : 'grunt';
          const [ox, oy] = ctx.off ?? [0, 0]; // the village's place on the island
          combat.spawn(Math.max(ox + 1, Math.min(ox + 54, player.fx + 0.5 + Math.cos(a) * r)), Math.max(oy + 1, Math.min(oy + 13, player.fy + 0.5 + Math.sin(a) * r * 0.6)), kind);
        }
      }
      combat.st.breathWait = 0.6; // no catching breath in the fog
      combat.st.breath = Math.max(4, combat.st.breath - dt * 1.2);
      // past a point no one could hold it back: the cold black water seeps in, however well she fights
      if (st.t > 48) { st.seep = (st.seep ?? 0) + dt; if (st.seep > 3.2) { st.seep = 0; if (combat.st.hp > 1) { combat.st.hp -= 1; combat.redraw(); ctx.flash?.(); } } }
      if (!st.final && combat.st.hp <= 1) { st.final = st.t; ctx.toast('숨이… 모자라다.', ''); }
      if (st.final) { st.fog = Math.min(1, st.fog + dt / 2.6); combat.st.inv = 9; if (st.t - st.final > 2.8) { combat.st.floorHp = 0; end(); } }
    }
    const f = st.fog;
    scene.fog.near = base.near + (2.5 - base.near) * f; scene.fog.far = base.far + (13 - base.far) * f;
    scene.fog.color.lerp(new THREE.Color(0xb8bcc2), f);
    ctx.grade.uniforms.uLift.value = 1 - f * 0.7;
  }
  // 설정 → 튜토리얼 건너뛰기: straight to the story
  function skip() { if (st.ending) return; st.ending = true; goal.classList.add('hide'); el.classList.remove('play'); el.classList.add('dark'); playMusic('prologue', { fade: 1 }); setTimeout(() => ctx.finish(), 900); }
  return { update, st, end, skip, fog: beginFog, busy: () => st.ending || st.stage === 'opening' };
}
