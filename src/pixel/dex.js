// 섬 도감 (B): 만난 것들이 한 장씩 채워진다. 아직 못 만난 칸은 '???'.
import { CATALOG, GRADES } from './wardrobe.js';
import { sfx } from './audio.js';
import { FAUNA_DEX } from './fauna.js';

export const DEX = {
  fish: { name: '물고기', items: {
    자리돔: '제주 바다에 떼 지어 사는 작은 돔. 여름 자리물회가 유명하다.',
    고등어: '푸른 등의 회유어. 겨울 제주 바다에서 살이 오른다.',
    쥐치: '입이 작고 껍질이 질긴 물고기. 말려 먹기도 한다.',
    벵에돔: '갯바위 근처에 사는 까만 돔. 낚시꾼들이 아끼는 손맛.',
    옥돔: '붉고 고운 제주의 귀한 생선. 말린 옥돔은 진상품이었다.',
    갈치: '은빛으로 길게 빛나는 물고기. 밤바다에서 불을 밝혀 잡는다.',
    방어: '겨울이 제철인 큰 물고기. 모슬포 앞바다가 유명하다.',
    다금바리: '쉽게 볼 수 없는 귀한 물고기. 제주에서 가장 비싼 생선으로 꼽힌다.',
    붉은바다거북: '멸종위기종. 제주 바다를 오가는 거북. 잡지 않고 놓아준다.',
    상괭이: '멸종위기종. 웃는 얼굴을 닮은 작은 돌고래. 잡지 않고 놓아준다.',
  } },
  beast: { name: '숨탄것', items: FAUNA_DEX },
  foe: { name: '검은 숨', items: {
    grunt: ['잡귀', '검은 숨이 사람 모양으로 엉긴 것. 웅크렸다가 일직선으로 덤벼든다.'],
    jar: ['항아리귀', '깨진 항아리를 뒤집어쓴 잡귀. 멀리서 느린 검은 구슬을 뱉는다. 빗창으로 벨 수 있다.'],
    brute: ['거적귀', '거적을 두른 덩치 큰 잡귀. 팔을 들면 붉은 원 안을 내려찍는다.'],
    bat: ['검은 숨 날개', '굴 천장에 매달려 있다가 떼 지어 내려꽂히는 검은 숨. 박쥐 모양을 흉내 낸다.'],
    snake: ['김녕굴 큰 뱀', '굴을 지키던 금빛 수호신. 검은 숨에 홀려 있었다. 옛 전설 속 큰 뱀.'],
    bird: ['검은 숨의 큰 새', '용머리 해안의 바다새 왕. 정화되자 하얀 바다새로 돌아왔다.'],
    giant: ['오백장군 바위 거인', '설문대할망의 아들이 된 장군 바위. 검은 숨에 깨어 움직였다.'],
    whirl: ['검은 돌개바람', '섭지코지에서 거꾸로 불던 바람. 영등할망의 바람을 삼켰었다.'],
    root: ['검은 숨의 근원', '바다에서 돌아오지 못한 숨들이 엉켜 생긴 그림자. 세 번 모습을 바꾼다.'],
  } },
  people: { name: '사람들', items: {
    okja: ['옥자 삼춘', '할망과 함께 물질하던 해녀. 마을 소식을 제일 먼저 안다.'],
    sang: ['상군 복순', '가장 깊이, 가장 오래 숨을 참는 상군 해녀.'],
    old: ['춘자 할망', '할망의 오랜 물질 동무. 젊은 시절 이야기를 들려준다.'],
    samchon: ['성철 삼춘', '폭낭 아래를 지키는 마을 어른. 동지 팥죽 준비로 바쁘다.'],
    otjip: ['갈옷집 영희 삼춘', '풋감 물을 들인 갈옷을 짓는 옷집 주인.'],
    jangdol: ['장돌뱅이 철수', '숨결이 깃든 무기와 먹을거리를 파는 장사꾼.'],
    jumo: ['주막 주모', '국밥과 투전판을 함께 꾸리는 주막 주인. 판은 결국 판이 이긴다고 한다.'],
    bobu: ['보부상 덕삼', '팔도를 도는 보부상. 귀한 옷과 장신구를 봇짐에 지고 다닌다.'],
    yut: ['윷쟁이 영감', '들녘에 윷판을 벌인 노인. 모가 나오면 서른다섯 배.'],
    moksa: ['목자 만석', '나라에 바칠 말을 기르는 목자. 백마 소문을 알고 있다.'],
  } },
  places: { name: '장소', items: {
    village: ['하도리', '제주목 동쪽 끝의 바닷가 마을. 할망이 살던 곳.'],
    oreum: ['오름 들녘', '억새가 눈을 이고 선 중산간 들판. 목장과 본향당이 있다.'],
    cave: ['불의 신당', '거문오름 용암이 바다까지 흘러간 길. 용암동굴이 이어진다.'],
    haesin: ['해신당', '요왕(용왕)께 뱃길과 물질의 무사를 빌던 바닷가 당.'],
    bonhyang: ['본향당', '마을을 지키는 본향신을 모신 당. 신목에 물색 천을 건다.'],
    deungbul: ['궤네깃당', '김녕 큰 굴의 신 궤네기또를 모신 당. 아홉 돌등이 함께 밝을 때 깨어난다.'],
    ilwe: ['일뤠당', '아이들이 아프지 않고 자라길 비는 당.'],
    lookout: ['오름 정상', '들녘이 한눈에 내려다보이는 곳. 바람의 여신이 지나간다.'],
    memorial: ['동백 숲의 돌무더기', '이름 없는 돌무더기. 아무도 그 까닭을 말하지 않는다.'],
    cliff: ['용머리 해안', '바위가 용의 머리처럼 바다로 뻗은 절벽. 바다의 신당이 있다.'],
    yeongsil: ['영실', '오백장군 바위가 늘어선 한라산 골짜기. 돌의 신당이 있다.'],
    wind: ['섭지코지', '바람이 거꾸로 부는 곶. 바람의 신당이 있다.'],
    final: ['우도', '성산 앞바다 건너의 소 누운 모양 섬. 검은 안개에 덮여 모든 검은 숨이 흘러나오던 곳.'],
    rift: ['이세계', '우도 분화구의 정낭 문 너머, 시간도 공간도 닿지 않는 돌 들판. 검은 숨이 태어난 곳.'],
  } },
};

