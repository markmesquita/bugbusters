#!/usr/bin/env node
/**
 * R05-STAGE-CLEAR-ARCADE
 * Fase 1: toque em CONTINUAR AGORA, segundo toque e Enter não repetem a transição.
 * Fase 2: contagem congela em retrato e segue sozinha até o menu, sem abrir a Fase 3.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';
import { autoplayStage02 } from './lib/autoplay-stage02.mjs';

const ART = path.resolve('artifacts/R05-STAGE-CLEAR-ARCADE');
const DATA = path.join(ART, 'data');
const SHOTS = path.join(ART, 'screenshots');
const LOGS = path.join(ART, 'logs');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(LOGS, { recursive: true });

const PORT = 5199;
const results = [];
const logLines = [];
const log = (line) => {
  logLines.push(line);
  console.log(line);
};
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  log(`${pass ? 'OK' : 'FALHA'} ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

async function pressDigit2(cdp) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '2', code: 'Digit2', windowsVirtualKeyCode: 50, nativeVirtualKeyCode: 50 });
  await sleep(40);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '2', code: 'Digit2', windowsVirtualKeyCode: 50, nativeVirtualKeyCode: 50 });
}

async function open(url, tag) {
  const { proc, wsUrl } = await launchChrome({
    port: 9300 + Math.floor(Math.random() * 500),
    url,
    userDataDir: `/tmp/bb-clear-${tag}-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await cdp.setViewport(1280, 720, false);
  return { proc, cdp };
}

function close(proc, cdp) {
  cdp.ws.onclose = null;
  proc.kill();
}

async function enterStage01(cdp) {
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(600);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'MainMenuScene', 8000);
  await sleep(400);
  await cdp.tap('Enter');
  await sleep(400);
  await cdp.typeText('PLAC');
  await sleep(120);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'CharacterSelectScene', 8000);
  await sleep(500);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'Stage01Scene', 15000);
}

async function stageState(cdp, hook) {
  return cdp.eval(`window.${hook} && window.${hook}.getState()`);
}

async function installPad(cdp) {
  await cdp.eval(`(() => {
    const pad = { connected: true, id: 'Virtual Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    window.__padOn = false;
    navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
  })()`);
}

async function pulsePad(cdp, ms = 180) {
  await cdp.eval(`(() => { window.__padOn = true; window.__pad.buttons[0].pressed = true; window.__pad.buttons[0].value = 1; window.__pad.timestamp = performance.now(); })()`);
  await sleep(ms);
  await cdp.eval(`(() => { window.__pad.buttons[0].pressed = false; window.__pad.buttons[0].value = 0; window.__pad.timestamp = performance.now(); })()`);
}

async function waitClear(cdp, hook, timeoutMs = 5000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const st = await stageState(cdp, hook);
    if (st?.stageClear?.phase === 'countdown') return st;
    await sleep(80);
  }
  return stageState(cdp, hook);
}

const server = await startServer({ port: PORT, mode: 'dev' });
try {
  log('\n=== Fase 1: toque, duplo acionamento, sessão ===');
  const run1 = await open(`http://127.0.0.1:${PORT}/?skipIntro=1`, 's1');
  try {
    await installPad(run1.cdp);
    await run1.cdp.eval(`(() => {
      window.__padPulsed = false;
      window.__padWatch = setInterval(() => {
        const st = window.__BUGBUSTERS_STAGE01__?.getState?.();
        if (!st?.stageClear || window.__padPulsed || st.stageClear.runMs >= 250) return;
        window.__padPulsed = true;
        window.__padOn = true;
        window.__pad.buttons[0].pressed = true;
        window.__pad.buttons[0].value = 1;
        window.__pad.timestamp = performance.now();
        setTimeout(() => {
          window.__pad.buttons[0].pressed = false;
          window.__pad.buttons[0].value = 0;
          window.__pad.timestamp = performance.now();
        }, 140);
      }, 30);
    })()`);
    await enterStage01(run1.cdp);
    const play = await autoplayStage01(run1.cdp, { maxPlayMs: 260000 });
    fs.writeFileSync(path.join(DATA, 'stage01_play.json'), JSON.stringify(play, null, 2));
    rec('s1-clear', 'Fase 1 chega ao Stage Clear', play.victoryReached, `hp=${play.finalHp} score=${play.finalScore}`);
    if (!play.victoryReached) throw new Error('fase 1 sem vitória');

    const armed = await waitClear(run1.cdp, '__BUGBUSTERS_STAGE01__');
    const clear = armed?.stageClear;
    await run1.cdp.screenshot(path.join(SHOTS, 'stage01_clear.png'));
    const stillHere = (await stageState(run1.cdp, '__BUGBUSTERS_STAGE01__'))?.victoryOpen === true;
    rec(
      's1-dados',
      'Overlay usa a sessão real e a próxima fase oficial',
      Boolean(clear) &&
        stillHere &&
        clear.stageNumber === 1 &&
        clear.bossName === 'CAPITÃO TIMEOUT' &&
        clear.score === armed.score &&
        clear.defeatedEnemies === armed.defeatedEnemiesCount &&
        clear.gameplayMs > 0 &&
        clear.nextStageNumber === 2 &&
        clear.nextStageTitle === 'Invasão na Sala de Justiça – Time PLAC' &&
        clear.nextSceneKey === 'Stage02Scene' &&
        clear.buttonCss.h >= 48,
      `score=${clear?.score} inimigos=${clear?.defeatedEnemies} tempo=${clear?.gameplayMs} botao=${Math.round(clear?.buttonCss?.h ?? 0)} guard=${clear?.guardedConfirms}`
    );
    rec('s1-gamepad-guarda', 'Confirmação do gamepad no comando residual não avança', stillHere && (clear?.guardedConfirms ?? 0) >= 1, `guard=${clear?.guardedConfirms}`);

    const beforeCount = await run1.cdp.eval(`window.__BUGBUSTERS_CLEAR__?.count ?? 0`);
    const x = Math.round(clear.buttonCss.x + clear.buttonCss.w / 2);
    const y = Math.round(clear.buttonCss.y + clear.buttonCss.h / 2);
    await run1.cdp.touchTap(x, y);
    await run1.cdp.touchTap(x, y);
    await run1.cdp.tap('Enter');
    await pulsePad(run1.cdp, 120);
    await waitForScene(run1.cdp, 'Stage02Scene', 15000);
    await sleep(400);
    const after = await stageState(run1.cdp, '__BUGBUSTERS_STAGE02__');
    const bag = await run1.cdp.eval(`window.__BUGBUSTERS_CLEAR__`);
    const session = await run1.cdp.eval(`window.__BUGBUSTERS_SESSION__`);
    rec(
      's1-uma-vez',
      'Toque avança uma vez; segundo toque, Enter e gamepad não repetem',
      bag?.count === beforeCount + 1 && bag.sources?.[beforeCount] === '1:touch' && after?.heroId === 'roberio',
      `fontes=${(bag?.sources ?? []).join(',')}`
    );
    rec(
      's1-sessao',
      'Fase 2 abre com herói, nome e pontuação',
      after?.heroId === 'roberio' && after?.playerName === 'PLAC' && after?.score === clear.score && session?.campaignScore === clear.score && session?.pendingStage === 2,
      `heroi=${after?.heroId} nome=${after?.playerName} score=${after?.score} campanha=${session?.campaignScore}`
    );

    log('\n=== Fase 2: pausa, contagem automática, sem Fase 3 ===');
    const play2 = await autoplayStage02(run1.cdp, { maxPlayMs: 280000 });
    fs.writeFileSync(path.join(DATA, 'stage02_play.json'), JSON.stringify(play2, null, 2));
    rec('s2-clear', 'Fase 2 chega ao Stage Clear', play2.victoryReached, `hp=${play2.finalHp} score=${play2.finalScore}`);
    if (!play2.victoryReached) throw new Error('fase 2 sem vitória');

    const shown = await waitClear(run1.cdp, '__BUGBUSTERS_STAGE02__');
    const overlay = shown?.stageClear;
    await run1.cdp.screenshot(path.join(SHOTS, 'stage02_clear.png'));
    rec(
      's2-dados',
      'Fase 2 mostra o chefão, a pontuação acumulada e o título oficial da Fase 3 sem cena',
      overlay?.stageNumber === 2 &&
        overlay?.bossName === 'GOLEM DO ESCOPO INCHADO' &&
        overlay?.score === shown.score &&
        overlay?.defeatedEnemies === shown.defeatedEnemiesCount &&
        overlay?.gameplayMs > 0 &&
        overlay?.nextStageNumber === 3 &&
        overlay?.nextStageTitle === 'O Corredor da SEFAZ-BA – Autorização Fiscal' &&
        overlay?.nextSceneKey === null &&
        overlay?.buttonCss?.h >= 48,
      `score=${overlay?.score} inimigos=${overlay?.defeatedEnemies} tempo=${overlay?.gameplayMs}`
    );

    const remainBefore = overlay?.remainingMs ?? 0;
    await run1.cdp.setViewport(430, 900, true);
    await sleep(2200);
    const portrait = await stageState(run1.cdp, '__BUGBUSTERS_STAGE02__');
    const remainPortrait = portrait?.stageClear?.remainingMs ?? 0;
    rec(
      's2-pausa',
      'Contagem congela em retrato',
      portrait?.victoryOpen === true && portrait?.stageClear?.paused === true && remainBefore - remainPortrait < 400,
      `antes=${remainBefore} retrato=${remainPortrait} pausado=${portrait?.stageClear?.paused}`
    );
    await run1.cdp.setViewport(1280, 720, false);
    await sleep(300);

    let hiddenOk = false;
    let hiddenDetail = '';
    try {
      const beforeHidden = (await stageState(run1.cdp, '__BUGBUSTERS_STAGE02__'))?.stageClear?.remainingMs ?? 0;
      await run1.cdp.eval(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })`);
      await sleep(1600);
      const mid = await stageState(run1.cdp, '__BUGBUSTERS_STAGE02__');
      await run1.cdp.eval(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })`);
      await sleep(200);
      hiddenOk = mid?.victoryOpen === true && mid?.stageClear?.paused === true && beforeHidden - (mid?.stageClear?.remainingMs ?? 0) < 400;
      hiddenDetail = `antes=${beforeHidden} oculto=${mid?.stageClear?.remainingMs} pausado=${mid?.stageClear?.paused}`;
    } catch (err) {
      hiddenDetail = String(err?.message ?? err).slice(0, 180);
    }
    rec('s2-oculto', 'Contagem congela com a aplicação oculta', hiddenOk, hiddenDetail);

    const countBeforeAuto = await run1.cdp.eval(`window.__BUGBUSTERS_CLEAR__?.count ?? 0`);
    const scoreBeforeAuto = (await stageState(run1.cdp, '__BUGBUSTERS_STAGE02__'))?.score;
    await waitForScene(run1.cdp, 'MainMenuScene', 16000);
    await sleep(400);
    const scenes = await run1.cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScenes(true).map(s => s.scene.key)`);
    const bag2 = await run1.cdp.eval(`window.__BUGBUSTERS_CLEAR__`);
    const session2 = await run1.cdp.eval(`window.__BUGBUSTERS_SESSION__`);
    rec(
      's2-auto',
      'A contagem avança sozinha, uma vez, para o menu',
      bag2?.count === countBeforeAuto + 1 && bag2.sources?.[bag2.sources.length - 1] === '2:auto' && scenes?.includes('MainMenuScene') && !scenes?.includes('Stage03Scene'),
      `fontes=${(bag2?.sources ?? []).join(',')} cenas=${(scenes ?? []).join(',')}`
    );
    rec(
      's2-sessao',
      'A campanha permanece e a Fase 3 não é armada',
      session2?.campaignScore === scoreBeforeAuto && session2?.pendingStage === 2 && session2?.selectedHeroId === 'roberio' && session2?.playerName === 'PLAC',
      `campanha=${session2?.campaignScore} esperado=${scoreBeforeAuto} fase=${session2?.pendingStage} nome=${session2?.playerName}`
    );

    await pulsePad(run1.cdp, 150);
    await run1.cdp.tap('Enter');
    await sleep(500);
    const bag3 = await run1.cdp.eval(`window.__BUGBUSTERS_CLEAR__?.count`);
    const scenesAfter = await run1.cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScenes(true).map(s => s.scene.key)`);
    rec(
      's2-residual',
      'Enter e gamepad depois do avanço não disparam outra transição',
      bag3 === bag2?.count && !scenesAfter?.some((key) => String(key).includes('Stage03')),
      `count=${bag3} cenas=${(scenesAfter ?? []).join(',')}`
    );
  } finally {
    close(run1.proc, run1.cdp);
  }
} finally {
  server.kill();
  const out = {
    generatedAt: new Date().toISOString(),
    port: PORT,
    results,
    pass: results.every((item) => item.pass),
    failCount: results.filter((item) => !item.pass).length
  };
  fs.writeFileSync(path.join(DATA, 'r05_stage_clear_results.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(LOGS, 'validate-r05-stage-clear.log'), logLines.join('\n') + '\n');
  log(`\nResultado: ${out.pass ? 'PASS' : 'FAIL'} (${results.length - out.failCount}/${results.length})`);
  process.exit(out.pass ? 0 : 1);
}
