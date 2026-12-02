#!/usr/bin/env node
// Smoke rápido (desenvolvimento): captura screenshots em momentos-chave da abertura/título/menu.
import { launchChrome, Cdp, sleep, uiState, waitForScene, startServer } from './lib/cdp.mjs';

const server = await startServer({ port: 5199, mode: 'dev' });
const BASE = 'http://127.0.0.1:5199/';
const OUT = '/tmp/r04smoke';
const { proc, wsUrl } = await launchChrome({ port: 9341, url: BASE, userDataDir: '/tmp/bb_r04_smoke' });
const cdp = new Cdp(wsUrl);
await cdp.connect();
await cdp.setViewport(1280, 720);
try {
  await waitForScene(cdp, 'IntroScene', 30000);
  const t0 = Date.now();
  for (const t of [1600, 4700, 7900, 10800]) {
    await sleep(Math.max(0, t - (Date.now() - t0)));
    console.log('t=', Date.now() - t0, JSON.stringify(await uiState(cdp)));
    await cdp.screenshot(`${OUT}/intro_${t}.png`);
  }
  await waitForScene(cdp, 'TitleScene', 8000);
  await sleep(1800);
  await cdp.screenshot(`${OUT}/title.png`);
  console.log(JSON.stringify(await uiState(cdp)));
  await sleep(700);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'MainMenuScene', 5000);
  await sleep(2200);
  await cdp.screenshot(`${OUT}/menu.png`);
  console.log(JSON.stringify(await uiState(cdp)));
  console.log('errors', cdp.consoleErrors, cdp.failedRequests);
} finally {
  cdp.close();
  proc.kill();
  server.kill();
}
