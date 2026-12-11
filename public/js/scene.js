// Mundo 3D: terreno, água, céu, clima, vegetação, vila, píeres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, noise, fbm, zoneAt, riverDist, platformAt, islandR, LAKE, MANGUE, REEF, POLAR, ABYSS, GELO_Z, TOWN, SHOPS, PLATFORMS, WORLD_R } from '/shared/world.js';
import { ZONES } from '/shared/data.js';
import { buildAvatar } from './models.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mixn = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const TERR = 580; // meia-largura do terreno principal

// ondas (versão JS, para boias e barcos)
export function waveY(x, z, t) {
  return Math.sin(x * 0.11 + z * 0.05 + t * 0.9) * 0.09 + Math.sin(x * -0.06 + z * 0.17 + t * 1.25) * 0.06 + Math.sin(x * 0.31 + z * 0.23 + t * 1.9) * 0.025;
}

// ---------------- terreno ----------------
const C = (h) => new THREE.Color(h);
const colSand = C('#e4d4a2'), colWetSand = C('#c9b98a'), colGrass = C('#6fae4e'), colGrass2 = C('#4d8a3e'), colRock = C('#8c867a'), colDeep = C('#1d3b4a'),
  colMud = C('#77664a'), colPlaza = C('#cdb685'), colReef = C('#efe6c0'), colSnow = C('#f2f7fb'), colIce = C('#bcdcec');
