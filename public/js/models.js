// Modelos procedurais: peixes (20 formas), pescador, varas, barcos, boia.
import * as THREE from 'three';
import { BY_ID, FISH_BY_ID, RARITIES, SHIRT_COLORS, HAT_STYLES, SKIN_TONES, fishMeters, fmtWeight } from '/shared/data.js';
import { noise } from '/shared/world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ======================= PEIXES =======================
const SHAPES = {
  padrao:   { h: 0.30, w: 0.15 },
  alto:     { h: 0.56, w: 0.11, dors: 1.1 },
  longo:    { h: 0.075, w: 0.055, long: true },
  longo2:   { h: 0.17, w: 0.13, long: true },
  bagre:    { h: 0.2, w: 0.23, whisk: true, flatHead: true },
  baiacu:   { h: 0.5, w: 0.48, tail: 0.5 },
  gordo:    { h: 0.42, w: 0.25 },
  torpedo:  { h: 0.27, w: 0.2, cres: true },
  torpedo2: { h: 0.15, w: 0.12, cres: true },
  chato:    { h: 0.07, w: 0.78, flat: true },
  tubarao:  { h: 0.2, w: 0.18, shark: true },
  leao:     { h: 0.34, w: 0.17, spines: true },
  voador:   { h: 0.18, w: 0.13, wings: true, cres: true },
  mahi:     { h: 0.3, w: 0.11, blunt: true, longDors: true, cres: true },
  vela:     { h: 0.17, w: 0.1, bill: 0.3, sail: 1.0, cres: true },
  vela2:    { h: 0.2, w: 0.13, bill: 0.28, sail: 0.45, cres: true },
  bico:     { h: 0.2, w: 0.13, bill: 0.42, sail: 0.4, cres: true },
  esturjao: { h: 0.14, w: 0.13, shark: true, bill: 0.1 },
  lanterna: { h: 0.52, w: 0.42, lure: true, tail: 0.6 },
  duende:   { h: 0.17, w: 0.14, shark: true, bill: 0.2 },
};

function finMesh(pts, mat) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(s), mat);
}

