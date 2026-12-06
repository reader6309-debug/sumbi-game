// 숨비 — HD-2D pixel edition. Pokémon-style grid movement and dialogue in a pixel-art
// 숨비마을 (하도리) that is lit in 3D: real-time sun and shadows from Jeju's real sun path,
// night lights, a pixel sea, miniature-style depth of field.
import * as THREE from 'three';
import { createIslandLife } from './islandlife.js';
import { createLandmarks } from './landmarks.js';
import { createFauna, faunaModel } from './fauna.js';
import { createTitleSea } from './titlesea.js';
import { createUndersea } from './undersea.js';
import { installSkin, weatherPic, paintSign } from './uiskin.js';
import { PROJ } from './data/coast.js';
installSkin();
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { N8AOPass } from 'n8ao';
import { createSky } from '../game/sky.js';
import { buildMap, buildOreumMap, W, H, T, WATER, shoreRow, setDims } from './map.js';
import { buildWorld, card, tex, SPRITE_TILT, windClock } from './world3d.js';
import * as A from './pixelart.js';
import { buildCharacter, animateVox } from './voxmodels.js';
import { createCombat, FOE_LOOKS, ICONS as SKILL_ICONS } from './combat.js';
import { createWardrobe, lookFrom } from './wardrobe.js';
import { createCinematic } from './cinematic.js';
import { createMapUI } from './mapui.js';
import { createShrines, shrineSites, SHRINE_ICON } from './shrines.js';
import { createIslandShrines } from './shrinepuzzles.js';
import { buildCaveMap, buildCaveWorld } from './cave.js';
import { createBoss } from './boss.js';
import { NEW_AREAS } from './areas.js';
import { createBird, createGiant, createWhirl, createRoot, arenaLock } from './bosses2.js';
import { createRiftWorld, createGate } from './rift.js';
import { createPeaceFx, createOmen } from './peace.js';
import { createMemorials } from './memorials.js';
import { playEnding2 } from './ending2.js';
import * as VM from './voxmodels.js';
import { createIntro, HALMANG } from './intro.js';
import { sfx, unlock, toggleMute, ambience, music, soundAsleep } from './audio.js';
import { createSettings } from './settings.js';
import { clearSkips, setSkipGate, syncSkip } from './skip.js';
import { listSlots, readSlot, writeSlot, activeSlot, setActiveSlot, fillName, josa } from './saves.js';
import { showTitle, prologue } from './title.js';
import { playEnding } from './ending.js';
import { playMusic } from './audio.js';
import { createWeather, applySnow } from './weather.js';
import { createEconomy } from './economy.js';
import { createDex, fishIcon } from './dex.js';
import { CATALOG } from './wardrobe.js';
import { thumb, BADGES } from './thumbs.js';
import { createWisps } from './wisps.js';
import { createQuestLog } from './quests.js';
import { createStats } from './stats.js';
import { createSkillInfo } from './skillinfo.js';
import { voxMat, Vox, voxMesh } from './voxel.js';
import { createCutscene } from './cutscene.js';
import { createStory } from './story.js';
import { buildSkirt } from './skirt.js';
import { applyXray, xrayUniforms } from './xray.js';
import { buildJejuMap } from './jeju.js';
import { createIslandWorld } from './chunkworld.js';

const params = new URLSearchParams(location.search);
const STILL = params.has('still');
const LOGIC = params.has('logic'); // test only: run the game logic at a fixed 60 Hz without drawing
// quest routing between areas (defined early: the first frame runs before the rest of the module)
const LINKS = { village: ['oreum', 'cliff', 'final'], oreum: ['village', 'cave', 'yeongsil'], cave: ['oreum'], cliff: ['village'], yeongsil: ['oreum', 'wind'], wind: ['yeongsil'], final: ['village'] };
const HOP = {}; // next area on the shortest way from → to
for (const from of Object.keys(LINKS)) { HOP[from] = {}; const prev = { [from]: null }, q = [from]; while (q.length) { const a = q.shift(); for (const b of LINKS[a]) if (!(b in prev)) { prev[b] = a; q.push(b); } } for (const to of Object.keys(prev)) { if (to === from) continue; let c = to; while (prev[c] !== from) c = prev[c]; HOP[from][to] = c; } }
const AREA_KO = { village: '바닷가 마을', oreum: '오름 들녘', cave: '김녕굴', cliff: '용머리 해안', yeongsil: '영실', wind: '섭지코지', final: '우도' };
const MAIN_SKILLS = ['bulssi', 'heom', 'dodam', 'yeon'];

// ---------------- renderer
const ECO0 = (() => { try { return localStorage.getItem('sumbi_gfx') !== 'high'; } catch (e) { return true; } })();
// low-power: on a Mac with two graphics chips this keeps the game on the frugal one; the screen buffer needs no stencil
const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, powerPreference: ECO0 ? 'low-power' : 'high-performance', preserveDrawingBuffer: STILL });
// 화질: 보통 (기본 — 노트북이 뜨거워지지 않고 배터리가 오래 가게) / 고화질. 설정 창에서 바꾼다.
//  절전: 화면 한 점에 한 픽셀 · 그림자는 두 프레임에 한 번 · AO 가볍게 · 가만히 서 있으면 초당 30
//  고화질: 레티나 1.5배 · 그림자 매 프레임 · AO 보통 · 언제나 60
let gfxEco = ECO0;
let PR_MAX = Math.min(devicePixelRatio, gfxEco ? 1 : 1.5);
renderer.setPixelRatio(PR_MAX);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = !gfxEco; renderer.info.autoReset = false; // counted per frame (all passes), reset at the top of the loop
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfd6e6, 64, 190); // light haze only: the island should read clearly
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 400);

const sky = createSky(scene);
Object.assign(sky.sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 200 });
const SHADOW_PX = (eco) => (eco ? 1536 : 2048); // the sun's shadow box is ±26 tiles: 2048 is finer than one voxel; 1536 (절전) is still about one
sky.sun.shadow.mapSize.set(SHADOW_PX(ECO0), SHADOW_PX(ECO0));
sky.sun.shadow.bias = -0.0006; sky.sun.shadow.normalBias = 0.02;
sky.sun.shadow.radius = 3;
sky.moon.color.set(0xc4ccdc);

// ---------------- world
// state: a hand-off between areas (sessionStorage), else the active world's last save, else nothing (start page)
const TEST = params.has('map') || params.has('spawn') || STILL || LOGIC || params.has('intro');
const SLOT = activeSlot();
let saved = {};
try { saved = JSON.parse(sessionStorage.getItem('sumbi') || 'null') ?? (SLOT >= 0 ? readSlot(SLOT)?.state ?? {} : {}); } catch (e) { saved = {}; }
const TITLE = !TEST && SLOT < 0;
// from the tutorial's last breath straight into the arrival: keep the screen dark through the page change, so it never looks like a crash
const bootCover = saved.arrived ? (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#000;z-index:60;transition:opacity .8s'; document.body.appendChild(d); document.body.classList.add('cinema'); return d; })() : null;
const HERO = saved.hero ?? { name: '바다', gender: params.get('g') ?? 'f' };
const WORLDNAME = saved.world ?? '숨비';
const ENDING = !TEST && !!saved.ending;
// 섬 하나: 예전의 나뉜 맵(마을·오름 들녘·영실·섭지코지·우도·용머리)은 모두 제주 섬 위의 한 자리다. 굴만 따로.
const LEGACY = !params.get('map') && saved.map && saved.map !== 'jeju' && saved.map !== 'cave' && saved.map !== 'rift' ? saved.map : null; // an old save: put it on the island
if (LEGACY) saved.enter = false;
const MAPNAME = params.get('map') ?? (saved.map === 'cave' || saved.map === 'rift' ? saved.map : 'jeju');
const VILLAGE = MAPNAME === 'village';
const CAVE = MAPNAME === 'cave';
const INTRO = params.has('intro') || (!TEST && !TITLE && !!saved.newGame);
const NEWAREA = NEW_AREAS[MAPNAME];
const ISLAND = MAPNAME === 'jeju'; // the one big island (open world)
const RIFT = MAPNAME === 'rift'; // 이세계: through the 정낭 문 in 우도's crater, after the island is at peace
const ENDING2 = !TEST && !!saved.ending2; // back from the rift: 축하합니다 · credits · the letter
const curse = { on: false }; // 시공의 짓누름: ONLY in the root's last page in 이세계, inside its arena — slower steps, 70% strength
let memo = null, omen = null, udoGate = null, riftGate = null; // 추모의 자리 · 우도의 빛기둥 · 이세계의 문 (both ways) — made further down
// 손으로 만든 곳들을 섬의 실제 자리에 앉힌다: 하도 마을 · 김녕 오름 들녘(신당, 김녕사굴 입구) · 영실(바위 거인) · 신양 바닷가(돌개바람) · 우도(마지막)
const DISTRICT_DEFS = [
  { name: 'village', build: buildMap, lat: 33.5160, lon: 126.8900, anchorLocal: [28, 8], snapCoast: true, base: 0.05 },
  { name: 'oreum', build: buildOreumMap, lat: 33.5150, lon: 126.7580, anchorLocal: [28, 22] },
  { name: 'yeongsil', build: () => NEW_AREAS.yeongsil.build(), lat: 33.3560, lon: 126.4940, anchorLocal: [30, 33] },
  { name: 'wind', build: () => NEW_AREAS.wind.build(), lat: 33.4380, lon: 126.9200, anchorLocal: [45, 21] },
  { name: 'final', build: () => NEW_AREAS.final.build(), lat: 33.5046, lon: 126.9572, anchorLocal: [28, 18], base: 0.4 },
];
const districts = [];
if (ISLAND) for (const d of DISTRICT_DEFS) { // build each small place with its own builder (at its own small size) and keep what it puts in the scene
  setDims(56, 44);
  const local = d.build(); local.W = 56; local.H = 44;
  // up in the hills (영실) the stream is frozen solid: ice you walk across at ground level — drawn and walked as ground, never a hole
  if (d.name === 'yeongsil') for (let y = 0; y < 44; y++) for (let x = 0; x < 56; x++) if (WATER(local.at(x, y))) local.set(x, y, T.ICE);
  for (const site of shrineSites(d.name)) if (site.clear) { const [x0, y0, x1, y1] = site.clear; local.objects = local.objects.filter((o) => o.kind === 'sign' || !(o.x >= x0 && o.x < x1 + 1 && o.y >= y0 && o.y < y1 + 1)); }
  const before = new Set(scene.children);
  const lw = buildWorld(scene, local, sky);
  districts.push({ ...d, local, lworld: lw, added: scene.children.filter((c) => !before.has(c)) });
}
const map = ISLAND ? buildJejuMap({ districts }) : VILLAGE ? buildMap() : CAVE ? buildCaveMap() : NEWAREA ? NEWAREA.build() : buildOreumMap();
for (const site of shrineSites(MAPNAME)) if (site.clear) { // keep shrine grounds open
  const [x0, y0, x1, y1] = site.clear;
  map.objects = map.objects.filter((o) => o.kind === 'sign' || !(o.x >= x0 && o.x < x1 + 1 && o.y >= y0 && o.y < y1 + 1));
}
function placeDistricts() { // move each place's 3D pieces to where it now sits on the island
  for (const d of map.districts) {
    const src = districts[d.k], lw = src.lworld;
    for (const c of src.added) {
      const big = c.geometry?.parameters?.width >= 200;
      if (c === lw.ground || (c === lw.water && d.base < 1) || c === lw.hill || big) { scene.remove(c); continue; } // high places keep their own water (streams up the mountain)
      if (c === lw.water) world.anims.push((t) => lw.water.userData.update?.(t));
      c.position.x += d.ox; c.position.z += d.oy; c.position.y += d.base;
      if (c.isLight && c.target) { c.target.position.x += d.ox; c.target.position.z += d.oy; }
    }
    for (const k of lw.solids) { const [x, y] = k.split(',').map(Number); world.solids.add(`${x + d.ox},${y + d.oy}`); }
    for (const h of lw.horses) { h.tx += d.ox; h.ty += d.oy; world.horses.push(h); }
    world.anims.push(...lw.anims); world.lights.push(...lw.lights);
    if (lw.mats?.paper) world.matsList.push(lw.mats);
    // the place's yards, objects, zones and its way into the cave, now in island coordinates
    const L = src.local, mv = (o) => ({ ...o, x: o.x + d.ox, y: o.y + d.oy });
    for (const y of L.yards ?? []) map.yards.push({ ...mv(y), gate: y.gate && mv(y.gate), door: y.door && mv(y.door), district: d.name });
    for (const o of L.objects ?? []) map.objects.push({ ...mv(o), district: d.name });
    const Z = {}; for (const [k, z] of Object.entries(L.zones ?? {})) Z[k] = Array.isArray(z) ? (typeof z[0] === 'number' ? [z[0] + d.ox, z[1] + d.oy] : z.map(([x, y]) => [x + d.ox, y + d.oy])) : { ...z, ...(z.x != null ? { x: z.x + d.ox, y: z.y + d.oy } : {}), ...(z.x0 != null ? { x0: z.x0 + d.ox, x1: z.x1 + d.ox, y0: z.y0 + d.oy, y1: z.y1 + d.oy } : {}), ...(z.door ? { door: z.door.map(([x, y]) => [x + d.ox, y + d.oy]) } : {}) };
    d.zones = Z;
    if (Z.gale) map.zones.gale = Z.gale;
    if (Z.galeRocks) map.zones.galeRocks = Z.galeRocks;
    for (const e of L.exits ?? []) if (e.to === 'cave') map.exits.push({ ...e, tiles: (e.tiles ?? Array.from({ length: e.x1 - e.x0 + 1 }, (_, i) => [e.x0 + i, e.y])).map(([x, y]) => [x + d.ox, y + d.oy]), label: '김녕사굴' });
    const spots = L.enemySpots ?? (d.name === 'oreum' ? [[16, 18], [21, 8], [13, 20], [44, 36], [49, 10], [22, 31], [36, 38]] : []);
    for (const [x, y] of spots) map.enemySpots.push([x + d.ox, y + d.oy]);
    if (L.lookout) map.lookout = [L.lookout[0] + d.ox, L.lookout[1] + d.oy];
    if (L.memorial) map.memorial = [L.memorial[0] + d.ox, L.memorial[1] + d.oy];
  }
}
// where a hand-made place sits on the island (offsets), or nothing on the old small maps
const DIST = (name) => (ISLAND ? map.districts.find((d) => d.name === name) : null);
const VD = DIST('village'), OD = DIST('oreum');
const vx = (x) => x + (VD?.ox ?? 0), vy = (y) => y + (VD?.oy ?? 0); // village-local → world
const HAS_VILLAGE = VILLAGE || ISLAND;
function legacySpawn() { // where an old small-map save stands now on the island
  if (!ISLAND || !LEGACY) return null;
  const D = DIST(LEGACY);
  return D && saved.spawn ? [saved.spawn[0] + D.ox, saved.spawn[1] + D.oy] : [vx(17), vy(22)];
}
const world = ISLAND ? createIslandWorld(scene, map, sky, { snow: applySnow, eco: ECO0 }) : buildWorld(scene, map, sky);
if (ISLAND) { map.enemySpots = []; map.zones = {}; placeDistricts(); }
if (ISLAND) { scene.fog.near = 70; scene.fog.far = 260; camera.far = 700; camera.updateProjectionMatrix(); }
if (!map.cave) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.at(x, y) === T.CWALL) world.solids.add(`${x},${y}`); // 갈라진 땅
const caveFx = CAVE ? buildCaveWorld(scene, map, world) : null;
const riftFx = RIFT ? createRiftWorld({ scene, renderer, camera, world, sky, bake: params.has('bake') ? +params.get('bake') : 1024 }) : null; // 이세계: the baked nebula, the stone field, the blue world
// weather by region (Jeju in winter)
const weather = createWeather(scene, INTRO ? 'sea' : CAVE ? 'cave' : VILLAGE || ISLAND ? 'village' : NEWAREA ? MAPNAME : 'oreum');
const skirt = ISLAND || RIFT ? null : buildSkirt(scene, map); if (skirt) applySnow(skirt.material, 'ground');
applySnow(voxMat); applyXray(voxMat); if (!ISLAND) applySnow(world.ground.material, 'ground'); if (world.hill) applySnow(world.hill.material, 'ground');
let lantern = null;
if (CAVE) { // underground: no sun; the player carries a small warm lantern
  sky.sun.castShadow = false; sky.dome.visible = false;
  scene.fog.color.set(0x07070b); scene.fog.near = 16; scene.fog.far = 40;
  scene.background = new THREE.Color(0x050407);
}

// ---------------- characters (one shared body; outfits are palette + headgear)
const LOOKS = { // 조선 후기 제주: 흰 물옷의 해녀, 갈옷 입은 농부, 무명 저고리의 할망
  okja: { skin: 0xc38c69, hair: 0x1e2126, top: 0xdcd6c8, bottom: 0xdcd6c8, shoe: 0xb98262, accent: 0xe0dccf, head: 'mulsugeon', acc: ['tewak'] },
  sang: { skin: 0xcf9a74, hair: 0x22304a, top: 0xdcd6c8, bottom: 0xdcd6c8, shoe: 0xcf9a74, accent: 0x9a3542, head: 'mulsugeon', acc: ['tewak', 'bitchang'] },
  old: { skin: 0xb98262, hair: 0xd8d4cc, top: 0xeee8da, bottom: 0xe6dfd0, shoe: 0xc8b07a, accent: 0xf1ece0, head: 'scarf', jeogori: true, gorum: 0x6a4a3a, skirt: true, acc: ['camellia'] },
  otjip: { skin: 0xc89070, hair: 0x3a3030, top: 0xb06a32, bottom: 0x8c5428, shoe: 0xc8b07a, accent: 0x7a4720, head: 'scarf', jeogori: true, gorum: 0x7a4720, skirt: true, acc: ['cloth'] },
  bobu: { skin: 0xc08a64, hair: 0x2a2420, top: 0x8a7a5a, bottom: 0x6a5a42, shoe: 0xc8b07a, accent: 0x5a3a22, head: 'paraengi', jeogori: true, gorum: 0x5a3a22, ties: 0x5a3a22, acc: ['bundle'] },
  yut: { skin: 0xb98262, hair: 0xd8d4cc, top: 0x6a6a7a, bottom: 0x8a8a96, shoe: 0xc8b07a, head: 'gat', jeogori: true, gorum: 0x3a3a4a, ties: 0x3a3a4a, acc: ['fan'] },
  moksa: { skin: 0xb07a58, hair: 0x2a2420, top: 0x8c5428, bottom: 0x8c5428, shoe: 0xc8b07a, head: 'paraengi', jeogori: true, gorum: 0x5a3a22, ties: 0x5a3a22, acc: [] },
  jangdol: { skin: 0xc8906a, hair: 0x2a2420, top: 0x5a6a8a, bottom: 0xe8e4da, shoe: 0xc8b07a, head: 'paraengi', jeogori: true, gorum: 0xc8283a, ties: 0x5a3a22, acc: ['bundle'] },
  jumo: { skin: 0xd8a07a, hair: 0x1e1a1c, top: 0xe8d8b8, bottom: 0x6a3a4a, shoe: 0x1a1a1e, head: 'bun', jeogori: true, gorum: 0x8a2a3a, skirt: true, lashes: true, acc: [] },
  samchon: { skin: 0xc6906a, hair: 0x2a2420, top: 0xa9632f, bottom: 0x8c5428, shoe: 0xc8b07a, accent: 0x3c4a5d, head: 'paraengi', jeogori: true, gorum: 0x5a3a22, ties: 0x5a3a22, acc: ['carrot'] },
};
class Actor {
  constructor(look, tx, ty, dir = 'down') {
    this.group = new THREE.Group();
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }));
    blob.position.y = 0.015; this.group.add(blob);
    this.setLook(look);
    scene.add(this.group);
    this.tx = tx; this.ty = ty; this.fx = tx; this.fy = ty; this.dir = dir; this.moving = 0; this.yaw = DIRYAW[dir];
    this.place();
  }
  setLook(look) { if (this.model) this.group.remove(this.model); this.model = buildCharacter(look); this.model.scale.setScalar(1.3); this.group.add(this.model); }
  place() {
    const x0 = Math.floor(this.fx), y0 = Math.floor(this.fy), x1 = Math.ceil(this.fx), y1 = Math.ceil(this.fy);
    const tt = Math.max(this.fx - x0, this.fy - y0);
    let h = map.surface ? map.surface(this.fx + 0.5, this.fy + 0.5) : 0;
    if (WATER(map.at(Math.round(this.fx), Math.round(this.fy)))) h = (map.open ? map.surface(this.fx + 0.5, this.fy + 0.5) : 0) - 0.42;
    if (this === player && sea?.active()) h = sea.depthAt(this.fx, this.fy);
    this.group.position.set(this.fx + 0.5, h, this.fy + 0.5);
  }
  frame() {}
  update(dt, t, talk = 0) {
    const want = this.yawWant != null && this.yawDir === this.dir ? this.yawWant : DIRYAW[this.dir]; // a scripted turn (dir changed elsewhere) wins
    let d = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += d * Math.min(1, dt * 16);
    this.model.rotation.y = this.yaw;
    // never walk in place: if nothing has actually moved for a moment, stand still (cutscenes, pushing against walls, held flags)
    const gp = this.group.position, lp = this._lp ??= gp.clone();
    if (Math.hypot(gp.x - lp.x, gp.z - lp.z) > 0.002) { this._still = 0; lp.copy(gp); } else this._still = (this._still ?? 0) + dt;
    animateVox(this.model.userData.rig, dt, t, !!this.moving && this._still < 0.12, !!this.run, talk);
  }
}
const DIRYAW = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
const player = INTRO ? new Actor(HALMANG, vx(26), vy(12), 'up') : ENDING ? new Actor(lookFrom(saved.wear ?? { head: 'hair', top: 'padding', bottom: 'jeans', acc: 'pack' }, HERO.gender), vx(26), vy(9), 'up') : new Actor(lookFrom(saved.wear ?? { head: 'hair', top: 'padding', bottom: 'jeans', acc: 'pack' }, HERO.gender), ...(params.get('spawn')?.split(',').map(Number) ?? legacySpawn() ?? saved.spawn ?? (ISLAND ? [vx(17), vy(22)] : [25, 22])), params.get('dir') ?? saved.dir ?? 'down');
if (CAVE) { lantern = new THREE.PointLight(0xffc08a, 9, 14, 1.3); lantern.position.set(0.3, 1.25, 0.2); player.group.add(lantern); }
const bs = shoreRow(20);
const OREUM_NPCS = (ox = 0, oy = 0) => [{ id: 'bobu', name: '보부상 덕삼', actor: new Actor(LOOKS.bobu, 30 + ox, 14 + oy, 'down') }, { id: 'yut', name: '윷쟁이 영감', actor: new Actor(LOOKS.yut, 33 + ox, 15 + oy, 'left') }, { id: 'moksa', name: '목자 만석', actor: new Actor(LOOKS.moksa, 11 + ox, 23 + oy, 'down') }];
const VILLAGE_NPCS = () => [
  { id: 'jangdol', name: '장돌뱅이 철수', actor: new Actor(LOOKS.jangdol, vx(14), vy(21), 'down') },
  { id: 'jumo', name: '주막 주모', actor: new Actor(LOOKS.jumo, vx(31), vy(21), 'down') },
  { id: 'okja', name: '옥자 삼춘', actor: new Actor(LOOKS.okja, vx(22), vy(bs + 2), 'left') },
  { id: 'sang', name: '상군 복순', actor: new Actor(LOOKS.sang, vx(19), vy(bs + 1), 'right') },
  { id: 'old', name: '춘자 할망', actor: new Actor(LOOKS.old, vx(20), vy(bs + 3), 'up') },
  { id: 'samchon', name: '성철 삼춘', actor: new Actor(LOOKS.samchon, vx(25), vy(20), 'down') },
  { id: 'otjip', name: '갈옷집 영희 삼춘', actor: new Actor(LOOKS.otjip, vx(35), vy(18), 'down') },
];
const npcs = CAVE || INTRO ? [] : ISLAND ? [...VILLAGE_NPCS(), ...OREUM_NPCS(OD.ox, OD.oy)] : VILLAGE ? VILLAGE_NPCS() : NEWAREA ? [] : OREUM_NPCS();

