#!/usr/bin/env node
/**
 * R05-C5 — Luciano usa o mesmo limite de zona.
 * Posiciona o herói na Fase 1, dispara a RDM de teste e leva o herói até a arena.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, waitForScene } from './lib/cdp.mjs';

const ART = path.resolve('artifacts/R05-STAGE02-C5-ARCHITECTURE-NPC-LIFECYCLE/data');
fs.mkdirSync(ART, { recursive: true });

async function main() {
  const server = await startServer({ port: 5205, mode: 'preview' });
  const { proc, wsUrl } = await launchChrome({
    port: 9590,
    url: 'http://127.0.0.1:5205/?skipIntro=1',
    userDataDir: `/tmp/bb-c5-luciano-${Date.now()}`,
    width: 1280,
    height: 720
  });
  const cdp = new Cdp(wsUrl);
  const rows = [];
  try {
    await cdp.connect();
    const seen = await cdp.eval(`(() => {
      const g = window.__BUGBUSTERS_GAME__;
      if (!g) return 'no-game';
      return g.scene.getScenes(true).map((s) => s.scene.key).join(',');
    })()`).catch((error) => String(error));
    console.log('cena inicial', seen);
    await waitForScene(cdp, 'TitleScene', 30000);
    await sleep(700);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 8000);
    await sleep(500);
    await cdp.tap('Enter');
    await sleep(500);
    await cdp.typeText('PLAC');
    await sleep(200);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'CharacterSelectScene', 12000);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'Stage01Scene', 15000);
    await sleep(600);
    const started = await cdp.eval(`(() => {
      const api = window.__BUGBUSTERS_STAGE01__;
      api.teleportHero(3200, 620);
      api.setInspectFreeRoam(true);
      return api.triggerLucianoRdm();
    })()`);
    for (let i = 0; i < 24; i++) {
      await sleep(400);
      if (i === 6) await cdp.eval(`window.__BUGBUSTERS_STAGE01__.teleportHero(5050, 600)`);
      const st = await cdp.eval(`(() => {
        const s = window.__BUGBUSTERS_STAGE01__.getState();
        const npc = (s.npcEvents || []).find((n) => n.id === 'luciano') || null;
        return { heroX: s.heroX, npc, van: s.van || s.lastVan || null };
      })()`);
      rows.push(st);
    }
    const xs = rows.map((r) => r.npc?.x).filter((x) => typeof x === 'number');
    const states = [...new Set(rows.map((r) => r.npc?.state).filter(Boolean))];
    const summary = {
      started,
      maxX: xs.length ? Math.max(...xs) : null,
      states,
      samples: rows.length
    };
    fs.writeFileSync(path.join(ART, 'luciano.json'), JSON.stringify({ summary, rows }, null, 2));
    const ok = started === true && summary.maxX !== null && summary.maxX < 4760 && states.includes('LEAVING');
    console.log(JSON.stringify({ ok, ...summary }));
    process.exit(ok ? 0 : 1);
  } finally {
    cdp.ws.onclose = null;
    proc.kill();
    server.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
