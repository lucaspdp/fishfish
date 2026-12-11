// Maré Alta — servidor (express + socket.io). Autoridade sobre contas, sorteio de peixes, economia e progresso.
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { DB, hashPassword, checkPassword, newToken, hashToken } from './db.js';
import {
  FISH, FISH_BY_ID, RARITIES, RARITY_ORDER, ZONES, BY_ID, BOATS, COOLERS, ACHIEVEMENTS, MAX_LEVEL,
  xpToNext, fishLength, fishValue, fishXp, fishForce, fishStars, gearCapacity, castDistance, fmtWeight,
  SHIRT_COLORS, HAT_STYLES, SKIN_TONES, SHORE_ZONES, HOTBAR_FISH, coolerWeight,
} from '../shared/data.js';
import { zoneAt, height, platformAt, SHOPS, SPAWN, WORLD_R, DAY_LEN, dayFrac, isNight, isGoldenHour } from '../shared/world.js';

const KINDS = new Set(['rod', 'reel', 'line', 'hook', 'bait', 'boat']);
const DEV = process.env.DEV_CHEATS === '1'; // só para testes automatizados: desliga o anti-teleporte

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;

const db = new DB(process.env.DB_FILE || path.join(ROOT, 'data', 'db.json'));
const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 20000 });

app.use(express.static(path.join(ROOT, 'public')));
app.use('/shared', express.static(path.join(ROOT, 'shared')));
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules', 'three', 'build')));
app.use('/vendor/three-addons', express.static(path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm')));

// ---------------- estado ----------------
const sessions = new Map(); // socket.id -> sessão
const byUser = new Map();   // chave do usuário -> sessão
let nextSid = 1;
const chatLog = [];
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------- clima ----------------
const WEATHERS = [['sol', 45], ['nublado', 25], ['chuva', 15], ['neblina', 8], ['tempestade', 7]];
let weather = 'sol';
function rollWeather() {
  const tot = WEATHERS.reduce((s, w) => s + w[1], 0);
  let r = Math.random() * tot;
  for (const [w, wt] of WEATHERS) { r -= wt; if (r <= 0) { weather = w; break; } }
  io.emit('weather', weather);
  setTimeout(rollWeather, rnd(180, 360) * 1000);
}
setTimeout(rollWeather, rnd(120, 240) * 1000);

// ---------------- perfil ----------------
function newProfile(look) {
  return {
    look, level: 1, xp: 0, money: 60,
    owned: { rod: ['bambu'], reel: ['m_simples'], line: ['mono20'], hook: ['simples'], boat: [] },
    baits: { minhoca: 12 },
    equip: { rod: 'bambu', reel: 'm_simples', line: 'mono20', hook: 'simples', bait: 'minhoca', boat: null },
    cooler: [], coolerLevel: 0, dex: {},
    stats: { caught: 0, lost: 0, sold: 0, earned: 0, biggest: 0, biggestFish: 0, released: 0, byRarity: {}, tourneyWins: 0 },
    quests: null, ach: {},
  };
}
function cleanLook(l) {
  l = l && typeof l === 'object' ? l : {};
  return {
    shirt: clamp(Math.floor(num(l.shirt)), 0, SHIRT_COLORS.length - 1),
    hat: clamp(Math.floor(num(l.hat)), 0, HAT_STYLES.length - 1),
    skin: clamp(Math.floor(num(l.skin)), 0, SKIN_TONES.length - 1),
  };
}
const gear = (p) => ({
  rod: BY_ID.rod[p.equip.rod], reel: BY_ID.reel[p.equip.reel], line: BY_ID.line[p.equip.line],
  hook: BY_ID.hook[p.equip.hook], bait: BY_ID.bait[p.equip.bait] || BY_ID.bait.pao, boat: p.equip.boat ? BY_ID.boat[p.equip.boat] : null,
});
// capacidade da caixa em kg; "cheia" = não sobra nenhum espaço livre (o último peixe pode passar do limite)
const coolerCap = (p) => COOLERS[p.coolerLevel].kg + (p.equip.boat ? BY_ID.boat[p.equip.boat].cooler : 0);
const coolerFull = (p) => coolerWeight(p.cooler) >= coolerCap(p) - 1e-9;
const viewProfile = (user) => ({ ...user.profile, name: user.name, coolerCap: coolerCap(user.profile), coolerUsed: Math.round(coolerWeight(user.profile.cooler) * 1000) / 1000 });
function sendProfile(S) { S.socket.emit('profile', viewProfile(S.user)); db.touch(); }
// peixe na mão (hotbar): o que os outros jogadores veem
const heldInfo = (S) => { const e = S.held ? S.user.profile.cooler.find((x) => x.uid === S.held) : null; return e ? { id: e.id, w: e.w } : null; };
function setHeld(S, uid, noRod = false) { const before = S.held, nr = !!S.noRod; S.held = uid && S.user.profile.cooler.some((x) => x.uid === uid) ? uid : null; S.noRod = !S.held && !!noRod; if (before !== S.held || nr !== S.noRod) S.socket.to('game').emit('pinfo', { sid: S.sid, held: heldInfo(S), norod: S.noRod }); }
function cleanHotbar(S) { const p = S.user.profile, have = new Set(p.cooler.map((e) => e.uid)); p.hotbar = Array.from({ length: HOTBAR_FISH }, (_, i) => (have.has(p.hotbar?.[i]) ? p.hotbar[i] : null)); if (S.held && !have.has(S.held)) setHeld(S, null, false); }
function note(S, type, data) { S.socket.emit('note', { type, ...data }); }

function addXp(S, amount) {
  const p = S.user.profile;
  p.xp += amount;
  while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level); p.level++;
    const bonus = p.level * 60;
    p.money += bonus;
    note(S, 'level', { level: p.level, bonus });
    sysChat(`⭐ ${S.user.name} alcançou o nível ${p.level}!`);
    io.emit('pinfo', { sid: S.sid, level: p.level });
  }
  if (p.level >= MAX_LEVEL) p.xp = Math.min(p.xp, xpToNext(MAX_LEVEL));
}
function checkAch(S) {
  const p = S.user.profile;
  for (const a of ACHIEVEMENTS) {
    if (p.ach[a.id]) continue;
    if (a.test(p)) { p.ach[a.id] = Date.now(); p.money += a.reward; note(S, 'ach', { name: a.name, reward: a.reward }); }
  }
}