export function buildFish(f) {
  const S = SHAPES[f.shape] || SHAPES.padrao;
  const g = new THREE.Group();
  const cBack = new THREE.Color(f.colors[0]), cBelly = new THREE.Color(f.colors[1]), cAcc = new THREE.Color(f.colors[2]);
  const H = S.h, W = S.w;
  const rad = (u) => {
    if (S.long) return u > 0.9 ? Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2)) : mix(0.35, 1, sstep(0, 0.5, u));
    const back = mix(S.flat ? 0.04 : 0.17, 1, Math.pow(sstep(0, 0.62, u), 0.85));
    if (u <= 0.62) return back;
    const k = (u - 0.62) / 0.38;
    return Math.sqrt(Math.max(0, 1 - Math.pow(k, S.blunt ? 4 : S.shark ? 1.6 : 2.2)));
  };
  const geo = new THREE.SphereGeometry(0.5, 28, 16);
  geo.rotateZ(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y0 = pos.getY(i), z0 = pos.getZ(i);
    const u = x + 0.5;
    const ang = Math.atan2(z0, y0);
    const r = rad(u);
    let y = Math.cos(ang) * r * H * 0.5, z = Math.sin(ang) * r * W * 0.5;
    if (S.flatHead && u > 0.6) y *= mix(1, 0.6, sstep(0.6, 0.9, u));
    if (!S.flat && y < 0) y *= 0.9;
    if (S.long) { y += Math.sin(u * 8.5) * 0.028 * (1 - u * 0.6); z += Math.cos(u * 8.5) * 0.02 * (1 - u); } // corpo serpenteante
    pos.setXYZ(i, x, y, z);
    const yn = Math.cos(ang);
    c.copy(cBelly).lerp(cBack, S.flat ? (yn > 0 ? 1 : 0) : sstep(-0.35, 0.45, yn));
    const p = f.pattern;
    if (p === 'listras' && yn > -0.45 && Math.sin(u * 34) > 0.35 && u < 0.85) c.lerp(cAcc, 0.85);
    else if (p === 'pintas' && yn > -0.3 && noise(u * 26 + f.id, ang * 4.2 + 9) > 0.68) c.lerp(cAcc, 0.85);
    else if (p === 'faixa' && Math.abs(yn - 0.05) < 0.16 && u < 0.85) c.lerp(cAcc, 0.8);
    else if (p === 'linha' && Math.abs(yn) < 0.07 && u < 0.88) c.lerp(cAcc, 0.9);
    else if (p === 'cauda' && u < 0.2) c.lerp(cAcc, sstep(0.2, 0.08, u));
    else if (p === 'luz' && yn < -0.1 && yn > -0.5 && Math.sin(u * 50) > 0.75) c.copy(cAcc);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.28, emissive: f.pattern === 'luz' ? cAcc : 0x000000, emissiveIntensity: f.pattern === 'luz' ? 0.25 : 0 }));
  g.add(body);

  const finCol = (f.pattern === 'cauda' || f.pattern === 'crista') ? cAcc.clone() : cBack.clone().multiplyScalar(0.72);
  const fm = new THREE.MeshStandardMaterial({ color: finCol, side: THREE.DoubleSide, roughness: 0.6, transparent: true, opacity: 0.93 });
  const top = H * 0.5;
  // cauda
  let tail;
  if (S.flat) tail = finMesh([[0.02, 0.012], [-0.42, 0], [0.02, -0.012]], fm);
  else if (S.shark) tail = finMesh([[0.03, 0.02], [-0.24, H * 0.95], [-0.1, 0.01], [-0.15, -H * 0.5], [0.03, -0.03]], fm);
  else if (S.cres) tail = finMesh([[0.03, 0.02], [-0.17, H * 0.72], [-0.055, 0], [-0.17, -H * 0.72], [0.03, -0.02]], fm);
  else if (S.long) tail = finMesh([[0.05, H * 0.5], [-0.07, 0], [0.05, -H * 0.5]], fm);
  else { const th = H * 0.52 * (S.tail || 1); tail = finMesh([[0.04, H * 0.08], [-0.2, th], [-0.13, 0], [-0.2, -th], [0.04, -H * 0.08]], fm); }
  tail.position.x = -0.5;
  g.add(tail);
  // dorsal
  if (S.sail) g.add(finMesh([[0.3, top * 0.6], [0.22, top + S.sail * 0.34], [0, top + S.sail * 0.38], [-0.2, top + S.sail * 0.24], [-0.3, top * 0.5]], fm));
  else if (S.long || S.longDors) g.add(finMesh([[0.34, top * 0.8], [0.2, top + H * 0.38], [-0.38, top * 0.5 + H * 0.22], [-0.44, top * 0.3]], fm));
  else if (S.shark) g.add(finMesh([[0.12, top * 0.85], [-0.04, top + H * 0.75], [-0.1, top * 0.8]], fm));
  else if (S.spines) { for (let i = 0; i < 9; i++) { const sp = finMesh([[0.015, 0], [0, H * 0.75], [-0.015, 0]], i % 2 ? fm : new THREE.MeshStandardMaterial({ color: cAcc, side: THREE.DoubleSide })); sp.position.set(0.25 - i * 0.06, top * 0.8, 0); sp.rotation.z = (i - 3) * 0.12; g.add(sp); } }
  else if (!S.flat) g.add(finMesh([[0.14, top * 0.9], [-0.02, top + H * 0.42 * (S.dors || 1)], [-0.24, top * 0.75]], fm));
  // anal
  if (!S.flat && !S.long) g.add(finMesh([[-0.1, -top * 0.75], [-0.2, -top - H * 0.25], [-0.3, -top * 0.5]], fm));
  // peitorais
  if (!S.flat) {
    const ps = S.wings ? 0.42 : S.shark ? 0.2 : S.spines ? 0.26 : 0.1;
    for (const sd of [-1, 1]) {
      const pf = finMesh([[0, 0], [-ps * 0.5, -ps * 0.25], [-ps, -ps * 0.1], [-ps * 0.55, ps * 0.2]], fm);
      pf.position.set(0.2, -H * 0.12, sd * W * 0.42);
      pf.rotation.x = sd * (S.wings ? 1.35 : S.shark ? 1.2 : 0.7);
      g.add(pf);
    }
  }
  // olhos
  const er = clamp(H * 0.085, 0.012, 0.03);
  const eyeW = new THREE.MeshStandardMaterial({ color: 0xf4f4e8, roughness: 0.2 }), eyeB = new THREE.MeshBasicMaterial({ color: 0x050505 });
  for (const sd of [-1, 1]) {
    const ex = S.flat ? 0.3 : 0.37;
    const e = new THREE.Mesh(new THREE.SphereGeometry(er, 10, 8), eyeW);
    if (S.flat) e.position.set(ex, H * 0.45, sd * 0.07);
    else e.position.set(ex, H * 0.13 * (S.flatHead ? 0.8 : 1), sd * (W * 0.5 * rad(ex + 0.5) * 0.9));
    const pu = new THREE.Mesh(new THREE.SphereGeometry(er * 0.55, 8, 6), eyeB);
    pu.position.copy(e.position); if (S.flat) pu.position.y += er * 0.6; else pu.position.z += sd * er * 0.6; pu.position.x += er * 0.2;
    g.add(e, pu);
  }
  if (S.bill) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(S.shark ? 0.035 : 0.016, S.bill, 8), new THREE.MeshStandardMaterial({ color: cBack, roughness: 0.4 }));
    b.rotation.z = -Math.PI / 2; b.position.set(0.47 + S.bill / 2, S.shark ? H * 0.1 : 0.01, 0);
    if (S.shark) b.scale.z = 2.2;
    g.add(b);
  }
  if (S.whisk) {
    const wm = new THREE.MeshStandardMaterial({ color: cBack.clone().multiplyScalar(0.6) });
    for (const sd of [-1, 1]) for (const k of [0, 1]) {
      const wk = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.22 - k * 0.08, 4), wm);
      wk.position.set(0.44, -0.03 - k * 0.02, sd * (0.08 + k * 0.02)); wk.rotation.set(sd * (1.0 + k * 0.3), 0, -0.9);
      g.add(wk);
    }
  }
  if (S.lure) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 5), new THREE.MeshStandardMaterial({ color: cBack }));
    st.position.set(0.36, H * 0.5 + 0.08, 0); st.rotation.z = -0.9; g.add(st);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: cAcc, emissive: cAcc, emissiveIntensity: 2 }));
    bulb.position.set(0.49, H * 0.5 + 0.17, 0); g.add(bulb);
  }
  g.userData.tail = tail;
  return g;
}

