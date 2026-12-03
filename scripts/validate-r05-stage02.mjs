#!/usr/bin/env node
/**
 * R05 — Fase 2 jogável.
 * Partidas completas (3 heróis), progressão real Fase 1 → Fase 2, Golem, texto, destrutíveis e multitouch emulado.
 * Entrada somente por teclado/toque reais (CDP). Sem teleport, sem dano forçado, sem alterar balanceamento.
 *
 *   node scripts/validate-r05-stage02.mjs
 *   node scripts/validate-r05-stage02.mjs --only=roberio,mobile,progression
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';
import { autoplayStage02 } from './lib/autoplay-stage02.mjs';
import { TouchRig } from './lib/r03c4.mjs';

const args = process.argv.slice(2);
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '').replace('--only=', '').split(',').filter(Boolean);
const want = (id) => ONLY.length === 0 || ONLY.includes(id);

const ART = path.resolve(process.env.R05_ART_DIR ?? 'artifacts/R05-STAGE02-PLAYABLE');
const DATA = path.join(ART, 'data');
const LOGS = path.join(ART, 'logs');
const SHOTS = path.join(ART, 'screenshots');
for (const d of [DATA, LOGS, SHOTS]) fs.mkdirSync(d, { recursive: true });

const PORT = 5198;
const results = [];
const logLines = [];
const log = (line) => {
  const row = `${new Date().toISOString()} ${line}`;
  logLines.push(row);
  console.log(line);
};
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  log(`${pass ? 'OK' : 'FALHA'} ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

async function pressDigit2(cdp) {
  const ev = (type) =>
    cdp.send('Input.dispatchKeyEvent', {
      type,
      key: '2',
      code: 'Digit2',
      windowsVirtualKeyCode: 50,
      nativeVirtualKeyCode: 50
    });
  await ev('keyDown');
  await sleep(40);
  await ev('keyUp');
}

async function openStage02(hero, { mobile = false, width = 1280, height = 720 } = {}) {
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=2&autostart=1&hero=${hero}`;
  const { proc, wsUrl } = await launchChrome({
    port: 9300 + Math.floor(Math.random() * 200),
    url,
    userDataDir: `/tmp/bb-r05-${hero}-${Date.now()}`,
    width,
    height,
    extraFlags: mobile ? ['--touch-events=enabled'] : []
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  if (mobile) await cdp.setViewport(width, height, true, 2);
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(700);
  await cdp.tap('Enter');
  const reached = await waitForScene(cdp, 'Stage02Scene', 8000).catch(() => null);
  if (!reached) {
    await pressDigit2(cdp);
    await waitForScene(cdp, 'Stage02Scene', 12000);
  }
  await sleep(600);
  return { proc, cdp };
}

async function runHero(hero) {
  log(`\n=== Fase 2 completa: ${hero} ===`);
  const { proc, cdp } = await openStage02(hero);
  try {
    const boot = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
    rec(`${hero}-boot`, `${hero} entra na Fase 2`, boot?.stage === 2 && boot?.heroId === hero, `estado=${boot?.progressionState} heroi=${boot?.heroId}`);
    await cdp.screenshot(path.join(SHOTS, `${hero}_stage02_start.png`));
    let shotBoss = false;
    const play = await autoplayStage02(cdp, {
      maxPlayMs: 280_000,
      onTick: async (st) => {
        if (!shotBoss && st.bossHp !== null) {
          shotBoss = true;
          await cdp.screenshot(path.join(SHOTS, `${hero}_golem.png`));
        }
      }
    });
    await cdp.screenshot(path.join(SHOTS, `${hero}_stage02_end.png`));
    const end = await cdp.eval(`window.__BUGBUSTERS_STAGE02__ && window.__BUGBUSTERS_STAGE02__.getState()`);
    fs.writeFileSync(path.join(DATA, `stage02_${hero}.json`), JSON.stringify({ play, endErrors: cdp.consoleErrors.slice(0, 20) }, null, 2));
    rec(`${hero}-victory`, `${hero} conclui a Fase 2`, play.victoryReached && !play.gameOver, `t=${play.elapsedWallSec}s hp=${play.finalHp} score=${play.finalScore} estados=${play.statesVisited.join(',')}`);
    rec(`${hero}-golem`, `${hero} derrota o Golem`, play.bossSeen && play.bossDefeated, `slam=${play.bossSlamSeen} throw=${play.bossThrowSeen}`);
    rec(`${hero}-joao`, `${hero} encontra o João`, play.joaoSeen, play.statesVisited.filter((s) => s.startsWith('ZONE2')).join(','));
    rec(`${hero}-text`, `${hero} textos ambientais sem espelhamento`, play.textOrientationOk && end?.textOrientationOk !== false, '');
    rec(`${hero}-destruct`, `${hero} quebra ao menos um destrutível`, play.destructibleBroken, '');
    rec(`${hero}-weapon`, `${hero} coleta teclado ou notebook`, play.weaponCollected, '');
    rec(`${hero}-camera`, `${hero} câmera trava a arena durante o combate`, play.cameraLocked, '');
    rec(
      `${hero}-collision`,
      `${hero} permanece na faixa caminhável`,
      play.minHeroY >= 490 && play.maxHeroY <= 710 && play.maxHeroX <= 6600,
      `y=${play.minHeroY}..${play.maxHeroY} xMax=${play.maxHeroX}`
    );
    const hardErrors = cdp.consoleErrors.filter((e) => !/AudioContext|favicon/i.test(e));
    rec(`${hero}-console`, `${hero} sem exceção de runtime`, hardErrors.length === 0, hardErrors.slice(0, 3).join(' | '));
    return play;
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runMobile() {
  log('\n=== Multitouch emulado 844x390 ===');
  const { proc, cdp } = await openStage02('mark', { mobile: true, width: 844, height: 390 });
  try {
    const rig = new TouchRig(cdp);
    await rig.refreshRect();
    const pad = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getTouchPad()`);
    rec('mobile-pad', 'Controles virtuais visíveis no viewport móvel', Boolean(pad?.visible), `moveType=${pad?.moveType}`);
    if (!pad?.visible || !pad.moveCenter) return;
    const before = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
    await rig.down(1, pad.moveCenter.x, pad.moveCenter.y);
    await rig.move(1, pad.moveCenter.x + pad.moveRadius * 0.85, pad.moveCenter.y);
    const attack = (pad.buttons || []).find((b) => b.id === 'ATTACK');
    if (attack) await rig.down(2, attack.cx, attack.cy);
    await sleep(280);
    const held = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getTouchPad().held`);
    const after = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
    await cdp.screenshot(path.join(SHOTS, 'mobile_multitouch_844x390.png'));
    await rig.up(2);
    await rig.up(1);
    await sleep(200);
    const released = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getTouchPad().held`);
    const moved = after.heroX > before.heroX + 4;
    rec(
      'mobile-multi',
      'Multitouch simultâneo: andar e atacar',
      Array.isArray(held) && held.includes('MOVE_RIGHT') && held.includes('ATTACK') && moved,
      `held=${(held || []).join('+')} dx=${after.heroX - before.heroX}`
    );
    rec('mobile-release', 'Nenhum comando preso ao soltar os dois dedos', Array.isArray(released) && released.length === 0, (released || []).join(','));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runProgression() {
  log('\n=== Progressão real Fase 1 → Fase 2 (Robério) ===');
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1`;
  const { proc, wsUrl } = await launchChrome({
    port: 9444,
    url,
    userDataDir: `/tmp/bb-r05-prog-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  try {
    await waitForScene(cdp, 'TitleScene', 30000);
    await sleep(700);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 8000);
    await sleep(500);
    await cdp.tap('Enter');
    await sleep(500);
    await cdp.typeText('PLAC');
    await sleep(150);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'CharacterSelectScene', 8000);
    await sleep(600);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage01Scene', 15000);
    const play = await autoplayStage01(cdp, { maxPlayMs: 260_000 });
    fs.writeFileSync(path.join(DATA, 'progression_stage01_roberio.json'), JSON.stringify(play, null, 2));
    rec('prog-s1', 'Fase 1 concluída com Stage Clear', play.victoryReached, `score=${play.finalScore} hp=${play.finalHp}`);
    if (!play.victoryReached) return;
    const before = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage02Scene', 15000);
    await sleep(800);
    const after = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
    await cdp.screenshot(path.join(SHOTS, 'progression_stage02_entry.png'));
    rec(
      'prog-s2',
      'Stage Clear abre a Fase 2 com herói, nome e pontuação',
      after?.stage === 2 && after?.heroId === 'roberio' && after?.playerName === 'PLAC' && after?.score === before.score,
      `heroi=${after?.heroId} nome=${after?.playerName} score=${after?.score} (fase1=${before.score})`
    );
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

const server = await startServer({ port: PORT, mode: 'preview' });
try {
  for (const hero of ['roberio', 'carlos', 'mark']) {
    if (want(hero)) await runHero(hero);
  }
  if (want('mobile')) {
    try {
      await runMobile();
    } catch (err) {
      rec('mobile-error', 'Multitouch emulado executou sem exceção', false, String(err?.message ?? err).slice(0, 240));
    }
  }
  if (want('progression')) {
    try {
      await runProgression();
    } catch (err) {
      rec('prog-error', 'Progressão Fase 1 → Fase 2 executou sem exceção', false, String(err?.message ?? err).slice(0, 240));
    }
  }
} finally {
  server.kill();
  const out = {
    generatedAt: new Date().toISOString(),
    port: PORT,
    results,
    pass: results.every((r) => r.pass),
    failCount: results.filter((r) => !r.pass).length
  };
  fs.writeFileSync(path.join(DATA, 'r05_stage02_results.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(LOGS, 'validate-r05-stage02.log'), logLines.join('\n') + '\n');
  log(`\nResultado: ${out.pass ? 'PASS' : 'FAIL'} (${results.length - out.failCount}/${results.length})`);
  process.exitCode = out.pass ? 0 : 1;
}
