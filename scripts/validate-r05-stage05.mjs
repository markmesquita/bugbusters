#!/usr/bin/env node
/** R05 — Fase 5 jogável: 3 heróis, F4→F5, NPCs, RDM, clones, chefão e smoke. */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage05 } from './lib/autoplay-stage05.mjs';

const ART = path.resolve('artifacts/R05-STAGE05-PLAYABLE');
const DATA = path.join(ART, 'data');
const SHOTS = path.join(ART, 'screenshots');
const LOGS = path.join(ART, 'logs');
for (const dir of [DATA, SHOTS, LOGS]) fs.mkdirSync(dir, { recursive: true });
const PORT = 5217;
const results = [];
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'OK' : 'FALHA'} ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

async function pressDigit(cdp, digit) {
  const code = 48 + Number(digit);
  for (const type of ['keyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key: String(digit), code: `Digit${digit}`,
      windowsVirtualKeyCode: code, nativeVirtualKeyCode: code
    });
    await sleep(35);
  }
}

async function openDev(hero, stage) {
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=${stage}&autostart=1&hero=${hero}`;
  const { proc, wsUrl } = await launchChrome({
    port: 9600 + Math.floor(Math.random() * 150), url,
    userDataDir: `/tmp/bb-r05-s5-${hero}-${stage}-${Date.now()}`, width: 1280, height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(450);
  await cdp.tap('Enter');
  const key = `Stage0${stage}Scene`;
  if (!await waitForScene(cdp, key, 9000).catch(() => null)) {
    await pressDigit(cdp, stage);
    await waitForScene(cdp, key, 12000);
  }
  await sleep(500);
  return { proc, cdp };
}

function screenshots(hero) {
  const seen = new Set();
  return async (st, cdp) => {
    const shot = async (id) => {
      if (seen.has(id)) return;
      seen.add(id);
      await cdp.screenshot(path.join(SHOTS, `${hero}_${id}.png`));
    };
    if (st.heroX > 500) await shot('z1');
    if (st.parasiteCloneSpawns > 0) await shot('parasite_clones');
    if (st.heroX > 2500) await shot('z2');
    if (st.consentGranted) await shot('consent');
    if (st.bossHp !== null) await shot('z3_boss');
    if (st.bossDefeated) await shot('boss_down');
  };
}

async function runHero(hero) {
  console.log(`\n=== Fase 5: ${hero} ===`);
  const { proc, cdp } = await openDev(hero, 5);
  try {
    const boot = await cdp.eval(`window.__BUGBUSTERS_STAGE05__?.getState()`);
    rec(`${hero}-boot`, `${hero} entra na Fase 5`, boot?.stage === 5 && boot?.heroId === hero);
    const play = await autoplayStage05(cdp, {
      maxPlayMs: hero === 'roberio' ? 240000 : 220000,
      onSample: hero === 'roberio' ? screenshots(hero) : null
    });
    fs.writeFileSync(path.join(DATA, `${hero}.json`), JSON.stringify(play, null, 2));
    rec(`${hero}-boss`, `${hero} derrota O Gênio Corrompido`, play.bossSeen && play.bossDefeated, `hp=${play.finalHp}`);
    rec(`${hero}-live`, `${hero} conclui sem game over`, !play.gameOver && play.finalHp > 0, `hp=${play.finalHp}`);
    rec(`${hero}-npcs`, `${hero} encontra João, Zé e Banco`, play.joaoSeen && play.zeSeen && play.bancoSeen);
    rec(`${hero}-rdm`, `${hero} libera RDM com consentimento`, play.rdmReleased && play.consentGranted);
    rec(`${hero}-clones`, `${hero} respeita teto de duplicação`, play.cloneSpawns > 0 && play.cloneCapRespected, `${play.cloneSpawns}/4`);
    rec(`${hero}-clear`, `${hero} chega ao Stage Clear`, play.victoryReached, play.statesVisited.join(','));
    rec(`${hero}-horizon`, `${hero} mantém NPCs antes da arena`, play.npcMaxX < 4300, `npcMax=${play.npcMaxX}`);
    return play;
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runHandoff() {
  console.log('\n=== Fase 4 → Fase 5 ===');
  const { proc, cdp } = await openDev('roberio', 4);
  try {
    await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScene('Stage04Scene').completeStage()`);
    await sleep(900);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage05Scene', 12000);
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE05__?.getState()`);
    rec('handoff-f4-f5', 'Stage Clear da Fase 4 abre a Fase 5', st?.stage === 5 && st?.heroId === 'roberio', JSON.stringify(st && { stage: st.stage, heroId: st.heroId }));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runClearToMenu() {
  const { proc, cdp } = await openDev('mark', 5);
  try {
    await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScene('Stage05Scene').completeStage()`);
    await sleep(900);
    const overlay = await cdp.eval(`window.__BUGBUSTERS_STAGE05__?.getState().stageClear`);
    rec('clear-overlay', 'Fase 5 não declara final da campanha', overlay?.stageNumber === 5 && overlay?.nextSceneKey === null, JSON.stringify(overlay));
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 12000);
    rec('clear-menu', 'Fase 5 volta ao menu sem Fase 6', true);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runSmoke(stage) {
  const { proc, cdp } = await openDev('roberio', stage);
  try {
    const active = await cdp.eval(`window.__BUGBUSTERS_GAME__?.scene?.getScenes?.(true)?.map(s => s.sys.settings.key).join(',')`);
    rec(`smoke-${stage}`, `Fase ${stage} ainda abre`, String(active).includes(`Stage0${stage}Scene`), active);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

const server = await startServer({ port: PORT, mode: 'dev' });
try {
  const heroes = {};
  const heroArg = process.argv.find((arg) => arg.startsWith('--hero='))?.split('=')[1];
  const selectedHeroes = heroArg ? [heroArg] : ['roberio', 'carlos', 'mark'];
  for (const hero of selectedHeroes) heroes[hero] = await runHero(hero);
  if (!heroArg) {
    await runHandoff();
    await runClearToMenu();
    for (const stage of [2, 3, 4]) await runSmoke(stage);
  }
  const summary = { generatedAt: new Date().toISOString(), pass: results.every((r) => r.pass), results, heroes };
  fs.writeFileSync(path.join(ART, 'TEST_RESULTS.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(LOGS, 'validation-summary.log'), results.map((r) => `${r.pass ? 'PASS' : 'FAIL'} ${r.id} ${r.detail}`).join('\n') + '\n');
  console.log(`\n${summary.pass ? 'FASE 5 OK' : 'FASE 5 COM FALHAS'} ${results.filter((r) => r.pass).length}/${results.length}`);
  if (!summary.pass) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
