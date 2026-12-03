// Sky dome, sun and moon driven by a game clock. Sun position uses Jeju's real
// latitude/longitude and the real date, so a December evening in the game sets at
// the same time and low south-west angle as it does in 하도리.
import * as THREE from 'three';

const LAT = 33.52 * Math.PI / 180;   // 하도리
const LON = 126.88;                  // degrees east; KST meridian is 135°E

function dayOfYear(d) { return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); }

export function sunVector(date, hours, out = new THREE.Vector3()) {
  const N = dayOfYear(date);
  const decl = -23.44 * Math.PI / 180 * Math.cos((2 * Math.PI / 365) * (N + 10));
  const B = 2 * Math.PI * (N - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes
  const solar = hours + ((LON - 135) * 4 + eot) / 60;
  const H = (solar - 12) * 15 * Math.PI / 180;
  const sinEl = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(sinEl);
  let az = Math.acos((Math.sin(decl) - Math.sin(el) * Math.sin(LAT)) / (Math.cos(el) * Math.cos(LAT)));
  if (H > 0) az = 2 * Math.PI - az; // azimuth from north, clockwise
  out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return out;
}

// lunar phase 0..1 (0 = 그믐/new moon, 0.5 = 보름/full)
export function moonPhase(date) {
  const ref = Date.UTC(2000, 0, 6, 18, 14);
  const syn = 29.530588853;
  const p = (((date.getTime() - ref) / 864e5) % syn) / syn;
  return (p + 1) % 1;
}

const keys = [ // [sun elevation deg, zenith, horizon, sun colour, sun intensity, ambient]
  [-14, [0.014, 0.022, 0.060], [0.050, 0.070, 0.130], [0.0, 0.0, 0.0], 0.0, 0.34],
  [-6, [0.050, 0.070, 0.170], [0.300, 0.230, 0.320], [0.0, 0.0, 0.0], 0.0, 0.3],
  [-1, [0.160, 0.210, 0.420], [0.920, 0.480, 0.320], [1.0, 0.42, 0.20], 0.6, 0.26],
  [4, [0.240, 0.340, 0.620], [1.000, 0.640, 0.380], [1.0, 0.62, 0.34], 3.4, 0.34],
  [12, [0.270, 0.440, 0.760], [0.990, 0.800, 0.590], [1.0, 0.82, 0.60], 4.2, 0.42],
  [24, [0.250, 0.470, 0.840], [0.740, 0.830, 0.900], [1.0, 0.94, 0.84], 3.8, 0.48],
  [60, [0.220, 0.460, 0.860], [0.700, 0.810, 0.900], [1.0, 0.97, 0.92], 4.0, 0.50],
];
function sample(el) {
  let i = 0;
  while (i < keys.length - 2 && el > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1];
  const t = Math.min(1, Math.max(0, (el - a[0]) / (b[0] - a[0])));
  const L = (u, v) => u.map((x, k) => x + (v[k] - x) * t);
  return { zen: L(a[1], b[1]), hor: L(a[2], b[2]), sunCol: L(a[3], b[3]), sunI: a[4] + (b[4] - a[4]) * t, amb: a[5] + (b[5] - a[5]) * t };
}

export function createSky(scene) {
  const uniforms = {
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, -1, 0) },
    zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
    night: { value: 0 }, moonLit: { value: 0.5 }, uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir, moonDir, zen, hor, sunCol; uniform float night, moonLit, uTime;
      float h1(vec3 p){ p = fract(p*vec3(443.8975,397.2973,491.1871)); p += dot(p, p.yxz+19.19); return fract((p.x+p.y)*p.z); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5), b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5),
              c=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5), d=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5);
        return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        // the horizon is warm toward the sun and cooler/pinker away from it
        vec2 sh = normalize(sunDir.xz + vec2(1e-4)); vec2 dh = normalize(d.xz + vec2(1e-4));
        float toward = 0.5 + 0.5*dot(sh, dh);
        vec3 horAway = mix(hor, zen*1.25 + vec3(0.10, 0.06, 0.09), 0.55);
        vec3 hz = mix(horAway, hor, pow(toward, 1.6));
        vec3 c = mix(hz, zen, pow(h, 0.45));
        // below the horizon: sea haze
        if (d.y < 0.0) c = mix(hz*0.85, hz*0.55, clamp(-d.y*3.0, 0.0, 1.0));
        float s = max(dot(d, sunDir), 0.0);
        // warm glow around a low sun spreads along the horizon (the nostalgic part)
        float low = 1.0 - smoothstep(0.0, 0.45, sunDir.y);
        c += sunCol * (pow(s, 6.0)*0.35*low + pow(s, 64.0)*0.35) * (1.0 - night);
        c += sunCol * smoothstep(0.9995, 0.99985, s) * 6.0 * step(-0.02, sunDir.y);
        // soft streaky clouds (Jeju's winter sky is rarely empty)
        vec2 cp = d.xz / max(d.y, 0.06) * 1.3 + vec2(uTime*0.004, 0.0);
        float cl = vn(cp*1.2)*0.55 + vn(cp*2.7)*0.3 + vn(cp*6.1)*0.15;
        cl = smoothstep(0.55, 0.82, cl) * smoothstep(0.0, 0.18, d.y);
        vec3 cloudC = mix(hor*1.05 + sunCol*0.35*pow(s,3.0), vec3(0.06,0.07,0.1), night*0.9);
        c = mix(c, cloudC, cl*0.75);
        // stars + moon at night
        vec3 sd = floor(d*420.0);
        float st = step(0.9965, h1(sd)) * h1(sd+3.1) * smoothstep(0.02, 0.25, d.y);
        c += vec3(0.85,0.9,1.0) * st * night * (1.0-cl);
        float m = max(dot(d, moonDir), 0.0);
        c += vec3(0.85,0.9,1.0) * (smoothstep(0.99955, 0.9997, m)*2.4*moonLit + pow(m, 40.0)*0.12*moonLit) * night;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  scene.add(dome);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x9fb4e0, 0);
  scene.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x4a4232, 0.5);
  scene.add(hemi);

  const tmp = new THREE.Vector3();
  const state = { night: 0, sunEl: 0, horizon: new THREE.Color() };

  function update(date, hours, focus, t) {
    sunVector(date, hours, tmp);
    uniforms.sunDir.value.copy(tmp);
    const el = Math.asin(tmp.y) * 180 / Math.PI;
    const k = sample(el);
    uniforms.zen.value.setRGB(...k.zen);
    uniforms.hor.value.setRGB(...k.hor);
    uniforms.sunCol.value.setRGB(...k.sunCol);
    uniforms.uTime.value = t;
    const night = 1 - Math.min(1, Math.max(0, (el + 8) / 8));
    uniforms.night.value = night;
    // moon: crude but consistent — offset from the sun by the lunar phase
    const ph = moonPhase(date);
    sunVector(date, hours - ph * 24.8, uniforms.moonDir.value);
    uniforms.moonLit.value = 0.15 + 0.85 * (1 - Math.abs(ph - 0.5) * 2);

    const lightDir = tmp.y > -0.02 ? tmp : uniforms.moonDir.value;
    sun.color.setRGB(...k.sunCol);
    sun.intensity = k.sunI * Math.min(1, Math.max(0, (el + 1) / 3));
    sun.position.copy(focus).addScaledVector(tmp, 120);
    sun.target.position.copy(focus);
    moon.intensity = night * (0.25 + 0.6 * uniforms.moonLit.value * (uniforms.moonDir.value.y > 0 ? 1 : 0));
    const md = uniforms.moonDir.value.y > 0.15 ? uniforms.moonDir.value : new THREE.Vector3(0.3, 0.85, 0.4).normalize();
    moon.position.copy(focus).addScaledVector(md, 120);
    moon.target.position.copy(focus);
    hemi.intensity = k.amb;
    hemi.color.setRGB(k.zen[0] * 1.6 + 0.25, k.zen[1] * 1.5 + 0.25, k.zen[2] * 1.3 + 0.25);
    // moonlit blue night: readable, never pitch black (the plan's 그믐밤 is darker on purpose, but still legible)
    hemi.color.lerp(new THREE.Color(0.32, 0.42, 0.78), night);
    hemi.groundColor.setRGB(0.28 * k.amb + 0.05, 0.24 * k.amb + 0.04, 0.18 * k.amb + 0.04);
    state.night = night; state.sunEl = el;
    state.horizon.setRGB(...k.hor);
    return state;
  }
  return { update, sun, moon, hemi, uniforms, state, dome };
}
