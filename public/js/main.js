// Fish Fish — cliente: laço principal, controles, pesca, barcos e rede.
import * as THREE from 'three';
import { createWorld, waveY, buildMapCanvas } from './scene.js';
import { buildAvatar, buildBoat, buildBobber, buildFish, makeLine } from './models.js';
import { createUI } from './ui.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { FISH, FISH_BY_ID, RARITIES, RARITY_ORDER, ZONES, BY_ID, castDistance, fmtWeight } from '/shared/data.js';
import { height, groundY, walkable, zoneAt, nearestDock, platformAt, SHOPS, SPAWN, WORLD_R, dayFrac } from '/shared/world.js';
import { newFight, stepFight } from '/shared/fight.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerpAngle = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

// ---------------- renderizador ----------------
const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const camera = new THREE.PerspectiveCamera(58, 1, 0.3, 3500);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let world, mapCanvas, ui, scene;
const socket = io({ transports: ['websocket', 'polling'] });
let profile = null, mySid = 0, inGame = false, timeOff = 0, weather = 'sol';
const keys = new Set();
const me = { slot: 0, pos: new THREE.Vector3(SPAWN.x, 2, SPAWN.z), ry: 0, avatar: null, inBoat: false, boat: null, boatDef: null, speed: 0, anim: 0, moving: false, run: false };
const CAM_MIN = 3.5;
const cam = { yaw: Math.PI, pitch: 0.3, dist: 9, lastDrag: 0, fp: false, fpK: 0 };
const others = new Map();
const gear = () => ({ rod: BY_ID.rod[profile.equip.rod], reel: BY_ID.reel[profile.equip.reel], line: BY_ID.line[profile.equip.line], hook: BY_ID.hook[profile.equip.hook], bait: BY_ID.bait[profile.equip.bait] || BY_ID.bait.pao, boat: profile.equip.boat ? BY_ID.boat[profile.equip.boat] : null });

// ---------------- efeitos ----------------
const fx = { ripples: [], drops: [], flyers: [], texts: [] };
const ringGeo = new THREE.RingGeometry(0.82, 1, 28); ringGeo.rotateX(-Math.PI / 2);
const dropGeo = new THREE.SphereGeometry(0.06, 5, 4);
const dropMat = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.85 });
function ripple(x, z, size = 1, delay = 0) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  m.position.set(x, 0.04, z); m.renderOrder = 3; scene.add(m); fx.ripples.push({ m, t: -delay, size });
}
function splash(x, z, power = 1) {
  ripple(x, z, 0.6 * power); ripple(x, z, 1.0 * power, 0.15);
  const n = Math.min(26, Math.round(8 + power * 8));
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat); const a = Math.random() * 6.28, sp = rnd(0.6, 2.2) * Math.sqrt(power);
    m.position.set(x, 0.05, z); m.scale.setScalar(rnd(0.6, 1.6) * Math.sqrt(power)); m.renderOrder = 4; scene.add(m);
    fx.drops.push({ m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: rnd(2.5, 5) * Math.sqrt(power) });
  }
}
function flyFish(fishId, w, from, to, dur = 0.8, arc = 2.2) {
  const f = FISH_BY_ID[fishId]; if (!f) return;
  const m = buildFish(f); const len = clamp(f.maxLen * Math.pow(w / f.maxW, 1 / 3) / 100, 0.25, 4.5);
  m.scale.setScalar(len); scene.add(m);
  fx.flyers.push({ m, from: from.clone(), to: to.clone(), t: 0, dur, arc });
}
function floatText(pos, text, color = '#ffffff') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const x = cv.getContext('2d');
  x.font = 'italic 700 34px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 256, 32); x.fillStyle = color; x.fillText(text, 256, 32);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); sp.scale.set(6, 0.75, 1); sp.position.copy(pos); sp.renderOrder = 11; scene.add(sp);
  fx.texts.push({ sp, t: 0 });
}
function updateFx(dt) {
  for (let i = fx.ripples.length - 1; i >= 0; i--) { const r = fx.ripples[i]; r.t += dt; if (r.t < 0) continue; const p = r.t / 1.3; if (p >= 1) { scene.remove(r.m); r.m.material.dispose(); fx.ripples.splice(i, 1); continue; } r.m.scale.setScalar(r.size * (0.4 + p * 3.2)); r.m.material.opacity = (1 - p) * 0.55; }
  for (let i = fx.drops.length - 1; i >= 0; i--) { const d = fx.drops[i]; d.vy -= 12 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt; if (d.m.position.y < 0) { scene.remove(d.m); fx.drops.splice(i, 1); } }
  for (let i = fx.flyers.length - 1; i >= 0; i--) { const f = fx.flyers[i]; f.t += dt; const p = Math.min(1, f.t / f.dur); f.m.position.lerpVectors(f.from, f.to, p); f.m.position.y += Math.sin(p * Math.PI) * f.arc; f.m.rotation.z = Math.cos(p * Math.PI) * 0.9; f.m.rotation.y += dt * 7; if (f.m.userData.tail) f.m.userData.tail.rotation.y = Math.sin(f.t * 40) * 0.5; if (p >= 1) { scene.remove(f.m); f.m.traverse((o) => o.geometry?.dispose()); fx.flyers.splice(i, 1); } }
  for (let i = fx.texts.length - 1; i >= 0; i--) { const t = fx.texts[i]; t.t += dt; t.sp.position.y += dt * 0.7; t.sp.material.opacity = clamp(3.2 - t.t, 0, 1); if (t.t > 3.2) { scene.remove(t.sp); t.sp.material.map.dispose(); t.sp.material.dispose(); fx.texts.splice(i, 1); } }
}

