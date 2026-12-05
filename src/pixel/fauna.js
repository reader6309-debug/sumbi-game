// 섬의 숨탄것들: 몬스터가 아닌, 제주에 실제로 사는 짐승·새·물고기들. 다가가면 저마다의 방식으로 반응한다.
//  · 노루 — 숲과 중산간. 풀을 뜯다 사람을 보면 흰 엉덩이를 보이며 껑충껑충 달아난다.
//  · 꿩 — 들판과 밭. 가까이 가면 "꿩!" 하고 푸드득 날아오른다.
//  · 괭이갈매기 — 바닷가 바위에 앉았다가, 하늘을 빙빙 돈다.
//  · 쇠백로 — 얕은 물가에 한 발로 서 있다가 천천히 날아간다.
//  · 동박새 — 동백꽃 꿀을 먹는 작은 초록 새. 겨울 숲에서 떼 지어 옮겨 다닌다.
//  · 흑돼지 — 마을 울타리 안팎에서 땅을 판다.
//  · 남방큰돌고래 — 서쪽·남쪽 바다에서 무리 지어 물 위로 솟는다 (대정 앞바다).
//  · 숭어 — 물가 가까이에서 이따금 뛰어오른다.
//  · 숨빛 — 당과 신목 곁, 깊은 숲에서 밤이면 떠도는 작은 빛. 해치지 않는다.
// 모두 해치지 않는다: 공격이 닿지 않고, 잡거나 팔 수 없다. 처음 보면 도감(동물)에 남는다.
import * as THREE from 'three';
import { Vox, voxMesh } from './voxel.js';
import { T, WATER } from './map.js';

