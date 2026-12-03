// 저장: 월드 세 개까지. 각 월드는 이 브라우저의 localStorage에 저장된다.
const KEY = (i) => `sumbi_slot_${i}`;
export const SLOTS = 3;

export function listSlots() {
  const out = [];
  for (let i = 0; i < SLOTS; i++) {
    try { const v = JSON.parse(localStorage.getItem(KEY(i)) || 'null'); out.push(v); } catch (e) { out.push(null); }
  }
  return out;
}
export function readSlot(i) { try { return JSON.parse(localStorage.getItem(KEY(i)) || 'null'); } catch (e) { return null; } }
export function writeSlot(i, slot) {
  try { localStorage.setItem(KEY(i), JSON.stringify({ ...slot, savedAt: Date.now() })); return true; } catch (e) { return false; }
}
export function deleteSlot(i) { try { localStorage.removeItem(KEY(i)); } catch (e) { /* ignore */ } }

// the slot this tab is playing (survives page reloads between areas)
export function activeSlot() { const v = sessionStorage.getItem('sumbi_active'); return v == null ? -1 : +v; }
export function setActiveSlot(i) { if (i < 0) sessionStorage.removeItem('sumbi_active'); else sessionStorage.setItem('sumbi_active', String(i)); }

// Korean particles that follow a name: 이/가, 은/는, 을/를, 아/야, 이랑/랑
export function hasBatchim(word) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return /[lmnr]$/i.test(word); // non-Hangul names: rough guess
  return (c - 0xac00) % 28 !== 0;
}
export function josa(name, pair) {
  const b = hasBatchim(name);
  const last = name.charCodeAt(name.length - 1), rieul = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 === 8;
  const map = { '으로': b && !rieul ? '으로' : '로', '이가': b ? '이' : '가', '은는': b ? '은' : '는', '을를': b ? '을' : '를', '아야': b ? '아' : '야', '이랑': b ? '이랑' : '랑', '이': b ? '이' : '' };
  return name + (map[pair] ?? '');
}
// "{name}", "{name:이가}", "{name:아야}", "{name:이}" (이 for names with a final consonant: 순덕이)
export function fillName(text, name) {
  if (!text || !name) return text;
  return text.replace(/\{name(?::([^}]+))?\}/g, (_, p) => (p ? josa(name, p) : name));
}
