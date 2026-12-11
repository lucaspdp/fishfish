// Efeitos sonoros sintetizados (WebAudio) — sem arquivos externos.
let ctx = null, master = null, muted = localStorage.getItem('mare.mute') === '1', noiseBuf = null, amb = null;

function ensure() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ambiente: mar
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    amb = ctx.createGain(); amb.gain.value = 0.06;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 0.035; lfo.connect(lg).connect(amb.gain); lfo.start();
    src.connect(f).connect(amb).connect(master); src.start();
  } catch { return false; }
  return true;
}
export function unlockAudio() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }
export function toggleMute() { muted = !muted; localStorage.setItem('mare.mute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 0.5; return muted; }

function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', at = 0, slide = 0 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const S = {
  ui: () => tone(660, 0.06, { type: 'triangle', vol: 0.08 }),
  error: () => { tone(200, 0.12, { type: 'square', vol: 0.06 }); tone(150, 0.16, { type: 'square', vol: 0.06, at: 0.1 }); },
  coin: () => { tone(988, 0.08, { type: 'square', vol: 0.06 }); tone(1319, 0.22, { type: 'square', vol: 0.06, at: 0.07 }); },
  cast: () => noise(0.4, { vol: 0.16, freq: 600, slide: 2600, q: 2 }),
  splash: () => { noise(0.45, { vol: 0.22, freq: 1800, slide: -1300, q: 0.6 }); tone(160, 0.2, { vol: 0.1, slide: -90 }); },
  bigsplash: () => { noise(0.9, { vol: 0.32, freq: 1400, slide: -1100, q: 0.5 }); tone(110, 0.4, { vol: 0.16, slide: -60 }); },
  nibble: () => tone(520, 0.05, { vol: 0.05 }),
  bite: () => { tone(880, 0.09, { type: 'triangle', vol: 0.2 }); tone(1175, 0.09, { type: 'triangle', vol: 0.2, at: 0.09 }); tone(1568, 0.16, { type: 'triangle', vol: 0.2, at: 0.18 }); },
  hook: () => { noise(0.12, { vol: 0.2, freq: 3000, q: 3 }); tone(300, 0.15, { type: 'sawtooth', vol: 0.08, slide: 200 }); },
  reel: () => noise(0.025, { vol: 0.07, freq: 3400, q: 6 }),
  strain: () => tone(90 + Math.random() * 30, 0.12, { type: 'sawtooth', vol: 0.05 }),
  warn: () => { tone(1400, 0.09, { type: 'square', vol: 0.09 }); tone(1400, 0.09, { type: 'square', vol: 0.09, at: 0.14 }); tone(1400, 0.09, { type: 'square', vol: 0.09, at: 0.28 }); },
  snap: () => { noise(0.1, { vol: 0.35, freq: 4000, q: 1 }); tone(700, 0.25, { type: 'sawtooth', vol: 0.12, slide: -600 }); },
  escape: () => { tone(500, 0.2, { vol: 0.12, slide: -300 }); },
  catch: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.16, at: i * 0.09 })),
  rare: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 0.4, { type: 'triangle', vol: 0.16, at: i * 0.1 }); tone(f * 2, 0.3, { vol: 0.05, at: i * 0.1 }); }),
  level: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'square', vol: 0.07, at: i * 0.12 })),
  thunder: () => { noise(2.2, { vol: 0.4, freq: 180, slide: -120, type: 'lowpass', q: 0.4 }); },
  motor: () => tone(70, 0.1, { type: 'sawtooth', vol: 0.025 }),
  chat: () => tone(1200, 0.04, { vol: 0.04 }),
};
export function sfx(name) { if (!ctx || muted || ctx.state !== 'running') return; try { S[name]?.(); } catch { /* áudio é opcional */ } }