// ---------------- missões diárias ----------------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function accessibleZones(p) {
  const z = new Set(['lagoa', 'rio', 'mangue', 'costa']);
  for (const b of p.owned.boat) BY_ID.boat[b].zones.forEach((x) => z.add(x));
  return [...z];
}
function genQuests(p) {
  const zones = accessibleZones(p);
  const L = p.level;
  const money = (m) => Math.round((70 + L * 45) * m / 10) * 10;
  const xp = (m) => Math.round((40 + L * 22) * m);
  const makers = [
    () => { const z = pick(zones); const g = 4 + Math.floor(Math.random() * 5); return { type: 'zone', zone: z, goal: g, text: `Pesque ${g} peixes em: ${ZONES[z].name}`, money: money(1), xp: xp(1) }; },
    () => { const g = 2 + Math.floor(Math.random() * 3); return { type: 'rar', min: 1, goal: g, text: `Pesque ${g} peixes Incomuns ou melhores`, money: money(1.2), xp: xp(1.2) }; },
    () => ({ type: 'rar', min: 2, goal: 1, text: 'Pesque 1 peixe Raro ou melhor', money: money(1.6), xp: xp(1.6) }),
    () => { const g = Math.round((3 + L * 1.5) * rnd(0.8, 1.4)); return { type: 'kg', goal: g, text: `Pesque ${g} kg de peixe no total`, money: money(1.1), xp: xp(1.1) }; },
    () => { const g = Math.round((60 + L * 60) * rnd(0.8, 1.3) / 10) * 10; return { type: 'earn', goal: g, text: `Ganhe ${g} moedas vendendo peixes`, money: money(0.9), xp: xp(1.3) }; },
    () => { const f = pick(FISH.filter((x) => zones.includes(x.zone) && (x.rarity === 'C' || x.rarity === 'I'))); return { type: 'fish', fish: f.id, goal: 1, text: `Pesque: ${f.name} (${ZONES[f.zone].name})`, money: money(1.3), xp: xp(1.3) }; },
    () => ({ type: 'star', goal: 1, text: 'Pesque um exemplar de 4★ ou mais', money: money(1.5), xp: xp(1.5) }),
  ];
  const idx = makers.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3);
  p.quests = { day: today(), list: idx.map((i) => ({ ...makers[i](), prog: 0, claimed: false })) };
}
function ensureQuests(p) { if (!p.quests || p.quests.day !== today()) genQuests(p); }
function questProgress(S, ev) {
  const p = S.user.profile; ensureQuests(p);
  for (const q of p.quests.list) {
    if (q.prog >= q.goal) continue;
    let add = 0;
    if (ev.catch) {
      const { f, w, stars } = ev.catch;
      if (q.type === 'zone' && q.zone === f.zone) add = 1;
      else if (q.type === 'rar' && RARITY_ORDER.indexOf(f.rarity) >= q.min) add = 1;
      else if (q.type === 'kg') add = w;
      else if (q.type === 'fish' && q.fish === f.id) add = 1;
      else if (q.type === 'star' && stars >= 4) add = 1;
    } else if (ev.earn && q.type === 'earn') add = ev.earn;
    if (add) {
      q.prog = Math.min(q.goal, Math.round((q.prog + add) * 100) / 100);
      if (q.prog >= q.goal) note(S, 'quest', { text: q.text });
    }
  }
}

