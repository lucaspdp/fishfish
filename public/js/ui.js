// Interface: login, HUD, painéis (mochila, lojas, fishpédia, missões, ranking, mapa), chat, cartão de captura.
import {
  FISH, FISH_BY_ID, RARITIES, RARITY_ORDER, ZONES, RODS, REELS, LINES, HOOKS, BAITS, BOATS, COOLERS, BY_ID, ACHIEVEMENTS, MAX_LEVEL,
  SHIRT_COLORS, HAT_STYLES, SKIN_TONES, HOTBAR_FISH, xpToNext, gearCapacity, castDistance, fmtWeight, fmtLen, fmtMoney, fishValue,
} from '/shared/data.js';
import { LAKE, MANGUE, REEF, POLAR, ABYSS, PLATFORMS, SHOPS, WORLD_R, isNight } from '/shared/world.js';
import { fishThumb } from './models.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c);
  return e;
};
const $ = (s) => document.querySelector(s);
const rc = (el, ...kids) => el.replaceChildren(...kids.flat(3).filter((c) => c != null && c !== false));
const TAGN = { massa: 'massas', minhoca: 'minhoca', camarao: 'camarão', sardinha: 'filé de peixe', lula: 'lula', isca_viva: 'isca viva', spinner: 'spinner', mosca: 'mosca', plug: 'plug', popper: 'popper', jig: 'jig' };
const WXI = { sol: ['☀️', 'Sol'], nublado: ['☁️', 'Nublado'], chuva: ['🌧️', 'Chuva'], tempestade: ['⛈️', 'Tempestade'], neblina: ['🌫️', 'Neblina'] };
const HATN = { palha: 'Chapéu de palha', bone: 'Boné', gorro: 'Gorro', nenhum: 'Sem chapéu' };
const kg = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('pt-BR');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function createUI({ socket, mapCanvas, hooks }) {
  const root = $('#ui');
  let P = null, panel = null, panelTab = {}, catchCb = null, dexSel = null, dexZone = 'all', lastZone = null, tourney = null, clockOff = 0;
  const ui = { blocking: () => !!panel || !!catchCb || !$('#auth').classList.contains('hidden') || document.activeElement === chatIn, panelOpen: () => panel };

  // ---------- toasts ----------
  const toasts = h('div', { id: 'toasts' });
  ui.toast = (text, kind = '', ms = 3200) => {
    const t = h('div', { class: `toast ${kind}` }, text); toasts.append(t);
    while (toasts.children.length > 5) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
  };

  // ---------- login ----------
  const look = { shirt: Math.floor(Math.random() * 8), hat: 0, skin: 1 };
  let mode = 'login';
  const fName = h('input', { maxlength: 16, autocomplete: 'username', placeholder: 'Seu nome de pescador' });
  const fPass = h('input', { type: 'password', maxlength: 72, autocomplete: 'current-password', placeholder: '••••' });
  const errEl = h('div', { class: 'err' });
  const lookBox = h('div', { class: 'hidden' });
  const swatch = (list, key, target, cb) => h('div', { class: 'swatches' }, list.map((c, i) => {
    const b = h('button', { type: 'button', class: (c.startsWith('#') ? '' : 'txt ') + (target[key] === i ? 'on' : ''), style: c.startsWith('#') ? `background:${c}` : '', onclick: () => { target[key] = i; [...b.parentNode.children].forEach((x, j) => x.classList.toggle('on', j === i)); cb?.(); } }, c.startsWith('#') ? '' : HATN[c]);
    return b;
  }));
  const lookPickers = (target, cb) => [
    h('label', { class: 'field' }, h('span', {}, 'Camisa'), swatch(SHIRT_COLORS, 'shirt', target, cb)),
    h('label', { class: 'field' }, h('span', {}, 'Chapéu'), swatch(HAT_STYLES, 'hat', target, cb)),
    h('label', { class: 'field' }, h('span', {}, 'Pele'), swatch(SKIN_TONES, 'skin', target, cb)),
  ];
  lookBox.append(...lookPickers(look, () => hooks.previewLook?.(look)));
  const tabL = h('button', { type: 'button', class: 'on', onclick: () => setMode('login') }, 'Entrar');
  const tabR = h('button', { type: 'button', onclick: () => setMode('register') }, 'Criar conta');
  const goBtn = h('button', { class: 'btn big', type: 'submit' }, 'Entrar na ilha');
  function setMode(m) { mode = m; tabL.classList.toggle('on', m === 'login'); tabR.classList.toggle('on', m === 'register'); lookBox.classList.toggle('hidden', m !== 'register'); goBtn.textContent = m === 'login' ? 'Entrar na ilha' : 'Criar conta e jogar'; errEl.textContent = ''; fPass.setAttribute('autocomplete', m === 'login' ? 'current-password' : 'new-password'); }
  const auth = h('div', { id: 'auth', class: 'hidden' }, h('form', {
    class: 'authbox', onsubmit: (e) => {
      e.preventDefault(); errEl.textContent = '';
      if (!socket.connected) { errEl.textContent = 'Sem conexão com o servidor.'; return; }
      goBtn.disabled = true;
      socket.emit(mode, { name: fName.value.trim(), pass: fPass.value, look }, (r) => { goBtn.disabled = false; if (r?.err) errEl.textContent = r.err; else localStorage.setItem('mare.name', fName.value.trim()); });
    },
  }, h('span', { class: 'logo' }, 'Maré Alta'), h('div', { class: 'tag' }, '80 espécies · 8 regiões · pesca multiplayer em mundo aberto'),
  h('div', { class: 'tabs' }, tabL, tabR),
  h('label', { class: 'field' }, h('span', {}, 'Nome'), fName), h('label', { class: 'field' }, h('span', {}, 'Senha'), fPass), lookBox, goBtn, errEl));
  ui.showAuth = (on) => { auth.classList.toggle('hidden', !on); if (on) { fName.value = localStorage.getItem('mare.name') || ''; setTimeout(() => (fName.value ? fPass : fName).focus(), 50); } };

  // ---------- HUD ----------
  const el = {};
  const me = h('div', { id: 'me', class: 'hud' },
    h('div', { class: 'row' }, el.lv = h('div', { class: 'lv' }, '1'), h('div', {}, el.nm = h('div', { class: 'nm' }), el.coin = h('div', { class: 'coin' }))),
    h('div', { class: 'xp' }, el.xp = h('i')), el.xpt = h('div', { class: 'sub' }));
  const gearbar = h('div', { id: 'gearbar', class: 'hud' });
  const mini = h('canvas', { id: 'minimap', width: 176, height: 176 });
  const env = h('div', { id: 'env', class: 'hud' }, mini, el.zone = h('div', { class: 'zone' }, '—'), el.info = h('div', { class: 'info' }));
  const menuDefs = [['bag', 'I', '🎒', 'Mochila'], ['dex', 'F', '📖', 'Fishpédia'], ['quests', 'J', '📜', 'Missões'], ['rank', 'R', '🏆', 'Ranking'], ['map', 'M', '🗺️', 'Mapa'], ['help', 'F1', '❔', 'Ajuda']];
  const menu = h('div', { id: 'menu', class: 'hud' }, menuDefs.map(([id, key, ic, name]) => el['m_' + id] = h('button', { onclick: () => ui.toggle(id) }, h('span', {}, ic), h('span', { class: 't' }, name), h('kbd', {}, key))));
  const prompt = h('div', { id: 'prompt', class: 'hud hidden' });
  const hint = h('div', { id: 'hint', class: 'hud' });
  const zoneBanner = h('div', { id: 'zonebanner' }, el.zb1 = h('h1'), el.zb2 = h('p'));
  const tourneyEl = h('div', { id: 'tourney', class: 'hud' });
  const power = h('div', { id: 'power', class: 'hud hidden' }, h('div', { class: 'track' }, el.pcover = h('div', { class: 'cover' })), h('div', { class: 'lbl' }, h('span', {}, 'perto'), el.plbl = h('span', {}, ''), h('span', {}, 'longe')));
  const bite = h('div', { id: 'bite', class: 'hidden' }, 'FISGUE!');
  const fight = h('div', { id: 'fight', class: 'hud hidden' },
    h('div', { class: 'top' }, el.fst = h('span', { class: 'st' }, 'Brigando…'), el.fdist = h('span', { class: 'dist' })),
    el.ften = h('div', { class: 'tension' }, el.fneedle = h('div', { class: 'needle' })),
    h('div', { class: 'lbls' }, h('span', {}, 'frouxa'), h('span', { style: 'margin-left:22%' }, 'cansa o peixe'), h('span', {}, 'arrebenta')),
    h('div', { class: 'bars2' }, h('div', {}, h('small', {}, 'fôlego do peixe'), h('div', { class: 'stam' }, el.fstam = h('i'))), h('div', {}, h('small', {}, 'desgaste da linha'), h('div', { class: 'stam wear' }, el.fwear = h('i')))),
    h('div', { class: 'arrows' }, el.fl = h('span', {}, '◀ A'), h('small', {}, 'segure: recolhe · faixa dourada cansa o peixe · SOLTE no salto'), el.fr = h('span', {}, 'D ▶')));
  const fishCamEl = h('div', { id: 'fishcam', class: 'hidden' }, h('span', {}, '🎥 câmera do peixe'));
  ui.setFishCam = (on) => fishCamEl.classList.toggle('hidden', !on);
  ui.fishCamRect = () => { if (fishCamEl.classList.contains('hidden')) return null; const r = fishCamEl.getBoundingClientRect(); return r.width > 10 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null; };
  const hotbar = h('div', { id: 'hotbar', class: 'hud' });
  ui.showHotbar = (on) => hotbar.classList.toggle('hidden', !on);
  ui.setHotbar = (p, sel) => {
    if (!p) return;
    const slots = [h('button', { class: 'hb' + (sel === 0 ? ' on' : ''), title: sel === 0 ? 'Vara na mão — aperte 1 para guardar' : 'Vara guardada — aperte 1 para pegar', onclick: () => hooks.selectSlot?.(0) }, h('kbd', {}, '1'), h('span', { class: 'ic' }, '🎣'))];
    for (let i = 0; i < HOTBAR_FISH; i++) {
      const uid = p.hotbar?.[i], e = uid && p.cooler.find((x) => x.uid === uid), f = e && FISH_BY_ID[e.id];
      slots.push(h('button', { class: 'hb' + (sel === i + 1 ? ' on' : '') + (f ? '' : ' empty'), style: f ? `--rc:${RARITIES[f.rarity].color}` : '', title: f ? `${f.name} · ${fmtWeight(e.w)}` : 'Vazio — escolha um peixe na Mochila', onclick: () => hooks.selectSlot?.(i + 1) },
        h('kbd', {}, i === 8 ? '0' : String(i + 2)), f ? h('img', { src: fishThumb(f), alt: '' }) : null, f ? h('small', {}, fmtWeight(e.w)) : null));
    }
    rc(hotbar, slots);
  };
  const chatLog = h('div', { id: 'chatlog' });
  const chatIn = h('input', { id: 'chatin', maxlength: 200, placeholder: 'Enter para conversar…', autocomplete: 'off' });
  chatIn.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { const t = chatIn.value.trim(); if (t) socket.emit('chat', t); chatIn.value = ''; chatIn.blur(); }
    else if (e.key === 'Escape') chatIn.blur();
  });
  const chat = h('div', { id: 'chat', class: 'hud' }, chatLog, chatIn);
  const panelEl = h('div', { id: 'panel', class: 'hidden', onmousedown: (e) => { if (e.target === panelEl) ui.close(); } });
  const catchEl = h('div', { id: 'catch', class: 'hidden' });
  const game = h('div', { id: 'hudroot', class: 'hidden', style: 'position:absolute;inset:0;pointer-events:none' });
  for (const c of [me, gearbar, env, menu, prompt, hint, zoneBanner, tourneyEl, power, bite, fight, chat, fishCamEl, hotbar]) { if (c !== zoneBanner && c !== bite && c !== fishCamEl) c.style.pointerEvents = 'auto'; game.append(c); }
  root.append(game, toasts, panelEl, catchEl, auth);
  ui.showGame = (on) => game.classList.toggle('hidden', !on);
  ui.focusChat = () => chatIn.focus();

  ui.addChat = (m) => {
    const atBottom = chatLog.scrollTop + chatLog.clientHeight >= chatLog.scrollHeight - 30;
    if (m.sys) chatLog.append(h('div', { class: 'sys' }, m.text));
    else chatLog.append(h('div', {}, h('span', { class: 'lv' }, `[${m.level}] `), h('span', { class: 'n' }, m.name + ': '), m.text));
    while (chatLog.children.length > 80) chatLog.firstChild.remove();
    if (atBottom) chatLog.scrollTop = chatLog.scrollHeight;
  };
  ui.setPrompt = (parts) => { // parts: [[tecla, texto], ...]
    const key = JSON.stringify(parts || 0);
    if (prompt.dataset.k === key) return; prompt.dataset.k = key;
    prompt.classList.toggle('hidden', !parts || !parts.length);
    rc(prompt, ...(parts || []).flatMap(([k, t], i) => [i ? '   ·   ' : '', h('span', { class: 'kbd' }, k), ' ', t]));
  };
  ui.setHint = (t) => { if (hint.textContent !== t) hint.textContent = t; hint.classList.toggle('hidden', !t); };
  ui.setZone = (z) => {
    el.zone.textContent = z ? ZONES[z].name : 'Terra firme';
    if (z && z !== lastZone) { el.zb1.textContent = ZONES[z].name; el.zb2.textContent = ZONES[z].tip; zoneBanner.classList.add('on'); clearTimeout(ui._zb); ui._zb = setTimeout(() => zoneBanner.classList.remove('on'), 3200); }
    if (z) lastZone = z;
  };
  ui.setClock = (frac, weather) => {
    const mins = Math.floor(frac * 1440), hh = String(Math.floor(mins / 60)).padStart(2, '0'), mm = String(mins % 60).padStart(2, '0');
    const w = WXI[weather] || WXI.sol;
    el.info.textContent = `${isNight(frac) && weather === 'sol' ? '🌙' : w[0]} ${hh}:${mm} · ${isNight(frac) && weather === 'sol' ? 'Noite' : w[1]}`;
  };
  ui.setPower = (p, lbl) => { power.classList.toggle('hidden', p == null); if (p != null) { el.pcover.style.width = `${(1 - p) * 100}%`; el.plbl.textContent = lbl || ''; } };
  ui.setBite = (on) => bite.classList.toggle('hidden', !on);
  ui.setFight = (f) => {
    fight.classList.toggle('hidden', !f); if (!f) return;
    el.fneedle.style.left = `${Math.min(100, f.tension * 84)}%`;
    el.ften.classList.toggle('shake', f.tension > 0.95);
    el.fstam.style.width = `${f.stamina * 100}%`; el.fwear.style.width = `${Math.min(100, f.wear * 100)}%`;
    el.fdist.textContent = `${f.dist.toFixed(1)} m de linha`;
    el.fst.textContent = f.warn ? 'VAI SALTAR — SOLTE A LINHA!' : f.jump ? 'NO AR! Não recolha!' : f.tension >= 1 ? 'VAI ARREBENTAR! Solte!' : f.tension < 0.12 ? 'Linha frouxa! Recolha!' : f.mode === 'run' ? 'CORRIDA! Alivie a linha' : f.stamina < 0.25 ? 'Peixe cansado — recolha!' : f.zone ? 'Na medida: cansando o peixe' : 'Brigando…';
    el.fst.className = 'st ' + (f.warn || f.jump || f.tension >= 1 || f.tension < 0.12 ? 'bad' : f.mode === 'run' ? 'run' : f.zone ? 'good' : '');
    fight.classList.toggle('alert', !!(f.warn || f.jump));
    el.fl.className = f.side > 0 ? (f.key < 0 ? 'ok' : 'need') : ''; el.fr.className = f.side < 0 ? (f.key > 0 ? 'ok' : 'need') : '';
  };

  // ---------- torneio ----------
  ui.setTourney = (t) => { tourney = t; clockOff = t.now - Date.now(); drawTourney(); };
  function drawTourney() {
    if (!tourney) return;
    const now = Date.now() + clockOff, left = Math.max(0, (tourney.active ? tourney.endsAt : tourney.nextAt) - now);
    const mm = Math.floor(left / 60000), ss = String(Math.floor(left / 1000) % 60).padStart(2, '0');
    tourneyEl.classList.toggle('live', tourney.active);
    if (!tourney.active) { rc(tourneyEl, h('span', { style: 'color:var(--mute)' }, `🏁 Próximo torneio em ${mm}:${ss}`)); return; }
    rc(tourneyEl, h('div', { class: 't' }, `🏁 Torneio — ${mm}:${ss}`), h('div', { style: 'color:var(--mute);font-size:11px' }, 'melhor exemplar: % do peso recorde da espécie'),
      h('ol', {}, tourney.top.slice(0, 3).map((e, i) => h('li', { style: e.name === P?.name ? 'color:var(--brass);font-weight:700' : '' }, h('span', {}, `${['🥇', '🥈', '🥉'][i]} ${e.name}`), h('span', {}, `${FISH_BY_ID[e.fish].name} · ${e.score}%`))), !tourney.top.length && h('li', { style: 'color:var(--mute)' }, 'Ninguém pontuou ainda — pesque!')));
  }
  setInterval(drawTourney, 1000);

  // ---------- perfil ----------
  const G = () => ({ rod: BY_ID.rod[P.equip.rod], reel: BY_ID.reel[P.equip.reel], line: BY_ID.line[P.equip.line], hook: BY_ID.hook[P.equip.hook], bait: BY_ID.bait[P.equip.bait] || BY_ID.bait.pao, boat: P.equip.boat ? BY_ID.boat[P.equip.boat] : null });
  ui.setProfile = (p) => {
    P = p;
    el.lv.textContent = p.level; el.nm.textContent = p.name; el.coin.textContent = `🪙 ${fmtMoney(p.money)}`;
    const need = xpToNext(p.level);
    el.xp.style.width = p.level >= MAX_LEVEL ? '100%' : `${Math.min(100, (p.xp / need) * 100)}%`;
    rc(el.xpt, h('span', {}, p.level >= MAX_LEVEL ? 'Nível máximo' : `XP ${fmtMoney(p.xp)} / ${fmtMoney(need)}`), h('span', { style: p.coolerUsed >= p.coolerCap ? 'color:#ffb86b' : '' }, `🐟 ${kg(p.coolerUsed)} / ${kg(p.coolerCap)} kg`));
    const g = G(), cap = gearCapacity(g.rod, g.reel, g.line);
    const bn = g.bait.id === 'pao' ? '∞' : (p.baits[g.bait.id] || 0);
    rc(gearbar, 
      h('div', {}, '🎣 ', h('b', {}, g.rod.name)), h('div', {}, '⚙️ ', h('b', {}, g.reel.name)), h('div', {}, '🧵 ', h('b', {}, g.line.name), ` · conjunto ${cap.toFixed(1)} kg`),
      h('div', { class: bn !== '∞' && bn <= 3 ? 'warn' : '' }, '🪱 ', h('b', {}, g.bait.name), ` × ${bn}`), g.boat && h('div', {}, '⛵ ', h('b', {}, g.boat.name)),
      p.coolerUsed >= p.coolerCap && h('div', { class: 'warn' }, '⚠ Caixa cheia — venda na Peixaria'));
    el.m_quests.querySelector('.dot')?.remove();
    if (p.quests?.list.some((q) => q.prog >= q.goal && !q.claimed)) el.m_quests.append(h('i', { class: 'dot' }));
    if (panel) renderPanel();
  };

  // ---------- painéis ----------
  ui.toggle = (id) => { if (panel === id) ui.close(); else ui.open(id); };
  ui.open = (id) => { if (!P) return; panel = id; panelEl.classList.remove('hidden'); renderPanel(); hooks.sfx?.('ui'); };
  ui.close = () => { panel = null; panelEl.classList.add('hidden'); rc(panelEl); };
  const win = (title, tabs, body, tabKey) => {
    const cur = panelTab[tabKey] ?? tabs?.[0]?.[0];
    return h('div', { class: 'win' },
      h('header', {}, h('h2', {}, title), h('span', { class: 'coin' }, `🪙 ${fmtMoney(P.money)}`), h('button', { class: 'x', onclick: ui.close }, '✕')),
      tabs && h('div', { class: 'tabs' }, tabs.map(([id, name]) => h('button', { class: id === cur ? 'on' : '', onclick: () => { panelTab[tabKey] = id; renderPanel(); } }, name))),
      h('div', { class: 'body' }, body(cur)));
  };
  function renderPanel() {
    if (!panel) return;
    const scroll = panelEl.querySelector('.body')?.scrollTop || 0;
    let w;
    if (panel === 'bag') w = win('Mochila', [['gear', 'Equipamento'], ['cooler', `Caixa de peixes (${kg(P.coolerUsed)}/${kg(P.coolerCap)} kg)`], ['look', 'Aparência e conta']], bagBody, 'bag');
    else if (panel === 'dex') w = win(`Fishpédia — ${Object.keys(P.dex).length} / ${FISH.length}`, null, dexBody);
    else if (panel === 'quests') w = win('Missões e Conquistas', [['daily', 'Missões do dia'], ['ach', `Conquistas (${Object.keys(P.ach).length}/${ACHIEVEMENTS.length})`]], questBody, 'quests');
    else if (panel === 'rank') w = win('Ranking da Ilha', [['level', 'Nível'], ['biggest', 'Maior peixe'], ['species', 'Espécies'], ['earned', 'Fortuna']], rankBody, 'rank');
    else if (panel === 'map') w = win('Mapa da Ilha', null, mapBody);
    else if (panel === 'help') w = win('Como jogar', null, helpBody);
    else if (panel === 'shop:loja') w = win('Loja de Pesca', [['rod', 'Varas'], ['molinete', 'Molinetes'], ['carretilha', 'Carretilhas'], ['line', 'Linhas'], ['hook', 'Anzóis'], ['bait', 'Iscas']], shopBody, 'loja');
    else if (panel === 'shop:peixaria') w = win('Peixaria', [['sell', 'Vender peixes'], ['cooler', 'Caixas térmicas']], fishShopBody, 'peixaria');
    else if (panel === 'shop:estaleiro') w = win('Estaleiro', null, () => itemGrid('boat', BOATS));
    rc(panelEl, w);
    const b = panelEl.querySelector('.body'); if (b) b.scrollTop = scroll;
  }

  const buy = (kind, id, qty) => socket.emit('buy', { kind, id, qty }, (r) => { if (r?.err) { ui.toast(r.err, 'bad'); hooks.sfx?.('error'); } else { ui.toast('Compra realizada!', 'good'); hooks.sfx?.('coin'); } });
  const equip = (kind, id) => { if (hooks.canEquip && !hooks.canEquip(kind)) return ui.toast(kind === 'boat' ? 'Desembarque antes de trocar de barco.' : 'Recolha a linha antes de trocar o equipamento.', 'bad'); socket.emit('equip', { kind, id }); hooks.sfx?.('ui'); };
  const st = (label, val) => h('span', {}, `${label} `, h('b', {}, val));
  function itemStats(kind, it) {
    if (kind === 'rod') return [st('Potência', `${it.power} kg`), st('Arremesso', `${it.cast} m`), st('Controle', `×${it.control.toFixed(2)}`)];
    if (kind === 'reel') return [st('Freio', `${it.drag} kg`), st('Recolhe', `${it.speed.toFixed(1)} m/s`), st('', it.kind === 'molinete' ? 'tensão suave' : '+12% arremesso')];
    if (kind === 'line') return [st('Resistência', `${it.kg} kg`), st('Discrição', `×${it.stealth.toFixed(2)}`)];
    if (kind === 'hook') return [st('Firmeza', `×${it.hold.toFixed(2)}`), st('Peixes maiores', `+${Math.round(it.big * 100)}%`)];
    if (kind === 'bait') return [st('', it.lure ? 'artificial (não gasta)' : 'natural (1 por fisgada)'), st('Sorte', `×${it.luck.toFixed(1)}`), st('Espera', `×${it.speed.toFixed(2)}`)];
    if (kind === 'boat') return [st('Velocidade', `${it.speed} nós`), st('Porão', `+${it.cooler} kg`), st('Navega', it.zones.map((z) => ZONES[z].name.split(' ').pop()).join(', '))];
    return [];
  }
  function baitZones(b) { return Object.keys(ZONES).filter((z) => FISH.filter((f) => f.zone === z && f.diet.some((d) => b.tags.includes(d))).length >= 4).map((z) => ZONES[z].name); }
  function itemGrid(kind, list) {
    return h('div', { class: 'grid' }, list.map((it) => {
      const owned = kind === 'bait' ? (it.id === 'pao' || P.baits[it.id] > 0) : P.owned[kind].includes(it.id);
      const eq = P.equip[kind] === it.id, locked = P.level < it.level;
      let qty = kind === 'bait' && !it.lure ? 10 : 1; const qEl = h('b', {}, String(qty));
      const priceEl = h('span', { class: 'price' + (P.money < it.price * qty ? ' no' : '') }, it.price ? `🪙 ${fmtMoney(it.price * qty)}` : 'Grátis');
      const setQ = (d) => { qty = Math.max(1, Math.min(99, qty + d)); qEl.textContent = qty; priceEl.textContent = `🪙 ${fmtMoney(it.price * qty)}`; priceEl.className = 'price' + (P.money < it.price * qty ? ' no' : ''); };
      const foot = [];
      if (kind === 'bait') {
        if (it.id !== 'pao') foot.push(h('div', { class: 'qty' }, h('button', { onclick: () => setQ(-5) }, '−'), qEl, h('button', { onclick: () => setQ(5) }, '+'), priceEl));
        else foot.push(h('span', { class: 'price' }, 'Grátis · infinita'));
        foot.push(h('div', { style: 'display:flex;gap:5px' }, owned && !eq && h('button', { class: 'btn sm ghost', onclick: () => equip('bait', it.id) }, 'Usar'),
          it.id !== 'pao' && (locked ? h('span', { class: 'badge' }, `Nível ${it.level}`) : h('button', { class: 'btn sm', onclick: () => buy('bait', it.id, qty) }, 'Comprar'))));
      } else {
        foot.push(owned ? h('span', { class: 'badge' }, 'Adquirido') : priceEl);
        foot.push(eq ? h('span', { class: 'badge gold' }, 'Equipado') : owned ? h('button', { class: 'btn sm ghost', onclick: () => equip(kind, it.id) }, 'Equipar') : locked ? h('span', { class: 'badge' }, `🔒 Nível ${it.level}`) : h('button', { class: 'btn sm', disabled: P.money < it.price, onclick: () => buy(kind, it.id, 1) }, 'Comprar'));
      }
      return h('div', { class: `card ${eq ? 'eq' : ''} ${locked && !owned ? 'locked' : ''}` },
        h('h3', {}, it.name, kind === 'bait' && it.id !== 'pao' && owned ? h('small', { style: 'font:600 12px var(--sans);color:var(--mute);margin-left:6px' }, `× ${P.baits[it.id]}`) : null),
        h('div', { class: 'd' }, it.desc, kind === 'bait' ? h('div', { style: 'margin-top:3px;color:#9fd8a8' }, `Imita: ${it.tags.length > 5 ? 'tudo' : it.tags.map((t) => TAGN[t]).join(', ')}${baitZones(it).length ? ' · boa em: ' + baitZones(it).join(', ') : ''}`) : null),
        h('div', { class: 'stats' }, itemStats(kind, it)), h('div', { class: 'foot' }, foot));
    }));
  }
  function shopBody(tab) {
    if (tab === 'molinete' || tab === 'carretilha') return [h('p', { class: 'note', style: 'margin-top:0' }, tab === 'molinete' ? 'Molinetes são fáceis: a tensão sobe mais devagar e nunca dão cabeleira.' : 'Carretilhas arremessam 12% mais longe e têm mais freio pelo preço — mas se soltar o arremesso acima de 95% de força, dá cabeleira!'), itemGrid('reel', REELS.filter((r) => r.kind === tab))];
    return itemGrid(tab, { rod: RODS, line: LINES, hook: HOOKS, bait: BAITS }[tab]);
  }
  function fishCard(e, onclick, extra) {
    const f = FISH_BY_ID[e.id];
    return h('div', { class: 'fcard', style: `--rc:${RARITIES[f.rarity].color}`, onclick }, h('span', { class: 'rr' }, RARITIES[f.rarity].name), h('img', { src: fishThumb(f), alt: '' }), h('div', { class: 'nm' }, f.name),
      h('div', { class: 'mt' }, `${fmtWeight(e.w)} · ${fmtLen(e.len)}`), h('div', { class: 'stars' }, stars(e.stars)), h('div', { class: 'val' }, `🪙 ${fmtMoney(e.value)}`), extra);
  }
  function fishShopBody(tab) {
    if (tab === 'cooler') {
      return h('div', { class: 'grid' }, COOLERS.map((c) => {
        const have = P.coolerLevel >= c.level, next = P.coolerLevel + 1 === c.level;
        return h('div', { class: `card ${P.coolerLevel === c.level ? 'eq' : ''}` }, h('h3', {}, c.name), h('div', { class: 'stats' }, st('Capacidade', `${c.kg} kg`)),
          h('div', { class: 'foot' }, have ? h('span', { class: 'badge' }, 'Adquirido') : h('span', { class: 'price' + (P.money < c.price ? ' no' : '') }, `🪙 ${fmtMoney(c.price)}`),
            P.coolerLevel === c.level ? h('span', { class: 'badge gold' }, 'Em uso') : next ? h('button', { class: 'btn sm', disabled: P.money < c.price, onclick: () => buy('cooler') }, 'Comprar') : null));
      }));
    }
    const total = P.cooler.reduce((s, e) => s + e.value, 0);
    const sell = (uids) => socket.emit('sell', { uids }, (r) => { if (r?.err) ui.toast(r.err, 'bad'); else { ui.toast(`Vendeu ${r.n} peixe(s) por 🪙 ${fmtMoney(r.total)}`, 'gold'); hooks.sfx?.('coin'); } });
    if (!P.cooler.length) return h('p', { class: 'note' }, 'Sua caixa está vazia. Vá pescar e volte com o que conseguir!');
    return [h('div', { style: 'display:flex;align-items:center;gap:12px;margin-bottom:12px' }, h('button', { class: 'btn', onclick: () => sell('all') }, `Vender tudo · 🪙 ${fmtMoney(total)}`), h('span', { class: 'note' }, 'ou clique em um peixe para vender só ele.')),
      h('div', { class: 'fgrid' }, [...P.cooler].sort((a, b) => b.value - a.value).map((e) => fishCard(e, () => sell([e.uid]))))];
  }
  function bagBody(tab) {
    const g = G();
    if (tab === 'cooler') {
      if (!P.cooler.length) return h('p', { class: 'note' }, 'Nenhum peixe guardado. Os peixes que você guardar ficam aqui até serem vendidos na Peixaria da vila.');
      const total = P.cooler.reduce((s, e) => s + e.value, 0);
      const hb = P.hotbar || [], keyOf = (i) => (i === 8 ? '0' : String(i + 2));
      const toggle = (e) => {
        const at = hb.indexOf(e.uid);
        if (at >= 0) return socket.emit('hotbar', { slot: at, uid: null });
        const free = Array.from({ length: HOTBAR_FISH }, (_, i) => i).find((i) => !hb[i]);
        if (free == null) return ui.toast('Hotbar cheia: tire um peixe de lá primeiro.', 'bad');
        socket.emit('hotbar', { slot: free, uid: e.uid }); ui.toast(`Na hotbar: aperte ${keyOf(free)} para segurar.`, 'good');
      };
      return [h('p', { class: 'note', style: 'margin-top:0' }, `Peso na caixa: ${kg(P.coolerUsed)} de ${kg(P.coolerCap)} kg — enquanto sobrar espaço, o próximo peixe cabe. Valor total: 🪙 ${fmtMoney(total)} (venda na Peixaria; H volta para a vila). Coloque peixes na hotbar para segurá-los na mão e mostrar aos outros.`),
        h('div', { class: 'fgrid' }, [...P.cooler].sort((a, b) => b.value - a.value).map((e) => { const at = hb.indexOf(e.uid); return fishCard(e, null, h('button', { class: 'btn sm ' + (at >= 0 ? 'sea' : 'ghost'), style: 'margin-top:5px;width:100%', onclick: () => toggle(e) }, at >= 0 ? `✓ Hotbar [${keyOf(at)}] — tirar` : '＋ Hotbar')); }))];
    }
    if (tab === 'look') {
      const lk = { ...P.look };
      return [h('div', { class: 'sect' }, 'Aparência'), ...lookPickers(lk, () => socket.emit('look', lk)),
        h('div', { class: 'sect' }, 'Estatísticas'), h('div', { class: 'stats', style: 'font-size:13px' }, st('Peixes pescados', P.stats.caught), st('Escaparam', P.stats.lost), st('Soltos', P.stats.released || 0), st('Vendidos', P.stats.sold), st('Ganhos', `🪙 ${fmtMoney(P.stats.earned)}`), st('Maior peixe', P.stats.biggest ? `${FISH_BY_ID[P.stats.biggestFish]?.name} — ${fmtWeight(P.stats.biggest)}` : '—'), st('Torneios vencidos', P.stats.tourneyWins || 0)),
        h('div', { class: 'sect' }, 'Conta'), h('div', { style: 'display:flex;gap:8px' }, h('button', { class: 'btn ghost', onclick: () => hooks.toggleMute?.() }, '🔊 Som ligado/desligado'), h('button', { class: 'btn danger', onclick: () => hooks.logout?.() }, 'Sair da conta'))];
    }
    const cap = gearCapacity(g.rod, g.reel, g.line);
    const weak = cap === g.line.kg ? 'a linha' : cap === g.rod.power ? 'a vara' : 'o freio do carretel';
    const chips = (kind, list, label) => [h('div', { class: 'sect' }, label), h('div', { class: 'chips' }, list.map((it) => h('button', { class: 'chip' + (P.equip[kind] === it.id ? ' on' : ''), onclick: () => equip(kind, it.id) }, it.name, it.n != null ? h('small', {}, `×${it.n}`) : null)))];
    const baits = BAITS.filter((b) => b.id === 'pao' || P.baits[b.id] > 0).map((b) => ({ ...b, n: b.id === 'pao' ? '∞' : P.baits[b.id] }));
    return [
      h('div', { class: 'setup' }, [['Vara', g.rod.name], ['Carretel', g.reel.name], ['Linha', g.line.name], ['Anzol', g.hook.name], ['Isca', g.bait.name], ['Barco', g.boat?.name || 'nenhum']].map(([a, b]) => h('div', { class: 'slot' }, h('small', {}, a), h('b', {}, b)))),
      h('div', { class: 'capbox' }, 'Seu conjunto segura peixes com força de até ', h('b', {}, `${cap.toFixed(1)} kg`), `. O elo mais fraco é ${weak}. Arremesso máximo: `, h('b', {}, `${castDistance(g.rod, g.reel).toFixed(0)} m`), '. Peixes mais fortes que o conjunto ainda mordem — e arrebentam a linha se você não aliviar.'),
      ...chips('rod', RODS.filter((r) => P.owned.rod.includes(r.id)), 'Varas'), ...chips('reel', REELS.filter((r) => P.owned.reel.includes(r.id)), 'Molinetes e carretilhas'),
      ...chips('line', LINES.filter((r) => P.owned.line.includes(r.id)), 'Linhas'), ...chips('hook', HOOKS.filter((r) => P.owned.hook.includes(r.id)), 'Anzóis'), ...chips('bait', baits, 'Iscas'),
      ...(P.owned.boat.length ? chips('boat', BOATS.filter((r) => P.owned.boat.includes(r.id)), 'Barcos') : [h('div', { class: 'sect' }, 'Barcos'), h('p', { class: 'note' }, 'Você ainda não tem barco. Compre um no Estaleiro, ao lado do píer da vila (a partir do nível 3).')]),
    ];
  }
  function dexBody() {
    const list = FISH.filter((f) => dexZone === 'all' || f.zone === dexZone);
    const sel = dexSel != null ? FISH_BY_ID[dexSel] : null;
    let detail = null;
    if (sel) {
      const d = P.dex[sel.id], r = RARITIES[sel.rarity];
      const baits = BAITS.filter((b) => b.tags.length < 6 && b.tags.some((t) => sel.diet.includes(t))).map((b) => b.name).join(', ');
      detail = h('div', { class: `fdetail ${d ? '' : 'unk'}`, style: `--rc:${r.color}` }, h('img', { src: fishThumb(sel), alt: '' }), h('div', { style: 'flex:1' },
        h('div', { style: `color:${r.color};font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:700` }, `${r.name} · Nº ${String(sel.id).padStart(2, '0')}`),
        h('h3', {}, d ? sel.name : '???'), h('p', { class: 'note', style: 'margin:4px 0 8px' }, d ? sel.desc : 'Você ainda não pescou esta espécie. As pistas abaixo ajudam a encontrá-la.'),
        h('div', { class: 'stats' }, st('Região', ZONES[sel.zone].name), st('Horário', sel.time === 'any' ? 'qualquer' : sel.time === 'dia' ? 'dia ☀️' : 'noite 🌙'), st('Iscas', baits), d && st('Tamanho', `${fmtWeight(sel.minW)} a ${fmtWeight(sel.maxW)}`), d && st('Seu recorde', fmtWeight(d.maxW)), d && st('Capturas', d.n), d && st('Briga', '💪'.repeat(Math.ceil(sel.fight))))));
    }
    const zc = (z) => { const fs = FISH.filter((f) => z === 'all' || f.zone === z); return `${fs.filter((f) => P.dex[f.id]).length}/${fs.length}`; };
    return [
      h('div', { class: 'chips', style: 'margin-bottom:12px' }, [['all', 'Todas'], ...Object.entries(ZONES).map(([k, v]) => [k, v.name])].map(([k, n]) => h('button', { class: 'chip' + (dexZone === k ? ' on' : ''), onclick: () => { dexZone = k; renderPanel(); } }, n, h('small', {}, zc(k))))),
      detail,
      h('div', { class: 'fgrid' }, list.map((f) => {
        const d = P.dex[f.id];
        return h('div', { class: `fcard ${d ? '' : 'unk'} ${dexSel === f.id ? 'sel' : ''}`, style: `--rc:${RARITIES[f.rarity].color}`, onclick: () => { dexSel = f.id; renderPanel(); panelEl.querySelector('.body').scrollTop = 0; } },
          h('span', { class: 'rr' }, RARITIES[f.rarity].name), h('span', { class: 'no' }, `Nº ${String(f.id).padStart(2, '0')}`), h('img', { src: fishThumb(f), alt: '', loading: 'lazy' }),
          h('div', { class: 'nm' }, d ? f.name : '???'), h('div', { class: 'mt' }, d ? `recorde ${fmtWeight(d.maxW)} · ×${d.n}` : ZONES[f.zone].name));
      })),
    ];
  }
  function questBody(tab) {
    if (tab === 'ach') return ACHIEVEMENTS.map((a) => h('div', { class: 'ach' + (P.ach[a.id] ? ' done' : '') }, h('div', { class: 'ic' }, P.ach[a.id] ? '✓' : '·'), h('div', { style: 'flex:1' }, h('b', {}, a.name), h('div', { class: 'note' }, a.desc)), h('span', { class: 'price' }, `🪙 ${fmtMoney(a.reward)}`)));
    return [h('p', { class: 'note', style: 'margin-top:0' }, 'Três missões novas todos os dias. Complete e resgate as recompensas.'),
      ...P.quests.list.map((q, i) => h('div', { class: 'quest' }, h('div', { class: 'g' }, h('b', {}, q.text), h('div', { class: 'progress', style: 'margin:6px 0 3px' }, h('i', { style: `width:${Math.min(100, (q.prog / q.goal) * 100)}%` })), h('div', { class: 'note' }, `${Math.floor(q.prog * 10) / 10} / ${q.goal}`)),
        h('div', { class: 'rw' }, `🪙 ${fmtMoney(q.money)} · ${q.xp} XP`),
        q.claimed ? h('span', { class: 'badge' }, 'Resgatada') : h('button', { class: 'btn sm', disabled: q.prog < q.goal, onclick: () => { socket.emit('questClaim', i); hooks.sfx?.('coin'); } }, 'Resgatar')))];
  }
  let lbData = null, lbAt = 0;
  function rankBody(tab) {
    if (!lbData || Date.now() - lbAt > 10000) { lbAt = Date.now(); socket.emit('leaderboard', (d) => { lbData = d; if (panel === 'rank') renderPanel(); }); if (!lbData) return h('p', { class: 'note' }, 'Carregando…'); }
    const rows = lbData[tab] || [];
    const col = { level: ['Nível', (e) => `Nível ${e.level}`], biggest: ['Maior peixe', (e) => `${FISH_BY_ID[e.biggestFish]?.name || '—'} · ${fmtWeight(e.biggest)}`], species: ['Espécies', (e) => `${e.species} / ${FISH.length}`], earned: ['Ganhos', (e) => `🪙 ${fmtMoney(e.earned)}`] }[tab];
    return h('table', { class: 'lb' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Pescador'), h('th', {}, col[0]))),
      h('tbody', {}, rows.map((e, i) => h('tr', { class: e.name === P.name ? 'me' : '' }, h('td', {}, ['🥇', '🥈', '🥉'][i] || i + 1), h('td', {}, e.name), h('td', {}, col[1](e)))), !rows.length && h('tr', {}, h('td', { colspan: 3 }, 'Ainda sem registros.'))));
  }
  const w2m = (v, size) => ((v + WORLD_R) / (WORLD_R * 2)) * size;
  function mapBody() {
    const S = 540, cv = h('canvas', { id: 'bigmap', width: S, height: S }), c = cv.getContext('2d');
    c.drawImage(mapCanvas, 0, 0, S, S);
    c.textAlign = 'center'; c.font = 'italic 700 13px Georgia'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.65)'; c.fillStyle = '#fff';
    const lab = (t, x, z) => { c.strokeText(t, w2m(x, S), w2m(z, S)); c.fillText(t, w2m(x, S), w2m(z, S)); };
    lab('Lagoa Serena', LAKE.x, LAKE.z - 75); lab('Manguezal', MANGUE.x + 60, MANGUE.z - 90); lab('Recife de Coral', REEF.x, REEF.z - 120); lab('Costa da Vila', 0, 440); lab('Mar Aberto', -750, 520); lab('Mar Aberto', 620, -420);
    lab('Águas Geladas', 0, -1150); lab('Estação Polar', POLAR.x, POLAR.z + 70); lab('Fossa Abissal', ABYSS.x, ABYSS.z);
    c.fillStyle = '#ffd35a'; for (const p of PLATFORMS) if (p.dock) { c.beginPath(); c.arc(w2m(p.end.x, S), w2m(p.end.z, S), 3, 0, 7); c.fill(); }
    const st2 = hooks.getPlayers?.() || { me: null, others: [] };
    c.fillStyle = '#8fd0ff'; for (const o of st2.others) { c.beginPath(); c.arc(w2m(o.x, S), w2m(o.z, S), 3.5, 0, 7); c.fill(); }
    if (st2.me) { c.fillStyle = '#ff4d4d'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(w2m(st2.me.x, S), w2m(st2.me.z, S), 5, 0, 7); c.fill(); c.stroke(); }
    return [cv, h('p', { class: 'note', style: 'text-align:center' }, '🔴 você · 🔵 outros pescadores · 🟡 píeres. Norte para cima. Cada barco navega só nas águas que aguenta.')];
  }
  function helpBody() {
    const k = (keys, text) => [h('div', {}, keys.map((x) => h('span', { class: 'kbd', style: 'margin-right:4px' }, x))), h('div', {}, text)];
    return [h('div', { class: 'sect' }, 'Controles'), h('div', { class: 'keys' },
      ...k(['W', 'A', 'S', 'D'], 'Andar (ou pilotar o barco) · Shift corre'), ...k(['Botão direito + arrastar'], 'Girar a câmera · roda do mouse aproxima; no zoom máximo, aproximar mais entra em primeira pessoa (afastar volta)'), ...k(['Clique', 'Espaço'], 'Segurar para carregar o arremesso, soltar para lançar. Clique de novo para fisgar / recolher'),
      ...k(['A', 'D'], 'Durante a briga: incline a vara para o lado oposto ao do peixe'), ...k(['1'], 'Pegar / guardar a vara'), ...k(['2', '…', '9', '0'], 'Segurar um peixe da hotbar (escolha na Mochila › Caixa de peixes). O modelo tem o tamanho real do exemplar'), ...k(['E'], 'Falar com lojistas'), ...k(['B'], 'Embarcar / desembarcar (perto da água, com um barco)'), ...k(['H'], 'Voltar para a vila'), ...k(['Enter'], 'Chat'), ...k(['I', 'F', 'J', 'R', 'M'], 'Mochila, Fishpédia, Missões, Ranking, Mapa')),
    h('div', { class: 'sect' }, 'Como pescar'), h('p', { class: 'note' }, '1. Mire com a câmera e segure o clique: a barra de força define a distância. 2. Espere a boia afundar e o aviso FISGUE! — então clique rápido. 3. Na briga, uma câmera acompanha o peixe. Segure para recolher e mantenha a agulha na faixa dourada: é ali que o peixe cansa mais rápido. Passar do limite desgasta a linha até arrebentar; linha frouxa demais e ele cospe o anzol. Quando o anel na água piscar vermelho ele VAI SALTAR: solte a linha, ou ele sacode a cabeça e escapa. Incline a vara (A/D) para o lado oposto ao que ele puxa: cansa mais rápido e alivia a tensão. Peixe grande e descansado não vem no braço — canse primeiro. 4. Guarde o peixe para vender na Peixaria ou solte para ganhar XP extra.'),
    h('div', { class: 'sect' }, 'Dicas'), h('p', { class: 'note' }, 'Cada espécie prefere certas iscas, regiões e horários — a Fishpédia mostra as pistas. Chuva e o nascer/pôr do sol aumentam as fisgadas; tempestades atraem raridades. A força do conjunto é a do elo mais fraco entre vara, carretel e linha. Pescar embarcado dá mais fisgadas e mais sorte, e águas distantes pagam muito mais pelo mesmo peso. Peixes épicos para cima só mordem a isca certa; míticos preferem tempestades. Barcos abrem novas regiões: recife, mar aberto, águas geladas e a fossa abissal.')];
  }

  // ---------- cartão de captura ----------
  ui.showCatch = (d, cb) => {
    const f = FISH_BY_ID[d.entry.id], r = RARITIES[f.rarity], e = d.entry;
    const done = (keep) => { if (!catchCb) return; catchCb = null; catchEl.classList.add('hidden'); rc(catchEl); cb(keep); };
    catchCb = done;
    rc(catchEl, h('div', { class: 'ccard', style: `--rc:${r.color}` },
      h('div', { class: 'rar' }, r.name), h('h2', {}, f.name), h('div', { class: 'stars', style: 'font-size:18px' }, stars(e.stars)), h('img', { src: fishThumb(f), alt: '' }),
      h('div', { class: 'nums' }, h('div', {}, h('b', {}, fmtWeight(e.w)), h('small', {}, 'peso')), h('div', {}, h('b', {}, fmtLen(e.len)), h('small', {}, 'comprimento')), h('div', {}, h('b', {}, `🪙 ${fmtMoney(e.value)}`), h('small', {}, 'valor'))),
      h('div', { class: 'tags' }, d.isNew && h('span', { class: 'new' }, 'NOVA ESPÉCIE!'), d.isRecord && h('span', {}, 'NOVO RECORDE!'), h('span', { style: 'background:rgba(255,255,255,.12);color:#fff' }, `+${d.xp} XP`)),
      h('div', { class: 'desc' }, f.desc),
      h('div', { class: 'acts' }, h('button', { class: 'btn', disabled: d.full, onclick: () => done(true) }, d.full ? 'Caixa cheia (sem espaço livre)' : 'Guardar  [Espaço]'), h('button', { class: 'btn sea', onclick: () => done(false) }, 'Soltar +XP  [X]'))));
    catchEl.classList.remove('hidden');
    ui._catchAt = performance.now(); ui._catchFull = d.full;
  };
  ui.catchKey = (key) => { // retorna true se consumiu
    if (!catchCb) return false;
    if (performance.now() - ui._catchAt < 500) return true;
    if (key === 'x') catchCb(false); else if (key === ' ' || key === 'enter') catchCb(!ui._catchFull);
    return true;
  };

  // ---------- minimapa ----------
  const mc = mini.getContext('2d');
  ui.drawMinimap = (meP, others) => {
    const S = 176, view = 230, px = mapCanvas.width / (WORLD_R * 2);
    mc.clearRect(0, 0, S, S); mc.fillStyle = '#14466e'; mc.fillRect(0, 0, S, S);
    mc.imageSmoothingEnabled = true;
    mc.drawImage(mapCanvas, (meP.x + WORLD_R - view) * px, (meP.z + WORLD_R - view) * px, view * 2 * px, view * 2 * px, 0, 0, S, S);
    const tx = (x) => ((x - meP.x) / view) * (S / 2) + S / 2, tz = (z) => ((z - meP.z) / view) * (S / 2) + S / 2;
    mc.fillStyle = '#ffd35a'; for (const p of PLATFORMS) if (p.dock) { mc.beginPath(); mc.arc(tx(p.end.x), tz(p.end.z), 3, 0, 7); mc.fill(); }
    mc.font = '13px system-ui'; mc.textAlign = 'center'; mc.textBaseline = 'middle';
    for (const s of SHOPS) mc.fillText({ loja: '🎣', peixaria: '🐟', estaleiro: '⛵' }[s.id], tx(s.x), tz(s.z));
    mc.fillStyle = '#8fd0ff'; mc.strokeStyle = '#04202e'; mc.lineWidth = 1;
    for (const o of others) { mc.beginPath(); mc.arc(tx(o.x), tz(o.z), 3.5, 0, 7); mc.fill(); mc.stroke(); }
    mc.save(); mc.translate(S / 2, S / 2); mc.rotate(Math.PI - meP.ry); mc.fillStyle = '#ff4d4d'; mc.strokeStyle = '#fff'; mc.lineWidth = 1.5;
    mc.beginPath(); mc.moveTo(0, -8); mc.lineTo(5.5, 6); mc.lineTo(0, 3); mc.lineTo(-5.5, 6); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
    mc.fillStyle = 'rgba(255,255,255,.8)'; mc.font = '700 10px system-ui'; mc.fillText('N', S / 2, 9);
  };
  return ui;
}