// ---------------- pesca ----------------
const F = { state: 'idle', t: 0, power: 0, target: new THREE.Vector3(), bob: null, line: null, marker: null, zone: null, action: false, bobDip: 0, nibT: 4, bite: null, fs: null, fly: null, lastBlock: 0, fish: null, camK: 0 };
const tipV = new THREE.Vector3(), bobV = new THREE.Vector3();
function camFwd() { return { x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) }; }
function clearFightFish() { if (F.ring) F.ring.visible = false; ui?.setFishCam(false); if (F.fish) { scene.remove(F.fish); F.fish.traverse((o) => o.geometry?.dispose()); F.fish = null; } }
function setIdle() { clearFightFish(); F.state = 'idle'; F.bob.visible = false; F.line.visible = false; F.marker.visible = false; ui.setPower(null); ui.setBite(false); ui.setFight(null); F.bite = null; F.fs = null; }
function actionDown() {
  if (!inGame || ui.blocking()) return;
  F.action = true;
  if (F.state === 'idle') {
    if (me.slot !== 0) { ui.toast(me.slot < 0 ? 'A vara está guardada — aperte 1 para pegá-la.' : 'Você está segurando um peixe — aperte 1 para pegar a vara.'); return; }
    if (me.inBoat && Math.abs(me.speed) > 2.5) { ui.toast('Pare o barco para pescar.'); return; }
    if (profile.coolerUsed >= profile.coolerCap && performance.now() - F.lastBlock > 6000) { F.lastBlock = performance.now(); ui.toast('Sua caixa está cheia: você só poderá soltar os peixes. Venda na Peixaria!', 'bad', 4500); }
    F.state = 'charge'; F.t = 0; F.power = 0;
  } else if (F.state === 'wait') { socket.emit('reel'); startRetrieve(); sfx('ui'); }
  else if (F.state === 'bite') {
    F.state = 'hooking'; ui.setBite(false);
    socket.emit('hook', (r) => { if (F.state !== 'hooking') return; if (r?.ok) startFight(r); else { ui.toast('Tarde demais — o peixe escapou.', 'bad'); sfx('escape'); setIdle(); } });
  }
}
// recolhe a linha vazia: a boia volta deslizando até a ponta da vara
function startRetrieve() { if (!F.bob.visible) return setIdle(); ui.setBite(false); F.bite = null; F.state = 'retrieve'; F.t = 0; }
function actionUp() {
  F.action = false;
  if (F.state === 'charge') doCast();
}
function castTarget(power) {
  const g = gear(), dist = (0.2 + 0.8 * power) * castDistance(g.rod, g.reel), f = camFwd();
  return { x: me.pos.x + f.x * dist, z: me.pos.z + f.z * dist, dist };
}
function doCast() {
  const g = gear(), tg = castTarget(F.power);
  ui.setPower(null); F.marker.visible = false;
  if (g.reel.kind === 'carretilha' && F.power > 0.95) { ui.toast('Cabeleira! A carretilha embolou — solte antes do vermelho.', 'bad'); sfx('error'); F.state = 'tangle'; F.t = 0; return; }
  if (!zoneAt(tg.x, tg.z)) { ui.toast('A isca precisa cair na água.', 'bad'); F.state = 'idle'; return; }
  me.avatar.tip.getWorldPosition(tipV);
  F.target.set(tg.x, 0, tg.z);
  F.fly = { t: 0, dur: 0.45 + tg.dist * 0.012, from: tipV.clone(), dist: tg.dist };
  F.state = 'fly'; F.bob.visible = true; F.line.visible = true; F.line.material.color.set(g.line.color);
  sfx('cast');
}
function startFight(r) {
  const b = F.bite, dx = F.bob.position.x - me.pos.x, dz = F.bob.position.z - me.pos.z;
  const g = gear(), f = FISH_BY_ID[r.fish];
  clearFightFish();
  const len = f ? clamp(f.maxLen * Math.pow(r.w / f.maxW, 1 / 3) / 100, 0.22, 5) : 0.5;
  const vis = clamp(len * 1.5, 0.9, 6); // peixes pequenos são exagerados para dar leitura
  if (f) { F.fish = buildFish(f); F.fish.scale.setScalar(vis); F.fish.rotation.order = 'YZX'; scene.add(F.fish); }
  F.fs = newFight({ dist: Math.hypot(dx, dz), force: b.force, cap: b.cap, fight: b.fight, w: r.w, len, hold: b.hold, control: b.control, smooth: b.smooth, speed: b.speed, maxLine: 50 + castDistance(g.rod, g.reel) * 1.8 });
  Object.assign(F.fs, { base: Math.atan2(dx, dz), head: Math.atan2(dx, dz), px: F.bob.position.x, pz: F.bob.position.z, tick: 0, vis });
  F.ring.visible = true; F.ring.scale.setScalar(vis * 0.95 + 0.4);
  F.state = 'fight'; F.bob.visible = false; sfx('hook'); splash(F.bob.position.x, F.bob.position.z, 0.8 + b.big * 2);
  ui.setFishCam(true);
}
function endFight(win, reason) {
  const fs = F.fs, pos = F.bob.position.clone();
  F.state = 'landing'; ui.setFight(null);
  socket.emit('fightEnd', { win, reason }, (r) => {
    if (r?.win) return; // aguardando 'caught'
    if (win) { ui.toast('O peixe escapou no último instante!', 'bad'); sfx('escape'); }
    else if (reason === 'break') { ui.toast(r?.lostLure ? 'A linha arrebentou — e levou sua isca artificial!' : 'A linha arrebentou!', 'bad'); sfx('snap'); }
    else if (reason === 'spool') { ui.toast('O peixe levou toda a linha do carretel!', 'bad'); sfx('snap'); }
    else if (reason === 'throw') { ui.toast('Ele sacudiu a cabeça no ar e cuspiu o anzol! Solte a linha quando o peixe saltar.', 'bad', 5000); sfx('escape'); }
    else { ui.toast('O peixe cuspiu o anzol!', 'bad'); sfx('escape'); }
    if (!win && r?.hint === 'gear') setTimeout(() => ui.toast('Esse era forte demais para o seu conjunto. Melhore vara, carretel e linha na Loja.', '', 5000), 900);
    splash(pos.x, pos.z, 1 + (fs ? fs.ratio : 0));
    setIdle();
  });
}
function updateFishing(dt, t) {
  const g = gear();
  me.avatar.tip.getWorldPosition(tipV);
  if (F.state === 'charge') {
    F.t += dt; F.power = 0.5 - 0.5 * Math.cos(F.t * 2.6);
    const tg = castTarget(F.power);
    ui.setPower(F.power, `${tg.dist.toFixed(0)} m`);
    const ok = !!zoneAt(tg.x, tg.z);
    F.marker.visible = true; F.marker.position.set(tg.x, Math.max(0.08, groundY(tg.x, tg.z) + 0.08), tg.z); F.marker.material.color.set(ok ? 0xffffff : 0xff4a4a); F.marker.rotation.y = t * 2;
    const f = camFwd(); me.ry = lerpAngle(me.ry, Math.atan2(f.x, f.z), Math.min(1, dt * 12));
  } else if (F.state === 'tangle') { F.t += dt; if (F.t > 1.8) F.state = 'idle'; }
  else if (F.state === 'fly') {
    const fl = F.fly; fl.t += dt; const p = Math.min(1, fl.t / fl.dur);
    F.bob.position.lerpVectors(fl.from, F.target, p); F.bob.position.y += Math.sin(p * Math.PI) * fl.dist * 0.2;
    if (p >= 1) {
      splash(F.target.x, F.target.z, 0.7); sfx('splash');
      F.state = 'wait'; F.nibT = rnd(2.5, 6); F.bobDip = 0;
      socket.emit('cast', { x: F.target.x, z: F.target.z }, (r) => {
        if (r?.err) { ui.toast(r.err, 'bad'); if (F.state === 'wait') setIdle(); return; }
        F.zone = r.zone; ui.setZone(r.zone); F.depth = r.depth;
      });
    }
  } else if (F.state === 'wait' || F.state === 'bite' || F.state === 'hooking') {
    if (F.state === 'wait') { F.nibT -= dt; if (F.nibT <= 0) { F.nibT = rnd(3, 8); if (Math.random() < 0.45) { F.bobDip = 0.1; ripple(F.target.x, F.target.z, 0.3); sfx('nibble'); } } }
    if (F.state === 'bite') { F.bite.t += dt; if (F.bite.t > F.bite.window) { ui.toast('Demorou! O peixe levou a isca.', 'bad'); sfx('escape'); socket.emit('reel'); startRetrieve(); return; } }
    F.bobDip = Math.max(0, F.bobDip - dt * 0.35);
    const dip = F.state === 'wait' ? F.bobDip : 0.3 + Math.sin(t * 30) * 0.06;
    F.bob.position.set(F.target.x, waveY(F.target.x, F.target.z, t) - dip, F.target.z);
    F.bob.rotation.z = Math.sin(t * 2.1) * 0.12;
  } else if (F.state === 'retrieve') {
    F.t += dt;
    const bp = F.bob.position, dx = tipV.x - bp.x, dz = tipV.z - bp.z, d = Math.hypot(dx, dz);
    const sp = Math.max(8, g.reel.speed * 4.5) * dt;
    if (d <= Math.max(1.0, sp)) setIdle();
    else {
      bp.x += (dx / d) * sp; bp.z += (dz / d) * sp;
      // desliza na água e sobe até a ponta da vara no final
      const lift = clamp((3.5 - d) / 3.5, 0, 1);
      bp.y = (waveY(bp.x, bp.z, t) - 0.02) * (1 - lift) + (tipV.y - 0.4) * lift * lift;
      F.bob.rotation.z = 0.5;
      if (lift < 0.5 && Math.random() < dt * 14) ripple(bp.x, bp.z, 0.22);
      F.tick = (F.tick || 0) - dt; if (F.tick <= 0) { sfx('reel'); F.tick = 0.06; }
    }
  } else if (F.state === 'fight') {
    const fs = F.fs, b = F.bite;
    const key = (keys.has('a') ? -1 : 0) + (keys.has('d') ? 1 : 0);
    const reeling = F.action && !ui.blocking();
    const { ev, end } = stepFight(fs, dt, { reeling, key });
    const a = fs.base + fs.ang;
    const bx = me.pos.x + Math.sin(a) * fs.dist, bz = me.pos.z + Math.cos(a) * fs.dist;
    for (const e of ev) {
      if (e === 'run') { splash(bx, bz, 0.6 + b.big * 2.5); sfx(b.big > 0.4 ? 'bigsplash' : 'splash'); }
      else if (e === 'warn') { sfx('warn'); splash(bx, bz, 0.5 + b.big); }
      else if (e === 'jump') { splash(bx, bz, 1 + b.big * 3); sfx('bigsplash'); }
      else if (e === 'land') { splash(bx, bz, 1.2 + b.big * 3); sfx(b.big > 0.3 ? 'bigsplash' : 'splash'); }
      else if (e === 'shake') { ripple(bx, bz, 0.5 + b.big * 1.5); sfx('strain'); }
    }
    const warn = !!fs.jump && fs.jump.warn > 0, air = !!fs.jump && !warn, jp = air ? Math.min(1, fs.jump.t / fs.jump.dur) : 0;
    // o peixe nada com o dorso fora d'água para ser visto
    let fy = waveY(bx, bz, t) + 0.03 + fs.vis * 0.07 + (warn ? Math.abs(Math.sin(t * 34)) * 0.1 * fs.vis : 0) + (air ? Math.sin(jp * Math.PI) * fs.jump.h : 0);
    F.bob.position.set(bx, fy, bz);
    if (F.fish) {
      // preso pela boca: recolhido, vem de frente para o pescador; quando corre, vira e foge puxando para o lado
      const coming = fs.dist < (fs.pd ?? fs.dist) - 0.0005; fs.pd = fs.dist;
      fs.inK = (fs.inK ?? 0) + ((coming && !air ? 1 : 0) - (fs.inK ?? 0)) * Math.min(1, dt * 5);
      const away = a + fs.side * (fs.mode === 'run' ? 0.75 : 0.5), toward = a + Math.PI - fs.side * 0.3;
      fs.head = lerpAngle(fs.head, lerpAngle(away, toward, fs.inK), Math.min(1, dt * 6));
      const wag = Math.sin(t * (warn ? 40 : fs.mode === 'run' ? 26 : 11)) * (0.2 + 0.5 * fs.st) * (warn ? 1.6 : 1);
      F.fish.position.set(bx, fy, bz);
      F.fish.rotation.y = fs.head - Math.PI / 2 + wag * 0.25;
      F.fish.rotation.z = air ? Math.cos(jp * Math.PI) * 0.9 : 0;
      F.fish.rotation.x = air ? Math.sin(jp * Math.PI * 2) * 0.7 : (1 - fs.st) * 1.1 * Math.sin(t * 1.5 + 1); // cansado: deita de lado
      if (F.fish.userData.tail) F.fish.userData.tail.rotation.y = wag * 1.3;
    }
    // anel de leitura na água: branco = repouso, laranja = corrida, dourado = cansando, vermelho piscando = vai saltar
    F.ring.position.set(bx, 0.07, bz); F.ring.rotation.y = t * 1.5;
    F.ring.material.color.set(warn || air ? (Math.sin(t * 30) > 0 ? 0xff3030 : 0xffe060) : fs.zone ? 0xffd040 : fs.mode === 'run' ? 0xff9a3a : 0xffffff);
    F.ring.material.opacity = 0.55 + 0.3 * Math.sin(t * 6);
    const lc = F.line.material.color; if (fs.T > 0.8) lc.setRGB(1, clamp(1.9 - fs.T * 1.4, 0.1, 1), clamp(1.6 - fs.T * 1.5, 0.1, 1)); else lc.set(g.line.color);
    fs.tick -= dt;
    if (fs.tick <= 0) {
      if (reeling) { sfx('reel'); fs.tick = 0.07; } else fs.tick = 0.05;
      if (!air && Math.random() < (fs.mode === 'run' ? 0.5 : 0.12)) ripple(bx, bz, 0.35 + b.big + fs.len * 0.15);
    }
    ui.setFight({ tension: fs.T, stamina: fs.st, dist: fs.dist, mode: fs.mode, side: fs.side, key, jump: air, warn, wear: fs.wear / fs.wearMax, zone: fs.zone });
    me.ry = lerpAngle(me.ry, a, Math.min(1, dt * 6));
    if (end) return endFight(end === 'win', end);
  }
  if (F.line.visible) {
    bobV.copy(F.bob.position); bobV.y += F.state === 'fight' ? 0 : 0.1;
    if (F.state === 'fight' && F.fish && F.fs) { const m = F.fs.vis * 0.46; bobV.x += Math.sin(F.fs.head) * m; bobV.z += Math.cos(F.fs.head) * m; }
    const sag = F.state === 'fight' ? 0.05 : F.state === 'fly' ? 0.2 : Math.min(1.2, tipV.distanceTo(bobV) * 0.05);
    F.line.userData.set(tipV, bobV, sag);
  }
}

