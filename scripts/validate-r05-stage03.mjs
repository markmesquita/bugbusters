#!/usr/bin/env node
/**
 * R05 — Fase 3 jogável.
 * Três heróis, Dona Fisco, progressão Fase 2 → Fase 3, NPCs sem blindado e multitouch emulado.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage03 } from './lib/autoplay-stage03.mjs';
import { setMoveKeys } from './lib/autoplay.mjs';
import { TouchRig } from './lib/r03c4.mjs';

const ART = path.resolve('artifacts/R05-STAGE03-PLAYABLE');
const DATA = path.join(ART, 'data');
const SHOTS = path.join(ART, 'screenshots');
for (const dir of [DATA, SHOTS]) fs.mkdirSync(dir, { recursive: true });

const PORT = 5212;
const results = [];
const log = (line) => console.log(line);
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  log(`${pass ? 'OK' : 'FALHA'} ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

async function pressDigit(cdp, digit) {
  const code = 48 + Number(digit);
  const ev = (type) =>
    cdp.send('Input.dispatchKeyEvent', {
      type,
      key: String(digit),
      code: `Digit${digit}`,
      windowsVirtualKeyCode: code,
      nativeVirtualKeyCode: code
    });
  await ev('keyDown');
  await sleep(40);
  await ev('keyUp');
}

async function openDev(hero, stage, { mobile = false, width = 1280, height = 720 } = {}) {
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=${stage}&autostart=1&hero=${hero}`;
  const { proc, wsUrl } = await launchChrome({
    port: 9400 + Math.floor(Math.random() * 200),
    url,
    userDataDir: `/tmp/bb-r05-s3-${hero}-${stage}-${Date.now()}`,
    width,
    height,
    extraFlags: mobile ? ['--touch-events=enabled'] : []
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  if (mobile) await cdp.setViewport(width, height, true, 2);
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(500);
  await cdp.tap('Enter');
  const key = stage === 3 ? 'Stage03Scene' : 'Stage02Scene';
  const reached = await waitForScene(cdp, key, 8000).catch(() => null);
  if (!reached) {
    await pressDigit(cdp, stage);
    await waitForScene(cdp, key, 12000);
  }
  await sleep(500);
  return { proc, cdp };
}

async function runHero(hero) {
  log(`\n=== Fase 3: ${hero} ===`);
  const { proc, cdp } = await openDev(hero, 3);
  try {
    const boot = await cdp.eval(`window.__BUGBUSTERS_STAGE03__ && window.__BUGBUSTERS_STAGE03__.getState()`);
    rec(`${hero}-boot`, `${hero} entra na Fase 3`, boot?.stage === 3 && boot?.heroId === hero, `estado=${boot?.progressionState}`);
    await cdp.screenshot(path.join(SHOTS, `${hero}_start.png`));
    const play = await autoplayStage03(cdp, { maxPlayMs: hero === 'roberio' ? 210000 : 180000 });
    fs.writeFileSync(path.join(DATA, `${hero}.json`), JSON.stringify(play, null, 2));
    await cdp.screenshot(path.join(SHOTS, `${hero}_end.png`));
    rec(`${hero}-fisco`, `${hero} derrota Dona Fisco`, play.bossSeen && play.bossDefeated, `hp=${play.finalHp} x=${play.maxHeroX} estados=${play.statesVisited.join(',')}`);
    rec(`${hero}-vivo`, `${hero} não cai em game over`, !play.gameOver && play.finalHp > 0, `hp=${play.finalHp} gameOver=${play.gameOver}`);
    rec(`${hero}-npcs`, `${hero} encontra Luciano e Zé sem blindado`, play.lucianoSeen && play.zeSeen && !play.vanSpawned, `van=${play.vanSpawned} npcMax=${play.npcMaxX}`);
    rec(`${hero}-rtm`, `${hero} quebra o bloqueio de RTM`, play.rtmReleased && play.destructibleBroken, `rtm=${play.rtmReleased}`);
    rec(`${hero}-horizonte`, `NPCs não entram na arena da Dona Fisco`, play.npcMaxX < 4300, `npcMax=${play.npcMaxX}`);
    const hard = cdp.consoleErrors.filter((e) => !/AudioContext|favicon/i.test(e));
    rec(`${hero}-console`, `${hero} sem exceção de runtime`, hard.length === 0, hard.slice(0, 2).join(' | '));
    return play;
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runHandoff() {
  log('\n=== Fase 2 → Fase 3 ===');
  const { proc, cdp } = await openDev('mark', 2);
  try {
    const before = await cdp.eval(`window.__BUGBUSTERS_STAGE02__ && window.__BUGBUSTERS_STAGE02__.getState()`);
    rec('s2-boot', 'Fase 2 ainda abre', before?.stage === 2 && before?.heroId === 'mark', `estado=${before?.progressionState}`);
    await setMoveKeys(cdp, { right: true, run: true });
    await sleep(400);
    await cdp.releaseAll();
    const moved = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState().heroX`);
    rec('s2-move', 'Fase 2 ainda anda', moved > before.heroX + 4, `dx=${moved - before.heroX}`);
    const handed = await cdp.eval(`(() => { const s = window.__BUGBUSTERS_GAME__.scene.getScene('Stage02Scene'); s.completeStage(); return s.score; })()`);
    await sleep(400);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage03Scene', 12000);
    const after = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getState()`);
    rec(
      's2-s3',
      'Stage Clear da Fase 2 abre a Fase 3 com herói e pontuação',
      after?.heroId === 'mark' && after?.score === handed && after?.playerName === before.playerName,
      `heroi=${after?.heroId} score=${after?.score} esperado=${handed} nome=${after?.playerName}`
    );
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runStage1() {
  log('\n=== Fase 1 ainda abre ===');
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1`;
  const { proc, wsUrl } = await launchChrome({
    port: 9601,
    url,
    userDataDir: `/tmp/bb-r05-s1-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  try {
    await cdp.connect();
    await waitForScene(cdp, 'TitleScene', 30000);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 10000);
    await cdp.tap('Enter');
    await sleep(400);
    await cdp.typeText('PLAC');
    await cdp.tap('Enter');
    await waitForScene(cdp, 'CharacterSelectScene', 10000);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage01Scene', 12000);
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE01__ && window.__BUGBUSTERS_STAGE01__.getState()`);
    rec('s1-boot', 'Fase 1 abre pelo menu', st?.heroId === 'roberio' || Boolean(st?.heroX), `heroi=${st?.heroId} x=${st?.heroX}`);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runMobile() {
  log('\n=== Multitouch emulado ===');
  const { proc, cdp } = await openDev('carlos', 3, { mobile: true, width: 844, height: 390 });
  try {
    const rig = new TouchRig(cdp);
    await rig.refreshRect();
    const pad = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getTouchPad()`);
    rec('mobile-pad', 'Controles virtuais visíveis', Boolean(pad?.visible), `moveType=${pad?.moveType}`);
    if (!pad?.visible || !pad.moveCenter) return;
    const before = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getState()`);
    await rig.down(1, pad.moveCenter.x, pad.moveCenter.y);
    await rig.move(1, pad.moveCenter.x + pad.moveRadius * 0.85, pad.moveCenter.y);
    const attack = (pad.buttons || []).find((b) => b.id === 'ATTACK');
    if (attack) await rig.down(2, attack.cx, attack.cy);
    await sleep(300);
    const held = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getTouchPad().held`);
    const after = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getState()`);
    await cdp.screenshot(path.join(SHOTS, 'mobile_multitouch.png'));
    await rig.up(2);
    await rig.up(1);
    await sleep(200);
    const released = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getTouchPad().held`);
    rec(
      'mobile-multi',
      'Multitouch simultâneo: andar e atacar',
      Array.isArray(held) && held.includes('MOVE_RIGHT') && held.includes('ATTACK') && after.heroX > before.heroX + 4,
      `held=${(held || []).join('+')} dx=${after.heroX - before.heroX}`
    );
    rec('mobile-release', 'Nenhum comando preso', Array.isArray(released) && released.length === 0, (released || []).join(','));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

const ONLY = (process.argv.find((arg) => arg.startsWith('--only=')) ?? '').replace('--only=', '').split(',').filter(Boolean);
const want = (id) => ONLY.length === 0 || ONLY.includes(id);

async function runClearToMenu() {
  log('\n=== Fim da Fase 3 volta ao menu ===');
  const { proc, cdp } = await openDev('roberio', 3);
  try {
    const score = await cdp.eval(`(() => { const s = window.__BUGBUSTERS_GAME__.scene.getScene('Stage03Scene'); s.completeStage(); return s.score; })()`);
    await sleep(900);
    const overlay = await cdp.eval(`window.__BUGBUSTERS_STAGE03__.getState().stageClear`);
    rec(
      's3-clear',
      'Stage Clear da Fase 3 anuncia Dona Fisco e abre a Fase 4',
      overlay?.stageNumber === 3 && overlay?.bossName === 'DONA FISCO' && overlay?.nextSceneKey === 'Stage04Scene',
      `fase=${overlay?.stageNumber} chefe=${overlay?.bossName} proxima=${overlay?.nextSceneKey}`
    );
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage04Scene', 12000);
    const next = await cdp.eval(`window.__BUGBUSTERS_STAGE04__ && window.__BUGBUSTERS_STAGE04__.getState()`);
    rec('s3-menu', 'A Fase 3 entrega a Fase 4 com a campanha do mesmo herói', next?.stage === 4 && next?.heroId === 'roberio' && next?.campaignScore === score, `fase=${next?.stage} heroi=${next?.heroId}`);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

const proc = await startServer({ port: PORT, mode: 'dev' });
try {
  if (want('roberio')) await runHero('roberio');
  if (want('carlos')) await runHero('carlos');
  if (want('mark')) await runHero('mark');
  if (want('handoff')) await runHandoff();
  if (want('stage1')) await runStage1();
  if (want('mobile')) await runMobile();
  if (want('clear')) await runClearToMenu();
} finally {
  proc.kill();
  fs.writeFileSync(path.join(DATA, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass);
  log(`\n${results.length - failed.length}/${results.length} ok`);
  if (failed.length) process.exit(1);
}
