// 옷과 장신구.
//  옷: 꾸미기만 한다 (능력 없음). 지역마다 파는 곳이 다르다 — 마을 갈옷집, 오름 들녘의 보부상.
//  장신구: 일반 · 희귀 · 영웅 · 전설. 저마다 다른 능력과 고유 효과가 있다. 두 개까지 단다.
//  엽전은 보말 · 구쟁기 · 메역 · 검은 조각을 팔아 번다.
import { josa } from './saves.js';

export const SLOTS = [
  { id: 'head', name: '머리' }, { id: 'top', name: '윗옷' }, { id: 'bottom', name: '아래옷' }, { id: 'acc', name: '장신구 1' }, { id: 'acc2', name: '장신구 2' },
];
export const GRADES = { common: { name: '일반', color: '#8a96a6' }, rare: { name: '희귀', color: '#3a7ad8' }, epic: { name: '영웅', color: '#9a4ad8' }, legend: { name: '전설', color: '#e0a020' } };

// shop: where it is sold (village = 갈옷집, peddler = 오름 보부상). price null = cannot be bought.
export const CATALOG = {
  head: {
    gat: { name: '갓', price: 0, set: { head: 'gat' } },
    jeonmo: { name: '전모', price: 0, set: { head: 'jeonmo' } },
    bun: { name: '쪽진 머리와 꽃핀', price: 0, set: { head: 'bun' } },
    braid: { name: '댕기머리', price: 0, set: { head: 'braid' } },
    mulsugeon: { name: '해녀의 물수건', price: 4, shop: 'village', set: { head: 'mulsugeon' } },
    paraengi: { name: '농부의 패랭이', price: 5, shop: 'village', set: { head: 'paraengi' } },
    redgat: { name: '붉은 주립', price: 26, shop: 'peddler', set: { head: 'gat', gatColor: 0x8a1a20 } },
    samo: { name: '관리의 사모', price: 20, shop: 'peddler', set: { head: 'samo' } },
    iksun: { name: '임금의 익선관', price: 45, shop: 'peddler', set: { head: 'iksun' } },
  },
  top: {
    dopo_sky: { name: '하늘빛 도포', price: 0, set: { top: 0x8cc0e0, dopo: true, sash: 0x2a3a6a } },
    jeogori_pink: { name: '분홍 저고리', price: 0, set: { top: 0xd8949c, collar: 0xf4f0e6, jeogori: true, gorum: 0xecc0c4, cuff: 0xf4f0e6, highWaist: true, norigae: true } },
    jeogori: { name: '무명 저고리', price: 0, set: { top: 0xeee8da, collar: 0xf4f0e6, jeogori: true, gorum: 0x2a3a6a } },
    muljeoksam: { name: '해녀의 물적삼', price: 7, shop: 'village', set: { top: 0xdcd6c8, collar: 0xe0dccf } },
    galot: { name: '농부의 갈옷 적삼', price: 8, shop: 'village', set: { top: 0xb06a32, collar: 0x7a4720, jeogori: true, gorum: 0x7a4720 } },
    dongbaek: { name: '동백 저고리', price: 12, shop: 'village', set: { top: 0xf4ecd8, collar: 0x2f6b3c, pat: 'flower', pc: 0xd8203a, jeogori: true, gorum: 0xc8283a, cuff: 0x2f6b3c } },
    dopo_navy: { name: '쪽빛 두루마기', price: 12, shop: 'village', set: { top: 0x2c3e6a, dopo: true, sash: 0xc8ccd8 } },
    dopo_green: { name: '연둣빛 도포', price: 15, shop: 'peddler', set: { top: 0xa8c878, dopo: true, sash: 0x5a3a22 } },
    gwanbok: { name: '탐관오리의 관복', price: 30, shop: 'peddler', set: { top: 0x2a5a4a, dopo: true, sash: 0xd8a040, hyungbae: 0x1a3a6a } },
    gonryong: { name: '임금의 곤룡포', price: 60, shop: 'peddler', set: { top: 0xb8202a, dopo: true, sash: 0xd8a040, dragon: true } },
  },
  bottom: {
    baji: { name: '무명 바지', price: 0, set: { bottom: 0xe8e4da, shoe: 0x1a1a1e, ties: 0x8a8a96 } },
    chima_pink: { name: '연분홍 치마', price: 0, set: { bottom: 0xf4dcd8, shoe: 0xf0d8dc, skirt: true, fullSkirt: true } },
    chima: { name: '무명 치마', price: 0, set: { bottom: 0xeee8da, shoe: 0x1a1a1e, skirt: true } },
    sojungi: { name: '해녀의 물소중이', price: 7, shop: 'village', set: { bottom: 0xf0ece0, shoe: 0xc8b07a } },
    galpants: { name: '농부의 갈옷 바지', price: 6, shop: 'village', set: { bottom: 0x8c5428, shoe: 0xc8b07a, ties: 0x5a3a22 } },
    chima_navy: { name: '쪽빛 치마', price: 6, shop: 'village', set: { bottom: 0x2c3e6a, shoe: 0x1a1a1e, skirt: true } },
    chima_red: { name: '다홍 치마', price: 14, shop: 'peddler', set: { bottom: 0xc8283a, shoe: 0x1a1a1e, skirt: true, fullSkirt: true } },
    baji_silk: { name: '비단 바지', price: 12, shop: 'peddler', set: { bottom: 0x6a5a8a, shoe: 0x1a1a1e, ties: 0xd8a040 } },
  },
  acc: {
    none: { name: '없음', price: 0, set: { acc: [] } },
    // 일반
    hwando: { name: '환도', grade: 'common', price: 0, set: { acc: ['hwando'] }, fx: { atk: 0.1, thirdPlus: 1 }, desc: '공격 +10%', unique: '3연타 마지막 일격의 피해 +1' },
    bundle: { name: '괴나리봇짐', grade: 'common', price: 0, set: { acc: ['bundle'] }, fx: { discount: 0.2 }, desc: '여행자의 봇짐', unique: '보부상 흥정 · 모든 물건 20% 싸게' },
    gyul: { name: '귤 한 알', grade: 'common', price: 3, shop: 'village', set: { acc: ['gyul'] }, fx: { regen: 0.1, gyulHeal: 1 }, desc: '숨 회복 +10%', unique: '체력이 한 칸 이하면 귤을 까 먹고 한 칸 회복 (지역마다 1번)' },
    camellia: { name: '동백꽃', grade: 'common', price: 5, shop: 'village', set: { acc: ['camellia'] }, fx: { run: -0.1, iframe: 0.4 }, desc: '달리기 숨 -10%', unique: '맞은 뒤 무적 시간 +0.4초' },
    bomal: { name: '보말 껍데기 목걸이', grade: 'common', price: 6, shop: 'village', set: { acc: ['bomalneck'] }, fx: { pickR: 1.4, coin: 1 }, desc: '검은 조각을 멀리서도 줍는다', unique: '검은 조각을 주울 때마다 엽전 +1' },
    fan: { name: '합죽선', grade: 'common', price: 4, shop: 'village', set: { acc: ['fan'] }, fx: { reach: 0.25 }, desc: '빗창이 닿는 범위 +25%', unique: '선비의 여유 · 넓게 휘두른다' },
    // 희귀
    shell: { name: '전복 껍데기 호신부', grade: 'rare', price: 18, shop: 'village', set: { acc: ['shell'] }, fx: { def: -0.15, thirdBlock: 1 }, desc: '받는 피해 -15%', unique: '세 번 맞을 때마다 한 번은 껍데기가 막아 낸다' },
    tewak: { name: '테왁', grade: 'rare', price: 10, shop: 'village', set: { acc: ['tewak'] }, fx: { waterBreath: -0.4, dive: 1 }, desc: '물에서 숨 소모 -40%', unique: '자맥질이 1초 길어진다' },
    malchong: { name: '말총 갓끈', grade: 'rare', price: 16, shop: 'peddler', set: { acc: ['malchong'] }, fx: { run: -0.3, speed: 0.1 }, desc: '달리기 숨 -30%', unique: '걸음이 10% 빨라진다' },
    // 영웅
    pearl: { name: '전복 진주 목걸이', grade: 'epic', price: 40, shop: 'peddler', set: { acc: ['pearl'] }, fx: { atk: 0.2, pearlWave: 1 }, desc: '공격 +20%', unique: '3연타 마지막 일격에서 진주빛 파동이 퍼진다' },
    horn: { name: '흑우 뿔 장식', grade: 'epic', price: 35, shop: 'peddler', set: { acc: ['horn'] }, fx: { knock: 1.0, ram: 1 }, desc: '넉백 2배 · 거적귀도 밀어낸다', unique: '달리다 부딪친 잡귀를 들이받아 날려 버린다' },
    // 전설 (팔지 않는다)
    thread: { name: '설문대할망의 실꾸리', grade: 'legend', price: null, set: { acc: ['thread'] }, fx: { breathMax: 25, revive: 1 }, desc: '숨 최대치 +25', unique: '쓰러질 때 한 번, 체력 절반으로 다시 일어난다 (지역마다)' },
    antler: { name: '백록의 흰 뿔', grade: 'legend', price: null, set: { acc: ['antler'] }, fx: { regen: 0.3, heal: 12 }, desc: '숨 회복 +30%', unique: '12초마다 체력 반 칸이 저절로 차오른다' },
    pinwheel: { name: '영등할망의 바람개비', grade: 'legend', price: null, set: { acc: ['pinwheel'] }, fx: { speed: 0.15, windBlade: 1 }, desc: '걸음 +15%', unique: '세 번 휘두를 때마다 바람 칼날이 앞으로 날아간다' },
  },
};
CATALOG.acc2 = CATALOG.acc; // the second accessory slot draws from the same box
export const LEGEND_FROM = { thread: '김녕굴 큰 뱀을 정화하면', antler: '본향당 네 곳을 깨우면', pinwheel: '오름 정상에서 바람을 맞으면' };
export const SHOPS = { village: '갈옷집', peddler: '보부상 봇짐' };