// ---------------- collectibles & things to look at
function shellImg(kind) {
  const img = new A.Img(10, 8);
  if (kind === 'bomal') A.shadeBlob(img, (x, y) => (x - 4.5) ** 2 / 16 + (y - 4.5) ** 2 / 9 < 1, [0x2e2622, 0x4a3c34, 0x6a5a4c, 0x8a7a68].map(A.hex), A.hex(0x1a1410), { round: 2 });
  else if (kind === 'gujaenggi') { A.shadeBlob(img, (x, y) => (x - 4.5) ** 2 / 18 + (y - 4) ** 2 / 12 < 1, [0x5a4a36, 0x7a6448, 0x9a8460, 0xc0a87c].map(A.hex), A.hex(0x2a2016), { round: 2 }); for (const x of [1, 4, 7]) img.set(x, 0, A.hex(0x7a6448)); }
  else for (let x = 0; x < 10; x++) for (let y = 2; y < 6; y++) if (Math.abs(y - 4 - Math.sin(x * 0.9)) < 1.2) img.set(x, y, A.hex(x % 3 ? 0x5a4a1e : 0x7a6a2a));
  return img;
}
const items = [];
const glintTex = (() => { // a little four-point sparkle so shells on the rocks catch the eye
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(255,250,220,1)'); grd.addColorStop(0.25, 'rgba(255,230,160,.55)'); grd.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,240,.95)'; g.fillRect(15, 2, 2, 28); g.fillRect(2, 15, 28, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
if (HAS_VILLAGE) {
  let n = 0;
  for (let lx = 2; lx < 54 && n < 18; lx++) {
    const x = vx(lx), y = vy(shoreRow(lx) + (lx % 3));
    const t = map.at(x, y);
    if ((t !== T.ROCK && t !== T.SAND) || map.walls.has(`${x},${y}`) || world.solids.has(`${x},${y}`) || (lx % 2)) continue;
    if (Math.abs(lx - 20) < 3) continue;
    const kind = t === T.SAND ? 'meyeok' : (lx % 4 ? 'bomal' : 'gujaenggi');
    const m = card(shellImg(kind), { shadow: false }); m.position.set(x + 0.5, 0.01, y + 0.5); m.rotation.x = -Math.PI / 2; scene.add(m);
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: glintTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glint.position.set(x + 0.5, 0.55, y + 0.5); glint.rotation.x = SPRITE_TILT; scene.add(glint);
    items.push({ x, y, kind, mesh: m, glint, ph: x * 1.7 }); n++;
  }
}
const sumImgs = [0, 1, 2, 3].map((k) => tex(A.sumgyeol(k * 1.6)));
const sum = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({ map: sumImgs[0], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sum.position.set(vx(18.5), 0.9 + (VD?.base ?? 0), vy(bs + 0.4)); sum.rotation.x = SPRITE_TILT; if (HAS_VILLAGE) scene.add(sum);
const sumLight = new THREE.PointLight(0x9ff4e6, 1.5, 4, 2); sumLight.position.copy(sum.position); scene.add(sumLight);
let sumTaken = !HAS_VILLAGE || !!saved.sum1;
if (sumTaken) sumLight.intensity = 0;

const sundeok = map.yards.find((y) => y.id === 'sundeok');
const bag = { bomal: 0, gujaenggi: 0, meyeok: 0, sum: 0, ...(saved.bag ?? {}) };
for (const k of ['bomal', 'gujaenggi', 'meyeok', 'sum', 'don', 'jogak']) if (k in bag && !Number.isFinite(bag[k])) bag[k] = 0; // repair old saves (undefined / null)
const NAME = { bomal: '보말', gujaenggi: '구쟁기', meyeok: '메역' };

// ---------------- dialogue (Jeju speech + 표준어 gloss; flagged for native review)
const talked = saved.talked ?? {};
const SCRIPT = {
  jangdol: () => [['장 구경 허고 가! 숨결이 깃들었다는 무기에 갑옷, 귤에 떡에 전복죽까지 다 있수다.', '장 구경하고 가! 숨결이 깃들었다는 무기에 갑옷, 귤이랑 떡, 전복죽까지 다 있어요.']],
  jumo: () => [['어서 옵서. 국밥도 있고… 저 안쪽 투전판도 있수다.', '어서 오세요. 국밥도 있고… 저 안쪽에 투전판도 있어요.'], ['딸 때도 있주만, 판은 결국 판이 이기는 법이우다.', '딸 때도 있지만, 판은 결국 판이 이기는 법이에요.']],
  yut: () => [['윷 한판 허여? 모 나오믄 서른다섯 배여.', '윷 한판 할래? 모가 나오면 서른다섯 배야.']],
  moksa: () => [['말 한 필 데려가 보라. 어떤 놈이 나올지는 나도 모르쿠다.', '말 한 필 데려가 봐. 어떤 녀석이 나올지는 나도 몰라요.'], ['소문에 궁궐서 쫓겨난 백마가 이 목장에 섞여 있댄 허여.', '소문에 궁궐에서 쫓겨난 백마가 이 목장에 섞여 있다더라.']],
  bobu: () => (talked.bobu ? [['또 보는구먼. 귀한 것 좀 보고 가.', '']] : [
    ['허허, 눈 오는 들녘에서 손님을 다 만나는구먼. 나는 팔도를 도는 보부상 덕삼이오.', ''],
    ['육지 비단옷에 관리 관복, 궁궐에서 흘러나왔다는 곤룡포까지… 진주 목걸이도 있지.', ''],
    ['다만 값은 엽전으로만 받소. 검은 조각을 마을 갈옷집에 팔면 엽전이 되지.', '']]),
  okja: () => (talked.okja ? (bag.bomal + bag.gujaenggi + bag.meyeok >= 5 ? [
    ['잘도 줍엄저! 상군 될 상이여.', '잘도 줍는구나! 상군 해녀 될 상이네.'],
    ['어둡거든 할망 집이 강 자라. 이불은 그대로 이시메.', '어두워지면 할머니 집에 가서 자렴. 이불은 그대로 있으니까.']] : [
    ['할망 집 정낭 봐시냐? 세 개 다 걸쳐져 이서.', '할머니 집 정낭 봤니? 세 개가 다 걸쳐져 있어.'],
    ['주인이 멀리 갔댄 허는 뜻이여.', '주인이 멀리 갔다는 뜻이야.']]) : [
    ['아이고, 이게 누게고? 순덕 할망 손지 {name:이} 아니가?', '아이고, 이게 누구야? 순덕 할망 손주 {name:이} 아니니?'],
    ['{name:아야}, 육지서 배 타고 혼자 완? 하영 속앗저.', '{name:아야}, 육지에서 배 타고 혼자 왔어? 먼 길 고생 많았다.'],
    ['느네 할망은… 그날 물질 나강 안 돌아와서.', '너희 할머니는… 그날 물질 나가서 돌아오지 않았어.'],
    ['요새 바당이 수상허다. 물빛이 검어지는 디가 이서.', '요즘 바다가 수상해. 물빛이 검어지는 데가 있어.'],
    ['갯가에 보말이영 구쟁기 하영 이시메, 주워 보라.', '갯가에 보말이랑 소라가 많으니까 주워 봐.']]),
  sang: () => [['물에 들젠 허믄 숨부터 잘 쉬어사 혼다.', '물에 들어가려면 숨부터 잘 쉬어야 해.'], ['숨비소리 들어봐시냐? 휘이— 허는 거.', '숨비소리 들어 봤니? 휘이— 하는 거.']],
  old: () => [['{name:이} 왔구나. 느 할망 닮아 눈이 맑다.', '{name:이} 왔구나. 네 할머니 닮아 눈이 맑네.'], ['나 젊을 땐 무명 물옷 입엉 물질 해서.', '나 젊을 땐 무명 물옷 입고 물질 했어.'], ['순덕이는 나보다 숨이 질었주.', '순덕이는 나보다 숨이 길었지.']],
  otjip: () => (talked.otjip ? [['또 완? 골라 보라.', '또 왔니? 골라 보렴.']] : [
    ['어서 옵서. 갈옷집이우다.', '어서 오세요. 갈옷집이에요.'],
    ['{name:아야}, 옷 하나 골라 보라. 할망 손지난 싸게 주키여.', '{name:아야}, 옷 하나 골라 봐. 할머니 손주니까 싸게 줄게.'],
    ['풋감 즙으로 물들영 햇볕에 말리믄 이추룩 고운 갈색이 나주.', '덜 익은 감 즙으로 물들여 햇볕에 말리면 이렇게 고운 갈색이 나지.'],
    ['엽전 어시믄 보말이영 구쟁기 가졍 오라. 검은 조각도 받으키여.', '엽전이 없으면 보말이랑 소라를 가져와. 검은 조각도 받을게.']]),
  samchon: () => (talked.samchon ? [['밤 되민 포구 도대불에 불 켜지는 거 봐 보라.', '밤이 되면 포구 도대불에 불이 켜지는 걸 한번 봐.'], ['옛날엔 그 불 보멍 배덜이 돌아왔주.', '옛날엔 그 불을 보면서 배들이 돌아왔지.']] : [
    ['혼저 옵서예. 이디가 하도리우다.', '어서 오세요. 여기가 하도리예요.'],
    ['이 폭낭은 마을 지켜 주는 낭이라. 몇백 년을 이디 서 이서.', '이 팽나무는 마을을 지켜 주는 나무야. 몇백 년이나 여기 서 있었지.'],
    ['동지 다가오난 팥죽 쑬 팥 고르느라 바빠. 섣달엔 무도 캐사 허고.', '동지가 다가오니까 팥죽 쑬 팥 고르느라 바빠. 섣달엔 무도 캐야 하고.']]),
};
const $ = (s) => document.querySelector(s);
let dq = null, di = 0, dEnd = null, talkingTo = null;
function say(who, lines, end) { sfx('blip'); dq = lines; di = 0; dEnd = end; $('#dlg').classList.remove('hide'); showLine(who); }
const N = (t) => fillName(t, HERO.name);
function showLine(who) { if (who !== undefined) $('#dlg .who').textContent = N(who); $('#dlg .who').style.display = $('#dlg .who').textContent ? '' : 'none'; $('#dlg .jeju').textContent = N(dq[di][0]); $('#dlg .gloss').textContent = dq[di][1] ? N(dq[di][1]) : ''; }
function nextLine() { if (!dq) return; sfx('talk'); di++; if (di >= dq.length) { dq = null; $('#dlg').classList.add('hide'); const f = dEnd; dEnd = null; f && f(); } else showLine(); }
function toast(t, s = '') { sfx('blip'); const el = $('#toast'); el.innerHTML = N(t) + (s ? `<small>${N(s)}</small>` : ''); el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 2600); }
function hud() {
  $('#bag').innerHTML = [['보말', bag.bomal], ['구쟁기', bag.gujaenggi], ['메역', bag.meyeok], ['숨결', `${bag.sum}/40`], ['검은 숨 조각', bag.jogak ?? 0], ['엽전', bag.don ?? 0]].map(([k, v]) => `<span><b>${v}</b>${k}</span>`).join('');
}
hud();

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// ---------------- combat & 신당 능력
function enemySpots() {
  if (VILLAGE) return null;
  if (map.enemySpots) return map.enemySpots;
  if (CAVE) return [[8, 7], [12, 22], [14, 27], [5, 27], [27, 24], [32, 26], [38, 24], [36, 27]]; // open floor only (none wedged in a maze doorway) · one waits in the entrance chamber
  const out = [];
  for (const [x0, y0] of [[16, 18], [21, 8], [13, 20], [44, 36], [49, 10], [22, 31], [36, 38]]) {
    search: for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if ((map.at(x, y) === T.GRASS || map.at(x, y) === T.CAVE) && !map.walls.has(`${x},${y}`) && !world.solids.has(`${x},${y}`) && map.height(x, y) < 0.3) { out.push([x, y]); break search; }
    }
  }
  return out;
}
let cut = null; // 컷신 (created once the post-processing exists)
const shakeV = { a: 0 };
// 통계 (K)
const stats = createStats({ bag, dexPct: () => dex.pct(), worldName: () => `${WORLDNAME} · ${HERO.name}` });
if (!INTRO && !TITLE) stats.add('areas', MAPNAME);
function mergeFx(a, b) { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] ?? 0) + v; return o; }
const cine = createCinematic({ scene, player });
const combat = createCombat({
  under: () => !!sea?.active(), diveDown: () => { if (!sea) return false; if (sea.active()) { sea.exit(); return true; } if (sea.canDive(player.tx, player.ty)) { sea.enter(); return true; } return false; },
  tough: VILLAGE || INTRO ? null : { // 던전일수록 질기고, 신당의 힘을 되찾을수록(이야기가 갈수록) 세상의 검은 숨도 세진다
    // 난이도 곡선: 네 힘을 찾기 전에는 쉬움~보통(잘 피하면 평이하게), 힘을 되찾을수록 · 엔딩에 가까울수록 단단하고 아프게
    // 우도의 근원을 쓰러뜨린 뒤의 섬: 남은 잡귀들은 두 배로 질기고 두 배로 아프다
    get hp() { const n = powerN(); return ((CAVE ? 1.0 : NEWAREA ? 1.2 : 0.8) + n * 0.17 + (n >= 4 ? 0.15 : 0)) * (saved.finalDone ? (RIFT ? 1.1 : 2) : 1); }, // (이세계의 잡귀는 보스 곁의 방해꾼일 뿐: ×1.1)
    get dmg() { const n = powerN(); return ((CAVE ? 0.95 : 0.85) + n * 0.12 + (n >= 4 ? 0.15 : 0)) * (saved.finalDone ? (RIFT ? 0.9 : 2) : 1); },
  },
  scene, map, world, player, W, H, saved: INTRO ? { skills: ['heom'], hpMax: 6, hp: 6 } : saved, params, waterFoes: INTRO, bag, hud, DIRS, toast, say,
  calm: () => !!saved.peace, // the island at peace: no more 잡귀 come back
  mods: weather.W.mods, weak: () => (curse.on ? 0.7 : 1), gear: () => mergeFx(closet.fx(), economy.fx()), onKill: (kind) => { economy.onKill(kind); dex.found('foe', kind); stats.add('kills', kind); }, onSwing: () => { stats.inc('swings'); economy.wear('weapon'); }, onSkill: (id) => stats.add('skills', id), onForage: (k) => stats.add('picks', k), onHurt: (n) => { stats.inc('hurt', n); economy.wear('armor', n); }, onBat: () => dex.found('foe', 'bat'), ridingCow: () => !!riding?.cow, enemySpots: saved.peace ? null : enemySpots(), fireShrine: CAVE ? [46, 26] : null, batRoosts: CAVE ? [[30, 25, 5], [35, 24, 6], [39, 25, 4]] : null, trailPts: map.trailPts,
  fanfare: (o, done) => cine.fanfare(o, done),
  onEmber: (x, z) => shrines.onEmber(x, z),
  bossHit: (x, z, d, src) => { if (!boss) return false; const g = mergeFx(closet.fx(), economy.fx()); const m = d * (1 + (g.atk ?? 0)) * (curse.on ? 0.7 : 1); return boss.hit(x, z, Math.floor(m) + (Math.random() < m % 1 ? 1 : 0), src); }, // a better weapon cracks armor faster
  useShield: () => economy.useShield(),
  busy: () => !!cut?.active() || !!dq || !!choiceCb || closet.isOpen() || sleeping || growthSel >= 0 || settings.isOpen() || economy.isOpen() || economy.fishing(),
  inWater: () => WATER(map.at(player.tx, player.ty)) && !player.moving,
  shake: (a) => { shakeV.a = Math.max(shakeV.a, a); },
  flash: () => { const f = $('#hurt'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
  onDeath: (revive) => {
    if (INTRO) { intro.end(); return; }
    stats.inc('deaths');
    // every fall ends at home: you wake in 할망 집 at full strength, and whatever you were fighting is whole again
    cine.irisClose(() => {
      revive(); leaving = true;
      const home = ISLAND ? { map: 'jeju', spawn: [vx(17), vy(22)] } : RIFT ? { map: 'jeju', spawn: saved.riftReturn ?? saved.homeTile } : saved.islandHome ? { map: 'jeju', spawn: saved.islandHome } : { map: 'village', spawn: [17, 22] };
      const state = gatherState({ ...home, dir: 'down', woke: RIFT ? 'rift' : true, hours: Math.max(hours, 7) }); // (falling beyond the rift: you wake by the gate in 우도's crater)
      state.hp = state.hpMax ?? combat.st.hpMax;
      sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame(state, true);
      location.href = location.pathname;
    }, 1.3);
  },
});
const closet = createWardrobe({
  $, bag, hud, toast, gender: HERO.gender, onGear: () => {},
  preview: (look) => { player.setLook(look); combat.attachBitchang(); },
  onClose: () => {},
}, saved);
if (params.has('don')) bag.don = +params.get('don');
const economy = createEconomy({ coinToast: (n) => { const d = document.createElement('div'); d.className = 'coinpop'; d.textContent = `+${n} 엽전`; document.body.appendChild(d); setTimeout(() => d.remove(), 1300); }, onFish: (n) => dex.found('fish', n), stats, unlocked: (f) => !!saved[f], scene, bag, player, map, world, toast, hud, combat, fanfare: (o) => cine.fanfare(o), onGear: () => {}, blocked: (x, y) => blocked(x, y), surf: (x, y) => (map.surface ? map.surface(x, y) : 0) });
const shrineCtx = { scene, map, world, player, saved, bag, hud, say, toast, fanfare: (o, d) => cine.fanfare(o, d), shake: (a) => { shakeV.a = Math.max(shakeV.a, a); }, onSolve: (id) => { dex.found('places', id); stats.inc('shrines'); }, reward: (site) => shrineReward(site), paintSign, onClue: (id) => { talked[id + 'Clue'] = 1; }, growth: () => { openGrowth(); if (closet.give('acc', 'antler')) setTimeout(() => toast('전설 장신구 「백록의 흰 뿔」을 얻었다!', 'V 옷장에서 단다 · 12초마다 체력 반 칸 회복'), 1500); }, blockedFor: (x, y) => blocked(x, y), hasFire: () => combat.st.skills.includes('bulssi') };
// on the island both the village's and the 오름 들녘's shrines exist at once, each at its place
const shrineSet = ISLAND ? [createShrines({ ...shrineCtx, mapName: 'village', ox: VD.ox, oy: VD.oy }), createShrines({ ...shrineCtx, mapName: 'oreum', ox: OD.ox, oy: OD.oy })] : [createShrines({ ...shrineCtx, mapName: MAPNAME })];
// 섬 곳곳의 신당 일곱 (저마다 다른 시험)
const isleShrines = ISLAND && !INTRO && !TITLE && !ENDING ? createIslandShrines({ ...shrineCtx, spark: (p, n, k) => combat.fx(p, n, k) }) : null;
if (isleShrines) shrineSet.push(isleShrines);
function shrineReward(site) { // every 당: a 숨결, and a choice — half a shell more, or a longer breath
  sfx('chime'); bag.sum = (bag.sum ?? 0) + 1; bag.dang = (bag.dang ?? 0) + 1; hud(); questKey = '';
  cine.fanfare({ icon: SHRINE_ICON, kicker: `${josa(site.name, '을를')} 깨웠다 · 신당 ${bag.dang}곳째`, title: `할망의 숨결 ${bag.sum} / 40`, desc: '숨결 세 줌마다 체력이나 숨을 키울 수 있다' });
  // 섬의 일곱 당을 모두 깨우면: 설문대할망의 창 (살 수 없는 전설의 무기)
  if (isleShrines && isleShrines.sites.every((s) => isleShrines.save()[s.id]) && !bag.gear.owned.includes('weapon:seolmun') && !bag.seolmunGot) {
    bag.seolmunGot = 1;
    setTimeout(() => { economy.giveWeapon('seolmun', true); cine.fanfare({ icon: SHRINE_ICON, kicker: '섬의 신당을 모두 깨웠다 · 전설', title: '설문대할망의 숨결이 깃든 창', desc: '공격 +130% · 범위 +50% · 닳기 700 · R이나 1/2/3으로 바꿔 쥔다' }); }, 3200);
  }
}
const shrines = {
  tryAct: (x, y) => shrineSet.some((sh) => sh.tryAct?.(x, y)), tryPush: (...a) => { for (const sh of shrineSet) { const r = sh.tryPush?.(...a); if (r) return r; } return false; },
  onEmber: (x, z) => shrineSet.some((sh) => sh.onEmber?.(x, z)), update: (dt, t) => shrineSet.forEach((sh) => sh.update?.(dt, t)),
  save: () => Object.assign({}, ...shrineSet.map((sh) => sh.save() ?? {})), wrongGates: () => shrineSet.flatMap((sh) => sh.wrongGates?.() ?? []),
};

// ---------------------------------------------------------------- 도감 (B)
const portrait = (look, eyeZ) => () => { const m = buildCharacter(look); if (eyeZ) { const S = 1 / 16, em = new THREE.MeshBasicMaterial({ color: 0xff6a8a }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(S, S, S * 0.4), em); e.position.set(s * 1.3 * S - S * 0.2, 4 * S, eyeZ * S); m.userData.rig.headG.add(e); } } return m; };
const NPC_LOOK = { okja: LOOKS.okja, sang: LOOKS.sang, old: LOOKS.old, samchon: LOOKS.samchon, otjip: LOOKS.otjip, jangdol: LOOKS.jangdol, jumo: LOOKS.jumo, bobu: LOOKS.bobu, yut: LOOKS.yut, moksa: LOOKS.moksa };
const dex = createDex({
  bag, toast,
  ownsAcc: (id) => closet.st.owned.has(`acc:${id}`),
  icon: (cat, id) => {
    if (cat === 'fish') return fishIcon(id);
    if (cat === 'beast') return thumb(renderer, 'bst:' + id, () => faunaModel(id), { pad: 1.05 });
    if (cat === 'places') return BADGES.places(id);
    if (cat === 'foe') return BADGES[id] ? BADGES[id]() : thumb(renderer, 'foe:' + id, portrait(FOE_LOOKS[id].look, FOE_LOOKS[id].eyeZ));
    if (cat === 'people') return thumb(renderer, 'pp:' + id, portrait(NPC_LOOK[id]));
    if (cat === 'acc') return thumb(renderer, 'acc:' + id, portrait({ skin: 0xe8c0a0, hair: 0x1e2126, head: 'bun', top: 0xf0ece2, bottom: 0xe2dccd, shoe: 0xc8b07a, accent: 0xd8d0c0, jeogori: true, gorum: 0x8a6a4a, acc: [...(CATALOG.acc[id]?.set.acc ?? [])] }), { pad: 0.95 });
    return '';
  },
});
if (!INTRO && !ENDING) setTimeout(() => dex.found('places', MAPNAME), 3200);
// 본향당 네 곳마다: 전복 껍데기 한 칸 or 숨 늘리기
let growthSel = -1, sellRepT = 0;
const growthEl = document.createElement('div'); growthEl.id = 'growth'; growthEl.className = 'hide'; document.body.appendChild(growthEl);
function drawGrowth() {
  growthEl.innerHTML = `<b>할망의 숨결 · 힘</b><p>숨결이 몸에 스민다. 무엇을 키울까?</p><div class="opts">` +
    [['체력 한 칸', '전복 껍데기가 하나 늘어난다'], ['숨 한 칸', '더 오래 달리고 물속에 머문다']].map(([a, b], i) => `<div class="${i === growthSel ? 'on' : ''}"><strong>${a}</strong><small>${b}</small></div>`).join('') + `</div><small>←→ 고르기 · E 정하기</small>`;
}
function openGrowth() { growthSel = 0; growthEl.classList.remove('hide'); drawGrowth(); }
function growthKey(code) {
  if (code === 'ArrowLeft' || code === 'ArrowRight') { growthSel = 1 - growthSel; drawGrowth(); }
  if (['KeyE', 'Space', 'Enter', 'KeyZ'].includes(code)) {
    combat.grow(growthSel === 0 ? 'hp' : 'breath'); growthEl.classList.add('hide');
    toast(growthSel === 0 ? '체력이 한 칸 늘었다!' : '숨이 한 칸 길어졌다!', '할망의 숨결이 몸에 스민다'); growthSel = -1;
  }
}
// ---------------- 김녕굴의 큰 뱀 (cave only)
let boss = null;
const seals = [];
function makeSeal(tiles) { // a curtain of black breath across a passage
  const grp = new THREE.Group();
  for (const [x, y] of tiles) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 0.25), new THREE.MeshBasicMaterial({ color: 0x0e0614, transparent: true, opacity: 0.85, depthWrite: false }));
    m.position.set(x + 0.5, 0.9, y + 0.5); grp.add(m);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.28), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7a3ab0).multiplyScalar(1.4) }));
    edge.position.set(x + 0.5, 1.8, y + 0.5); grp.add(edge);
  }
  scene.add(grp);
  const s = { grp, tiles, on: false, set(on) { s.on = on; grp.visible = on; for (const [x, y] of tiles) { const k = `${x},${y}`; if (on) world.solids.add(k); else world.solids.delete(k); } } };
  seals.push(s); return s;
}
if (CAVE) {
  const door = makeSeal(map.zones.boss.door), lakeSeal = makeSeal(map.zones.seal);
  door.set(false); lakeSeal.set(!saved.bossDone);
  boss = createBoss({
    scene, map, player, saved, power: bossPower(),
    spark: (p, n, k) => combat.fx(p, n, k), hurt: (n) => combat.hurt(bossBlow('snake', n)), toast, shake: (a) => { shakeV.a = Math.max(shakeV.a, a); },
    title: (a, b) => cine.areaTitle(a, b, 4.2),
    seal: (on) => { door.set(on); if (on) dex.seen('foe', 'snake'); playMusic(on ? 'boss' : 'cave', { fade: on ? 0.6 : 3 }); },
    summon: (wave) => { // waves grow as the fight goes on; never more than 7 at once
      const Z = map.zones.boss, alive = combat.enemies.filter((e) => !e.dying).length, n = Math.min(7 - alive, 2 + Math.floor(wave / 2));
      if (n <= 0) return;
      const kinds = wave < 2 ? ['grunt', 'grunt'] : wave < 4 ? ['grunt', 'jar', 'grunt'] : ['grunt', 'jar', 'brute'];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + wave; combat.spawn(Z.x + Math.cos(a) * (Z.rx - 2.2), Z.y + Math.sin(a) * (Z.ry - 1.6), kinds[i % kinds.length]); }
      toast('검은 숨이 잡귀를 불러냈다!', wave >= 3 ? '갈수록 많아진다 · 몸국과 부적을 아끼지 말자' : '');
    },
    onDefeat: () => {
      saved.bossDone = true; door.set(false); dex.found('foe', 'snake'); stats.inc('bosses'); stats.add('kills', 'snake'); combat.grow('hp'); setTimeout(() => toast('체력이 한 칸 늘었다!', '깨어난 신의 숨이 몸에 스민다'), 9000);
      setTimeout(() => say('김녕굴 큰 뱀', [
        ['검은 탈이 깨지자 검은 숨이 연기처럼 흩어졌다. 비늘이 다시 금빛으로 빛난다.', ''],
        ['"…긴 꿈을 꾸었구나. 검고 차가운 꿈이었다."', ''],
        ['"옛사람들은 나를 두려워해 제를 올렸고, 끝내는 칼을 들었지. 그런데 너는 칼 대신 숨을 들고 왔구나."', ''],
        ['"네 할망이 지녔던 불씨를 돌려주마. 검은 숨이 내게 삼키게 한 것이다. 차가운 것을 녹이는 불이다."', ''],
        [ISLAND ? '"섬 남서쪽 산방산 꼭대기에서 바다새의 왕도 검은 꿈에 들었다. 그 새를 깨우면 바다에 드는 숨을 돌려받을 게다."' : '"호수 너머에 바다로 난 길이 있다. 그리로 나가거라. 네 할망의 숨결도 바다 쪽에서 느껴졌다."', ''],
      ], () => {
        lakeSeal.set(false); bag.sum++; hud(); closet.give('acc', 'thread'); combat.learn('bulssi');
        cine.fanfare({ icon: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M3 12c2-6 8-1 10-7" stroke="%23e8bc4c" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="13" cy="5" r="1.6" fill="%23f4d070"/></svg>'), kicker: '불의 신당을 정화했다 · 신당의 힘', title: '불씨를 되찾았다', desc: `C로 던져 검은 숨을 태운다 · 전설 장신구 「설문대할망의 실꾸리」 · 숨결 ${bag.sum} / 40` }, () => openGrowth());
      }), 900);
    },
  });
}
// ---------------- 새 던전의 보스들 (용머리 해안 · 영실 · 섭지코지 · 검은 숨의 섬)
const BOSSDEF = {
  cliff: { make: createBird, flag: 'birdDone', skill: 'heom', dex: 'bird', icon: 'heom', kicker: '바다의 신당을 정화했다 · 신당의 힘', title: '자맥질', desc: '이제 바다에 들어갈 수 있다 · 물속에서 C로 잠수 · 숨이 다하기 전에 나오자',
    say: [['검은 깃털이 바람에 흩어지자, 큰 새는 하얀 바다새로 돌아왔다.', ''], ['"물질하던 할망덜이 바다에 숨을 남겼지. 네 할망의 숨도 거기 있다. 이제 너도 그 숨을 쉴 수 있을 거다."', '물질하던 할머니들이 바다에 숨을 남겼지. 네 할머니의 숨도 거기 있단다. 이제 너도 그 숨을 쉴 수 있을 거야.'], ['"한라산 영실의 바위 장군덜이 흔들린다. 그리로 가라."', '한라산 영실의 바위 장군들이 흔들린다. 그리로 가거라.']] },
  yeongsil: { make: createGiant, flag: 'giantDone', skill: 'dodam', dex: 'giant', icon: 'dodam', kicker: '돌의 신당을 정화했다 · 신당의 힘', title: '돌담 세우기', desc: 'C로 눈앞에 돌담을 세운다 · 길을 막고, 바람을 막는다 (셋까지)',
    say: [['바위 거인이 무릎을 꿇더니, 다시 골짜기의 장군 바위로 돌아가 섰다.', ''], ['"설문대할망의 아들덜은 섬을 지키려 돌이 되었다. 돌 하나 쌓는 것도 지키는 일이여."', '설문대할망의 아들들은 섬을 지키려 돌이 되었단다. 돌 하나 쌓는 것도 지키는 일이란다.'], ['"섬 동쪽 끝 섭지코지에서 바람이 거꾸로 분다. 영등할망의 바람이 갇혔다."', '섬 동쪽 끝 섭지코지에서 바람이 거꾸로 분다. 영등할망의 바람이 갇혔단다.']] },
  wind: { make: createWhirl, flag: 'windDone', skill: 'yeon', dex: 'whirl', icon: 'yeon', kicker: '바람의 신당을 정화했다 · 신당의 힘', title: '방패연', desc: 'C로 방패연을 타고 앞으로 세 칸까지 날아간다 · 갈라진 땅도 건넌다',
    say: [['돌개바람이 잦아들자, 섭지코지에 다시 바닷바람이 순하게 불었다.', ''], ['"영등할망이 바람을 데리고 왔다 가는 철이여. 바람을 무서워 말고 타라."', '영등할망이 바람을 데리고 왔다 가는 철이란다. 바람을 무서워 말고 타거라.'], ['"네 할망이 지녔던 네 숨이 이제 다 네게 돌아왔다. 성산 앞바다 건너 우도, 검은 숨이 솟는 곳으로 가라."', '네 할머니가 지녔던 네 숨이 이제 모두 네게 돌아왔다. 성산 앞바다 건너 우도, 검은 숨이 솟는 곳으로 가거라.']] },
  final: { make: createRoot, flag: 'finalDone', dex: 'root' },
  riftGods: { flag: 'trueDone', dex: 'root' }, // 이세계: their dark originals
};
const BD = BOSSDEF[MAPNAME];
// On the island each boss lives at its own place; it is made when you come near, and only the one you are near takes turns.
// 난이도 곡선: 앞의 네 신당 보스는 체력은 많아도 잘 피하면 평이하게 깰 수 있게, 뒤로 갈수록 세게
const BOSS_BLOW = { snake: 0.6, bird: 0.65, giant: 0.75, wind: 0.8, final: 2 }; // 우도의 근원: 두 배로 아프게
function powerN() { let sk; try { sk = combat.st.skills; } catch (e) { sk = saved.skills ?? []; } return sk.filter((k) => MAIN_SKILLS.includes(k)).length; } // how many of the four powers are back
function bossPower() { return 0.85 + powerN() * 0.12; } // a boss fought later (with more powers back) is sturdier and hits harder
function bossBlow(key, n) { const m = n * (BOSS_BLOW[key] ?? 1) * bossPower(); return Math.max(1, Math.floor(m) + (Math.random() < m % 1 ? 1 : 0)); }
function makeBoss(key, Z, base = 0) {
  if (key === 'riftGods') return makeGroup(key, Z, base);
  const BD = BOSSDEF[key];
  const grp = new THREE.Group(); grp.position.y = base; scene.add(grp); // a boss up a mountain stands on its own floor
  return BD.make({ W, H, ground: ISLAND ? (x, z) => map.surface(x, z) - base : null,
    scene: grp, map, player, saved, zone: Z, done: !!saved[BD.flag], power: bossPower(), island: ISLAND,
    spark: (p, n, k) => combat.fx(base ? p.clone().setY(p.y + base) : p, n, k), hurt: (n) => combat.hurt(bossBlow(key, n)), toast, shake: (a) => { shakeV.a = Math.max(shakeV.a, a); },
    title: (a, b) => cine.areaTitle(a, b, 3.6),
    onStart: () => { dex.seen('foe', BD.dex); playMusic('boss', { fade: 0.6 }); },
    onReset: () => playMusic(ISLAND ? 'village' : NEWAREA?.music ?? 'oreum', { fade: 3 }),
    fakeOut: () => playMusic('fog', { fade: 1.5 }),
    summon: (stage) => { const n = 2 + stage; const kinds = ['grunt', 'jar', 'brute']; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; combat.spawn(Z.x + Math.cos(a) * (Z.rx - 1.5), Z.y + Math.sin(a) * (Z.ry - 1.2), kinds[(i + stage) % 3]); } toast('검은 숨이 잡귀를 불러냈다!', ''); },
    push: (vx, vy, dt) => { extPush.x += vx; extPush.y += vy; },
    sheltered: (px, py, bx, by) => shelteredFrom(px, py, bx, by),
    onDefeat: () => {
      saved[BD.flag] = true; setTimeout(placeStatues, 8000); dex.found('foe', BD.dex); stats.inc('bosses'); if (key !== 'final') { combat.grow('hp'); setTimeout(() => toast('체력이 한 칸 늘었다!', '깨어난 신의 숨이 몸에 스민다'), 9000); } stats.add('kills', BD.dex); playMusic(ISLAND ? 'village' : NEWAREA?.music ?? 'oreum', { fade: 3 });
      economy.reward?.(60);
      if (key === 'final') { finishGame(); return; }
      setTimeout(() => say(BD.place ?? AREA[0], BD.say, () => {
        bag.sum = (bag.sum ?? 0) + 1; hud(); combat.learn(BD.skill); questKey = '';
        cine.fanfare({ icon: SKILL_ICONS[BD.icon], kicker: BD.kicker, title: BD.title, desc: `${BD.desc} · 숨결 ${bag.sum} / 40` }, () => {
          const left = MAIN_SKILLS.filter((k) => !combat.st.skills.includes(k)).length;
          if (!left) setTimeout(() => cine.areaTitle('네 신당의 힘을 모두 얻었다', '이제 섬 어디든 자유롭게 · J 퀘스트 목록', 5), 600);
        });
      }), 900);
    },
  });
}
// ---------------- 네 신이 한꺼번에: 우도 (다시 깨어난 넷) · 이세계 (그 검은 원형들 — 공격은 두 번씩, 1.5배 멀리, 지쳐 가면 각성해 시공이 짓누른다)
const GROUP = [
  { key: 'snake', make: (c) => createBoss(c), name: '김녕굴 큰 뱀', rift: '이세계의 큰 뱀', dex: 'snake' },
  { key: 'bird', make: createBird, name: '검은 숨의 큰 새', rift: '이세계의 큰 새', dex: 'bird' },
  { key: 'giant', make: createGiant, name: '오백장군 바위 거인', rift: '이세계의 바위 거인', dex: 'giant' },
  { key: 'wind', make: createWhirl, name: '검은 돌개바람', rift: '이세계의 돌개바람', dex: 'whirl' },
];
function makeGroup(kind, Z, base) {
  const rift = kind === 'riftGods', grp = new THREE.Group(); grp.position.y = base; scene.add(grp);
  const st = { phase: 'sleep', started: false, done: false, awake: false };
  let call = 0, waveT = 6;
  const shake = (a) => { shakeV.a = Math.max(shakeV.a, a); };
  const gy = (x, y) => (ISLAND ? map.surface(x, y) - base : 0);
  const common = { W, H, map, player, saved, island: ISLAND, ground: ISLAND ? (x, z) => map.surface(x, z) - base : null, zone: Z, toast, shake,
    spark: (p, n, k) => combat.fx(base ? p.clone().setY(p.y + base) : p, n, k), title: () => {}, onStart: () => playMusic('boss', { fade: 0.6 }), onReset: () => {}, fakeOut: () => {},
    push: (vx2, vy2) => { extPush.x += vx2; extPush.y += vy2; }, sheltered: (px, py, bx, by) => shelteredFrom(px, py, bx, by) };
  const homes = [[Z.x - Z.rx * 0.55, Z.y + Z.ry * 0.1], [Z.x + Z.rx * 0.55, Z.y - Z.ry * 0.35], [Z.x + Z.rx * 0.35, Z.y + Z.ry * 0.35], [Z.x - Z.rx * 0.1, Z.y - Z.ry * 0.45]];
  const lock = arenaLock({ ...common, scene: grp }, Z);
  // where each will rise: a pillar of black-violet light (우도) or of embers (beyond the rift)
  const pillarMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(rift ? 0xff7a2a : 0x9a4ad8).multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const pillars = homes.map(([x, y]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 14, 20, 1, true), pillarMat); m.position.set(x, gy(x, y) + 7, y); m.visible = false; grp.add(m); return m; });
  // under each one, a ring of light that follows it (brighter and wider once they awaken)
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(rift ? 0xff8a3a : 0xb06ae0).multiplyScalar(1.8), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const subs = GROUP.map((d, i) => {
    const g = new THREE.Group(); g.visible = false; grp.add(g);
    const r = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.5, 40).rotateX(-Math.PI / 2), ringMat); r.visible = false; grp.add(r);
    const inst = d.make({ ...common, scene: g, slot: i, tint: rift ? 'rift' : '', ring: false, done: false, home: homes[i],
      spark: (p, n, k) => { if (g.visible) common.spark(p, n, k); }, // (asleep and unseen: no smoke from nowhere)
      hold: () => call < 1.9, force: () => call >= 1.9,
      // 밸런스 (평이~어려움): four at once, every blow twice — so each one is a little lighter than when it was fought alone
      power: bossPower() * (rift ? 0.7 : 0.75), echo: rift, reach: rift ? 1.25 : 1, name: rift ? d.rift : d.name,
      hurt: (n) => combat.hurt(Math.max(1, Math.round(bossBlow(d.key, n) * (rift ? 0.6 : 1)))), // (beyond the rift every blow already comes twice)
      summon: (stage) => { if (!rift) summonFoes(1 + (stage | 0)); },
      onDefeat: () => fell(i) });
    return { ...d, g, r, inst, down: false };
  });
  function summonFoes(n, minD = 4) {
    const alive = combat.enemies.filter((e) => !e.dying).length; n = Math.min(n, (rift ? 3 : 7) - alive); // (이세계: 곁의 잡귀는 셋까지)
    const kinds = rift ? ['grunt', 'jar', 'brute', 'grunt', 'jar'] : ['grunt', 'jar', 'brute'];
    for (let k = 0; k < n; k++) for (let tries = 0; tries < 14; tries++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 0.85, x = Z.x + Math.cos(a) * Z.rx * rr, y = Z.y + Math.sin(a) * Z.ry * rr;
      if (Math.hypot(x - player.fx - 0.5, y - player.fy - 0.5) < minD || !canStand(Math.floor(x), Math.floor(y))) continue;
      combat.spawn(x, y, kinds[Math.floor(Math.random() * kinds.length)]); combat.fx(new THREE.Vector3(x, base + gy(x, y) + 0.6, y), 12, 'smoke'); break;
    }
  }
  function fell(i) {
    const s = subs[i]; if (s.down) return; s.down = true; dex.found('foe', s.dex); stats.add('kills', s.dex);
    const left = subs.filter((q) => !q.down).length;
    toast(left ? `${josa(rift ? s.rift : s.name, '이가')} 쓰러졌다!` : '마지막 하나가 쓰러졌다!', left ? `남은 것 ${left}` : '');
    setTimeout(() => { const w = s.inst.where?.(); if (w) combat.fx(new THREE.Vector3(w.x, base + gy(w.x, w.z) + 1, w.z), 30, 'holy'); s.g.visible = false; s.r.visible = false; }, 2600);
    if (!left) { if (rift) rootRises(); else win(); }
  }
  // 이세계: the four fall — and the root of all the black breath, the one that fell on 우도, rises again here (and now the place itself weighs on you)
  let root = null;
  function rootRises() {
    setTimeout(() => subs.forEach((s) => s.inst.bar?.remove?.()), 2600);
    setTimeout(() => {
      shake(1.0); sfx('roar'); sfx('rumble'); playMusic('boss', { fade: 0.4 });
      cine.areaTitle('검은 숨의 근원이 다시 일어섰다', '처음 보는 공격 · 본래의 모습을 드러내면 시공이 짓누른다', 4.5);
      st.awake = true;
      const rg = new THREE.Group(); grp.add(rg);
      root = createRoot({ ...common, scene: rg, zone: Z, ring: false, done: false, power: bossPower(), hpMul: 0.7, rift: true, // 밸런스 (평이~어려움): 처음 우도보다 덜 질기게 (네 신을 막 넘었고, 마지막 장엔 짓누름까지)
        sub: '시공 너머에서 다시 일어선 뿌리', title: (a, b) => cine.areaTitle(a, b, 3.6), hold: () => false, force: () => true,
        hurt: (n) => combat.hurt(Math.max(1, Math.round(n * 0.8 * bossPower()))), // 한 방에 반 칸 둘~넷 (처음 우도보다 가볍게: 대신 새 공격이 많고, 마지막 장엔 짓누름)
        summon: (stage) => summonFoes(stage, 5), fakeOut: () => playMusic('fog', { fade: 1.5 }), onStart: () => playMusic('boss', { fade: 0.6 }),
        onForm: (stage) => { if (stage === 2) shake(1.0); }, // its last page (시공의 짓누름 follows from update(): only then, only here)
        onDefeat: () => { dex.found('foe', 'root'); stats.add('kills', 'root'); win(); } });
      combat.fx(new THREE.Vector3(Z.x, 1.5, Z.y - 2), 40, 'smoke');
    }, 4200);
  }
  function win() {
    st.done = true; st.phase = 'free'; st.started = false; curseOff();
    for (const e of [...combat.enemies]) if (!e.dying) { combat.fx(new THREE.Vector3(e.x, base + gy(e.x, e.y) + 0.6, e.y), 12, 'holy'); combat.despawn(e); }
    setTimeout(() => subs.forEach((s) => s.inst.bar?.remove?.()), 3200);
    playMusic(rift ? 'fog' : 'village', { fade: 3 });
    riftWon();
  }
  const frac = () => subs.reduce((a, s) => a + (s.down ? 0 : Math.max(0, Math.min(1, s.inst.frac?.() ?? 1))), 0) / subs.length;
  function begin() {
    call = 0.001; st.started = true; st.phase = 'fight'; shake(0.7); sfx('roar'); sfx('rumble');
    cine.areaTitle(rift ? '이세계의 네 신' : '네 신이 한꺼번에 깨어났다', rift ? '검은 숨이 태어난 곳의 원형 · 모든 공격이 두 번씩 몰아친다' : '큰 뱀 · 큰 새 · 바위 거인 · 돌개바람', 4);
    playMusic('boss', { fade: 0.6 });
  }
  function awaken() {
    st.awake = true; shake(1.1); sfx('roar'); setTimeout(() => sfx('roar'), 420);
    for (const s of subs) if (!s.down) { const w = s.inst.where?.(); if (w) combat.fx(new THREE.Vector3(w.x, 1.2, w.z), 30, 'smoke'); }
    cine.areaTitle('각성', '네 신의 그림자가 깨어났다', 4);
  }
  function update(dt, t) {
    const P = new THREE.Vector2(player.fx + 0.5, player.fy + 0.5);
    if (!st.started && !st.done && call === 0 && !cut?.active() && !cine.busy() && ((P.x - Z.x) / (Z.rx - 1.5)) ** 2 + ((P.y - Z.y) / (Z.ry - 1.5)) ** 2 < 1) begin();
    if (call > 0 && call < 3) {
      const before = call; call += dt;
      for (const p of pillars) { p.visible = call < 3; p.rotation.y = t; }
      pillarMat.opacity = Math.min(0.6, call * 0.7) * (call > 2.2 ? Math.max(0, (3 - call) / 0.8) : 1);
      if (before < 1.6 && call >= 1.6) subs.forEach((s, i) => { s.g.visible = true; const [x, y] = homes[i]; combat.fx(new THREE.Vector3(x, base + gy(x, y) + 0.8, y), 26, 'smoke'); shake(0.3); });
    }
    for (const s of subs) s.inst.update(dt, t);
    root?.update(dt, t);
    lock.update(dt, st.started && !st.done, P);
    // 시공의 짓누름 — ONLY while the root stands in its last page (본래의 모습) and you are inside its arena. Step out, beat it, die, leave: it lets go.
    if (rift) { const inA = ((P.x - Z.x) / (Z.rx + 1.5)) ** 2 + ((P.y - Z.y) / (Z.ry + 1.5)) ** 2 < 1; if (!!root && !st.done && root.st?.stage === 2 && root.st?.phase !== 'dying' && inA) curseOn(); else curseOff(); }
    ringMat.opacity = st.started && !st.done ? (st.awake ? 0.6 : 0.32) + 0.14 * Math.sin(t * 4) : 0;
    for (const s of subs) { const w = s.inst.where?.(); s.r.visible = !!w && s.g.visible && !s.down && st.started; if (w && s.r.visible) { s.r.position.set(w.x, gy(w.x, w.z) + 0.06, w.z); s.r.scale.setScalar((st.awake ? 1.4 : 1) * (1 + 0.06 * Math.sin(t * 5 + s.r.id))); } }
    if (!st.started || st.done) return;
    // beyond the rift more of them keep coming (and faster once the root has risen)
    if (rift && call >= 3) { waveT -= dt; if (waveT <= 0) { waveT = root ? 22 : 20; if (combat.enemies.filter((e) => !e.dying).length < 3) summonFoes(1, 5); } } // (a few, slowly — never a crowd)
  }
  function hit(x, z, d, src) { // a blow goes to the nearest of them that is still standing
    if (root) return root.hit(x, z, d, src);
    const order = subs.filter((s) => !s.down && s.g.visible).map((s) => ({ s, w: s.inst.where?.() })).sort((a, b) => (a.w ? Math.hypot(a.w.x - x, a.w.z - z) : 99) - (b.w ? Math.hypot(b.w.x - x, b.w.z - z) : 99));
    for (const { s } of order) if (s.inst.hit(x, z, d, src)) return true;
    return false;
  }
  return { update, hit, st, isFree: () => st.done, retreat: () => {}, frac, subs, awaken, win, group: true, root: () => root };
}
// 시공의 짓누름: the curse beyond the rift
const curseEl = document.createElement('div'); curseEl.id = 'curse'; curseEl.className = 'hide'; curseEl.innerHTML = '<b>시공의 짓누름</b>걸음이 무겁다 · 힘 70%'; document.body.appendChild(curseEl);
// (the weakness itself lives only in curse.on: slow ×0.7 in updatePlayer/stepActor, blows ×0.7 in bossHit and combat's weak())
function curseOn() { if (curse.on) return; curse.on = true; curseEl.classList.remove('hide'); document.body.classList.add('cursed'); if (!curse.told) { curse.told = true; setTimeout(() => curse.on && toast('시공의 짓누름!', '걸음이 느려지고, 힘이 70%로 줄었다 · 끝까지 버티자'), 1200); } }
function curseOff() { if (!curse.on) return; curse.on = false; curseEl.classList.add('hide'); document.body.classList.remove('cursed'); }
function openUdoGate(rise, broken = false) {
  const Zf = bossSites.find((b) => b.key === 'final')?.Z; if (!Zf) return;
  if (udoGate) { scene.remove(udoGate.gate.group); udoGate = null; } // (rubble → a whole gate, or back)
  const gx = Math.round(Zf.x - 0.5), gy2 = Math.round(Zf.y - 0.5), y0 = map.surface(gx + 0.5, gy2 + 0.5);
  const gate = createGate(scene, { x: gx + 0.5, z: gy2 + 0.5, y: y0, open: rise ? 0 : 1, xray: applyXray, broken });
  udoGate = { x: gx, y: gy2, y0, gate, k: rise || broken ? (broken ? 1 : 0) : 1, broken };
  world.solids.add(`${gx - 2},${gy2}`); world.solids.add(`${gx + 2},${gy2}`);
  if (rise && Math.hypot(player.fx - gx, player.fy - gy2) < 60) { shakeV.a = Math.max(shakeV.a, 0.8); sfx('rumble'); }
}
function updateGates(dt, t) {
  for (const G of [udoGate, riftGate]) {
    if (!G) continue;
    if (G.broken) continue; // rubble: nothing moves, nothing shines
    if (G.k < 1) { G.k = Math.min(1, G.k + dt / 3); G.gate.setOpen(G.k * G.k); }
    G.gate.group.position.y = G.y0 - (1 - G.k) ** 2 * 5;
    G.gate.update(dt, t);
    G.gate.dim(player.ty < G.y && G.y - player.ty < 10 && Math.abs(player.tx - G.x) < 3 ? 0.18 : 1); // standing beyond it: the swirl thins so it never hides you
    // stepping into the swirl asks (once each time you come to it)
    const on = player.tx === G.x && Math.abs(player.ty - G.y) <= 0 && !player.moving;
    if (on && !G.asked && G.k >= 1 && (G === riftGate || (saved.peace && !saved.trueDone)) && !dq && !choiceCb && !cut.active() && !cine.busy() && !leaving) { G.asked = true; gateAsk(G); }
    if (!on && Math.hypot(player.tx - G.x, player.ty - G.y) > 1.5) G.asked = false;
  }
}
const nearGate = (G) => G && G.k >= 1 && Math.abs(player.tx - G.x) <= 2 && player.ty >= G.y - 1 && player.ty <= G.y + 2;
function gateAsk(G) {
  if (G === udoGate && G.broken) { say('', saved.trueDone ? [['다시 무너진 돌기둥과 정낭 세 개. 그 너머에는 이제 아무것도 없다.', '']] : [['쓰러진 돌기둥 몇 개와 썩은 나무토막이 흩어져 있다.', ''], ['무엇이었는지 알 수 없다. 다만, 가까이 서면 아주 희미하게 숨이 막힌다.', '']]); return; }
  if (G === udoGate) choose('정낭 세 개가 모두 걸린 문. 그 너머로 시공이 소용돌이친다. 들어갈까?', ['들어간다', '아직은 아니다'], (i) => { if (i === 0) enterRift(); });
  else choose('우도로 돌아가는 문이다. 돌아갈까?', ['돌아간다', '아직은 아니다'], (i) => { if (i === 0) leaveRift(); });
}
function enterRift() {
  leaving = true; sfx('glow'); stats.inc('travels');
  cine.irisClose(() => {
    const state = gatherState({ map: 'rift', spawn: [28, 35], dir: 'up', riftReturn: [udoGate.x, udoGate.y + 2], homeTile: [vx(17), vy(22)], enter: false });
    sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame(state, true); location.href = location.pathname;
  }, 1.4);
}
function leaveRift() {
  leaving = true; sfx('glow');
  cine.irisClose(() => {
    const state = gatherState({ map: 'jeju', spawn: saved.riftReturn ?? saved.homeTile, dir: 'down', enter: false });
    sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame(state, true); location.href = location.pathname;
  }, 1.4);
}
// 이세계에 처음 들어선 순간
function riftArrival() {
  const Z = map.zones.boss;
  cut.play(async (c) => {
    c.bars(true);
    const P = player.group.position;
    await c.shot([P.x - 5, 1.9, P.z + 3], [P.x + 12, 5, P.z - 60]);
    c.shot([P.x + 3, 2.4, P.z + 2], [P.x + 16, 7, P.z - 60], 8, (k) => k);
    await c.narr('정낭 문 너머, 시간도 공간도 닿지 않는 곳.', '', 3.8);
    await c.narr('검은 숨은 여기서 왔다. 그들의 본거지다.', '', 3.8);
    await c.shot([P.x, 7, P.z + 13], [Z.x, 0.5, Z.y], 2.6);
    await c.say('@voice', '저 들판 한가운데서 — 네 신의 그림자가 기다리고 있다.', '');
  });
}
// 이세계의 네 신을 모두 쓰러뜨렸다: the place breaks apart in light, and the way home is the morning in 하도리
function riftWon() {
  saved.trueDone = true; curseOff();
  setTimeout(() => cut.play(async (c) => {
    c.bars(true);
    const Z = map.zones.boss;
    await c.shot([Z.x, 9, Z.y + 16], [Z.x, 1, Z.y], 1.6);
    sfx('glow');
    await c.narr('네 신의 그림자가 빛으로 흩어졌다.', '검은 숨이 태어난 곳이 무너진다', 4.2);
    shakeV.a = 1.2; sfx('rumble');
    await c.fade(1, 2.4, true); // everything goes white …
    await c.fade(1, 0.01); await c.fade(0, 1.4, true); // … and the white sinks into a quiet dark
    await c.narr('이제 섬을 해칠 검은 숨은, 어디에도 없다.', '', 4);
  }).then(() => {
    leaving = true;
    const state = gatherState({ map: 'jeju', spawn: saved.homeTile ?? saved.riftReturn, dir: 'down', hours: 8.4, trueDone: true, peace: true, enter: false });
    state.hp = state.hpMax ?? combat.st.hpMax;
    sessionStorage.setItem('sumbi', JSON.stringify({ ...state, ending2: true })); saveGame(state, true);
    location.href = location.pathname;
  }), 2600);
}
const bossSites = [];
if (ISLAND && !INTRO && !TITLE && !ENDING) {
  const Y = DIST('yeongsil'), Wd = DIST('wind'), F = DIST('final');
  const grow = (z, k) => ({ ...z, rx: z.rx * k, ry: z.ry * k }); // wider arenas on the island
  if (Y?.zones.boss) bossSites.push({ key: 'yeongsil', Z: grow(Y.zones.boss, 1.18), base: Y.base });
  if (Wd?.zones.boss) bossSites.push({ key: 'wind', Z: grow(Wd.zones.boss, 1.3), base: Wd.base });
  if (F?.zones.boss) bossSites.push({ key: 'final', Z: grow(F.zones.boss, 1.1), base: F.base });
  if (map.birdArena) bossSites.push({ key: 'cliff', Z: grow(map.birdArena, 1.2), base: map.birdArena.base });
} else if (RIFT && !INTRO && !TITLE) bossSites.push({ key: 'riftGods', Z: map.zones.boss, base: 0 });
else if (BD && map.zones.boss && !INTRO && !TITLE && !ENDING) bossSites.push({ key: MAPNAME, Z: map.zones.boss, base: 0 });
// 보스 가는 길: 아직 잠재우지 못한 큰 것의 자리 가까이에선 검은 숨이 짙어져, 길을 막아서는 무리가 잇따라 나온다
const DONE_KEY = { yeongsil: 'giantDone', wind: 'windDone', final: 'finalDone', cliff: 'birdDone' };
const gauntlet = { t: 0, warned: {} };
function updateGauntlet(dt) {
  if (saved.peace || !bossSites.length || cut?.active() || cine.busy()) return; // (at peace no band of 잡귀 bars the way)
  gauntlet.t -= dt; if (gauntlet.t > 0) return; gauntlet.t = 1;
  for (const b of bossSites) {
    if (saved[DONE_KEY[b.key]] || b.inst?.st.started) continue;
    const dx = b.Z.x - (player.fx + 0.5), dy = b.Z.y - (player.fy + 0.5), d = Math.hypot(dx, dy), edge = Math.max(b.Z.rx, b.Z.ry) + 2;
    if (d > 42 || d < edge) continue;
    if (!gauntlet.warned[b.key]) { gauntlet.warned[b.key] = 1; toast('검은 숨이 짙어진다', '큰 것이 가까이 있다 · 길을 막아서는 것들을 뚫고 나아가자'); shakeV.a = Math.max(shakeV.a, 0.15); }
    b.wave = (b.wave ?? 0) - 1; if (b.wave > 0) continue;
    const near = combat.enemies.filter((e) => !e.dying && Math.hypot(e.x - player.fx, e.y - player.fy) < 16).length;
    if (near >= 6) continue;
    b.wave = 7 + Math.random() * 3; // every few seconds: a band in the way, thicker the closer you come
    const n = 2 + (d < 24 ? 1 : 0) + (bossPower() > 1.1 ? 1 : 0), ux = dx / d, uy = dy / d;
    for (let k = 0; k < n; k++) {
      const along = 6 + Math.random() * 4, side = (k - (n - 1) / 2) * 1.8, ex = player.fx + 0.5 + ux * along - uy * side, ey = player.fy + 0.5 + uy * along + ux * side;
      if (!canStand(Math.floor(ex), Math.floor(ey))) continue;
      const kind = k === 0 && d < 30 ? 'brute' : Math.random() < 0.4 ? 'jar' : 'grunt';
      const e = combat.spawn(ex, ey, kind); e.hp = Math.round(e.hp * (1 + (bossPower() - 0.85) * 0.8));
    }
  }
}
// 싸움터는 비워 둔다: 억새·나무·바위 장식이 큰 것과의 싸움을 가리지 않게
if (map.open && bossSites.length) { map.keep ??= new Uint8Array(map.W * map.H);
  for (const b of bossSites) { const Z = b.Z; for (let y = Math.floor(Z.y - Z.ry - 2); y <= Z.y + Z.ry + 2; y++) for (let x = Math.floor(Z.x - Z.rx - 2); x <= Z.x + Z.rx + 2; x++) if (map.inb(x, y) && ((x + 0.5 - Z.x) / (Z.rx + 1.5)) ** 2 + ((y + 0.5 - Z.y) / (Z.ry + 1.5)) ** 2 <= 1) map.keep[map.idx(x, y)] = 1; } }