function terrainColor(x, z, h, out) {
  if (h < -0.2) {
    const reef = Math.hypot(x - REEF.x, z - REEF.z) < REEF.r;
    out.copy(reef ? colReef : colWetSand).lerp(colDeep, clamp(-h / (reef ? 14 : 7), 0, 0.92));
    if (Math.hypot(x - MANGUE.x, z - MANGUE.z) < MANGUE.r) out.lerp(colMud, 0.7);
  } else if (h < 1.25) {
    out.copy(colWetSand).lerp(colSand, sstep(-0.2, 0.5, h));
    if (Math.hypot(x - MANGUE.x, z - MANGUE.z) < MANGUE.r + 12 || riverDist(x, z) < 26) out.lerp(colMud, 0.55);
  } else {
    const n = fbm(x / 22, z / 22);
    out.copy(colGrass).lerp(colGrass2, clamp(n * 1.6 - 0.2, 0, 1));
    out.lerp(colSand, sstep(2.0, 1.25, h) * 0.8);
    const sl = Math.abs(height(x + 2, z) - h) + Math.abs(height(x, z + 2) - h);
    out.lerp(colRock, sstep(1.6, 3.2, sl));
    const dt = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (dt < TOWN.r) out.lerp(colPlaza, sstep(TOWN.r, TOWN.r - 14, dt) * 0.85);
  }
  const v = 0.94 + noise(x * 0.9, z * 0.9) * 0.12;
  out.multiplyScalar(v);
}
function buildTerrain(cx, cz, half, segs, colorFn) {
  const geo = new THREE.PlaneGeometry(half * 2, half * 2, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, z = p.getZ(i) + cz;
    const h = height(x, z);
    p.setY(i, Math.max(h, -16));
    colorFn(x, z, h, c);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.position.set(cx, 0, cz); m.receiveShadow = true;
  return m;
}

function heightTexture() {
  const N = 512, data = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = height(-TERR + (i / (N - 1)) * TERR * 2, -TERR + (j / (N - 1)) * TERR * 2);
    data[j * N + i] = clamp((h + 10) / 12, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// ---------------- mapa 2D ----------------
export function buildMapCanvas() {
  const N = 600, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), c = new THREE.Color(), zc = {};
  for (const k in ZONES) zc[k] = new THREE.Color(ZONES[k].color);
  const land = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -WORLD_R + (i / (N - 1)) * WORLD_R * 2, z = -WORLD_R + (j / (N - 1)) * WORLD_R * 2;
    const o = (j * N + i) * 4;
    if (Math.hypot(x, z) > WORLD_R) { img.data[o + 3] = 0; continue; }
    const h = height(x, z);
    if (h > -0.25) { if (z < GELO_Z) land.set('#eef6fa'); else land.set(h < 1.3 ? '#e4d4a2' : '#5f9d4a'); c.copy(land); }
    else { const zn = zoneAt(x, z); c.copy(zc[zn] || zc.mar); c.multiplyScalar(0.78 + clamp(-h / 45, 0, 1) * -0.22 + 0.22); }
    img.data[o] = c.r * 255; img.data[o + 1] = c.g * 255; img.data[o + 2] = c.b * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

// ---------------- geometria mesclada com cor por vértice ----------------
function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  g.applyMatrix4(m);
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const merge = (parts) => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; };
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
function instanced(geo, list, { shadow = true, mat = propMat } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const d = new THREE.Object3D();
  list.forEach((t, i) => { d.position.set(t.x, t.y, t.z); d.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0); d.scale.set(t.s * (t.sx || 1), t.s * (t.sy || 1), t.s * (t.sx || 1)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (t.color) im.setColorAt(i, t.color); });
  im.castShadow = shadow; im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true;
  return im;
}

const G = {
  tree: () => merge([
    part(new THREE.CylinderGeometry(0.16, 0.26, 2.4, 6), '#6a4a2c', { p: [0, 1.2, 0] }),
    part(new THREE.IcosahedronGeometry(1.5, 0), '#3f8a3a', { p: [0, 3.3, 0] }),
    part(new THREE.IcosahedronGeometry(1.05, 0), '#58a648', { p: [0.7, 4.1, 0.3] }),
    part(new THREE.IcosahedronGeometry(0.9, 0), '#4a9840', { p: [-0.7, 3.9, -0.4] }),
  ]),
  pine: () => merge([
    part(new THREE.CylinderGeometry(0.14, 0.22, 1.6, 6), '#5a3e26', { p: [0, 0.8, 0] }),
    part(new THREE.ConeGeometry(1.5, 2.2, 7), '#2c6a3c', { p: [0, 2.3, 0] }),
    part(new THREE.ConeGeometry(1.15, 2.0, 7), '#347844', { p: [0, 3.5, 0] }),
    part(new THREE.ConeGeometry(0.75, 1.7, 7), '#3c864c', { p: [0, 4.6, 0] }),
  ]),
  palm: () => {
    const ps = [];
    for (let i = 0; i < 5; i++) ps.push(part(new THREE.CylinderGeometry(0.15 - i * 0.012, 0.17 - i * 0.012, 1.15, 6), i % 2 ? '#8a6a44' : '#7a5c3a', { p: [i * i * 0.06, 0.55 + i * 1.08, 0], r: [0, 0, -i * 0.07] }));
    const tx = 0.96, ty = 5.45;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ps.push(part(new THREE.ConeGeometry(0.34, 2.9, 4), i % 2 ? '#3f9a3c' : '#4fae48', { p: [tx + Math.cos(a) * 1.15, ty - 0.25, Math.sin(a) * 1.15], r: [0, -a, -Math.PI / 2 - 0.45], s: [1, 1, 0.25] })); }
    ps.push(part(new THREE.SphereGeometry(0.16, 6, 5), '#5a3a1a', { p: [tx + 0.15, ty - 0.2, 0.1] }), part(new THREE.SphereGeometry(0.16, 6, 5), '#5a3a1a', { p: [tx - 0.15, ty - 0.25, -0.1] }));
    return merge(ps);
  },
  rock: () => merge([part(new THREE.IcosahedronGeometry(1, 0), '#8e8a80', { s: [1.2, 0.7, 1] }), part(new THREE.IcosahedronGeometry(0.6, 0), '#7c786e', { p: [0.9, -0.1, 0.4], s: [1, 0.7, 1] })]),
  bush: () => merge([part(new THREE.IcosahedronGeometry(0.7, 0), '#4a8f3c', { p: [0, 0.4, 0], s: [1, 0.7, 1] }), part(new THREE.IcosahedronGeometry(0.5, 0), '#5fa64a', { p: [0.5, 0.3, 0.2] })]),
  reed: () => merge([0, 1, 2, 3].map((i) => part(new THREE.ConeGeometry(0.05, 1.6 + i * 0.25, 4), i % 2 ? '#7a9a48' : '#5f8a3a', { p: [Math.cos(i * 2) * 0.22, 0.8, Math.sin(i * 2) * 0.22], r: [Math.cos(i) * 0.12, 0, Math.sin(i) * 0.12] }))),
  mangrove: () => {
    const ps = [part(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 6), '#6a5238', { p: [0, 2.6, 0] })];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ps.push(part(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 4), '#5c4630', { p: [Math.cos(a) * 0.75, 0.6, Math.sin(a) * 0.75], r: [Math.sin(a) * 0.62, 0, -Math.cos(a) * 0.62] })); }
    ps.push(part(new THREE.IcosahedronGeometry(1.9, 0), '#3c7a3a', { p: [0, 4.5, 0], s: [1, 0.6, 1] }), part(new THREE.IcosahedronGeometry(1.2, 0), '#4c8c44', { p: [1, 4.9, 0.5], s: [1, 0.6, 1] }));
    return merge(ps);
  },
  coral: () => merge([
    part(new THREE.CylinderGeometry(0.1, 0.16, 1, 5), '#ffffff', { p: [0, 0.5, 0] }),
    part(new THREE.CylinderGeometry(0.07, 0.1, 0.8, 5), '#ffffff', { p: [0.3, 0.8, 0], r: [0, 0, -0.7] }),
    part(new THREE.CylinderGeometry(0.07, 0.1, 0.7, 5), '#ffffff', { p: [-0.25, 0.75, 0.1], r: [0.3, 0, 0.7] }),
    part(new THREE.CylinderGeometry(0.06, 0.09, 0.6, 5), '#ffffff', { p: [0, 0.9, -0.25], r: [-0.7, 0, 0] }),
  ]),
  brain: () => merge([part(new THREE.IcosahedronGeometry(0.7, 1), '#ffffff', { p: [0, 0.25, 0], s: [1, 0.6, 1] })]),
  iceberg: () => {
    const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; const r = rng(7);
    const seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!seen.has(k)) seen.set(k, 0.75 + r() * 0.5); const f = seen.get(k); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * (p.getY(i) > 0 ? 1.3 : 0.5), p.getZ(i) * f); }
    return merge([part(g, '#eaf6ff')]);
  },
};