const S = 1 / 16;
const R = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------ models (one tile = 16 voxels)
function noru() {
  const v = new Vox(), C = 0x8a6a48, D = 0x6a4e34, L = 0xb89a78;
  v.ball(0, 8, 0, 3, 3, 5.6, (x, y, z) => (z < -3 && y < 12 ? 0xf4f0e6 : y > 11 ? D : C)); // white rump patch
  for (const [x, z] of [[-2, -4], [1, -4], [-2, 3], [1, 3]]) { v.box(x, 0, z, x + 1, 6, z, D); v.set(x, 0, z, 0x2a1e14); v.set(x + 1, 0, z, 0x2a1e14); }
  for (let i = 0; i < 4; i++) v.box(-1, 9 + i, 4 + i, 0, 10 + i, 5 + i, C); // neck, leaning forward
  v.ball(-0.5, 14, 9, 1.7, 1.7, 2.6, C); v.box(-1, 13, 11, 0, 13, 12, 0x1e1610); // head, black nose
  v.set(-2, 15, 9, 0x0c0a08); v.set(1, 15, 9, 0x0c0a08);
  v.box(-3, 16, 8, -2, 17, 8, L); v.box(1, 16, 8, 2, 17, 8, L); // ears
  v.box(-1, 17, 9, -1, 19, 9, 0x5a4430); v.box(0, 17, 9, 0, 19, 9, 0x5a4430); v.set(-2, 19, 9, 0x5a4430); v.set(1, 19, 9, 0x5a4430); // small winter antlers
  return v;
}
function kkwong() { // 장끼: copper body, blue-green neck, white collar, red face, long barred tail
  const v = new Vox();
  v.ball(0, 4, 0, 1.8, 1.7, 2.8, (x, y, z) => ((x + z) & 1 ? 0xa85a2a : 0x8a4420));
  v.box(-1, 5, 2, 0, 7, 3, 0x1e5a5a); v.box(-1, 5, 2, 0, 5, 3, 0xf4f0e6); // neck, collar
  v.box(-1, 8, 2, 0, 9, 4, 0x1e4a5a); v.set(-1, 8, 4, 0xd8203a); v.set(0, 8, 4, 0xd8203a); v.set(-1, 8, 5, 0xd8c890);
  for (let i = 0; i < 9; i++) v.box(-1 + (i > 6 ? 0 : 0), 5 + Math.round(i * 0.35), -3 - i, 0, 5 + Math.round(i * 0.35), -3 - i, i & 1 ? 0x6a5030 : 0xc8a060);
  v.box(-1, 0, 0, -1, 2, 0, 0x6a5a48); v.box(0, 0, 0, 0, 2, 0, 0x6a5a48);
  return v;
}
function birdParts(body, wing, beak, size = 1, tail = 0x2a2a2e) { // gull-like: a body and two wings to flap
  const b = new Vox(), w = new Vox();
  b.ball(0, 0, 0, 1.6 * size, 1.5 * size, 3 * size, (x, y) => (y > 0.5 * size ? body : 0xffffff));
  b.ball(0, 1.6 * size, 2.6 * size, 1.2 * size, 1.2 * size, 1.4 * size, 0xffffff);
  b.box(0, 1, Math.round(3.8 * size), 0, 1, Math.round(4.8 * size), beak); b.set(0, 1, Math.round(4.8 * size), 0xd8203a);
  b.box(-1, 0, -Math.round(3.4 * size), 1, 0, -Math.round(3 * size), tail);
  b.set(-1, 2, 3, 0x0c0a08); b.set(1, 2, 3, 0x0c0a08);
  for (let i = 0; i < Math.round(7 * size); i++) w.box(i, 0, -2 + Math.floor(i / 3), i, 0, 2 - Math.floor(i / 4), i > 5 * size ? 0x2a2a2e : wing);
  return { b, w };
}
function egret() {
  const v = new Vox(), Wt = 0xf8f8f4;
  v.ball(0, 9, 0, 1.6, 1.8, 3, Wt);
  for (let i = 0; i < 6; i++) v.box(0, 10 + i, 2 + Math.round(Math.sin(i * 0.8) * 1.2), 0, 11 + i, 2 + Math.round(Math.sin(i * 0.8) * 1.2), Wt); // S-neck
  v.ball(0, 17, 2, 1, 1, 1.4, Wt); v.box(0, 17, 4, 0, 17, 7, 0x1e1e22); v.set(0, 18, 3, 0x0c0a08);
  v.box(-1, 0, 0, -1, 8, 0, 0x1e1e22); v.box(1, 0, 0, 1, 8, 0, 0x1e1e22); v.set(-1, 0, 1, 0xd8c040); v.set(1, 0, 1, 0xd8c040); // black legs, yellow feet (쇠백로)
  return v;
}
function dongbak() { // built big and drawn small: olive back, yellow throat, white belly, the white eye ring
  const v = new Vox();
  v.ball(0, 4, 0, 3, 3, 4.2, (x, y, z) => (y > 4.5 ? 0x7a9a2a : z > 1.5 && y > 2.5 ? 0xe8d040 : 0xece8d8));
  v.ball(0, 7, 3, 2.4, 2.4, 2.4, (x, y) => (y > 6 ? 0x8aaa30 : 0xe8d040));
  for (const sx of [-1, 1]) { v.set(sx * 2, 8, 4, 0xffffff); v.set(sx * 2, 7, 4, 0xffffff); v.set(sx * 2, 8, 5, 0xffffff); v.set(sx * 3, 7, 4, 0xffffff); v.set(sx * 2, 7, 5, 0x0c0a08); }
  v.box(0, 7, 5, 0, 7, 7, 0x3a3a3e);
  for (const sx of [-1, 1]) v.box(sx * 3, 4, -2, sx * 3, 6, 2, 0x5a7a22); // wings
  v.box(-1, 4, -6, 1, 5, -4, 0x5a7a22); // tail
  v.box(-1, 0, 0, -1, 1, 0, 0x6a6a72); v.box(1, 0, 0, 1, 1, 0, 0x6a6a72);
  return v;
}
function pig() {
  const v = new Vox(), B = 0x1e1c1e, B2 = 0x2c282c;
  v.ball(0, 5, 0, 3, 3, 4.5, (x, y, z) => ((x + y + z) % 3 ? B : B2));
  v.box(-1, 4, 4, 1, 6, 6, B2); v.box(-1, 4, 7, 1, 5, 7, 0x4a3a3e); v.set(-1, 7, 4, 0x0c0a08); v.set(1, 7, 4, 0x0c0a08);
  v.box(-2, 8, 3, -2, 9, 3, B2); v.box(2, 8, 3, 2, 9, 3, B2);
  for (const [x, z] of [[-2, -3], [1, -3], [-2, 2], [1, 2]]) v.box(x, 0, z, x, 2, z, B);
  v.box(0, 6, -5, 0, 7, -5, B2);
  return v;
}
function dolphin() {
  const v = new Vox(), G = 0x6a7480, Lt = 0xc8ccd0;
  for (let z = -14; z <= 14; z++) { const r = 3.2 * Math.cos((z / 15) * 1.4); if (r < 0.6) continue; v.ball(0, 0, z, r, r * 0.9, 0.7, (x, y) => (y < -0.5 ? Lt : G)); }
  v.box(0, 3, -2, 0, 6, 1, G); v.box(0, 7, -2, 0, 7, -1, G); // dorsal fin
  v.box(-6, 0, -15, 6, 0, -14, G); // flukes
  v.box(0, -1, 15, 0, 0, 17, G); v.set(-2, 1, 10, 0x0c0a08); v.set(2, 1, 10, 0x0c0a08);
  return v;
}
function mullet() { // 숭어: long and silver, a blue-grey back, faint stripes, forked tail
  const v = new Vox();
  v.ball(0, 0, 0, 2, 2.4, 8, (x, y, z) => (y > 1.2 ? 0x5a6a7e : (y + 1) % 2 === 0 && y > -1 ? 0xa8b0b8 : 0xdde2e6));
  for (let i = 0; i < 3; i++) { v.box(0, 0 + i, -9 - i, 0, 1 + i, -9 - i, 0x5a6a7e); v.box(0, -1 - i, -9 - i, 0, -i, -9 - i, 0x5a6a7e); }
  v.box(0, 3, -1, 0, 4, 1, 0x5a6a7e); v.box(0, 3, -4, 0, 3, -3, 0x5a6a7e);
  v.set(-2, 1, 5, 0x0c0a08); v.set(2, 1, 5, 0x0c0a08); v.set(-2, 1, 6, 0xe8d890); v.set(2, 1, 6, 0xe8d890);
  return v; }