function pickBoss() { // the boss whose place you are at (made the first time you come near)
  if (CAVE) return;
  let best = null, bd = 1e9;
  for (const b of bossSites) { const d = Math.hypot(player.fx + 0.5 - b.Z.x, player.fy + 0.5 - b.Z.y); if (d < bd) { bd = d; best = b; } }
  if (!best || bd > 45) { boss = bossSites.find((b) => b.inst?.st.started)?.inst ?? null; return; }
  best.inst ??= makeBoss(best.key, best.Z, best.base);
  boss = best.inst;
}
// the last boss falls: the ending plays back in the village
function finishGame() {
  setTimeout(() => say('검은 숨의 근원', [
    ['검은 숨이 연기처럼 흩어지고, 그 자리에 작은 빛 한 줌이 남았다.', ''],
    ['빛은 오래전 바다에서 돌아오지 못한 숨들이었다. 숨들은 바다 쪽으로 천천히 흘러갔다.', ''],
  ], () => {
    leaving = true;
    const state = gatherState({ map: ISLAND ? 'jeju' : 'village', spawn: ISLAND ? [vx(26), vy(9)] : [50, 11], dir: 'down', ending: true, hours: 17.4, finalDone: true });
    sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame({ ...state, ending: false, endingSeen: true }, true);
    cine.irisClose(() => { location.href = location.pathname; }, 1.6);
  }), 1200);
}
// wind pushing the player: the boss's suction, the gale gully. A 돌담 (or any solid) upwind shelters you.
const extPush = { x: 0, y: 0 };
// the lee of a wall: up to five tiles downwind of anything solid, one row either side
let galeRockSet = null;
function inLee(px, py) {
  galeRockSet ??= new Set((map.zones?.galeRocks ?? []).map(([x, y]) => `${x},${y}`));
  for (let x = Math.floor(px); x <= Math.floor(px + 5); x++) for (let y = Math.floor(py - 1); y <= Math.floor(py + 1); y++) if (world.solids.has(`${x},${y}`) || galeRockSet.has(`${x},${y}`)) return true;
  return false;
}
// the gale breathes: a lull, a warning (the 억새 lie down), then a gust nothing on foot can walk into
let galeClock = 0, galeBeat = 0;
function galePhase() { const p = galeClock % 5.0; return p < 2.0 ? 0 : p < 2.9 ? 1 : 2; }
function shelteredFrom(px, py, sx, sy) { // is there something solid on the line from the source to you (within 3 tiles of you)?
  const dx = sx - px, dy = sy - py, d = Math.hypot(dx, dy) || 1;
  for (let k = 0.6; k <= Math.min(3, d); k += 0.4) { const x = Math.floor(px + (dx / d) * k), y = Math.floor(py + (dy / d) * k); if (world.solids.has(`${x},${y}`) || map.walls.has(`${x},${y}`)) return true; }
  return false;
}
const AREA = ISLAND ? ['탐라', '제주 · 조선의 겨울'] : VILLAGE ? ['하도리', '제주목 동쪽 하도 · 할망이 살던 바닷가 마을'] : CAVE ? ['불의 신당', '거문오름 용암동굴계'] : NEWAREA ? NEWAREA.title : ['오름 들녘', '억새 들판 · 제주마 목장 · 본향당'];
let wisps = null;
const mapui = createMapUI({ map, W, H, player, saved, mapName: MAPNAME, areaName: AREA[0], npcs, getEnemies: () => combat.enemies, goal: () => { try { return storyGoal(); } catch (e) { console.error(e); return null; } },
  region: () => region, extraIcons: () => [...bossSites.map((b) => ({ x: b.Z.x, y: b.Z.y, t: saved[BOSSDEF[b.key]?.flag] ? 'done' : 'boss' })), ...(isleShrines?.icons() ?? []), ...(sea?.sites() ?? []), ...(memo?.icons() ?? []), ...(udoGate && !udoGate.broken ? [{ x: udoGate.x + 0.5, y: udoGate.y - 1, t: 'gate' }] : [])] });
hud();

// ---------------- time
const date = params.get('date') ? new Date(params.get('date')) : new Date();
let hours = TITLE ? 16.95 : ENDING ? 17.4 : INTRO ? 8.2 : params.has('t') ? parseFloat(params.get('t')) : (saved.hours ?? 16.2);

// ---------------- movement (grid, Pokémon style)
function blocked(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  if ((WATER(map.at(x, y)) && !combat?.canSwim(map.at(x, y))) || map.walls.has(`${x},${y}`) || world.solids.has(`${x},${y}`)) return true;
  if (Math.abs(map.height(x, y) - map.height(player.tx, player.ty)) > 0.55) return true; // too steep
  if (world.horses.some((h) => !h.ridden && h.tx === x && h.ty === y)) return true;
  return npcs.some((n) => n.actor.tx === x && n.actor.ty === y);
}
const keys = {};
addEventListener('pointerdown', () => unlock());
const settings = createSettings({ onSave: () => saveGame(gatherState()), onTitle: () => { saveGame(gatherState(), true); setActiveSlot(-1); location.href = location.pathname; }, canSave: () => SLOT >= 0 && !TEST && !INTRO, inTutorial: () => !!INTRO,
  onQuit: () => { setActiveSlot(-1); location.href = location.pathname; }, onSkipTutorial: () => intro?.skip(), onHome: () => goHome(), canHome: () => !INTRO && !TITLE && !ENDING, gfx: () => gfxEco, onGfx: (eco) => setGfx(eco), onChange: () => { const h = document.querySelector('#help'); if (h) h.textContent = settings.helpText(); } });
{ const h = document.querySelector('#help'); if (h) h.textContent = settings.helpText(); }

// 섬의 삶: 들판의 검은 숨(높이 따라), 꼭대기 보따리, 산비탈의 표고·더덕
const BUNDLE_ICON = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); const R = ['......cc........', '.....c..c.......', '....aaaaaa......', '..aaabaaabaa....', '.aabaaaaaabaa...', '.aaaaaaaaaaaa...', '.abaaaabaaaba...', '.aaaaaaaaaaaa...', '..aabaaaabaa....', '...aaaaaaaa.....', '....dddddd......', '...dddddddd.....']; const P = { a: '#8a2a3a', b: '#c84a5a', c: '#d8a030', d: '#4c515c' }; R.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) { g.fillStyle = P[ch]; g.fillRect(x, y + 2, 1, 1); } })); return c.toDataURL(); })();
const life = ISLAND && !INTRO && !TITLE && !ENDING ? createIslandLife({ scene, map, world, player, combat, bag, toast, hud, stats, home: [vx(17), vy(22)], icon: BUNDLE_ICON, calm: () => !!saved.peace,
  late: () => MAIN_SKILLS.every((k) => combat.st.skills.includes(k)), grow: () => combat.bless(2, 0), onHalla: () => { const G = bag.gear; if (!G.owned.includes('armor:halla')) G.owned.push('armor:halla'); G.dura.halla = economy.GEAR.armor.halla.dura; G.armor = 'halla'; economy.drawArms(); }, fanfare: (o) => cine.fanfare(o), spark: (p, n, k) => combat.fx(p, n, k) }) : null;
// 길의 사람들: 섬의 길을 오가는 나그네와 마을 어귀의 장돌뱅이 (가까이 가면 나타나고, 말을 걸면 소식을 들려준다)
const FOLK_LOOKS = ['bobu', 'moksa', 'samchon', 'otjip', 'yut', 'okja'];
const FOLK_LINES = [
  [['날 춥수다. 한라산엔 눈이 하영 왔댄 헙디다.', '날이 춥네요. 한라산엔 눈이 많이 왔다더군요.']],
  [['검은 숨 따문에 밤길은 안 댕겨마씸.', '검은 숨 때문에 밤길은 안 다녀요.']],
  [['오일장 가는 길이우다. 귤 팔앙 쌀 사젠마씸.', '오일장 가는 길이에요. 귤 팔아서 쌀 사려고요.']],
  [['오름 꼭대기에 누게가 보따리 놔뒀댄 헙디다. 높은 디일수록 좋은 게 있댄.', '오름 꼭대기에 누가 보따리를 놔뒀다더군요. 높은 곳일수록 좋은 게 있대요.']],
  [['당에 가믄 머리 써사 헙니다. 신덜이 시험을 낸댄 마씸.', '당에 가면 머리를 써야 해요. 신들이 시험을 낸대요.']],
  [['물허벅 지엉 물 길레 감수다. 용천수가 따뜻허우다.', '물허벅 지고 물 길으러 가요. 용천수가 따뜻해요.']],
  [['말 몰앙 목장 가는 중이우다. 말은 해치지 맙서예.', '말 몰고 목장 가는 중이에요. 말은 해치지 마세요.']],
  [['비탈에 표고버섯이영 더덕이 숨어 이수다. 배고프믄 캐 먹읍서.', '비탈에 표고버섯이랑 더덕이 숨어 있어요. 배고프면 캐 드세요.']],
  [['산에 올라갈수록 검은 숨이 짙어마씸. 조심헙서.', '산에 올라갈수록 검은 숨이 짙어요. 조심하세요.']],
];
const folk = [];
let folkT = 0;
const folkMarts = ISLAND && !INTRO && !TITLE && !ENDING ? (map.places ?? []).filter((p) => (p.kind === 'village' || p.kind === 'port') && !map.distMask?.[map.idx(Math.round(p.x), Math.round(p.y))]).map((p) => {
  let best = null, bd = 99; for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) { const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy; if (!map.inb(x, y) || !map.road[map.idx(x, y)]) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = [x + 1, y]; } }
  return best ? { x: best[0], y: best[1], name: p.name, a: null } : null; }).filter(Boolean) : [];