export function startWear(gender) {
  return gender === 'f' ? { head: 'bun', top: 'jeogori_pink', bottom: 'chima_pink', acc: 'none', acc2: 'none' } : { head: 'gat', top: 'dopo_sky', bottom: 'baji', acc: 'hwando', acc2: 'none' };
}
const START_OWNED = ['head:gat', 'head:jeonmo', 'head:bun', 'head:braid', 'top:dopo_sky', 'top:jeogori_pink', 'top:jeogori', 'bottom:baji', 'bottom:chima', 'bottom:chima_pink', 'acc:none', 'acc:hwando', 'acc:bundle'];
export const SELL = [
  { id: 'bomal', name: '보말', price: 1 }, { id: 'meyeok', name: '메역', price: 1 },
  { id: 'gujaenggi', name: '구쟁기', price: 2 }, { id: 'jogak', name: '검은 조각', price: 3 },
];
const BASE = { skin: 0xf0c8a6, hair: 0x2a2020 };

export function lookFrom(wear, gender = 'm') {
  const L = { ...BASE, accent: 0xe0aa3a, acc: [], long: gender === 'f', lashes: gender === 'f' };
  const def = startWear(gender);
  for (const s of ['head', 'top', 'bottom']) Object.assign(L, (CATALOG[s][wear?.[s]] ?? CATALOG[s][def[s]]).set);
  L.acc = [...(CATALOG.acc[wear?.acc]?.set.acc ?? []), ...(wear?.acc2 !== wear?.acc ? CATALOG.acc[wear?.acc2]?.set.acc ?? [] : [])];
  return L;
}
// merge the abilities of the two accessories
export function gearFx(wear) {
  const fx = {};
  for (const id of new Set([wear?.acc, wear?.acc2])) {
    const f = CATALOG.acc[id]?.fx; if (!f) continue;
    for (const [k, v] of Object.entries(f)) fx[k] = (fx[k] ?? 0) + v;
  }
  return fx;
}