// ---- under the sea
function doldom() { // 돌돔: a deep silver body with seven black bands
  const v = new Vox();
  v.ball(0, 0, 0, 2, 5, 6.5, (x, y, z) => ([-5, -3, -1, 1, 3, 5].some((b) => Math.abs(z - b) < 0.6) || z > 5.4 ? 0x24242a : y > 3 ? 0xb8b8b0 : 0xdcdad0));
  for (let i = 0; i < 4; i++) v.box(0, -i, -7 - i, 0, i, -7 - i, 0x24242a);
  for (let z = -4; z <= 3; z++) v.set(0, 5 + (z % 2 === 0 ? 1 : 0), z, 0x24242a);
  v.set(-2, 2, 4, 0xffffff); v.set(2, 2, 4, 0xffffff); v.set(-2, 2, 5, 0x0c0a08); v.set(2, 2, 5, 0x0c0a08); v.box(0, -1, 7, 0, 0, 7, 0x8a8a80);
  return v; } // 돌돔: black bands on silver
function jwichi() { // 쥐치: flat, sandy, a single spine on the head, a tiny pursed mouth
  const v = new Vox();
  v.ball(0, 0, 0, 1.6, 4.6, 6, (x, y, z) => ((x + y * 3 + z) % 5 === 0 ? 0x6a5a3a : y > 2 ? 0x9a8a5a : 0xc8b88a));
  v.box(0, 5, 2, 0, 8, 2, 0x5a4a2a); v.box(0, 3, -6, 0, 4, -2, 0x8a7a4a); v.box(0, -4, -5, 0, -3, -2, 0x8a7a4a);
  for (let i = 0; i < 3; i++) v.box(0, -1 - i, -7 - i, 0, 1 + i, -7 - i, 0x8a7a4a);
  v.box(0, 0, 6, 0, 0, 8, 0xd8b878); v.set(-2, 2, 3, 0x0c0a08); v.set(2, 2, 3, 0x0c0a08);
  return v; } // 쥐치: flat, a spine on top, a tiny mouth
function beng() { // 벵에돔: blue-black, blue eyes
  const v = new Vox();
  v.ball(0, 0, 0, 1.8, 3.8, 6.2, (x, y) => (y > 2 ? 0x161c24 : 0x222a36));
  for (let i = 0; i < 3; i++) v.box(0, -1 - i, -7 - i, 0, 1 + i, -7 - i, 0x161c24);
  v.box(0, 4, -3, 0, 4, 2, 0x161c24); v.set(-2, 1, 4, 0x4a9aca); v.set(2, 1, 4, 0x4a9aca);
  return v; } // 벵에돔
