// 옷: 옷집에서 돌전으로 사고, 옷장(V)에서 머리·윗옷·아래옷·장신구를 골라 섞어 입는다.
// 돌전은 바다와 들에서 얻은 것(보말, 구쟁기, 메역, 검은 숨 조각)을 옷집에 팔아 번다.

export const SLOTS = [
  { id: 'head', name: '머리' }, { id: 'top', name: '윗옷' }, { id: 'bottom', name: '아래옷' }, { id: 'acc', name: '장신구' },
];
export const CATALOG = {
  head: {
    hair: { name: '맨머리', price: 0, set: { head: 'hair' } },
    scarf: { name: '무명 수건', price: 4, set: { head: 'scarf' } },
    galcap: { name: '갈옷 모자', price: 5, set: { head: 'cap', cap: 0x9a5a2a } },
    hood: { name: '해녀 두건', price: 6, set: { head: 'hood', hood: 0x1e2126 } },
    gyulcap: { name: '감귤 모자', price: 8, set: { head: 'gyulcap' } },
  },
  top: {
    padding: { name: '패딩 점퍼', price: 0, set: { top: 0x2c3f66, collar: 0xe0aa3a } },
    mumyeong: { name: '무명 적삼', price: 6, set: { top: 0xf1ece0, collar: 0xe6dfd0 } },
    wave: { name: '물결무늬 티', price: 7, set: { top: 0x7cc4e0, collar: 0xf4f8fc, pat: 'wave', pc: 0xf4f8fc } },
    galot: { name: '갈옷 적삼', price: 8, set: { top: 0xb06a32, collar: 0x7a4720 } },
    gyulhood: { name: '감귤 후드', price: 9, set: { top: 0xf28a1a, collar: 0xffd27a } },
    rubber: { name: '고무옷 상의', price: 10, set: { top: 0x1e2126, collar: 0x2f8a8a, pat: 'stripe', pc: 0x2f8a8a } },
    dongbaek: { name: '동백 무늬 저고리', price: 12, set: { top: 0xf4ecd8, collar: 0x2f6b3c, pat: 'flower', pc: 0xd8203a } },
  },
  bottom: {
    jeans: { name: '청바지', price: 0, set: { bottom: 0x4a5a78, shoe: 0xf0ece0 } },
    mombbae: { name: '무명 몸뻬', price: 5, set: { bottom: 0xe6dfd0, shoe: 0x6a5a4a } },
    galpants: { name: '갈옷 바지', price: 6, set: { bottom: 0x8c5428, shoe: 0x3a2e26 } },
    rubberpants: { name: '고무옷 하의', price: 7, set: { bottom: 0x1e2126, shoe: 0x1e2126 } },
  },
  acc: {
    none: { name: '없음', price: 0, set: { acc: [] } },
    pack: { name: '배낭', price: 0, set: { acc: ['pack'] } },
    gyul: { name: '귤 한 알', price: 3, set: { acc: ['gyul'] } },
    camellia: { name: '동백꽃 머리핀', price: 5, set: { acc: ['camellia'] } },
    tewak: { name: '테왁', price: 10, set: { acc: ['tewak'] } },
  },
};
export const SELL = [
  { id: 'bomal', name: '보말', price: 1 }, { id: 'meyeok', name: '메역', price: 1 },
  { id: 'gujaenggi', name: '구쟁기', price: 2 }, { id: 'jogak', name: '검은 조각', price: 3 },
];
const BASE = { skin: 0xf0c8a6, hair: 0x3a2a22 };

export function lookFrom(wear, gender = 'm') {
  const L = { ...BASE, accent: 0xe0aa3a, acc: [], long: gender === 'f' };
  for (const s of SLOTS) Object.assign(L, CATALOG[s.id][wear[s.id]]?.set ?? {});
  return L;
}