function updateFolk(dt) {
  if (!ISLAND || INTRO || TITLE || ENDING) return;
  for (const f of folk) { // walk on along the road
    const a = f.a, dx = f.to[0] - a.fx, dy = f.to[1] - a.fy, d = Math.hypot(dx, dy);
    if (talkingTo === f || d < 0.05) {
      if (talkingTo !== f) { const opts = []; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = f.to[0] + ox, y = f.to[1] + oy; if (map.inb(x, y) && map.road[map.idx(x, y)] && !f.seen.includes(`${x},${y}`)) opts.push([x, y]); } f.to = opts.length ? opts[Math.floor(Math.random() * opts.length)] : f.seen.length ? f.seen.shift().split(',').map(Number) : f.to; f.seen.push(`${f.to[0]},${f.to[1]}`); if (f.seen.length > 10) f.seen.shift(); }
      a.moving = 0;
    } else { const st = Math.min(d, dt * 1.5); a.fx += dx / d * st; a.fy += dy / d * st; a.tx = Math.round(a.fx); a.ty = Math.round(a.fy); a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); a.moving = 1; a.place(); }
    a.update(dt, t, talkingTo === f ? 1 : 0);
  }
  for (const m of folkMarts) if (m.a) m.a.update(dt, t, talkingTo === m ? 1 : 0);
  folkT -= dt; if (folkT > 0) return; folkT = 1;
  for (let i = folk.length - 1; i >= 0; i--) if (Math.hypot(folk[i].a.fx - player.fx, folk[i].a.fy - player.fy) > 70 && talkingTo !== folk[i]) { scene.remove(folk[i].a.group); folk.splice(i, 1); }
  if (folk.length < 6) for (let k = 0; k < 30; k++) { // a new traveller somewhere on the road ahead, out of sight
    const a = Math.random() * 6.283, r = 24 + Math.random() * 22, x = Math.round(player.fx + Math.cos(a) * r), y = Math.round(player.fy + Math.sin(a) * r);
    if (!map.inb(x, y) || !map.road[map.idx(x, y)] || map.distMask?.[map.idx(x, y)]) continue;
    const look = FOLK_LOOKS[Math.floor(Math.random() * FOLK_LOOKS.length)];
    folk.push({ a: new Actor(LOOKS[look], x, y, 'down'), to: [x, y], seen: [`${x},${y}`], lines: FOLK_LINES[Math.floor(Math.random() * FOLK_LINES.length)], name: '길 가는 사람' }); break;
  }
  for (const m of folkMarts) { const d = Math.hypot(m.x - player.fx, m.y - player.fy); if (!m.a && d < 60) m.a = new Actor(LOOKS.jangdol, m.x, m.y, 'down'); else if (m.a && d > 90) { scene.remove(m.a.group); m.a = null; } }
}
// 불턱의 해녀들과 마을 아이들: 바닷가 마을마다 돌로 둘러친 불턱에서 불을 쬐는 해녀 둘셋, 어귀에서 제기를 차는 아이들
const BUL_LINES = [
  [['물 우이 칩다. 불 좀 쬐영 가라.', '물 위가 춥다. 불 좀 쬐고 가거라.'], ['상군은 숨이 질어사 허주. 욕심은 짧아사 허고.', '상군은 숨이 길어야 하지. 욕심은 짧아야 하고.']],
  [['요새 바당이 검어졌져. 소라도 전복도 숨어 불엇어.', '요새 바다가 검어졌어. 소라도 전복도 숨어 버렸어.'], ['순덕 삼춘 소식은 들었주? 아이고, 그 좋은 상군이…', '순덕 삼춘 소식은 들었지? 아이고, 그 좋은 상군이…']],
  [['테왁은 숨 고를 때 붙잡는 거여. 목숨줄이주.', '테왁은 숨 고를 때 붙잡는 거야. 목숨줄이지.'], ['물에 들 땐 할망바당은 냉겨두는 거여. 늙은 해녀덜 몫이라.', '물에 들 때 얕은 할망바당은 남겨 두는 거야. 늙은 해녀들 몫이라.']],
  [['호오이— 저 소리 들리멘? 숨비소리여.', '호오이— 저 소리 들리니? 숨비소리야.'], ['물속에서 참았던 숨을 한꺼번에 내쉬는 소리주.', '물속에서 참았던 숨을 한꺼번에 내쉬는 소리지.']],
];
const KID_LINES = [
  [['제기 차는 거 봐! 열 번 넘었져!', '제기 차는 거 봐! 열 번 넘었어!']],
  [['우리 어멍도 해녀라. 나도 커서 상군 될 거여.', '우리 엄마도 해녀야. 나도 커서 상군 될 거야.']],
  [['오름 꼭대기에 보따리 이신 거 알아? 나는 못 올라가 봤주.', '오름 꼭대기에 보따리 있는 거 알아? 나는 못 올라가 봤어.']],
];
const KID_LOOK = (i) => ({ skin: [0xd0a07c, 0xc8946e, 0xd8aa86][i % 3], hair: 0x1e1a1c, top: [0xe8e2d4, 0xc8b88a, 0xb06a32][i % 3], bottom: [0xd8cfbd, 0x8c5428, 0xe2dccd][i % 3], shoe: 0xc8b07a, head: i % 2 ? 'bun' : 'hair', jeogori: true, gorum: [0xc8283a, 0x2a5aa8, 0x5a3a22][i % 3], acc: [] });
function bulteokVox() { // a ring of stacked basalt, open toward the land, a little fire inside
  const v = new Vox();
  for (let a = 0; a < Math.PI * 2; a += 0.16) { if (Math.abs(a - Math.PI * 1.5) < 0.5) continue; const x = Math.round(Math.cos(a) * 20), z = Math.round(Math.sin(a) * 20);
    for (let y = 0; y < 9 + ((x * 7 + z * 3) & 3); y++) v.box(x - 1, y, z - 1, x + 1, y, z + 1, [0x3a3e46, 0x2e3238, 0x4a4e56][(x + y + z) & 1 ? 0 : (y & 1) + 1]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05; v.box(Math.round(Math.cos(a) * 3) - 2, 0, Math.round(Math.sin(a) * 3) - 0, Math.round(Math.cos(a) * 3) + 2, 1, Math.round(Math.sin(a) * 3), 0x5a3e26); } // driftwood
  return v;
}
const bulteoks = ISLAND && !INTRO && !TITLE && !ENDING ? (map.places ?? []).filter((p) => (p.kind === 'village' || p.kind === 'port') && !map.distMask?.[map.idx(Math.round(p.x), Math.round(p.y))]).map((p, n) => {
  let best = null, bd = 99; // a flat bit of shore near the village, just above the water
  for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) { const x = Math.round(p.x) + dx, y = Math.round(p.y) + dy; if (!map.inb(x, y)) continue; const i = map.idx(x, y);
    if (WATER(map.typ[i]) || map.road[i] || map.walls.has(`${x},${y}`) || (map.dCoast?.[i] ?? 9) !== 2 || map.distMask?.[i]) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = [x, y]; } }
  return best ? { x: best[0], y: best[1], name: p.name.split(' · ')[0], n, built: null } : null; }).filter(Boolean) : [];
const kidSpots = bulteoks.map((b) => { let k = null; for (let r = 4; r < 12 && !k; r++) for (let a = 0; a < 6.28 && !k; a += 0.5) { const x = Math.round(b.x + Math.cos(a) * r), y = Math.round(b.y + Math.sin(a) * r); if (map.inb(x, y) && !WATER(map.at(x, y)) && !map.walls.has(`${x},${y}`) && !map.distMask?.[map.idx(x, y)] && (map.dCoast?.[map.idx(x, y)] ?? 0) > 3) k = [x, y]; } return k ? { x: k[0], y: k[1], n: b.n, built: null } : null; }).filter(Boolean);
const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.2).multiplyScalar(2.4) });
window.__coast = () => [bulteoks, kidSpots];
function updateCoastFolk(dt) {
  if (!bulteoks.length) return;
  for (const b of bulteoks) {
    const d = Math.hypot(b.x - player.fx, b.y - player.fy);
    if (!b.built && d < 55) {
      const g = new THREE.Group(); const m = voxMesh(bulteokVox(), 1 / 16, [0, 0, 0]); m.castShadow = true; g.add(m);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), fireMat); fire.position.y = 0.25; g.add(fire);
      g.position.set(b.x + 0.5, map.surface(b.x + 0.5, b.y + 0.5), b.y + 0.5); scene.add(g);
      const who = [['okja', -0.9, 0.2, 'right'], ['sang', 0.9, 0.3, 'left'], ['old', 0.1, -0.9, 'down']].slice(0, 2 + (b.n % 2));
      b.built = { g, fire, ppl: who.map(([lk, ox, oy, dir], i) => ({ a: new Actor(LOOKS[lk], b.x + ox, b.y + oy, dir), lines: BUL_LINES[(b.n + i) % BUL_LINES.length], name: `해녀 · ${b.name} 불턱`, sit: true })) };
    } else if (b.built && d > 85) { scene.remove(b.built.g); for (const q of b.built.ppl) scene.remove(q.a.group); b.built = null; }
    if (b.built) { b.built.fire.scale.y = 0.8 + Math.sin(t * 13 + b.n) * 0.15 + Math.sin(t * 7.3) * 0.1; if (Math.random() < dt * 4) combat.fx(new THREE.Vector3(b.x + 0.5, b.built.g.position.y + 0.5, b.y + 0.5), 1, 'gold');
      for (const q of b.built.ppl) q.a.update(dt, t, talkingTo === q ? 1 : 0); }
  }
  for (const k of kidSpots) {
    const d = Math.hypot(k.x - player.fx, k.y - player.fy);
    if (!k.built && d < 50) { k.built = [0, 1].map((i) => { const a = new Actor(KID_LOOK(k.n + i), k.x + i * 1.4, k.y, i ? 'left' : 'right'); a.group.scale.setScalar(0.78); return { a, lines: KID_LINES[(k.n + i) % KID_LINES.length], name: '마을 아이', kid: true, ph: i * 1.7 }; }); }
    else if (k.built && d > 80) { for (const q of k.built) scene.remove(q.a.group); k.built = null; }
    if (k.built) for (const q of k.built) { q.a.place(); q.a.group.scale.setScalar(0.78); q.a.group.position.y += Math.max(0, Math.sin(t * 5 + q.ph)) * 0.18; q.a.update(dt, t, talkingTo === q ? 1 : 0); } // 제기차기: little hops
  }
}
function talkCoast(fx, fy) {
  const all = [...bulteoks.flatMap((b) => b.built?.ppl ?? []), ...kidSpots.flatMap((k) => k.built ?? [])];
  const q = all.find((p) => Math.abs(p.a.fx - fx) < 0.9 && Math.abs(p.a.fy - fy) < 0.9);
  if (!q) return false;
  talkingTo = q; q.a.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.dir];
  say(q.name, q.lines, () => { talkingTo = null; stats.inc('talks'); }); return true;
}
function talkFolk(fx, fy) {
  if (talkCoast(fx, fy)) return true;
  const f = folk.find((q) => Math.abs(q.a.fx - fx) < 0.8 && Math.abs(q.a.fy - fy) < 0.8);
  if (f) { talkingTo = f; f.a.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.dir]; say(f.name, f.lines, () => { talkingTo = null; stats.inc('talks'); }); return true; }
  const m = folkMarts.find((q) => q.a && Math.abs(q.x - fx) < 0.8 && Math.abs(q.y - fy) < 0.8);
  if (m) { talkingTo = m; m.a.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.dir]; say(`장돌뱅이 · ${m.name.split(' · ')[0]} 어귀`, [['어서 옵서. 먼 길 가는 사람헌티 필요한 건 다 이수다.', '어서 오세요. 먼 길 가는 사람에게 필요한 건 다 있어요.']], () => { talkingTo = null; economy.market(); }); return true; }
  return false;
}
// 바닷속: 자맥질(C)로 물속 바닥까지 · 물질 · 용왕 제단 · 할망의 마지막 물질
const sea = ISLAND && !INTRO && !TITLE && !ENDING ? createUndersea({ scene, map, world, player, combat, bag, saved, toast, hud, say, stats, home: [vx(26), vy(shoreRow(26))], swim: (t2) => combat.canSwim(t2),
  weatherHide: (on) => { weather.hide(on); sky.dome.visible = !on; }, reward: (site) => shrineReward(site), breathMul: () => Math.max(0.3, 1 + (mergeFx(closet.fx(), economy.fx()).waterBreath ?? 0)),
  onStory: () => halmangMemory(), onSee: (k) => { if (k === 'turtle') dex.found('fish', '붉은바다거북'); else if (k === 'jwichi') dex.found('fish', '쥐치'); else if (k === 'beng') dex.found('fish', '벵에돔'); else dex.found('beast', k); } }) : null;
window.__sea = sea;
// 숨탄것들: 노루 · 꿩 · 괭이갈매기 · 쇠백로 · 동박새 · 흑돼지 · 남방큰돌고래 · 숭어 · 숨빛 (모두 해치지 않는 것들)
let nightNow = 0;
const fauna = ISLAND && !INTRO && !TITLE && !ENDING ? createFauna({ scene, map, player, night: () => nightNow,
  holy: [...(isleShrines?.sites ?? []).map((s) => [s.cx + 0.5, s.cy - 3.5]), ...(map.places ?? []).filter((p) => /당|신목|곶자왈|비자림/.test(p.name ?? '')).map((p) => [p.x, p.y])],
  splash: (x, z) => { combat.fx(new THREE.Vector3(x, 0.15, z), 6, 'holy'); if (Math.hypot(x - player.fx, z - player.fy) < 14) sfx('splash'); },
  sound: (k) => sfx(k),
  onSee: (k) => { if (!bag.dex?.beast?.[k] || bag.dex.beast[k] < 2) { dex.found('beast', k); } } }) : null;