// peixes saltando ao redor (ambiente)
let jumpT = 3;
function ambientJumps(dt) {
  jumpT -= dt; if (jumpT > 0 || fx.flyers.length > 2) return;
  jumpT = rnd(2.5, 7);
  const a = Math.random() * 6.28, d = rnd(10, 42), x = me.pos.x + Math.cos(a) * d, z = me.pos.z + Math.sin(a) * d;
  const zone = zoneAt(x, z); if (!zone || height(x, z) > -1) return;
  const pool = FISH.filter((f) => f.zone === zone && RARITY_ORDER.indexOf(f.rarity) <= 2 && f.maxW < 60);
  const f = pool[Math.floor(Math.random() * pool.length)]; if (!f) return;
  const w = f.minW + (f.maxW - f.minW) * Math.random() * 0.5, dir = Math.random() * 6.28, L = 1.2 + Math.random();
  const from = new THREE.Vector3(x, -0.2, z), to = new THREE.Vector3(x + Math.cos(dir) * L, -0.2, z + Math.sin(dir) * L);
  flyFish(f.id, w, from, to, 0.75, 0.9 + Math.random() * 0.6);
  splash(x, z, 0.5); setTimeout(() => splash(to.x, to.z, 0.6), 700);
}

// ---------------- barco ----------------
function ringSearch(radii, test) {
  let best = null, bd = 1e9;
  for (const r of radii) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = me.pos.x + Math.cos(a) * r, z = me.pos.z + Math.sin(a) * r; if (test(x, z) && r < bd) { bd = r; best = { x, z, ry: Math.atan2(x - me.pos.x, z - me.pos.z) }; } }
  return best;
}
function findLaunch() {
  const dock = nearestDock(me.pos.x, me.pos.z, 14);
  return dock ? dock.boat : ringSearch([5, 7, 9, 11], (x, z) => height(x, z) < -1.0);
}
function findLanding() {
  const dock = nearestDock(me.pos.x, me.pos.z, 16);
  if (dock) return { x: dock.end.x, z: dock.end.z };
  return ringSearch([3, 5, 7, 9, 11], (x, z) => height(x, z) > 0.15);
}
function setBoatMesh(def) {
  if (me.boat) { scene.remove(me.boat); me.boat = null; }
  me.boatDef = def;
  if (def) { me.boat = buildBoat(def); scene.add(me.boat); }
}
function toggleBoat() {
  if (F.state !== 'idle') return;
  const g = gear();
  if (!me.inBoat) {
    if (!g.boat) { ui.toast('Você não tem barco. Compre um no Estaleiro da vila.'); return; }
    const sp = findLaunch(); if (!sp) { ui.toast('Chegue mais perto da água para embarcar.'); return; }
    const z = zoneAt(sp.x, sp.z);
    if (z && !g.boat.zones.includes(z)) { ui.toast(`${g.boat.name} não navega em: ${ZONES[z].name}.`, 'bad'); return; }
    me.inBoat = true; me.speed = 0; me.pos.set(sp.x, 0, sp.z); me.ry = sp.ry ?? me.ry; setBoatMesh(g.boat);
    cam.dist = Math.max(cam.dist, 8 + g.boat.len); splash(sp.x, sp.z, 1.5); sfx('splash');
  } else {
    if (Math.abs(me.speed) > 4) { ui.toast('Reduza a velocidade para desembarcar.'); return; }
    const sp = findLanding(); if (!sp) { ui.toast('Aproxime-se de um píer ou da praia para desembarcar.'); return; }
    me.inBoat = false; me.speed = 0; me.pos.set(sp.x, groundY(sp.x, sp.z), sp.z); setBoatMesh(null); cam.dist = Math.min(cam.dist, 12);
  }
}
let lastBoatWarn = 0;
function updateBoat(dt, t, locked) {
  const def = me.boatDef;
  const thr = locked ? 0 : (keys.has('w') ? 1 : 0) - (keys.has('s') ? 0.45 : 0);
  me.speed += (thr * def.speed - me.speed) * Math.min(1, dt * (thr ? 0.9 : 0.7));
  const turn = locked ? 0 : (keys.has('a') ? 1 : 0) - (keys.has('d') ? 1 : 0);
  me.ry += turn * def.turn * dt * clamp(Math.abs(me.speed) / 5, 0.3, 1) * (me.speed < -0.5 ? -1 : 1);
  const fx_ = Math.sin(me.ry), fz = Math.cos(me.ry);
  const nx = me.pos.x + fx_ * me.speed * dt, nz = me.pos.z + fz * me.speed * dt;
  const sgn = Math.sign(me.speed) || 1, px = nx + fx_ * def.len * 0.45 * sgn, pz = nz + fz * def.len * 0.45 * sgn;
  const zone = zoneAt(px, pz);
  let ok = height(px, pz) < -0.85 && height(nx, nz) < -0.85 && Math.hypot(nx, nz) < WORLD_R - 6;
  if (ok && zone && !def.zones.includes(zone)) {
    ok = false;
    if (t - lastBoatWarn > 4) { lastBoatWarn = t; ui.toast(`${def.name} não aguenta navegar em: ${ZONES[zone].name}. Você precisa de um barco melhor.`, 'bad', 4200); }
  }
  for (const ib of world.icebergs) if (Math.abs(ib.z - nz) < ib.s && Math.hypot(ib.x - nx, ib.z - nz) < ib.s * 0.85 + def.wid * 0.5) ok = false;
  if (ok) { me.pos.x = nx; me.pos.z = nz; } else me.speed *= -0.25;
  const wy = waveY(me.pos.x, me.pos.z, t);
  me.pos.y = wy;
  const b = me.boat;
  b.position.set(me.pos.x, wy - 0.05, me.pos.z); b.rotation.set(0, me.ry, 0);
  const pitch = (waveY(me.pos.x + fx_ * 2, me.pos.z + fz * 2, t) - waveY(me.pos.x - fx_ * 2, me.pos.z - fz * 2, t)) * 0.2;
  b.rotateX(-pitch - clamp(me.speed / def.speed, 0, 1) * 0.06); b.rotateZ(-turn * clamp(Math.abs(me.speed) / def.speed, 0, 1) * 0.12 + Math.sin(t * 1.3) * 0.02);
  if (Math.abs(me.speed) > 3 && Math.random() < dt * 9) ripple(me.pos.x - fx_ * def.len * 0.5, me.pos.z - fz * def.len * 0.5, 0.5 + Math.abs(me.speed) * 0.04);
  if (Math.abs(me.speed) > 3 && def.style !== 'canoa' && Math.random() < dt * 14) sfx('motor');
  // câmera segue a proa
  if (Math.abs(me.speed) > 3 && performance.now() - cam.lastDrag > 2500) cam.yaw = lerpAngle(cam.yaw, me.ry + Math.PI, Math.min(1, dt * 1.2));
  const ud = b.userData;
  me.avatar.group.position.set(me.pos.x + fx_ * ud.seatZ, wy + ud.deckY - 0.05, me.pos.z + fz * ud.seatZ);
}