function label(text, w = 6, color = '#f6e7b8', bg = '#2a1c10') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, 504, 120, 14); x.fill();
  x.strokeStyle = color; x.lineWidth = 5; x.beginPath(); x.roundRect(10, 10, 492, 108, 10); x.stroke();
  x.fillStyle = color; x.font = 'italic 700 58px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(w, w / 4), mat = new THREE.MeshBasicMaterial({ map: t });
  const g = new THREE.Group(), front = new THREE.Mesh(geo, mat), back = new THREE.Mesh(geo, mat);
  front.position.z = 0.03; back.position.z = -0.03; back.rotation.y = Math.PI;
  const board = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, w / 4 * 1.06, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.9 }));
  g.add(front, back, board);
  return g;
}

// ---------------- céu e água ----------------
const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const skyFrag = `
uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uStars, uSunVis;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float t = pow(max(d.y, 0.0), 0.5);
  vec3 col = mix(uHor, uTop, t);
  if (d.y < 0.0) col = mix(uHor, uHor * 0.55, clamp(-d.y * 4.0, 0.0, 1.0));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (smoothstep(0.9993, 0.9997, sd) * 6.0 + pow(sd, 90.0) * 0.5 + pow(sd, 10.0) * 0.16) * uSunVis;
  float md = max(dot(d, -uSunDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9990, 0.9994, md) * 1.6 + pow(md, 60.0) * 0.12) * uStars;
  vec3 g = floor(d * 190.0);
  float s = hash(g);
  col += vec3(1.0) * step(0.9972, s) * uStars * smoothstep(0.02, 0.3, d.y) * (0.5 + 0.5 * fract(s * 91.7));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const waterVert = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const waterFrag = `
uniform float uTime, uFogD, uTerr; uniform vec3 uSunDir, uSunCol, uTop, uHor, uDeep, uShallow, uFog; uniform sampler2D uHeight;
uniform vec3 uAbyss; uniform float uGelo;
varying vec3 vW;
vec2 wv(vec2 p, vec2 d, float k, float s, float a){ return a * k * cos(dot(d, p) * k + uTime * s) * d; }
void main(){
  vec2 p = vW.xz;
  float dist = length(cameraPosition - vW);
  float fine = exp(-dist * 0.012), mid = exp(-dist * 0.0025);
  vec2 g = wv(p, vec2(0.91, 0.41), 0.12, 0.9, 0.5) + wv(p, vec2(-0.33, 0.94), 0.18, 1.25, 0.32);
  g += (wv(p, vec2(0.8, 0.6), 0.55, 1.9, 0.09) + wv(p, vec2(-0.7, 0.71), 0.9, 2.3, 0.06) + wv(p, vec2(0.2, -0.98), 1.3, 2.7, 0.045)) * mid;
  g += (wv(p, vec2(0.6, -0.8), 2.9, 3.4, 0.022) + wv(p, vec2(-0.95, -0.3), 4.3, 4.1, 0.015) + wv(p, vec2(0.38, 0.92), 6.7, 5.2, 0.009)) * fine;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vW);
  float ndv = max(dot(n, V), 0.0);
  float F = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 refl = mix(uHor, uTop, pow(clamp(R.y, 0.0, 1.0), 0.6));
  vec2 uv = (p + uTerr) / (2.0 * uTerr);
  float hgt = -10.0;
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) hgt = texture2D(uHeight, uv).r * 12.0 - 10.0;
  float depthF = clamp(-hgt / 7.0, 0.0, 1.0);
  vec3 base = mix(uShallow, uDeep, sqrt(depthF));
  float ab = 1.0 - smoothstep(uAbyss.z - 90.0, uAbyss.z, distance(p, uAbyss.xy));
  base = mix(base, base * vec3(0.12, 0.1, 0.35), ab * 0.9);
  float ice = smoothstep(uGelo + 60.0, uGelo - 80.0, p.y);
  base = mix(base, base * 0.6 + vec3(0.12, 0.2, 0.24) * (uTop + 0.2), ice * 0.7);
  vec3 col = mix(base, refl, F);
  vec3 Hh = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(n, Hh), 0.0), 260.0) * 1.6;
  col += uSunCol * pow(max(dot(n, Hh), 0.0), 30.0) * 0.06;
  float fo = smoothstep(-0.75, -0.12, hgt + 0.16 * sin(uTime * 1.2 + p.x * 0.33 + p.y * 0.27));
  float fpat = 0.55 + 0.45 * sin(p.x * 1.9 + uTime * 0.9) * sin(p.y * 1.6 - uTime * 0.7);
  col = mix(col, (uTop + uHor) * 0.5 + 0.45, fo * 0.55 * fpat);
  float alpha = clamp(mix(0.5, 0.97, depthF) + F * 0.5 + fo * 0.3, 0.0, 1.0);
  float fg = 1.0 - exp(-pow(dist * uFogD, 2.0));
  col = mix(col, uFog, fg);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// frac, topo, horizonte, cor do sol, intensidade do sol, ambiente