export function createDex(ctx) {
  const { bag } = ctx;
  bag.dex = bag.dex ?? { fish: {}, foe: {}, people: {}, places: {} };
  for (const k of Object.keys(DEX)) bag.dex[k] = bag.dex[k] ?? {};
  const el = document.createElement('div'); el.id = 'dex'; el.className = 'hide'; document.body.appendChild(el);
  const TABS = [...Object.entries(DEX).map(([id, d]) => [id, d.name]), ['acc', '장신구']];
  let tab = 0, row = 0;
  // 0 = never met ('?'), 1 = seen (black silhouette), 2 = caught / defeated / talked / visited (full colour)
  function seen(cat, id) { if (bag.dex[cat] && !bag.dex[cat][id] && DEX[cat]?.items[id]) bag.dex[cat][id] = 1; }
  function found(cat, id) {
    if (!bag.dex[cat] || bag.dex[cat][id] === 2 || !DEX[cat]?.items[id]) return;
    bag.dex[cat][id] = 2;
    const it = DEX[cat].items[id]; const name = Array.isArray(it) ? it[0] : id;
    ctx.toast(`도감에 실렸다 · ${name}`, 'B로 도감을 본다'); sfx('chime');
  }
  function entries(cat) {
    if (cat === 'acc') return Object.entries(CATALOG.acc).filter(([id]) => id !== 'none').map(([id, it]) => ({ id, cat, ok: ctx.ownsAcc(id), name: it.name, text: `${GRADES[it.grade].name} · ${it.desc}<br>✦ ${it.unique}`, color: GRADES[it.grade].color }));
    return Object.entries(DEX[cat].items).map(([id, it]) => ({ id, cat, ok: bag.dex[cat][id] === 2, seen: bag.dex[cat][id] === 1, name: Array.isArray(it) ? it[0] : id, text: Array.isArray(it) ? it[1] : it }));
  }
  function total() { let a = 0, b = 0; for (const [c] of TABS) { const E = entries(c); a += E.filter((e) => e.ok).length; b += E.length; } return Math.round((a / b) * 100); }
  function draw() {
    const [cat] = TABS[tab]; const E = entries(cat); row = Math.max(0, Math.min(E.length - 1, row));
    const cur = E[row];
    el.innerHTML = `<b>섬 도감</b><div class="pct">채운 만큼 ${total()}%</div><div class="tabs">${TABS.map(([, n], i) => `<span class="${i === tab ? 'on' : ''}">${n}</span>`).join('')}</div>
      <div class="grid">${E.map((e, i) => `<div class="${i === row ? 'on' : ''} ${e.ok ? 'ok' : e.seen ? 'seen' : 'no'} ${e.cat === 'places' ? 'pl' : ''}" ${e.color && e.ok ? `style="border-color:${e.color}"` : ''}>${e.ok || e.seen ? `<img src="${ctx.icon(e.cat, e.id)}">` : '<i>?</i>'}<span>${e.ok ? e.name : e.seen ? '???' : ''}</span></div>`).join('')}</div>
      <div class="detail">${cur ? (cur.ok ? `<b ${cur.color ? `style="color:${cur.color}"` : ''}>${cur.name}</b><p>${cur.text}</p>` : cur.seen ? '<p>본 적은 있다. 그림자만 어렴풋이 기억난다.</p>' : '<p>아직 만나지 못했다.</p>') : ''}</div><small>방향키로 고르기 · Tab 닫기</small>`;
  }
  const open = () => { el.classList.remove('hide'); draw(); };
  const close = () => el.classList.add('hide');
  const isOpen = () => !el.classList.contains('hide');
  function key(code) {
    const n = entries(TABS[tab][0]).length;
    if (code === 'ArrowRight') { tab = (tab + 1) % TABS.length; row = 0; }
    else if (code === 'ArrowLeft') { tab = (tab + TABS.length - 1) % TABS.length; row = 0; }
    else if (code === 'ArrowDown') row = Math.min(n - 1, row + 4);
    else if (code === 'ArrowUp') row = Math.max(0, row - 4);
    else if (code === 'KeyD') row = Math.min(n - 1, row + 1);
    else if (code === 'KeyA') row = Math.max(0, row - 1);
    else if (code === 'Escape' || code === 'KeyB') { close(); return; }
    draw();
  }
  return { seen, found, open, close, isOpen, key, pct: total, atTop: () => row < 4 };
}