// miniaturas (renderizadas uma vez e guardadas)
let thumbR = null, thumbScene, thumbCam;
const thumbCache = new Map();
export function fishThumb(f) {
  if (thumbCache.has(f.id)) return thumbCache.get(f.id);
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    thumbR.setSize(320, 200);
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x4a6a8a, 1.5));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1, 2, 3); thumbScene.add(d);
    thumbCam = new THREE.OrthographicCamera(-0.8, 0.8, 0.5, -0.5, 0.1, 10);
    thumbCam.position.set(0, 0, 4);
  }
  const m = buildFish(f);
  const S = SHAPES[f.shape] || SHAPES.padrao;
  if (S.flat) m.rotation.set(1.05, -0.3, 0.12); // raias e linguados: vistos de cima
  else m.rotation.set(0.12, -0.38, 0);
  thumbScene.add(m);
  const box = new THREE.Box3().setFromObject(m);
  const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2;
  const half = Math.max((box.max.x - box.min.x) / 2 * 1.08, (box.max.y - box.min.y) / 2 * 1.6 * 1.12);
  thumbCam.left = cx - half; thumbCam.right = cx + half; thumbCam.top = cy + half / 1.6; thumbCam.bottom = cy - half / 1.6;
  thumbCam.updateProjectionMatrix();
  thumbR.render(thumbScene, thumbCam);
  const url = thumbR.domElement.toDataURL('image/png');
  thumbScene.remove(m);
  m.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  thumbCache.set(f.id, url);
  return url;
}

// ======================= VARA =======================
function buildRod(rodId) {
  const def = BY_ID.rod[rodId] || BY_ID.rod.bambu;
  const root = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9 }));
  handle.rotation.x = Math.PI / 2; handle.position.z = 0.1; root.add(handle);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0x8a8a92, metalness: 0.8, roughness: 0.3 }));
  reel.rotation.z = Math.PI / 2; reel.position.set(0, -0.08, 0.22); root.add(reel);
  const mat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.5, metalness: 0.2 });
  const segs = [];
  let parent = root, z = 0.35;
  const N = 6, L = 0.42 + def.cast * 0.0022;
  for (let i = 0; i < N; i++) {
    const sg = new THREE.Group(); sg.position.z = z; parent.add(sg);
    const r0 = 0.024 * (1 - i / N) + 0.005, r1 = 0.024 * (1 - (i + 1) / N) + 0.005;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 6), mat);
    m.rotation.x = Math.PI / 2; m.position.z = L / 2; m.castShadow = true; sg.add(m);
    segs.push(sg); parent = sg; z = L;
  }
  const tip = new THREE.Object3D(); tip.position.z = L; parent.add(tip);
  return { root, segs, tip };
}