const KEYS = [
  [0.00, '#0b1638', '#1c2e58', '#a9bcff', 0.75, 0.72],
  [0.20, '#0e1a40', '#243660', '#a9bcff', 0.75, 0.72],
  [0.255, '#2c4c8c', '#ff9c5c', '#ffb070', 1.3, 0.62],
  [0.32, '#3a82da', '#b9d9f1', '#fff0d8', 2.5, 0.9],
  [0.50, '#2b79e2', '#a9d5f5', '#ffffff', 3.0, 1.0],
  [0.68, '#3a82da', '#b9d9f1', '#fff0d8', 2.6, 0.95],
  [0.755, '#3b4b92', '#ff8a4a', '#ff9050', 1.4, 0.62],
  [0.81, '#18224c', '#3f3862', '#a9bcff', 0.75, 0.72],
  [1.00, '#0b1638', '#1c2e58', '#a9bcff', 0.75, 0.72],
].map((k) => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), k[4], k[5]]);
const WX = {
  sol: { grey: 0, dim: 1, fog: 1, rain: 0 }, nublado: { grey: 0.55, dim: 0.62, fog: 1.25, rain: 0 }, chuva: { grey: 0.8, dim: 0.42, fog: 1.7, rain: 0.55 },
  tempestade: { grey: 0.95, dim: 0.26, fog: 2.1, rain: 1 }, neblina: { grey: 0.5, dim: 0.6, fog: 4.2, rain: 0 },
};

