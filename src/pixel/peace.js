// 검은 기운이 걷히는 날: 숨결 마흔 줌이 모두 섬으로 돌아오고, 우도의 근원도 쓰러진 뒤.
//  - 섬 곳곳의 땅에서 검은 숨이 연기처럼 피어올라, 높이 올라가며 금빛 티끌로 바스러진다
//  - 숨결의 빛이 고리가 되어 섬 끝까지 번져 간다
//  - 그리고… 우도 쪽에서 붉고 검은 빛기둥이 다시 솟는다 (네 신이 깨어나 기다린다 · 이세계의 문이 열리기 전까지 서 있다)
import * as THREE from 'three';

const soft = (() => { // a round, soft dot for the points
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

export function createPeaceFx(scene, surf) {
  let run = null;
  // dark smoke (drawn over the snow, not added) + the gold it turns into (added)
  function cloud(n, color, additive, size) {
    const geo = new THREE.BufferGeometry(); const p = new Float32Array(n * 3), a = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('alpha', new THREE.BufferAttribute(a, 1));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: soft }, uC: { value: new THREE.Color(color) }, uS: { value: size } },
      vertexShader: 'attribute float alpha; varying float vA; uniform float uS; void main(){ vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = uS * 300.0 / -mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uC; varying float vA; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uC, t.a * vA); }' });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    return { pts, p, a, geo, n };
  }
  // the island exhales: every bit of black breath left in the ground rises and breaks into light
  function play(cx, cz, R = 70) {
    stop();
    const dark = cloud(900, 0x1a0e24, false, 2.6), gold = cloud(900, 0xffd48a, true, 0.7);
    const seeds = [];
    for (let i = 0; i < dark.n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() ** 1.15 * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; // thicker near you, thinning out to the far fields
      seeds.push({ x, z, y0: (surf?.(x, z) ?? 0) + 0.2, d: 0.2 + (r / R) * 2.6 + Math.random() * 1.2, sp: 1.3 + Math.random() * 1.8, sw: Math.random() * 6.28 });
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.86, 0.55).multiplyScalar(2.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    ring.position.set(cx, (surf?.(cx, cz) ?? 0) + 0.6, cz); scene.add(ring);
    run = { t: 0, dark, gold, seeds, ring, R };
  }
  function update(dt) {
    if (!run) return;
    run.t += dt; const t = run.t, { dark, gold, seeds, ring } = run;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i], k = (t - s.d) / 4.2; // each wisp: waits, rises 4 s, and is gone
      if (k <= 0 || k >= 1) { dark.a[i] = 0; gold.a[i] = 0; continue; }
      const y = s.y0 + k * k * s.sp * 6, sw = Math.sin(t * 2 + s.sw) * (0.3 + k);
      dark.p.set([s.x + sw, y, s.z + Math.cos(t * 1.7 + s.sw) * 0.3], i * 3);
      gold.p.set([s.x + sw * 1.3, y + 0.4, s.z], i * 3);
      dark.a[i] = Math.min(1, k * 6) * (1 - Math.min(1, Math.max(0, (k - 0.35) / 0.35))) * 0.8; // black, thinning as it climbs …
      gold.a[i] = Math.max(0, Math.min(1, (k - 0.3) / 0.2)) * (1 - k) * 1.2; // … breaking into gold
    }
    dark.geo.attributes.position.needsUpdate = gold.geo.attributes.position.needsUpdate = true;
    dark.geo.attributes.alpha.needsUpdate = gold.geo.attributes.alpha.needsUpdate = true;
    const rk = Math.max(0, (t - 1.2) / 6); // the light runs out over the island
    ring.scale.setScalar(1 + rk * run.R * 3); ring.material.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.85 : 0;
    if (t > 12) stop();
  }
  function stop() { if (!run) return; for (const c of [run.dark, run.gold]) { scene.remove(c.pts); c.geo.dispose(); c.pts.material.dispose(); } scene.remove(run.ring); run = null; }
  return { play, update, busy: () => !!run, _run: () => run };
}

// 우도의 빛기둥: seen from anywhere on the island (no fog), a slow red-black pulse over the crater
export function createOmen(scene, x, z, y = 0) {
  const G = new THREE.Group(); G.position.set(x, y, z); scene.add(G);
  const mk = (r0, r1, c, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 160, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.y = 80; G.add(m); return m; };
  const outer = mk(2.6, 1.4, 0xff3a2a, 0.16), inner = mk(0.7, 0.45, 0xb060ff, 0.42);
  const base = new THREE.Mesh(new THREE.RingGeometry(1.2, 4.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a2a).multiplyScalar(1.6), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  base.position.y = 0.1; G.add(base);
  let k = 0, want = 1;
  function update(dt, t) {
    k += (want - k) * Math.min(1, dt * 0.8);
    outer.material.opacity = (0.12 + 0.06 * Math.sin(t * 1.3)) * k; inner.material.opacity = (0.34 + 0.12 * Math.sin(t * 2.1)) * k; base.material.opacity = 0.4 * k;
    outer.rotation.y = t * 0.2; G.visible = k > 0.01;
  }
  return { update, hide: () => { want = 0; }, show: () => { want = 1; }, group: G };
}