// ======================= PESCADOR =======================
function nameSprite(name, level) {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 80;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.9, 0.6, 1); sp.renderOrder = 10;
  sp.userData.draw = (n, lv) => {
    const x = cv.getContext('2d'); x.clearRect(0, 0, 384, 80);
    x.font = '600 34px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = `${n}`; const lvt = ` ${lv}`;
    const w1 = x.measureText(txt).width; x.font = '700 24px system-ui'; const w2 = x.measureText(lvt).width + 22;
    const tw = w1 + w2 + 34, x0 = 192 - tw / 2;
    x.fillStyle = 'rgba(8,20,34,.72)'; x.beginPath(); x.roundRect(x0, 14, tw, 52, 26); x.fill();
    x.fillStyle = '#e9b949'; x.beginPath(); x.roundRect(x0 + 6, 20, w2, 40, 20); x.fill();
    x.fillStyle = '#1a1206'; x.textAlign = 'center'; x.fillText(String(lv), x0 + 6 + w2 / 2, 41);
    x.font = '600 34px system-ui, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(txt, x0 + w2 + 16, 41);
    tex.needsUpdate = true;
  };
  sp.userData.draw(name, level);
  return sp;
}

// etiqueta do peixe na mão: nome, peso e raridade
function fishLabel(f, w) {
  const r = RARITIES[f.rarity], cv = document.createElement('canvas'); cv.width = 512; cv.height = 112;
  const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'italic 700 40px Georgia, serif';
  const t1 = `${f.name} · ${fmtWeight(w)}`, tw = Math.min(496, Math.max(x.measureText(t1).width, 180) + 44);
  x.fillStyle = 'rgba(8,20,34,.82)'; x.beginPath(); x.roundRect(256 - tw / 2, 4, tw, 104, 18); x.fill();
  x.strokeStyle = r.color; x.lineWidth = 4; x.beginPath(); x.roundRect(256 - tw / 2, 4, tw, 104, 18); x.stroke();
  x.fillStyle = '#ffffff'; x.fillText(t1, 256, 40, 470);
  x.font = '700 24px system-ui, sans-serif'; x.fillStyle = r.color; x.fillText(r.name.toUpperCase(), 256, 82);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(3.3, 0.72, 1); sp.center.set(0.5, 0); sp.renderOrder = 11;
  return sp;
}

// balão de fala (canvas -> sprite). O texto é desenhado, nunca interpretado como HTML.
function speechSprite(text) {
  const W = 512, pad = 22, lh = 40, cv = document.createElement('canvas'), x = cv.getContext('2d');
  x.font = '500 30px system-ui, sans-serif';
  const words = String(text).slice(0, 110).split(' '), lines = []; let cur = '';
  for (let w of words) {
    while (x.measureText(w).width > W - pad * 2) { let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > W - pad * 2) n--; if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, n)); w = w.slice(n); }
    const t = cur ? cur + ' ' + w : w;
    if (x.measureText(t).width > W - pad * 2) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, -1) + '…'; }
  const tw = Math.max(60, ...lines.map((l) => x.measureText(l).width)), bw = tw + pad * 2, bh = lines.length * lh + 26, tail = 18;
  cv.width = Math.ceil(bw + 8); cv.height = Math.ceil(bh + tail + 8);
  x.font = '500 30px system-ui, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  x.fillStyle = 'rgba(250,246,232,.97)'; x.strokeStyle = 'rgba(10,24,38,.9)'; x.lineWidth = 4; x.lineJoin = 'round';
  x.beginPath(); x.roundRect(4, 4, bw, bh, 18); x.fill(); x.stroke();
  const cx = cv.width / 2;
  x.beginPath(); x.moveTo(cx - 13, bh + 2); x.lineTo(cx, bh + tail + 2); x.lineTo(cx + 13, bh + 2); x.closePath(); x.fill();
  x.beginPath(); x.moveTo(cx - 13, bh + 4); x.lineTo(cx, bh + tail + 2); x.lineTo(cx + 13, bh + 4); x.stroke();
  x.fillStyle = 'rgba(250,246,232,1)'; x.fillRect(cx - 11, bh - 2, 22, 7);
  x.fillStyle = '#12202e'; lines.forEach((l, i) => x.fillText(l, cx, 4 + 13 + lh / 2 + i * lh));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  const k = 0.0068; sp.scale.set(cv.width * k, cv.height * k, 1); sp.center.set(0.5, 0); sp.renderOrder = 12;
  return sp;
}