export function createWorld(onProgress = () => {}) {
  const scene = new THREE.Scene();
  const colliders = [];
  const R = rng(1234);

  // terreno
  scene.add(buildTerrain(0, 0, TERR, 290, terrainColor));
  scene.add(buildTerrain(POLAR.x, POLAR.z, 64, 48, (x, z, h, c) => { c.copy(h > 0.2 ? colSnow : colIce).multiplyScalar(0.93 + noise(x, z) * 0.1); }));
  onProgress(0.4);

  // céu
  const skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uStars: { value: 0 }, uSunVis: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, depthTest: true }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // água
  const waterU = {
    uTime: { value: 0 }, uFogD: { value: 0.001 }, uTerr: { value: TERR }, uSunDir: skyU.uSunDir, uSunCol: { value: new THREE.Color() }, uTop: skyU.uTop, uHor: skyU.uHor,
    uDeep: { value: new THREE.Color('#0b3a5e') }, uShallow: { value: new THREE.Color('#35c5c0') }, uFog: { value: new THREE.Color() }, uHeight: { value: heightTexture() },
    uAbyss: { value: new THREE.Vector3(ABYSS.x, ABYSS.z, ABYSS.r) }, uGelo: { value: GELO_Z },
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShaderMaterial({ uniforms: waterU, vertexShader: waterVert, fragmentShader: waterFrag, transparent: true, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.renderOrder = 1; scene.add(water);
  onProgress(0.55);

  // luzes
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x55684a, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  scene.fog = new THREE.FogExp2(0xa9d5f5, 0.001);

  // ---------- vegetação ----------
  const lists = { tree: [], pine: [], palm: [], rock: [], bush: [], reed: [], mangrove: [], coral: [], brain: [], iceberg: [] };
  const nearPlat = (x, z, d) => PLATFORMS.some((p) => Math.hypot(x - p.x0, z - p.z0) < d || Math.hypot(x - (p.x0 + p.dx * p.len), z - (p.z0 + p.dz * p.len)) < d || !!platformAt(x, z));
  for (let i = 0; i < 5200; i++) {
    const x = (R() - 0.5) * 680, z = (R() - 0.5) * 680;
    const h = height(x, z);
    const dTown = Math.hypot(x - TOWN.x, z - TOWN.z), dLake = Math.hypot(x - LAKE.x, z - LAKE.z), dRiv = riverDist(x, z);
    const ry = R() * 6.28, r = R();
    if (nearPlat(x, z, 7)) continue;
    if (h > 2.3 && dTown > TOWN.r + 14 && dRiv > 25 && dLake > LAKE.r + 9) {
      if (r < 0.22) { if (h > 7.5 && R() < 0.75) lists.pine.push({ x, y: h - 0.1, z, ry, s: 0.9 + R() * 0.8 }); else lists.tree.push({ x, y: h - 0.1, z, ry, s: 0.8 + R() * 0.7 }); }
      else if (r < 0.3) lists.bush.push({ x, y: h, z, ry, s: 0.7 + R() * 0.8 });
      else if (r < 0.325) lists.rock.push({ x, y: h, z, ry, s: 0.4 + R() * 0.9 });
    } else if (h > 0.75 && h < 1.9 && Math.hypot(x, z) > 170 && dTown > 30 && r < 0.2) lists.palm.push({ x, y: h - 0.15, z, ry, s: 0.8 + R() * 0.5 });
    else if (h > -0.75 && h < 0.25 && (dLake < LAKE.r + 14 || dRiv < 26) && r < 0.8) lists.reed.push({ x, y: Math.max(h, -0.3) - 0.2, z, ry, s: 0.8 + R() * 0.7 });
    else if (h > -1.2 && h < 0.4 && r < 0.03) lists.rock.push({ x, y: h, z, ry, s: 0.5 + R() * 1.2 });
    if (Math.hypot(x - MANGUE.x, z - MANGUE.z) < MANGUE.r - 4 && h < -0.9 && R() < 0.42) lists.mangrove.push({ x, y: -1.5, z, ry, s: 0.8 + R() * 0.6 });
  }
  const coralCols = ['#ff6b8a', '#ff9a4a', '#ffd84a', '#c86bff', '#4ad8c8', '#ff5a5a', '#f4f0e0', '#6b9aff'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 620; i++) {
    const a = R() * 6.28, d = 20 + Math.sqrt(R()) * (REEF.r - 28), x = REEF.x + Math.cos(a) * d, z = REEF.z + Math.sin(a) * d, h = height(x, z);
    if (h > -1.3) continue;
    (R() < 0.6 ? lists.coral : lists.brain).push({ x, y: h - 0.05, z, ry: R() * 6.28, s: 0.6 + R() * 1.3, color: coralCols[Math.floor(R() * coralCols.length)] });
  }
  for (let i = 0; i < 3; i++) lists.palm.push({ x: REEF.x - 3 + i * 3, y: height(REEF.x - 3 + i * 3, REEF.z - 3 + i * 2) - 0.1, z: REEF.z - 3 + i * 2, ry: i * 2, s: 1 });
  for (let i = 0; i < 70; i++) {
    const x = (R() - 0.5) * 2400, z = GELO_Z - 50 - R() * 650;
    if (Math.hypot(x, z) > WORLD_R - 30 || Math.hypot(x - POLAR.x, z - POLAR.z) < 85) continue;
    const s = 6 + R() * R() * 30;
    lists.iceberg.push({ x, y: -s * 0.1, z, ry: R() * 6.28, s, sy: 0.7 + R() * 0.7 });
  }
  const iceMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.05, emissive: 0x4a7a9a, emissiveIntensity: 0.18 });
  const coralMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  for (const k in lists) {
    if (!lists[k].length) continue;
    scene.add(instanced(G[k](), lists[k], { shadow: !['reed', 'coral', 'brain', 'bush'].includes(k), mat: k === 'iceberg' ? iceMat : (k === 'coral' || k === 'brain') ? coralMat : propMat }));
  }
  const icebergs = lists.iceberg;
  onProgress(0.75);

  // ---------- construções ----------
  const SM = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
  const lampMat = SM(0xfff0b0, { emissive: 0xffc860, emissiveIntensity: 0 });
  const winMat = SM(0x2a3a4a, { emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.3 });
  function house(x, z, ry, w, d, hh, wall, roof, sign) {
    const g = new THREE.Group(); const y = height(x, z);
    g.position.set(x, y, z); g.rotation.y = ry;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), SM(wall)); b.position.y = hh / 2; b.castShadow = b.receiveShadow = true; g.add(b);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, hh * 0.62, 4), SM(roof, { flatShading: true })); rf.position.y = hh + hh * 0.31; rf.rotation.y = Math.PI / 4; rf.scale.set(w >= d ? 1 : w / d, 1, d >= w ? 1 : d / w); rf.castShadow = true; g.add(rf);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 0.12), SM(0x5a3a22)); door.position.set(0, 1.05, d / 2 + 0.03); g.add(door);
    for (const sx of [-1, 1]) { const wn = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.1), winMat); wn.position.set(sx * w * 0.3, hh * 0.58, d / 2 + 0.03); g.add(wn); }
    if (sign) {
      const s = label(sign, 6.2); s.position.set(0, hh + 0.55, d / 2 + 0.5); g.add(s);
      const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.12, 1.8), SM(roof)); aw.position.set(0, hh * 0.82, d / 2 + 0.9); aw.rotation.x = 0.22; aw.castShadow = true; g.add(aw);
    }
    scene.add(g); colliders.push({ x, z, r: Math.max(w, d) * 0.56 });
    return g;
  }
  const shopLook = { loja: ['#e9dcc0', '#3d7a4a'], peixaria: ['#dfe8ee', '#2f6fa8'], estaleiro: ['#e6d2b0', '#a8442e'] };
  const npcs = [];
  SHOPS.forEach((s, i) => {
    const ry = s.id === 'estaleiro' ? -Math.PI / 2 : 0;
    house(s.x, s.z, ry, 9, 7, 4.2, shopLook[s.id][0], shopLook[s.id][1], s.name);
    const npc = buildAvatar({ name: s.name, level: '★', look: { shirt: [3, 5, 0][i], hat: [1, 2, 0][i], skin: [2, 0, 3][i] }, tag: false });
    const nx = s.id === 'estaleiro' ? s.x - 6 : s.x + 2.6, nz = s.id === 'estaleiro' ? s.z + 2.5 : s.z + 5.6;
    npc.group.position.set(nx, height(nx, nz), nz); npc.group.rotation.y = s.id === 'estaleiro' ? -Math.PI / 2 : 0;
    npc.animate(0, 0.016, 0); scene.add(npc.group); npcs.push(npc);
    s.npc = { x: nx, z: nz };
    // caixotes e barris
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), SM(0x9a7448)); const cx = nx - 3.4 - k * 0.3, cz = nz - 0.8 + k * 1.0; c.position.set(cx, height(cx, cz) + 0.45, cz); c.rotation.y = k; c.castShadow = true; scene.add(c); }
  });
  const hs = [[-46, -4, 0.3, '#e8d8c0', '#a8542e'], [44, 6, -0.4, '#d8e0d0', '#6a4a8a'], [-38, 20, 0.9, '#f0e0c8', '#c8842e'], [40, 26, -1.0, '#e0d0d8', '#3a7a7a'], [0, -30, 0, '#f0e8d0', '#8a3a2e'], [-22, -32, 0.2, '#dcd4c0', '#4a6a3a'], [24, -34, -0.2, '#e8dcc8', '#b0643a']];
  for (const [dx, dz, ry, wc, rc] of hs) house(TOWN.x + dx, TOWN.z + dz, ry, 7, 6, 3.6, wc, rc);
  // postes de luz
  for (const [dx, dz] of [[-10, 2], [10, 2], [-10, 22], [10, 22], [-30, 8], [30, 8], [0, 40]]) {
    const x = TOWN.x + dx, z = TOWN.z + dz, y = height(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4, 6), SM(0x2a2a2a)); post.position.set(x, y + 2, z); post.castShadow = true; scene.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampMat); bulb.position.set(x, y + 4.1, z); scene.add(bulb);
  }
  const plazaLight = new THREE.PointLight(0xffc070, 0, 70, 1.6); plazaLight.position.set(TOWN.x, 7, TOWN.z + 10); scene.add(plazaLight);
  // poço na praça
  { const y = height(TOWN.x, TOWN.z + 8); const w = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 1, 12), SM(0x9a9488)); w.position.set(TOWN.x, y + 0.5, TOWN.z + 8 - 14); w.castShadow = true; scene.add(w); colliders.push({ x: TOWN.x, z: TOWN.z - 6, r: 2.2 }); const wt = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.1, 12), SM(0x2f86c4, { roughness: 0.1 })); wt.position.set(TOWN.x, y + 0.92, TOWN.z - 6); scene.add(wt); }
  // farol
  const lhA = Math.PI / 2 + 0.62, lhR = islandR(lhA) - 16, lhx = Math.cos(lhA) * lhR, lhz = Math.sin(lhA) * lhR, lhy = height(lhx, lhz);
  const lh = new THREE.Group(); lh.position.set(lhx, lhy, lhz); scene.add(lh);
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.3 - (i + 1) * 0.16, 2.3 - i * 0.16, 3.2, 14), SM(i % 2 ? 0xc8342a : 0xf4f0e8)); t.position.y = 1.6 + i * 3.2; t.castShadow = true; lh.add(t); }
  const lroom = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1.6, 10), lampMat); lroom.position.y = 16.8; lh.add(lroom);
  const lcap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.5, 10), SM(0x8a2a22)); lcap.position.y = 18.3; lh.add(lcap);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Group(); beam.position.y = 16.8; lh.add(beam);
  for (const s of [1, -1]) { const bm = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 12, 1, true), beamMat); bm.rotation.z = s * Math.PI / 2; bm.position.x = -s * 45; bm.renderOrder = 4; beam.add(bm); }
  colliders.push({ x: lhx, z: lhz, r: 3 });

  // píeres e ponte
  const woodM = SM(0x8f6a42), woodD = SM(0x6a4c2e);
  for (const p of PLATFORMS) {
    const g = new THREE.Group(); g.position.set(p.x0, 0, p.z0); g.rotation.y = Math.atan2(p.dx, p.dz); scene.add(g);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.hw * 2, 0.22, p.len), woodM); deck.position.set(0, p.y - 0.11, p.len / 2); deck.castShadow = deck.receiveShadow = true; g.add(deck);
    for (let d = 1; d < p.len; d += 2) { const pl = new THREE.Mesh(new THREE.BoxGeometry(p.hw * 2, 0.02, 0.06), woodD); pl.position.set(0, p.y + 0.005, d); g.add(pl); }
    for (let d = 2; d <= p.len; d += 6) for (const sx of [-1, 1]) {
      const wx = p.x0 + p.dx * d + p.dz * sx * p.hw, wz = p.z0 + p.dz * d - p.dx * sx * p.hw;
      const bot = Math.max(height(wx, wz), -7);
      const top = p.y + (p.dock ? 0.5 : 1.1);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, top - bot, 6), woodD); post.position.set(sx * p.hw, (top + bot) / 2, d); post.castShadow = true; g.add(post);
    }
    if (!p.dock) for (const sx of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, p.len), woodD); rail.position.set(sx * p.hw, p.y + 1.0, p.len / 2); g.add(rail); }
    else {
      const s = label(p.name, 4.6, '#f6e7b8', '#3a2816'); s.position.set(p.hw + 0.2, p.y + 2.4, 2.5); s.rotation.y = Math.PI / 2; g.add(s);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 5), woodD); sp.position.set(p.hw + 0.2, p.y + 1.1, 2.5); g.add(sp);
      const lb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampMat); lb.position.set(-p.hw, p.y + 0.75, p.len - 0.2); g.add(lb);
    }
  }
  // estação polar
  { const y = height(POLAR.x, POLAR.z);
    const hut = new THREE.Mesh(new THREE.BoxGeometry(8, 3.4, 6), SM(0xc8442a)); hut.position.set(POLAR.x - 8, y + 1.7, POLAR.z - 6); hut.castShadow = true; scene.add(hut);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 6.6), SM(0xf4f8fc)); rf.position.set(POLAR.x - 8, y + 3.6, POLAR.z - 6); scene.add(rf);
    const ig = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), SM(0xeaf4fa, { flatShading: true })); ig.position.set(POLAR.x + 10, y - 0.1, POLAR.z - 4); ig.castShadow = true; scene.add(ig);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 5), SM(0x888888)); pole.position.set(POLAR.x, y + 3.5, POLAR.z - 12); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), SM(0xe8b030, { side: THREE.DoubleSide })); flag.position.set(POLAR.x + 1.15, y + 6.3, POLAR.z - 12); scene.add(flag);
    colliders.push({ x: POLAR.x - 8, z: POLAR.z - 6, r: 5 }, { x: POLAR.x + 10, z: POLAR.z - 4, r: 3.6 });
  }
  // boias luminosas da fossa abissal
  const buoyMat = SM(0xb060ff, { emissive: 0x9040ff, emissiveIntensity: 1.5 });
  const buoys = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const x = ABYSS.x + Math.cos(a) * (ABYSS.r - 20), z = ABYSS.z + Math.sin(a) * (ABYSS.r - 20); if (Math.hypot(x, z) > WORLD_R - 10) continue; const b = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.4, 8), SM(0x2a2a3a)); const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), buoyMat); top.position.y = 1.5; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 4), SM(0x444444)); st.position.y = 0.9; b.add(body, top, st); b.position.set(x, 0, z); scene.add(b); buoys.push(b); }

  // nuvens
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false, depthWrite: false });
  const clouds = [];
  const cg = merge([part(new THREE.IcosahedronGeometry(1, 1), '#ffffff', { s: [1.6, 0.7, 1] }), part(new THREE.IcosahedronGeometry(0.8, 1), '#ffffff', { p: [1.3, 0.1, 0.3], s: [1.3, 0.7, 1] }), part(new THREE.IcosahedronGeometry(0.7, 1), '#ffffff', { p: [-1.3, 0, -0.2], s: [1.4, 0.6, 1] }), part(new THREE.IcosahedronGeometry(0.6, 1), '#ffffff', { p: [0.3, 0.4, 0.2] })]);
  for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(cg, cloudMat); c.position.set((R() - 0.5) * 1900, 150 + R() * 110, (R() - 0.5) * 1900); const s = 22 + R() * 40; c.scale.set(s, s * 0.55, s); c.userData.v = 1.5 + R() * 2.5; c.renderOrder = -5; scene.add(c); clouds.push(c); }

  // gaivotas
  const gulls = [];
  const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.18, 0, 0, -0.18, 1.1, 0, -0.05]), 3)); wingG.computeVertexNormals();
  const gullM = new THREE.MeshBasicMaterial({ color: 0xf8f8f8, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); const l = new THREE.Mesh(wingG, gullM), r = new THREE.Mesh(wingG, gullM); r.scale.x = -1; g.add(l, r); g.userData = { l, r, a: R() * 6.28, rad: 14 + R() * 30, h: 12 + R() * 14, sp: 0.25 + R() * 0.3, ph: R() * 6 }; scene.add(g); gulls.push(g); }

  // chuva e neve
  const RN = 1400, rainPos = new Float32Array(RN * 6), rainSeed = [];
  for (let i = 0; i < RN; i++) rainSeed.push([(R() - 0.5) * 70, R() * 40, (R() - 0.5) * 70, 26 + R() * 12]);
  const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.4, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 4; scene.add(rain);
  const SN = 900, snowPos = new Float32Array(SN * 3), snowSeed = [];
  for (let i = 0; i < SN; i++) snowSeed.push([(R() - 0.5) * 80, R() * 36, (R() - 0.5) * 80, 1.5 + R() * 2, R() * 6]);
  const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowG, new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.85, depthWrite: false })); snow.frustumCulled = false; snow.visible = false; snow.renderOrder = 4; scene.add(snow);
  onProgress(1);

  // ---------- atualização por quadro ----------
  const wx = { ...WX.sol }; let flash = 0, nextFlash = 5;
  const cTop = new THREE.Color(), cHor = new THREE.Color(), cSun = new THREE.Color(), grey = new THREE.Color(), tmp = new THREE.Vector3();
  const state = { night: 0, onThunder: null };
  const white = new THREE.Color(1, 1, 1);
  function update(dt, t, frac, weather, focus, camera) {
    const target = WX[weather] || WX.sol;
    for (const k in wx) wx[k] += (target[k] - wx[k]) * Math.min(1, dt * 0.25);
    let i = 0; while (i < KEYS.length - 2 && frac > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = clamp((frac - a[0]) / (b[0] - a[0]), 0, 1);
    cTop.copy(a[1]).lerp(b[1], f); cHor.copy(a[2]).lerp(b[2], f); cSun.copy(a[3]).lerp(b[3], f);
    let sunInt = mixn(a[4], b[4], f), amb = mixn(a[5], b[5], f);
    const lum = cTop.r * 0.3 + cTop.g * 0.5 + cTop.b * 0.2 + 0.08;
    grey.setRGB(lum * 0.95, lum, lum * 1.05); cTop.lerp(grey, wx.grey);
    const lumH = (cHor.r + cHor.g + cHor.b) / 3; grey.setRGB(lumH * 0.9, lumH * 0.93, lumH * 0.98); cHor.lerp(grey, wx.grey);
    sunInt *= wx.dim; amb *= 0.55 + wx.dim * 0.45;
    // relâmpagos
    if (weather === 'tempestade') { nextFlash -= dt; if (nextFlash <= 0) { flash = 1; nextFlash = 4 + Math.random() * 10; state.onThunder?.(); } }
    flash = Math.max(0, flash - dt * 3.5);
    if (flash > 0) { cTop.addScalar(flash * 0.5); cHor.addScalar(flash * 0.6); amb += flash * 1.5; }
    const ang = (frac - 0.25) * Math.PI * 2;
    const el = Math.sin(ang);
    tmp.set(Math.cos(ang) * 0.85, el, 0.38).normalize();
    const night = sstep(0.12, -0.12, el);
    state.night = night;
    skyU.uSunDir.value.copy(tmp); skyU.uTop.value.copy(cTop); skyU.uHor.value.copy(cHor); skyU.uSunCol.value.copy(cSun);
    skyU.uStars.value = night * (1 - wx.grey); skyU.uSunVis.value = (1 - night) * (1 - wx.grey * 0.9);
    const ld = el >= 0 ? tmp : tmp.clone().multiplyScalar(-1);
    if (ld.y < 0.18) { ld.y = 0.18; ld.normalize(); }
    sun.position.copy(focus).addScaledVector(ld, 160); sun.target.position.copy(focus);
    sun.color.copy(cSun); sun.intensity = sunInt * sstep(0, 0.14, Math.abs(el)) + 0.12;
    hemi.intensity = amb * 1.25; hemi.color.copy(cTop).lerp(white, 0.55); hemi.groundColor.set(0x55684a).multiplyScalar(0.5 + amb * 0.5);
    const fogD = 0.00085 * wx.fog;
    scene.fog.color.copy(cHor); scene.fog.density = fogD;
    waterU.uTime.value = t; waterU.uFog.value.copy(cHor); waterU.uFogD.value = fogD;
    waterU.uSunCol.value.copy(cSun).multiplyScalar(sunInt * 0.5 * (el >= 0 ? 1 : 0.35));
    const dl = clamp(amb, 0.3, 1);
    waterU.uDeep.value.set('#0b3a5e').multiplyScalar(dl * dl); waterU.uShallow.value.set('#35c5c0').multiplyScalar(dl);
    sky.position.copy(camera.position);
    water.position.x = camera.position.x; water.position.z = camera.position.z;
    cloudMat.color.copy(cHor).lerp(white, 0.5 * (1 - wx.grey * 0.6)).multiplyScalar(0.55 + amb * 0.5);
    cloudMat.opacity = 0.55 + wx.grey * 0.4;
    for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 1000) c.position.x = -1000; }
    lampMat.emissiveIntensity = night * 2.2; winMat.emissiveIntensity = night * 0.9; plazaLight.intensity = night * 260;
    beamMat.opacity = night * 0.1; beam.rotation.y = t * 0.6;
    for (const b of buoys) { b.position.y = waveY(b.position.x, b.position.z, t) - 0.2; b.rotation.z = Math.sin(t + b.position.x) * 0.08; }
    for (const g of gulls) { const u = g.userData; u.a += u.sp * dt; const cx = focus.x * 0.6 + TOWN.x * 0.4, cz = focus.z * 0.6 + (TOWN.z + 40) * 0.4; g.position.set(cx + Math.cos(u.a) * u.rad, u.h + Math.sin(t * 0.4 + u.ph) * 2, cz + Math.sin(u.a) * u.rad); g.rotation.y = -u.a; const fl = Math.sin(t * 5 + u.ph) * 0.5; u.l.rotation.z = fl; u.r.rotation.z = -fl; }
    // chuva
    rain.visible = wx.rain > 0.03;
    if (rain.visible) {
      rain.material.opacity = 0.3 + wx.rain * 0.45;
      const n = Math.floor(RN * clamp(wx.rain * 1.2, 0, 1)); rainG.setDrawRange(0, n * 2);
      for (let k = 0; k < n; k++) { const s = rainSeed[k]; s[1] -= s[3] * dt; if (s[1] < -2) s[1] += 40; const x = camera.position.x + s[0], y = camera.position.y - 12 + s[1], z = camera.position.z + s[2]; const o = k * 6; rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z; rainPos[o + 3] = x + 0.25; rainPos[o + 4] = y + 1.1; rainPos[o + 5] = z; }
      rainG.attributes.position.needsUpdate = true;
    }
    snow.visible = camera.position.z < GELO_Z + 60;
    if (snow.visible) {
      for (let k = 0; k < SN; k++) { const s = snowSeed[k]; s[1] -= s[3] * dt; if (s[1] < -4) s[1] += 36; const o = k * 3; snowPos[o] = camera.position.x + s[0] + Math.sin(t + s[4]) * 1.5; snowPos[o + 1] = camera.position.y - 10 + s[1]; snowPos[o + 2] = camera.position.z + s[2] + Math.cos(t * 0.7 + s[4]) * 1.5; }
      snowG.attributes.position.needsUpdate = true;
    }
    for (const n of npcs) n.animate(0, dt, t);
  }
  return { scene, update, colliders, state, icebergs, wx };
}
