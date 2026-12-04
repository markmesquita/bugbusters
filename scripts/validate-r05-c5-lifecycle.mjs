#!/usr/bin/env node
/**
 * R05-C5 — João, Renata e Luciano não entram na arena.
 * Para na apresentação do chefão. Não altera atributo nem exige a vitória do Golem.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';
import { autoplayStage02 } from './lib/autoplay-stage02.mjs';

const ART = path.resolve('artifacts/R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE');
fs.mkdirSync(path.join(ART, 'data'), { recursive: true });
fs.mkdirSync(path.join(ART, 'logs'), { recursive: true });

const PORT = 5199;
const HORIZON = { 1: 4760, 2: 4140 };

function track(bag, events, horizon) {
  for (const npc of events ?? []) {
    const row = bag[npc.id] ?? { maxX: 0, states: [], onScreenInArena: false };
    row.maxX = Math.max(row.maxX, npc.x ?? 0);
    if (!row.states.includes(npc.state)) row.states.push(npc.state);
    if (npc.onScreen && npc.x >= horizon) row.onScreenInArena = true;
    bag[npc.id] = row;
  }
}

async function open(url, scene) {
  const { proc, wsUrl } = await launchChrome({
    port: 9400 + Math.floor(Math.random() * 200),
    url,
    userDataDir: `/tmp/bb-c5-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await waitForScene(cdp, 'TitleScene', 30000);
  await sleep(500);
  await cdp.tap('Enter');
  await waitForScene(cdp, scene, 20000);
  await sleep(400);
  return { proc, cdp };
}

async function main() {
  const server = await startServer({ port: PORT, mode: 'preview' });
  const report = { stage2: null, stage1: null };
  try {
    const s2 = await open(`http://127.0.0.1:${PORT}/?skipIntro=1&devStage=2&autostart=1&hero=roberio`, 'Stage02Scene');
    const npcs = {};
    try {
      const play = await autoplayStage02(s2.cdp, {
        maxPlayMs: 120000,
        onTick: (st) => track(npcs, st.npcEvents, HORIZON[2]),
        stopWhen: (st) => st.bossHp !== null && st.heroX >= 4600
      });
      report.stage2 = {
        heroX: play.maxHeroX,
        bossSeen: play.bossSeen,
        joaoSeen: play.joaoSeen,
        npcs,
        gameOver: play.gameOver
      };
    } finally {
      s2.cdp.ws.onclose = null;
      s2.proc.kill();
    }

    const s1 = await open(`http://127.0.0.1:${PORT}/?skipIntro=1`, 'MainMenuScene');
    await sleep(400);
    await s1.cdp.tap('Enter');
    await sleep(400);
    await s1.cdp.typeText('PLAC');
    await sleep(150);
    await s1.cdp.tap('Enter');
    await waitForScene(s1.cdp, 'CharacterSelectScene', 8000);
    await sleep(400);
    await s1.cdp.tap('Enter');
    await waitForScene(s1.cdp, 'Stage01Scene', 15000);
    const npcs1 = {};
    try {
      const play = await autoplayStage01(s1.cdp, {
        maxPlayMs: 180000,
        onTick: (st) => track(npcs1, st.npcEvents, HORIZON[1]),
        stopWhen: (st) => st.bossHp !== null && st.heroX >= 5000
      });
      report.stage1 = {
        heroX: play.maxHeroX,
        bossSeen: play.bossSeen,
        joaoSeen: play.joaoSeen,
        renataSeen: play.renataSeen,
        npcs: npcs1,
        gameOver: play.gameOver,
        states: [...play.statesVisited]
      };
    } finally {
      s1.cdp.ws.onclose = null;
      s1.proc.kill();
    }
  } finally {
    server.kill();
  }

  const joao2 = report.stage2?.npcs?.joao;
  const ok2 = Boolean(report.stage2?.bossSeen && report.stage2?.joaoSeen && joao2 && joao2.maxX < HORIZON[2] && !joao2.onScreenInArena);
  const offenders = Object.entries(report.stage1?.npcs ?? {}).filter(([, row]) => row.maxX >= HORIZON[1] || row.onScreenInArena);
  const ok1 = Boolean(report.stage1?.bossSeen && report.stage1?.joaoSeen && report.stage1?.renataSeen && offenders.length === 0);
  const summary = { ok2, ok1, report };
  fs.writeFileSync(path.join(ART, 'data', 'lifecycle.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ok2, ok1, stage2: report.stage2?.npcs, stage1: report.stage1?.npcs }, null, 2));
  process.exit(ok2 && ok1 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