window.__fauna = fauna;
// 깨어난 신의 황금 상: 네 보스를 깨운 자리마다 그 모습이 금빛으로 남는다 (뱀은 김녕사굴 입구에)
const GOLD = [0xb8862a, 0xd8a838, 0xf0c858, 0xffe08a];
function goldStatue(kind) {
  const v = new Vox(), gc = (x, y, z) => GOLD[Math.min(3, Math.floor((y / 40 + Math.sin(x * 0.7 + z * 0.5) * 0.25 + 0.5) * 4))];
  v.box(-9, 0, -9, 9, 3, 9, (x, y, z) => [0x3a3e46, 0x4c515c][(x + z) & 1]); v.box(-7, 4, -7, 7, 5, 7, 0x2e3036); // a basalt plinth
  if (kind === 'snake') { for (let a = 0; a < Math.PI * 5; a += 0.12) { const r = 6 - a * 0.28, y = 6 + a * 1.6; v.ball(Math.cos(a) * r, y, Math.sin(a) * r, 2.2, 2.2, 2.2, gc); } v.ball(0, 32, 2, 3.2, 2.6, 4, gc); v.set(-2, 33, 5, 0x2a1a08); v.set(2, 33, 5, 0x2a1a08); }
  else if (kind === 'bird') { v.ball(0, 16, 0, 4.5, 6, 5, gc); v.ball(0, 25, 3, 3, 3, 3, gc); v.box(-1, 25, 6, 1, 26, 9, GOLD[3]); for (const sx of [-1, 1]) for (let k = 0; k < 14; k++) v.box(sx * (4 + k), 18 + Math.round(k * 0.6), -2, sx * (4 + k), 19 + Math.round(k * 0.6), 2 - Math.floor(k / 5), gc); v.box(-1, 6, 0, 1, 10, 0, gc); }
  else if (kind === 'giant') { v.box(-5, 6, -3, 5, 22, 3, gc); v.ball(0, 27, 0, 4, 4.5, 4, gc); for (const sx of [-1, 1]) { v.box(sx * 6, 12, -2, sx * 8, 22, 2, gc); v.box(sx * 2 - 1, 6, -2, sx * 2 + 1, 6, 2, gc); } v.set(-2, 28, 4, 0x2a1a08); v.set(2, 28, 4, 0x2a1a08); }
  else { for (let y = 6; y < 36; y++) { const r = 1.5 + (y - 6) * 0.22, a = y * 0.5; for (let k = 0; k < 3; k++) v.ball(Math.cos(a + k * 2.1) * r, y, Math.sin(a + k * 2.1) * r, 1.2, 0.6, 1.2, gc); } } // the whirlwind, caught in gold
  const g = new THREE.Group(); const m = voxMesh(v, 1 / 16, [0, 0, 0]); m.castShadow = true; g.add(m);
  const l = new THREE.PointLight(0xffd070, 2.2, 6, 1.6); l.position.y = 1.6; g.add(l);
  return g;
}
const statues = [];
function placeStatues() {
  if (!ISLAND || INTRO || TITLE || ENDING) return;
  const want = [['snake', saved.bossDone, () => { const e = map.exits?.find((q) => q.to === 'cave'); return e ? [e.tiles[0][0] + 3, e.tiles[0][1] + 2] : null; }],
    ['bird', saved.birdDone, () => map.birdArena && [Math.round(map.birdArena.x), Math.round(map.birdArena.y)]], ['giant', saved.giantDone, () => { const z = ZB('yeongsil'); return z && [Math.round(z.x), Math.round(z.y)]; }], ['wind', saved.windDone, () => { const z = ZB('wind'); return z && [Math.round(z.x), Math.round(z.y)]; }]];
  for (const [kind, done, where] of want) {
    if (!done || statues.some((q) => q.kind === kind)) continue;
    const p = where(); if (!p) continue;
    const g = goldStatue(kind); g.position.set(p[0] + 0.5, map.surface(p[0] + 0.5, p[1] + 0.5), p[1] + 0.5); scene.add(g); world.solids.add(`${p[0]},${p[1]}`);
    statues.push({ kind, g, l: g.children[1] });
  }
}
setTimeout(placeStatues, 0);
// 할망의 마지막 물질: 궤 끝의 숨구멍에서 할망의 테왁과 빗창을 찾는다 — 짧은 기억의 장면, 그리고 할망의 빗창
function halmangMemory() {
  const E = sea.caveEndPos?.();
  cut.play(async (c) => {
    c.bars(true);
    if (E) { // the pocket of air at the end of the 궤: her float, lit blue, slowly turning in the dark water
      player.fx = E.x - 0.5; player.fy = E.z - 0.5 + 1.5; player.dir = 'up'; player.place(); // facing her float
      const P = player.group.position; // from behind her shoulder: the grandchild, and ahead of them the float glowing in the dark water
      await c.shot([P.x + 1.8, P.y + 5.4, P.z + 7.2], [E.x, E.y + 0.2, E.z]);
      c.shot([P.x + 1.2, P.y + 4.4, P.z + 5.8], [E.x, E.y + 0.2, E.z], 12, (k) => k);
      sfx('sumbi'); c.fade(0.32, 2.2, true); // the haze of remembering, never a blank white
    } else { sea.exit(true); await c.fade(0.6, 0.8, true); sfx('sumbi'); }
    await c.narr('궤 끝의 작은 숨구멍. 거기, 주황빛 테왁 하나와 손때 묻은 빗창이 있었다.', '', 4.2);
    await c.say('@voice', '물속에선 욕심 내지 말라. 숨이 남았을 때 올라오는 게 상군이란다.', '— 순덕 할망의 목소리');
    await c.say('@voice', '그날은… 검은 물이 너무 빨리 밀려왔지. 그래서 여기 숨을 남겼단다. 네가 올 줄 알았으니까.', '');
    await c.say('@voice', '이 빗창을 가져가거라. 전복 대신, 이번엔 검은 숨을 떼어 내렴.', '');
    await c.fade(1, 1.6, true); // rising toward the light
    sea.exit(true);
    await c.narr('호오이—', '물 위로 떠오르며, 할망의 숨비소리를 처음으로 따라 불렀다.', 4);
    await c.fade(0, 1.2, true);
  }).then(() => {
    economy.giveWeapon('halmang', true);
    bag.sum = (bag.sum ?? 0) + 1; hud(); stats.inc('story');
    cine.fanfare({ icon: SKILL_ICONS.heom, kicker: '할망의 마지막 물질', title: '순덕 할망의 빗창', desc: `공격 +90% · 물속에서 숨이 덜 찬다 · 숨결 ${bag.sum} / 40` });
  });
}
const marks = ISLAND && !INTRO && !TITLE && !ENDING ? createLandmarks({ scene, map, world, player, paintSign, eco: () => gfxEco }) : null; // 명소
// 추모의 길 (이세계에서 돌아온 뒤의 섬): 4·3의 동백 숲, 그리고 2026년 연동 · 남원 · 한림
memo = ISLAND && saved.trueDone && !INTRO && !TITLE && !ENDING ? createMemorials({ scene, map, world, player, camera, bag, VM, voxMesh, E: 1 / 8, paintSign, say, choose, toast: (a, b) => toast(a, b), onRemember: () => { stats.inc('story'); hud(); } }) : null;
// 숨결 마흔 줌 · 검은 기운이 걷힌 뒤: 우도의 빛기둥 (네 신을 다시 잠재울 때까지), 그 뒤엔 분화구의 정낭 문 (이세계에서 돌아올 때까지)
const peaceFx = ISLAND ? createPeaceFx(scene, (x, z) => map.surface(x, z)) : null;
if (ISLAND && !INTRO && !TITLE && !ENDING && saved.peace && !saved.trueDone && DIST('final')?.zones?.boss) { const Zf = DIST('final').zones.boss; omen = createOmen(scene, Zf.x, Zf.y, map.surface(Zf.x, Zf.y)); }
if (ISLAND && !INTRO && !TITLE && !ENDING && saved.finalDone) openUdoGate(false, !saved.peace || !!saved.trueDone); // rubble until the breath is whole · a gate after · rubble again once the other world is gone
if (RIFT) { const g = map.gate; riftGate = { x: g.x, y: g.y, y0: 0, gate: createGate(scene, { x: g.x + 0.5, z: g.y + 0.5, y: 0, xray: applyXray }), k: 1 }; world.solids.add(`${g.x - 2},${g.y}`); world.solids.add(`${g.x + 2},${g.y}`); }
if (RIFT && !saved.riftSeen && !TITLE) { saved.riftSeen = true; setTimeout(riftArrival, 700); }
// 숨결 마흔 줌이 모두 돌아오고, 우도의 근원도 쓰러진 뒤 — 섬의 검은 기운이 모두 걷힌다
function startPeace() {
  saved.peace = true;
  const P = player.group.position.clone();
  for (const e of [...combat.enemies]) if (!e.dying) { combat.fx(new THREE.Vector3(e.x, map.surface(e.x, e.y) + 0.6, e.y), 16, 'holy'); combat.despawn(e); }
  const Zf = ZB('final');
  cut.play(async (c) => {
    c.bars(true); fogHold = [420, 1700];
    await c.shot([P.x, P.y + 5.5, P.z + 9], [P.x, P.y + 0.8, P.z], 1.4);
    peaceFx.play(P.x, P.z, 78); sfx('sumbi');
    c.shot([P.x, P.y + 44, P.z + 50], [P.x, P.y, P.z - 8], 10, (k) => k);
    await c.wait(1.4);
    await c.narr('마흔 줌의 숨결이 모두 섬으로 돌아왔다.', '오름마다, 바당마다, 돌담 틈마다 숨이 다시 돈다', 4.4);
    sfx('glow');
    await c.chapter('', '검은 기운이 걷혔다', '이제 섬에는 잡귀가 나오지 않는다 · 하늘도 내내 맑다', 4.4);
    if (Zf) { // …and then, from across the water
      const U = new THREE.Vector3(Zf.x, map.surface(Zf.x, Zf.y), Zf.y);
      omen ??= createOmen(scene, U.x, U.z, U.y); omen.show();
      const dir = U.clone().sub(P).setY(0).normalize(), from = P.clone().addScaledVector(dir, -16).add(new THREE.Vector3(0, 20, 0));
      await c.shot([from.x, from.y, from.z], [U.x, U.y + 26, U.z], 3.2);
      shakeV.a = 0.6; sfx('roar');
      await c.say('@voice', '…그런데.', '');
      await c.narr('바다 건너 우도 쪽에서, 다시 불길한 기운이 느껴진다.', '분화구의 무너진 돌기둥에 — 다시 빛이 들어왔다', 4.8);
    }
    await c.fade(1, 0.8); fogHold = null; await c.fade(0, 0.8);
  }, { onSkip: () => { fogHold = null; if (Zf) { omen ??= createOmen(scene, Zf.x, Zf.y, map.surface(Zf.x, Zf.y)); omen.show(); } } }).then(() => {
    fogHold = null;
    openUdoGate(true); // the rubble in the crater stands up again: a gate, lit
    boss = null; questKey = ''; saveGame(gatherState(), true);
    setTimeout(() => cine.areaTitle('우도의 불길한 기운', '분화구의 문이 열렸다 · J 퀘스트', 4.5), 600);
  });
}
window.__marks = marks;
window.__life = life; window.__marks = marks; setTimeout(() => { window.__isle = isleShrines; }, 0);
// 흩어진 숨결
{
  const sealed = new Set([...(map.zones?.boss?.door ?? []), ...(map.zones?.seal ?? [])].map(([x, y]) => `${x},${y}`));
  const exitTile = (x, y) => map.exits?.some((e) => e.tiles ? e.tiles.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) <= 2) : Math.abs(y - e.y) <= 2 && x >= e.x0 - 2 && x <= e.x1 + 2);
  const Z = map.zones?.boss;
  wisps = INTRO || TITLE || ENDING ? null : createWisps({
    scene, map, world, W, H, bag, mapName: MAPNAME, player, hud, toast, onCollect: () => stats.add('picks', 'wisp'), spark: (p, n, k) => combat.fx(p, n, k),
    spots: life ? (n) => life.wispSpots(n) : null, areas: ISLAND || CAVE ? ['jeju', 'cave'] : null,
    passable: (x, y, fx, fy) => x >= 0 && y >= 0 && x < W && y < H && !map.walls.has(`${x},${y}`) && !world.solids.has(`${x},${y}`) && !sealed.has(`${x},${y}`) && !WATER(map.at(x, y)) && Math.abs(map.height(x, y) - map.height(fx, fy)) <= 0.55,
    forbidden: (x, y) => exitTile(x, y) || items.some((i) => i.x === x && i.y === y) || (Z && ((x - Z.x) / Z.rx) ** 2 + ((y - Z.y) / Z.ry) ** 2 < 1.2),
  });
}
// 신당의 힘 설명 (I)
const skillInfo = createSkillInfo({ skills: () => combat.st.skills, current: () => combat.st.skills[combat.st.sel], blocked: () => !!dq || !!choiceCb || closet.isOpen() || economy.isOpen() || dex.isOpen() || qlog.isOpen() || stats.isOpen() || mapui.isOpen() || settings.isOpen() || INTRO });
// ---------------------------------------------------------------- 메뉴 (Tab): the six screens behind one key
const HUB = [
  { id: 'map', name: '지도', open: () => mapui.open(), close: () => mapui.close(), is: () => mapui.isOpen() },
  { id: 'quest', name: '퀘스트', open: () => qlog.open(), close: () => qlog.close(), is: () => qlog.isOpen() },
  { id: 'closet', name: '옷장', open: () => closet.open('closet'), close: () => closet.close(), is: () => closet.isOpen() && closet.st.mode === 'closet' },
  { id: 'dex', name: '도감', open: () => dex.open(), close: () => dex.close(), is: () => dex.isOpen() },
  { id: 'skill', name: '힘', open: () => skillInfo.open(), close: () => skillInfo.close(), is: () => skillInfo.isOpen() },
  { id: 'stats', name: '통계', open: () => stats.open(), close: () => stats.close(), is: () => stats.isOpen() },
];
const hubEl = document.createElement('div'); hubEl.id = 'hub'; hubEl.className = 'hide'; document.body.appendChild(hubEl);
let hubLast = 0;
// 방향키만으로 메뉴 전체를: 0 = 메뉴 탭 줄(←→ 페이지), 1 = 페이지 안 종류 줄(←→ 종류), 2 = 목록(↑↓ 고르기). ↑ 로 한 줄씩 올라가고 ↓ 로 내려간다
const PAGE = {
  map: { sub: false, list: false },
  quest: { sub: false, list: true, top: () => qlog.atTop(), m: () => qlog },
  closet: { sub: true, list: true, top: () => closet.st.row === 0, m: () => closet },
  dex: { sub: true, list: true, top: () => dex.atTop(), m: () => dex },
  skill: { sub: true, list: false, m: () => skillInfo },
  stats: { sub: true, list: true, top: () => stats.atTop(), m: () => stats },
};
let hubF = 0;
function hubStep(d) {
  const cur = HUB.findIndex((h) => h.is());
  if (cur >= 0) HUB[cur].close();
  const next = cur < 0 ? hubLast : (cur + d + HUB.length) % HUB.length;
  hubLast = next; HUB[next].open(); sfx('blip');
  if (cur < 0) hubF = PAGE[HUB[next].id].list ? 2 : PAGE[HUB[next].id].sub ? 1 : 0; // opening: straight into the page; ↑ climbs to the menu tabs
  else hubF = 0; // turning pages: stay on the menu tabs
  drawFocus();
}
function drawFocus() {
  const open = HUB.some((h) => h.is());
  document.body.dataset.mf = open ? ['hub', 'sub', 'list'][hubF] : '';
  hubEl.classList.toggle('focus', open && hubF === 0);
  hubEl.dataset.k = '';
}
function hubArrow(hc, e) { // returns true when the arrow was used by the menu
  const id = HUB[hc].id, P = PAGE[id], k = e.code, fwd = (c) => P.m?.().key(c);
  if (k === 'ArrowLeft' || k === 'ArrowRight') {
    if (hubF === 0) { if (!e.repeat) hubStep(k === 'ArrowRight' ? 1 : -1); return true; }
    if (hubF === 1) { fwd(k); sfx('blip'); return true; }
    if (id === 'dex') fwd(k === 'ArrowRight' ? 'KeyD' : 'KeyA'); else if (P.sub) fwd(k); // in a list: the dex grid moves; others turn the kinds
    return true;
  }
  if (k === 'ArrowDown') {
    if (hubF === 0) { const f = P.sub ? 1 : P.list ? 2 : 0; if (f !== hubF) { hubF = f; sfx('blip'); } }
    else if (hubF === 1) { if (P.list) { hubF = 2; sfx('blip'); } }
    else fwd(k);
    drawFocus(); return true;
  }
  if (k === 'ArrowUp') {
    if (hubF === 2) { if (P.top()) { hubF = P.sub ? 1 : 0; sfx('blip'); } else fwd(k); }
    else if (hubF === 1) { hubF = 0; sfx('blip'); }
    drawFocus(); return true;
  }
  return false;
}
function drawHub() {
  const cur = HUB.findIndex((h) => h.is());
  if (cur < 0) { if (!hubEl.classList.contains('hide')) { hubEl.classList.add('hide'); document.body.dataset.mf = ''; } return; }
  const html = `<kbd>${hubF === 0 ? '← →' : '↑'}</kbd>${HUB.map((h, i) => `<span class="${i === cur ? 'on' : ''}">${h.name}</span>`).join('')}<small>Tab 닫기</small>`;
  if (hubEl.dataset.k !== `${cur}${hubF}`) { hubEl.innerHTML = html; hubEl.dataset.k = `${cur}${hubF}`; }
  hubEl.classList.toggle('focus', hubF === 0); document.body.dataset.mf = ['hub', 'sub', 'list'][hubF];
  hubEl.classList.remove('hide');
}
// 퀘스트 목록 (J)
const qlog = createQuestLog({ mapName: MAPNAME, toast, dist: (q) => { try { const g = q.target?.(); return g ? Math.round(Math.hypot(g.x - (player.fx + 0.5), g.y - (player.fy + 0.5))) : null; } catch (e) { return null; } }, storyLocked: () => !!mainQuest(), list: () => questList(), tracked: () => bag.track ?? null, setTracked: (id) => { bag.track = id; questKey = ''; } });
addEventListener('keydown', (ev) => {
  if (!ev.code) return; // autofill and IME send key events without a code
  unlock();
  if (TITLE) return;
  if (settings.isOpen()) { ev.preventDefault(); if (!ev.repeat) settings.handle(ev.code); return; }
  if (memo?.isOpen()) { ev.preventDefault(); if (!ev.repeat || ev.code.startsWith('Arrow')) memo.key(ev.code); return; } // 추모의 자리 안내
  const e = { code: settings.remap(ev.code), repeat: ev.repeat, preventDefault: () => ev.preventDefault() };
  // Esc / P only opens settings when nothing else is on screen; otherwise it closes that thing first
  const overlay = dq || closet.isOpen() || mapui.isOpen() || dex.isOpen() || qlog.isOpen() || stats.isOpen() || skillInfo.isOpen() || growthSel >= 0 || economy.isOpen() || choiceCb || economy.fishing();
  if ((ev.code === 'Escape' || ev.code === 'KeyP') && !overlay) { settings.open(); return; }
  if (ev.code === 'Escape' && economy.fishing() && !economy.isOpen()) { economy.stopFish(); return; }
  if (e.code === 'KeyN' && !e.repeat) { toast(toggleMute() ? '소리 끔' : '소리 켬', 'N'); return; }
  if (ev.metaKey || ev.ctrlKey) return; // shortcuts (⌘-Shift-4 …) are not game input
  keys[e.code] = true;
  if (choiceCb) { e.preventDefault(); if (!e.repeat) choiceKey(e.code); return; }
  if (growthSel >= 0) { e.preventDefault(); if (!e.repeat) growthKey(e.code); return; }
  // Tab: 메뉴 — 지도 · 퀘스트 · 도감 · 옷장 · 통계 · 힘 을 한 곳에서 (Tab 다음 · Shift+Tab 앞 · Esc 닫기)
  if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && !dq && !economy.isOpen() && !INTRO) { const hc = HUB.findIndex((h) => h.is()); if (hc >= 0) HUB[hc].close(); else hubStep(1); } return; } // Tab opens the menu, Tab again closes it
  { // inside the menu: ←→ turns the menu's pages; Q turns a page's own tabs (도감 종류 · 통계 종류 · 옷장 종류)
    const hc = HUB.findIndex((h) => h.is());
    if (hc >= 0 && !economy.isOpen() && e.code.startsWith('Arrow')) { e.preventDefault(); if (hubArrow(hc, e)) return; }
    if (hc >= 0 && e.code === 'KeyQ' && !e.repeat) { const id = HUB[hc].id; if (id === 'dex') { dex.key('ArrowRight'); return; } if (id === 'stats') { stats.key('ArrowRight'); return; } if (id === 'closet') { closet.key('KeyD'); return; } }
  }
  if (dex.isOpen()) { e.preventDefault(); if (!e.repeat || e.code.startsWith('Arrow')) dex.key(e.code); return; }
  if (e.code === 'KeyB' && !dq && !closet.isOpen() && !economy.isOpen() && !mapui.isOpen() && !e.repeat) { e.preventDefault(); dex.open(); return; }
  if (skillInfo.isOpen()) { e.preventDefault(); if (e.code === 'KeyQ' && !e.repeat) { combat.cycleSkill(); skillInfo.open(); return; } if (!e.repeat || e.code.startsWith('Arrow')) skillInfo.key(e.code); return; }
  if (e.code === 'KeyI' && !dq && !closet.isOpen() && !economy.isOpen() && !mapui.isOpen() && !dex.isOpen() && !qlog.isOpen() && !stats.isOpen() && !INTRO && !e.repeat) { e.preventDefault(); skillInfo.open(); return; }
  if (stats.isOpen()) { e.preventDefault(); if (!e.repeat || e.code.startsWith('Arrow')) stats.key(e.code); return; }
  if (e.code === 'KeyK' && !dq && !closet.isOpen() && !economy.isOpen() && !mapui.isOpen() && !dex.isOpen() && !qlog.isOpen() && !INTRO && !e.repeat) { e.preventDefault(); stats.open(); return; }
  if (qlog.isOpen()) { e.preventDefault(); if (!e.repeat || e.code.startsWith('Arrow')) qlog.key(e.code); return; }
  if (e.code === 'KeyJ' && !dq && !closet.isOpen() && !economy.isOpen() && !mapui.isOpen() && !dex.isOpen() && !INTRO && !e.repeat) { e.preventDefault(); qlog.open(); return; }
  if (mapui.isOpen()) { if (['KeyM', 'Escape'].includes(e.code)) { e.preventDefault(); mapui.close(); } return; }
  if (e.code === 'KeyM') { e.preventDefault(); if (!dq && !closet.isOpen()) mapui.open(); return; }
  if (economy.isOpen()) { e.preventDefault(); if (!e.repeat || e.code.startsWith('Arrow')) economy.key(e.code); return; }
  if (closet.isOpen()) {
    e.preventDefault();
    // 갈옷집 · 팔기: E·Enter를 꾹 누르고 있으면 하나씩 계속 판다 (초당 열넷쯤, 다 팔면 멈춘다)
    if (e.repeat && ['KeyE', 'Enter', 'NumpadEnter', 'Space'].includes(e.code) && closet.selling?.()) { const now = performance.now(); if (now - sellRepT >= 70) { sellRepT = now; closet.key(e.code, true); } return; }
    if (!e.repeat || e.code.startsWith('Arrow')) closet.key(e.code); return;
  }
  if (['KeyE', 'Space', 'KeyZ', 'Enter'].includes(e.code)) { e.preventDefault(); act(); }
  if (e.code === 'KeyV' && !dq && !e.repeat) closet.open('closet');
  if (e.code === 'KeyF' && !dq && !e.repeat) economy.eatMenu();
  if (e.code === 'KeyH' && !dq && !e.repeat && !riding) economy.summon();
  if (!e.repeat && !dq && !sleeping) {
    if (e.code === 'KeyX') combat.attack();
    if (e.code === 'KeyC') combat.useSkill();
    if (e.code === 'KeyQ') combat.cycleSkill();
    if (e.code === 'KeyR') economy.cycleArms();
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') economy.pickSlot(+e.code.slice(5) - 1);
  }
});
addEventListener('keyup', (ev) => {
  keys[settings.remap(ev.code)] = false; keys[ev.code] = false;
  // macOS swallows the key-up of any key pressed while ⌘ is held: let go of everything when ⌘ is released
  if (ev.key === 'Meta' || (ev.code ?? '').startsWith('Meta')) releaseKeys();
});
// a key held while the window loses focus (⌘-Tab, a screenshot, another tab) never sends its key-up
function releaseKeys() { for (const k in keys) keys[k] = false; }
addEventListener('blur', releaseKeys);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseKeys(); });
$('#dlg').addEventListener('click', nextLine);
function heldDir() {
  if (closet.isOpen() || economy.isOpen()) return null;
  if (settings.isOpen()) return null;
  if (keys.ArrowUp || keys.KeyW) return 'up'; if (keys.ArrowDown || keys.KeyS) return 'down';
  if (keys.ArrowLeft || keys.KeyA) return 'left'; if (keys.ArrowRight || keys.KeyD) return 'right';
  return null;
}
let sleeping = false, riding = null;
function mount(h) {
  riding = h; h.ridden = true; h.head.rotation.x = 0;
  player.tx = h.tx; player.ty = h.ty; player.fx = h.tx; player.fy = h.ty; player.place();
  toast(h.cow ? '흑우 등에 올라탔다!' : `${h.name ?? '제주마'}에 올라탔다!`, h.cow ? '느리지만 힘이 세다 · 부딪친 잡귀를 들이받는다 · E로 내리기' : '훨씬 빨리 달린다 · E로 내리기');
}
function dismount() {
  const h = riding; riding = null; h.ridden = false;
  h.tx = player.tx; h.ty = player.ty;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!blocked(player.tx + dx, player.ty + dy)) { player.tx += dx; player.ty += dy; player.fx = player.tx; player.fy = player.ty; break; }
  player.place();
}
// ---------------- 동백 숲의 돌무더기 (이스터에그)
const choiceEl = document.createElement('div'); choiceEl.id = 'choice'; choiceEl.className = 'hide'; document.body.appendChild(choiceEl);
let choiceCb = null, choiceSel = 0, choiceOpts = [];
function choose(q, opts, cb) { choiceOpts = opts; choiceSel = 0; choiceCb = cb; choiceEl.classList.remove('hide'); drawChoice(q); }
function drawChoice(q) { choiceEl.innerHTML = `<p>${q ?? choiceEl.dataset.q}</p>` + choiceOpts.map((o, i) => `<div class="${i === choiceSel ? 'on' : ''}">${i === choiceSel ? '▶' : '　'} ${o}</div>`).join(''); if (q) choiceEl.dataset.q = q; }
function choiceKey(code) {
  if (code === 'ArrowUp' || code === 'ArrowDown') { choiceSel = (choiceSel + 1) % choiceOpts.length; drawChoice(); return; }
  if (code === 'Escape') choiceSel = choiceOpts.length - 1; // Esc = the last ('no / leave') option
  if (['KeyE', 'Space', 'Enter', 'KeyZ', 'Escape'].includes(code)) { choiceEl.classList.add('hide'); const cb = choiceCb; choiceCb = null; cb(choiceSel); }
}
function memorialVisit() {
  dex.found('places', 'memorial');
  if (talked.memorial) { say('', [['동백꽃이 눈 위에 떨어져 있다. 돌무더기는 여전히 말이 없다.', '']]); return; }
  say('', [
    ['눈 덮인 동백 숲 한가운데, 누가 쌓았는지 모를 돌무더기가 있다.', ''],
    ['새소리도, 바람 소리도 이곳에서만은 잦아든다.', ''],
    ['어쩐지… 언젠가 이 섬에 아주 큰 슬픔이 내릴 것만 같다.', ''],
  ], () => choose('고개를 숙일까?', ['추모한다', '그냥 지나간다'], (i) => {
    if (i !== 0) { toast('발걸음을 돌렸다.', ''); return; }
    talked.memorial = 1; sfx('chime');
    const petals = [];
    for (let k = 0; k < 40; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), new THREE.MeshBasicMaterial({ color: k % 5 ? 0xc8182a : 0xf2c33a, side: THREE.DoubleSide })); m.position.set(map.memorial[0] + 0.5 + (Math.random() - 0.5) * 5, 2.5 + Math.random() * 2, map.memorial[1] + 0.5 + (Math.random() - 0.5) * 4); scene.add(m); petals.push(m); }
    let t0 = 0; const fall = () => { t0 += 0.016; for (const m of petals) { if (m.position.y > 0.03) { m.position.y -= 0.012; m.position.x += Math.sin(t0 * 2 + m.id) * 0.004; m.rotation.x += 0.05; m.rotation.z += 0.03; } else m.rotation.set(-Math.PI / 2, 0, m.rotation.z); } if (t0 < 7) requestAnimationFrame(fall); }; fall();
    setTimeout(() => say('', [['고개를 숙였다. 동백꽃 한 송이가 목을 떨구듯 눈 위로 떨어졌다.', ''], ['이 자리를 오래 기억하기로 했다.', '']]), 1500);
  }));
}
function act() {
  if (dq) { nextLine(); return; }
  if (economy.fishing()) { economy.reel(); return; }
  if (player.moving || sleeping) return;
  const [dx, dy] = DIRS[player.dir], fx = player.tx + dx, fy = player.ty + dy;
  const npc = npcs.find((n) => n.actor.tx === fx && n.actor.ty === fy);
  if (npc) {
    const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[player.dir];
    const prev = npc.actor.dir; npc.actor.dir = back; npc.actor.frame();
    talkingTo = npc;
    say(npc.name, SCRIPT[npc.id](), () => { talked[npc.id] = (talked[npc.id] || 0) + 1; stats.inc('talks'); dex.found('people', npc.id); npc.actor.dir = prev; talkingTo = null; if (npc.id === 'otjip') closet.open('shop', 'village'); if (npc.id === 'bobu') closet.open('shop', 'peddler'); if (npc.id === 'jangdol') economy.market(); if (npc.id === 'jumo') choose('주모: 국밥 한 그릇 허쿠과, 한 판 하실라우?', ['국밥 한 그릇 (5 엽전 · 체력 3칸 · 숨 +50)', '투전 (높다·낮다)', '홀짝', '그만두기'], (i) => { if (i === 0) economy.gukbap(); else if (i === 1) economy.tujeon(); else if (i === 2) economy.holjjak(); }); if (npc.id === 'yut') economy.yut(); if (npc.id === 'moksa') economy.horseDraw(); });
    return;
  }
  if (riding) { dismount(); return; } // on horseback E is always 'get off' (a 정낭 or sign in front of you never traps you in the saddle)
  if (memo?.tryAct(fx, fy)) return; // 추모의 자리: the sign's page, or the question again at the stone
  for (const G of [udoGate, riftGate]) if (nearGate(G)) { gateAsk(G); return; } // 이세계의 문
  if (combat.tryAct(fx, fy)) return;
  if (shrines.tryAct(fx, fy)) return;
  if (sea?.tryAct(fx, fy)) return;
  if (life?.tryAct(fx, fy)) return;
  if (talkFolk(fx, fy)) return;
  const it = items.find((i) => !i.taken && ((i.x === fx && i.y === fy) || (i.x === player.tx && i.y === player.ty)));
  if (it) { it.taken = true; scene.remove(it.mesh); scene.remove(it.glint); bag[it.kind]++; stats.add('picks', it.kind); hud(); toast(`${josa(NAME[it.kind], '을를')} 손에 넣었다!`, it.kind === 'bomal' ? '보말 · 갯바위에 붙어 사는 작은 고둥' : it.kind === 'gujaenggi' ? '구쟁기 · 제주말로 소라' : '메역 · 제주말로 미역'); return; }
  if (!sumTaken && Math.hypot(fx + 0.5 - sum.position.x, fy + 0.5 - sum.position.z) < 1.2) {
    sumTaken = true; scene.remove(sum); sumLight.intensity = 0; bag.sum++; hud();
    say('', [['할망의 숨결 1 / 40 · 불턱의 온기', ''], ['할망은 이곳에서 언 몸을 녹이며 다른 해녀들과 웃곤 했다.', '']]); return;
  }
  if (sundeok && Math.abs(fx - sundeok.gate.x) <= 1 && fy === sundeok.gate.y) {
    say('정낭', [['정주석 구멍에 정낭 세 개가 모두 걸쳐져 있다.', ''], ['하나는 "곧 돌아옴", 둘은 "조금 멀리 감", 셋은 "멀리 떠남"이라는 뜻이다.', ''], ['할망은… 어디까지 가 버린 걸까.', '']]); return;
  }
  const sg = map.objects.find((o) => o.kind === 'sign' && Math.floor(o.x) === fx && Math.floor(o.y) === fy);
  if (!memo && map.memorial && Math.hypot(player.tx - map.memorial[0], player.ty - map.memorial[1]) < 1.6) { memorialVisit(); return; }
  if (sg) { if (sg.title === '현상금 방') economy.bountyBoard(); else say('표지판 · ' + sg.title, sg.lines); return; }
  if (economy.canFish(fx, fy) && !riding) { economy.startFish(fx, fy); return; }
  // horses: mount
  const hz = world.horses.find((h) => h.tx === fx && h.ty === fy);
  if (hz) { mount(hz); return; }
  const door = sundeok?.door;
  if (door && Math.abs(fx + 0.5 - door.x) < 1.6 && Math.abs(fy + 0.5 - door.y) < 1.2) {
    if (hours > 5 && hours < 17) { toast('아직 해가 지지 않았다.', '해가 지면 할망 집에서 잘 수 있다.'); return; }
    sleeping = true; stats.inc('sleeps'); $('#fade').classList.add('on');
    setTimeout(() => { if (hours >= 17) date.setDate(date.getDate() + 1); hours = 7; $('#fade').classList.remove('on'); sleeping = false; toast('할망 냄새가 밴 이불을 덮고 잠이 들었다.', '아침이 밝았다 · 저장했다'); saveGame(gatherState(), true); }, 1800);
  }
}
function stepActor(a, dt) {
  if (!a.moving) return;
  const spd = ((a === player && riding) ? (riding.speed ?? 8.5) : a.run ? 7.5 : 4.2) * (a === player ? (1 + (closet.fx().speed ?? 0) + (economy.fx().speed ?? 0)) * (curse.on ? 0.7 : 1) : 1);
  a.anim += dt * (a.run ? 10 : 7);
  const [dx, dy] = DIRS[a.dir];
  a.fx += dx * spd * dt; a.fy += dy * spd * dt;
  if ((dx && (a.fx - a.tx) * dx >= 0) || (dy && (a.fy - a.ty) * dy >= 0)) {
    const over = Math.min(0.9, Math.abs(dx ? a.fx - a.tx : a.fy - a.ty)); // distance already travelled past the tile
    a.fx = a.tx; a.fy = a.ty; a.moving = 0;
    if (a === player) {
      sfx(WATER(map.at(a.tx, a.ty)) ? 'splash' : 'step', { soft: map.inland || CAVE });
      // still holding a direction and the road is open: keep gliding (turning a corner too) without a stop-start hitch
      const hd = heldDir();
      if (hd && !cine.busy() && !dq && !map.exits?.some((e) => e.tiles ? e.tiles.some(([x, y]) => x === a.tx && y === a.ty) : a.ty === e.y && a.tx >= e.x0 && a.tx <= e.x1)) {
        const [nx, ny] = DIRS[hd];
        const p = shrines.tryPush(a.tx + nx, a.ty + ny, nx, ny);
        if (p === true || (p !== 'blocked' && !blocked(a.tx + nx, a.ty + ny))) {
          a.dir = hd; a.tx += nx; a.ty += ny; a.moving = 1; a.run = !!(keys.ShiftLeft || keys.ShiftRight) && combat.st.breath > 1;
          a.fx += nx * over; a.fy += ny * over; // carry the leftover distance into the new step (same axis or round the corner)
        } else if (hd !== a.dir) { a.dir = hd; a.frame(); } // blocked ahead: at least face the way pressed
      }
    }
  }
  a.place();
}
let leaving = false, exitArmed = false, exitStill = 0; // a way out only works once you have stepped away from it (or stood still) after arriving
function gatherState(over = {}) {
  return { map: MAPNAME, spawn: [player.tx, player.ty], dir: player.dir, bag, talked, hours, islandHome: saved.islandHome, caveReturn: saved.caveReturn, ...closet.save(), maps: mapui.save(), shrines: shrines.save(), bossDone: saved.bossDone, birdDone: saved.birdDone, giantDone: saved.giantDone, windDone: saved.windDone, finalDone: saved.finalDone, endingSeen: saved.endingSeen, peace: saved.peace, trueDone: saved.trueDone, riftReturn: saved.riftReturn, homeTile: saved.homeTile, riftSeen: saved.riftSeen, sum1: sumTaken && HAS_VILLAGE ? true : saved.sum1, introDone: true, hero: HERO, world: WORLDNAME, ...combat.save(), ...over };
}
function saveGame(state, quiet) {
  if (SLOT < 0 || TEST) return false;
  const ok = writeSlot(SLOT, { hero: HERO, world: WORLDNAME, state });
  if (!quiet) toast(ok ? '게임을 저장했다.' : '저장하지 못했다.', ok ? `${WORLDNAME} · ${HERO.name}` : '브라우저 저장 공간을 확인해 주세요');
  return ok;
}
// ---------------- 길목: every road out of an area is marked — posts, a sign with where it goes, light, and arrows on the ground
let walkAuto = null;
function exitTiles(e) { return e.tiles ?? Array.from({ length: e.x1 - e.x0 + 1 }, (_, i) => [e.x0 + i, e.y]); }
function exitDir(e) { const [x, y] = exitTiles(e)[0]; return x <= 0 ? [-1, 0] : x >= W - 1 ? [1, 0] : y <= 0 ? [0, -1] : [0, 1]; }
function exitCenter(e) { const T2 = exitTiles(e); return [T2.reduce((a, [x]) => a + x, 0) / T2.length, T2.reduce((a, [, y]) => a + y, 0) / T2.length]; }
function nearExit(x, y) { return !!map.exits?.some((e) => { const [cx, cy] = exitCenter(e); return Math.hypot(cx - x, cy - y) < 8; }); }
const signTex = (text, stone) => paintSign(THREE, text, stone);
function buildExitMarks() { // 길목 표시: 길가의 나무 이정표, 굴 앞에는 이름을 새긴 현무암 표석 — 떠 있는 글자 없이 세상 안의 물건으로
  if (!map.exits || TITLE || INTRO) return;
  const gh = (x, z) => (map.surface ? map.surface(x, z) : 0);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.95 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.95 });
  const basalt = new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 1 });
  for (const e of map.exits) {
    const [cx, cy] = exitCenter(e), [dx, dy] = exitDir(e), px = -dy, py = dx, half = exitTiles(e).length / 2 + 0.6;
    const stone = e.to === 'cave' || CAVE;
    // stand beside the way, on the side nearer the camera's left, facing the walker coming out to it
    let sx = Math.round(cx - px * half - dx * 1.2), sy = Math.round(cy - py * half - dy * 1.2);
    if (!canStand(sx, sy) || map.walls.has(`${sx},${sy}`)) { sx = Math.round(cx + px * half - dx * 1.2); sy = Math.round(cy + py * half - dy * 1.2); }
    const g = new THREE.Group(); const h = gh(sx + 0.5, sy + 0.5); g.position.set(sx + 0.5, h, sy + 0.5); scene.add(g);
    const face = new THREE.MeshStandardMaterial({ map: signTex(e.label, stone), roughness: stone ? 1 : 0.9 });
    if (stone) { // 표석: a rough upright slab of basalt on a low base
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.62), basalt); base.position.y = 0.09; g.add(base);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 0.32), [basalt, basalt, basalt, basalt, face, basalt]); slab.position.y = 0.18 + 0.575; slab.rotation.x = -0.08; g.add(slab);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.26), basalt); cap.position.set(0, 1.38, -0.04); g.add(cap);
      for (const c of [base, slab, cap]) { c.castShadow = c.receiveShadow = true; }
    } else { // 나무 이정표: a post, a plank, and a pointed board toward the road
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 0.16), dark); post.position.y = 0.85; post.castShadow = true; g.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.08), [wood, wood, wood, wood, face, wood]); board.position.set(0, 1.32, 0.1); board.rotation.x = -0.18; board.castShadow = true; g.add(board);
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.3, 3), wood); pt.rotation.z = -Math.PI / 2; pt.position.set(0.98, 1.32, 0.1); g.add(pt);
      g.rotation.y = dx < 0 ? Math.PI : 0; if (dx < 0) board.rotation.x = 0.18; // the point shows the way out
      if (dx < 0) { board.position.z = -0.1; const back = board.clone(); back.visible = false; }
    }
    world.solids.add(`${sx},${sy}`);
  }
}
buildExitMarks();
// 집으로 돌아가기 (설정 창): 어디에 있든 하도리 할망 집 마당으로. 섬 안에서는 그 자리에서 옮겨 주고, 굴 속에서는 섬으로 나온다.
function goHome() {
  if (leaving) return;
  const fighting = boss && (boss.st.started || !['sleep', 'free'].includes(boss.st.phase)) && boss.st.phase !== 'free';
  if (fighting) { toast('싸움 중에는 집으로 돌아갈 수 없다', '큰 것과의 싸움을 먼저 끝내자'); return; }
  if (cut?.active() || cine.busy() || dq || choiceCb) { toast('지금은 돌아갈 수 없다', '이야기가 끝나면 다시 해 보자'); return; }
  stats.inc('travels');
  if (ISLAND) {
    const [hx, hy] = [vx(17), vy(22)];
    if (Math.hypot(player.fx - hx, player.fy - hy) < 3) { toast('이미 할망 집 앞이다', ''); return; }
    leaving = true;
    cine.irisClose(() => {
      if (sea?.active()) sea.exit(true);
      if (economy.fishing()) economy.stopFish();
      player.fx = player.tx = hx; player.fy = player.ty = hy; player.dir = 'down'; player.moving = 0; player.run = false;
      vel.x = vel.y = 0; vault = null; walkAuto = null; bumpT = 0; extPush.x = extPush.y = 0;
      player.place(); if (riding) riding.tx = hx, riding.ty = hy; // the horse comes home with you
      camTarget.copy(camGoal());
      leaving = false; exitArmed = false; exitStill = 0;
      cine.irisOpen(1.2);
      toast('하도리 할망 집으로 돌아왔다', '');
    }, 0.9);
    return;
  }
  // 굴이나 다른 곳: 섬의 집으로 (장면을 바꿔 다시 연다)
  leaving = true;
  const home = RIFT && saved.homeTile ? { map: 'jeju', spawn: saved.homeTile } : saved.islandHome ? { map: 'jeju', spawn: saved.islandHome } : { map: 'village', spawn: [17, 22] };
  const state = gatherState({ ...home, dir: 'down', enter: false });
  sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame(state, true);
  cine.irisClose(() => { location.href = location.pathname; }, 1.0);
}
function goTo(ex) {
  leaving = true; stats.inc('travels');
  // leaving the lake after the snake is freed: the ending, once
  const ending = false; // (the old first-chapter ending after the snake is gone: the story ends only when the last boss falls)
  let to = ex.to, spawn = ex.tiles ? ex.spawn : [ex.spawn[0] + (player.tx - ex.x0), ex.spawn[1]], extra = {};
  if (ISLAND && to === 'cave') extra = { islandHome: [vx(17), vy(22)], caveReturn: [player.tx, player.ty + 2], enter: false }; // into the cave: remember the way back out
  if (CAVE && saved.caveReturn) { to = 'jeju'; spawn = saved.caveReturn; extra = { enter: false, dir: 'down' }; } // out of the cave: back onto the island
  const state = gatherState({ map: to, spawn, dir: ex.dir, enter: true, ...extra, ...(ending ? { ending: true, hours: 17.4 } : {}) });
  if (!ISLAND) { const [odx, ody] = exitDir(ex); walkAuto = { dx: odx, dy: ody, t: 1.1 }; } // keep walking out along the road while the screen closes
  sessionStorage.setItem('sumbi', JSON.stringify(state));
  saveGame({ ...state, ending: false, endingSeen: state.endingSeen || ending }, true); // autosave at every area change
  cine.irisClose(() => { location.href = location.pathname; }, 1.0);
}
let push = false;
// ---------------- 자유 이동: smooth, sub-tile movement with circle-vs-tile collision and gentle slopes
const PR = 0.27; // body radius (tiles)
function tileBlocks(x, y, cx, cy) { // can the body overlap tile (x, y) when coming from position (cx, cy)?
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  if (WATER(map.at(x, y)) && !combat.canSwim(map.at(x, y))) return true;
  if (map.walls.has(`${x},${y}`) || world.solids.has(`${x},${y}`)) return true;
  if (!map.surface && !(x === player.tx && y === player.ty) && Math.abs(map.height(x, y) - map.height(player.tx, player.ty)) > 0.55) return true;
  if (world.horses.some((h) => !h.ridden && h.tx === x && h.ty === y)) return true;
  return npcs.some((n) => n.actor.tx === x && n.actor.ty === y);
}
function canStand(x, y) {
  const cx = x + 0.5, cy = y + 0.5;
  for (let ty = Math.floor(cy - PR); ty <= Math.floor(cy + PR); ty++) for (let tx = Math.floor(cx - PR); tx <= Math.floor(cx + PR); tx++) {
    if (!tileBlocks(tx, ty, cx, cy)) continue;
    // circle vs tile box: only blocked if the body really reaches into it
    const nx = Math.max(tx, Math.min(cx, tx + 1)), ny = Math.max(ty, Math.min(cy, ty + 1));
    if ((cx - nx) ** 2 + (cy - ny) ** 2 < PR * PR) return false;
  }
  if (map.surface) { // the oreum: walk over its round slopes, but not straight up a cliff
    const h0 = map.surface(player.fx + 0.5, player.fy + 0.5), h1 = map.surface(cx, cy), d = Math.hypot(cx - player.fx - 0.5, cy - player.fy - 0.5) || 1e-3;
    const swimming = WATER(map.at(Math.round(player.fx), Math.round(player.fy))); // out of a stream or gorge you can always clamber up the bank — never trapped below the land
    if (!swimming && h1 - h0 > 0.02 && (h1 - h0) / d > 2.4) return false;
  }
  return true;
}
const vel = { x: 0, y: 0 };
let pushT = 0, galeT = 0, galeWarned = false, bumpT = 0, bumpHintAt = 0;
function inputVec() {
  if (closet.isOpen() || economy.isOpen() || settings.isOpen() || dex.isOpen() || qlog.isOpen() || stats.isOpen() || skillInfo.isOpen() || mapui.isOpen()) return [0, 0];
  const x = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  const y = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  return [x, y];
}
let vault = null;
function updatePlayer(dt) {
  if (combat.gliding()) return;
  if (vault) { // over the 돌담 in a small arc
    vault.t += dt; const k = Math.min(1, vault.t / vault.dur);
    player.fx = vault.x0 + (vault.x1 - vault.x0) * k; player.fy = vault.y0 + (vault.y1 - vault.y0) * k; player.place();
    player.group.position.y += Math.sin(k * Math.PI) * (vault.h ?? 0.9); player.moving = 1;
    if (k >= 1) { player.tx = vault.x1; player.ty = vault.y1; vault = null; sfx('step'); }
    return;
  }
  if (walkAuto) { // walking out of (or into) an area on the road: no input, the camera keeps you in frame
    const sp = 3.4 * dt, rem = walkAuto.to ? Math.hypot(walkAuto.to[0] - player.fx, walkAuto.to[1] - player.fy) : Infinity;
    const st = Math.min(sp, rem);
    player.fx += walkAuto.dx * st; player.fy += walkAuto.dy * st; player.dir = walkAuto.dx > 0 ? 'right' : walkAuto.dx < 0 ? 'left' : walkAuto.dy > 0 ? 'down' : 'up';
    player.moving = 1; player.run = false; player.anim += dt * 7; player.lastStep = t; player.yawWant = null;
    stepSound.d += st; if (stepSound.d > 0.75) { stepSound.d = 0; sfx('step', { soft: map.inland || CAVE }); }
    player.place();
    walkAuto.t -= dt;
    if (walkAuto.to && rem <= sp + 1e-4) { player.fx = walkAuto.to[0]; player.fy = walkAuto.to[1]; player.tx = Math.round(player.fx); player.ty = Math.round(player.fy); player.moving = 0; player.place(); walkAuto = null; }
    return;
  }
  const halt = () => { vel.x = vel.y = 0; player.moving = 0; player.run = false; };
  if (TITLE) { halt(); return; }
  if ((intro && intro.busy()) || (ending && ending.busy()) || (ending2 && ending2.busy()) || memo?.isOpen() || cine.busy() || dq || sleeping || combat.st.dead) { halt(); return; }
  let [ix, iy] = inputVec();
  const len = Math.hypot(ix, iy);
  if (len) { ix /= len; iy /= len; }
  // facing: the continuous heading for the model, a cardinal 'dir' for talking / attacking / pushing
  if (len) {
    player.yawWant = Math.atan2(ix, iy);
    if (ix && !iy) player.dir = ix > 0 ? 'right' : 'left';
    else if (iy && !ix) player.dir = iy > 0 ? 'down' : 'up';
    else if (!((player.dir === 'left' && ix < 0) || (player.dir === 'right' && ix > 0) || (player.dir === 'up' && iy < 0) || (player.dir === 'down' && iy > 0))) player.dir = iy > 0 ? 'down' : 'up';
    player.yawDir = player.dir;
  }
  player.run = !!(keys.ShiftLeft || keys.ShiftRight) && combat.st.breath > 1 && len > 0;
  const spd = (riding ? (riding.speed ?? 8.5) : player.run ? 7.2 : 4.2) * (1 + (closet.fx().speed ?? 0) + (economy.fx().speed ?? 0)) * (combat.diving() ? 1.6 : 1) * (curse.on ? 0.7 : 1);
  const k = 1 - Math.exp(-dt * (len ? 16 : 22)); // quick but soft start and stop
  vel.x += (ix * spd - vel.x) * k; vel.y += (iy * spd - vel.y) * k;
  if (Math.hypot(vel.x, vel.y) < 0.05) { vel.x = vel.y = 0; }
  // 바람: the gale gully on 섭지코지 blows you back west unless something solid stands upwind
  const GZ = map.zones?.gale;
  if (GZ && player.fx + 0.5 >= GZ.x0 && player.fx + 0.5 <= GZ.x1 + 1 && player.fy + 0.5 >= GZ.y0 && player.fy + 0.5 <= GZ.y1 + 1) {
    galeClock += dt; const ph = galePhase(); if (ph !== galeBeat) { galeBeat = ph; if (ph === 2) { sfx('glide'); shakeV.a = Math.max(shakeV.a, 0.12); } }
    for (let i = 0, n = [1, 4, 14][ph]; i < n; i++) if (Math.random() < dt * 6) combat.fx(new THREE.Vector3(GZ.x0 + Math.random() * (GZ.x1 - GZ.x0), 0.3 + Math.random() * 1.6 + (map.surface ? map.surface(player.fx, player.fy) : 0), GZ.y0 + Math.random() * (GZ.y1 - GZ.y0 + 1)), 1, 'holy');
    if (!inLee(player.fx + 0.5, player.fy + 0.5)) { extPush.x += [1.0, 3.0, 9.5][ph] * GZ.dir; if (ph === 2) galeT += dt; if (galeT > 0.8 && !galeWarned) { galeWarned = true; toast('돌풍에 밀려난다!', '바람은 몰아쳤다 잦아든다 · 잦아들 때 달려서(Shift) 바람막이 돌담 뒤로' + (combat.st.skills.includes('dodam') ? ' · 멀면 내 돌담(C)을 세우자' : '')); } }
    else galeT = 0;
    if (Math.random() < dt * 30) combat.fx(new THREE.Vector3(player.fx + 1 + Math.random() * 3, 0.4 + Math.random(), player.fy + 0.5 + (Math.random() - 0.5) * 2), 1, 'holy');
  }
  const ox = player.fx, oy = player.fy;
  const stuck = !canStand(player.fx, player.fy); // e.g. something solid appeared under us: let any move free us
  // move each axis on its own so you slide along walls instead of sticking
  const pvx = extPush.x, pvy = extPush.y; extPush.x = extPush.y = 0;
  if (pvx || pvy) { const nx = player.fx + pvx * dt, ny = player.fy + pvy * dt; if (canStand(nx, player.fy)) player.fx = nx; if (canStand(player.fx, ny)) player.fy = ny; }
  if (vel.x) { const nx = player.fx + vel.x * dt; if (stuck || canStand(nx, player.fy)) player.fx = nx; else vel.x = 0; }
  if (vel.y) { const ny = player.fy + vel.y * dt; if (stuck || canStand(player.fx, ny)) player.fy = ny; else vel.y = 0; }
  // pushing a 먹돌: keep walking straight into it for a moment
  const [dx, dy] = DIRS[player.dir];
  const pressing = len && Math.abs(ix * dx + iy * dy) > 0.9;
  const fx = Math.round(player.fx + dx * 0.55), fy = Math.round(player.fy + dy * 0.55);
  if (pressing && Math.hypot(player.fx - ox, player.fy - oy) < 0.01 && (fx !== player.tx || fy !== player.ty)) {
    pushT += dt;
    if (pushT > 0.22) { pushT = 0; const r = shrines.tryPush(player.tx + dx, player.ty + dy, dx, dy); if (r === true) { player.fx += dx * 0.05; player.fy += dy * 0.05; } }
  } else pushT = 0;
  const moved = Math.hypot(player.fx - ox, player.fy - oy);
  player.moving = moved > 1e-4 ? 1 : 0;
  // bumping into something you can't pass yet: say why, and what opens it
  if (pressing && moved < 0.002) {
    bumpT += dt;
    // 돌담 넘기: dash (Shift, or at a gallop on horseback) into any stone wall and you hop it — everywhere above ground.
    // On the island's open fields even leaning into one for a moment is enough.
    const wallAhead = map.walls.has(`${fx},${fy}`) && !world.solids.has(`${fx},${fy}`);
    const dashing = player.run || !!riding;
    const fieldWall = map.open && map.wallBits?.[map.idx(fx, fy)] && !map.distMask?.[map.idx(fx, fy)];
    if (wallAhead && !CAVE && !INTRO && !map.keep?.[map.idx(fx, fy)] && ((dashing && bumpT > 0.06) || (fieldWall && bumpT > 0.3))) {
      let tx = fx + dx, ty = fy + dy; if (map.walls.has(`${tx},${ty}`) && !world.solids.has(`${tx},${ty}`)) { tx += dx; ty += dy; } // a double course: over both
      const h0 = map.surface ? map.surface(player.fx + 0.5, player.fy + 0.5) : map.height(player.tx, player.ty), h1 = map.surface ? map.surface(tx + 0.5, ty + 0.5) : map.height(tx, ty);
      if (canStand(tx, ty) && (!WATER(map.at(tx, ty)) || combat.canSwim(map.at(tx, ty))) && Math.abs(h1 - h0) < 1.2) {
        vault = { x0: player.fx, y0: player.fy, x1: tx, y1: ty, t: 0, dur: riding ? 0.5 : 0.42, h: riding ? 1.3 : 0.95 }; bumpT = 0; sfx('step');
        if (!saved.vaultTold) { saved.vaultTold = 1; toast('돌담을 훌쩍 넘었다', '돌담 앞에서 달리면(Shift) 넘을 수 있다 · 말을 타고 달려도 된다'); }
        return;
      }
    }
    // last resort: truly boxed in (every side blocked, nothing to hop) for a few seconds → step out to the nearest open ground
    if (bumpT > 2.5 && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => canStand(player.tx + ax, player.ty + ay))) {
      for (let r = 1; r < 14; r++) { let hit = null; for (let yy = -r; yy <= r && !hit; yy++) for (let xx = -r; xx <= r && !hit; xx++) { if (Math.max(Math.abs(xx), Math.abs(yy)) !== r) continue; const qx = player.tx + xx, qy = player.ty + yy; if (canStand(qx, qy) && !WATER(map.at(qx, qy)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ax, ay]) => canStand(qx + ax, qy + ay)).length >= 2) hit = [qx, qy]; }
        if (hit) { vault = { x0: player.fx, y0: player.fy, x1: hit[0], y1: hit[1], t: 0, dur: 0.5, h: 1.2 }; bumpT = 0; break; } }
    }
    if (bumpT > 0.35 && t > bumpHintAt) {
      const ahead = map.at(fx, fy), have = (k) => combat.st.skills.includes(k);
      let hint = null;
      if (WATER(ahead) && !combat.canSwim(ahead)) hint = ahead === T.DEEP ? ['너무 깊은 바다다.', ''] : have('heom') ? null : ['헤엄칠 수 없다.', '자맥질이 있어야 물에 들어간다 · 산방산 꼭대기의 큰 새를 깨우자'];
      else if (ahead === T.CWALL && !map.cave) hint = have('yeon') ? ['갈라진 땅이다.', '방패연(C)을 골라(Q) 앞으로 날아 건너자'] : ['갈라진 땅이다. 건널 수 없다.', '방패연이 있어야 한다 · 섭지코지의 돌개바람을 물리치자'];
      if (hint) { toast(hint[0], hint[1]); bumpHintAt = t + 5; }
    }
  } else bumpT = 0;
  if (player.moving) { player.anim += dt * (player.run ? 10 : 7); player.lastStep = t; }
  const ntx = Math.round(player.fx), nty = Math.round(player.fy);
  if (ntx !== player.tx || nty !== player.ty) {
    player.tx = ntx; player.ty = nty;
    stepSound.d = 0;
  }
  stepSound.d += moved;
  if (moved > 0.0005 && moved < 1) { const w = WATER(map.at(player.tx, player.ty)); stats.inc(riding ? (riding.cow ? 'cow' : 'ride') : w ? 'swim' : player.run ? 'run' : 'walk', moved); }
  if (stepSound.d > (player.run ? 0.9 : 0.75) && player.moving) { stepSound.d = 0; sfx(WATER(map.at(player.tx, player.ty)) ? 'splash' : 'step', { soft: map.inland || CAVE }); }
  player.place();
  // leaving the area: step onto an exit tile, or keep walking off the edge where a road leaves
  if (!exitArmed) { exitStill = ix || iy ? 0 : exitStill + dt; exitArmed = exitStill > 0.45 || !map.exits?.some((e) => exitTiles(e).some(([x, y]) => Math.hypot(x - player.fx, y - player.fy) < 4.5)); }
  const ex = exitArmed && map.exits?.find((e) => e.tiles ? e.tiles.some(([x, y]) => x === player.tx && y === player.ty) : player.ty === e.y && player.tx >= e.x0 && player.tx <= e.x1 && ((e.y === 0 && iy < -0.5) || (e.y !== 0 && iy > 0.5)));
  if (ex && !leaving && INTRO) { if (!player.warned) { player.warned = true; toast('아직 갈 수 없다.', '튜토리얼을 먼저 마치자'); setTimeout(() => { player.warned = false; }, 2500); } }
  else if (ex && !leaving && ex.need === 'final' && !MAIN_SKILLS.every((k) => combat.st.skills.includes(k))) {
    if (!player.warned) { player.warned = true; toast('검은 바다 안개가 앞을 막는다.', `네 신당의 힘을 모두 얻어야 건널 수 있다 (${MAIN_SKILLS.filter((k) => combat.st.skills.includes(k)).length}/4)`); setTimeout(() => { player.warned = false; }, 2500); }
    extPush.y += 6;
  }
  else if (ex && !leaving) goTo(ex);
}
const stepSound = { d: 0 };

