// Geografia determinística do mundo, usada pelo cliente (render/colisão) e pelo servidor (validação).

export const WORLD_R = 1500;
export const LAKE = { x: -50, z: -50, r: 62 };
export const RIVER = [[-5, -48], [60, -72], [125, -50], [185, -12], [240, 28], [285, 45]];
export const MANGUE = { x: 285, z: 45, r: 78 };
export const REEF = { x: -400, z: -280, r: 105 };
export const POLAR = { x: 0, z: -950, r: 38 };
export const ABYSS = { x: 950, z: 650, r: 330 };
export const GELO_Z = -720;
export const DAY_LEN = 1200; // segundos por dia de jogo

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

function hash(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return mix(mix(a, b, ux), mix(c, d, ux), uz);
}
export function fbm(x, z) { return noise(x, z) * 0.55 + noise(x * 2.1 + 7.3, z * 2.1 - 3.1) * 0.3 + noise(x * 4.3 - 11, z * 4.3 + 5) * 0.15; }

export function islandR(th) { return 250 + 35 * Math.sin(3 * th + 1) + 20 * Math.sin(5 * th + 2.3) + 12 * Math.sin(9 * th); }

export const TOWN = { x: 0, z: Math.round(islandR(Math.PI / 2) - 52), r: 46 };
export const SPAWN = { x: 0, z: TOWN.z + 10 };
export const SHOPS = [
  { id: 'loja', name: 'Loja de Pesca', x: -24, z: TOWN.z - 8 },
  { id: 'peixaria', name: 'Peixaria', x: 24, z: TOWN.z - 8 },
  { id: 'estaleiro', name: 'Estaleiro', x: 17, z: TOWN.z + 30 },
];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
export function riverDist(x, z) {
  if (x < -40 || x > 320 || z < -110 || z > 90) return 999;
  let m = 999;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const d = segDist(x, z, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]);
    if (d < m) m = d;
  }
  return m;
}

export function height(x, z) {
  const d = Math.hypot(x, z);
  let h = -45;
  if (d < 760) {
    const R = islandR(Math.atan2(z, x));
    const t = R - d;
    if (t > 0) {
      const beach = Math.min(t / 12, 1) * 1.2;
      const inland = smoothstep(12, 120, t) * 5;
      const hills = (fbm(x / 70, z / 70) - 0.36) * 10 * clamp((t - 20) / 60, 0, 1);
      h = beach + inland + Math.max(hills, -inland * 0.5);
      const dt = Math.hypot(x - TOWN.x, z - TOWN.z);
      if (dt < TOWN.r + 25) h = mix(h, 2.0, smoothstep(TOWN.r + 25, TOWN.r - 5, dt) * clamp((t - 6) / 10, 0, 1));
    } else h = Math.max(-45, t * 0.11);
    if (d < 420) {
      // lagoa
      const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
      if (dl < LAKE.r + 30) {
        const q = dl / LAKE.r;
        const target = dl < LAKE.r ? -0.4 - 7 * (1 - q * q) : -0.4 + (dl - LAKE.r) * 0.25;
        h = mix(h, target, smoothstep(LAKE.r + 30, LAKE.r + 4, dl));
      }
      // rio
      const dr = riverDist(x, z);
      if (dr < 22) h = mix(h, -2.6, smoothstep(22, 9, dr));
      // mangue
      const dm = Math.hypot(x - MANGUE.x, z - MANGUE.z);
      if (dm < MANGUE.r) h = mix(h, -1.3 - 0.5 * noise(x / 9, z / 9), smoothstep(MANGUE.r, MANGUE.r - 25, dm));
    }
    const dre = Math.hypot(x - REEF.x, z - REEF.z);
    if (dre < REEF.r) {
      h = mix(h, -1.6 - 1.4 * noise(x / 14, z / 14), smoothstep(REEF.r, REEF.r - 30, dre));
      if (dre < 16) h = mix(h, 1.6, smoothstep(16, 6, dre));
    }
  } else {
    const dp = Math.hypot(x - POLAR.x, z - POLAR.z);
    if (dp < POLAR.r + 10) h = mix(h, 2.0 + noise(x / 8, z / 8) * 0.8, smoothstep(POLAR.r + 8, POLAR.r - 2, dp));
    const da = Math.hypot(x - ABYSS.x, z - ABYSS.z);
    if (da < ABYSS.r) h = mix(h, -240, smoothstep(ABYSS.r, ABYSS.r - 90, da));
  }
  return h;
}

