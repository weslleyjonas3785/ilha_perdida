// Servidor OFICIAL da Ilha Perdida: roda o servidor (com as salas oficial1…oficialN) e abre cada mundo oficial
// num navegador invisível (Chromium sem janela), que é quem simula o mundo 24 horas por dia.
// Uso (na máquina da nuvem):  node tools/oficial.mjs            (7 mundos, porta 80)
//                             MUNDOS=3 PORT=8790 node tools/oficial.mjs
// Precisa do Node.js 18+ e do Playwright com o Chromium:  npm i playwright && npx playwright install --with-deps chromium
import { spawn } from 'child_process'; import path from 'path'; import os from 'os'; import fs from 'fs'; import { fileURLToPath } from 'url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const N = Math.max(1, Math.min(9, +(process.env.MUNDOS || 7))), PORT = +(process.env.PORT || 80);
const DATA = process.env.DADOS || path.join(os.homedir(), 'ilha_oficial'); fs.mkdirSync(DATA, { recursive: true });
let chromium; try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Falta o Playwright: rode  npm i playwright && npx playwright install --with-deps chromium'); process.exit(1); }

// 1) servidor com as salas oficiais (sem senha, até 40 jogadores cada)
const srv = spawn(process.execPath, [path.join(ROOT, 'server.mjs'), String(PORT)], { env: { ...process.env, OFFICIAL: String(N), NO_BROWSER: '1' }, stdio: 'inherit' });
srv.on('exit', (c) => { console.error('O servidor parou (código ' + c + ') — encerrando.'); process.exit(1); });
await new Promise((r) => setTimeout(r, 1500));

// 2) um navegador invisível por mundo (cada um guarda o próprio salvamento na sua pasta)
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio', '--autoplay-policy=no-user-gesture-required'];
async function abrir(i) {
  const dir = path.join(DATA, 'oficial' + i); fs.mkdirSync(dir, { recursive: true });
  for (;;) {
    try {
      const ctx = await chromium.launchPersistentContext(dir, { headless: true, args: ARGS, viewport: { width: 320, height: 200 } });
      const pg = ctx.pages()[0] || await ctx.newPage(); pg.on('pageerror', (e) => console.log(`[oficial${i}] erro na página: ${e.message}`));
      await pg.goto(`http://127.0.0.1:${PORT}/?host=1&oficial=1&room=oficial${i}`, { timeout: 300000 });
      console.log(`[oficial${i}] mundo carregando…`);
      await new Promise((res) => { pg.on('close', res); ctx.on('close', res); pg.on('crash', res); });
      console.log(`[oficial${i}] navegador fechou — reabrindo em 5 s`); try { await ctx.close(); } catch (e) { /* já fechado */ }
    } catch (e) { console.log(`[oficial${i}] falhou: ${e.message} — tentando de novo em 5 s`); }
    await new Promise((r) => setTimeout(r, 5000));
  }
}
for (let i = 1; i <= N; i++) { abrir(i); await new Promise((r) => setTimeout(r, 4000)); }
process.on('SIGINT', () => { srv.kill(); process.exit(0); }); process.on('SIGTERM', () => { srv.kill(); process.exit(0); });
