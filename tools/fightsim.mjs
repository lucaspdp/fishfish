// Simulação de balanceamento da briga. Uso: node tools/fightsim.mjs
import { newFight, stepFight } from '../shared/fight.js';
function mul(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bots = {
  segura: () => ({ reeling: true, key: 0 }),
  // solta perto do vermelho, reage com 0,2 s de atraso, ignora salto e A/D
  basico: (fs, m) => ({ reeling: m.T < 0.9, key: 0 }),
  // joga certo: zona de cansaço, solta no salto, contra o lado
  bom: (fs, m) => ({ reeling: !m.jump && m.T < 0.84, key: -m.side }),
};
function run(bot, ratio, w, n = 300) {
  let win = 0, time = 0; const ends = {};
  for (let i = 0; i < n; i++) {
    const r = mul(i * 7919 + 13);
    const fs = newFight({ dist: 22, force: ratio, cap: 1, fight: 1.6, w, len: 1, hold: 1.2, control: 1.3, smooth: 1.1, speed: 2.8, maxLine: 130 }, r);
    const hist = []; let end = null;
    while (!end && fs.t < 600) {
      hist.push({ T: fs.T, jump: !!fs.jump, side: fs.side }); // atraso de reação de ~0,2 s
      const m = hist[Math.max(0, hist.length - 7)];
      end = stepFight(fs, 1 / 30, bots[bot](fs, m), r).end;
    }
    end = end || 'timeout'; ends[end] = (ends[end] || 0) + 1;
    if (end === 'win') { win++; time += fs.t; }
  }
  return `${String(Math.round(win / n * 100)).padStart(3)}% ${win ? (time / win).toFixed(0).padStart(3) + 's' : '  - '} ${Object.entries(ends).filter(e=>e[0]!=='win').map(e=>e[0][0]+e[1]).join(',').padEnd(14)}`;
}
console.log('razão   peso |  segura      basico      bom');
for (const [ratio, w] of [[0.1, 0.1], [0.3, 0.5], [0.3, 30], [0.5, 2], [0.7, 5], [1.0, 5], [1.0, 80], [1.0, 800], [1.5, 20], [1.5, 400], [2.0, 50], [2.5, 100], [3.0, 100]])
  console.log(`${ratio.toFixed(1).padStart(4)} ${String(w).padStart(6)}kg | ${run('segura', ratio, w)}   ${run('basico', ratio, w)}   ${run('bom', ratio, w)}`);