// ctx: { $, bag, hud, toast, preview(look), onClose() }
export function createWardrobe(ctx, saved) {
  const st = {
    wear: saved.wear ?? { head: 'hair', top: 'padding', bottom: 'jeans', acc: 'pack' },
    owned: new Set(saved.owned ?? ['head:hair', 'top:padding', 'bottom:jeans', 'acc:none', 'acc:pack']),
    mode: null, // 'closet' | 'shop'
    tab: 0, row: 0, trial: null,
  };
  if (ctx.bag.don === undefined) ctx.bag.don = 5;
  const el = document.createElement('div'); el.id = 'closet'; el.className = 'hide'; document.body.appendChild(el);
  const own = (slot, id) => st.owned.has(`${slot}:${id}`);
  const tabs = () => st.mode === 'shop' ? [...SLOTS, { id: 'sell', name: '팔기' }] : SLOTS;
  const rows = () => {
    const tab = tabs()[st.tab];
    if (tab.id === 'sell') return SELL;
    const all = Object.entries(CATALOG[tab.id]).map(([id, it]) => ({ id, ...it }));
    return st.mode === 'shop' ? all.filter((r) => r.price > 0) : all.filter((r) => own(tab.id, r.id));
  };
  function draw() {
    const tab = tabs()[st.tab], R = rows();
    st.row = Math.max(0, Math.min(R.length - 1, st.row));
    const head = `<div class="tabs">${tabs().map((t, i) => `<span class="${i === st.tab ? 'on' : ''}">${t.name}</span>`).join('')}</div>`;
    let body = '';
    if (tab.id === 'sell') {
      body = R.map((r, i) => `<div class="${i === st.row ? 'on' : ''}">${i === st.row ? '▶' : '　'} ${r.name} <em>${ctx.bag[r.id] ?? 0}개</em><span>${r.price} 돌전</span></div>`).join('');
    } else {
      body = R.length ? R.map((r, i) => {
        const worn = st.wear[tab.id] === r.id, have = own(tab.id, r.id);
        const tag = st.mode === 'shop' ? (have ? '<span class="have">보유</span>' : `<span class="${ctx.bag.don >= r.price ? '' : 'poor'}">${r.price} 돌전</span>`) : (worn ? '<span class="have">착용 중</span>' : '');
        return `<div class="${i === st.row ? 'on' : ''}">${i === st.row ? '▶' : '　'} ${r.name}${tag}</div>`;
      }).join('') : '<div class="empty">아직 없다</div>';
    }
    const title = st.mode === 'shop' ? '갈옷집' : '옷장';
    const help = st.mode === 'shop' ? '←→ 종류 · ↑↓ 고르기 · E 사기/팔기 · Esc 나가기' : '←→ 종류 · ↑↓ 고르기 · E 입기 · V 닫기';
    el.innerHTML = `<b>${title}</b><div class="don">돌전 <strong>${ctx.bag.don}</strong></div>${head}<div class="list">${body}</div><small>${help}</small>`;
    // try it on
    const R2 = rows(), cur = R2[st.row];
    const trial = { ...st.wear };
    if (tab.id !== 'sell' && cur) trial[tab.id] = cur.id;
    ctx.preview(lookFrom(trial, ctx.gender));
  }
  function open(mode) { st.mode = mode; st.tab = 0; st.row = 0; el.classList.remove('hide'); el.classList.toggle('shop', mode === 'shop'); draw(); }
  function close() { st.mode = null; el.classList.add('hide'); ctx.preview(lookFrom(st.wear, ctx.gender)); ctx.onClose(); }
  function key(code) {
    if (!st.mode) return false;
    const n = tabs().length;
    if (code === 'ArrowRight' || code === 'KeyD') { st.tab = (st.tab + 1) % n; st.row = 0; }
    else if (code === 'ArrowLeft' || code === 'KeyA') { st.tab = (st.tab + n - 1) % n; st.row = 0; }
    else if (code === 'ArrowDown' || code === 'KeyS') st.row++;
    else if (code === 'ArrowUp' || code === 'KeyW') st.row = Math.max(0, st.row - 1);
    else if (code === 'Escape' || (code === 'KeyV' && st.mode === 'closet')) { close(); return true; }
    else if (['KeyE', 'Space', 'Enter', 'KeyZ'].includes(code)) {
      const tab = tabs()[st.tab], r = rows()[st.row];
      if (!r) return true;
      if (tab.id === 'sell') {
        if (!(ctx.bag[r.id] > 0)) ctx.toast(`${r.name}이(가) 없다.`);
        else { ctx.bag[r.id]--; ctx.bag.don += r.price; ctx.hud(); ctx.toast(`${r.name}을(를) 팔았다.`, `+${r.price} 돌전`); }
      } else if (st.mode === 'shop') {
        if (own(tab.id, r.id)) ctx.toast('이미 가지고 있는 옷이다.', 'V 옷장에서 갈아입을 수 있다.');
        else if (ctx.bag.don < r.price) ctx.toast('돌전이 모자란다.', '보말이나 검은 조각을 팔아 보자.');
        else { ctx.bag.don -= r.price; st.owned.add(`${tab.id}:${r.id}`); ctx.hud(); ctx.toast(`${r.name}을(를) 샀다!`, 'V 옷장에서 바로 갈아입을 수 있다.'); }
      } else {
        st.wear[tab.id] = r.id; ctx.toast(`${r.name}(으)로 갈아입었다.`);
      }
    }
    draw();
    return true;
  }
  return { st, open, close, key, isOpen: () => !!st.mode, look: () => lookFrom(st.wear, ctx.gender), save: () => ({ wear: st.wear, owned: [...st.owned] }) };
}
