// Teste de fumaça: abre o jogo em Chrome headless, cria conta, tira screenshots e relata erros.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://localhost:3100';
const OUT = process.env.OUT || '/tmp';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1366,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 768 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errs.push(`[pageerror] ${e.message}\n${e.stack}`));
page.on('requestfailed', (r) => errs.push(`[reqfail] ${r.url()}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction('window.__mare', { timeout: 60000 });
await sleep(1500);
await page.screenshot({ path: `${OUT}/01-login.png` });
const name = 'Teste' + Math.floor(Math.random() * 1e6);
await page.evaluate(() => [...document.querySelectorAll('.tabs button')].find((b) => b.textContent === 'Criar conta').click());
await page.type('#auth input[autocomplete=username]', name);
await page.type('#auth input[type=password]', 'senha123');
await page.screenshot({ path: `${OUT}/02-register.png` });
await page.click('#auth button[type=submit]');
await page.waitForFunction('window.__mare.inGame', { timeout: 10000 });
await sleep(1500);
await page.screenshot({ path: `${OUT}/03-help.png` });
await page.keyboard.press('Escape');
await sleep(2500);
await page.screenshot({ path: `${OUT}/04-spawn.png` });
const steps = process.argv.slice(2);
for (const s of steps) {
  const i = s.indexOf('='), cmd = s.slice(0, i), arg = s.slice(i + 1);
  if (cmd === 'eval') await page.evaluate(arg);
  else if (cmd === 'key') await page.keyboard.press(arg);
  else if (cmd === 'down') await page.keyboard.down(arg);
  else if (cmd === 'up') await page.keyboard.up(arg);
  else if (cmd === 'wait') await sleep(+arg);
  else if (cmd === 'reload') { await page.reload({ waitUntil: 'load' }); await page.waitForFunction('window.__mare && window.__mare.inGame', { timeout: 60000 }); await sleep(1500); }
  else if (cmd === 'type') await page.keyboard.type(arg);
  else if (cmd === 'shot') await page.screenshot({ path: `${OUT}/${arg}.png` });
  else if (cmd === 'log') console.log(arg, '=>', JSON.stringify(await page.evaluate(arg)));
}
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 > 2000) res(n / 2); else requestAnimationFrame(f); })(); }));
console.log('fps(swiftshader):', fps);
console.log(errs.length ? 'ERROS:\n' + errs.join('\n') : 'sem erros de console');
await browser.close();