// ---------------- camera
const CAM = params.has('close') ? new THREE.Vector3(0, 4.2, 6.5) : new THREE.Vector3(0, 8.6, 16.5);
const CAM_RIFT = new THREE.Vector3(0, 7.0, 17.5);
const camTarget = new THREE.Vector3();
let underK = 0;
// a cutscene camera never films the back of a 돌담: if a wall or roof stands between the lens and what it looks at,
// the lens rises over it (smoothly, and settles back once the view is clear)
let camLift = 0;
function blockedLine(p, q) {
  for (let k = 0.08; k < 0.92; k += 0.07) {
    const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k, tx = Math.floor(x), tz = Math.floor(z);
    const ground = map.surface ? map.surface(x, z) : 0;
    if ((map.walls.has(`${tx},${tz}`) || world.solids.has(`${tx},${tz}`)) && y < ground + 1.5) return true;
  }
  return false;
}
function unblock(pos, look, dt) {
  let want = 0;
  if (map.open) for (let h = 0; h <= 5; h += 0.8) { const p = pos.clone(); p.y += h; if (!blockedLine(p, look)) { want = h; break; } want = h; }
  camLift += (want - camLift) * Math.min(1, (dt >= 1 ? 1 : dt) * 3);
  pos.y += camLift;
}
let scenicK = 0; const _scLook = new THREE.Vector3(), _scOff = new THREE.Vector3();
function updateCamera(dt) {
  if (titleSea) { const p = titleSea.update(Math.min(dt, 0.1), performance.now() / 1000); camTarget.set(p.x, 0, p.y); return; } // the start page: a boat sailing in to Jeju
  if (cut?.cam.on) { camera.position.copy(cut.cam.pos); unblock(camera.position, cut.cam.look, dt); camera.lookAt(cut.cam.look); camTarget.copy(camGoal());
    if (shakeV.a > 0) { shakeV.a = Math.max(0, shakeV.a - dt * 1.2); camera.position.x += (Math.random() - 0.5) * shakeV.a * 0.5; camera.position.y += (Math.random() - 0.5) * shakeV.a * 0.5; }
    return; }
  const goal = new THREE.Vector3(player.fx + 0.5, (params.has('close') ? 0.9 : 0.4) + (map.open ? player.group.position.y : 0), player.fy + 0.5);
  // the frame stops short of the map's edge so the void beyond stays hidden — but never so far that you walk out of the picture,
  // and not at all on the road out of an area
  if (!params.has('close') && !map.open && !walkAuto && !nearExit(player.fx, player.fy)) { goal.x = Math.max(7.5, Math.min(W - 7.5, goal.x)); goal.z = Math.max(2, Math.min(H - 5.5, goal.z)); }
  if (dt >= 1) camTarget.copy(goal); else camTarget.lerp(goal, 1 - Math.exp(-dt * 6));
  underK += ((sea?.active() ? 1 : 0) - underK) * Math.min(1, dt * 3);
  // 경치 자리 (in front of 정방 · 천지연): the camera drops and looks up so the whole fall is in the picture
  scenicK += ((marks?.scenic?.(player.fx + 0.5, player.fy + 0.5) ?? 0) * (1 - underK) - scenicK) * Math.min(1, dt * 1.4);
  camera.position.copy(camTarget).addScaledVector(CAM, cine.cam.zoom * (1 - underK * 0.66)); camera.position.y += cine.cam.lift - 3.4 * scenicK; camera.position.z += 2.6 * scenicK;
  if (scenicK > 0.001) camera.lookAt(_scLook.copy(camTarget).add(_scOff.set(0, 2.7 * scenicK, -2.2 * scenicK))); else camera.lookAt(camTarget);
  if (RIFT) { // 이세계: a lower, longer look, so the void and the blue world show above the far brink
    camera.position.copy(camTarget).addScaledVector(CAM_RIFT, cine.cam.zoom); camera.position.y += cine.cam.lift;
    camera.lookAt(_scLook.copy(camTarget).add(_scOff.set(0, 1.3, 0)));
  }
  if (shakeV.a > 0) { shakeV.a = Math.max(0, shakeV.a - dt * 1.2); camera.position.x += (Math.random() - 0.5) * shakeV.a * 0.6; camera.position.y += (Math.random() - 0.5) * shakeV.a * 0.6; }
}

// ---------------- post: AO, miniature depth-of-field, bloom, grade
const titleSea = TITLE && ISLAND ? createTitleSea({ scene, map, camera, sunDir: () => (sky.state.sunEl !== 0 ? sky.uniforms.sunDir.value : null) }) : null;
if (titleSea) { camera.far = 3000; camera.updateProjectionMatrix(); }
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType }));
const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
ao.setQualityMode(gfxEco ? 'Low' : 'Medium');
Object.assign(ao.configuration, { halfRes: true, aoRadius: 1.2, distanceFalloff: 0.6, intensity: 2.2, color: new THREE.Color(0x1c2a3c), gammaCorrection: false });
composer.addPass(ao);
const tilt = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uAmt: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uAmt; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c))) c = vec4(0.0);
      // miniature look: the top and bottom of the frame soften
      float b = smoothstep(0.34, 0.62, abs(vUv.y - 0.47)) * 1.1 * uAmt; // gentle: strong blur reads as low resolution
      if (b > 0.05) {
        vec3 acc = c.rgb; float n = 1.0;
        for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * sqrt(float(i) + 0.5) / uRes * b * 1.6; acc += texture2D(tDiffuse, vUv + o).rgb; n += 1.0; }
        c.rgb = acc / n;
      }
      gl_FragColor = vec4(min(c.rgb, vec3(48.0)), 1.0);
    }`,
});
composer.addPass(tilt);
if (titleSea) tilt.uniforms.uAmt.value = 0; // the horizon stays sharp (the pass stays on: it also guards against NaNs)
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.7, 0.86);
composer.addPass(bloom);
// 절전: the glow is worked out at half the size (it is a soft blur either way) — a quarter of its cost
let bloomK = 1; const bloomSet = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSet(Math.max(2, Math.round(w * bloomK)), Math.max(2, Math.round(h * bloomK)));
function bloomScale(eco) { bloomK = eco ? 0.5 : 1; composer.setSize(innerWidth, innerHeight); }
bloomScale(gfxEco);
// 빛내림 (god rays): the low sun pours through the gaps between island, sails and cloud — on the start page
const rays = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAspect: { value: innerWidth / innerHeight } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uOn, uAspect; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      if (uOn < 0.01) { gl_FragColor = c; return; }
      vec2 st = (vUv - uSun) / 56.0 * 0.92; vec2 uv = vUv; float dec = 1.0, acc = 0.0;
      for (int i = 0; i < 56; i++) { uv -= st; vec3 s = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb; float ls = dot(s, vec3(0.3, 0.59, 0.11)); acc += smoothstep(0.45, 1.1, ls) * exp(-length((uv - uSun) * vec2(uAspect, 1.0)) * 3.5) * dec; dec *= 0.962; }
      acc /= 56.0;
      float r = length((vUv - uSun) * vec2(uAspect, 1.0));
      vec3 shafts = vec3(1.0, 0.74, 0.42) * min(acc * 1.6, 0.8) * smoothstep(0.0, 0.25, r + 0.05);
      vec3 halo = vec3(1.0, 0.7, 0.45) * (exp(-r * 3.2) * 0.25 + exp(-r * 16.0) * 0.8) + vec3(1.0, 0.93, 0.8) * (1.0 - smoothstep(0.02, 0.04, r)) * 1.6;
      c.rgb += (shafts + halo) * uOn;
      gl_FragColor = c;
    }`,
});
composer.addPass(rays); rays.enabled = !!titleSea; // only the start page pays for the god rays
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uNight: { value: 0 }, uWarm: { value: 0 }, uLift: { value: 1 }, uTime: { value: 0 }, uMyst: { value: 0 }, uAspect: { value: innerWidth / innerHeight } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uNight, uWarm, uLift, uTime, uMyst, uAspect; varying vec2 vUv;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      // 숨결 필터 (the game's own look): the frame breathes. A faint prism at the edges, as if seen through sea water,
      vec2 q0 = vUv - 0.5; float edge = dot(q0, q0);
      vec2 ca = q0 * edge * (0.006 + uMyst * 0.01);
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + ca).r; c.b = texture2D(tDiffuse, vUv - ca).b;
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, 1.3);                                   // colour, but not neon
      float day = (1.0 - uNight) * uLift; // pastel lift is for daylight above ground
      // pastel split-tone: lavender-blue shadows, peach highlights
      vec3 shadowTint = vec3(0.9, 0.92, 1.16), lightTint = vec3(1.12, 1.02, 0.86);
      c.rgb *= mix(vec3(1.0), mix(shadowTint, lightTint, smoothstep(0.05, 0.55, l)), day);
      c.rgb *= mix(vec3(1.0), vec3(1.07, 0.98, 0.88), uWarm);              // golden hour
      // lift the blacks toward soft lavender so shade never goes navy/black
      c.rgb = mix(c.rgb, c.rgb * 0.9 + vec3(0.045, 0.04, 0.085), day);
      // pastel wash: pull very saturated colours a touch toward a milky version
      float l2 = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb, mix(vec3(l2), c.rgb, 0.8) * 0.94 + 0.06, 0.15 * day);
      c.rgb = mix(c.rgb, c.rgb * vec3(0.85, 0.92, 1.12), uNight * 0.5);   // cool night, not blue-washed
      vec2 q = vUv - 0.5; c.rgb *= mix(0.7, 1.0, smoothstep(0.85, 0.3, length(q * vec2(1.0, 1.2))));
      // ...a slow sea-mist that drifts across and rises and falls like a breath (숨비소리 rhythm, ~6 s)...
      vec2 p = vec2(vUv.x * uAspect, vUv.y) * 2.2;
      float mist = vn(p + vec2(uTime * 0.05, uTime * 0.018)) * 0.6 + vn(p * 2.3 - vec2(uTime * 0.03, 0.0)) * 0.4;
      float breath = 0.5 + 0.5 * sin(uTime * 1.05);
      float m = smoothstep(0.45, 0.95, mist) * (0.035 + uMyst * 0.09) * (0.7 + 0.3 * breath);
      vec3 mistCol = mix(vec3(0.78, 0.92, 0.95), vec3(0.55, 0.95, 0.9), uMyst);
      c.rgb = mix(c.rgb, c.rgb + mistCol * 0.6, m);
      // ...near the gods (and at night) the edges glow a soft 청자 teal, the light 할망's breath is drawn in...
      float rim = smoothstep(0.12, 0.42, edge) * uMyst * (0.55 + 0.45 * breath);
      c.rgb += vec3(0.18, 0.42, 0.40) * rim * 0.32;
      // ...and the whole thing sits on 한지: a fine paper fibre, still, never TV-static
      float fib = vn(vUv * vec2(uAspect, 1.0) * 380.0) * 0.6 + vn(vUv * vec2(uAspect * 40.0, 900.0)) * 0.4;
      c.rgb *= 0.985 + fib * 0.03;
      gl_FragColor = c;
      // the last pass draws straight to the screen: tone mapping and sRGB here, so there is no separate output pass
      // (one whole-screen read and write less, every frame)
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
composer.addPass(grade);
// 컷신과 이야기 장면
cut = createCutscene({ camera, fill: N });
function camGoal() { const g = new THREE.Vector3(player.fx + 0.5, 0.4 + (map.open ? player.group.position.y : 0), player.fy + 0.5); if (!map.open && !nearExit(player.fx, player.fy)) { g.x = Math.max(7.5, Math.min(W - 7.5, g.x)); g.z = Math.max(2, Math.min(H - 5.5, g.z)); } return g; }
const story = createStory({ scene, cut, player, grade, inWater: () => WATER(map.at(player.tx, player.ty)), shake: (a) => { shakeV.a = Math.max(shakeV.a, a); },
  gameplayShot: () => { const g = camGoal(); return { pos: g.clone().add(CAM).toArray(), look: g.toArray() }; },
  summit: map.summit, ground: map.open ? (x, z) => map.surface(x, z) : null, holdFog: (v) => { fogHold = v; if (v) { scene.fog.near = v[0]; scene.fog.far = v[1]; holdFar ??= camera.far; camera.far = Math.max(camera.far, v[1] + 200); } else if (holdFar) { camera.far = holdFar; holdFar = null; } camera.updateProjectionMatrix(); } });
let holdFar = null;
// (no OutputPass: the 숨결 filter above finishes the picture itself)
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  tilt.uniforms.uRes.value.set(innerWidth, innerHeight); grade.uniforms.uAspect.value = innerWidth / innerHeight; rays.uniforms.uAspect.value = innerWidth / innerHeight;
});
camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
// 자동 화질: if the machine can't hold ~50 fps, render fewer pixels (and lighter AO) so movement stays smooth
const perf = { t: 0, n: 0, pr: PR_MAX, steps: 0, cool: 3, lv: gfxEco ? 1 : 0, base: gfxEco ? 1 : 0 };
function setGfx(eco) {
  gfxEco = eco; try { localStorage.setItem('sumbi_gfx', eco ? 'eco' : 'high'); } catch (e) { /* private mode */ }
  PR_MAX = Math.min(devicePixelRatio, eco ? 1 : 1.5); perf.pr = PR_MAX; perf.lv = perf.base = eco ? 1 : 0; perf.good = 0; perf.cool = 2;
  renderer.setPixelRatio(PR_MAX); composer.setPixelRatio(PR_MAX); composer.setSize(innerWidth, innerHeight);
  ao.setQualityMode(eco ? 'Low' : 'Medium'); ao.configuration.halfRes = true;
  renderer.shadowMap.autoUpdate = !eco; renderer.shadowMap.needsUpdate = true;
  world.setEco?.(eco); bloomScale(eco); syncPr();
  const sp = SHADOW_PX(eco); if (sky.sun.shadow.mapSize.x !== sp) { sky.sun.shadow.mapSize.set(sp, sp); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; }
}
function adaptQuality(rawDt) {
  if (STILL || LOGIC || document.hidden || window.__noAdapt) return;
  if (capFps < 55 || menuUp() || !document.hasFocus() || performance.now() - lastInput > 30000) { perf.t = 0; perf.n = 0; return; } // held back on purpose (battery, standing still, a menu): not a slow machine
  perf.t += rawDt; perf.n++;
  if (perf.t < 2) return;
  const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
  if (perf.cool > 0) { perf.cool--; return; } // ignore loading hitches
  if (cut?.active() || cine.busy()) { perf.good = 0; return; } // a cutscene's one-off hitch (streaming the far shore) must not cost the whole game its sharpness
  // the cheap things go first (ambient occlusion, shadow detail), the picture's sharpness last — and it all comes back when the frame rate does
  const LV = [
    () => ao.setQualityMode('Medium'), () => ao.setQualityMode('Low'), () => ao.setQualityMode('Performance'), // (never switch the AO pass off: it is also what draws the scene)
    () => { sky.sun.shadow.mapSize.set(1024, 1024); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; },
  ];
  const maxPr = PR_MAX, minPr = fps < 26 ? 0.75 : Math.min(1, devicePixelRatio);
  perf.lv ??= 0;
  const setPr = (pr) => { perf.pr = pr; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); };
  if (fps < 48) {
    perf.good = 0;
    if (perf.lv < LV.length - 1) { perf.lv++; LV[perf.lv](); }
    else if (perf.pr > minPr) setPr(Math.max(minPr, perf.pr - 0.25));
    perf.cool = 1;
  } else if (fps > 57) {
    perf.good = (perf.good ?? 0) + 1;
    if (perf.good >= 3) { // steady and smooth for a while: give back one step
      perf.good = 0;
      if (perf.pr < maxPr) setPr(Math.min(maxPr, perf.pr + 0.25));
      else if (perf.lv > perf.base) { if (perf.lv === 3) { sky.sun.shadow.mapSize.set(SHADOW_PX(gfxEco), SHADOW_PX(gfxEco)); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; } perf.lv--; LV[Math.min(perf.lv, 2)](); }
    }
  } else perf.good = 0;
}