// ctx: { $, bag, hud, toast, preview(look), onClose(), gender, onGear() }
export function createWardrobe(ctx, saved) {
  const st = {
    wear: saved.wear && CATALOG.top[saved.wear.top] ? { acc2: 'none', ...saved.wear } : startWear(ctx.gender),
    owned: new Set([...(saved.owned ?? []), ...START_OWNED]),
    mode: null, shop: 'village', tab: 0, row: 0,
  };
  if (ctx.bag.don === undefined) ctx.bag.don = 5;
  const el = document.createElement('div'); el.id = 'closet'; el.className = 'hide'; document.body.appendChild(el);
  const slotKey = (slot) => (slot === 'acc2' ? 'acc' : slot);
  const own = (slot, id) => st.owned.has(`${slotKey(slot)}:${id}`);
  const tabs = () => st.mode === 'shop' ? [...SLOTS.filter((s) => s.id !== 'acc2'), { id: 'sell', name: '팔기' }] : SLOTS;
  const price = (r) => Math.round(r.price * (1 - Math.min(0.5, gearFx(st.wear).discount ?? 0)));
  const rows = () => {
    const tab = tabs()[st.tab];
    if (tab.id === 'sell') return SELL;
    const all = Object.entries(CATALOG[tab.id]).map(([id, it]) => ({ id, ...it }));
    return st.mode === 'shop' ? all.filter((r) => r.price > 0 && r.shop === st.shop) : all.filter((r) => own(tab.id, r.id));
  };
  const gradeTag = (r) => (r.grade ? `<i class="g" style="color:${GRADES[r.grade].color}">${GRADES[r.grade].name}</i>` : '');
  function detail(r) {
    if (!r || !r.grade) return '';
    const g = GRADES[r.grade];
    return `<div class="detail" style="border-color:${g.color}"><b style="color:${g.color}">${g.name} · ${r.name}</b><p>${r.desc}</p><p class="u">✦ ${r.unique}</p>${r.price === null ? `<p class="from">${LEGEND_FROM[r.id] ?? ''} 얻는다</p>` : ''}</div>`;
  }
  function draw() {
    const tab = tabs()[st.tab], R = rows();
    st.row = Math.max(0, Math.min(R.length - 1, st.row));
    const head = `<div class="tabs">${tabs().map((t, i) => `<span class="${i === st.tab ? 'on' : ''}">${t.name}</span>`).join('')}</div>`;
    let body = '';
    if (tab.id === 'sell') {
      body = R.map((r, i) => `<div class="${i === st.row ? 'on' : ''}">${i === st.row ? '▶' : '　'} ${r.name} <em>${ctx.bag[r.id] ?? 0}개</em><span>${r.price} 엽전</span></div>`).join('');
    } else {
      body = R.length ? R.map((r, i) => {
        const worn = st.wear[tab.id] === r.id, have = own(tab.id, r.id);
        const tag = st.mode === 'shop' ? (have ? '<span class="have">보유</span>' : `<span class="${ctx.bag.don >= price(r) ? '' : 'poor'}">${price(r)} 엽전</span>`) : (worn ? '<span class="have">착용 중</span>' : '');
        return `<div class="${i === st.row ? 'on' : ''}">${i === st.row ? '▶' : '　'} ${gradeTag(r)}${r.name}${tag}</div>`;
      }).join('') : '<div class="empty">아직 없다</div>';
    }
    const title = st.mode === 'shop' ? SHOPS[st.shop] : '옷장';
    const help = st.mode === 'shop' ? (tab.id === 'sell' ? '←→ 종류 · ↑↓ 고르기 · E·Enter 팔기 · 꾹 누르고 있으면 계속 판다 · Esc 나가기' : '←→ 종류 · ↑↓ 고르기 · E 사기/팔기 · Esc 나가기') : '↑↓ 고르기 · ←→ 종류 · E 입기 · Tab 닫기';
    const cur = R[st.row];
    el.innerHTML = `<b>${title}</b><div class="don">엽전 <strong>${ctx.bag.don}</strong></div>${head}<div class="list">${body}</div>${tab.id !== 'sell' ? detail(cur) : ''}<small>${help}</small>`;
    const trial = { ...st.wear };
    if (tab.id !== 'sell' && cur) trial[tab.id] = cur.id;
    ctx.preview(lookFrom(trial, ctx.gender));
  }
  function open(mode, shop = 'village') { st.mode = mode; st.shop = shop; st.tab = 0; st.row = 0; el.classList.remove('hide'); el.classList.toggle('shop', mode === 'shop'); draw(); }
  function close() { st.mode = null; el.classList.add('hide'); ctx.preview(lookFrom(st.wear, ctx.gender)); ctx.onClose(); }
  function give(slot, id) { if (own(slot, id)) return false; st.owned.add(`${slotKey(slot)}:${id}`); return true; }
  function key(code, held = false) { // held: E/Enter kept down on the 팔기 tab — sells one after another
    if (!st.mode) return false;
    const n = tabs().length;
    if (code === 'ArrowRight' || code === 'KeyD') { st.tab = (st.tab + 1) % n; st.row = 0; }
    else if (code === 'ArrowLeft' || code === 'KeyA') { st.tab = (st.tab + n - 1) % n; st.row = 0; }
    else if (code === 'ArrowDown' || code === 'KeyS') st.row++;
    else if (code === 'ArrowUp' || code === 'KeyW') st.row = Math.max(0, st.row - 1);
    else if (code === 'Escape' || (code === 'KeyV' && st.mode === 'closet')) { close(); return true; }
    else if (['KeyE', 'Space', 'Enter', 'NumpadEnter', 'KeyZ'].includes(code)) {
      const tab = tabs()[st.tab], r = rows()[st.row];
      if (!r) return true;
      if (tab.id === 'sell') {
        if (!(ctx.bag[r.id] > 0)) { if (!held || !key.empty) ctx.toast(`${josa(r.name, '이가')} 없다.`, held ? '다 팔았다' : ''); key.empty = true; }
        else { key.empty = false; ctx.bag[r.id]--; ctx.bag.don += r.price; ctx.hud(); ctx.toast(`${josa(r.name, '을를')} 팔았다.`, `+${r.price} 엽전${held ? ` · 남은 것 ${ctx.bag[r.id]}개` : ''}`); }
      } else if (st.mode === 'shop') {
        if (own(tab.id, r.id)) ctx.toast('이미 가지고 있다.', 'V 옷장에서 바꿔 달 수 있다.');
        else if (ctx.bag.don < price(r)) ctx.toast('엽전이 모자란다.', '보말이나 검은 조각을 팔아 보자.');
        else { ctx.bag.don -= price(r); st.owned.add(`${slotKey(tab.id)}:${r.id}`); ctx.hud(); ctx.toast(`${josa(r.name, '을를')} 샀다!`, r.grade ? `${GRADES[r.grade].name} 장신구 · V 옷장에서 단다` : 'V 옷장에서 바로 갈아입을 수 있다.'); }
      } else {
        const other = tab.id === 'acc' ? 'acc2' : tab.id === 'acc2' ? 'acc' : null;
        if (other && r.id !== 'none' && st.wear[other] === r.id) st.wear[other] = 'none'; // one item can't be worn twice
        st.wear[tab.id] = r.id;
        ctx.toast(tab.id.startsWith('acc') ? (r.id === 'none' ? '장신구를 뺐다.' : `${josa(r.name, '을를')} 달았다.`) : `${josa(r.name, '으로')} 갈아입었다.`, r.grade ? r.unique : '');
        ctx.onGear?.();
      }
    }
    draw();
    return true;
  }
  return { st, open, close, key, give, isOpen: () => !!st.mode, selling: () => st.mode === 'shop' && tabs()[st.tab]?.id === 'sell', look: () => lookFrom(st.wear, ctx.gender), fx: () => gearFx(st.wear), save: () => ({ wear: st.wear, owned: [...st.owned] }) };
}