// ---------------- jogador a pé ----------------
function blocked(x, z) {
  if (!walkable(x, z) || Math.hypot(x, z) > WORLD_R) return true;
  for (const c of world.colliders) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.35) return true;
  return false;
}
function updateWalk(dt, locked) {
  let mx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), mz = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
  if (locked) mx = mz = 0;
  me.moving = !!(mx || mz); me.run = keys.has('shift');
  if (me.moving) {
    const f = camFwd(), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let dx = f.x * mz + rx * mx, dz = f.z * mz + rz * mx; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const wade = height(me.pos.x, me.pos.z) < -0.25 && !platformAt(me.pos.x, me.pos.z) ? 0.6 : 1;
    const sp = (me.run ? 10.5 : 6.5) * wade * dt, nx = me.pos.x + dx * sp, nz = me.pos.z + dz * sp;
    if (!blocked(nx, nz)) { me.pos.x = nx; me.pos.z = nz; } else if (!blocked(nx, me.pos.z)) me.pos.x = nx; else if (!blocked(me.pos.x, nz)) me.pos.z = nz;
    me.ry = lerpAngle(me.ry, Math.atan2(dx, dz), Math.min(1, dt * 12));
  }
  const gy = groundY(me.pos.x, me.pos.z);
  me.pos.y += (gy - me.pos.y) * Math.min(1, dt * 14);
  me.avatar.group.position.copy(me.pos);
}

