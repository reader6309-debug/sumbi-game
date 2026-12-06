// 추모의 길 — 이야기가 모두 끝난 뒤의 섬에서, 잊지 말아야 할 네 자리.
//  동백 숲의 돌무더기 (제주 4·3) · 연동 · 남원 · 한림 (2026년의 일들)
// 게임 속은 조선의 겨울이라, 이 자리들은 '훗날 이곳에서 끔찍한 일이 벌어질 것만 같은' 예감으로 남는다.
// 표지판 위의 i (누르거나, 표지판 앞에서 E)를 열면, 실제로 일어난 일을 사실대로 적은 안내가 나온다.
// 안내는 2026년 12월까지의 언론 보도와 정부 자료를 바탕으로 정리했다. 피해자와 유족을 생각해 이름은 적지 않는다.
import * as THREE from 'three';
import { toTile } from './jeju.js';
import { WATER } from './map.js';
import { sfx } from './audio.js';

const FOOT = '피해자와 유족을 생각해 이름은 적지 않았습니다. 이 안내는 2026년 12월까지의 언론 보도와 정부 자료를 바탕으로 정리했고, 재판 결과에 따라 달라질 수 있습니다.';
const HELP = '위험할 때 · 112 (경찰) · 여성긴급전화 1366 (24시간)';