// ---------------- loop
// tall things between the camera and the player fade out so you never lose sight of yourself
const occluders = map.objects.filter((o) => o.mesh && ['house', 'poknang', 'sintree', 'lavacolumn'].includes(o.kind)).map((o) => {
  const box = new THREE.Box3().setFromObject(o.mesh), mats = [];
  o.mesh.traverse((c) => { if (c.isMesh && !c.material.transparent) { const src = c.material; c.material = src.clone(); c.material.onBeforeCompile = src.onBeforeCompile; c.material.customProgramCacheKey = src.customProgramCacheKey; c.material.transparent = true; mats.push(c.material); } });
  return { box, mats, a: 1 };
});
function updateOccluders(dt) {
  const px = player.group.position.x, pz = player.group.position.z;
  for (const o of occluders) {
    const b = o.box, reach = (b.max.y - b.min.y) * 1.9;
    const hide = px > b.min.x - 0.4 && px < b.max.x + 0.4 && pz < b.min.z + 0.2 && pz > b.min.z - reach;
    const want = hide ? 0.28 : 1;
    if (Math.abs(o.a - want) < 0.01) continue;
    o.a += (want - o.a) * Math.min(1, dt * 8);
    for (const m of o.mats) { m.opacity = o.a; m.depthWrite = o.a > 0.95; }
  }
}
const clock = new THREE.Clock();
let t = 0, frames = 0;
updateCamera(1);
const wchip = document.createElement('div'); wchip.id = 'weather';
const drawWchip = () => { wchip.innerHTML = `<b>${weatherPic(weather.W.icon, weather.W.name)} ${weather.W.name}</b> · ${weather.W.feel}${weather.W.note ? `<small>${weather.W.note}</small>` : ''}`; };
drawWchip();
document.body.appendChild(wchip);
// 열린 섬의 기후: 어디에 있느냐에 따라 날씨가 바뀐다 (한라산 눈보라 · 중산간 함박눈 · 곶자왈 안개 · 남쪽 볕과 겨울비 · 동쪽 비바람 · 북쪽 북서풍)
function climateAt(x, y) {
  if (!map.open) return null;
  const i = map.idx(Math.max(0, Math.min(W - 1, Math.round(x))), Math.max(0, Math.min(H - 1, Math.round(y)))), m = map.elev[i] * 40, t = map.typ[i];
  if (m > 1350) return 'blizzard';
  if (m > 380) return 'midsnow';
  if (t === T.FOREST) return 'humid';
  if (x > 1690 && y > 300) return 'storm'; // 신양 · 섭지코지 · 성산 남쪽 바닷가 (하도 같은 북동쪽 마을은 북서풍 눈발)
  if (y > map.summit[1] + 120) return x > 720 && x < 1260 ? 'mild' : 'rain';
  return 'coast';
}
// 지역 이름: 걸어가는 곳에 따라 바뀐다. 조선의 세 고을(제주목 · 정의현 · 대정현)과 가장 가까운 실제 마을·명소 이름
const DISTRICT_NAME = { village: '하도', oreum: '김녕 들녘', yeongsil: '영실', wind: '신양 바닷가', final: '우도' };
function countyAt(x, y) { // 한라산 등성이를 따라 북쪽은 제주목, 남쪽은 서쪽 대정현 · 동쪽 정의현
  const lon = PROJ.lon0 + x / PROJ.kx, lat = PROJ.lat0 - y / PROJ.ky;
  if (lat > 33.362 + (lon - 126.53) * 0.2) return '제주목';
  return lon < 126.47 ? '대정현' : '정의현';
}
function regionAt(x, y) {
  if (!map.open) return null;
  const d = map.districts?.find((q) => x >= q.ox && x < q.ox + 56 && y >= q.oy && y < q.oy + 44);
  const m = map.elev[map.idx(Math.max(0, Math.min(W - 1, Math.round(x))), Math.max(0, Math.min(H - 1, Math.round(y))))] * 40;
  if (d && DISTRICT_NAME[d.name]) return { name: DISTRICT_NAME[d.name], county: d.name === 'final' ? '바다 건너 섬' : countyAt(x, y) };
  const sh = isleShrines?.sites.find((q) => Math.hypot(q.cx - x, q.cy - y) < 9); if (sh) return { name: sh.name, county: countyAt(x, y) };
  if (m > 1350) return { name: '한라산 꼭대기', county: '백록담 가는 길' };
  let best = null, bd = 46;
  for (const p of map.places ?? []) { if (p.kind === 'memorial') continue; const dd = Math.hypot(p.x - x, p.y - y) - (p.kind === 'village' || p.kind === 'town' ? 6 : 0); if (dd < bd) { bd = dd; best = p; } }
  if (best) return { name: best.name.split(' · ')[0], county: m > 600 ? '한라산 자락' : countyAt(x, y) };
  return { name: m > 600 ? '한라산 자락' : m > 200 ? '중산간 들녘' : '바닷가 길', county: countyAt(x, y) };
}
let region = null, regionShown = '', regionT = 0, regionSeen = -99;
const regionEl = document.createElement('div'); regionEl.id = 'region'; regionEl.className = 'hide'; document.body.appendChild(regionEl);
function updateRegion(dt) {
  if (TITLE) return; // the start page names no place
  if (!map.open) { regionEl.classList.add('hide'); return; }
  regionT -= dt; if (regionT > 0) return; regionT = 0.5;
  const r = regionAt(player.fx, player.fy); if (!r) return;
  const key = `${r.county}·${r.name}`;
  if (key !== region?.key) { region = { ...r, key, since: t }; regionEl.innerHTML = `<small>${r.county}</small><b>${r.name}</b>`; regionEl.classList.remove('hide'); }
  // a new place you have actually arrived in (stayed 2 s): its name rises over the screen, at most every 18 s
  if (regionShown !== region.name && t - region.since > 2 && t - regionSeen > 18 && !cine.busy() && !cut?.active() && !INTRO) { regionShown = region.name; regionSeen = t; cine.areaTitle(region.name, region.county, 2.6); }
  else if (!regionShown) regionShown = region.name; // where you start: no banner
}
const flashEl = document.createElement('div'); flashEl.id = 'lightning'; document.body.appendChild(flashEl);
let climateT = 0, lastFlash = 0;
let fogHold = null;
function updateClimate(dt) {
  updateRegion(dt);
  if (!map.open) return;
  climateT -= dt;
  if (climateT <= 0) {
    climateT = 1;
    const k = TITLE ? 'sea' : saved.peace ? 'clear' : climateAt(player.fx, player.fy); // the start page: a clear evening · the island at peace: clear skies everywhere
    if (k && weather.set(k)) { drawWchip(); wchip.classList.remove('turn'); void wchip.offsetWidth; wchip.classList.add('turn'); } // the weather card turns over as the sky changes
  }
  if (sea?.active()) return;
  if (fogHold) { scene.fog.near = fogHold[0]; scene.fog.far = fogHold[1]; return; } // a cutscene wants the far horizon
  let [n0, f0] = weather.W.fog ?? [70, 260];
  if (boss?.st?.started && !boss.st.done) { n0 = Math.max(n0, 80); f0 = Math.max(f0, 260); } // in a boss fight you always see the whole arena
  scene.fog.near += (n0 - scene.fog.near) * Math.min(1, dt * 0.4); scene.fog.far += (f0 - scene.fog.far) * Math.min(1, dt * 0.4);
  const fl = weather.flash?.() ?? 0; flashEl.style.opacity = String(fl * 0.55);
  if (fl > 0.95 && t - lastFlash > 1) { lastFlash = t; setTimeout(() => sfx('thunder'), 300 + Math.random() * 900); }
}
const SIJIN = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
function clockText() { // 조선의 시각: 열두 시진 (자시 = 밤 11시~1시), 초·정
  const i = Math.floor(((hours + 1) % 24) / 2), half = ((hours + 1) % 2) >= 1 ? '정' : '초';
  const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
  $('#clock').innerHTML = `${SIJIN[i]}시 ${half}<small>동짓달 · ${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}</small>`;
}
// ---------------------------------------------------------------- 이야기 목적지 (미니맵 화살표)
function introGoal() {
  const step = intro?.st.step, P = [player.tx, player.ty];
  const nearest = (list) => list.reduce((b, q) => (!b || Math.hypot(q[0] - P[0], q[1] - P[1]) < Math.hypot(b[0] - P[0], b[1] - P[1]) ? q : b), null);
  if (step === 2) { const q = nearest(items.filter((i) => !i.taken).map((i) => [i.x, i.y])); return q && { x: q[0] + 0.5, y: q[1] + 0.5, label: '갯바위 · 보말' }; }
  if (step === 4 || step === 5) { const w = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (WATER(map.at(x, y)) && !blocked(x, y)) w.push([x, y]); const q = nearest(w); return q && { x: q[0] + 0.5, y: q[1] + 0.5, label: '바다' }; }
  if (step === 6) { const q = nearest(combat.enemies.filter((e) => !e.dying).map((e) => [e.x - 0.5, e.y - 0.5])); return q && { x: q[0] + 0.5, y: q[1] + 0.5, label: '검은 숨' }; }
  return null;
}
// ---------------------------------------------------------------- 퀘스트
// 초반: 네 던전의 힘(불씨·자맥질·돌담·방패연)을 얻을 때까지는 큰 줄기를 무조건 안내한다.
// 넷을 다 얻으면 자유 — 나머지는 J 퀘스트 목록에서 고른 것만 안내한다.
function exitGoal(to, label, todo) {
  const e = map.exits?.find((x) => x.to === to); if (!e) return null;
  return e.tiles ? { x: e.tiles[0][0] + 0.5 + (e.tiles.length - 1) / 2, y: e.tiles[0][1] + 0.5, label, todo } : { x: (e.x0 + e.x1) / 2 + 0.5, y: (e.y === 0 ? 2 : e.y - 2) + 0.5, label, todo };
}
function towards(area, label, todo) { // in the right area: null (caller gives the spot); elsewhere: the next exit on the way
  if (area === MAPNAME) return null;
  const hop = HOP[MAPNAME]?.[area]; if (!hop) return null;
  return exitGoal(hop, josa(AREA_KO[hop], '으로'), `${todo} · 먼저 ${josa(AREA_KO[hop], '으로')} 가자`);
}
function shrineDone() { return shrines.save() ?? {}; }
function skillOf(id) { return combat.st.skills.includes(id); }
function siteGoal(id, label, todo) {
  for (const [name, d] of ISLAND ? [['village', VD], ['oreum', OD]] : [[MAPNAME, { ox: 0, oy: 0 }]]) { const st = shrineSites(name).find((x) => x.id === id); if (st) return { x: st.altar[0] + 0.5 + d.ox, y: st.altar[1] + 0.5 + d.oy, label, todo }; }
  return null;
}
const ZB = (name) => DIST(name)?.zones?.boss; // a boss's arena on the island
function caveGoal() { const e = map.exits.find((x) => x.to === 'cave'); return e ? { x: e.tiles[0][0] + 0.5, y: e.tiles[0][1] + 0.5, label: '김녕사굴 입구', todo: '김녕 들녘의 굴 입구로 들어가자 · 굴 가장 깊은 곳에 큰 뱀이 있다' } : null; }
function questList() {
  const D = shrineDone(), B = !!saved.bossDone, mainDone = MAIN_SKILLS.every(skillOf);
  const lookoutDone = bag.dex?.places?.lookout === 2 || !!bag.lookoutHit;
  const q = [
    { id: 'sum1', main: true, title: '할망의 숨결', area: 'village', est: 2, where: '할망 집 마당 (마을 서쪽)', how: ['할망 집 마당으로 간다', '푸르게 빛나는 숨결 바로 옆에서 E'], done: !!(saved.sum1 || (HAS_VILLAGE && sumTaken)),
      target: () => ({ x: sum.position.x, y: sum.position.z, label: '할망 집 · 숨결', todo: '할망 집 마당에서 빛나는 할망의 숨결을 줍자 (E)' }) },
    { id: 'snake', main: true, title: '김녕굴 · 큰 뱀', area: 'cave', est: 15, where: '김녕 들녘의 김녕사굴 입구 → 굴 가장 깊은 곳', reward: '불씨',
      how: ['하도리에서 서쪽 길을 따라 김녕 들녘으로 → 김녕사굴 입구', '굴 미로와 용암 동굴을 지나 가장 안쪽 넓은 곳으로', '몸의 검은 갑옷을 빗창(X)으로 모두 부순다 → 뱀이 쓰러지면 머리의 검은 탈을 친다', '잡귀가 계속 불려 나온다 · 장터의 검·갑옷·몸국·전복죽·액막이 부적을 챙기자'],
      done: B, target: () => CAVE ? { x: map.zones.boss.x, y: map.zones.boss.y, label: '큰 뱀', todo: '굴 가장 깊은 곳의 큰 뱀에게 가자 · 검은 갑옷부터 부수자' } : ISLAND ? caveGoal() : null },
    { id: 'bird', main: true, title: '산방산 · 검은 숨의 큰 새', area: 'cliff', est: 12, where: '섬 남서쪽 대정현 · 산방산 꼭대기', reward: '자맥질',
      how: ['섬 남서쪽 대정현의 산방산까지 간다 (Tab 지도)', '가파른 비탈을 올라 꼭대기 바위 둥지로', '날아다닐 때는 불씨(C)를 던진다 · 붉은 원이 생기면 피했다가 내려앉은 새를 빗창(X)으로 친다'],
      done: !!saved.birdDone, locked: skillOf('bulssi') ? null : '먼저 김녕굴 큰 뱀에게서 불씨를 되찾자',
      target: () => ISLAND && map.birdArena ? { x: map.birdArena.x, y: map.birdArena.y, label: '산방산 꼭대기 · 큰 새의 둥지', todo: '산방산을 올라 꼭대기 바위 둥지로 · 날 때는 불씨, 내려앉으면 빗창' } : MAPNAME === 'cliff' ? { x: map.zones.boss.x, y: map.zones.boss.y, label: '큰 새의 둥지', todo: '용머리 끝 모래밭 · 날 때는 불씨, 내려앉으면 빗창' } : null },
    { id: 'giant', main: true, title: '영실 · 오백장군 바위 거인', area: 'yeongsil', est: 12, where: '한라산 남서쪽 기슭 영실 → 얼음 내 건너 장군 바위 골', reward: '돌담 세우기',
      how: ['한라산 남서쪽 기슭의 영실로 오른다', '꽁꽁 언 얼음 내를 걸어서 건넌다', '바닥이 붉게 빛나면 피하고, 주먹이 땅에 박혔을 때 빗창으로 친다 · 날아오는 바위 그림자도 피하자'],
      done: !!saved.giantDone, locked: null,
      target: () => ISLAND && ZB('yeongsil') ? { x: ZB('yeongsil').x, y: ZB('yeongsil').y, label: '영실 · 오백장군 골', todo: '한라산 영실로 올라 오백장군 바위 골로 · 주먹이 박혔을 때 친다' } : MAPNAME === 'yeongsil' ? { x: map.zones.boss.x, y: map.zones.boss.y, label: '장군 바위 골', todo: '얼음 내를 헤엄쳐 건너 남쪽 장군 바위 골로 · 주먹이 박혔을 때 친다' } : null },
    { id: 'wind', main: true, title: '섭지코지 · 검은 돌개바람', area: 'wind', est: 12, where: '섬 동쪽 끝 섭지코지 → 맞바람 골 → 신양 바닷가', reward: '방패연',
      how: ['섬 동쪽 끝, 성산 곁의 섭지코지로', '맞바람 골: 바람이 잦아들 때 달려(Shift) 바람막이 돌담 뒤로 · 너무 멀면 내 돌담(C)을 세운다', '돌개바람은 빨아들인다 · 돌담 뒤에 숨자', '숨을 크게 들이쉬고 내뱉은 뒤 잦아들 때 속을 친다'],
      done: !!saved.windDone, locked: skillOf('dodam') ? null : '맞바람 골을 지나려면 돌담 세우기가 필요하다 · 영실의 바위 거인을 먼저',
      target: () => ISLAND && ZB('wind') ? (map.zones.gale && player.fx < map.zones.gale.x1 + 1 && Math.abs(player.fy - (map.zones.gale.y0 + map.zones.gale.y1) / 2) < 30 ? { x: map.zones.gale.x1 + 1.5, y: (map.zones.gale.y0 + map.zones.gale.y1) / 2 + 0.5, label: '맞바람 골 끝', todo: '돌담(C)을 세우고 그 뒤에서 쉬며 나아가자' } : { x: ZB('wind').x, y: ZB('wind').y, label: '신양 바닷가 · 돌개바람', todo: '바닷가의 검은 돌개바람 · 잦아들 때 속을 친다' }) : MAPNAME === 'wind' ? (player.fx < (map.zones.gale?.x1 ?? 0) + 1 ? { x: (map.zones.gale.x1 ?? 36) + 1.5, y: 21.5, label: '맞바람 골 끝', todo: '돌담(C)을 세우고 그 뒤에서 쉬며 동쪽으로 · Shift로 달리면 나아간다' } : { x: map.zones.boss.x, y: map.zones.boss.y, label: '돌개바람', todo: '잦아들 때 속을 쳐라 · 빨려 들면 돌담 뒤로' }) : null },
    // ---- free quests (본편)
    { id: 'haesin', title: '해신당 · 먹돌 바치기', area: 'village', est: 4, where: '마을 북쪽 바닷가 해신당', how: ['제단 앞에서 E로 방법을 듣는다', '먹돌 쪽으로 걸어 밀어서 제단 앞 빈자리 두 곳에 채운다', '꼼짝 못 하게 되면 제단에서 E로 돌을 제자리에 되돌린다'], done: !!D.haesin,
      target: () => siteGoal('haesin', '해신당', '먹돌 두 개를 밀어 제단 앞 빈자리에 채우자') },
    { id: 'ilwe', title: '일뤠당 · 정낭 걸기', area: 'village', est: 5, where: '마을 남쪽 일뤠당과 남쪽 줄 세 집 대문', how: ['일뤠당 제단에서 E로 단서를 듣는다', '정낭: 0개 집에 있음 · 1개 곧 돌아옴 · 2개 조금 멀리 · 3개 멀리 나감', '고씨네·양씨네·부씨네 대문 정낭 옆에서 E로 나무 수를 맞춘다'], done: !!D.ilwe,
      target: () => { if (talked.ilweClue && shrines.wrongGates().length) { const g = shrines.wrongGates().sort((p, r) => Math.hypot(p.x - player.tx, p.y - player.ty) - Math.hypot(r.x - player.tx, r.y - player.ty))[0]; return { x: g.x, y: g.y + 0.5, label: `${g.who} 정낭`, todo: `${g.who} 대문 정낭을 E로 바꾸자 · 단서: ${g.clue}` }; } return siteGoal('ilwe', '일뤠당', '제단 앞에서 E로 단서를 듣자'); } },
    { id: 'bonhyang', title: '본향당 · 물색 천', area: 'oreum', est: 5, where: '오름 들녘 서쪽 신목', how: ['제단에서 E · 바람이 천을 흔드는 순서를 잘 본다', '네 기둥의 천을 같은 순서대로 E로 흔든다', '틀리면 처음부터 다시 보여 준다'], done: !!D.bonhyang,
      target: () => siteGoal('bonhyang', '본향당', '제단에서 E · 바람이 흔든 순서대로 천을 흔들자') },
    { id: 'deungbul', title: '궤네깃당 · 아홉 돌등', area: 'oreum', est: 6, where: '김녕 들녘 남동쪽', how: ['돌등을 만지면(E · 불씨도 된다) 그 돌등과 위아래 · 양옆이 함께 켜지고 꺼진다', '아홉을 모두 밝히면 당이 깨어난다', '가운데를 만지면 다섯이 바뀐다 · 귀퉁이는 셋'], done: !!D.deungbul,
      target: () => siteGoal('deungbul', '궤네깃당', '아홉 돌등을 모두 밝히자') },
    ...(isleShrines ? isleShrines.sites.map((st) => ({ id: st.id, title: `${st.name} · ${{ matrix: '그림 규칙', hanoi: '맷돌 옮기기', scale: '저울', jugs: '물허벅 나누기', statues: '돌하르방 돌리기', path: '한붓그리기', stacks: '돌탑 수열' }[st.kind]}`, area: MAPNAME, est: 8,
      where: st.name, how: [...st.puzzle.intro, '제단에서 E를 누르면 시험을 다시 들을 수 있다'], done: !!D[st.id],
      target: () => ({ x: st.cx + 0.5, y: st.cy + 0.5, label: st.name, todo: '당의 제단에서 E · 시험을 풀자' }) })) : []),
    { id: 'lookout', title: '오름 정상 오르기', area: 'oreum', est: 4, where: '오름 들녘 가운데 봉우리', how: ['비탈길을 따라 꼭대기까지 오른다', '정상에 서면 들녘 지도가 모두 펼쳐진다'], done: lookoutDone,
      target: () => map.lookout ? { x: map.lookout[0] + 0.5, y: map.lookout[1] + 0.5, label: '오름 정상', todo: '오름 정상에 오르자' } : null },
    { id: 'wisps', title: '흩어진 숨결 모으기', area: MAPNAME, est: 30, where: '섬 곳곳의 구석진 곳', progress: `숨결 ${bag.sum ?? 0} / 40 · 이 지역에 ${wisps?.remaining() ?? 0}줌 남음`, how: ['푸르게 빛나는 숨결이 집 뒤·바위 틈·숲 구석에 숨어 있다', '가까이 가면 저절로 모인다', '모은 숨결은 할망의 힘이 되어 체력이나 숨을 키울 수 있다'],
      done: (wisps?.remaining() ?? 0) === 0 && wisps?.elsewhere().length === 0,
      target: () => { const w = wisps?.nearest(); if (w) return { x: w.x + 0.5, y: w.y + 0.5, label: '흩어진 숨결', todo: '가장 가까운 숨결로' }; const other = wisps?.elsewhere()[0]; return other ? towards(other, '다른 지역', '이 지역의 숨결은 다 모았다') : null; } },
    ...(sea?.story ? [{ id: 'halmang', main: false, title: '할망의 마지막 물질', area: MAPNAME, est: 10, where: '하도 앞바다 밑의 궤', progress: sea.caveDone() ? '' : '물 위로 떠오른 푸른 숨방울을 따라가자',
      how: ['하도 앞바다에 푸른 숨방울이 줄지어 떠 있다 · 할망이 마지막으로 남긴 숨이다', '자맥질(C)로 물속 바닥까지 내려가 숨방울을 따라 바닷속 궤로 들어간다', '궤 안의 검은 해파리에 닿으면 숨이 확 빠진다 · 궤 끝 숨구멍에서는 숨을 돌릴 수 있다'],
      done: sea.caveDone(), locked: skillOf('heom') ? null : '자맥질이 필요하다 · 산방산 꼭대기의 큰 새',
      target: () => ({ x: sea.story.x + 0.5, y: sea.story.y + 0.5, label: '할망의 궤', todo: '자맥질(C)로 물속에 들어 숨방울을 따라가자' }) }] : []),
    ...(sea?.shrine ? [{ id: 'yongwang', title: '용왕 제단 · 조개 짝 맞추기', area: MAPNAME, est: 8, where: '성산 앞바다 밑', how: ['자맥질(C)로 바다 밑까지 내려간다', '제단 앞 조개 여덟을 두 개씩 열어 같은 빛깔 진주끼리 짝짓는다', '틀리면 다시 닫힌다 · 어디에 무엇이 있었는지 기억하자'],
      done: !!D.yongwang, locked: skillOf('heom') ? null : '자맥질이 필요하다',
      target: () => ({ x: sea.shrine.cx + 0.5, y: sea.shrine.cy + 0.5, label: '용왕 제단', todo: '바다 밑 제단으로' }) }] : []),
    ...(life ? [{ id: 'summits', title: '오름과 산 꼭대기의 보따리', area: MAPNAME, est: 60, where: '이름난 오름 꼭대기 · 한라산 백록담', progress: `푼 보따리 ${life.caches.filter((c) => c.open).length} / ${life.caches.length}`,
      how: ['이름난 오름과 한라산 꼭대기마다 누군가 돌무더기 위에 보따리를 두고 갔다', '높고 험한 산일수록 좋은 것이 들어 있다 (엽전 · 표고버섯 · 더덕 · 떡)', '한라산 백록담의 보따리를 풀면 체력 한 칸이 영원히 늘어난다', '산을 오를수록 검은 숨이 짙고 큰 놈이 많다 · 비탈의 표고와 더덕으로 버티자'],
      done: life.caches.every((c) => c.open),
      target: () => { const c = life.nearestCache(); return c ? { x: c.x + 0.5, y: c.y + 0.5, label: `${c.name} 꼭대기`, todo: '꼭대기의 보따리를 풀자 (E)' } : null; } }] : []),
    { id: 'final', title: '우도 · 검은 숨의 근원', area: 'final', est: 25, where: '성산 앞바다 건너 우도 · 분화구',
      how: ['성산 앞바다를 헤엄쳐 우도로 건너간다 (자맥질)', '섬의 갈라진 땅은 방패연(C)으로 건넌다', '분화구의 검은 숨의 근원: 세 번 모습을 바꾸는 마지막 보스', '아주 세다 · 숨결을 모아 체력을 키우고, 장터의 가장 좋은 무기·갑옷, 몸국·전복죽·액막이 부적을 챙기자'],
      main: mainDone, boss: true, // once the four gods are woken this is the story: listed first, in red, with its warning
      aura: mainDone ? '알 수 없는 검은 기운이 느껴진다… 섬의 숨을 모두 삼킨 큰 것이 우도 분화구에서 기다린다. 네 신의 힘을 얻은 지금, 그것과 맞설 차례다.'
        : '알 수 없는 검은 기운이 바다 건너에서 느껴진다… 네 신당의 힘을 모두 모으면 그곳으로 가는 길이 보일 것이다.',
      done: !!saved.finalDone, locked: mainDone ? null : `네 신당의 힘이 모두 필요하다 (${MAIN_SKILLS.filter(skillOf).length}/4)`,
      progress: `숨결 ${bag.sum ?? 0} / 40 · 체력 ${combat.st.hpMax / 2}칸 · 무기: ${economy.gearName?.() ?? ''}`,
      target: () => ISLAND && ZB('final') ? { x: ZB('final').x, y: ZB('final').y, label: '우도 분화구', todo: '성산 앞바다를 헤엄쳐 우도로 · 분화구의 검은 숨의 근원' } : MAPNAME === 'final' ? { x: map.zones.boss.x, y: map.zones.boss.y, label: '분화구', todo: '갈라진 땅은 방패연(C)으로 · 분화구의 검은 숨의 근원' } : MAPNAME === 'village' ? { x: 26, y: 3.5, label: '북쪽 바다', todo: '마을 북쪽 바다로 헤엄쳐 나가자' } : null },
    // ---- 이야기가 끝난 뒤 (근원을 쓰러뜨린 섬)
    ...(saved.peace ? [{ id: 'omen', title: '우도 · 다시 깨어난 네 신', area: RIFT ? 'rift' : 'final', est: 25, where: RIFT ? '돌 들판 한가운데' : '성산 앞바다 건너 우도 · 분화구 한가운데의 정낭 문',
      how: ['우도 분화구 한가운데의 정낭 문이 다시 빛난다 · 문 앞에서 E로 이세계로 들어간다', '이세계의 네 신: 모든 공격이 한 번 더 몰아친다 (주황빛 메아리) · 공격이 닿는 거리도 1.5배 · 잡귀도 계속 불려 나온다', '넷을 모두 쓰러뜨리면 검은 숨의 근원이 다시 일어선다 · 체력 두 배, 더 아프고, 처음 보는 공격 (검은 별비 · 시공의 균열 · 되감기)', '근원이 본래의 모습을 드러내면 시공의 짓누름: 걸음이 느려지고 힘이 70%로 줄어든다 · 몸국 · 전복죽 · 액막이 부적을 넉넉히'],
      main: !saved.trueDone, boss: true,
      aura: '우도 쪽에서 다시 불길한 기운이 느껴진다… 분화구의 정낭 문 너머, 시공 바깥에서 네 신이 깨어나 기다린다. 그리고 그 뒤에 — 쓰러진 줄 알았던 근원이…',
      done: !!saved.trueDone,
      target: () => RIFT ? { x: map.zones.boss.x, y: map.zones.boss.y, label: '돌 들판 한가운데', todo: '네 신에게로' } : udoGate && !udoGate.broken ? { x: udoGate.x + 0.5, y: udoGate.y + 1.5, label: '우도 · 정낭 문', todo: '분화구 한가운데의 문 앞에서 E · 이세계로' } : ISLAND && DIST('final')?.zones?.boss ? { x: DIST('final').zones.boss.x, y: DIST('final').zones.boss.y, label: '우도 분화구', todo: '우도 분화구로' } : null }] : []), // (asked before ZB exists, on the first frame: DIST)
    ...(memo ? [{ id: 'memorial', title: '추모의 길 · 잊지 말아야 할 자리', area: MAPNAME, est: 30, where: '동백 숲 (4·3) · 제주시 연동 · 서귀포시 남원읍 · 제주시 한림읍',
      progress: `추모 ${memo.done()} / ${memo.total()}`,
      how: ['지도와 미니맵의 花 표시가 추모의 자리다', '가까이 가면 마음이 숙연해진다 · 추모할지 고른다', '표지판 위의 i를 누르면 (또는 표지판 앞에서 E) 실제로 일어난 일을 읽을 수 있다'],
      main: memo.done() < memo.total(), done: memo.done() >= memo.total(),
      target: () => { const m = memo.nearest(); return m ? { x: m.x + 0.5, y: m.y + 1.5, label: m.name, todo: `${m.town} · 추모의 자리로` } : null; } }] : []),
  ];
  return q;
}
function mainQuest() { return questList().find((q) => q.main && !q.done); }
function questGoal(q) {
  if (!q || q.done || q.locked) return null;
  if (!ISLAND && q.area !== MAPNAME && q.id !== 'wisps') return towards(q.area, q.title, q.title);
  if (CAVE && q.area !== 'cave') return towards('oreum', q.title, q.title);
  try { return q.target?.() ?? null; } catch (e) { console.error(e); return null; }
}
function storyGoal() {
  if (INTRO) return introGoal();
  if (ENDING || TITLE) return null;
  if (cut?.active()) return null; // no beacon or trail inside a story scene
  if (boss && (boss.st.started || !['sleep', 'free'].includes(boss.st.phase)) && boss.st.phase !== 'free') return null; // in a boss fight: no trail, no beacon
  const main = mainQuest();
  if (main && !main.locked) return questGoal(main); // 초반: 무조건 안내
  const tq = bag.track && questList().find((q) => q.id === bag.track);
  if (tq && (tq.done || tq.locked)) { if (tq.done) toast(`퀘스트 완료 · ${tq.title}`, 'J로 다음 퀘스트를 고르자'); bag.track = null; return null; }
  return tq ? questGoal(tq) : null;
}