function muneo() { // 문어: a round head, eight curling arms on the rock
  const v = new Vox(), C = 0x9a4a3a, D = 0x7a3428;
  v.ball(0, 5, -1, 3, 3.5, 3.4, (x, y, z) => ((x * 3 + y + z * 5) % 4 === 0 ? D : C)); v.set(-2, 4, 2, 0xe8d8a0); v.set(2, 4, 2, 0xe8d8a0); v.set(-2, 4, 3, 0x0c0a08); v.set(2, 4, 3, 0x0c0a08);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (let i = 0; i < 9; i++) { const r = 2 + i * 0.8, b = a + i * 0.12; v.set(Math.round(Math.cos(b) * r), Math.max(0, 1 - Math.floor(i / 3)), Math.round(Math.sin(b) * r), i % 2 ? C : D); } }
  return v;
}
function turtle() { // 붉은바다거북: a brown-red domed shell, four paddles
  const v = new Vox();
  v.ball(0, 2, 0, 6, 2.6, 7, (x, y, z) => ((Math.abs(x) + Math.abs(z)) % 5 === 0 ? 0x5a3420 : y > 3 ? 0x9a5a2a : 0x7a4422));
  v.ball(0, 1, 0, 5.5, 1.2, 6.5, 0xd8b878);
  v.ball(0, 2, 9, 2, 1.8, 2.4, 0x8a6a4a); v.set(-2, 3, 10, 0x0c0a08); v.set(2, 3, 10, 0x0c0a08);
  for (const sx of [-1, 1]) { v.box(sx * 6, 1, 3, sx * 11, 1, 5, 0x8a6a4a); v.box(sx * 5, 1, -6, sx * 8, 1, -5, 0x8a6a4a); }
  return v;
}
const MODEL = { noru, kkwong, egret, dongbak, pig, dolphin, mullet, doldom, jwichi, beng, muneo, turtle };
export const FAUNA_DEX = {
  noru: ['노루', '한라산 숲과 중산간에 사는 작은 사슴. 놀라면 흰 엉덩이털을 펼치고 달아난다. 한때 사라질 뻔했다가 다시 늘었다.'],
  kkwong: ['꿩', '제주 들판 어디서나 사는 새. 수컷 장끼는 목이 푸르고 꼬리가 길다. 놀라면 "꿩!" 하고 날아오른다.'],
  gull: ['괭이갈매기', '고양이 울음 같은 소리를 내는 바닷새. 노란 부리 끝에 붉고 검은 무늬가 있다.'],
  egret: ['쇠백로', '얕은 물가에서 물고기를 노리는 하얀 새. 부리와 다리는 검고 발만 노랗다.'],
  dongbak: ['동박새', '눈가에 흰 테가 있는 초록 새. 겨울에 동백꽃 꿀을 먹으며 꽃가루를 옮긴다.'],
  pig: ['제주 흑돼지', '털이 검은 제주의 돼지. 집집마다 돌담 안에서 길렀다.'],
  dolphin: ['남방큰돌고래', '제주 바다에만 사는 돌고래 무리. 대정 앞바다에서 자주 보인다. 해치지 않고 바라만 본다.'],
  mullet: ['숭어', '물가 가까이 떼 지어 다니며 물 위로 뛰어오르는 은빛 물고기.'],
  doldom: ['돌돔', '은빛 몸에 검은 띠가 일곱 줄 둘린 물고기. 갯바위 근처 물속을 힘차게 헤엄친다.'],
  muneo: ['문어', '바위틈에 숨어 사는 여덟 다리. 해녀들이 빗창으로 바위를 두드려 찾는다.'],
  moonjelly: ['보름달물해파리', '보름달처럼 둥글고 투명한 해파리. 네 잎 무늬가 비쳐 보인다. 독이 약하다.'],
  sumbit: ['숨빛', '당과 신목 곁, 깊은 숲에서 밤이면 떠도는 작은 빛. 바다에서 돌아온 숨이라고들 한다.'],
};

export function faunaModel(id) {
  if (id === 'moonjelly') { const g = new THREE.Group(); const bell = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8f0f4, emissive: 0x8ab8c8, emissiveIntensity: 0.4, transparent: true, opacity: 0.45, depthWrite: false })); g.add(bell);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), new THREE.MeshBasicMaterial({ color: 0xd8a8c8 })); r.rotation.x = Math.PI / 2; r.position.set(Math.cos(i * 1.57) * 0.1, 0.12, Math.sin(i * 1.57) * 0.1); g.add(r); }
    for (let i = 0; i < 10; i++) { const tt = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.36, 0.008), new THREE.MeshBasicMaterial({ color: 0xe8eef0, transparent: true, opacity: 0.5 })); tt.position.set(Math.cos(i * 0.63) * 0.27, -0.17, Math.sin(i * 0.63) * 0.27); g.add(tt); } return g; }
  if (id === 'gull') { const { b, w } = birdParts(0x9aa0a8, 0x9aa0a8, 0xe8c040); const g = new THREE.Group(); g.add(voxMesh(b, S)); const l = voxMesh(w, S); l.position.x = 0.08; g.add(l); const r = voxMesh(w, S); r.scale.x = -1; r.position.x = -0.08; g.add(r); return g; }
  if (id === 'sumbit') { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9af0e0 }))); return g; }
  const g = new THREE.Group(); g.add(voxMesh(MODEL[id](), S * (SMALL[id] ?? 1))); return g;
}
const SMALL = { dongbak: 0.4, mullet: 0.45, doldom: 0.42, jwichi: 0.4, beng: 0.42 };

