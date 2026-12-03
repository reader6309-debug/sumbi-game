// 숨비 — art test: Geomun-oreum lava tube, collapsed skylight entrance.
// Reference: user photo 1 (light pouring through a collapsed cave roof onto a mossy slope).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mulberry32, makeFern, makeTree } from './flora.js';

const params = new URLSearchParams(location.search);
const STILL = params.has('still'); // deterministic frame for screenshots

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x141a12, 0.02);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 400);
camera.position.set(0.9, 1.75, 8.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.0, 5.0, -10.0);
controls.enableDamping = true;
controls.update();

// ---------- sky ----------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: new THREE.Vector3() } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    varying vec3 vDir; uniform vec3 sunDir;
    void main(){
      float h = clamp(vDir.y, -0.2, 1.0);
      vec3 zen = vec3(0.30, 0.52, 0.86), hor = vec3(0.72, 0.82, 0.90);
      vec3 c = mix(hor, zen, pow(max(h,0.0), 0.55));
      float s = max(dot(normalize(vDir), sunDir), 0.0);
      c += vec3(1.0,0.86,0.6) * (pow(s, 900.0)*30.0 + pow(s, 12.0)*0.9);
      gl_FragColor = vec4(c*0.95, 1.0);
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), skyMat);
scene.add(sky);

// ---------- lights ----------
// Sun sits high behind the opening, so its light falls through the hole onto the slope.
const sunDir = new THREE.Vector3(-0.34, 0.80, -0.50).normalize();
skyMat.uniforms.sunDir.value.copy(sunDir);
const sun = new THREE.DirectionalLight(0xfff0d2, 7.5);
sun.position.copy(sunDir).multiplyScalar(50).add(new THREE.Vector3(0, 2, -3));
sun.target.position.set(0, 2, -3);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.045;
scene.add(sun, sun.target);
if (params.has('nosun')) sun.intensity = 0;
if (params.has('nopt')) { /* set below */ }

const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x2a3320, 0.4);
scene.add(hemi);
// light bounced off the sunlit moss, tinting the cave green
const bounce = new THREE.PointLight(0xc2cf9a, 7, 22, 1.6);
bounce.position.set(0.3, 3.4, -5.5);
scene.add(bounce);
const bounce2 = new THREE.PointLight(0xffe2b0, 10, 18, 1.8);
bounce2.position.set(-1.0, 6.5, -11.5);
scene.add(bounce2);
if (params.has('nopt')) { bounce.intensity = 0; bounce2.intensity = 0; }

// ---------- basalt material: vertex colours + fine procedural bump ----------
function basaltMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 });
  m.shadowSide = THREE.DoubleSide; // the roof is thin; render both faces into the shadow map
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos;
        float h3(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float rock(vec3 p){ return n3(p*3.1)*0.55 + n3(p*7.3)*0.3 + n3(p*17.0)*0.15; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // vesicular basalt: perturb the shading normal with world-space noise
          vec3 wp = vWPos; float e = 0.02;
          float b0 = rock(wp);
          vec3 g = vec3(rock(wp+vec3(e,0,0))-b0, rock(wp+vec3(0,e,0))-b0, rock(wp+vec3(0,0,e))-b0)/e;
          vec3 gv = (viewMatrix*vec4(g,0.0)).xyz;
          normal = normalize(normal - gv*0.055);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - 0.25*smoothstep(0.55,0.9,n3(vWPos*1.3)), 0.45, 1.0);`);
  };
  return m;
}

// ---------- light shafts ----------
const shafts = new THREE.Group();
scene.add(shafts);
const shaftMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xfff1cf) } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0);
      vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime; uniform vec3 uColor;
    float h(float n){ return fract(sin(n)*43758.5453); }
    float n1(float x){ float i=floor(x), f=fract(x); return mix(h(i),h(i+1.0),f*f*(3.0-2.0*f)); }
    void main(){
      float edge = pow(abs(dot(vN, vV)), 2.2);          // soft cylinder edges
      float along = smoothstep(1.0, 0.82, vUv.y) * smoothstep(0.0, 0.55, vUv.y); // fade at both ends
      float flick = 0.75 + 0.25*n1(vUv.x*9.0 + uTime*0.15) * n1(vUv.y*3.0 - uTime*0.07);
      float a = edge * along * flick * 0.34;
      gl_FragColor = vec4(uColor * a, a);
    }`,
});

function addShaft(start, radius, length) {
  const geo = new THREE.CylinderGeometry(radius * 0.85, radius, length, 28, 1, true);
  geo.translate(0, -length / 2, 0);
  const m = new THREE.Mesh(geo, shaftMat);
  m.position.copy(start);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDir.clone());
  m.renderOrder = 10;
  shafts.add(m);
}