export function buildAvatar({ name, level = 1, look = {}, rod = 'bambu', tag = true }) {
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const mShirt = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const mSkin = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const mPants = new THREE.MeshStandardMaterial({ color: 0x34506e, roughness: 0.9 });
  const mBoot = new THREE.MeshStandardMaterial({ color: 0x3a3a2a, roughness: 0.9 });
  const sh = (m) => { m.castShadow = true; return m; };
  const torso = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.42, 4, 10), mShirt)); torso.position.y = 1.18; torso.scale.z = 0.72; body.add(torso);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.3, 0.44, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 1, side: THREE.DoubleSide })); vest.position.y = 1.16; vest.scale.z = 0.74; body.add(vest);
  const head = sh(new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), mSkin)); head.position.y = 1.78; body.add(head);
  const eyes = [];
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(sx * 0.075, 1.81, 0.19); body.add(e); eyes.push(e); }
  const hat = new THREE.Group(); hat.position.y = 1.9; body.add(hat);
  const legs = [], arms = [];
  for (const sx of [-1, 1]) {
    const lg = new THREE.Group(); lg.position.set(sx * 0.14, 0.82, 0); body.add(lg);
    const l = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.5, 3, 8), mPants)); l.position.y = -0.36; lg.add(l);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.34), mBoot); b.position.set(0, -0.74, 0.05); lg.add(b);
    legs.push(lg);
    const ag = new THREE.Group(); ag.position.set(sx * 0.36, 1.46, 0); body.add(ag);
    const a = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 3, 8), mShirt)); a.position.y = -0.26; ag.add(a);
    const hnd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mSkin); hnd.position.y = -0.56; ag.add(hnd);
    arms.push(ag);
  }
  const rodPivot = new THREE.Group(); rodPivot.position.set(0.2, 1.02, 0.42); body.add(rodPivot);
  let rodObj = null, rodId = null;
  const sprite = tag ? nameSprite(name, level) : null;
  if (sprite) { sprite.position.y = 2.5; group.add(sprite); }

  const api = {
    group, body, sprite, name, level, pitch: -1.25, bend: 0, walkT: 0,
    get tip() { return rodObj.tip; },
    setRod(id) {
      if (id === rodId) return; rodId = id;
      if (rodObj) rodPivot.remove(rodObj.root);
      rodObj = buildRod(id); rodPivot.add(rodObj.root);
    },
    setLook(lk) {
      mShirt.color.set(SHIRT_COLORS[lk.shirt ?? 5] || SHIRT_COLORS[5]);
      mSkin.color.set(SKIN_TONES[lk.skin ?? 1] || SKIN_TONES[1]);
      hat.clear();
      const style = HAT_STYLES[lk.hat ?? 0];
      if (style === 'palha') {
        const m = new THREE.MeshStandardMaterial({ color: 0xd8b860, roughness: 1 });
        const brim = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 16), m)); hat.add(brim);
        const topc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.17, 12), m); topc.position.y = 0.09; hat.add(topc);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x7a2a1a })); band.position.y = 0.04; hat.add(band);
      } else if (style === 'bone') {
        const m = new THREE.MeshStandardMaterial({ color: mShirt.color.clone().multiplyScalar(0.7), roughness: 0.9 });
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); cap.position.y = -0.1; hat.add(cap);
        const vis = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.2), m); vis.position.set(0, -0.06, 0.26); hat.add(vis);
      } else if (style === 'gorro') {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.228, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 1 })); cap.position.y = -0.1; hat.add(cap);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 })); pom.position.y = 0.14; hat.add(pom);
      } else {
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.222, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 1 })); hair.position.y = -0.11; hat.add(hair);
      }
    },
    setTag(n, lv) { api.name = n; api.level = lv; if (sprite) sprite.userData.draw(n, lv); },
    // primeira pessoa: esconde a cabeça e o chapéu para não tapar a visão (o corpo, a vara e o peixe continuam visíveis)
    setFirstPerson(b) { head.visible = hat.visible = !b; for (const e of eyes) e.visible = !b; },
    held: null, heldObj: null, heldLabel: null, labelY: 0, noRod: false,
    // guarda a vara (mãos vazias)
    setNoRod(b) { api.noRod = !!b; rodPivot.visible = !api.held && !api.noRod; },
    // segura um peixe ({id, w}) no lugar da vara; null devolve a vara. O tamanho do modelo é o tamanho real do exemplar.
    setHeld(info) {
      if (api.heldObj) { body.remove(api.heldObj); api.heldObj.traverse((o) => o.geometry?.dispose()); api.heldObj = null; }
      if (api.heldLabel) { group.remove(api.heldLabel); api.heldLabel.material.map.dispose(); api.heldLabel.material.dispose(); api.heldLabel = null; }
      const f = info && FISH_BY_ID[info.id];
      api.held = f ? { id: info.id, w: info.w } : null;
      rodPivot.visible = !f && !api.noRod;
      if (sprite) sprite.position.y = 2.5;
      if (!f) { for (const a of arms) a.rotation.set(0, 0, 0); return; }
      const len = fishMeters(f, info.w), sh = SHAPES[f.shape] || SHAPES.padrao;
      const m = buildFish(f); m.scale.setScalar(len);
      // as mãos pegam o peixe por baixo, na altura do peito: juntas para peixe pequeno, afastadas para os grandes
      const grip = clamp(len * 0.3, 0.045, 0.5), HY = 1.3, dx = 0.36 - grip, dy = 1.46 - HY;
      const hz = Math.sqrt(Math.max(0.02, 0.56 * 0.56 - dx * dx - dy * dy));
      const down = new THREE.Vector3(0, -1, 0);
      arms.forEach((a, i) => a.quaternion.setFromUnitVectors(down, new THREE.Vector3((i ? 1 : -1) * -dx, -dy, hz).normalize()));
      api.heldPose = arms.map((a) => a.quaternion.clone());
      api.heldY = HY + 0.07 + sh.h * len * 0.42;
      m.position.set(0, api.heldY, hz + Math.max(0, sh.w * len * 0.5 - 0.12));
      m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      body.add(m); api.heldObj = m;
      api.labelY = Math.max(2.92, api.heldY + sh.h * len * 0.5 + (sh.sail || 0) * len * 0.4 + 0.3);
      api.heldLabel = fishLabel(f, info.w); api.heldLabel.position.y = api.labelY; group.add(api.heldLabel);
      const big = len > 0.9; // peixe grande cobre a plaquinha: nome sobe para cima da etiqueta
      if (big) api.labelY = Math.max(api.labelY, 3.0);
      api.heldLabel.position.y = api.labelY;
      if (sprite) sprite.position.y = big ? api.labelY + 0.8 : 2.5;
    },
    bubble: null,
    say(text) {
      api.hush();
      const sp = speechSprite(text); sp.position.y = api.held ? Math.max(api.labelY + 0.78, 2.85) + (sprite && sprite.position.y > 2.6 ? 0.7 : 0) : 2.85; group.add(sp);
      api.bubble = { sp, until: performance.now() + clamp(2500 + String(text).length * 70, 3500, 9000) };
    },
    hush() { if (api.bubble) { group.remove(api.bubble.sp); api.bubble.sp.material.map.dispose(); api.bubble.sp.material.dispose(); api.bubble = null; } },
    // anim: 0 parado, 1 andando, 2 carregando, 3 arremesso, 4 esperando, 5 briga, 6 pilotando
    animate(anim, dt, t, extra = {}) {
      if (api.bubble) { const left = api.bubble.until - performance.now(); if (left <= 0) api.hush(); else api.bubble.sp.material.opacity = Math.min(1, left / 400); }
      let tp = -1.25, tb = 0;
      const moving = anim === 1;
      if (moving) api.walkT += dt * (extra.run ? 13 : 9);
      const sw = moving ? Math.sin(api.walkT) * 0.7 : 0;
      legs[0].rotation.x += (sw - legs[0].rotation.x) * Math.min(1, dt * 14);
      legs[1].rotation.x += (-sw - legs[1].rotation.x) * Math.min(1, dt * 14);
      body.position.y = moving ? Math.abs(Math.sin(api.walkT)) * 0.05 : 0;
      let la = moving ? -sw * 0.8 : 0, ra = -0.75;
      if (anim === 2) { tp = -1.5 - (extra.power || 0) * 1.0; ra = -1.6 - (extra.power || 0) * 0.9; la = -0.3; }
      else if (anim === 3) { tp = -0.35; ra = -1.0; }
      else if (anim === 4) { tp = -0.62 + Math.sin(t * 1.3) * 0.02 + (extra.bite ? Math.sin(t * 40) * 0.07 - 0.12 : 0); ra = -0.95; la = -0.7; }
      else if (anim === 5) { tp = -1.05 - (extra.tension || 0) * 0.35; tb = 0.06 + (extra.tension || 0) * 0.2; ra = -1.25; la = -1.15; body.rotation.x = -0.08 - (extra.tension || 0) * 0.12; }
      else if (anim === 6) { tp = -1.5; ra = -0.6; la = -0.6; }
      if (anim !== 5) body.rotation.x += (0 - body.rotation.x) * Math.min(1, dt * 8);
      const k = Math.min(1, dt * (anim === 3 ? 16 : 9));
      api.pitch += (tp - api.pitch) * k; api.bend += (tb - api.bend) * k;
      rodPivot.rotation.x = api.pitch;
      rodPivot.rotation.y = anim === 5 ? (extra.side || 0) * 0.5 : 0;
      for (let i = 0; i < rodObj.segs.length; i++) rodObj.segs[i].rotation.x = api.bend * (0.4 + i * 0.25);
      arms[1].rotation.x += (ra - arms[1].rotation.x) * k; arms[1].rotation.z = 0.25;
      arms[0].rotation.x += (la - arms[0].rotation.x) * k; arms[0].rotation.z = anim >= 4 ? -0.3 : 0;
      if (api.noRod && !api.held) { arms[1].rotation.x = moving ? sw * 0.8 : arms[1].rotation.x * 0.8; arms[1].rotation.z = 0; }
      if (api.held) { // braços estendidos segurando o peixe, que ainda se debate um pouco
        arms[0].quaternion.copy(api.heldPose[0]); arms[1].quaternion.copy(api.heldPose[1]);
        api.heldObj.rotation.z = Math.sin(t * 2.3) * 0.05;
        if (api.heldObj.userData.tail) api.heldObj.userData.tail.rotation.y = Math.sin(t * 9) * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7));
      }
    },
  };
  api.setRod(rod); api.setLook(look);
  return api;
}

