#!/usr/bin/env node
/** R05 — Fase 6 + finale: três heróis, F5→F6, persistência e evidências. */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage06 } from './lib/autoplay-stage06.mjs';

const ART = path.resolve('artifacts/R05-STAGE06-FINALE');
const DATA = path.join(ART, 'data');
const SHOTS = path.join(ART, 'screenshots');
const LOGS = path.join(ART, 'logs');
for (const dir of [DATA, SHOTS, LOGS]) fs.mkdirSync(dir, { recursive: true });
const PORT = 5218;
const results = [];
const record = (id, name, pass, detail = '') => {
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

async function openDev(hero, stage, userDataDir = `/tmp/bb-r05-s6-${hero}-${stage}-${Date.now()}`) {
  const url = `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=${stage}&autostart=1&hero=${hero}`;
  const { proc, wsUrl } = await launchChrome({
    port: 12000 + Math.floor(Math.random() * 10000), url, userDataDir, width: 1280, height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(450);
  await cdp.tap('Enter');
  const key = `Stage0${stage}Scene`;
  if (!await waitForScene(cdp, key, 10000).catch(() => null)) {
    await pressDigit(cdp, stage);
    await waitForScene(cdp, key, 12000);
  }
  await sleep(500);
  return { proc, cdp, userDataDir };
}

function screenshotSampler(hero) {
  const seen = new Set();
  return async (state, cdp) => {
    const shot = async (id) => {
      if (seen.has(id)) return;
      seen.add(id);
      await cdp.screenshot(path.join(SHOTS, `${hero}_${id}.png`));
    };
    if (state.heroX > 500) await shot('z1_elites');
    if (state.heroX > 2500) await shot('z2_rdm');
    if (state.bossHp !== null) await shot('z3_boss');
    if (state.bossDefeated) await shot('boss_defeated');
    if (['LEVER_ACTIVATED', 'COIN_FLIGHT', 'CREDITED', 'CAMPAIGN_RESULT'].includes(state.finaleStep)) {
      await shot(`finale_${String(state.finaleStep).toLowerCase()}`);
    }
  };
}

async function runHero(hero, { keepProfile = false } = {}) {
  console.log(`\n=== Fase 6: ${hero} ===`);
  const profile = `/tmp/bb-r05-s6-persist-${hero}-${Date.now()}`;
  const { proc, cdp } = await openDev(hero, 6, profile);
  try {
    const boot = await cdp.eval(`window.__BUGBUSTERS_STAGE06__?.getState()`);
    record(`${hero}-boot`, `${hero} entra na Fase 6`, boot?.stage === 6 && boot?.heroId === hero);
    const play = await autoplayStage06(cdp, {
      maxPlayMs: hero === 'carlos' ? 360000 : 320000,
      onSample: screenshotSampler(hero)
    });
    fs.writeFileSync(path.join(DATA, `${hero}.json`), JSON.stringify(play, null, 2));
    record(`${hero}-boss`, `${hero} derrota Apocalipse Zero-Day`,
      play.bossSeen && play.bossDefeated, `hp=${play.finalHp}`);
    record(`${hero}-live`, `${hero} conclui sem game over`,
      !play.gameOver && play.finalHp > 0, `hp=${play.finalHp}`);
    record(`${hero}-rdm`, `${hero} sincroniza a liberação da RDM`,
      play.zeSeen && play.rdmReleased);
    record(`${hero}-finale`, `${hero} inicia a finale específica`,
      play.finaleStarted && play.victoryPersisted, play.finaleSteps.join(','));
    record(`${hero}-menu`, `${hero} termina no menu principal`, play.menuReached);
    if (keepProfile && play.victoryPersisted) {
      // Garante flush do localStorage antes de encerrar o Chrome headless.
      await sleep(600);
      await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.campaignCompletion.v1') || 'null')`);
      await sleep(400);
    }
    return { play, profile: keepProfile ? profile : null };
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runHandoff() {
  console.log('\n=== Fase 5 → Fase 6 ===');
  const { proc, cdp } = await openDev('roberio', 5);
  try {
    await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScene('Stage05Scene').completeStage()`);
    await sleep(950);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage06Scene', 12000);
    const state = await cdp.eval(`window.__BUGBUSTERS_STAGE06__?.getState()`);
    record('handoff-f5-f6', 'Stage Clear da Fase 5 abre a Fase 6',
      state?.stage === 6 && state?.heroId === 'roberio');
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runSkipAndPersistence() {
  console.log('\n=== Persistência após reinício ===');
  const { proc, cdp } = await openDev('roberio', 6);
  try {
    await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_GAME__.scene.getScene('Stage06Scene');
      s.progressionState = 'ZONE2_CLEARED';
      s.hero.groundX = 4700;
      return true;
    })()`);
    await sleep(1800);
    await cdp.eval(`(() => { window.__BUGBUSTERS_STAGE06__.defeatBossForTest(); return true; })()`);
    await sleep(500);
    const started = await cdp.eval(`window.__BUGBUSTERS_STAGE06__?.getState?.()?.finaleStarted === true`);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 12000);
    const diskBefore = await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.campaignCompletion.v1') || 'null')`);
    // Reinício limpo da aplicação: recarrega e reabre a Fase 6.
    await cdp.eval(`(() => { location.href = location.pathname + '?skipIntro=1&devStage=6&autostart=1&hero=roberio'; return true; })()`);
    await waitForScene(cdp, 'TitleScene', 30000);
    await sleep(450);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage06Scene', 12000);
    const saved = await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_STAGE06__?.getState?.();
      return {
        sessionCompleted: s?.session?.campaignCompleted === true,
        sessionScore: s?.session?.campaignFinalScore ?? 0,
        disk: JSON.parse(localStorage.getItem('bugbusters.campaignCompletion.v1') || 'null')
      };
    })()`);
    record('persistence-restart', 'reinício limpo preserva a vitória',
      started === true &&
      diskBefore?.campaignCompleted === true &&
      saved?.sessionCompleted === true &&
      saved?.disk?.campaignCompleted === true,
      JSON.stringify({ diskBefore, saved }));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runFinaleSkip() {
  const profile = `/tmp/bb-r05-s6-finale-skip-${Date.now()}`;
  const { proc, cdp } = await openDev('mark', 6, profile);
  try {
    // Atalho de teste apenas prepara a arena; o dano final passa pelo contrato real do chefão.
    await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_GAME__.scene.getScene('Stage06Scene');
      s.progressionState = 'ZONE2_CLEARED';
      s.hero.groundX = 4700;
      return true;
    })()`);
    await sleep(1500);
    await cdp.eval(`(() => { window.__BUGBUSTERS_STAGE06__.defeatBossForTest(); return true; })()`);
    await sleep(1400);
    const before = await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_STAGE06__?.getState?.();
      return s ? { victoryPersisted: s.victoryPersisted, finaleStarted: s.finaleStarted } : null;
    })()`);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 10000);
    await sleep(500);
    const disk = await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.campaignCompletion.v1') || 'null')`);
    record('finale-skip', 'pular a finale mantém a vitória persistida',
      before?.victoryPersisted === true && disk?.campaignCompleted === true);
    await sleep(500);
    return profile;
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runFinaleSequence() {
  console.log('\n=== Finale completa sem skip ===');
  const { proc, cdp } = await openDev('roberio', 6);
  try {
    await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_GAME__.scene.getScene('Stage06Scene');
      s.progressionState = 'ZONE2_CLEARED';
      s.hero.groundX = 4700;
      return true;
    })()`);
    await sleep(1800);
    await cdp.eval(`(() => { window.__BUGBUSTERS_STAGE06__.defeatBossForTest(); return true; })()`);
    const captured = new Set();
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const state = await cdp.eval(`window.__BUGBUSTERS_STAGE06__?.getState?.() || null`);
      if (!state) break;
      const step = state.finaleStep;
      if (['LEVER_ACTIVATED', 'COIN_FLIGHT', 'CREDITED', 'CAMPAIGN_RESULT'].includes(step) &&
          !captured.has(step)) {
        captured.add(step);
        await cdp.screenshot(path.join(SHOTS, `finale_sequence_${step.toLowerCase()}.png`));
      }
      await sleep(100);
    }
    const evidence = await cdp.eval(`window.__BUGBUSTERS_FINALE_EVIDENCE__ || null`);
    const required = ['STABILIZE', 'RDM_ATTENDED', 'LEVER_UNLOCKED', 'HERO_APPROACH',
      'LEVER_ACTIVATED', 'DEPLOY', 'PROCESSING', 'COIN_FLIGHT', 'CREDITED',
      'CELEBRATION', 'CAMPAIGN_RESULT', 'CREDITS', 'COMPLETE'];
    const complete = required.every((step) => evidence?.steps?.includes(step));
    fs.writeFileSync(path.join(DATA, 'finale-sequence.json'), JSON.stringify(evidence, null, 2));
    record('finale-sequence', 'finale executa todos os marcos obrigatórios sem skip',
      complete && evidence?.victoryPersisted === true,
      (evidence?.steps || []).join(','));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

async function runCampaignSmoke() {
  console.log('\n=== Campanha integrada Fase 1 → Fase 6 ===');
  const { proc, cdp } = await openDev('carlos', 6);
  try {
    await cdp.eval(`(() => {
      const game = window.__BUGBUSTERS_GAME__;
      for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.sys.settings.key);
      game.scene.start('Stage01Scene');
      return true;
    })()`);
    await waitForScene(cdp, 'Stage01Scene', 12000);
    const stages = [
      ['Stage01Scene', 'completeStage01'],
      ['Stage02Scene', 'completeStage'],
      ['Stage03Scene', 'completeStage'],
      ['Stage04Scene', 'completeStage'],
      ['Stage05Scene', 'completeStage']
    ];
    let pass = true;
    for (let index = 0; index < stages.length; index++) {
      const [scene, method] = stages[index];
      await cdp.eval(`(() => {
        const sc = window.__BUGBUSTERS_GAME__.scene.getScene('${scene}');
        if (!sc || typeof sc['${method}'] !== 'function') return false;
        sc['${method}']();
        return true;
      })()`);
      await sleep(950);
      await cdp.tap('Enter');
      const next = `Stage0${index + 2}Scene`;
      if (!await waitForScene(cdp, next, 12000).catch(() => null)) {
        pass = false;
        break;
      }
    }
    const state = await cdp.eval(`(() => {
      const s = window.__BUGBUSTERS_STAGE06__?.getState?.();
      return s ? { stage: s.stage, heroId: s.heroId } : null;
    })()`);
    record('campaign-smoke-1-6', 'handoffs integrados percorrem Fases 1→6',
      pass && state?.stage === 6 && state?.heroId === 'carlos',
      JSON.stringify(state));
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
  }
}

// Preview evita que a gravação das próprias evidências em artifacts/ provoque HMR no jogo em teste.
const server = await startServer({ port: PORT, mode: 'preview' });
try {
  const heroArg = process.argv.find((argument) => argument.startsWith('--hero='))?.split('=')[1];
  const smokeOnly = process.argv.includes('--smoke-only');
  const selectedHeroes = smokeOnly ? [] : heroArg ? [heroArg] : ['roberio', 'carlos', 'mark'];
  for (const hero of selectedHeroes) {
    await runHero(hero);
  }
  if (!heroArg) {
    await runHandoff();
    await runCampaignSmoke();
    await runFinaleSequence();
    await runFinaleSkip();
    await runSkipAndPersistence();
  }
  const summary = {
    generatedAt: new Date().toISOString(),
    pass: results.every((result) => result.pass),
    passed: results.filter((result) => result.pass).length,
    failed: results.filter((result) => !result.pass).length,
    results
  };
  fs.writeFileSync(path.join(ART, 'TEST_RESULTS.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(LOGS, 'validation-summary.log'),
    results.map((result) => `${result.pass ? 'PASS' : 'FAIL'} ${result.id} ${result.detail}`).join('\n') + '\n');
  console.log(`\n${summary.pass ? 'FASE 6 OK' : 'FASE 6 COM FALHAS'} ${summary.passed}/${results.length}`);
  if (!summary.pass) process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
}