export const MEMORIAL_INFO = {
  m43: {
    title: '제주 4·3 (1947 – 1954)',
    lead: '이 섬의 가장 깊은 상처. 이 숲에서 멀지 않은 조천·구좌의 마을들에서도 수많은 사람이 희생되었다.',
    parts: [
      ['무슨 일이 있었나', '1947년 3월 1일 경찰의 발포로 주민 여섯 명이 숨진 일에서 시작해, 1948년 4월 3일의 무장봉기와 이를 진압하는 과정을 거쳐, 한라산 출입 금지가 풀린 1954년 9월 21일까지 7년 7개월 동안 이어졌다. 그 사이 군·경 토벌대와 무장대의 충돌과 진압 과정에서 아이와 노인, 여성을 포함한 수많은 제주 사람이 목숨을 잃었고, 많은 마을이 불에 탔다.'],
      ['얼마나 많은 사람이', '정부의 진상조사보고서(2003)는 인명 피해를 2만 5천에서 3만 명으로 추산했다. 국가가 심사를 거쳐 공식 인정한 희생자는 2026년 8월 기준 1만 5,286명이다. 아직도 행방을 모르는 이들이 있고, 지금도 유해를 찾아 가족에게 돌려보내는 일이 이어지고 있다.'],
      ['진실이 밝혀지기까지', '수십 년 동안 4·3은 입에 올리기조차 어려운 이야기였다. 2000년 4·3특별법이 만들어졌고, 2003년 10월 정부 진상조사보고서가 확정되었다. 같은 달 대통령이 국가 권력의 잘못을 인정하고 유족과 제주도민에게 공식 사과했다. 2021년 특별법이 전부 개정된 뒤 희생자 보상과 재심이 이어져, 억울하게 죄인이 되었던 2천여 명이 다시 무죄를 인정받았다.'],
      ['기억하는 곳', '4월 3일은 국가추념일이다. 제주시 봉개동의 제주4·3평화공원, 조천읍 북촌리의 너븐숭이 4·3기념관에서 희생자를 기릴 수 있다. 붉은 동백꽃은 4·3을 기억하는 꽃이다.'],
    ],
    src: '정부 「제주4·3사건 진상조사보고서」(2003) · 경향신문 · 파이낸셜뉴스 (2026.8) · 법무부 보도자료 (2026.4)',
    help: false,
  },
  yeondong: {
    title: '제주시 연동 교제폭력 살인 사건 (2026년 10월)',
    lead: '도움을 청했던 사람이, 끝내 지켜지지 못했다.',
    parts: [
      ['무슨 일이 있었나', '2026년 10월 12일 새벽 1시 38분께, 제주시 연동의 한 호텔 앞 길거리에서 40대 여성이 헤어진 연인이던 60대 남성에게 흉기에 찔려 숨졌다. 남성은 여성을 억지로 차에 태운 뒤 범행했고, 세 시간여 뒤 경찰에 붙잡혔다.'],
      ['막을 수는 없었나', '피해자는 2025년 10월부터 2026년 5월까지 스토킹·성폭력·교제폭력으로 경찰에 네 차례 신고했다. 네 건 모두 피해자의 뜻에 따라 정식 입건 없이 현장에서 끝나, 접근금지 같은 조치는 내려지지 않았다. 경찰은 9월 16일 긴급신고용 스마트워치를 주었지만, 남성은 범행 때 그 시계를 강제로 떼어 냈다.'],
      ['그 뒤', '경찰은 남성이 범행 전 흉기와 불을 붙일 물질을 준비한 정황 등을 확인하고, 보복살인 등 7개 혐의로 구속 송치했다(10월 28일). 스마트워치 같은 장치만으로는 갑작스러운 공격을 막기 어렵다는 지적과 함께, 교제폭력 피해자를 지키는 제도를 고쳐야 한다는 목소리가 커졌다. 2026년 12월 현재 수사와 재판 절차가 이어지고 있다.'],
    ],
    src: '서울신문 · YTN · 경향신문 · 인사이트 (2026.10)',
    help: true,
  },
  namwon: {
    title: '서귀포시 남원 가정폭력 살인 사건 (2026년 8월)',
    lead: '법원의 접근금지 명령도, 그를 막지 못했다.',
    parts: [
      ['무슨 일이 있었나', '2026년 8월 23일 새벽, 서귀포시 남원읍의 집에서 이혼 소송 중이던 50대 여성이 따로 살던 남편에게 흉기로 살해되었다. 남편은 제주에서 경찰관으로 일하다 그만둔 사람이었다.'],
      ['막을 수는 없었나', '남편은 2025년 8월 아내를 폭행하고 감금한 혐의 등으로 가정폭력 재판을 받고 있었고, 법원의 주거지 접근금지 명령을 받은 상태였다. 범행 뒤 서울에서 가족이 남편의 실종 신고를 했지만, 접근금지 사실은 경찰서 사이에 늦게 전해졌다. 24일 아침 집에 출동한 경찰은 인기척이 없자 돌아갔고, 그날 저녁 다시 찾아가서야 숨진 피해자를 발견했다. 남편은 25일 0시 30분께 경기도 구리에서 붙잡혔다.'],
      ['그 뒤', '검찰은 9월 보복살인과 강도살인 등의 혐의로 남편을 구속기소했고, 남편 측은 10월 첫 재판에서 강도살인 혐의는 부인했다. 실종과 가정폭력을 맡은 부서가 나뉘어 위험 신호를 제때 잇지 못했다는 지적이 나왔다. 2026년 12월 현재 재판이 이어지고 있다.'],
    ],
    src: '연합뉴스 · 세계일보 · 서울신문 · 뉴닉 (2026.8 – 10)',
    help: true,
  },
  hallim: {
    title: '제주 실종 신고 허위 종결 사건 (2026년 5 – 8월)',
    lead: '찾아야 할 사람을, 아무도 찾지 않았다.',
    parts: [
      ['무슨 일이 있었나', '2026년 5월, 제주시 한림읍에서 30대 여성이 사라졌다는 신고가 들어왔다. 제주서부경찰서 실종수사팀의 한 경찰관은 실종자와 연락이 닿았다고 신고자에게 거짓으로 알리고 두 시간 반 만에 사건을 끝냈다. 시스템에는 \'교통사고 사망\'이라고 입력해 기록을 지웠고, 수색은 멈췄다.'],
      ['그 뒤에 일어난 일', '여성은 실종 104일 만인 8월 24일 한림읍에서 숨진 채 발견되었다. 같은 경찰관이 7월에 같은 방식으로 끝낸 60대 남성의 실종 사건에서도, 실종자가 8월 22일 구좌읍에서 숨진 채 발견되었다. 처음 신고 때 남자친구가 찾아낸 CCTV 영상은 받지 않았고, 수사가 다시 시작되었을 때는 주변 방범 카메라 영상 상당수가 이미 지워진 뒤였다.'],
      ['책임과 변화', '경찰관은 업무 부담 때문이었다고 진술했다. 검찰은 9월 공전자기록위작·행사, 직무유기 등의 혐의로 그를 구속기소했고, 그는 10월 첫 재판에서 혐의를 인정했다. 전수 조사에서 그가 허위로 끝내거나 기록을 지운 사례 25건이 더 드러났다(그 실종자들은 무사했다). 경찰청은 실종 사건을 끝낼 때 상급자의 결재를 받게 하는 등 제도를 고치겠다고 밝혔다. 두 사람이 어떻게 숨졌는지는 이 안내에 적지 않았다.'],
    ],
    src: '연합뉴스 · 노컷뉴스 · 한국경제 · 중앙일보 · 더팩트 · 세계일보 (2026.8 – 10)',
    help: true,
  },
};