// 다음 할 일 카드 + 목적지 위 빛기둥 (world beacon)
const questEl = document.createElement('div'); questEl.id = 'quest'; questEl.className = 'hide'; document.body.appendChild(questEl);
const beacon = new THREE.Group();
{
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 9, 16, 1, true), beamMat); beam.position.y = 4.5; beacon.add(beam);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd070).multiplyScalar(2.2) })); gem.position.y = 1.9; gem.scale.y = 1.5; beacon.add(gem);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = 0.04; beacon.add(ring);
  beacon.userData = { beam, gem, ring }; beacon.visible = false; scene.add(beacon);
}
let questKey = '';
// 빛 발자국: the walkable route to the goal, drawn as glowing dots on the ground that flow toward it
const TRAIL_N = 18;
const trailDots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb840).multiplyScalar(2.2), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), TRAIL_N);
trailDots.frustumCulled = false; trailDots.count = 0; scene.add(trailDots);
let trailPath = [], trailFrom = '', trailT = 0;
// A* over walkable tiles (no wall-hopping: the trail always shows a way you can simply walk), preferring roads.
// The search arrays are allocated once and reused (the island is millions of tiles: no per-call garbage).
const RT = { g: null, from: null, stamp: null, gen: 0, heap: [] };
function walkable(cx, cy, nx, ny) {
  if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
  if (map.walls.has(`${nx},${ny}`) || world.solids.has(`${nx},${ny}`)) return false;
  const t = map.at(nx, ny); if (WATER(t) && !combat.canSwim(t)) return false;
  if (map.surface) { const d = map.surface(nx + 0.5, ny + 0.5) - map.surface(cx + 0.5, cy + 0.5); if (d > 2.2 && !WATER(map.at(cx, cy))) return false; }
  else if (Math.abs(map.height(nx, ny) - map.height(cx, cy)) > 0.55) return false;
  return true;
}
window.__fx = { composer, ao, tilt, bloom, grade, rays, cam: camera }; window.__scene = scene; window.THREE_ = THREE; window.__setGfx = (e) => setGfx(e); window.__renderer = renderer; window.__sky = sky; window.__sceneCount = () => { let n = 0, vis = 0; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isInstancedMesh) { n++; if (o.visible) vis++; } }); return [n, vis]; }; window.__route = (gx, gy) => routeTo(gx, gy); window.__npcs = () => npcs.map((n) => [n.id, n.actor.tx, n.actor.ty]); window.__canStand = (x, y) => canStand(x, y); window.__walkable = (a, b, c, d) => walkable(a, b, c, d);
function routeTo(gx, gy) {
  const sx = player.tx, sy = player.ty, tx = Math.floor(gx), ty = Math.floor(gy);
  if (sx === tx && sy === ty) return [];
  const N = W * H;
  if (!RT.g || RT.g.length !== N) { RT.g = new Float32Array(N); RT.from = new Int32Array(N); RT.stamp = new Uint32Array(N); }
  const gen = ++RT.gen, G = RT.g, F = RT.from, ST = RT.stamp, heap = RT.heap; heap.length = 0;
  const hfun = (x, y) => Math.hypot(x - tx, y - ty);
  const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const s0 = sy * W + sx; ST[s0] = gen; G[s0] = 0; F[s0] = s0; push(s0, hfun(sx, sy));
  let best = s0, bestH = hfun(sx, sy), done = false;
  for (let it = 0; heap.length && it < 26000; it++) {
    const [, c] = pop(), cx = c % W, cy = (c / W) | 0;
    const h = hfun(cx, cy); if (h < bestH) { bestH = h; best = c; }
    if (cx === tx && cy === ty) { best = c; done = true; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
      const goalTile = nx === tx && ny === ty;
      if (!goalTile && !walkable(cx, cy, nx, ny)) continue;
      const cost = G[c] + (map.road?.[n] ? 0.7 : 1);
      if (ST[n] === gen && G[n] <= cost) continue;
      ST[n] = gen; G[n] = cost; F[n] = c; push(n, cost + hfun(nx, ny) * 1.05);
    }
  }
  const path = []; for (let c = best; c !== s0 && path.length < 3000; c = F[c]) path.push([c % W, (c / W) | 0]);
  path.reverse(); path.found = done; return path;
}
const _m4 = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
function updateTrail(g, t, dt) {
  if (!g || INTRO && !g) { trailDots.count = 0; return; }
  const key = `${player.tx},${player.ty}>${Math.floor(g.x)},${Math.floor(g.y)}`;
  trailT -= dt;
  if (key !== trailFrom && trailT <= 0) { trailFrom = key; trailT = 0.5; trailPath = routeTo(g.x, g.y); }
  const n = Math.min(TRAIL_N, trailPath.length);
  trailDots.count = n;
  for (let i = 0; i < n; i++) {
    const [x, y] = trailPath[i];
    const wave = 0.5 + 0.5 * Math.sin(t * 6 - i * 0.7); // a pulse running toward the goal
    const fade = 1 - i / (TRAIL_N + 2);
    _p.set(x + 0.5, (map.surface ? map.surface(x + 0.5, y + 0.5) : 0) + 0.06, y + 0.5);
    _s.setScalar((0.7 + wave * 0.6) * fade + 0.15);
    _m4.compose(_p, _q, _s); trailDots.setMatrixAt(i, _m4);
  }
  trailDots.instanceMatrix.needsUpdate = true;
}
function updateQuest(t, dt = 1 / 60) {
  let g = null; try { g = storyGoal(); } catch (e) { console.error(e); }
  try { updateTrail(g, t, dt); } catch (e) { console.error(e); trailDots.count = 0; }
  const busyUI = INTRO || economy.isOpen() || closet.isOpen() || dex.isOpen() || mapui.isOpen() || qlog.isOpen() || stats.isOpen() || skillInfo.isOpen();
  questEl.classList.toggle('hide', busyUI || TITLE || ENDING);
  beacon.visible = !!g;
  if (!g) {
    const main = mainQuest();
    const html = main && main.locked ? `<small>다음 이야기</small><b>${main.title}</b><span>${main.locked}</span>`
      : `<small>자유롭게 돌아다니자</small><b>J · 퀘스트 목록에서 할 일을 골라 추적한다</b><span>숨결 ${bag.sum ?? 0} / 40</span>`;
    if (questKey !== html) { questKey = html; questEl.innerHTML = html; questEl.classList.add('idle'); }
    return;
  }
  questEl.classList.remove('idle');
  const d = Math.round(Math.hypot(g.x - (player.fx + 0.5), g.y - (player.fy + 0.5)));
  const ang = Math.atan2(g.y - (player.fy + 0.5), g.x - (player.fx + 0.5));
  const arrow = d < 2 ? '●' : '→↘↓↙←↖↑↗'[(Math.round(ang / (Math.PI / 4)) + 8) % 8];
  const key = `${g.label}|${g.todo}|${d}|${arrow}`;
  if (key !== questKey) {
    const fresh = !questKey.startsWith(`${g.label}|`);
    questKey = key;
    const mq = mainQuest();
    const bossOn = mq ? !!(mq.boss && !mq.locked) : !!questList().find((q) => q.id === bag.track)?.boss;
    questEl.classList.toggle('boss', !!bossOn);
    questEl.innerHTML = `<small>${bossOn ? '⚠ 보스 · 알 수 없는 기운 · ' + (mq?.title ?? '') : mq && !mq.locked ? '이야기 · ' + mq.title : '추적 중 · J'}</small><b>${g.todo ?? g.label}</b><span><i>${arrow}</i>${g.label} · ${d < 2 ? '바로 여기' : `${d}걸음`}</span>`;
    if (fresh) {
      questEl.classList.remove('pop'); void questEl.offsetWidth; questEl.classList.add('pop');
      if (!INTRO && updateQuest.seen) { sfx('chime'); toast(`목적지 · ${g.label}`, `${g.todo ?? ''} · 빛기둥과 빛 발자국을 따라가자`); }
      updateQuest.seen = true;
    }
  }
  const { beam, gem, ring } = beacon.userData;
  const h = map.surface ? map.surface(g.x, g.y) : 0;
  beacon.position.set(g.x, h, g.y);
  const near = Math.min(1, d / 6); // fade the beam out as you arrive so it doesn't cover the puzzle
  beam.material.opacity = (0.32 + 0.16 * Math.sin(t * 3)) * near; beam.visible = near > 0.05;
  gem.position.y = 1.9 + Math.sin(t * 2.4) * 0.15; gem.rotation.y = t * 1.8;
  ring.scale.setScalar(1 + ((t * 0.8) % 1) * 1.4); ring.material.opacity = 0.8 * (1 - ((t * 0.8) % 1));
}

// 도감: things come into view → a black silhouette; arriving somewhere → the place is filled in
let dexT = 0;
const SHRINE_SPOTS = shrineSites(MAPNAME).map((s) => [s.id, s.altar]);
const BAT_ROOSTS = CAVE ? [[30, 25], [35, 24], [39, 25]] : [];
function dexWatch(dt) {
  dexT -= dt; if (dexT > 0) return; dexT = 0.5;
  const px = player.tx, py = player.ty, near = (x, y, r) => Math.hypot(px - x, py - y) < r;
  for (const e of combat.enemies) if (!e.dying && near(e.x, e.y, 7)) dex.seen('foe', e.kind);
  for (const n of npcs) if (near(n.actor.tx, n.actor.ty, 6)) dex.seen('people', n.id);
  for (const [id, [x, y]] of SHRINE_SPOTS) if (near(x, y, 6)) dex.seen('places', id);
  for (const [x, y] of BAT_ROOSTS) if (near(x, y, 7)) dex.seen('foe', 'bat');
  if (map.memorial && near(map.memorial[0], map.memorial[1], 8)) dex.seen('places', 'memorial');
  if (map.lookout && near(map.lookout[0], map.lookout[1], 10)) dex.seen('places', 'lookout');
}
let mystGoal = 0;
const mystSpots = [...(map.places ?? []).filter((p) => /당|굴|폭포|백록담/.test(p.name ?? '')).map((p) => p.xy ?? [p.x, p.y]).filter((q) => q && q[0] != null)];
// 60 frames a second at most (a 120 Hz screen would otherwise draw every frame twice for nothing), 30 while a full menu covers the game
// ---- 빛 모음 (light pool): every lantern, glowing 보따리, 숨빛 and torch in the world is a point light, and a forward renderer
// pays for every one of them on every pixel of every lit surface — ~20 at once, most of them far off or not even lit.
// Instead the world's lights only describe themselves (they sit on a layer no camera draws), and a fixed handful of real
// lights is moved each frame to the ones that matter for this view. Same glow where you are looking, a fraction of the cost,
// and the light count never changes (so no shader ever has to be rebuilt mid-game).
const POOL_K = 6, LIGHT_LAYER = 31;
const lightPool = Array.from({ length: POOL_K }, () => { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.userData.pool = true; scene.add(l); return l; });
const _lp = new THREE.Vector3(), _lc = [];
function updateLightPool() {
  const fx = player.group.position.x, fz = player.group.position.z - 3; // the middle of the view (a little ahead of you)
  _lc.length = 0;
  scene.traverseVisible((o) => {
    if (!o.isPointLight || o.userData.pool) return;
    if (o.layers.mask !== 1 << LIGHT_LAYER) o.layers.set(LIGHT_LAYER);
    if (o.intensity <= 0.002) return;
    o.getWorldPosition(_lp);
    const reach = o.distance || 12, d = Math.max(0, Math.hypot(_lp.x - fx, _lp.z - fz) - reach);
    if (d > 30) return; // its light falls nowhere on screen
    _lc.push({ o, x: _lp.x, y: _lp.y, z: _lp.z, s: o.intensity / (1 + d * d * 0.03) });
  });
  _lc.sort((a, b) => b.s - a.s);
  for (let i = 0; i < POOL_K; i++) {
    const P = lightPool[i], c = _lc[i];
    if (!c) { P.intensity = 0; continue; }
    P.position.set(c.x, c.y, c.z); P.color.copy(c.o.color); P.intensity = c.o.intensity; P.distance = c.o.distance; P.decay = c.o.decay;
  }
}
setSkipGate(() => TITLE || INTRO || ENDING || !!cut?.active() || cine.busy() || !!ending2?.busy() || !!document.querySelector('#prologue, #credits, #credits2'));
// on battery (the browser can tell: Chrome's Battery API) 절전 spends even less
let unplugged = false, capFps = 60;
navigator.getBattery?.().then((b) => { const f = () => { unplugged = !b.charging; syncPr(); }; f(); b.addEventListener('chargingchange', f); }).catch(() => {});
// 절전 on battery: the picture is drawn at 80% and stretched to the window (the tilt-shift softens it anyway) — under 2/3 of the pixels
function syncPr() {
  const want = Math.min(devicePixelRatio, gfxEco ? (unplugged ? 0.8 : 1) : 1.5);
  if (Math.abs(want - PR_MAX) < 0.01) return;
  PR_MAX = want; perf.pr = want; renderer.setPixelRatio(want); composer.setPixelRatio(want); composer.setSize(innerWidth, innerHeight);
}
let nextFrame = 0, lastInput = performance.now(), lastMove = 0, lastPX = 0, lastPY = 0;
const fightNear = () => (boss && boss.st.started && boss.st.phase !== 'free') || combat.enemies.some((e) => !e.dying && Math.abs(e.x - player.fx) + Math.abs(e.y - player.fy) < 16);
for (const ev of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true });
const menuUp = () => qlog.isOpen() || dex.isOpen() || stats.isOpen() || mapui.isOpen() || closet.isOpen() || economy.isOpen() || settings.isOpen() || skillInfo.isOpen();
function loop() {
  if (!LOGIC && !STILL) {
    const now = performance.now();
    if (now < nextFrame - 1.5) { requestAnimationFrame(loop); return; }
    // a menu over the game, or nobody at the keys for half a minute: 30 frames; the window in the background: 15
    const idle = now - lastInput > 30000 && !cut?.active() && !cine.busy();
    // 절전: standing still with nothing happening round you — the sea and grass still move, just 30 times a second
    const calm = gfxEco && now - lastInput > 1200 && now - lastMove > 1200 && !cut?.active() && !cine.busy() && !dq && !fightNear();
    // frames per second. A frame not drawn is the only frame that costs nothing.
    //  절전 (기본): walking and looking about 30 · in a fight 60 (30 on battery) · standing still 20 (15 on battery)
    //  고화질: 60 (30 standing still) · either: a menu or nobody at the keys 10–30 · the window in the background 5
    //  (30 and 60 divide every screen's refresh evenly — no judder on a 60 Hz or a 120 Hz display)
    const fight = fightNear() || !!boss?.st?.started;
    const fps = !document.hasFocus() ? 5
      : menuUp() || idle ? (gfxEco ? 10 : 30)
      : !gfxEco ? (calm ? 30 : 60)
      : calm ? (unplugged ? 15 : 20)
      : fight && !unplugged ? 60 : 30;
    const step = 1000 / fps; capFps = fps;
    nextFrame = Math.max(nextFrame + step, now + step * 0.5);
    if (nextFrame > now + step * 1.5) nextFrame = now + step;
  }
  const P0 = performance.now(); renderer.info.reset();
  const raw = clock.getDelta(), dt = STILL ? 1 / 30 : LOGIC ? 1 / 60 : Math.min(raw, 0.05);
  adaptQuality(raw);
  t += dt;
  if (!STILL && !sleeping && !TITLE) hours += dt / 60; // the start page holds its golden hour
  if (RIFT) hours = 14.5; // beyond the rift no day turns: the light stands still
  if (hours >= 24) { hours -= 24; date.setDate(date.getDate() + 1); }
  if (!cut.active()) updatePlayer(dt);
  world.update?.(player.fx + 0.5, player.fy + 0.5);
  if (!TITLE && !INTRO && !cut.active()) stats.tick(dt);
  player.update(dt, t);
  combat.update(dt, t);
  cine.update(dt, t);
  if (!TITLE && !INTRO && !ENDING && !ending2?.busy() && !cut.active() && !cine.busy()) clearSkips(); // free play: no 'Esc 길게 눌러 건너뛰기' can linger over the game
  else syncSkip();
  mapui.update(dt);
  economy.update(dt, t);
  shrines.update(dt, t);
  dexWatch(dt);
  updateQuest(t, dt);
  wisps?.update(dt, t);
  life?.update(dt, t);
  updateFolk(dt); updateCoastFolk(dt); fauna?.update(dt, t);
  marks?.update(dt, t);
  sea?.update(dt, t);
  for (const st2 of statues) { st2.l.intensity = 1.8 + Math.sin(t * 2 + st2.g.position.x) * 0.5; st2.g.children[0].rotation.y = Math.sin(t * 0.3) * 0.08; }
  // 숨결 3줌마다 할망의 힘 (당 · 보스 · 이야기 · 숨빛 어느 것이든 세 번 해내면): 체력이나 숨을 키운다 (최종 보스를 이기려면 이 성장이 필요하다)
  if (!INTRO && !TITLE && !ENDING && growthSel < 0 && !dq && !cine.busy() && !cut.active() && !ending2?.busy() && !economy.isOpen() && !closet.isOpen() && !qlog.isOpen() && Math.floor((bag.sum ?? 0) / 3) > (bag.growthGiven ?? 0)) {
    bag.growthGiven = (bag.growthGiven ?? 0) + 1; openGrowth(); toast(`숨결 ${bag.growthGiven * 3}줌 · 할망의 힘`, '체력과 숨 중 하나를 키우자 (←→ 고르기 · E)');
  }
  for (const it of items) if (!it.taken) { const k = 0.5 + 0.5 * Math.sin(t * 3 + it.ph); it.glint.scale.setScalar(0.5 + k * 0.7); it.glint.material.opacity = 0.35 + k * 0.65; it.glint.position.y = 0.45 + k * 0.15; }
  // 오름 전망대: reaching the summit draws the whole area onto the map
  // (on the island the map is drawn from the start, so reaching the top must not wait for a map to unroll — it counts by itself)
  if (map.lookout && !bag.lookoutHit && bag.dex?.places?.lookout !== 2 && Math.hypot(player.tx - map.lookout[0], player.ty - map.lookout[1]) < 2.5 && !cine.busy()) {
    bag.lookoutHit = 1; const drew = mapui.revealAll(map.lookout[0], map.lookout[1]);
    dex.found('places', 'lookout');
    if (!bag.lookoutSum) { bag.lookoutSum = 1; bag.sum = (bag.sum ?? 0) + 1; hud(); }
    cine.areaTitle('오름 정상', drew ? '들녘이 먹물 번지듯 지도에 새겨졌다 · M 지도' : '들녘이 한눈에 내려다보인다 · 숨결 한 줌', 3.6);
    if (closet.give('acc', 'pinwheel')) setTimeout(() => cine.fanfare({ icon: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M8 8L8 1L13 4Z" fill="%23c8283a"/><path d="M8 8L15 8L12 13Z" fill="%232a5aa8"/><path d="M8 8L8 15L3 12Z" fill="%23f2c33a"/><path d="M8 8L1 8L4 3Z" fill="%233a9a5a"/></svg>'), kicker: '전설 장신구', title: '영등할망의 바람개비', desc: '바람의 여신이 남긴 바람개비 · 걸음 +15% · 세 번 휘두를 때마다 바람 칼날' }), 4200);
  }
  for (const n of npcs) n.actor.update(dt, t, talkingTo === n ? 1 : 0);
  cut.update(dt); story.update(dt); drawHub();
  updateCamera(dt);
  xrayUniforms.uXP.value.set(player.group.position.x, player.group.position.y + 0.8, player.group.position.z); xrayUniforms.uXC.value.copy(camera.position);
  updateOccluders(dt);
  const st = sky.update(date, hours, new THREE.Vector3(player.fx, 0, player.fy), t); nightNow = st.night;
  world.water.userData.update(t);
  windClock.value = t;
  if (riding) {
    riding.mesh.position.set(player.group.position.x, player.group.position.y, player.group.position.z);
    riding.mesh.rotation.y = player.yaw;
    player.model.position.y = riding.cow ? 0.7 : 0.62;
    riding.head.rotation.x = player.moving ? Math.sin(t * 14) * 0.12 : 0.05;
  } else if (player.model) player.model.position.y = 0;
  for (const f of world.anims) f(t);
  if (!sea?.active()) scene.fog.color.copy(st.horizon).lerp(sky.uniforms.zen.value, 0.3).lerp(new THREE.Color(1.0, 0.85, 0.78), 0.4 * (1 - st.night));
  const lampOn = Math.min(1, Math.max(0, (st.night - 0.1) / 0.5));
  for (const ms of world.matsList ?? [world.mats]) { if (ms.paper) ms.paper.emissiveIntensity = lampOn * 2.4; if (ms.pool) ms.pool.opacity = lampOn * 0.7; }
  for (const l of world.lights) {
    if (l.kind === 'lamp') { l.light.intensity = l.base * lampOn; l.mesh.material.emissiveIntensity = lampOn * 3; }
    else l.light.intensity = (l.base * (0.4 + lampOn)) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7));
  }
  if (!sumTaken) { sum.material.map = sumImgs[Math.floor(t * 4) % 4]; sum.position.y = 0.9 + (VD?.base ?? 0) + Math.sin(t * 2) * 0.08; }
  for (const it of items) if (!it.taken) it.mesh.position.y = 0.01;
  grade.uniforms.uNight.value = st.night;
  grade.uniforms.uWarm.value = Math.max(0.25, 1 - Math.abs(st.sunEl - 6) / 16) * (1 - st.night);
  // 신비로움: thicker near a 당, a 신목, the sea's depths, at night
  grade.uniforms.uTime.value = t;
  if (frames % 10 === 0) {
    let near = 0;
    for (const sh of isleShrines?.sites ?? []) near = Math.max(near, 1 - Math.hypot(sh.cx - player.fx, sh.cy - player.fy) / 18);
    for (const s2 of mystSpots) near = Math.max(near, 1 - Math.hypot(s2[0] - player.fx, s2[1] - player.fy) / 16);
    mystGoal = Math.min(1, Math.max(0, near) * 0.9 + st.night * 0.35 + (sea?.active?.() ? 0.6 : 0) + (CAVE ? 0.4 : 0));
  }
  grade.uniforms.uMyst.value += (mystGoal - grade.uniforms.uMyst.value) * Math.min(1, dt * 1.5);
  renderer.toneMappingExposure = 1.05 + st.night * 0.7;
  const day = 1 - st.night;
  sky.sun.color.lerp(new THREE.Color(1.0, 0.82, 0.58), 0.55 * day);
  sky.sun.intensity *= 1.0 + 0.45 * day;
  sky.hemi.color.lerp(new THREE.Color(0.62, 0.68, 1.0), 0.65 * day);       // blue sky fill tints the shadows
  sky.hemi.groundColor.lerp(new THREE.Color(0.55, 0.45, 0.3), 0.5 * day); // warm bounce from the ground
  sky.hemi.intensity = Math.max(sky.hemi.intensity, 0.7 * day + 0.2);
  sky.hemi.color.lerp(new THREE.Color(0.62, 0.66, 0.78), st.night * 0.7);
  if (frames % 20 === 0) pickBoss();
  if (ISLAND && !INTRO && !TITLE && !ENDING) updateGauntlet(dt);
  boss?.update(dt, t);
  peaceFx?.update(dt); omen?.update(dt, t); updateGates(dt, t);
  memo?.update(dt, t, !!(dq || choiceCb || cut.active() || cine.busy() || ending2?.busy() || mapui.isOpen() || qlog.isOpen() || dex.isOpen() || closet.isOpen() || economy.isOpen() || settings.isOpen() || stats.isOpen() || skillInfo.isOpen() || growthSel >= 0));
  if (riftFx) riftFx.update(dt, t, grade);
  // 숨결 마흔 줌 + 우도의 근원 → 섬의 검은 기운이 모두 걷힌다 (한 번)
  if (ISLAND && !INTRO && !TITLE && !ENDING && saved.finalDone && !saved.peace && (bag.sum ?? 0) >= 40 && !cut.active() && !cine.busy() && !dq && !choiceCb && growthSel < 0 && !leaving && !ending2?.busy() && !(boss?.st?.started && boss.st.phase !== 'free')) startPeace();
  if (CAVE) {
    sky.sun.intensity = 0; sky.moon.intensity = 0;
    sky.hemi.intensity = 0.62; sky.hemi.color.set(0x7a8cb0); sky.hemi.groundColor.set(0x3a2a22);
    scene.fog.color.set(0x07070b);
    renderer.toneMappingExposure = 1.35;
    grade.uniforms.uNight.value = 0; grade.uniforms.uWarm.value = 0.35; grade.uniforms.uLift.value = 0.15;
    lantern.intensity = 9 * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 6.3));
    caveFx.update(dt, t, player);
    for (const sl of seals) if (sl.on) sl.grp.children.forEach((m, i) => { if (m.material.opacity < 1) m.material.opacity = 0.7 + Math.sin(t * 3 + i) * 0.08; });
  }
  if (intro) intro.update(dt, t);
  if (ending) ending.update(dt, t);
  if (TITLE) { player.group.visible = false; if (titleSea) { player.fx = player.tx = Math.round(camTarget.x); player.fy = player.ty = Math.round(camTarget.z); scene.fog.near = 260; scene.fog.far = 2600; } else { player.fx = player.tx = 8 + ((t * 0.55) % 40); player.fy = player.ty = 15; } player.place(); } // the start page
  ambience(CAVE ? 'cave' : map.inland ? 'wind' : 'sea', dt, weather.W.gust + weather.W.wind.length() * 0.2);
  weather.update(dt, t, camTarget); updateClimate(dt);
  music(CAVE ? 'cave' : 'day', st.night > 0.5);
  clockText();
  if (titleSea) { // where the sun sits on screen, for the god rays (and a touch of 숨결 mist)
    const sp = camera.position.clone().addScaledVector(sky.uniforms.sunDir.value, 400).project(camera);
    const front = sp.z < 1 && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6;
    rays.uniforms.uSun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    rays.uniforms.uOn.value += ((front ? 1 : 0) - rays.uniforms.uOn.value) * Math.min(1, dt * 2);
    grade.uniforms.uMyst.value = 0.4; grade.uniforms.uWarm.value = 0.9; grade.uniforms.uLift.value = 0.35; // richer, less milky
    bloom.threshold = 1.6; bloom.strength = 0.32; renderer.toneMappingExposure = 0.82; // facing the sun: keep the glow to the light itself
  }
  sky.dome.position.copy(camera.position); // the sky goes wherever you look from (the island is far bigger than the dome)
  const P1 = performance.now();
  if (gfxEco && frames % (unplugged ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true; // 절전: the sun's shadows every other frame (every third on battery)
  if (Math.abs(player.fx - lastPX) + Math.abs(player.fy - lastPY) > 0.0005) { lastMove = performance.now(); lastPX = player.fx; lastPY = player.fy; }
  updateLightPool();
  if (!LOGIC || frames % 120 === 0) composer.render();
  if (window.__prof) { const q = window.__prof, P2 = performance.now(); q.n++; q.js += P1 - P0; q.gl += P2 - P1; q.calls += renderer.info.render.calls; q.tris += renderer.info.render.triangles; }
  frames++;
  if (frames % 15 === 0) { // the quest card always sits under the weather card, however tall that one grows
    const we = document.querySelector('#weather'), qe = document.querySelector('#quest');
    if (we && qe) { const r = we.getBoundingClientRect(); const top = r.height > 0 && getComputedStyle(we).display !== 'none' ? Math.round(r.bottom + 8) : 268; if (qe.dataset.top != top) { qe.dataset.top = top; qe.style.top = top + 'px'; } }
  }
  if (frames > 6 && !window.__ready) { window.__ready = true; const de = document.documentElement; if (de.classList.contains('booting')) { de.classList.add('booted'); setTimeout(() => de.classList.remove('booting', 'booted'), 800); } }
  if (STILL && frames > 10) { window.__done = true; return; }
  if (LOGIC) setTimeout(loop, 0); else requestAnimationFrame(loop);
}
window.__player = player; window.__combat = combat; window.__cine = cine; window.__map = map; window.__eco = economy; window.__closet = closet; window.__dex = dex; window.__world = world; window.__shrines = shrines; window.__qlog = () => qlog; window.__quests = () => questList(); window.__bag = bag; window.__stats = stats; window.__intro = () => intro; window.__boss = boss; window.__bossNow = () => boss; window.__saved = saved; window.__bossSegs = () => (boss ? boss.segPos() : []);
window.__finale = { peaceFx: () => peaceFx, memo: () => memo, startPeace: () => startPeace(), gates: () => ({ udoGate, riftGate }), curse, omen: () => omen, bossSites: () => bossSites, riftFx: () => riftFx, curseOn: () => curseOn() };
const intro = INTRO ? createIntro({
  scene, player, map, combat, grade, toast, bag, off: [VD?.ox ?? 0, VD?.oy ?? 0], flash: () => { const f = $('#hurt'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
  keyName: (id) => settings.keyLabel(id), mapOpen: () => mapui.isOpen(),
  lastBreath: (done) => { for (const e of combat.enemies) e.dying = e.dying || 0.001; combat.st.inv = 99; story.lastBreath(done); },
  finish: () => {
    const state = { introDone: true, arrived: true, map: ISLAND ? 'jeju' : 'village', spawn: [vx(9), vy(11)], dir: 'down', hours: 7.3, bag: {}, talked: {}, hero: HERO, world: WORLDNAME };
    sessionStorage.setItem('sumbi', JSON.stringify(state)); saveGame(state, true);
    location.href = location.pathname;
  },
}) : null;
window.__intro = intro;
const ending = ENDING ? playEnding({
  scene, player, hero: HERO, world: WORLDNAME, say, fill: N,
  onDone: () => { saved.endingSeen = true; saved.ending = false; saveGame(gatherState({ endingSeen: true }), true); toast('엔딩을 보았다. 모험은 계속된다.', '저장했다'); playMusic('village'); },
}) : null;
// 두 번째 엔딩: 이세계에서 돌아온 아침 — 축하합니다 · 크레딧 · 만든 이의 편지, 그리고 추모의 길로
const ending2 = ENDING2 && ISLAND ? playEnding2({ hero: HERO, world: WORLDNAME, onDone: () => {
  saved.ending2 = false; saveGame(gatherState(), true); playMusic('village', { fade: 3 });
  setTimeout(() => cine.areaTitle('추모의 길', '섬의 아픈 자리 네 곳 · 지도의 花 · J 퀘스트', 5), 900);
  setTimeout(() => toast('섬은 이제 평화롭다', '잡귀가 나오지 않는다 · 하늘은 내내 맑다 · 마음 가는 대로 돌아다니자'), 7000);
} }) : null;
window.__ending2 = ending2; window.__gameT = () => t; // (test: game seconds)
// background music for where we are
if (!TITLE && !INTRO && !ENDING && !ending2) playMusic(saved.arrived ? 'arrival' : VILLAGE ? 'village' : CAVE ? 'cave' : NEWAREA ? NEWAREA.music : 'oreum', { loop: true }); // (the arrival tune loops through its whole long scene)
// (the village tune takes over when the arrival scene ends — see story.arrival's after())
if (TITLE) {
  // start page over the living village
  document.body.classList.add('titling');
  playMusic('title');
  showTitle({
    onLoad: (i, slot) => { setActiveSlot(i); sessionStorage.setItem('sumbi', JSON.stringify(slot.state)); location.href = location.pathname; },
    onNew: (i, { hero, world }) => {
      const state = { newGame: true, hero, world };
      writeSlot(i, { hero, world, state }); setActiveSlot(i);
      playMusic('prologue', { fade: 2 });
      prologue(hero, world, () => { sessionStorage.setItem('sumbi', JSON.stringify(state)); location.href = location.pathname; });
    },
  });
} else if (!STILL && !INTRO && !ENDING) {
  if (!ending2) cine.arrive(...AREA); // (the second ending opens on its own words, not on the area's name)
  if (saved.enter && !params.has('spawn')) { // come in along the road from beyond the edge
    const [dx, dy] = DIRS[player.dir] ?? [0, 0], to = [player.fx, player.fy];
    player.fx -= dx * 2.2; player.fy -= dy * 2.2; player.place();
    walkAuto = { dx, dy, t: 9, to }; updateCamera(1);
  }
  if (saved.woke) { const rift = saved.woke === 'rift'; saved.woke = false; setTimeout(() => (rift ? toast('우도 분화구에서 눈을 떴다.', '정낭 문이 나를 이쪽으로 밀어냈다 · 이세계의 네 신은 다시 기다린다') : toast('할망 집에서 눈을 떴다.', '쓰러진 나를 누군가 집까지 데려다 놓았다 · 검은 숨들도 힘을 되찾았다')), 2600); }
  if (saved.arrived) { // 사흘 뒤: the story scene that explains why the four powers must be won back
    saved.arrived = false; walkAuto = null;
    if (bootCover) setTimeout(() => { bootCover.style.opacity = '0'; setTimeout(() => bootCover.remove(), 900); }, 400); // the cutscene's own black takes over
    try { unlock(); } catch (e) { /* the browser may still want a key press for sound */ }
    setTimeout(() => { if (soundAsleep()) { const h = document.createElement('div'); h.textContent = '♪ 소리를 들으려면 아무 곳이나 한 번 누르세요'; h.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:70;font:13px Galmuri11;color:#f4ead6;background:rgba(10,14,20,.7);padding:6px 14px;border-radius:8px;pointer-events:none'; document.body.appendChild(h); const off = () => { h.remove(); removeEventListener('keydown', off); removeEventListener('pointerdown', off); }; addEventListener('keydown', off); addEventListener('pointerdown', off); setTimeout(off, 9000); } }, 1500);
    story.arrival({ npcs, sum: sumTaken ? null : sum, hero: HERO, off: [VD?.ox ?? 0, VD?.oy ?? 0], after: () => {
      playMusic('village', { fade: 4 });
      saveGame(gatherState(), true);
      setTimeout(() => toast('할망의 숨결이 불턱 옆에 내려앉았다', '빛나는 숨결 옆에서 E · 오른쪽 「다음 할 일」 카드와 빛 발자국을 따라가자'), 900);
      setTimeout(() => toast('배고프면 F', '음식마다 채워 주는 체력과 숨이 다르다 · 장터에서 사고, 갯가에서 줍고, 낚시도 한다'), 8000);
    } });
  }
}
loop();
sessionStorage.removeItem('sumbi');
