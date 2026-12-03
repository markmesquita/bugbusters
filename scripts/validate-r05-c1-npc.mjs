#!/usr/bin/env node
/**
 * R05-C1 — João não segura a fase, Luciano manual/emergencial, blindado na faixa da rua.
 * Entrada real (CDP). Sem teleporte e sem alterar HP dos heróis em partida.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01, setMoveKeys } from './lib/autoplay.mjs';
import { autoplayStage02 } from './lib/autoplay-stage02.mjs';

const ART = path.resolve('artifacts/R05-STAGE02-C1-NPC-GAMEPLAY');
const DATA = path.join(ART, 'data');
const LOGS = path.join(ART, 'logs');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(LOGS, { recursive: true });

const ONLY = (process.argv.find((a) => a.startsWith('--only=')) ?? '').replace('--only=', '');
const PORT = 5196;
const results = [];
const log = (line) => {
  console.log(line);
};
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  log(`${pass ? 'OK' : 'FALHA'} ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

const armed = (extra = {}) => ({
  hp: 30,
  maxHp: 140,
  threateningEnemies: 3,
  bossActive: false,
  supportAlreadyUsed: false,
  vehiclePathAvailable: true,
  dtMs: 1000,
  ...extra
});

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

async function openUrl(url, tag) {
  const { proc, wsUrl } = await launchChrome({
    port: 9220 + Math.floor(Math.random() * 400),
    url,
    userDataDir: `/tmp/bb-c1-${tag}-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  return { proc, cdp };
}

async function enterStage02(cdp) {
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(600);
  await cdp.tap('Enter');
  const reached = await waitForScene(cdp, 'Stage02Scene', 8000).catch(() => null);
  if (!reached) {
    await pressDigit2(cdp);
    await waitForScene(cdp, 'Stage02Scene', 12000);
  }
  await sleep(400);
}

async function policy(cdp) {
  const step = (input, persist = 0) =>
    cdp.eval(`window.__BUGBUSTERS_STAGE02__.previewEmergency(${JSON.stringify(input)}, ${persist})`);
  const low = await step(armed({ dtMs: 1000 }));
  rec('pol-persist', 'Emergência espera os 3 segundos', low.trigger === false && low.persistMs === 1000, JSON.stringify(low));
  const go = await step(armed({ dtMs: 2000 }), 1000);
  rec('pol-fire', 'Emergência dispara ao completar 3 s', go.trigger === true && go.persistMs >= 3000, JSON.stringify(go));
  const boss = await step(armed({ bossActive: true, dtMs: 4000 }));
  rec('pol-boss', 'Emergência não entra em chefão', boss.trigger === false && boss.persistMs === 0, JSON.stringify(boss));
  const used = await step(armed({ supportAlreadyUsed: true, dtMs: 4000 }));
  rec('pol-once', 'Emergência não duplica suporte já usado', used.trigger === false, JSON.stringify(used));
  const nopath = await step(armed({ vehiclePathAvailable: false, dtMs: 4000 }));
  rec('pol-path', 'Sem faixa de veículos não há intervenção', nopath.trigger === false, JSON.stringify(nopath));
  const few = await step(armed({ threateningEnemies: 2, dtMs: 4000 }));
  rec('pol-count', 'Menos de 3 inimigos não arma a emergência', few.trigger === false, JSON.stringify(few));
  const healthy = await step(armed({ hp: 80, dtMs: 4000 }));
  rec('pol-hp', 'HP acima de 25% não arma a emergência', healthy.trigger === false, JSON.stringify(healthy));
}

async function joaoStage02(cdp) {
  const play = await autoplayStage02(cdp, {
    maxPlayMs: 180000,
    stopWhen: (st) => st.joaoGameplayClear
  });
  const st = await cdp.eval(`window.__BUGBUSTERS_STAGE02__.getState()`);
  fs.writeFileSync(path.join(DATA, 'joao_stage02.json'), JSON.stringify({ play, st }, null, 2));
  rec(
    'joao-s2',
    'Fase 2 libera o corredor sem esperar a despedida do João',
    Boolean(st?.joaoGameplayClear) && st.joaoStateAtGameplayRelease !== 'COMPLETED' && st.gates?.zone2 === true,
    `estadoNaLiberacao=${st?.joaoStateAtGameplayRelease} fase=${st?.progressionState}`
  );
}

async function joaoAndVanStage01(cdp) {
  const seen = { van: null };
  const noteVan = (st) => {
    if (!seen.van && st.van?.active) {
      seen.van = { van: st.van, heroY: st.heroY, heroX: st.heroX, hp: st.hp, phase: st.progressionState };
    }
  };
  await autoplayStage01(cdp, {
    maxPlayMs: 180000,
    onTick: noteVan,
    stopWhen: (st) => st.npcFlags?.joaoGameplayClear
  });
  const atRelease = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
  rec(
    'joao-s1',
    'Fase 1 chama a Renata sem o João em COMPLETED',
    Boolean(atRelease?.npcFlags?.joaoGameplayClear) &&
      atRelease.npcFlags.joaoStateAtGameplayRelease !== 'COMPLETED' &&
      (atRelease.progressionState === 'ZONE2_RENATA_SUPPORT' || atRelease.npcFlags.renataActive),
    `estadoNaLiberacao=${atRelease?.npcFlags?.joaoStateAtGameplayRelease} fase=${atRelease?.progressionState}`
  );
  await autoplayStage01(cdp, {
    maxPlayMs: 120000,
    onTick: noteVan,
    stopWhen: (st) => st.progressionState === 'ZONE3_UNLOCKED' || st.gates?.zone2 === true
  });

  const deadline = Date.now() + 45000;
  let van = null;
  while (Date.now() < deadline && !seen.van) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
    if (st.gameOverOpen) break;
    if (st.van?.active) {
      van = { van: st.van, heroY: st.heroY, heroX: st.heroX };
      noteVan(st);
      break;
    }
    const crate = (st.destructibles || []).find((d) => d.id === 'prop_z2_case_rdm');
    const targetX = (crate?.x ?? 4140) - 90;
    const targetY = 500;
    const dx = targetX - st.heroX;
    const dy = targetY - st.heroY;
    await setMoveKeys(cdp, {
      left: dx < -24,
      right: dx > 24,
      up: dy < -14,
      down: dy > 14,
      run: Math.abs(dx) > 90
    });
    if (crate && !crate.broken && Math.abs(crate.x - st.heroX) < 130 && Math.abs(crate.groundY - st.heroY) < 70) {
      await cdp.tap('KeyZ', 70);
    }
    await sleep(70);
  }
  if (!seen.van) {
    await cdp.releaseAll();
    await cdp.eval(`window.__BUGBUSTERS_STAGE01__.triggerLucianoRdm()`);
  }
  const until = Date.now() + 12000;
  while (Date.now() < until && !seen.van) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
    if (st.van?.active || st.lastVan?.spawned) {
      noteVan(st);
      van = { van: st.van, heroY: st.heroY, heroX: st.heroX, via: 'radio-method' };
      if (st.van?.active || st.lastVan?.spawned) break;
    }
    await sleep(40);
  }
  await cdp.releaseAll();
  const sample = seen.van || van;
  const end = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
  const lane = sample?.van?.laneY ?? end?.lastVan?.laneY;
  rec(
    'van-lane',
    'Blindado usa a faixa da rua, não a altura do herói',
    lane === 656 && end?.lastVan?.sidewalkY === 498 && end?.lastVan?.spawned === true,
    `faixa=${lane} calçadaNpc=${end?.lastVan?.sidewalkY} spawned=${end?.lastVan?.spawned} heroiY=${end?.heroY} suporte=${end?.npcFlags?.placSupportUsed} luciano=${end?.npcLifecycle?.luciano}`
  );
}

const server = await startServer({ port: PORT, mode: 'dev' });
const lines = [];
const orig = console.log;
console.log = (...a) => {
  lines.push(a.join(' '));
  orig(...a);
};
try {
  if (ONLY !== 's1') {
    const dev = `http://127.0.0.1:${PORT}/?skipIntro=1&devStage=2&autostart=1&hero=roberio`;
    const s2 = await openUrl(dev, 's2');
    try {
      await enterStage02(s2.cdp);
      await policy(s2.cdp);
      await joaoStage02(s2.cdp);
    } finally {
      s2.cdp.ws.onclose = null;
      s2.proc.kill();
    }
  }

  if (ONLY === 's2') {
    /* só a Fase 2 */
  } else {
  const s1 = await openUrl(`http://127.0.0.1:${PORT}/?skipIntro=1`, 's1');
  try {
    await waitForScene(s1.cdp, 'TitleScene', 30000);
    await sleep(500);
    await s1.cdp.tap('Enter');
    await waitForScene(s1.cdp, 'MainMenuScene', 8000);
    await sleep(700);
    await s1.cdp.tap('Enter');
    await sleep(500);
    await s1.cdp.typeText('PLAC');
    await sleep(200);
    await s1.cdp.tap('Enter');
    await waitForScene(s1.cdp, 'CharacterSelectScene', 8000);
    await sleep(400);
    await s1.cdp.tap('Enter');
    await waitForScene(s1.cdp, 'Stage01Scene', 15000);
    await joaoAndVanStage01(s1.cdp);
  } finally {
    s1.cdp.ws.onclose = null;
    s1.proc.kill();
  }
  }
} catch (err) {
  rec('erro', 'Suíte executou', false, String(err?.stack ?? err).split('\n').slice(0, 4).join(' | '));
} finally {
  server.kill();
  const out = { pass: results.every((r) => r.pass), results };
  fs.writeFileSync(path.join(DATA, 'r05_c1_results.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(LOGS, 'validate-r05-c1.log'), lines.join('\n') + '\n');
  log(`Resultado: ${out.pass ? 'PASS' : 'FAIL'} (${results.filter((r) => r.pass).length}/${results.length})`);
  process.exitCode = out.pass ? 0 : 1;
}