// ---------------- outros jogadores ----------------
function addOther(info) {
  removeOther(info.sid);
  const av = buildAvatar({ name: info.name, level: info.level, look: info.look, rod: info.rod });
  scene.add(av.group);
  if (info.norod) av.setNoRod(true);
  if (info.held) av.setHeld(info.held);
  const bob = buildBobber(); bob.visible = false; scene.add(bob);
  const line = makeLine(); line.visible = false; scene.add(line);
  others.set(info.sid, { info, av, bob, line, boat: null, boatId: null, x: SPAWN.x, y: 2, z: SPAWN.z, ry: 0, tx: SPAWN.x, ty: 2, tz: SPAWN.z, try_: 0, anim: 0, inBoat: 0, bs: 0, bx: 0, bz: 0, first: true });
}
function removeOther(sid) {
  const o = others.get(sid); if (!o) return;
  scene.remove(o.av.group, o.bob, o.line); if (o.boat) scene.remove(o.boat); if (o.fish) scene.remove(o.fish);
  others.delete(sid);
}
function updateOthers(dt, t) {
  const k = 1 - Math.exp(-dt * 10);
  for (const o of others.values()) {
    if (o.first) { o.x = o.tx; o.y = o.ty; o.z = o.tz; o.ry = o.try_; }
    else { if (Math.hypot(o.tx - o.x, o.tz - o.z) > 40) { o.x = o.tx; o.z = o.tz; o.y = o.ty; } o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.z += (o.tz - o.z) * k; o.ry = lerpAngle(o.ry, o.try_, k); }
    o.av.group.position.set(o.x, o.y, o.z); o.av.group.rotation.y = o.ry;
    o.av.animate(o.anim, dt, t, { power: 0.6, tension: 0.5, bite: false });
    const wantBoat = o.inBoat && o.info.boat ? o.info.boat : null;
    if (wantBoat !== o.boatId) { if (o.boat) scene.remove(o.boat); o.boat = wantBoat ? buildBoat(BY_ID.boat[wantBoat]) : null; if (o.boat) scene.add(o.boat); o.boatId = wantBoat; }
    if (o.boat) { const ud = o.boat.userData, fx_ = Math.sin(o.ry), fz = Math.cos(o.ry); const bx = o.x - fx_ * ud.seatZ, bz = o.z - fz * ud.seatZ; o.boat.position.set(bx, waveY(bx, bz, t) - 0.05, bz); o.boat.rotation.set(0, o.ry, Math.sin(t * 1.3) * 0.02); }
    const ofight = o.bs >= 2;
    o.bob.visible = o.bs === 1 || (ofight && !o.fish); o.line.visible = o.bs > 0;
    // peixe em briga de outro jogador: todos veem a luta
    if (ofight && o.ff && !o.fish) { const f = FISH_BY_ID[o.ff.fish]; if (f) { o.fish = buildFish(f); o.fish.scale.setScalar(Math.max(0.5, clamp(f.maxLen * Math.pow(o.ff.w / f.maxW, 1 / 3) / 100, 0.22, 5))); o.fish.rotation.order = 'YZX'; scene.add(o.fish); o.fhead = 0; o.jy = 0; } o.ff = null; }
    if (!ofight && o.fish) { scene.remove(o.fish); o.fish.traverse((m) => m.geometry?.dispose()); o.fish = null; }
    if (o.fish) {
      const px = o.bob.position.x, pz = o.bob.position.z, nx = px + (o.bx - px) * k, nz = pz + (o.bz - pz) * k;
      const od = Math.hypot(nx - o.x, nz - o.z), toOwner = Math.atan2(o.x - nx, o.z - nz);
      const oin = od < (o.fd ?? od) - 0.0005; o.fd = od;
      o.fin = (o.fin ?? 0) + ((oin ? 1 : 0) - (o.fin ?? 0)) * Math.min(1, dt * 5);
      o.fhead = lerpAngle(o.fhead, lerpAngle(toOwner + Math.PI, toOwner, o.fin), Math.min(1, dt * 6));
      const wag = Math.sin(t * 18) * 0.5;
      o.jy += ((o.bs === 3 ? 1.2 + o.fish.scale.x * 0.8 : 0) - o.jy) * Math.min(1, dt * 7);
      o.fish.position.set(nx, waveY(nx, nz, t) + 0.03 + o.fish.scale.x * 0.035 + o.jy, nz); o.fish.rotation.y = o.fhead - Math.PI / 2 + wag * 0.25; o.fish.rotation.z = o.jy > 0.3 ? 0.6 : 0;
      if (o.fish.userData.tail) o.fish.userData.tail.rotation.y = wag * 1.3;
      if (Math.random() < dt * 2.5) ripple(nx, nz, 0.5);
    }
    if (o.bs > 0) {
      o.bob.position.x += (o.bx - o.bob.position.x) * (ofight ? k : 1); o.bob.position.z += (o.bz - o.bob.position.z) * (ofight ? k : 1);
      o.bob.position.y = o.fish ? o.fish.position.y : waveY(o.bx, o.bz, t) - (ofight ? 0.12 : 0);
      o.av.tip.getWorldPosition(tipV); bobV.copy(o.bob.position); bobV.y += 0.1;
      o.line.userData.set(tipV, bobV, ofight ? 0.05 : Math.min(1.2, tipV.distanceTo(bobV) * 0.05));
    }
  }
}

// ---------------- hotbar: 1 = vara, 2..9 e 0 = peixes escolhidos na mochila ----------------
function selectSlot(n, silent) { // n: 0 = vara, 1..9 = peixe; apertar 1 com a vara na mão guarda a vara (-1 = mãos vazias)
  if (!inGame) return;
  if (F.state !== 'idle') { if (!silent) ui.toast('Você está pescando: recolha a linha antes de guardar a vara.', 'bad'); return; }
  if (n === 0 && me.slot === 0) n = -1;
  let entry = null;
  if (n > 0) {
    const uid = profile.hotbar?.[n - 1]; entry = uid && profile.cooler.find((e) => e.uid === uid);
    if (!entry) { if (!silent) ui.toast('Espaço vazio. Abra a Mochila (I) › Caixa de peixes e coloque um peixe na hotbar.'); return; }
  }
  if (me.slot === n && n > 0) { n = 0; entry = null; } // apertar de novo guarda o peixe
  me.slot = n;
  me.avatar.setNoRod(n < 0);
  me.avatar.setHeld(entry ? { id: entry.id, w: entry.w } : null);
  socket.emit('hold', n);
  ui.setHotbar(profile, me.slot); if (!silent) sfx('ui');
}