// ---------------- torneio ----------------
const T_IDLE = 10 * 60e3, T_ACTIVE = 5 * 60e3;
const tourney = { active: false, endsAt: 0, nextAt: Date.now() + 3 * 60e3, scores: new Map() };
function tourneyState() {
  const top = [...tourney.scores.entries()].map(([name, s]) => ({ name, ...s })).sort((a, b) => b.score - a.score || b.w - a.w).slice(0, 5);
  return { active: tourney.active, endsAt: tourney.endsAt, nextAt: tourney.nextAt, top, now: Date.now() };
}
setInterval(() => {
  const now = Date.now();
  if (!tourney.active && now >= tourney.nextAt) {
    tourney.active = true; tourney.endsAt = now + T_ACTIVE; tourney.scores.clear();
    sysChat('🏁 TORNEIO INICIADO! Vence o melhor exemplar (peso mais próximo do recorde da espécie). 5 minutos!');
    io.emit('tourney', tourneyState());
  } else if (tourney.active && now >= tourney.endsAt) {
    tourney.active = false; tourney.nextAt = now + T_IDLE;
    const st = tourneyState();
    const solo = tourney.scores.size < 2;
    if (!st.top.length) sysChat('🏁 Torneio encerrado sem peixes na balança.');
    else if (solo) sysChat('🏁 Torneio encerrado com um só pescador: prêmio de participação. Com 2 ou mais, o prêmio é completo!');
    st.top.slice(0, solo ? 1 : 3).forEach((e, i) => {
      const u = db.find(e.name); if (!u) return;
      // prêmio cresce com o nível e com a qualidade do exemplar (um peixinho de 20% não paga quase nada)
      const prize = Math.round((300 + u.profile.level * 90) * [1, 0.6, 0.3][i] * Math.max(0.15, e.score / 100) * (solo ? 0.25 : 1) / 10) * 10;
      u.profile.money += prize;
      if (i === 0 && !solo) u.profile.stats.tourneyWins = (u.profile.stats.tourneyWins || 0) + 1;
      sysChat(`${['🥇', '🥈', '🥉'][i]} ${e.name} — ${FISH_BY_ID[e.fish].name} de ${fmtWeight(e.w)} (${e.score}%) · prêmio ${prize} moedas`);
      const S = byUser.get(db.key(e.name));
      if (S) { note(S, 'prize', { place: i + 1, prize }); checkAch(S); sendProfile(S); }
    });
    db.touch();
    io.emit('tourney', tourneyState());
  }
}, 1000);

// ---------------- ranking ----------------
let lbCache = null, lbAt = 0;
function leaderboard() {
  if (lbCache && Date.now() - lbAt < 15000) return lbCache;
  const all = Object.values(db.users).map((u) => ({
    name: u.name, level: u.profile.level, xp: u.profile.xp, biggest: u.profile.stats.biggest, biggestFish: u.profile.stats.biggestFish,
    species: Object.keys(u.profile.dex).length, earned: u.profile.stats.earned, caught: u.profile.stats.caught,
  }));
  const top = (cmp) => [...all].sort(cmp).slice(0, 10);
  lbCache = {
    level: top((a, b) => b.level - a.level || b.xp - a.xp),
    biggest: top((a, b) => b.biggest - a.biggest).filter((e) => e.biggest > 0),
    species: top((a, b) => b.species - a.species || b.caught - a.caught),
    earned: top((a, b) => b.earned - a.earned),
  };
  lbAt = Date.now();
  return lbCache;
}

// ---------------- chat ----------------
function pushChat(msg) { chatLog.push(msg); if (chatLog.length > 40) chatLog.shift(); io.to('game').emit('chat', msg); }
function sysChat(text) { pushChat({ sys: true, text, t: Date.now() }); }

