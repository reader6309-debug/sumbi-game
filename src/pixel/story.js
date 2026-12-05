// 이야기 장면들 (컷신 대본).
//  · lastBreath: 튜토리얼 끝 — 해무 속에서 숨이 다한 순덕 할망, 물 위에 남은 테왁
//  · arrival:    사흘 뒤 — 돛배를 타고 온 손주, 불턱의 해녀들, 테왁에 남은 할망의 숨, 바다 위로 솟는 검은 숨 → 제1장
import * as THREE from 'three';
import { Vox, voxMesh } from './voxel.js';
import { tewak as tewakVox } from './voxmodels.js';
import { sfx, playMusic } from './audio.js';
import { ICONS } from './combat.js';

// the four gifts and the gods who hold them now
export const GIFTS = [
  { id: 'bulssi', title: '불씨', sub: '김녕굴의 큰 뱀', place: '오름 들녘 북동쪽 굴', color: 0xff8a3a },
  { id: 'heom', title: '자맥질', sub: '용머리 해안의 큰 새', place: '마을 동쪽 바닷가 절벽', color: 0x6ad8f0 },
  { id: 'dodam', title: '돌담 세우기', sub: '영실의 바위 거인', place: '한라산 기슭 골짜기', color: 0xb8b0a0 },
  { id: 'yeon', title: '방패연', sub: '섭지코지의 돌개바람', place: '바람 부는 동쪽 곶', color: 0x9af0a0 },
];

const E = 1 / 8;
// 돛배: a small Joseon sailing boat — planked hull, one mast, a brown sail with bamboo battens
function boatVox() {
  const v = new Vox(), PL = [0x6a4a30, 0x7a5638, 0x5a3e28];
  for (let z = -13; z <= 13; z++) {
    const w = Math.max(1, Math.round(5 - Math.max(0, Math.abs(z) - 6) * (z > 0 ? 0.62 : 0.4)));
    const rise = Math.abs(z) > 9 ? 1 : 0;
    for (let x = -w; x <= w; x++) {
      v.set(x, 0, z, PL[(z + 20) % 3]);                                  // bottom
      if (Math.abs(x) === w) v.box(x, 1, z, x, 3 + rise, z, PL[(x + z + 20) % 3]); // sides
    }
    if (z % 4 === 0) for (let x = -w + 1; x <= w - 1; x++) v.set(x, 2, z, 0x8a6a48); // thwarts
  }
  v.box(-1, 1, -13, 1, 4, -13, 0x4a3420);                                 // stern post
  v.box(0, 1, 2, 0, 34, 2, 0x5a4028);                                     // mast
  for (let y = 10; y <= 31; y++) for (let x = -9; x <= 9; x++) {          // sail
    const batten = (y - 10) % 5 === 0;
    v.set(x, y, 3, batten ? 0x4a3420 : ((x * 7 + y * 3) % 11 === 0 ? 0x9a7048 : 0xb08a5a));
  }
  return v;
}

// 검은 숨 기둥: dark voxel smoke rising off the sea
function blackBreath(scene) {
  const geo = new THREE.BoxGeometry(1, 1, 1), mats = [0x1a1024, 0x2a1838, 0x3a2050].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false }));
  const glow = new THREE.MeshBasicMaterial({ color: 0x9a4ad8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const cols = [], bits = [];
  let on = false;
  function spawn(c) {
    const m = new THREE.Mesh(geo, Math.random() < 0.12 ? glow : mats[Math.floor(Math.random() * 3)]);
    const s = c.size * (0.6 + Math.random() * 0.8); m.scale.setScalar(s);
    m.position.set(c.x + (Math.random() - 0.5) * c.size, c.y, c.z + (Math.random() - 0.5) * c.size); m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    scene.add(m); bits.push({ m, c, t: 0, life: 3 + Math.random() * 2, s, sw: Math.random() * 6 });
  }
  return {
    start(list) { on = true; for (const c of list) cols.push({ ...c, acc: 0 }); },
    stop() { on = false; },
    clear() { on = false; for (const b of bits) scene.remove(b.m); bits.length = 0; cols.length = 0; },
    update(dt) {
      if (on) for (const c of cols) { c.acc += dt * c.rate; while (c.acc > 1) { c.acc--; spawn(c); } }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.t += dt; const k = b.t / b.life;
        b.m.position.y += dt * b.c.rise * (1 - k * 0.5); b.m.position.x += Math.sin(b.t * 1.3 + b.sw) * dt * 0.6; b.m.rotation.y += dt;
        b.m.scale.setScalar(b.s * (1 + k * 1.6) * (k > 0.8 ? (1 - k) * 5 : 1));
        if (k >= 1) { scene.remove(b.m); bits.splice(i, 1); }
      }
    },
  };
}

