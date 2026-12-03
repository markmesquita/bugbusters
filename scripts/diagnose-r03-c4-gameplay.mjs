#!/usr/bin/env node
/**
 * R03-C4 — Diagnóstico controlado da Fase 1 por herói (autoplay 100% por teclas reais, fluxo real de menus).
 * Registra: HP por zona, mortes (local/causa), posição da câmera, estado dos eventos NPC, FPS e carga do host.
 * PROIBIDO (e não usado): teleportHero, damageAllEnemies, manipulação de HP, colisões desligadas, alteração do timer.
 * Uso (na raiz do projeto OU de um worktree com este arquivo + scripts/lib copiados):
 *   DIAG_OUT=/caminho/abs node scripts/diagnose-r03-c4-gameplay.mjs --hero=carlos --label=fixed --runs=3 [--port-base=5800]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchChrome, startServer, Cdp, sleep, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const hero = args.hero ?? 'carlos';
const label = args.label ?? 'fixed';
const runs = Number(args.runs ?? 3);
const portBase = Number(args['port-base'] ?? 5800);
const OUT = process.env.DIAG_OUT ?? path.resolve('artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE/data');
fs.mkdirSync(OUT, { recursive: true });

async function oneRun(n) {
  const port = portBase + n;
  const cdpPort = portBase + 100 + n;
  const server = await startServer({ port });
  const { proc, wsUrl } = await launchChrome({ port: cdpPort, url: `http://127.0.0.1:${port}/`, userDataDir: `/tmp/bb_diag_${label}_${hero}_${n}` });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  const out = { label, hero, run: n, startedAt: new Date().toISOString(), loadAvgStart: os.loadavg(), samples: [], zoneHp: {}, victory: false, gameOver: false };
  try {
    await waitForScene(cdp, 'TitleScene', 60000);
    await sleep(1200);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 8000);
    await sleep(2200);
    await cdp.tap('Enter');
    await sleep(1200);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'CharacterSelectScene', 8000);
    await sleep(1300);
    for (const key of { roberio: [], carlos: ['ArrowLeft'], mark: ['ArrowRight'] }[hero]) {
      await cdp.tap(key, 90);
      await sleep(450);
    }
    await cdp.keyDown('Enter');
    await sleep(40);
    await cdp.keyUp('Enter');
    for (let i = 0; i < 60; i++) {
      if (await cdp.eval('Boolean(window.__BUGBUSTERS_STAGE01__)').catch(() => false)) break;
      await sleep(200);
    }
    await sleep(2200);

    let lastSample = 0;
    let lastHp = null;
    const lowFps = [];
    const play = await autoplayStage01(cdp, {
      maxPlayMs: 300_000,
      onTick: async (st) => {
        const now = Date.now();
        if (!out.zoneHp[st.zone]) out.zoneHp[st.zone] = { enteredHp: st.hp, minHp: st.hp, enteredAtMs: now - lastStart, firstProg: st.progressionState };
        out.zoneHp[st.zone].minHp = Math.min(out.zoneHp[st.zone].minHp, st.hp);
        out.zoneHp[st.zone].lastHp = st.hp;
        if (now - lastSample < 700) return;
        lastSample = now;
        const fps = await cdp.eval('Math.round(window.__BUGBUSTERS_GAME__.loop.actualFps)').catch(() => null);
        if (fps !== null && fps < 30) lowFps.push(fps);
        out.samples.push({
          tMs: now - lastStart,
          fps,
          hp: st.hp,
          zone: st.zone,
          prog: st.progressionState,
          heroX: st.heroX,
          heroY: st.heroY,
          cam: Math.round(st.camScrollX),
          enemies: st.activeEnemies,
          heroState: st.heroState,
          npc: st.npcLifecycle ?? null,
          heroOnScreen: st.invariants?.heroOnScreen ?? null,
          arena: st.arena ?? null,
          pause: st.pauseOpen
        });
        lastHp = st.hp;
      }
    });
    const lastStart0 = lastStart;
    void lastStart0;
    out.play = { ...play, statesVisited: [...(play.statesVisited ?? [])], zonesVisited: [...(play.zonesVisited ?? [])] };
    const end = await cdp.eval('window.__BUGBUSTERS_STAGE01__.getState()');
    out.end = { prog: end.progressionState, zone: end.zone, heroX: end.heroX, hp: end.hp, maxHp: end.maxHp, gameOver: end.gameOverOpen, victory: end.victoryOpen, bossHp: end.bossHp, cam: Math.round(end.camScrollX), npc: end.npcLifecycle ?? null, sprint: end.sprintRemainingSec };
    out.victory = Boolean(end.victoryOpen);
    out.gameOver = Boolean(end.gameOverOpen);
    out.damageLog = end.damageLog ?? null;
    if (out.damageLog) {
      const bySource = {};
      const byZone = {};
      for (const d of out.damageLog) {
        if (d.amount > 0) bySource[d.source] = (bySource[d.source] ?? 0) + d.amount;
      }
      out.damageBySource = bySource;
      out.lastDamageEvents = out.damageLog.slice(-8);
    }
    out.lowFpsSamples = lowFps.length;
    out.minFps = out.samples.length ? Math.min(...out.samples.map((s) => s.fps ?? 60)) : null;
    out.avgFps = out.samples.length ? Math.round(out.samples.reduce((a, s) => a + (s.fps ?? 60), 0) / out.samples.length) : null;
    out.consoleErrors = cdp.consoleErrors.slice();
    void lastHp;
  } catch (e) {
    out.error = String(e);
  } finally {
    out.loadAvgEnd = os.loadavg();
    fs.writeFileSync(path.join(OUT, `diag_${label}_${hero}_run${n}.json`), JSON.stringify(out, null, 2));
    try { cdp.ws.onclose = null; cdp.close(); } catch { /* noop */ }
    try { proc.kill('SIGKILL'); } catch { /* noop */ }
    try { server.kill('SIGKILL'); } catch { /* noop */ }
    await sleep(800);
  }
  console.log(
    `[${label}/${hero}/#${n}] ${out.victory ? 'VITÓRIA' : out.gameOver ? 'GAME OVER' : out.error ? 'ERRO ' + out.error.slice(0, 80) : 'TEMPO'} | fim: ${out.end?.prog} x=${out.end?.heroX} hp=${out.end?.hp}/${out.end?.maxHp} | fps médio ${out.avgFps} mín ${out.minFps} | dano: ${JSON.stringify(out.damageBySource ?? {})}`
  );
  return out;
}

let lastStart = Date.now();
const all = [];
for (let n = 1; n <= runs; n++) {
  lastStart = Date.now();
  all.push(await oneRun(n));
}
const wins = all.filter((r) => r.victory).length;
console.log(`\nResumo ${label}/${hero}: ${wins}/${all.length} vitórias`);
process.exit(0);
