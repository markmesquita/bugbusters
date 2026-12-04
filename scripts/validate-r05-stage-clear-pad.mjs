#!/usr/bin/env node
/** Gamepad A confirma o Stage Clear da Fase 2 e o botão segue com 48 px em paisagem estreita. */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage02 } from './lib/autoplay-stage02.mjs';

const ART = path.resolve('artifacts/R05-STAGE-CLEAR-ARCADE');
const PORT = 5194;

async function pressDigit2(cdp) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '2', code: 'Digit2', windowsVirtualKeyCode: 50, nativeVirtualKeyCode: 50 });
  await sleep(40);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '2', code: 'Digit2', windowsVirtualKeyCode: 50, nativeVirtualKeyCode: 50 });
}

const server = await startServer({ port: PORT, mode: 'dev' });
const { proc, wsUrl } = await launchChrome({
  port: 9410,
  url: `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=2&autostart=1&hero=roberio`,
  userDataDir: `/tmp/bb-clear-pad-${Date.now()}`,
  width: 844,
  height: 390
});
const cdp = new Cdp(wsUrl);
await cdp.connect();
await cdp.setViewport(844, 390, true);
try {
  await cdp.eval(`(() => {
    const pad = { connected: true, id: 'Virtual Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    window.__padOn = false;
    navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
  })()`);
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(500);
  await cdp.tap('Enter');
  const reached = await waitForScene(cdp, 'Stage02Scene', 8000).catch(() => null);
  if (!reached) {
    await pressDigit2(cdp);
    await waitForScene(cdp, 'Stage02Scene', 12000);
  }
  const play = await autoplayStage02(cdp, { maxPlayMs: 280000 });
  if (!play.victoryReached) throw new Error('fase 2 sem vitória');
  let clear = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 5000) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
    if (st?.stageClear?.phase === 'countdown') {
      clear = st;
      break;
    }
    await sleep(80);
  }
  await cdp.screenshot(path.join(ART, 'screenshots', 'stage02_clear_844x390.png'));
  const buttonH = clear?.stageClear?.buttonCss?.h ?? 0;
  await cdp.eval(`(() => { window.__padOn = true; window.__pad.buttons[0].pressed = true; window.__pad.buttons[0].value = 1; window.__pad.timestamp = performance.now(); })()`);
  await sleep(200);
  await cdp.eval(`(() => { window.__pad.buttons[0].pressed = false; window.__pad.buttons[0].value = 0; })()`);
  await waitForScene(cdp, 'MainMenuScene', 8000);
  const bag = await cdp.eval(`window.__BUGBUSTERS_CLEAR__`);
  const session = await cdp.eval(`window.__BUGBUSTERS_SESSION__`);
  const scenes = await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScenes(true).map(s => s.scene.key)`);
  const out = {
    buttonCssH: buttonH,
    score: clear?.score,
    sources: bag?.sources ?? [],
    campaignScore: session?.campaignScore,
    pendingStage: session?.pendingStage,
    scenes
  };
  fs.mkdirSync(path.join(ART, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ART, 'data', 'stage_clear_gamepad.json'), JSON.stringify(out, null, 2));
  const pass = buttonH >= 48 && bag?.sources?.includes('2:gamepad') && session?.campaignScore === clear?.score && session?.pendingStage === 2 && scenes?.includes('MainMenuScene') && !scenes?.some((key) => String(key).includes('Stage03'));
  console.log(JSON.stringify(out, null, 2));
  console.log(pass ? 'PASS' : 'FAIL');
  process.exit(pass ? 0 : 1);
} finally {
  cdp.ws.onclose = null;
  proc.kill();
  server.kill();
}