// ---------------------------------------------------------------- pictures
// fish: a little pixel portrait per species
const FISHPAL = {
  자리돔: [0x4a5a7a, 0x8a9ab8, 0x2a3048], 고등어: [0x2a6a8a, 0xd8e0e8, 0x1a3a4a], 쥐치: [0x8a7a5a, 0xc8b890, 0x4a3a28], 벵에돔: [0x2a2a30, 0x5a5a64, 0x121216],
  옥돔: [0xd8606a, 0xf4c8c0, 0x8a2a3a], 갈치: [0xd8dce8, 0xffffff, 0x8a90a0], 방어: [0x3a5a7a, 0xf0e8d8, 0xd8c040], 다금바리: [0x6a5a4a, 0xa89878, 0x3a2e24],
  붉은바다거북: [0x8a5a3a, 0xc89060, 0x4a3020], 상괭이: [0x8a96a6, 0xd8dee6, 0x5a6676],
};
export function fishIcon(name) {
  const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d');
  const [b, belly, dk] = (FISHPAL[name] ?? [0x6a7a8a, 0xc8d0d8, 0x3a4a5a]).map((h) => '#' + h.toString(16).padStart(6, '0'));
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  if (name === '붉은바다거북') { for (let y = 6; y < 18; y++) for (let x = 5; x < 19; x++) if (((x - 12) / 7) ** 2 + ((y - 12) / 6) ** 2 < 1) px(x, y, (x + y) % 4 ? b : dk); for (const [x, y] of [[4, 8], [19, 8], [4, 16], [19, 16]]) { px(x, y, belly); px(x, y + 1, belly); } for (let y = 10; y < 14; y++) { px(20, y, belly); px(21, y, belly); } px(21, 11, '#111'); return c.toDataURL(); }
  const eel = name === '갈치', fat = { 상괭이: 5.5, 방어: 5, 다금바리: 5.5, 쥐치: 6, 옥돔: 5, 자리돔: 5.5 }[name] ?? 4.5;
  const x0 = eel ? 1 : 5, x1 = eel ? 23 : 21, cx = (x0 + x1) / 2, rx = (x1 - x0) / 2;
  if (!eel) { // forked tail + dorsal and belly fins
    for (let i = 0; i < 5; i++) { px(x0 - 1 - Math.floor(i / 2), 12 - i, dk); px(x0 - 1 - Math.floor(i / 2), 12 + i, dk); px(x0 - Math.floor(i / 2), 12 - i, b); px(x0 - Math.floor(i / 2), 12 + i, b); }
    for (let x = Math.round(cx - 3); x < cx + 3; x++) px(x, Math.round(12 - fat) - (x < cx ? 1 : 0), dk);
    px(Math.round(cx), Math.round(12 + fat), dk); px(Math.round(cx) + 1, Math.round(12 + fat), dk);
  }
  const hh = eel ? 2.2 : fat;
  for (let y = 2; y < 22; y++) for (let x = 0; x < 24; x++) {
    const dx = (x - cx) / rx, dy = (y - 12) / hh;
    if (dx * dx + dy * dy < 1) px(x, y, y > 12 + hh * 0.25 ? belly : name === '고등어' && (x + 2 * y) % 4 === 0 ? dk : b);
  }
  if (name === '방어') for (let x = x0 + 2; x < x1 - 2; x++) px(x, 12, '#d8c040');
  if (name === '옥돔') { px(x1 - 4, 10, '#fff'); px(x1 - 3, 10, '#fff'); }
  const ex = eel ? x1 - 3 : x1 - 4; px(ex, 11, '#111'); px(ex, 10, '#fff'); px(x1 - 4 + 2, 13, dk);
  if (name !== '상괭이') px(Math.round(cx) + 2, 12, dk); // gill line hint
  return c.toDataURL();
}