export function createStory(env) {
  const { scene, cut, player, grade } = env;
  const fx = blackBreath(scene);
  const props = [];
  const keep = (o) => { scene.add(o); props.push(o); return o; };
  const clearProps = () => { for (const o of props.splice(0)) scene.remove(o); fx.clear(); };

  // ------------------------------------------------------------ 튜토리얼 끝: 할망의 마지막 숨
  async function lastBreath(done) {
    await cut.play(async (c) => {
      c.bars(true);
      const g = player.group.position, wet = env.inWater();
      const tw = keep(voxMesh(tewakVox(), 1 / 16, [0, 0, 0])); tw.position.set(g.x + 0.35, wet ? -0.05 : g.y + 0.2, g.z + 0.25);
      await c.shot([g.x + 2.4, g.y + 2.1, g.z - 3.0], [g.x, g.y + 0.6, g.z]);
      c.shot([g.x + 1.4, g.y + 1.4, g.z - 2.0], [g.x, g.y + 0.5, g.z], 5.5, (k) => k);
      await c.say('순덕 할망', '……휘이—', '숨비소리가 잦아든다');
      sfx('sumbi');
      await c.wait(0.4);
      // the four gods' breath she carried is torn out of her by the black breath and flung across the island
      const orbs = GIFTS.map((gf, i) => { const m = keep(new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(gf.color).multiplyScalar(2.2) }))); const l = new THREE.PointLight(gf.color, 2.5, 3, 1.6); m.add(l); m.userData.a = (i / 4) * Math.PI * 2 + 0.4; return m; });
      sfx('glow');
      await c.tween(1.8, (k) => orbs.forEach((m) => { const a = m.userData.a + k * 2.2; m.position.set(g.x + Math.cos(a) * 0.55, g.y + 0.5 + k * 0.9, g.z + Math.sin(a) * 0.55); }));
      await c.narr('할망의 몸에 깃들어 있던 네 신의 숨이 빛으로 떠올랐다.', '', 3.2);
      fx.start([{ x: g.x, y: g.y, z: g.z, size: 0.9, rate: 26, rise: 1.6 }]); sfx('thunder'); env.shake(0.45);
      await c.tween(1.6, (k) => orbs.forEach((m) => { const a = m.userData.a + 2.2 + k * 6; const r = 0.55 + k * 0.2; m.position.set(g.x + Math.cos(a) * r, g.y + 1.4 + Math.sin(k * 9) * 0.1, g.z + Math.sin(a) * r); }));
      const outs = orbs.map((m) => m.position.clone()), dirs = [[-14, 6, -6], [12, 7, -10], [-10, 8, 12], [14, 6, 10]];
      sfx('glide');
      await c.tween(1.4, (k) => orbs.forEach((m, i) => m.position.set(outs[i].x + dirs[i][0] * k, outs[i].y + dirs[i][1] * k, outs[i].z + dirs[i][2] * k)), (k) => k * k);
      await c.narr('검은 숨은 그 숨을 낚아채어, 섬의 네 곳으로 흩어 버렸다.', '', 3.4);
      fx.stop();
      // she sinks (or sinks to her knees on the rocks); the float stays on the surface
      const y0 = player.group.position.y, rig = player.model;
      c.tween(3.2, (k) => { if (wet) player.group.position.y = y0 - k * 1.3; else rig.rotation.x = -k * 1.3; tw.position.x = g.x + 0.35 + k * 0.9; tw.position.y = (wet ? -0.05 : 0.2) + Math.sin(k * 9) * 0.03; }, (k) => k);
      await c.narr('검은 물결이 할망을 감쌌다.', '테왁 하나만이 물 위에 남았다.', 3.6);
      await c.fade(1, 1.6);
    }, { noSkip: true });
    clearProps(); player.model.rotation.x = 0;
    done?.();
  }

  // ------------------------------------------------------------ 사흘 뒤: 손주의 귀향
  async function arrival({ npcs, sum, hero, after, off = [0, 0] }) {
    const X = (x) => x + off[0], Z = (z) => z + off[1]; // the village may sit anywhere on the island, and on raised ground
    const V = (x, y, z) => [X(x), y + Math.max(0, env.ground ? env.ground(X(x), Z(z)) : 0), Z(z)];
    const N = (id) => npcs.find((n) => n.id === id)?.actor;
    const old = N('old'), sang = N('sang'), okja = N('okja');
    const W2 = (x, y) => [x + 0.5, y + 0.5]; // tile → world
    const sumVisible = sum?.visible ?? false; if (sum) sum.visible = false;
    const boat = keep(voxMesh(boatVox(), E, [0, 0, 0])); boat.castShadow = true;
    const tw = keep(voxMesh(tewakVox(), 1 / 16, [0, 0, 0]));
    const wisp = keep(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.6, 1.8), transparent: true, opacity: 0 })));
    const wLight = new THREE.PointLight(0x8cf0ff, 0, 4, 1.6); wisp.add(wLight);
    const twLight = new THREE.PointLight(0xffd8a0, 0, 3, 1.6); tw.add(twLight);
    const heroTile = [X(17.9), Z(11.4)];
    let lift = 1;
    const setLift = (v) => { lift = v; grade.uniforms.uLift.value = v; };

    await cut.play(async (c) => {
      c.bars(true);
      await c.fade(1, 0);
      // put everyone in place
      boat.position.set(X(7.0), -0.38, Z(-9));
      player.cutY = 0.2; player.fx = X(6.5); player.fy = Z(-9.9); player.dir = 'down'; c.place(player);
      if (old) { c.face(old, 'left'); } if (sang) c.face(sang, 'down'); if (okja) c.face(okja, 'left');
      const [ox, oz] = old ? W2(old.fx, old.fy) : [X(20.5), Z(11.5)];
      tw.position.set(ox - 0.3, 0.62, oz + 0.15);
      sfx('wave');
      await c.narr('사흘 동안, 바다는 아무것도 돌려주지 않았다.', '', 3.4);
      await c.narr('물때가 세 번 바뀌는 동안 사람들이 건져 올린 것은', '주황빛 테왁 하나뿐이었다.', 4.2);

      // 바다 건너 육지: the news reaches the one left of her blood, who crosses the strait to take up what she kept
      await c.narr('그 무렵, 바다 건너 육지. 전라도 해남 관두포.', '섬에서 건너온 부고 한 장이 손에 쥐어졌다.', 4.4);
      if (env.summit) {
        const [hx, hz] = env.summit, B0 = [X(7.0), Z(-74)];
        let dx = hx - B0[0], dz = hz - B0[1]; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
        env.holdFog?.([160, 2200]);
        boat.position.set(B0[0], -0.38, B0[1]); boat.rotation.y = Math.atan2(dx, dz);
        player.fx = B0[0] - 0.5; player.fy = B0[1] - 0.5; c.place(player); player.dir = 'down';
        const cam0 = [B0[0] - dx * 13 - dz * 6.5, 2.0, B0[1] - dz * 13 + dx * 6.5];
        await c.shot(cam0, [B0[0] + dx * 80, 3.2, B0[1] + dz * 80]);
        playMusic('arrival', { fade: 3, loop: false });
        c.fade(0, 2.2);
        const cross = c.tween(15, (k) => { const q = k * 7; boat.position.set(B0[0] + dx * q, -0.38 + Math.sin(k * 30) * 0.04, B0[1] + dz * q); boat.rotation.z = Math.sin(k * 24) * 0.03; player.fx = boat.position.x - 0.5; player.fy = boat.position.z - 0.5; c.place(player); }, (k) => k);
        c.shot([B0[0] - dx * 9 - dz * 5.5 + dx * 7, 1.8, B0[1] - dz * 9 + dx * 5.5 + dz * 7], [B0[0] + dx * 90 + dz * 6, 4.2, B0[1] + dz * 90 - dx * 6], 15, (k) => k);
        await c.narr('할망은 섬의 숨을 지키던 마지막 상군이었다.', '네 당의 신들이 나누어 지키던 그 숨이, 할망의 숨비소리와 함께 이어져 왔다.', 4.6);
        await c.narr('할망이 바다에서 돌아오지 못하자, 그 숨도 흩어졌다.', '신들은 검은 꿈에 잠기고, 섬은 검은 숨에 잠겨 간다.', 4.6);
        await c.narr(`할망의 피를 이은 단 하나의 후손, ${hero?.name ?? '손주'}.`, '잃어버린 숨을 되찾고, 할망 대신 탐라를 지키기 위해 바다를 건넌다.', 4.8);
        await cross;
        await c.fade(1, 1.2);
        env.holdFog?.(null);
      }

      // the boat comes in from the open sea
      if (!env.summit) playMusic('arrival', { fade: 3, loop: false });
      boat.position.set(X(7.0), -0.38, Z(-9)); boat.rotation.set(0, 0, 0);
      player.fx = X(6.5); player.fy = Z(-9.9); player.dir = 'down'; c.place(player);
      await c.shot(V(14.5, 3.6, -5.5), V(7.0, 0.4, 2.0));
      c.fade(0, 2.4);
      const sail = c.tween(9.5, (k) => { boat.position.z = Z(-9) + k * 17.6; boat.rotation.z = Math.sin(k * 20) * 0.02; player.fx = X(6.5); player.fy = boat.position.z - 0.5 - 0.9; c.place(player); }, (k) => 1 - (1 - k) ** 2);
      c.shot(V(11.5, 2.8, 1.5), V(7.0, 0.6, 8.6), 9.5, (k) => k);
      await c.narr('이틀 밤낮의 뱃길 끝에, 하도리 포구가 보였다.', '', 4.0);
      await c.narr('어린 날 여름마다 숨비소리를 듣던, 할망의 바다였다.', '', 3.6);
      await sail;

      // a closer look, then the hop onto the rocks
      await c.shot(V(9.9, 1.7, 5.6), V(6.9, 0.8, 8.3));
      player.dir = 'down';
      await c.say('{name}', '……할망.', '');
      player.dir = 'down';
      const [fx0, fy0] = [player.fx, player.fy];
      await c.tween(0.55, (k) => { player.fx = fx0 + (X(6.0) - fx0) * k; player.fy = fy0 + (Z(10.0) - fy0) * k; player.moving = 1; player.place(); player.group.position.y = 0.2 * (1 - k) + Math.sin(k * Math.PI) * 0.5; });
      player.cutY = null; player.moving = 0; c.place(player); sfx('step');

      // up the shore to the 불턱, the camera walking alongside
      c.follow(player, [0.6, 7.4, -3.4], 0.7, 2.4); // high over the 돌담 of the shore lanes
      const walk = c.walk(player, [[X(8), Z(11)], [X(10), Z(12)], [X(16), Z(12)], heroTile], 2.3);
      await c.wait(1.2);
      await c.narr('불턱에는 함께 물질하던 해녀들이 모여 있었다.', '', 3.4);
      await walk;
      c.face(player, 'right');

      // the women at the 불턱
      await c.shot(V(19.2, 7.6, 6.2), V(19.4, 0.7, 11.1), 1.6); // looking down into the 불턱's stone ring
      if (okja) c.face(okja, 'left');
      await c.say('옥자 삼춘', '아이고, {name:아}… 이 먼 길을 혼자 완?', '아이고, {name:아}… 이 먼 길을 혼자 왔니?');
      await c.say('춘자 할망', '이거 느네 할망 테왁이여.', '이건 너희 할머니 테왁이야.');
      // the old woman hands the float over
      const [hx, hz] = W2(player.fx, player.fy);
      const p0 = tw.position.clone(), p1 = new THREE.Vector3(hx + 0.42, 0.78, hz + 0.2);
      await c.tween(1.3, (k) => { tw.position.lerpVectors(p0, p1, k); tw.position.y += Math.sin(k * Math.PI) * 0.25; });
      sfx('pick');
      await c.say('춘자 할망', '물때가 세 번 바뀌어도… 순덕이는 안 나왔쩌.', '물때가 세 번 바뀌어도… 순덕이는 나오지 않았어.');
      await c.say('상군 복순', '그날 바당이 먹물 풀어 논 것추룩 검어서. 우리도 겨우 물 밖에 나왔주.', '그날 바다가 먹물을 풀어 놓은 것처럼 검었어. 우리도 겨우 물 밖으로 나왔지.');

      // the float is warm: her breath is still in it
      await c.shot([hx + 1.5, 1.6, hz - 1.7], [hx + 0.3, 0.85, hz + 0.1], 1.4);
      c.shot([hx + 1.05, 1.3, hz - 1.15], [hx + 0.35, 0.82, hz + 0.15], 6, (k) => k);
      await c.say('{name}', '……따뜻해.', '');
      sfx('glow');
      await c.tween(1.6, (k) => { twLight.intensity = k * 4; });
      await c.fade(0.85, 0.7, true);
      sfx('sumbi');
      await c.say('@voice', '숨을 참는 건, 다시 돌아오기 위해서란다.', '— 순덕 할망의 목소리');
      await c.say('@voice', '이 섬의 네 신은 오래전부터 해녀들에게 숨을 나눠 주었단다.', '');
      await c.cards(GIFTS.map((gf) => ({ icon: ICONS[gf.id], title: gf.title, sub: gf.sub, place: gf.place })));
      await c.say('@voice', '그런데 검은 숨이 신들을 검은 꿈에 가두고, 내가 지녔던 네 힘마저 빼앗아 신들 곁에 묶어 두었지.', '');
      await c.say('@voice', '그래서 너에겐 아직 아무 힘도 없단다. 하지만 잠든 신을 깨우면, 신은 그 힘을 너에게 돌려줄 게다.', '');
      await c.say('@voice', '{name:아}, 숨비소리를 잊지 말거라.', '');
      await c.fade(0, 1.2, true);

      // a wisp of breath leaves the float and settles by the 불턱
      wisp.position.copy(tw.position).add(new THREE.Vector3(0, 0.25, 0)); wisp.material.opacity = 1; wLight.intensity = 3;
      const target = sum ? sum.position.clone() : new THREE.Vector3(X(19), 0.9, Z(8.9));
      const a = wisp.position.clone(), ctl = a.clone().lerp(target, 0.5).add(new THREE.Vector3(0, 1.8, 0));
      c.shot(V(22.6, 4.6, 8.8), V(18.6, 0.9, 9.8), 2.6);
      await c.tween(2.8, (k) => { const q = new THREE.Vector3(); q.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(ctl, 2 * k * (1 - k)).addScaledVector(target, k * k); wisp.position.copy(q); twLight.intensity = 4 * (1 - k); });
      if (sum) sum.visible = true; wisp.material.opacity = 0; wLight.intensity = 0; sfx('chime');
      await c.say('춘자 할망', '…순덕이 숨이여. 할망 숨이 아직 이 바당에 남아 이신 거라.', '…순덕이의 숨이야. 할머니의 숨이 아직 이 바다에 남아 있는 거야.');

      // then the sea answers: black breath rising on the horizon
      playMusic('fog', { fade: 2 });
      await c.shot(V(19.6, 2.1, 12.3), V(21.5, 3.4, -14), 2.2);
      fx.start([{ x: X(8), y: -0.3, z: Z(-18), size: 2.4, rate: 7, rise: 2.6 }, { x: X(27), y: -0.3, z: Z(-24), size: 3.2, rate: 9, rise: 3.0 }, { x: X(44), y: -0.3, z: Z(-16), size: 2.2, rate: 6, rise: 2.4 }]);
      sfx('thunder'); env.shake(0.5);
      c.tween(2.5, (k) => setLift(1 - k * 0.32));
      await c.wait(1.6);
      await c.say('상군 복순', '저거 봐! 또 검은 숨이 올라왐저!', '저기 봐! 또 검은 숨이 올라오고 있어!');
      await c.say('춘자 할망', '섬을 지키던 신덜이 하나씩 검은 꿈에 들었댄 허여.', '섬을 지키던 신들이 하나씩 검은 꿈에 빠졌다고 해.');
      sfx('thunder');
      await c.say('춘자 할망', '김녕굴 큰 뱀님부터 깨우라. 불씨를 돌려받으믄, 다음 신한티 가는 길도 보일 거여.', '김녕굴 큰 뱀님부터 깨워라. 불씨를 돌려받으면, 다음 신에게 가는 길도 보일 거야.');
      await c.say('춘자 할망', '신덜이 다 깨어나믄, 바당도 숨을 돌려줄 거여.', '신들이 모두 깨어나면, 바다도 숨을 돌려줄 거야.');

      // the grandchild decides
      await c.shot([hx + 1.4, 1.5, hz - 1.9], [hx + 0.1, 0.95, hz], 1.8);
      c.face(player, 'up');
      await c.say('{name}', '할망 숨, 제가 꼭 찾아올게요.', '');
      fx.stop(); c.tween(2.5, (k) => setLift(0.68 + k * 0.32));
      await c.shot([hx + 0.5, 7.5, hz - 7], [hx + 0.5, 0.4, hz + 1], 3.2);
      await c.narr('그날, {name:은는} 할망이 남긴 숨을 따라 섬의 신들을 깨우러 나섰다.', '', 4.6);
      playMusic('village', { fade: 3 });
      await c.chapter('제1장', '검은 숨을 따라', '네 신을 깨워 할망이 지녔던 힘을 되찾자 · 먼저 김녕굴의 큰 뱀', 4.6);
      const g = env.gameplayShot();
      await c.shot(g.pos, g.look, 1.4);
    });
    // final state, whether watched or skipped
    clearProps(); setLift(1); if (sum) sum.visible = sumVisible || true;
    player.cutY = null; player.fx = heroTile[0]; player.fy = heroTile[1]; player.tx = Math.round(player.fx); player.ty = Math.round(player.fy); player.moving = 0; player.dir = 'right'; player.place();
    if (old) old.dir = 'up'; if (okja) okja.dir = 'left'; if (sang) sang.dir = 'right';
    playMusic('village', { fade: 2 });
    after?.();
  }
  return { lastBreath, arrival, update: (dt) => fx.update(dt) };
}