// ---------- dust motes in the light ----------
function makeDust(count, rand) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * 9;
    pos[i * 3 + 1] = 0.6 + rand() * 9;
    pos[i * 3 + 2] = -3 - rand() * 14;
    seed[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uSun: { value: sunDir }, uOrigin: { value: new THREE.Vector3(-0.2, 13.5, -16.0) } },
    vertexShader: `attribute float seed; uniform float uTime; uniform vec3 uSun; uniform vec3 uOrigin; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime*0.11 + seed*40.0)*0.35; p.y += sin(uTime*0.07 + seed*13.0)*0.5; p.z += cos(uTime*0.09+seed*21.0)*0.35;
        vec3 d = p - uOrigin; float t = dot(d, -uSun); vec3 closest = uOrigin - uSun*t;
        float r = length(p - closest);
        vA = smoothstep(3.2, 0.8, r) * smoothstep(-1.0, 2.0, t) * (0.4+0.6*fract(seed*7.13+uTime*0.05));
        vec4 mv = modelViewMatrix*vec4(p,1.0);
        gl_PointSize = (2.0 + seed*2.5) * (14.0 / -mv.z);
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d)*vA*0.85;
      gl_FragColor = vec4(vec3(1.0,0.95,0.82)*a, a); }`,
  });
  return new THREE.Points(g, mat);
}

// ---------- post ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.38, 0.6, 1.05);
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5; float vig = smoothstep(0.95, 0.25, length(q*vec2(1.05,1.0)));
      c.rgb *= mix(0.55, 1.0, vig);
      c.rgb = mix(c.rgb, c.rgb*vec3(1.04,1.0,0.93), 0.6); // warm, slightly faded nostalgia grade
      gl_FragColor = c; }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

// ---------- load cave + dress the set ----------
const fpsEl = document.getElementById('fps');
let dust;
new GLTFLoader().load(import.meta.env.BASE_URL + 'models/cave_skylight.glb', (gltf) => {
  const cave = gltf.scene;
  cave.traverse((o) => {
    if (o.isMesh) {
      o.material = basaltMaterial();
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(cave);
  const caveMesh = cave.getObjectByProperty('isMesh', true);
  dressSet(caveMesh);
  window.__ready = true;
});

function dressSet(caveMesh) {
  const rand = mulberry32(11);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const hitAt = (x, z, fromY = 30) => {
    ray.set(new THREE.Vector3(x, fromY, z), down);
    const h = ray.intersectObject(caveMesh, false)[0];
    return h || null;
  };

  // ferns + moss tufts on the lit slope
  const fernGeo = makeFern(rand);
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x5f8f2c, roughness: 0.7, side: THREE.DoubleSide });
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, 130);
  ferns.castShadow = true; ferns.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let tries = 0; tries < 2600 && n < 130; tries++) {
    const x = (rand() - 0.5) * 11, z = -2 - rand() * 15;
    const hit = hitAt(x, z, 9.5);
    if (!hit) continue;
    const ny = hit.face.normal.clone().transformDirection(caveMesh.matrixWorld).y;
    const lightZone = 1.0 - Math.hypot(x / 7, (z + 10) / 8);
    if (ny < 0.55 || lightZone < 0.05 || rand() > lightZone + 0.15) continue;
    dummy.position.copy(hit.point);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    const s = 0.38 + rand() * 0.45;
    dummy.scale.set(s, s * (0.8 + rand() * 0.5), s);
    dummy.updateMatrix();
    ferns.setMatrixAt(n, dummy.matrix);
    ferns.setColorAt(n, new THREE.Color().setHSL(0.22 + rand() * 0.06, 0.45, 0.22 + rand() * 0.1));
    n++;
  }
  ferns.count = n;
  scene.add(ferns);

  // forest around the skylight rim (seen bright against the sky)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  for (let i = 0; i < 30; i++) {
    const a = rand() * Math.PI * 2, r = 10.0 + rand() * 9;
    const x = Math.cos(a) * r * 0.9, z = -12 + Math.sin(a) * r * 1.1;
    const hit = hitAt(x, z, 40);
    if (!hit || hit.point.y < 9.0) continue;
    const tree = makeTree(rand, trunkMat, leafMat);
    tree.position.copy(hit.point);
    tree.rotation.y = rand() * Math.PI * 2;
    const s = 0.8 + rand() * 0.6;
    tree.scale.setScalar(s);
    scene.add(tree);
  }

  // light shafts through the opening
  const origin = new THREE.Vector3(-0.2, 13.5, -16.0);
  addShaft(origin.clone().add(new THREE.Vector3(0.0, 0, 0)), 2.4, 24);
  addShaft(origin.clone().add(new THREE.Vector3(1.6, -0.4, 1.0)), 1.2, 23);
  addShaft(origin.clone().add(new THREE.Vector3(-1.8, 0.2, -0.8)), 1.0, 23);
  addShaft(origin.clone().add(new THREE.Vector3(0.7, 0.4, -1.8)), 0.7, 22);

  dust = makeDust(1600, rand);
  scene.add(dust);
}

// ---------- loop ----------
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});
const clock = new THREE.Clock();
let frames = 0, acc = 0;
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  const t = STILL ? 12.0 : clock.elapsedTime;
  shaftMat.uniforms.uTime.value = t;
  if (dust) dust.material.uniforms.uTime.value = t;
  controls.update();
  composer.render();
  frames++; acc += dt;
  if (acc > 0.5) { fpsEl.textContent = `${Math.round(frames / acc)} fps`; frames = 0; acc = 0; }
});