// ---------------- entrada ----------------
function interact() {
  if (me.inBoat || F.state !== 'idle') return;
  const s = SHOPS.find((x) => Math.hypot(me.pos.x - x.npc.x, me.pos.z - x.npc.z) < 7);
  if (s) ui.open('shop:' + s.id);
}
function goHome() {
  if (F.state !== 'idle') { ui.toast('Recolha a linha primeiro.'); return; }
  $('#fade').classList.add('on');
  setTimeout(() => { me.inBoat = false; me.speed = 0; setBoatMesh(null); me.pos.set(SPAWN.x, groundY(SPAWN.x, SPAWN.z), SPAWN.z); me.ry = 0; cam.yaw = Math.PI; cam.dist = 9; $('#fade').classList.remove('on'); }, 380);
}
addEventListener('keydown', (e) => {
  unlockAudio();
  if (!inGame) return;
  const k = e.key.toLowerCase();
  if (e.target.tagName === 'INPUT') return;
  if (k === 'f1') e.preventDefault();
  if (ui.catchKey(k)) { e.preventDefault(); return; }
  if (k === 'escape') { if (ui.panelOpen()) ui.close(); return; }
  if (k === 'enter') { e.preventDefault(); ui.focusChat(); return; }
  const panelKeys = { i: 'bag', tab: 'bag', f: 'dex', j: 'quests', r: 'rank', m: 'map', f1: 'help' };
  if (panelKeys[k] && !e.repeat) { e.preventDefault(); ui.toggle(panelKeys[k]); return; }
  if (ui.blocking()) return;
  if (k === ' ') { e.preventDefault(); if (!e.repeat) actionDown(); return; }
  if (e.repeat) { keys.add(k); return; }
  if (k === 'e') interact(); else if (k === 'b') toggleBoat(); else if (k === 'h') goHome();
  else if (k.length === 1 && k >= '0' && k <= '9') selectSlot(k === '0' ? 9 : +k - 1);
  keys.add(k);
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === ' ') actionUp(); });
addEventListener('blur', () => { keys.clear(); if (F.action) actionUp(); });
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio(); canvas.focus?.(); if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  if (e.button === 0) actionDown();
  else if (e.button === 2 || e.button === 1) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); }
});
canvas.addEventListener('pointermove', (e) => { if (!drag) return; cam.yaw -= (e.clientX - drag.x) * 0.0055; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.004, cam.fp ? -1.2 : 0.04, 1.35); drag.x = e.clientX; drag.y = e.clientY; cam.lastDrag = performance.now(); });
addEventListener('pointerup', (e) => { if (e.button === 0) actionUp(); else drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// roda do mouse: aproximar além do zoom máximo entra em primeira pessoa; afastar em primeira pessoa volta à terceira
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const out = e.deltaY > 0;
  if (cam.fp) { if (out) { cam.fp = false; cam.dist = CAM_MIN; cam.pitch = clamp(cam.pitch, 0.12, 1.35); } return; }
  if (!out && cam.dist <= CAM_MIN + 0.001) { cam.fp = true; cam.pitch = Math.min(cam.pitch, 0.25); return; }
  cam.dist = clamp(cam.dist * (out ? 1.12 : 0.89), CAM_MIN, me.inBoat ? 70 : 34);
}, { passive: false });

// ---------------- rede ----------------
function tryResume() {
  const name = localStorage.getItem('mare.name'), token = localStorage.getItem('mare.token');
  if (name && token) socket.emit('resume', { name, token }, (r) => { if (r?.err) { localStorage.removeItem('mare.token'); showAuth(); } });
  else showAuth();
}
function showAuth() { inGame = false; ui.showGame(false); ui.showAuth(true); }
socket.on('connect', () => { if (world) tryResume(); });
socket.on('disconnect', () => { if (inGame) ui.toast('Conexão perdida. Reconectando…', 'bad', 6000); });
socket.on('kicked', (msg) => { localStorage.removeItem('mare.token'); ui.toast(msg, 'bad', 8000); for (const sid of [...others.keys()]) removeOther(sid); showAuth(); });
socket.on('init', (d) => {
  mySid = d.sid; profile = d.profile; timeOff = d.now - Date.now(); weather = d.weather;
  if (d.token) localStorage.setItem('mare.token', d.token);
  localStorage.setItem('mare.name', profile.name);
  for (const sid of [...others.keys()]) removeOther(sid);
  d.players.forEach(addOther);
  const first = !inGame;
  inGame = true;
  ui.showAuth(false); ui.showGame(true); ui.setProfile(profile); ui.setTourney(d.tourney);
  me.slot = 0; me.avatar.setNoRod(false); me.avatar.setHeld(null); ui.setHotbar(profile, 0);
  $('#chatlog').replaceChildren(); d.chat.forEach(ui.addChat);
  me.avatar.setLook(profile.look); me.avatar.setRod(profile.equip.rod); me.avatar.setTag(profile.name, profile.level); me.avatar.sprite.visible = true;
  if (!first) setIdle();
  if (first) {
    setIdle(); me.inBoat = false; setBoatMesh(null);
    const sp = d.spawn, g0 = gear();
    me.ry = sp.ry || 0; cam.yaw = me.ry + Math.PI; cam.pitch = 0.3; cam.dist = 9;
    if (sp.boat && g0.boat && height(sp.x, sp.z) < -0.85) { me.inBoat = true; me.speed = 0; me.pos.set(sp.x, 0, sp.z); setBoatMesh(g0.boat); cam.dist = 8 + g0.boat.len; }
    else if (walkable(sp.x, sp.z)) me.pos.set(sp.x, groundY(sp.x, sp.z), sp.z);
    else { me.pos.set(SPAWN.x, groundY(SPAWN.x, SPAWN.z), SPAWN.z); me.ry = 0; cam.yaw = Math.PI; }
    if (profile.stats.caught === 0) setTimeout(() => ui.open('help'), 600);
  }
});
socket.on('profile', (p) => {
  const old = profile; profile = p; ui.setProfile(p);
  // o peixe que estava na mão foi vendido ou saiu da hotbar: volta para a vara
  if (me.slot > 0) { const uid = p.hotbar?.[me.slot - 1]; if (!uid || !p.cooler.some((e) => e.uid === uid)) { me.slot = 0; me.avatar.setHeld(null); socket.emit('hold', 0); } }
  ui.setHotbar(p, me.slot);
  if (!old || old.equip.rod !== p.equip.rod) me.avatar.setRod(p.equip.rod);
  if (!old || JSON.stringify(old.look) !== JSON.stringify(p.look)) me.avatar.setLook(p.look);
  if (!old || old.level !== p.level) me.avatar.setTag(p.name, p.level);
  if (me.inBoat && p.equip.boat !== me.boatDef?.id) { if (p.equip.boat) setBoatMesh(BY_ID.boat[p.equip.boat]); }
});
socket.on('weather', (w) => { weather = w; const n = { sol: 'O céu abriu.', nublado: 'O tempo fechou.', chuva: 'Começou a chover — os peixes ficam mais ativos!', tempestade: 'Tempestade! Dizem que os peixes raros aparecem agora…', neblina: 'Uma neblina cobre a ilha.' }[w]; if (inGame && n) ui.toast(n); });
socket.on('rubber', (p) => { if (Array.isArray(p)) { me.pos.x = p[0]; me.pos.z = p[1]; } });
socket.on('join', addOther);
socket.on('leave', removeOther);
socket.on('pinfo', (d) => {
  if (d.sid === mySid) return;
  const o = others.get(d.sid); if (!o) return;
  if (d.level) { o.info.level = d.level; o.av.setTag(o.info.name, d.level); }
  if (d.look) { o.info.look = d.look; o.av.setLook(d.look); }
  if (d.rod) { o.info.rod = d.rod; o.av.setRod(d.rod); }
  if ('boat' in d) o.info.boat = d.boat;
  if ('held' in d) { o.info.held = d.held; o.info.norod = !!d.norod; o.av.setNoRod(!!d.norod); o.av.setHeld(d.held); }
});
socket.on('s', (snap) => {
  for (const a of snap) {
    if (a[0] === mySid) continue;
    const o = others.get(a[0]); if (!o) continue;
    o.tx = a[1]; o.ty = a[2]; o.tz = a[3]; o.try_ = a[4]; o.anim = a[5]; o.inBoat = a[6]; o.bs = a[7]; o.bx = a[8]; o.bz = a[9];
    if (o.first && o.seen) o.first = false; o.seen = true;
  }
});
socket.on('chat', (m) => {
  ui.addChat(m);
  if (m.sys) return;
  // balão de fala sobre a cabeça de quem falou
  if (m.sid === mySid) me.avatar.say(m.text); else { others.get(m.sid)?.av.say(m.text); sfx('chat'); }
});
socket.on('tourney', (t) => ui.setTourney(t));
socket.on('bite', (b) => {
  if (F.state !== 'wait') { socket.emit('reel'); return; }
  F.bite = { ...b, t: 0 }; F.state = 'bite'; ui.setBite(true); sfx('bite');
  splash(F.target.x, F.target.z, 0.5 + b.big);
});
socket.on('miss', () => { if (F.state === 'bite' || F.state === 'wait' || F.state === 'hooking') { ui.toast('O peixe escapou com a isca.', 'bad'); startRetrieve(); } });
socket.on('caught', (d) => {
  const f = FISH_BY_ID[d.entry.id], ri = RARITY_ORDER.indexOf(f.rarity);
  const from = F.bob.position.clone(), to = me.avatar.group.position.clone(); to.y += 1.3;
  flyFish(f.id, d.entry.w, from, to, 0.75, 2.4); splash(from.x, from.z, 1.2 + ri * 0.4); sfx(ri >= 3 ? 'bigsplash' : 'splash');
  clearFightFish(); F.bob.visible = false; F.line.visible = false; F.state = 'result';
  setTimeout(() => {
    sfx(ri >= 2 || d.isNew ? 'rare' : 'catch');
    ui.showCatch(d, (keep) => { socket.emit('decide', { keep }); ui.toast(keep ? `${f.name} guardado na caixa.` : `${f.name} voltou para a água. +XP`, keep ? 'good' : ''); if (!keep) splash(from.x, from.z, 0.8); setIdle(); });
  }, 750);
});
socket.on('pfight', (d) => { const o = others.get(d.sid); if (o) { o.ff = d; splash(o.bx, o.bz, 1); } });
socket.on('pcatch', (d) => {
  const o = others.get(d.sid); if (!o) return;
  const f = FISH_BY_ID[d.fish]; if (!f) return;
  const to = new THREE.Vector3(o.x, o.y + 1.3, o.z);
  flyFish(d.fish, d.w, o.bob.position.clone(), to, 0.75, 2.4); splash(o.bob.position.x, o.bob.position.z, 1.2);
  floatText(new THREE.Vector3(o.x, o.y + 3.1, o.z), `${f.name} · ${fmtWeight(d.w)}`, RARITIES[f.rarity].color);
});
socket.on('note', (n) => {
  if (n.type === 'level') { ui.toast(`⭐ Nível ${n.level}! Bônus de 🪙 ${n.bonus}. Confira as novidades nas lojas.`, 'gold', 5200); sfx('level'); }
  else if (n.type === 'ach') { ui.toast(`🏅 Conquista: ${n.name} · +🪙 ${n.reward}`, 'gold', 5000); sfx('coin'); }
  else if (n.type === 'quest') { ui.toast(`📜 Missão concluída: ${n.text} — resgate em Missões (J)`, 'good', 5000); }
  else if (n.type === 'prize') { ui.toast(`🏁 ${n.place}º lugar no torneio! Prêmio: 🪙 ${n.prize}`, 'gold', 6000); sfx('level'); }
  else if (n.type === 'bait') { ui.toast('Sua isca acabou — voltando para a massa de pão.', 'bad', 4500); }
});