// ---------- Plataformas (píeres e ponte) ----------
function mkPlat(id, name, x0, z0, dx, dz, len, hw, y, dock = true) {
  const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  return { id, name, x0, z0, dx, dz, len, hw, y, dock,
    // onde o barco aparece ao embarcar: ao lado da ponta do píer
    boat: { x: x0 + dx * (len - 5) + -dz * (hw + 5), z: z0 + dz * (len - 5) + dx * (hw + 5), ry: Math.atan2(dx, dz) },
    end: { x: x0 + dx * (len - 2), z: z0 + dz * (len - 2) } };
}
function dockAtAngle(id, name, th, len = 46) {
  const R = islandR(th) - 8;
  return mkPlat(id, name, Math.cos(th) * R, Math.sin(th) * R, Math.cos(th), Math.sin(th), len, 2.6, 1.3);
}
const bm = [92.5, -61], bp = [-0.321, 0.947];
export const PLATFORMS = [
  dockAtAngle('vila', 'Píer da Vila', Math.PI / 2, 50),
  dockAtAngle('norte', 'Porto Norte', -Math.PI / 2),
  dockAtAngle('oeste', 'Cais do Oeste', Math.atan2(REEF.z, REEF.x)),
  mkPlat('lagoa', 'Trapiche da Lagoa', LAKE.x, LAKE.z + LAKE.r + 7, 0, -1, 28, 2.2, 1.0),
  mkPlat('mangue', 'Trapiche do Mangue', MANGUE.x - MANGUE.r - 3, MANGUE.z, 1, 0, 34, 2.2, 1.0),
  mkPlat('recife', 'Ilhota do Recife', REEF.x + 7, REEF.z, 1, 0, 24, 2.0, 1.0),
  mkPlat('polar', 'Estação Polar', POLAR.x, POLAR.z + POLAR.r - 6, 0, 1, 30, 2.4, 1.5),
  mkPlat('ponte', 'Ponte do Rio', bm[0] - bp[0] * 25, bm[1] - bp[1] * 25, bp[0], bp[1], 50, 2.2, 2.4, false),
];

export function platformAt(x, z) {
  for (const p of PLATFORMS) {
    const rx = x - p.x0, rz = z - p.z0;
    const along = rx * p.dx + rz * p.dz;
    if (along < -0.5 || along > p.len) continue;
    const side = Math.abs(-rx * p.dz + rz * p.dx);
    if (side <= p.hw) return p;
  }
  return null;
}
export function groundY(x, z) {
  const h = height(x, z);
  const p = platformAt(x, z);
  return p ? Math.max(h, p.y) : h;
}
export function walkable(x, z) { return height(x, z) > -0.8 || !!platformAt(x, z); }
export function nearestDock(x, z, maxD = 16) {
  let best = null, bd = maxD;
  for (const p of PLATFORMS) {
    if (!p.dock) continue;
    const d = Math.min(Math.hypot(x - p.end.x, z - p.end.z), Math.hypot(x - p.boat.x, z - p.boat.z));
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function zoneAt(x, z) {
  if (Math.hypot(x, z) > WORLD_R) return null;
  if (height(x, z) > -0.25) return null;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 14) return 'lagoa';
  if (Math.hypot(x - MANGUE.x, z - MANGUE.z) < MANGUE.r + 6) return 'mangue';
  if (riverDist(x, z) < 20) return 'rio';
  if (Math.hypot(x - REEF.x, z - REEF.z) < REEF.r + 4) return 'recife';
  if (Math.hypot(x - ABYSS.x, z - ABYSS.z) < ABYSS.r) return 'abissal';
  if (z < GELO_Z) return 'gelo';
  if (Math.hypot(x, z) < 540) return 'costa';
  return 'mar';
}

// 0 = meia-noite, 0.5 = meio-dia
export function dayFrac(nowMs) { return ((nowMs / 1000) % DAY_LEN) / DAY_LEN; }
export function isNight(frac) { return frac < 0.23 || frac > 0.79; }
export function isGoldenHour(frac) { return (frac > 0.2 && frac < 0.31) || (frac > 0.71 && frac < 0.82); }