// where they stand: the real towns (a field nearby, never a house), and the old 동백 숲 cairn for 4·3
const SITES = [
  { id: 'yeondong', name: '연동의 흰 국화', town: '제주시 연동', lat: 33.4887, lon: 126.4930 },
  { id: 'namwon', name: '남원의 흰 국화', town: '서귀포시 남원읍', lat: 33.2793, lon: 126.7196 },
  { id: 'hallim', name: '한림의 흰 국화', town: '제주시 한림읍', lat: 33.4114, lon: 126.2694 },
];

export function createMemorials(ctx) {
  const { scene, map, world, player, camera, bag, VM, voxMesh, E, paintSign } = ctx;
  bag.memorials ??= {};
  const surf = (x, y) => map.surface(x, y);
  const list = [];
  // a clear patch of dry, open land near (x, y): not in a hand-made place, not on a road, not taken
  function settle(x0, y0, r) {
    const ok = (cx, cy) => {
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (!map.inb(x, y)) return false; const i = map.idx(x, y);
        if (WATER(map.typ[i]) || map.distMask?.[i] || map.keep?.[i] || map.road?.[i]) return false;
      }
      return Math.abs(surf(cx + r, cy) - surf(cx - r, cy)) < 0.8 && Math.abs(surf(cx, cy + r) - surf(cx, cy - r)) < 0.8; // not on a steep slope
    };
    const cx = Math.round(x0), cy = Math.round(y0);
    if (ok(cx, cy)) return [cx, cy];
    for (let d = 1; d <= 40; d++) for (let k = 0; k < 8 * d; k++) { const a = (k / (8 * d)) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d); if (ok(x, y)) return [x, y]; }
    return [cx, cy];
  }
  for (const s of SITES) {
    const [tx, ty] = toTile(s.lat, s.lon), [x, y] = settle(tx, ty, 3);
    for (let yy = y - 4; yy <= y + 4; yy++) for (let xx = x - 4; xx <= x + 4; xx++) { if (!map.inb(xx, yy)) continue; const i = map.idx(xx, yy); map.keep[i] = 1; if (map.wallBits) map.wallBits[i] = 0; if (map.solidBits) map.solidBits[i] = 0; }
    list.push({ ...s, x, y, sign: [x + 2, y + 2], g: null, solids: [] });
  }
  if (map.memorial) { const [x, y] = map.memorial; list.unshift({ id: 'm43', name: '동백 숲의 돌무더기', town: '제주 4·3', x, y, sign: [x + 2, y + 2], g: null, solids: [], old: true }); }

  // ---------------------------------------------------------------- what stands there
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x45454e, roughness: 0.95, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2e2f36, roughness: 0.95, flatShading: true });
  const petal = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.7 }), heart = new THREE.MeshStandardMaterial({ color: 0xe8c860, roughness: 0.6 }), leaf = new THREE.MeshStandardMaterial({ color: 0x3a5a32, roughness: 0.9 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.5).multiplyScalar(2) });
  function rock(w, h, d, mat, seed) { const g = new THREE.DodecahedronGeometry(1, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = 0.85 + ((Math.sin(k * 12.9 + seed * 7.1) * 43758.5) % 1 + 1) % 1 * 0.3; p.setXYZ(k, p.getX(k) * w * f, p.getY(k) * h * f, p.getZ(k) * d * f); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
  function chrysanthemum() { // a white 국화: a ring of petals round a gold heart, on a short stem
    const f = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 4), leaf); stem.position.y = 0.17; f.add(stem);
    for (let k = 0; k < 10; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.11), petal); const a = (k / 10) * Math.PI * 2; p.position.set(Math.cos(a) * 0.06, 0.35, Math.sin(a) * 0.06); p.rotation.y = -a + Math.PI / 2; p.rotation.x = 0.35; f.add(p); }
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), heart); h.position.y = 0.36; f.add(h);
    return f;
  }
  function build(m) {
    const G = new THREE.Group(), y0 = surf(m.x + 0.5, m.y + 0.5);
    const solid = (x, y) => { const k = `${x},${y}`; if (!world.solids.has(k)) { world.solids.add(k); m.solids.push(k); } };
    if (!m.old) {
      // a low arc of field stones behind, an upright stone with no words on it, white chrysanthemums laid at its foot, a stone lamp
      for (let k = 0; k < 11; k++) { const a = Math.PI * (1.08 + (k / 10) * 0.84), r = 2.4; const s = rock(0.32, 0.26, 0.28, k % 3 ? stoneMat : darkMat, k + m.x); s.position.set(m.x + 0.5 + Math.cos(a) * r, y0 + 0.18, m.y + 0.5 + Math.sin(a) * r * 0.8); G.add(s); }
      const st = rock(0.34, 0.75, 0.2, darkMat, m.y); st.position.set(m.x + 0.5, y0 + 0.72, m.y + 0.3); G.add(st); solid(m.x, m.y);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.6), stoneMat); base.position.set(m.x + 0.5, y0 + 0.07, m.y + 0.35); base.receiveShadow = true; G.add(base);
      for (let k = 0; k < 9; k++) { const f = chrysanthemum(); const a = (k / 9) * Math.PI - Math.PI, r = 0.45 + (k % 3) * 0.12; f.position.set(m.x + 0.5 + Math.cos(a) * r, y0 + 0.1, m.y + 0.78 + Math.abs(Math.sin(a)) * 0.15); f.rotation.set(-0.2 + (k % 2) * 0.15, k, 0); G.add(f); }
      const lamp = new THREE.Group(); const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 6), stoneMat); lb.position.y = 0.25; lamp.add(lb);
      const lh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.3), stoneMat); lh.position.y = 0.62; lamp.add(lh); const lw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.31), lampGlow); lw.position.y = 0.62; lamp.add(lw);
      const lr = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 4), darkMat); lr.position.y = 0.84; lr.rotation.y = Math.PI / 4; lamp.add(lr);
      lamp.position.set(m.x + 1.7, y0, m.y + 0.6); G.add(lamp); solid(m.x + 1, m.y);
    }
    // the sign: its name, and the i above it
    const [sx, sy] = m.sign, sg = new THREE.Group(); sg.add(voxMesh(VM.signVox(), E, [0, 0, 0]));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), new THREE.MeshStandardMaterial({ map: paintSign(THREE, m.old ? '동백 숲' : m.town.split(' ').pop()), roughness: 0.9 }));
    face.position.set(0, 0.86, 0.07); sg.add(face); sg.position.set(sx + 0.5, surf(sx + 0.5, sy + 0.5), sy + 0.5); G.add(sg); solid(sx, sy);
    G.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(G); m.g = G; m.signY = surf(sx + 0.5, sy + 0.5) + 1.55;
  }

  // ---------------------------------------------------------------- the i over each sign, and the page it opens
  const badges = list.map((m) => { const b = document.createElement('div'); b.className = 'memo-i hide'; b.textContent = 'i'; b.title = '무슨 일이 있었는지 읽기'; b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); open(m.id); }); document.body.appendChild(b); return b; });
  const panel = document.createElement('div'); panel.id = 'memo'; panel.className = 'hide'; document.body.appendChild(panel);
  let openId = null;
  function open(id) {
    const I = MEMORIAL_INFO[id]; if (!I) return;
    openId = id; sfx('blip');
    panel.innerHTML = `<b></b><p class="lead"></p>${I.parts.map(() => '<section><h4></h4><p></p></section>').join('')}<p class="foot"></p>${I.help ? '<p class="help"></p>' : ''}<small class="src"></small><em>E · Esc 닫기 · ↑↓ 넘겨 보기</em>`;
    panel.querySelector('b').textContent = I.title; panel.querySelector('.lead').textContent = I.lead;
    panel.querySelectorAll('section').forEach((s, k) => { s.querySelector('h4').textContent = I.parts[k][0]; s.querySelector('p').textContent = I.parts[k][1]; });
    panel.querySelector('.foot').textContent = FOOT; if (I.help) panel.querySelector('.help').textContent = HELP;
    panel.querySelector('.src').textContent = `출처 · ${I.src}`;
    panel.classList.remove('hide'); panel.scrollTop = 0;
    bag.memoRead = { ...(bag.memoRead ?? {}), [id]: 1 };
  }
  function close() { if (!openId) return; openId = null; panel.classList.add('hide'); sfx('blip'); }
  function key(code) {
    if (['Escape', 'KeyE', 'Enter', 'Space', 'KeyZ'].includes(code)) close();
    else if (code === 'ArrowDown') panel.scrollTop += 60; else if (code === 'ArrowUp') panel.scrollTop -= 60;
  }

  // ---------------------------------------------------------------- 추모: the quiet moment
  let bow = 0, petals = [];
  function remember(m) {
    const lines = [
      ['알 수 없는 이유로, 왠지 여기만 오면 마음이 숙연해진다.', ''],
      ['왠지… 훗날 이곳에서 끔찍한 일이 벌어질 것만 같다.', ''],
    ];
    if (!bag.memoRead?.[m.id]) lines.push(['곁의 표지판 위에 i 표시가 떠 있다. (누르거나, 표지판 앞에서 E)', '']);
    ctx.say('', lines, () => ctx.choose('추모하겠습니까?', ['추모한다', '그냥 지나간다'], (i) => {
      if (i !== 0) { ctx.toast('발걸음을 돌렸다.', ''); return; }
      bag.memorials[m.id] = 1; sfx('chime'); bow = 2.6;
      const dx = m.x + 0.5 - (player.fx + 0.5), dy = m.y + 0.5 - (player.fy + 0.5);
      player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      const red = m.id === 'm43';
      for (let k = 0; k < 46; k++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), new THREE.MeshBasicMaterial({ color: red ? (k % 5 ? 0xc8182a : 0xf2c33a) : (k % 6 ? 0xf6f4ee : 0xe8c860), side: THREE.DoubleSide }));
        p.position.set(m.x + 0.5 + (Math.random() - 0.5) * 5, surf(m.x + 0.5, m.y + 0.5) + 2.2 + Math.random() * 2, m.y + 0.5 + (Math.random() - 0.5) * 4); p.userData.ph = Math.random() * 6; scene.add(p); petals.push(p);
      }
      setTimeout(() => ctx.say('', red
        ? [['고개를 숙였다. 동백꽃 한 송이가 목을 떨구듯 눈 위로 떨어졌다.', ''], ['이 자리를 오래 기억하기로 했다.', '']]
        : [['고개를 숙였다. 흰 국화 위로 눈이 조용히 내려앉는다.', ''], ['여기서 지켜지지 못한 사람을 오래 기억하기로 했다.', '']]), 2400);
      ctx.onRemember?.(m);
    }));
  }

  // ---------------------------------------------------------------- per frame
  let acc = 0; const v3 = new THREE.Vector3();
  function update(dt, t, blocked) {
    // build when near, let go when far
    acc += dt; if (acc > 0.5) { acc = 0; for (const m of list) { const d = Math.hypot(m.x - player.fx, m.y - player.fy); if (!m.g && d < 90) build(m); else if (m.g && d > 130) { scene.remove(m.g); m.g = null; for (const k of m.solids) world.solids.delete(k); m.solids = []; } } }
    // first time you walk up to one: the feeling, and the question
    if (!blocked) for (const m of list) {
      if (m.asked || Math.hypot(m.x + 0.5 - (player.fx + 0.5), m.y + 0.5 - (player.fy + 0.5)) > 2.6) continue;
      m.asked = true; if (!bag.memorials[m.id]) { remember(m); break; }
    }
    // the bow
    if (bow > 0) { bow -= dt; const k = Math.min(1, Math.min(2.6 - bow, bow) / 0.5); if (player.model) player.model.rotation.x = 0.42 * k; if (bow <= 0 && player.model) player.model.rotation.x = 0; }
    for (const p of [...petals]) { const y0 = map.surface(p.position.x, p.position.z) + 0.03; if (p.position.y > y0) { p.position.y -= dt * 0.7; p.position.x += Math.sin(t * 2 + p.userData.ph) * dt * 0.3; p.rotation.x += dt * 3; p.rotation.z += dt * 2; } else if (!p.userData.lay) { p.userData.lay = t; p.rotation.set(-Math.PI / 2, 0, p.userData.ph); } else if (t - p.userData.lay > 40) { scene.remove(p); petals.splice(petals.indexOf(p), 1); } }
    // the i badges follow their signs on screen
    list.forEach((m, i) => {
      const b = badges[i], show = !!m.g && !blocked && !openId && Math.hypot(m.sign[0] - player.fx, m.sign[1] - player.fy) < 14;
      if (!show) { b.classList.add('hide'); return; }
      v3.set(m.sign[0] + 0.5, m.signY + Math.sin(t * 2.2) * 0.06, m.sign[1] + 0.5).project(camera);
      if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) { b.classList.add('hide'); return; }
      b.classList.remove('hide'); b.style.transform = `translate(${(v3.x * 0.5 + 0.5) * innerWidth - 17}px, ${(-v3.y * 0.5 + 0.5) * innerHeight - 17}px)`;
      b.classList.toggle('new', !bag.memoRead?.[m.id]);
    });
  }
  // E: at a sign → its page; at the stone → the question again
  function tryAct(fx, fy) {
    for (const m of list) {
      if (fx === m.sign[0] && fy === m.sign[1]) { open(m.id); return true; }
      if (Math.hypot(player.tx - m.x, player.ty - m.y) < 1.8) { remember(m); return true; }
    }
    return false;
  }
  const done = () => list.filter((m) => bag.memorials[m.id]).length;
  function nearest() { let best = null, bd = 1e9; for (const m of list) { if (bag.memorials[m.id]) continue; const d = Math.hypot(m.x - player.fx, m.y - player.fy); if (d < bd) { bd = d; best = m; } } return best; }
  return { update, tryAct, key, isOpen: () => !!openId, open, close, list, done, total: () => list.length, nearest, icons: () => list.map((m) => ({ x: m.x + 0.5, y: m.y + 0.5, t: bag.memorials[m.id] ? 'mdone' : 'memorial' })) };
}