// ---------------- laço ----------------
const clock = new THREE.Clock();
let netT = 0, hudT = 0, authSpin = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  if (!world || !ui) return;
  const frac = dayFrac(Date.now() + timeOff);
  if (inGame) {
    const locked = ui.blocking() || F.state !== 'idle';
    if (me.inBoat) updateBoat(dt, t, locked); else updateWalk(dt, locked);
    // em primeira pessoa, a pé e sem linha na água, o corpo acompanha o olhar
    if (cam.fp && !me.inBoat && !locked) me.ry = cam.yaw + Math.PI;
    me.avatar.group.rotation.y = me.ry;
    const fs = F.fs;
    cam.fpK += ((cam.fp ? 1 : 0) - cam.fpK) * Math.min(1, dt * 9);
    const inFp = cam.fpK > 0.6;
    me.avatar.setFirstPerson(inFp);
    me.avatar.sprite.visible = F.state !== 'fight' && !inFp;
    me.anim = F.state === 'charge' ? 2 : F.state === 'fly' ? 3 : (F.state === 'wait' || F.state === 'bite' || F.state === 'hooking' || F.state === 'landing' || F.state === 'retrieve') ? 4 : F.state === 'fight' ? 5 : me.inBoat ? (Math.abs(me.speed) > 1 ? 6 : 0) : me.moving ? 1 : 0;
    me.avatar.animate(me.anim, dt, t, { run: me.run, power: F.power, bite: F.state === 'bite', tension: fs ? fs.T : 0, side: fs ? (keys.has('a') ? 1 : 0) - (keys.has('d') ? 1 : 0) : 0 });
    updateFishing(dt, t);
    ambientJumps(dt);
    updateOthers(dt, t);
    if (keys.has('arrowleft')) cam.yaw += dt * 1.8; if (keys.has('arrowright')) cam.yaw -= dt * 1.8;
    const pMin = cam.fp ? -1.2 : 0.04;
    if (keys.has('arrowup')) cam.pitch = clamp(cam.pitch + dt, pMin, 1.35); if (keys.has('arrowdown')) cam.pitch = clamp(cam.pitch - dt, pMin, 1.35);
    netT -= dt;
    if (netT <= 0 && socket.connected) {
      netT = 0.1;
      const p = me.avatar.group.position, bs = F.state === 'fight' ? (F.fs?.jump && F.fs.jump.warn <= 0 ? 3 : 2) : F.bob.visible && F.state !== 'fly' ? 1 : 0;
      socket.volatile.emit('m', [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +me.ry.toFixed(2), me.anim, me.inBoat ? 1 : 0, bs, +F.bob.position.x.toFixed(2), +F.bob.position.z.toFixed(2)]);
    }
    hudT -= dt;
    if (hudT <= 0) {
      hudT = 0.2;
      ui.setClock(frac, weather);
      if (F.state === 'idle') ui.setZone(me.inBoat ? zoneAt(me.pos.x, me.pos.z) : null);
      const parts = [];
      if (F.state === 'idle' && !ui.blocking()) {
        if (!me.inBoat) {
          const s = SHOPS.find((x) => Math.hypot(me.pos.x - x.npc.x, me.pos.z - x.npc.z) < 7);
          if (s) parts.push(['E', s.name]);
          if (profile.equip.boat && findLaunch()) parts.push(['B', 'Embarcar']);
        } else if (Math.abs(me.speed) < 4 && findLanding()) parts.push(['B', 'Desembarcar']);
      }
      ui.setPrompt(parts);
      ui.showHotbar(F.state === 'idle');
      ui.setHint({ idle: me.inBoat ? 'W/S acelera · A/D vira · pare e segure o clique para arremessar' : 'Segure o clique (ou Espaço) para arremessar · botão direito gira a câmera', charge: 'Solte para lançar a isca', fly: '', wait: `Aguardando a fisgada${F.zone ? ' em ' + ZONES[F.zone].name : ''}${F.depth ? ` · ${F.depth} m de fundo` : ''} · clique para recolher`, bite: 'CLIQUE AGORA!', hooking: '', fight: '', tangle: 'Desembolando a linha…', retrieve: 'Recolhendo a linha…', landing: '', result: '' }[F.state] || '');
      ui.drawMinimap({ x: me.pos.x, z: me.pos.z, ry: me.ry }, [...others.values()]);
    }
    // câmera: sobre o ombro (o pescador fica à esquerda, a boia nunca some atrás dele); na briga enquadra os dois
    const tgt = me.avatar.group.position;
    const fighting = F.state === 'fight' && fs;
    F.camK += ((fighting ? 1 : 0) - F.camK) * Math.min(1, dt * 2.5);
    if (fighting && performance.now() - cam.lastDrag > 2500) cam.yaw = lerpAngle(cam.yaw, fs.base + fs.ang * 0.5 + Math.PI + 0.42, Math.min(1, dt * 1.4));
    const k = F.camK, sh = me.inBoat ? 0 : 1.25 + k * 0.6;
    const lx = tgt.x + Math.cos(cam.yaw) * sh + (F.bob.position.x - tgt.x) * 0.12 * k, lz = tgt.z - Math.sin(cam.yaw) * sh + (F.bob.position.z - tgt.z) * 0.12 * k, ly = tgt.y + 1.7 + 0.5 * k;
    const dist = cam.dist + k * 4, pitch = cam.pitch + k * 0.06;
    const cp = Math.cos(pitch);
    let cx = lx + Math.sin(cam.yaw) * cp * dist, cy = ly + Math.sin(pitch) * dist, cz = lz + Math.cos(cam.yaw) * cp * dist;
    if (fighting && fs.T > 0.92) { cx += (Math.random() - 0.5) * 0.08; cy += (Math.random() - 0.5) * 0.08; }
    cy = Math.max(cy, Math.max(groundY(cx, cz), 0) + 0.7);
    if (cam.fpK > 0.002) {
      // primeira pessoa: olhos do pescador, olhando na direção oposta à da câmera orbital
      const fpP = cam.pitch, c2 = Math.cos(fpP), fx = -Math.sin(cam.yaw) * c2, fy = -Math.sin(fpP), fz = -Math.cos(cam.yaw) * c2;
      const ex = tgt.x - Math.sin(cam.yaw) * 0.16, ey = tgt.y + 1.76, ez = tgt.z - Math.cos(cam.yaw) * 0.16;
      const q = cam.fpK * cam.fpK * (3 - 2 * cam.fpK);
      cx += (ex - cx) * q; cy += (ey - cy) * q; cz += (ez - cz) * q;
      camera.position.set(cx, cy, cz);
      camera.lookAt(lx + (ex + fx * 20 - lx) * q, ly + (ey + fy * 20 - ly) * q, lz + (ez + fz * 20 - lz) * q);
    } else { camera.position.set(cx, cy, cz); camera.lookAt(lx, ly, lz); }
  } else {
    // pano de fundo do login: o pescador na praia, com o mar ao fundo
    const p = me.avatar.group.position; p.set(SPAWN.x - 7, groundY(SPAWN.x - 7, SPAWN.z + 26), SPAWN.z + 26);
    me.avatar.group.rotation.y = Math.PI + 0.5 + Math.sin(t * 0.4) * 0.25; me.avatar.animate(0, dt, t);
    camera.position.set(p.x + 0.6 + Math.sin(t * 0.15) * 0.5, p.y + 2.1, p.z - 6.2);
    camera.lookAt(p.x + 2.6, p.y + 1.45, p.z);
  }
  updateFx(dt);
  world.update(dt, t, frac, weather, me.avatar.group.position, camera);
  renderer.render(scene, camera);
  if (inGame && F.state === 'fight' && F.fish && F.fs) renderFishCam(t);
}
const fishCam = new THREE.PerspectiveCamera(46, 320 / 200, 0.1, 600);
function renderFishCam(t) {
  const r = ui.fishCamRect(); if (!r) return;
  const fs = F.fs, p = F.fish.position, a = fs.base + fs.ang + 0.2 * Math.sin(t * 0.3);
  // a câmera fica além do peixe, olhando de volta: peixe em primeiro plano, pescador ao fundo
  const d = 1.0 + fs.vis * 1.55;
  fishCam.position.set(p.x + Math.sin(a + 0.3) * d, Math.max(0.4 + fs.vis * 0.28, p.y + 0.25 + fs.vis * 0.15), p.z + Math.cos(a + 0.3) * d);
  fishCam.lookAt(p.x, Math.max(p.y, 0.1) + fs.vis * 0.05, p.z);
  fishCam.aspect = r.w / r.h; fishCam.updateProjectionMatrix();
  const y = innerHeight - r.y - r.h;
  renderer.setScissorTest(true); renderer.setScissor(r.x, y, r.w, r.h); renderer.setViewport(r.x, y, r.w, r.h);
  renderer.shadowMap.autoUpdate = false;
  renderer.render(scene, fishCam);
  renderer.shadowMap.autoUpdate = true;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}

