// Física da briga com o peixe — função pura, usada pelo cliente (e por simulações de balanceamento).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const between = (r, a, b) => a + r() * (b - a);

// p: { dist, force, cap, fight, w, len, hold, control, smooth, speed, maxLine }
export function newFight(p, rnd = Math.random) {
  const ratio = p.force / p.cap;
  // peixe pesado e descansado não vem "no braço": precisa cansar primeiro
  const res = clamp(Math.log10(1 + p.w) / 3.4, 0, 0.85);
  return {
    ...p, ratio, res, dist: Math.max(4, p.dist), T: 0.4, st: 1, mode: 'rest', modeT: 0.8, side: rnd() < 0.5 ? -1 : 1, sideT: 2,
    slack: 0, wear: 0, wearMax: 0.55 * p.control + 0.35, ang: 0, t: 0, jump: null, jumps: 0, shakeT: 1, zone: false, counter: false,
    stamT: (3.5 + 9 * Math.sqrt(ratio)) * (1 + res * 4),
  };
}

// input: { reeling: bool, key: -1|0|1 }. Devolve { ev: [...], end: null|'win'|'break'|'escape'|'spool'|'throw' }
export function stepFight(fs, dt, input, rnd = Math.random) {
  const ev = [];
  const { reeling, key } = input;
  fs.t += dt;
  // --- salto: avisa antes (0,6 s), depois o peixe fica no ar
  if (fs.jump) {
    const j = fs.jump;
    if (j.warn > 0) { j.warn -= dt; if (j.warn <= 0) { ev.push('jump'); fs.jumps++; } }
    else {
      j.t += dt; if (reeling) j.reel += dt;
      if (j.t >= j.dur) {
        ev.push('land'); fs.jump = null;
        // recolheu durante o salto: o peixe sacode a cabeça e pode cuspir o anzol
        if (j.reel > j.dur * 0.5 && fs.ratio > 0.4 && rnd() < 0.3) return { ev, end: 'throw' };
        if (j.reel < j.dur * 0.2) fs.st = Math.max(0, fs.st - 0.06); // aliviou certo: ele se cansa sozinho
      }
    }
  }
  const airborne = !!fs.jump && fs.jump.warn <= 0;
  // --- corrida / descanso
  fs.modeT -= dt;
  if (fs.modeT <= 0 && !fs.jump) {
    if (fs.mode === 'rest') {
      fs.mode = 'run'; fs.modeT = between(rnd, 1.1, 2.6) * Math.sqrt(fs.fight) * (0.5 + 0.5 * fs.st); ev.push('run');
      if (fs.st > 0.15 && rnd() < clamp(0.2 + fs.fight * 0.25, 0, 0.8)) { fs.jump = { warn: 0.6, t: 0, dur: 0.85 + fs.len * 0.08, h: clamp(0.9 + fs.len * 0.9, 1, 3.6), reel: 0 }; ev.push('warn'); }
    } else { fs.mode = 'rest'; fs.modeT = between(rnd, 1.4, 3.0) + (1 - fs.st) * 1.5; }
  }
  // --- cabeçadas durante a corrida: trancos na linha
  fs.shakeT -= dt;
  if (fs.mode === 'run' && fs.shakeT <= 0 && !fs.jump) { fs.shakeT = between(rnd, 0.7, 1.6); fs.T += (0.05 + 0.1 * rnd()) * Math.min(1, 0.25 + fs.ratio * 0.6) * (0.4 + 0.6 * fs.st); ev.push('shake'); }
  fs.sideT -= dt; if (fs.sideT <= 0) { fs.side *= -1; fs.sideT = between(rnd, 1.6, 3.6); }
  const run = fs.mode === 'run';
  const counter = key !== 0 && key === -fs.side;
  fs.counter = counter;
  // --- tensão
  const pull = fs.ratio * (0.45 + 0.55 * fs.st) * (run ? 1.5 * Math.pow(fs.fight, 0.3) : 0.55) * (counter ? 0.8 : run ? 1.12 : 1);
  const target = reeling ? Math.min(1.7, 0.36 + pull * 0.78 + (airborne ? 0.5 * Math.min(1, fs.ratio) : 0)) : clamp(pull * 0.36 - 0.1, 0, 1.3);
  const rate = target > fs.T ? ((1.0 + pull) / (fs.control * fs.smooth)) * (airborne && reeling ? 2 : 1) : 1.25;
  fs.T += clamp(target - fs.T, -rate * dt, rate * dt);
  // --- linha
  if (reeling) { const gain = 1.12 - Math.min(1.3, pull); fs.dist -= fs.speed * 2.3 * gain * (gain > 0 ? 1 - fs.res * fs.st : 1) * dt; }
  else fs.dist += (run ? 2.5 + Math.min(4, fs.ratio * 2) : 0.35) * (0.3 + 0.7 * fs.st) * dt;
  // --- fôlego: cansa mais rápido na "zona de cansaço" (tensão alta, mas sem estourar)
  fs.zone = fs.T >= 0.55 && fs.T <= 0.9;
  fs.st = Math.max(0, fs.st - (dt * (fs.zone ? 1.5 : 0.6) * (fs.T * 0.95 + 0.04) * (counter ? 1.5 : 1)) / fs.stamT);
  // --- desgaste da linha: cada instante acima do limite soma e não volta
  if (fs.T >= 1) fs.wear += dt * (1 + (fs.T - 1) * 2); else fs.wear = Math.max(0, fs.wear - dt * 0.3);
  if (fs.T < 0.12 && !airborne) fs.slack += dt; else fs.slack = Math.max(0, fs.slack - dt * 0.8);
  fs.ang += (fs.side * 0.55 - fs.ang) * Math.min(1, dt * 0.9);
  let end = null;
  if (fs.dist <= 2.6) end = 'win';
  else if (fs.wear > fs.wearMax) end = 'break';
  else if (fs.slack > 1.7 * fs.hold) end = 'escape';
  else if (fs.dist > fs.maxLine) end = 'spool';
  return { ev, end };
}
