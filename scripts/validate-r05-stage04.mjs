#!/usr/bin/env node
/**
 * R05 — Fase 4 jogável.
 * Três heróis, Mecha-Mainframe, transição Fase 3 → Fase 4, RDM, blindado e multitouch.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage04 } from './lib/autoplay-stage04.mjs';
import { setMoveKeys } from './lib/autoplay.mjs';
import { TouchRig } from './lib/r03c4.mjs';

const ART = path.resolve('artifacts/R05-STAGE04-PLAYABLE');
const DATA = path.join(ART, 'data');
const SHOTS = path.join(ART, 'screenshots');
for (const dir of [DATA, SHOTS]) fs.mkdirSync(dir, { recursive: true });

const PORT = 5216;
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
    userDataDir: `/tmp/bb-r05-s4-${hero}-${stage}-${Date.now()}`,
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
  const key = stage === 4 ? 'Stage04Scene' : stage === 3 ? 'Stage03Scene' : 'Stage02Scene';
  const reached = await waitForScene(cdp, key, 8000).catch(() => null);
  if (!reached) {
    await pressDigit(cdp, stage);
    await waitForScene(cdp, key, 12000);
  }
  await sleep(500);
  return { proc, cdp };
}

function zoneShots(hero) {
  const seen = { z1: false, z2: false, z3: false, rdm: false, rdmClosed: false, boss: false, parallax: false };
  return async (st, cdp) => {
    const shot = async (name) => {
      await cdp.screenshot(path.join(SHOTS, `${hero}_${name}.png`));
    };
    if (!seen.z1 && st.heroX > 500) {
      seen.z1 = true;
      await shot('z1');
    }
    if (!seen.parallax && st.heroX > 900 && st.heroX < 1600) {
      seen.parallax = true;
      await shot('parallax_a');
      await sleep(400);
      await shot('parallax_b');
    }
    if (!seen.z2 && st.heroX > 2500) {
      seen.z2 = true;
      await shot('z2');
    }
    if (!seen.rdmClosed && st.heroX > 3000 && st.rdmReleased !== true) {
      seen.rdmClosed = true;
      await shot('rdm_closed');
    }
    if (!seen.rdm && st.rdmReleased) {
      seen.rdm = true;
      await shot('rdm_open');
    }
    if (!seen.z3 && st.bossHp !== null) {
      seen.z3 = true;
      await shot('z3_boss');
    }
    if (!seen.boss && st.bossDefeated) {
      seen.boss = true;
      await shot('boss_down');
    }
  };
}

async function runHero(hero) {
  log(`\n=== Fase 4: ${hero} ===`);
  const { proc, cdp } = await openDev(hero, 4);
  try {
    const boot = await cdp.eval(`window.__BUGBUSTERS_STAGE04__ && window.__BUGBUSTERS_STAGE04__.getState()`);
    rec(`${hero}-boot`, `${hero} entra na Fase 4`, boot?.stage === 4 && boot?.heroId === hero, `estado=${boot?.progressionState}`);
    const play = await autoplayStage04(cdp, {
      maxPlayMs: hero === 'roberio' ? 220000 : 190000,
      onSample: hero === 'roberio' ? zoneShots(hero) : null
    });
    fs.writeFileSync(path.join(DATA, `${hero}.json`), JSON.stringify(play, null, 2));
    rec(`${hero}-mecha`, `${hero} derrota o Mecha-Mainframe`, play.bossSeen && play.bossDefeated, `hp=${play.finalHp} x=${play.maxHeroX}`);
    rec(`${hero}-vivo`, `${hero} não cai em game over`, !play.gameOver && play.finalHp > 0, `hp=${play.finalHp}`);
    rec(`${hero}-npcs`, `${hero} encontra Zé e Luciano`, play.zeSeen && play.lucianoSeen, `npcMax=${play.npcMaxX}`);
    rec(`${hero}-rdm`, `${hero} libera a barreira da RDM`, play.rdmReleased, `rdm=${play.rdmReleased}`);
    rec(`${hero}-van`, `${hero} aciona o blindado`, play.vanSpawned, `van=${play.vanSpawned}`);
    rec(`${hero}-clear`, `${hero} chega ao Stage Clear`, play.victoryReached, `estados=${play.statesVisited.join(',')}`);
    rec(`${hero}-horizon`, `${hero} mantém NPCs antes da arena`, play.npcMaxX < 4300, `npcMax=${play.npcMaxX}`);
    return play;
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runHandoff() {
  log('\n=== Fase 3 → Fase 4 ===');
  const { proc, cdp } = await openDev('roberio', 3);
  try {
    await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScene('Stage03Scene').completeStage()`);
    await sleep(900);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage04Scene', 12000);
    const st = await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_STAGE04__ && window.__BUGBUSTERS_STAGE04__.getState();
      return s ? { stage: s.stage, heroId: s.heroId } : null;
    })()`);
    rec('handoff', 'Fase 3 concluída abre a Fase 4 com o mesmo herói', st?.stage === 4 && st?.heroId === 'roberio', JSON.stringify(st));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runClearToMenu() {
  log('\n=== Stage Clear da Fase 4 ===');
  const { proc, cdp } = await openDev('mark', 4);
  try {
    await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScene('Stage04Scene').completeStage()`);
    await sleep(900);
    const overlay = await cdp.eval(`window.__BUGBUSTERS_STAGE04__ && window.__BUGBUSTERS_STAGE04__.getState().stageClear`);
    rec('clear-overlay', 'overlay da Fase 4 não declara final de campanha', overlay?.stageNumber === 4 && overlay?.nextSceneKey === null, JSON.stringify(overlay));
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 12000);
    rec('clear-menu', 'Fase 4 sem sucessora volta ao menu', true);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runMobile() {
  log('\n=== Multitouch ===');
  const { proc, cdp } = await openDev('carlos', 4, { mobile: true, width: 844, height: 390 });
  try {
    const rig = new TouchRig(cdp);
    await rig.refreshRect();
    const pad = await cdp.eval(`window.__BUGBUSTERS_STAGE04__.getTouchPad()`);
    const before = await cdp.eval(`window.__BUGBUSTERS_STAGE04__.getState().heroX`);
    await rig.down(1, pad.moveCenter.x, pad.moveCenter.y);
    await rig.move(1, pad.moveCenter.x + pad.moveRadius * 0.85, pad.moveCenter.y);
    const attack = (pad.buttons || []).find((b) => b.id === 'ATTACK');
    if (attack) await rig.down(2, attack.cx, attack.cy);
    await sleep(400);
    const held = await cdp.eval(`window.__BUGBUSTERS_STAGE04__.getTouchPad().held`);
    const after = await cdp.eval(`window.__BUGBUSTERS_STAGE04__.getState().heroX`);
    await cdp.screenshot(path.join(SHOTS, 'mobile_multitouch.png'));
    await rig.up(2);
    await rig.up(1);
    await sleep(200);
    const left = await cdp.eval(`window.__BUGBUSTERS_STAGE04__.getTouchPad().held`);
    rec('touch-hold', 'movimento e ataque simultâneos', Array.isArray(held) && held.includes('MOVE_RIGHT') && held.includes('ATTACK') && after > before + 4, `held=${(held || []).join(',')} dx=${(after - before).toFixed(1)}`);
    rec('touch-release', 'soltar os dois comandos limpa o estado', Array.isArray(left) && left.length === 0, `restou=${(left || []).join(',')}`);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runSmoke(stage, key) {
  const { proc, cdp } = await openDev('roberio', stage);
  try {
    const scene = await cdp.eval(`window.__BUGBUSTERS_GAME__?.scene?.getScenes?.(true)?.map(s => s.sys.settings.key).join(',')`);
    rec(`smoke-${stage}`, `Fase ${stage} ainda abre`, String(scene).includes(key), scene);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

const server = await startServer({ port: PORT, mode: 'dev' });
try {
  const heroes = {};
  for (const hero of ['roberio', 'carlos', 'mark']) heroes[hero] = await runHero(hero);
  await runHandoff();
  await runClearToMenu();
  await runMobile();
  await runSmoke(2, 'Stage02Scene');
  await runSmoke(3, 'Stage03Scene');
  const summary = {
    generatedAt: new Date().toISOString(),
    pass: results.every((item) => item.pass),
    results,
    heroes
  };
  fs.writeFileSync(path.join(ART, 'TEST_RESULTS.json'), JSON.stringify(summary, null, 2));
  log(`\n${summary.pass ? 'FASE 4 OK' : 'FASE 4 COM FALHAS'} ${results.filter((item) => item.pass).length}/${results.length}`);
  if (!summary.pass) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