// ---------------- inicialização ----------------
function boot() {
  const bar = $('#loadbar');
  bar.style.width = '15%';
  setTimeout(() => {
    world = createWorld(); scene = world.scene;
    bar.style.width = '75%';
    setTimeout(() => {
      mapCanvas = buildMapCanvas();
      world.state.onThunder = () => sfx('thunder');
      me.avatar = buildAvatar({ name: '', level: 1, look: { shirt: 5, hat: 0, skin: 1 }, rod: 'bambu' });
      me.avatar.sprite.visible = false; scene.add(me.avatar.group);
      F.bob = buildBobber(); F.bob.visible = false; scene.add(F.bob);
      F.line = makeLine(); F.line.visible = false; scene.add(F.line);
      F.marker = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 4, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthTest: false }));
      F.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
      F.ring.rotation.x = -Math.PI / 2; F.ring.rotation.order = 'YXZ'; F.ring.visible = false; F.ring.renderOrder = 3; scene.add(F.ring);
      F.marker.rotation.x = -Math.PI / 2; F.marker.rotation.order = 'YXZ'; F.marker.visible = false; F.marker.renderOrder = 5; scene.add(F.marker);
      ui = createUI({ socket, mapCanvas, hooks: {
        sfx, toggleMute: () => ui.toast(toggleMute() ? 'Som desligado' : 'Som ligado'),
        previewLook: (lk) => me.avatar.setLook(lk),
        selectSlot: (n) => selectSlot(n),
        canEquip: (kind) => F.state === 'idle' && !(kind === 'boat' && me.inBoat),
        logout: () => { socket.emit('logout'); localStorage.removeItem('mare.token'); location.reload(); },
        getPlayers: () => ({ me: { x: me.pos.x, z: me.pos.z }, others: [...others.values()] }),
      } });
      bar.style.width = '100%';
      $('#loading').classList.add('done');
      if (socket.connected) tryResume(); else { showAuth(); }
      window.__mare = { me, cam, F, others, socket, ui, get profile() { return profile; }, get inGame() { return inGame; } };
    }, 30);
  }, 60);
}
frame();
boot();
