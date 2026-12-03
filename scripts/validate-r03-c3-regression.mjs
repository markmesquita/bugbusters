#!/usr/bin/env node
/**
 * Regressão integral da Fase 1 — R03-C3.
 * Fluxo 100% real: abertura → Title → Menu → Identificação → CharacterSelect → Fase 1 → vitória.
 * Somente teclas reais via CDP. PROIBIDO: teleportHero, stepSceneMs, damageAllEnemies/Boss, manipulação de HP.
 * Em paralelo à partida coleta: Text espelhado (varredura da árvore de display), atlas __left coerente com a direção,
 * estado dos props destrutíveis, erros de console.
 * Uso: node scripts/validate-r03-c3-regression.mjs <roberio|carlos|mark> [--record]
 */
import fs from 'node:fs';
import path from 'node:path';
import { launchChrome, startServer, Cdp, sleep, waitForScene } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';
import { ART_DIR, SCR_DIR, VID_DIR, mp4ToGif } from './lib/r03c3.mjs';

const heroId = process.argv[2] ?? 'roberio';
const record = process.argv.includes('--record');
const idx = { roberio: 0, carlos: 1, mark: 2 }[heroId];
const port = 5320 + idx;
const cdpPort = 9460 + idx;

async function main() {
  const server = await startServer({ port });
  const { proc, wsUrl } = await launchChrome({ port: cdpPort, url: `http://127.0.0.1:${port}/`, userDataDir: `/tmp/bb_r03c3_reg_${heroId}` });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  const out = { heroId, flow: {}, play: null, orientation: {}, props: {}, consoleErrors: [], failedRequests: [], passed: false };
  try {
    // ---- fluxo real até a Fase 1
    await waitForScene(cdp, 'TitleScene', 60000);
    await sleep(1200);
    if (record) await cdp.startRecording(5);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 8000);
    await sleep(2200);
    await cdp.tap('Enter'); // INICIAR PARTIDA
    await sleep(1200);
    await cdp.tap('Enter'); // identificação (nome padrão DEV-01)
    await waitForScene(cdp, 'CharacterSelectScene', 8000);
    await sleep(1300);
    for (let s = 0; s < idx; s++) {
      await cdp.tap('ArrowRight', 90);
      await sleep(300);
    }
    await cdp.screenshot(path.join(SCR_DIR, `regression_select_${heroId}.png`));
    await cdp.keyDown('Enter'); await sleep(40); await cdp.keyUp('Enter');
    for (let i = 0; i < 60; i++) {
      if (await cdp.eval('Boolean(window.__BUGBUSTERS_STAGE01__)').catch(() => false)) break;
      await sleep(200);
    }
    await sleep(2200);
    const st0 = await cdp.eval('window.__BUGBUSTERS_STAGE01__.getState()');
    out.flow = { stage01Started: Boolean(st0), heroId: st0?.heroId, hp: st0?.hp, progression: st0?.progressionState };
    await cdp.screenshot(path.join(SCR_DIR, `regression_stage_start_${heroId}.png`));

    // ---- partida integral + auditorias em paralelo
    let mirroredHits = 0;
    let textScans = 0;
    let facingViolations = 0;
    let leftSamples = 0;
    let lastScan = 0;
    let firstBrokenShot = false;
    const brokenSeen = new Set();
    const obstacleBlock = { states: new Set() };
    const play = await autoplayStage01(cdp, {
      maxPlayMs: 270_000,
      onTick: async (st) => {
        for (const d of st.destructibles ?? []) {
          if (d.broken && !brokenSeen.has(d.id)) {
            brokenSeen.add(d.id);
            if (!firstBrokenShot) {
              firstBrokenShot = true;
              await cdp.screenshot(path.join(SCR_DIR, `regression_prop_broken_in_play_${heroId}.png`));
            }
          }
        }
        const now = Date.now();
        if (now - lastScan < 600) return;
        lastScan = now;
        const [au, fa] = await Promise.all([
          cdp.eval('window.__BUGBUSTERS_STAGE01__.getTextOrientationAudit()'),
          cdp.eval('window.__BUGBUSTERS_STAGE01__.getFacingAudit()')
        ]);
        textScans += 1;
        mirroredHits += au.filter((t) => t.mirrored).length;
        const textSafeSprites = [fa.hero, ...fa.enemies.filter((e) => e.kind !== 'SYNTAX_BUG')];
        for (const sp of textSafeSprites) {
          if (sp.facing === -1) {
            leftSamples += 1;
            if (!sp.textureKey.endsWith('__left') || sp.flipX) facingViolations += 1;
          } else if (sp.textureKey.endsWith('__left') || sp.flipX) {
            facingViolations += 1;
          }
        }
      }
    });
    out.play = play;
    await cdp.screenshot(path.join(SCR_DIR, `regression_end_${heroId}.png`));
    const stEnd = await cdp.eval('window.__BUGBUSTERS_STAGE01__.getState()');
    out.play.finalState = {
      progression: stEnd.progressionState,
      victoryOpen: stEnd.victoryOpen,
      bossDefeated: stEnd.bossDefeated,
      hp: stEnd.hp,
      maxHp: stEnd.maxHp,
      score: stEnd.score,
      sprintRemainingSec: stEnd.sprintRemainingSec
    };
    out.orientation = { textScans, mirroredTextHits: mirroredHits, leftFacingSamples: leftSamples, facingViolations };
    out.props = { brokenDuringRealPlay: [...brokenSeen], finalDestructibles: stEnd.destructibles.map((d) => ({ id: d.id, state: d.state, solid: d.solid })) };
    out.consoleErrors = cdp.consoleErrors.slice();
    out.failedRequests = cdp.failedRequests.slice();

    if (record) {
      const mp4 = path.join(VID_DIR, `GAMEPLAY_STAGE01_${heroId.toUpperCase()}.mp4`);
      const info = await cdp.stopRecording(mp4, 24);
      out.video = { file: path.relative(process.cwd(), mp4), ...info };
    }
    out.passed =
      out.flow.stage01Started &&
      play.victoryReached &&
      play.bossDefeated &&
      !play.gameOver &&
      mirroredHits === 0 &&
      facingViolations === 0 &&
      out.consoleErrors.length === 0 &&
      out.failedRequests.length === 0;
  } finally {
    fs.writeFileSync(path.join(ART_DIR, `regression_results_${heroId}.json`), JSON.stringify(out, null, 2));
    try { cdp.close(); } catch { /* noop */ }
    try { proc.kill('SIGKILL'); } catch { /* noop */ }
    try { server.kill('SIGKILL'); } catch { /* noop */ }
  }
  console.log(JSON.stringify({ ...out, play: { ...out.play, statesVisited: undefined } }, null, 2).slice(0, 3000));
  console.log(out.passed ? `\nREGRESSÃO OK (${heroId})` : `\nREGRESSÃO COM FALHAS (${heroId})`);
  process.exit(out.passed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