export function createFauna(ctx) {
  const { scene, map, player } = ctx;
  const { W, H } = map;
  const surf = (x, z) => map.surface(x, z);
  const metres = (x, y) => map.elev[map.idx(x, y)] * 40;
  const live = [];
  const seen = new Set();
  // shared meshes: one model per kind, cloned (geometry shared)
  const proto = {};
  const make = (k) => (proto[k] ??= faunaModel(k)).clone(true);

  // 숨빛: a little cloud of soft points that follows the gods' places and the deep forest at night
  const NB = 70, bp = new Float32Array(NB * 3), bseed = new Float32Array(NB);
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const g = dot.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(230,255,250,1)'); gr.addColorStop(0.3, 'rgba(140,240,220,0.7)'); gr.addColorStop(1, 'rgba(80,200,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  const bmat = new THREE.PointsMaterial({ size: 0.42, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const motes = new THREE.Points(bgeo, bmat); motes.frustumCulled = false; scene.add(motes);
  const bh = []; for (let i = 0; i < NB; i++) { bseed[i] = Math.random() * 100; bh.push({ x: 0, z: 0, y: 0, a: 0 }); }
  let moteHome = null;
  const holy = [...(ctx.holy ?? [])];

  function biome(x, y) {
    if (!map.inb(x, y) || map.distMask?.[map.idx(x, y)] && !ctx.inVillage) return null;
    const i = map.idx(x, y), t = map.typ[i];
    if (WATER(t)) {
      const dl = map.dLand?.[i] ?? 9;
      if (t === T.SHALLOW && dl <= 2) return 'egret';
      if (dl >= 4 && dl <= 16 && (x < W * 0.42 || y > H * 0.62)) return 'dolphin';
      if (dl >= 1 && dl <= 5) return 'mullet';
      return null;
    }
    const m = metres(x, y), dc = map.dCoast?.[i] ?? 99;
    if (dc <= 3 && (t === T.SAND || t === T.ROCK)) return 'gull';
    if (t === T.YARD) return 'pig';
    if (t === T.FOREST) return m > 120 && Math.random() < 0.55 ? 'noru' : 'dongbak';
    if (t === T.GRASS || t === T.MEADOW || t === T.FIELD) return m > 250 && Math.random() < 0.3 ? 'noru' : 'kkwong';
    if (t === T.ALPINE) return Math.random() < 0.5 ? 'noru' : null;
    return null;
  }
  const CAP = { noru: 5, kkwong: 5, gull: 6, egret: 3, dongbak: 3, pig: 3, dolphin: 1, mullet: 2 };
  const count = (k) => live.reduce((n, c) => n + (c.k === k), 0);

  function spawn(k, x, y) {
    const n = k === 'dolphin' ? 3 + Math.floor(Math.random() * 3) : k === 'dongbak' ? 3 + Math.floor(Math.random() * 3) : k === 'noru' && Math.random() < 0.4 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const g = make(k), c = { k, g, x: x + 0.5 + (j ? R(-1.6, 1.6) : 0), z: y + 0.5 + (j ? R(-1.6, 1.6) : 0), y: 0, h: R(0, 6.28), st: 'idle', t: R(0, 3), vx: 0, vz: 0, ph: Math.random() * 6.28, j };
      if (k === 'gull' && Math.random() < 0.55) { c.st = 'soar'; c.cx = c.x; c.cz = c.z; c.r = R(4, 9); c.y = R(4, 7); }
      if (k === 'dolphin') { c.lead = j === 0; c.st = 'swim'; c.t = R(0, 2) + j * 0.35; }
      if (k === 'mullet') { c.t = R(1, 6); g.visible = false; }
      scene.add(g); live.push(c);
    }
  }

  let spawnT = 0;
  function populate() {
    const px = player.fx, py = player.fy;
    for (let i = live.length - 1; i >= 0; i--) { const c = live[i]; if (Math.hypot(c.x - px, c.z - py) > 52) { scene.remove(c.g); live.splice(i, 1); } }
    if (live.length > 30) return;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * 6.283, r = R(13, 32), x = Math.round(px + Math.cos(a) * r), y = Math.round(py + Math.sin(a) * r);
      const kind = biome(x, y); if (!kind || count(kind) >= CAP[kind]) continue;
      if (kind === 'pig' && Math.random() < 0.5) continue;
      spawn(kind, x, y); break;
    }
  }

  const ang = (dx, dz) => Math.atan2(dx, dz);
  const turn = (c, a, k) => { let d = a - c.h; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; c.h += d * Math.min(1, k); };
  const groundOK = (x, z) => { const tx = Math.floor(x), ty = Math.floor(z); return map.inb(tx, ty) && !WATER(map.at(tx, ty)) && !map.walls.has(`${tx},${ty}`); };
  function noticed(c, name) { if (seen.has(c.k)) return; seen.add(c.k); ctx.onSee?.(c.k, name); }

  function update(dt, t) {
    spawnT -= dt; if (spawnT <= 0) { spawnT = 0.6; populate(); }
    const px = player.fx + 0.5, pz = player.fy + 0.5;
    for (let i = live.length - 1; i >= 0; i--) {
      const c = live[i], g = c.g, d = Math.hypot(c.x - px, c.z - pz);
      c.t -= dt;
      if (d < 9) noticed(c);
      switch (c.k) {
        case 'noru': {
          if (c.st !== 'flee' && d < 6.5) { c.st = 'flee'; c.t = 4; }
          if (c.st === 'flee') { // bounding away: arcs, white rump flashing
            turn(c, ang(c.x - px, c.z - pz), dt * 5); const sp = 7.5;
            const nx = c.x + Math.sin(c.h) * sp * dt, nz = c.z + Math.cos(c.h) * sp * dt; if (groundOK(nx, nz)) { c.x = nx; c.z = nz; } else c.h += 1.2;
            c.ph += dt * 9; c.y = Math.abs(Math.sin(c.ph)) * 0.55; g.rotation.x = -Math.cos(c.ph) * 0.18;
            if (c.t < 0 && d > 14) { c.st = 'idle'; c.y = 0; g.rotation.x = 0; }
          } else { // graze, wander a step, look up
            if (c.t < 0) { c.t = R(2, 5); c.st = Math.random() < 0.5 ? 'walk' : 'idle'; c.goal = c.h + R(-1.5, 1.5); }
            if (c.st === 'walk') { turn(c, c.goal, dt * 2); const nx = c.x + Math.sin(c.h) * 0.9 * dt, nz = c.z + Math.cos(c.h) * 0.9 * dt; if (groundOK(nx, nz)) { c.x = nx; c.z = nz; } }
            g.rotation.x = c.st === 'idle' ? 0.12 + Math.sin(t * 2 + c.ph) * 0.05 : 0;
          }
          break;
        }
        case 'kkwong': {
          if (c.st === 'idle' || c.st === 'walk') {
            if (d < 4) { c.st = 'fly'; c.vy = 5; c.h = ang(c.x - px, c.z - pz) + R(-0.5, 0.5); ctx.sound?.('glide'); ctx.say?.(c); }
            else { if (c.t < 0) { c.t = R(1, 3); c.st = Math.random() < 0.5 ? 'walk' : 'idle'; c.goal = c.h + R(-2, 2); }
              if (c.st === 'walk') { turn(c, c.goal, dt * 3); const nx = c.x + Math.sin(c.h) * 0.8 * dt, nz = c.z + Math.cos(c.h) * 0.8 * dt; if (groundOK(nx, nz)) { c.x = nx; c.z = nz; } }
              g.rotation.x = c.st === 'idle' ? Math.max(0, Math.sin(t * 5 + c.ph)) * 0.5 : 0; }
          } else { c.x += Math.sin(c.h) * 8 * dt; c.z += Math.cos(c.h) * 8 * dt; c.vy -= dt * 2.2; c.y += Math.max(0.6, c.vy) * dt; g.rotation.x = -0.3; if (c.y > 9) { scene.remove(g); live.splice(i, 1); continue; } }
          break;
        }
        case 'gull': {
          const wl = g.children[1], wr = g.children[2];
          if (c.st === 'soar') {
            c.a = (c.a ?? Math.random() * 6.28) + dt * (0.45 + c.j * 0.05);
            c.x = c.cx + Math.cos(c.a) * c.r; c.z = c.cz + Math.sin(c.a) * c.r; c.h = c.a + Math.PI; c.y += (5.5 + Math.sin(t * 0.4 + c.ph) * 1.5 - c.y) * dt;
            const f = Math.sin(t * 7 + c.ph) * (Math.sin(t * 0.7 + c.ph) > 0.2 ? 0.55 : 0.08); // flap a little, then glide
            wl.rotation.z = f; wr.rotation.z = -f; g.rotation.z = 0.25;
          } else {
            wl.rotation.z = -1.3; wr.rotation.z = 1.3;
            if (d < 3.5) { c.st = 'soar'; c.cx = c.x; c.cz = c.z; c.r = R(4, 8); c.a = Math.random() * 6.28; c.y = 0.5; }
          }
          break;
        }
        case 'egret': {
          if (c.st === 'fly') { c.x += Math.sin(c.h) * 4 * dt; c.z += Math.cos(c.h) * 4 * dt; c.y += dt * 1.4; if (c.y > 10) { scene.remove(g); live.splice(i, 1); continue; } }
          else if (d < 5) { c.st = 'fly'; c.h = ang(c.x - px, c.z - pz); }
          else { g.rotation.x = Math.sin(t * 0.6 + c.ph) > 0.85 ? 0.4 : 0; } // now and then, a stab at the water
          break;
        }
        case 'dongbak': { // flit in little hops around their spot, never far
          if (c.t < 0) { c.t = R(0.3, 1.2); c.goal = [c.x + R(-1.2, 1.2), c.z + R(-1.2, 1.2)]; if (d < 3) c.goal = [c.x + (c.x - px) * 0.8, c.z + (c.z - pz) * 0.8]; }
          if (c.goal) { c.x += (c.goal[0] - c.x) * dt * 4; c.z += (c.goal[1] - c.z) * dt * 4; c.h = ang(c.goal[0] - c.x, c.goal[1] - c.z); }
          c.y = 0.9 + Math.abs(Math.sin(t * 9 + c.ph)) * 0.35 + (c.j % 2) * 0.5;
          break;
        }
        case 'pig': {
          if (c.t < 0) { c.t = R(2, 6); c.st = Math.random() < 0.4 ? 'walk' : 'root'; c.goal = c.h + R(-2, 2); }
          if (c.st === 'walk') { turn(c, c.goal, dt * 2); const nx = c.x + Math.sin(c.h) * 0.6 * dt, nz = c.z + Math.cos(c.h) * 0.6 * dt; if (groundOK(nx, nz)) { c.x = nx; c.z = nz; } }
          g.rotation.x = c.st === 'root' ? 0.18 + Math.sin(t * 6 + c.ph) * 0.06 : 0;
          break;
        }
        case 'dolphin': { // the pod swims along the coast and breaks the surface in turn
          c.x += Math.sin(c.h) * 3.2 * dt; c.z += Math.cos(c.h) * 3.2 * dt;
          const tx = Math.floor(c.x + Math.sin(c.h) * 4), tz = Math.floor(c.z + Math.cos(c.h) * 4);
          if (!map.inb(tx, tz) || !WATER(map.at(tx, tz)) || (map.dLand?.[map.idx(tx, tz)] ?? 9) < 3) c.h += dt * 1.6;
          c.ph += dt * 1.25; const s = Math.sin(c.ph + c.j * 0.7);
          c.y = s > 0.55 ? (s - 0.55) * 2.2 - 0.25 : -1.6; g.rotation.x = -Math.cos(c.ph + c.j * 0.7) * 0.5;
          g.visible = c.y > -1;
          if (s > 0.55 && !c.splashed) { c.splashed = true; ctx.splash?.(c.x, c.z); } if (s < 0) c.splashed = false;
          break;
        }
        case 'mullet': {
          if (c.t < 0 && !c.jump) { c.jump = 0.001; g.visible = true; c.h = Math.random() * 6.28; ctx.splash?.(c.x, c.z); }
          if (c.jump) { c.jump += dt; const k = c.jump / 0.7; c.y = Math.sin(Math.min(1, k) * Math.PI) * 1.1 - 0.1; g.rotation.x = (k - 0.5) * 1.6; c.x += Math.sin(c.h) * 2 * dt; c.z += Math.cos(c.h) * 2 * dt;
            if (k >= 1) { ctx.splash?.(c.x, c.z); c.jump = 0; g.visible = false; c.t = R(3, 9); c.x += R(-3, 3); c.z += R(-3, 3); } }
          break;
        }
      }
      const base = (c.k === 'dolphin' || c.k === 'mullet') ? 0 : c.k === 'egret' && WATER(map.at(Math.floor(c.x), Math.floor(c.z))) ? -0.12 : surf(c.x, c.z);
      g.position.set(c.x, base + c.y, c.z); g.rotation.y = c.h;
    }
    // 숨빛: around the nearest holy place within reach, thicker at night and in the deep woods
    const night = ctx.night?.() ?? 0;
    let best = null, bd = 30;
    for (const s of holy) { const dd = Math.hypot(s[0] - px, s[1] - pz); if (dd < bd) { bd = dd; best = s; } }
    const inWood = map.inb(Math.floor(px), Math.floor(pz)) && map.typ[map.idx(Math.floor(px), Math.floor(pz))] === T.FOREST;
    const want = best ? Math.min(1, 0.35 + night * 0.8) * (1 - bd / 30) * 1.6 : inWood ? night * 0.8 : 0;
    bmat.opacity += (Math.min(0.95, want) - bmat.opacity) * Math.min(1, dt * 0.8);
    if (bmat.opacity > 0.01) {
      if (want > 0.05 && best && bd < 26) noticed({ k: 'sumbit' });
      const home = best && bd < 30 ? best : [px, pz];
      if (!moteHome || Math.hypot(moteHome[0] - home[0], moteHome[1] - home[1]) > 6) { moteHome = home; for (const b of bh) { b.x = home[0] + R(-9, 9); b.z = home[1] + R(-9, 9); b.y = R(0.4, 3); } }
      for (let i = 0; i < NB; i++) { const b = bh[i], s = bseed[i];
        const x = b.x + Math.sin(t * 0.3 + s) * 0.8, z = b.z + Math.cos(t * 0.27 + s * 1.3) * 0.8;
        bp[i * 3] = x; bp[i * 3 + 1] = surf(x, z) + b.y + Math.sin(t * 0.8 + s) * 0.35; bp[i * 3 + 2] = z; }
      bgeo.attributes.position.needsUpdate = true;
    }
  }
  function clear() { for (const c of live) scene.remove(c.g); live.length = 0; }
  return { update, clear, live, seen };
}

// 바닷속 숨탄것들: 물에 들어가면 곁에 나타나는 것들 (자리돔 떼는 undersea.js)
export function createSeaLife({ scene, depthAt, onSee }) {
  const list = [];
  const kinds = [['doldom', 3], ['jwichi', 3], ['beng', 2], ['muneo', 1], ['moonjelly', 3]];
  let built = false, turtleT = 0;
  function build(P) {
    for (const [k, n] of kinds) for (let i = 0; i < n; i++) { const g = faunaModel(k); g.visible = false; scene.add(g); list.push({ k, g, ph: Math.random() * 6.28, r: 2.5 + Math.random() * 4, sp: 0.25 + Math.random() * 0.3, off: new THREE.Vector2(Math.random() * 10 - 5, Math.random() * 10 - 5) }); }
    const tg = faunaModel('turtle'); tg.visible = false; scene.add(tg); list.push({ k: 'turtle', g: tg, ph: 0, r: 6, sp: 0.12, rare: true, off: new THREE.Vector2(0, 0) });
    built = true;
  }
  function update(dt, t, on, P, px, py) {
    if (!on) { for (const c of list) c.g.visible = false; turtleT = 0; return; }
    if (!built) build(P);
    turtleT += dt;
    for (const c of list) {
      if (c.rare && turtleT < 14) { c.g.visible = false; continue; } // the turtle only comes if you stay down a while
      c.g.visible = true;
      if (c.k === 'muneo') { // sits on the floor a little way off, arms breathing
        if (!c.home || Math.hypot(c.home[0] - px, c.home[1] - py) > 9) c.home = [px + c.off.x * 0.8, py + c.off.y * 0.8];
        c.g.position.set(c.home[0] + 0.5, depthAt(c.home[0], c.home[1]), c.home[1] + 0.5); c.g.scale.set(1, 1 + Math.sin(t * 1.4 + c.ph) * 0.08, 1);
        if (Math.hypot(c.home[0] - px, c.home[1] - py) < 3) onSee?.(c.k); continue;
      }
      const a = t * c.sp + c.ph, x = P.x + Math.cos(a) * c.r + c.off.x * 0.3, z = P.z + Math.sin(a) * c.r * 0.8 + c.off.y * 0.3;
      const fy = depthAt(x - 0.5, z - 0.5);
      const y = c.k === 'moonjelly' ? Math.min(-0.4, P.y + 1.4 + Math.sin(t * 0.5 + c.ph) * 0.8) : Math.min(-0.3, Math.max(fy + 0.5, P.y + Math.sin(t * 0.7 + c.ph) * 0.6));
      c.g.position.set(x, y, z);
      if (c.k === 'moonjelly') { c.g.scale.y = 1 + Math.sin(t * 2.4 + c.ph) * 0.18; c.g.rotation.y += dt * 0.2; }
      else { c.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * 0.8); c.g.rotation.z = Math.sin(t * (c.k === 'turtle' ? 1.2 : 6) + c.ph) * 0.06; }
      if (Math.hypot(x - P.x, z - P.z) < 4) onSee?.(c.k);
    }
  }
  return { update };
}