// ---------------- pesca ----------------
function rollFish(p, zone, inBoat) {
  const g = gear(p);
  const frac = dayFrac(Date.now());
  const night = isNight(frac);
  const luck = g.bait.luck * (1 + p.level * 0.004) * (weather === 'tempestade' ? 1.3 : weather === 'chuva' ? 1.1 : 1) * (inBoat ? 1.15 : 1);
  const cands = FISH.filter((f) => f.zone === zone);
  const weights = cands.map((f) => {
    let w = RARITIES[f.rarity].weight * Math.pow(luck, RARITY_ORDER.indexOf(f.rarity) * 0.55);
    const ri = RARITY_ORDER.indexOf(f.rarity);
    w *= g.bait.tags.some((t) => f.diet.includes(t)) ? 3.2 : ri >= 3 ? 0.04 : 0.4; // os grandes só vêm na isca certa
    if (f.rarity === 'M' && weather === 'tempestade') w *= 3; // míticos gostam de tempestade
    if (f.time !== 'any') w *= (f.time === 'noite') === night ? 1.6 : 0.2;
    return w;
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  let f = cands[0];
  for (let i = 0; i < cands.length; i++) { r -= weights[i]; if (r <= 0) { f = cands[i]; break; } }
  const exp = Math.max(1.1, 2.5 - g.hook.big * 2.2 - (g.bait.tags.includes('isca_viva') ? 0.3 : 0));
  let w = f.minW + (f.maxW - f.minW) * Math.pow(Math.random(), exp);
  w = w < 1 ? Math.round(w * 1000) / 1000 : Math.round(w * 100) / 100;
  return { f, w };
}
function biteDelay(p, inBoat) {
  const g = gear(p);
  const frac = dayFrac(Date.now());
  let t = rnd(4, 12) * g.bait.speed / g.line.stealth;
  if (weather === 'chuva' || weather === 'tempestade') t *= 0.8;
  if (isGoldenHour(frac)) t *= 0.75;
  if (inBoat) t *= 0.8;
  return Math.max(2.5, t) * 1000;
}
function clearFishing(S) { if (S.fish?.timer) clearTimeout(S.fish.timer); S.fish = null; }
function fallbackBait(p) { if (p.equip.bait !== 'pao' && !(p.baits[p.equip.bait] > 0)) { delete p.baits[p.equip.bait]; p.equip.bait = 'pao'; return true; } return false; }

function onBite(S) {
  const p = S.user.profile, fs = S.fish;
  if (!fs || fs.state !== 'wait') return;
  const g = gear(p);
  const { f, w } = rollFish(p, fs.zone, fs.inBoat);
  if (!g.bait.lure && g.bait.id !== 'pao') { p.baits[g.bait.id] = (p.baits[g.bait.id] || 1) - 1; }
  const force = fishForce(f, w), cap = gearCapacity(g.rod, g.reel, g.line);
  const window = 1.15 * g.hook.hold + 0.25;
  Object.assign(fs, { state: 'bite', f, w, force, cap, biteAt: Date.now(), window, baitId: g.bait.id, lure: g.bait.lure });
  S.socket.emit('bite', {
    force, cap, fight: f.fight, window, hold: g.hook.hold, control: g.rod.control,
    speed: g.reel.speed, smooth: g.reel.kind === 'molinete' ? 1.18 : 1, big: Math.min(1, Math.pow(w, 0.4) / 12),
  });
  fs.timer = setTimeout(() => { if (S.fish === fs && fs.state === 'bite') { clearFishing(S); S.socket.emit('miss'); if (fallbackBait(p)) note(S, 'bait', {}); sendProfile(S); } }, window * 1000 + 900);
}

function landFish(S) {
  const p = S.user.profile, { f, w } = S.fish;
  const len = fishLength(f, w), value = fishValue(f, w), stars = fishStars(f, w), xp = fishXp(f, w);
  const entry = { uid: Math.random().toString(36).slice(2, 10), id: f.id, w, len, value, stars, t: Date.now() };
  const dex = p.dex[f.id];
  const isNew = !dex, isRecord = !!dex && w > dex.maxW;
  if (isNew) p.dex[f.id] = { n: 1, maxW: w, first: Date.now() };
  else { dex.n++; if (w > dex.maxW) dex.maxW = w; }
  p.stats.caught++;
  p.stats.byRarity[f.rarity] = (p.stats.byRarity[f.rarity] || 0) + 1;
  if (w > p.stats.biggest) { p.stats.biggest = w; p.stats.biggestFish = f.id; }
  const totalXp = xp + (isNew ? Math.round(xp * 1.5) : 0);
  S.pending = { entry, xp };
  questProgress(S, { catch: { f, w, stars } });
  addXp(S, totalXp);
  // torneio
  if (tourney.active) {
    const score = Math.round((w / f.maxW) * 1000) / 10;
    const cur = tourney.scores.get(S.user.name);
    if (!cur || score > cur.score) { tourney.scores.set(S.user.name, { score, w, fish: f.id }); io.emit('tourney', tourneyState()); }
  }
  checkAch(S);
  S.socket.emit('caught', { entry, isNew, isRecord, xp: totalXp, full: coolerFull(p) });
  S.socket.to('game').emit('pcatch', { sid: S.sid, fish: f.id, w });
  const ri = RARITY_ORDER.indexOf(f.rarity);
  if (ri >= 3) sysChat(`${ri >= 4 ? '🏆' : '🎣'} ${S.user.name} pescou ${f.name} (${RARITIES[f.rarity].name}) de ${fmtWeight(w)}!`);
  clearFishing(S);
  if (fallbackBait(p)) note(S, 'bait', {});
  sendProfile(S);
}

function resolvePending(S, keep) {
  const p = S.user.profile, pend = S.pending;
  if (!pend) return;
  S.pending = null;
  if (keep && !coolerFull(p)) p.cooler.push(pend.entry);
  else { p.stats.released = (p.stats.released || 0) + 1; addXp(S, Math.max(1, Math.round(pend.xp * 0.6))); checkAch(S); }
}

function nearShop(S, id) { const s = SHOPS.find((x) => x.id === id); return Math.hypot(S.x - s.x, S.z - s.z) < 22; }

// ---------------- sockets ----------------
const NAME_RE = /^[A-Za-zÀ-ÿ0-9_]{3,16}$/;
const authTries = new Map(); // IP -> tentativas recentes
io.on('connection', (rawSocket) => {
  let S = null;
  const ip = rawSocket.handshake.address || '?';
  const limited = () => { const n = (authTries.get(ip) || 0) + 1; authTries.set(ip, n); setTimeout(() => { const v = authTries.get(ip) - 1; if (v <= 0) authTries.delete(ip); else authTries.set(ip, v); }, 30000); return n > 10; };
  // nenhum pacote malformado pode derrubar o servidor: todo handler roda protegido
  const socket = new Proxy(rawSocket, { get(t, k) {
    if (k !== 'on') { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }
    return (ev, fn) => t.on(ev, (...a) => { try { fn(...a); } catch (e) { console.error(`[erro] evento "${ev}":`, e); const ack = a[a.length - 1]; if (typeof ack === 'function') { try { ack({ err: 'Erro interno.' }); } catch { /* ignora */ } } } });
  } });

  function enter(user, token, announce = true) {
    const key = db.key(user.name);
    const old = byUser.get(key);
    if (old) { old.socket.emit('kicked', 'Sua conta entrou em outro lugar.'); leave(old); old.socket.disconnect(true); }
    const p = user.profile;
    ensureQuests(p);
    fallbackBait(p);
    if (!Array.isArray(p.hotbar)) p.hotbar = [];
    // volta de onde saiu — se o lugar ainda for válido (terra firme/píer, ou água navegável com o barco equipado)
    let start = { x: SPAWN.x, z: SPAWN.z, ry: 0, boat: false };
    const lp = p.pos;
    if (lp && Number.isFinite(lp.x) && Number.isFinite(lp.z) && Math.hypot(lp.x, lp.z) < WORLD_R) {
      const dry = height(lp.x, lp.z) > -0.8 || !!platformAt(lp.x, lp.z);
      const boat = p.equip.boat ? BY_ID.boat[p.equip.boat] : null, zn = zoneAt(lp.x, lp.z);
      if (dry) start = { x: lp.x, z: lp.z, ry: num(lp.ry), boat: false };
      else if (lp.boat && boat && height(lp.x, lp.z) < -0.85 && zn && boat.zones.includes(zn)) start = { x: lp.x, z: lp.z, ry: num(lp.ry), boat: true };
    }
    S = { sid: nextSid++, socket, user, x: start.x, y: 2, z: start.z, ry: 0, anim: 0, boat: 0, bs: 0, bx: 0, bz: 0, fish: null, pending: null, lastChat: 0, moveAt: Date.now(), fresh: true };
    S.held = null; cleanHotbar(S);
    sessions.set(socket.id, S); byUser.set(key, S);
    user.lastSeen = Date.now();
    socket.join('game');
    socket.emit('init', {
      sid: S.sid, token, profile: viewProfile(user),
      players: [...sessions.values()].filter((o) => o !== S).map(pubInfo),
      now: Date.now(), weather, chat: chatLog, tourney: tourneyState(), spawn: start,
    });
    socket.to('game').emit('join', pubInfo(S));
    if (announce) sysChat(`👋 ${user.name} chegou à ilha.`);
    db.touch();
  }
  const pubInfo = (o) => ({ sid: o.sid, name: o.user.name, level: o.user.profile.level, look: o.user.profile.look, rod: o.user.profile.equip.rod, boat: o.user.profile.equip.boat, held: heldInfo(o), norod: !!o.noRod });

  socket.on('register', (d, ack) => {
    if (typeof ack !== 'function' || S) return;
    if (limited()) return ack({ err: 'Muitas tentativas. Aguarde um pouco.' });
    const name = String(d?.name || '').trim(), pass = String(d?.pass || '');
    if (!NAME_RE.test(name)) return ack({ err: 'Nome inválido: use 3 a 16 letras, números ou _.' });
    if (pass.length < 4 || pass.length > 72) return ack({ err: 'A senha precisa ter entre 4 e 72 caracteres.' });
    if (db.find(name)) return ack({ err: 'Esse nome já está em uso.' });
    const { salt, hash } = hashPassword(pass);
    const token = newToken();
    const user = { name, salt, hash, tokens: [hashToken(token)], created: Date.now(), lastSeen: Date.now(), profile: newProfile(cleanLook(d.look)) };
    db.users[db.key(name)] = user;
    db.flush();
    ack({ ok: true }); enter(user, token);
  });
  socket.on('login', (d, ack) => {
    if (typeof ack !== 'function' || S) return;
    if (limited()) return ack({ err: 'Muitas tentativas. Aguarde um pouco.' });
    const user = db.find(String(d?.name || ''));
    if (!user || !checkPassword(String(d?.pass || ''), user.salt, user.hash)) return ack({ err: 'Nome ou senha incorretos.' });
    const token = newToken();
    user.tokens = [...(user.tokens || []), hashToken(token)].slice(-5);
    ack({ ok: true }); enter(user, token);
  });
  socket.on('resume', (d, ack) => {
    if (typeof ack !== 'function' || S) return;
    if (limited()) return ack({ err: 'Aguarde.' });
    const user = db.find(String(d?.name || ''));
    const token = String(d?.token || '');
    if (!user || !token || !(user.tokens || []).includes(hashToken(token))) return ack({ err: 'Sessão expirada.' });
    ack({ ok: true }); enter(user, token, Date.now() - (user.lastSeen || 0) > 60000);
  });
  socket.on('logout', () => {
    if (!S) return;
    S.user.tokens = [];
    leave(S); S = null; db.touch();
  });

  // movimento: [x,y,z,ry,anim,boat,bs,bx,bz]
  socket.on('m', (a) => {
    if (!S || !Array.isArray(a)) return;
    const nx = clamp(num(a[0]), -WORLD_R, WORLD_R), nz = clamp(num(a[2]), -WORLD_R, WORLD_R);
    const boatDef = a[5] && S.user.profile.equip.boat ? BY_ID.boat[S.user.profile.equip.boat] : null;
    // anti-teleporte: só aceita deslocamentos possíveis (a pé ou no barco). Exceções: voltar à vila (H) e a posição inicial ao reconectar.
    const now = Date.now(), dt = Math.min(4, (now - S.moveAt) / 1000), step = Math.hypot(nx - S.x, nz - S.z);
    const home = Math.hypot(nx - SPAWN.x, nz - SPAWN.z) < 4;
    if (!Number.isFinite(a[0]) || !Number.isFinite(a[2])) return;
    const maxStep = (boatDef ? boatDef.speed * 1.25 : 11.5) * dt + 26; // +26: embarcar/desembarcar num píer
    S.moveAt = now;
    if (step > maxStep && !home && !S.fresh && !DEV) { S.strikes = (S.strikes || 0) + 1; if (S.strikes % 20 === 1) socket.emit('rubber', [S.x, S.z]); return; }
    // sem barco não se anda sobre água funda
    if (!boatDef && height(nx, nz) < -1.6 && !platformAt(nx, nz) && !DEV) { if (!S.fresh) { socket.emit('rubber', [S.x, S.z]); return; } }
    S.fresh = false;
    S.x = nx; S.y = clamp(num(a[1]), -5, 60); S.z = nz;
    S.ry = num(a[3]); S.anim = num(a[4]) | 0; S.boat = boatDef ? 1 : 0;
    S.bs = num(a[6]) | 0; S.bx = num(a[7]); S.bz = num(a[8]);
  });

  socket.on('cast', (d, ack) => {
    if (!S || typeof ack !== 'function') return;
    if (S.pending) resolvePending(S, true);
    clearFishing(S);
    setHeld(S, null); // para pescar é preciso estar com a vara na mão
    const p = S.user.profile, g = gear(p);
    const x = num(d?.x, NaN), z = num(d?.z, NaN);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return ack({ err: 'Arremesso inválido.' });
    if (Math.hypot(x - S.x, z - S.z) > castDistance(g.rod, g.reel) * 1.15 + 5) return ack({ err: 'Longe demais.' });
    const zone = zoneAt(x, z);
    if (!zone) return ack({ err: 'A isca precisa cair na água.' });
    const inWater = height(S.x, S.z) < -1.2 && !platformAt(S.x, S.z);
    if (inWater) {
      if (!g.boat) return ack({ err: 'Você precisa de um barco.' });
      const pz = zoneAt(S.x, S.z);
      if (pz && !g.boat.zones.includes(pz)) return ack({ err: 'Seu barco não aguenta estas águas.' });
    }
    if (!SHORE_ZONES.includes(zone) && !(g.boat && g.boat.zones.includes(zone))) return ack({ err: `Para pescar em ${ZONES[zone].name} você precisa de um barco que navegue lá.` });
    if (fallbackBait(p)) { note(S, 'bait', {}); sendProfile(S); }
    const afloat = inWater && !!g.boat;
    S.fish = { state: 'wait', x, z, zone, timer: null, inBoat: afloat, dist0: Math.hypot(x - S.x, z - S.z) };
    S.fish.timer = setTimeout(() => onBite(S), biteDelay(p, afloat));
    ack({ ok: true, zone, depth: Math.round(-height(x, z)) });
  });
  socket.on('reel', () => {
    if (!S || !S.fish) return;
    if (S.fish.state === 'fight') S.user.profile.stats.lost++;
    clearFishing(S);
  });
  socket.on('hook', (ack) => {
    if (!S || typeof ack !== 'function') return;
    const fs = S.fish;
    if (!fs || fs.state !== 'bite' || Date.now() - fs.biteAt > fs.window * 1000 + 800) return ack({ ok: false });
    clearTimeout(fs.timer);
    fs.state = 'fight'; fs.hookAt = Date.now();
    // segurança: luta abandonada
    fs.timer = setTimeout(() => { if (S && S.fish === fs) clearFishing(S); }, 6 * 60e3);
    ack({ ok: true, fish: fs.f.id, w: fs.w });
    socket.to('game').emit('pfight', { sid: S.sid, fish: fs.f.id, w: fs.w });
  });
  socket.on('fightEnd', (d, ack) => {
    if (!S || typeof ack !== 'function') return;
    const fs = S.fish, p = S.user.profile;
    if (!fs || fs.state !== 'fight') return ack({ ok: false });
    const ratio = fs.force / fs.cap;
    // tempo mínimo fisicamente possível: recolher a linha na velocidade máxima do carretel (com folga de rede)
    const reelMs = Math.max(0, (Math.max(4, fs.dist0) - 2.6) / (gear(p).reel.speed * 2.6)) * 1000;
    const minT = Math.max(250, reelMs * 0.7 + (ratio > 0.6 ? 1500 : 0));
    const legit = d?.win && Date.now() - fs.hookAt >= minT && ratio <= 2.8;
    if (legit) { ack({ ok: true, win: true }); landFish(S); return; }
    p.stats.lost++;
    let lostLure = false;
    if (d?.reason === 'break' && fs.lure && fs.baitId !== 'pao' && p.baits[fs.baitId] > 0) { p.baits[fs.baitId]--; lostLure = true; }
    clearFishing(S);
    const changed = fallbackBait(p);
    ack({ ok: true, win: false, lostLure, hint: ratio > 1.6 ? 'gear' : null });
    if (changed) note(S, 'bait', {});
    sendProfile(S);
  });
  socket.on('decide', (d) => { if (S && S.pending) { resolvePending(S, !!d?.keep); sendProfile(S); } });

  socket.on('buy', (d, ack) => {
    if (!S || typeof ack !== 'function') return;
    const p = S.user.profile, kind = String(d?.kind || ''), id = String(d?.id || '');
    if (kind !== 'cooler' && !KINDS.has(kind)) return ack({ err: 'Item inexistente.' });
    if (kind === 'cooler') {
      if (!nearShop(S, 'peixaria')) return ack({ err: 'Vá até a Peixaria.' });
      const next = COOLERS[p.coolerLevel + 1];
      if (!next) return ack({ err: 'Você já tem o melhor.' });
      if (p.money < next.price) return ack({ err: 'Moedas insuficientes.' });
      p.money -= next.price; p.coolerLevel++;
      ack({ ok: true }); return sendProfile(S);
    }
    const item = Object.hasOwn(BY_ID[kind], id) ? BY_ID[kind][id] : null;
    if (!item) return ack({ err: 'Item inexistente.' });
    if (!nearShop(S, kind === 'boat' ? 'estaleiro' : 'loja')) return ack({ err: kind === 'boat' ? 'Vá até o Estaleiro.' : 'Vá até a Loja de Pesca.' });
    if (p.level < item.level) return ack({ err: `Requer nível ${item.level}.` });
    if (kind === 'bait') {
      if (id === 'pao') return ack({ err: 'A massa de pão é gratuita.' });
      const qty = clamp(Math.floor(num(d.qty, 1)), 1, 99);
      const have = p.baits[id] || 0;
      if (have + qty > 999) return ack({ err: 'Limite de 999 por isca.' });
      if (p.money < item.price * qty) return ack({ err: 'Moedas insuficientes.' });
      p.money -= item.price * qty; p.baits[id] = have + qty;
      if (p.equip.bait === 'pao') p.equip.bait = id;
    } else {
      if (p.owned[kind].includes(id)) return ack({ err: 'Você já tem este item.' });
      if (p.money < item.price) return ack({ err: 'Moedas insuficientes.' });
      p.money -= item.price; p.owned[kind].push(id); p.equip[kind] = id;
      if (kind === 'rod' || kind === 'boat') socket.to('game').emit('pinfo', { sid: S.sid, rod: p.equip.rod, boat: p.equip.boat });
    }
    checkAch(S);
    ack({ ok: true }); sendProfile(S);
  });
  socket.on('equip', (d) => {
    if (!S) return;
    const p = S.user.profile, kind = String(d?.kind || ''), id = d?.id == null ? null : String(d.id);
    if (S.fish || !KINDS.has(kind)) return;
    if (kind === 'bait') { if (id === 'pao' || (Object.hasOwn(BY_ID.bait, id ?? '') && p.baits[id] > 0)) p.equip.bait = id; }
    else if (kind === 'boat' && id === null) p.equip.boat = null;
    else if (Array.isArray(p.owned[kind]) && p.owned[kind].includes(id)) p.equip[kind] = id;
    else return;
    if (kind === 'rod' || kind === 'boat') socket.to('game').emit('pinfo', { sid: S.sid, rod: p.equip.rod, boat: p.equip.boat });
    sendProfile(S);
  });
  socket.on('sell', (d, ack) => {
    if (!S || typeof ack !== 'function') return;
    if (!nearShop(S, 'peixaria')) return ack({ err: 'Vá até a Peixaria.' });
    const p = S.user.profile;
    if (S.pending) resolvePending(S, true);
    const uids = d?.uids === 'all' ? null : new Set(Array.isArray(d?.uids) ? d.uids.map(String) : []);
    let total = 0, n = 0;
    p.cooler = p.cooler.filter((e) => { if (!uids || uids.has(e.uid)) { total += e.value; n++; return false; } return true; });
    if (!n) return ack({ err: 'Nada para vender.' });
    p.money += total; p.stats.sold += n; p.stats.earned += total;
    cleanHotbar(S);
    questProgress(S, { earn: total });
    checkAch(S);
    ack({ ok: true, total, n }); sendProfile(S);
  });
  // hotbar: slot 0..8 (teclas 2..9,0) recebe um peixe da caixa, ou null para esvaziar
  socket.on('hotbar', (d) => {
    if (!S) return;
    const p = S.user.profile, slot = Math.floor(num(d?.slot, -1)), uid = d?.uid == null ? null : String(d.uid);
    if (slot < 0 || slot >= HOTBAR_FISH) return;
    cleanHotbar(S);
    if (uid !== null && !p.cooler.some((e) => e.uid === uid)) return;
    if (uid !== null) p.hotbar = p.hotbar.map((u) => (u === uid ? null : u)); // um peixe ocupa um slot só
    if (uid === null && S.held === p.hotbar[slot]) setHeld(S, null);
    p.hotbar[slot] = uid;
    sendProfile(S);
  });
  // segurar: 0 = vara, 1..9 = peixe daquele slot da hotbar
  socket.on('hold', (n) => {
    if (!S || S.fish) return;
    const slot = Math.floor(num(n, 0));
    cleanHotbar(S);
    setHeld(S, slot >= 1 && slot <= HOTBAR_FISH ? S.user.profile.hotbar[slot - 1] : null, slot < 0); // -1 = mãos vazias (vara guardada)
  });
  socket.on('questClaim', (i) => {
    if (!S) return;
    const p = S.user.profile; ensureQuests(p);
    const q = p.quests.list[i | 0];
    if (!q || q.claimed || q.prog < q.goal) return;
    q.claimed = true; p.money += q.money; addXp(S, q.xp);
    checkAch(S); sendProfile(S);
  });
  socket.on('look', (l) => {
    if (!S) return;
    S.user.profile.look = cleanLook(l);
    io.to('game').emit('pinfo', { sid: S.sid, look: S.user.profile.look });
    sendProfile(S);
  });
  socket.on('chat', (text) => {
    if (!S) return;
    const now = Date.now();
    if (now - S.lastChat < 700) return;
    S.lastChat = now;
    if (typeof text !== 'string') return;
    text = text.replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) return;
    pushChat({ name: S.user.name, level: S.user.profile.level, text, t: now, sid: S.sid });
  });
  socket.on('leaderboard', (ack) => { if (typeof ack === 'function') ack(leaderboard()); });

  function leave(s) {
    if (!sessions.has(s.socket.id)) return;
    if (s.pending) resolvePending(s, true);
    clearFishing(s);
    if (!s.fresh) s.user.profile.pos = { x: Math.round(s.x * 10) / 10, z: Math.round(s.z * 10) / 10, ry: Math.round(s.ry * 100) / 100, boat: !!s.boat };
    sessions.delete(s.socket.id);
    if (byUser.get(db.key(s.user.name)) === s) byUser.delete(db.key(s.user.name));
    s.user.lastSeen = Date.now();
    s.socket.leave('game');
    io.to('game').emit('leave', s.sid);
    db.touch();
  }
  socket.on('disconnect', () => { if (S) { leave(S); S = null; } });
});

// snapshot de posições 10x por segundo
const r2 = (v) => Math.round(v * 100) / 100;
setInterval(() => {
  if (sessions.size < 2) return;
  const snap = [];
  for (const s of sessions.values()) snap.push([s.sid, r2(s.x), r2(s.y), r2(s.z), r2(s.ry), s.anim, s.boat, s.bs, r2(s.bx), r2(s.bz)]);
  io.to('game').volatile.emit('s', snap);
}, 100);

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { db.flush(); process.exit(0); });

server.listen(PORT, () => {
  console.log(`\n  🎣 Maré Alta rodando em http://localhost:${PORT}`);
  console.log(`     ${FISH.length} espécies · ${Object.keys(db.users).length} conta(s) · dia de ${DAY_LEN / 60} min\n`);
});