// ======================= BARCOS =======================
function hullGeo(len, wid, dep) {
  const g = new THREE.BoxGeometry(wid, dep, len, 4, 2, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i); const z = p.getZ(i);
    const zf = z / (len / 2);
    const taper = zf > 0 ? 1 - Math.pow(zf, 2.2) * 0.96 : 1 - Math.pow(-zf, 3) * 0.18;
    x *= taper;
    if (y < -dep * 0.2) { x *= 0.55; if (zf > 0.3) y += Math.pow(zf - 0.3, 2) * dep * 1.1; if (zf < -0.7) y += (-zf - 0.7) * dep * 0.6; }
    if (y > 0 && zf > 0) y += zf * zf * dep * 0.22;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
export function buildBoat(def) {
  const g = new THREE.Group();
  const { len: L, wid: W, style } = def;
  const dep = Math.max(0.55, W * 0.36);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const hullM = M(def.color), wood = M(0x9a7248), dark = M(0x1c2630, { roughness: 0.3, metalness: 0.4 }), white = M(0xf4f4f0);
  const addHull = (x, w) => { const h = new THREE.Mesh(hullGeo(L, w, dep), hullM); h.position.set(x, dep * 0.12, 0); h.castShadow = true; g.add(h); const keel = new THREE.Mesh(hullGeo(L * 0.985, w * 1.03, dep * 0.3), M(style === 'canoa' ? 0x5a3a1a : 0x8a2a22)); keel.position.set(x, -dep * 0.22, 0); g.add(keel); };
  let deckY = dep * 0.45, seatZ = -L * 0.12;
  if (style === 'catamara') { addHull(-W * 0.36, W * 0.24); addHull(W * 0.36, W * 0.24); box(W * 0.95, 0.14, L * 0.62, white, 0, dep * 0.66, -L * 0.1); deckY = dep * 0.66 + 0.07; }
  else { addHull(0, W); box(W * 0.74, 0.06, L * 0.72, style === 'canoa' ? M(0x6a4a2a) : wood, 0, deckY - 0.03, -L * 0.08); }
  if (style === 'canoa') {
    box(W * 0.8, 0.05, 0.22, wood, 0, deckY + 0.14, L * 0.16); box(W * 0.8, 0.05, 0.22, wood, 0, deckY + 0.14, -L * 0.24);
    const pad = box(0.05, 0.05, 1.8, wood, W * 0.42, deckY + 0.24, 0); pad.rotation.x = 0.2; box(0.2, 0.03, 0.4, wood, W * 0.42, deckY + 0.07, 0.95);
    seatZ = -L * 0.05;
  } else if (style === 'bote') {
    box(W * 0.8, 0.07, 0.3, white, 0, deckY + 0.2, L * 0.1);
    box(0.34, 0.5, 0.36, dark, 0, deckY + 0.3, -L * 0.5); box(0.1, 0.6, 0.12, dark, 0, deckY - 0.2, -L * 0.53);
    seatZ = -L * 0.18;
  } else if (style === 'lancha') {
    box(W * 0.7, 0.5, 0.9, white, 0, deckY + 0.25, L * 0.08);
    const ws = box(W * 0.72, 0.45, 0.06, M(0x88bbdd, { transparent: true, opacity: 0.5 }), 0, deckY + 0.7, L * 0.14); ws.rotation.x = -0.4;
    box(W * 0.9, 0.08, L * 0.5, M(0x1d5fa8), 0, dep * 0.5, L * 0.02).scale.x = 1.02;
    box(0.4, 0.6, 0.44, dark, 0, deckY + 0.3, -L * 0.5);
    seatZ = -L * 0.2;
  } else if (style === 'traineira') {
    box(W * 0.6, 1.7, L * 0.26, white, 0, deckY + 0.85, L * 0.14); box(W * 0.62, 0.4, L * 0.2, dark, 0, deckY + 1.3, L * 0.15);
    box(W * 0.68, 0.1, L * 0.3, M(0xc8442a), 0, deckY + 1.75, L * 0.14);
    box(0.12, 3.6, 0.12, wood, 0, deckY + 1.8, -L * 0.06); const boom = box(0.08, 0.08, L * 0.36, wood, 0, deckY + 2.5, -L * 0.22); boom.rotation.x = 0.35;
    for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M(0xf07a1a)); b.position.set(sx * W * 0.5, deckY + 0.1, -L * 0.2); g.add(b); }
    box(W * 0.84, 0.5, 0.1, hullM, 0, deckY + 0.25, -L * 0.47);
    seatZ = -L * 0.3;
  } else if (style === 'catamara') {
    box(W * 0.56, 1.1, L * 0.3, white, 0, deckY + 0.6, L * 0.02); box(W * 0.58, 0.36, L * 0.24, dark, 0, deckY + 0.78, L * 0.03);
    box(W * 0.7, 0.08, L * 0.36, M(0xe8a020), 0, deckY + 1.2, L * 0.02);
    box(0.1, 2.4, 0.1, white, 0, deckY + 2.3, L * 0.02);
    seatZ = -L * 0.3;
  } else if (style === 'iate') {
    box(W * 0.74, 1.3, L * 0.46, white, 0, deckY + 0.65, L * 0.02); box(W * 0.76, 0.4, L * 0.4, dark, 0, deckY + 0.8, L * 0.03);
    box(W * 0.6, 1.0, L * 0.24, white, 0, deckY + 1.8, -L * 0.02); box(W * 0.62, 0.34, L * 0.2, dark, 0, deckY + 1.95, -L * 0.01);
    box(W * 0.66, 0.07, L * 0.3, M(0x1c3c6a), 0, deckY + 2.34, -L * 0.02);
    box(0.08, 1.2, 0.08, white, 0, deckY + 2.9, -L * 0.06); box(0.7, 0.08, 0.16, white, 0, deckY + 3.3, -L * 0.06);
    box(W * 0.92, 0.1, L * 0.56, M(0xd8b040), 0, dep * 0.52, 0);
    seatZ = -L * 0.36;
  }
  g.userData = { deckY, seatZ, len: L };
  return g;
}

export function buildBobber() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe83a2a, roughness: 0.3 }));
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.3 }));
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0xf0d020, emissive: 0xf0d020, emissiveIntensity: 0.5 }));
  a.position.y = 0.2; g.add(t, b, a);
  return g;
}

// linha de pesca com barriga
export function makeLine(color = 0xeaf4ff) {
  const N = 14;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  line.frustumCulled = false; line.renderOrder = 4;
  line.userData.set = (a, b, sag) => {
    const p = geo.attributes.position;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      p.setXYZ(i, mix(a.x, b.x, t), mix(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, mix(a.z, b.z, t));
    }
    p.needsUpdate = true;
  };
  return line;
}
