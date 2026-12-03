#!/usr/bin/env node
/**
 * R03-C4 — Matriz câmera/NPC: João (Zona 2) + Renata (apoio) por herói, posição do jogador e comportamento.
 * Uso: R03C3_ART_DIR=artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE node scripts/validate-r03-c4-npc-matrix.mjs [--hero=roberio|carlos|mark|all] [--video]
 *
 * Instrumentação DECLARADA (para atingir o estado do evento de forma repetível e rápida): teleportHero (posicionar nas zonas)
 * e damageAllEnemies (limpar a onda para disparar o gatilho, como o jogador faria jogando). Durante os eventos, as ações do
 * herói (correr, recuar, pular) são TECLAS REAIS via CDP. Nenhum HP é alterado, nenhuma colisão desligada, timer intacto.
 */
import fs from 'node:fs';
import path from 'node:path';
import { boot, getState, stage, teleport, sleep, SCR_DIR, VID_DIR, ART_DIR } from './lib/r03c3.mjs';

const args = process.argv.slice(2);
const heroArg = (args.find((a) => a.startsWith('--hero=')) ?? '--hero=all').replace('--hero=', '');
const VIDEO = args.includes('--video');
const HEROES = heroArg === 'all' ? ['roberio', 'carlos', 'mark'] : heroArg.split(',');

const RUNS = [
  { pos: 'left', behavior: 'run', joaoX: 2440, renataX: 2300 },
  { pos: 'center', behavior: 'backoff', joaoX: 3000, renataX: 3300, pauseTest: true },
  { pos: 'right', behavior: 'jump', joaoX: 3700, renataX: 4300 }
];

const DATA = path.join(ART_DIR, 'data');
fs.mkdirSync(DATA, { recursive: true });

async function behave(cdp, behavior, ms) {
  const t0 = Date.now();
  if (behavior === 'run') {
    await cdp.keyDown('ArrowRight');
    await cdp.keyDown('ShiftLeft');
    await sleep(ms);
    await cdp.keyUp('ShiftLeft');
    await cdp.keyUp('ArrowRight');
  } else if (behavior === 'backoff') {
    await cdp.keyDown('ArrowLeft');
    await sleep(ms);
    await cdp.keyUp('ArrowLeft');
  } else if (behavior === 'jump') {
    await cdp.keyDown('ArrowRight');
    while (Date.now() - t0 < ms) {
      await cdp.tap('Space', 60);
      await sleep(520);
    }
    await cdp.keyUp('ArrowRight');
  }
}

/** Amostra o estado até `done(s)` ou timeout, registrando as invariantes de câmera/jogador. */
async function sample(cdp, label, done, timeoutMs, onTick) {
  const t0 = Date.now();
  const rows = [];
  let offscreenSamples = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  while (Date.now() - t0 < timeoutMs) {
    const s = await getState(cdp);
    const hx = s.invariants.heroScreenX;
    minX = Math.min(minX, hx);
    maxX = Math.max(maxX, hx);
    if (!s.invariants.heroOnScreen) offscreenSamples++;
    rows.push({ t: Date.now() - t0, earlyExit: (s.npcEvents ?? []).some((n) => n.earlyExit), joao: s.npcLifecycle.joao, renata: s.npcLifecycle.renata, heroScreenX: hx, onScreen: s.invariants.heroOnScreen, enemies: s.activeEnemies, prog: s.progressionState, heroState: s.heroState });
    if (onTick) await onTick(s, Date.now() - t0);
    if (done(s)) return { label, ok: true, ms: Date.now() - t0, rows, offscreenSamples, heroScreenXRange: [minX, maxX] };
    await sleep(250);
  }
  return { label, ok: false, ms: Date.now() - t0, rows, offscreenSamples, heroScreenXRange: [minX, maxX] };
}

const durationsFromLog = (log, npc) => {
  const st = log.filter((e) => e.npc === npc && e.event === 'state');
  const by = (d) => st.find((e) => e.detail === d)?.tMs ?? null;
  return { entering: by('ENTERING'), presenting: by('PRESENTING'), active: by('ACTIVE'), farewell: by('FAREWELL'), leaving: by('LEAVING'), completed: by('COMPLETED'), order: st.map((e) => e.detail) };
};

async function runOne(hero, run, idx) {
  const port = 5700 + idx;
  const cdpPort = 9700 + idx;
  const tag = `${hero}_${run.pos}_${run.behavior}`;
  const res = { hero, ...run, tag, checks: [], notes: [] };
  const { cdp, close } = await boot({ port, cdpPort, heroId: hero, freeRoam: false });
  try {
    if (VIDEO) await cdp.startRecording(1);
    // --- Zona 1 limpa (estado real de progressão via instrumentação declarada)
    await teleport(cdp, 460, 600, 500);
    await stage(cdp, 'damageAllEnemies(999)');
    await sleep(1200);
    await stage(cdp, 'damageAllEnemies(999)');
    await sleep(1800);

    // --- João
    await teleport(cdp, run.joaoX, 600, 400);
    let waveCleared = false;
    const joao = await sample(
      cdp,
      'joao',
      (s) => s.npcLifecycle.joao === 'COMPLETED',
      55000,
      async (s, t) => {
        if (t > 3000 && !res._joaoBehaved && s.npcLifecycle.joao !== 'IDLE') {
          res._joaoBehaved = true;
          void behave(cdp, run.behavior, 7000).catch(() => {});
        }
        // Onda extra do João: após 12 s de evento, "o jogador vence a onda" (instrumentação declarada: damageAllEnemies)
        if (!waveCleared && t > 12000 && s.activeEnemies > 0 && s.npcFlags.joaoMechanicsDone) {
          waveCleared = true;
          await stage(cdp, 'damageAllEnemies(999)');
        }
      }
    );
    res.joao = { ok: joao.ok, ms: joao.ms, offscreenSamples: joao.offscreenSamples, heroScreenXRange: joao.heroScreenXRange, maxEnemies: Math.max(...joao.rows.map((r) => r.enemies)), states: [...new Set(joao.rows.map((r) => r.joao))], waveCleared, earlyExit: joao.rows.some((r) => r.earlyExit) };
    await cdp.screenshot(path.join(SCR_DIR, `matrix_${tag}_joao_fim.png`)).catch(() => {});

    // --- Renata (dispara sozinha após a onda do João ser vencida e o João concluir; senão, limpa de novo)
    const before = await getState(cdp);
    res.beforeRenata = { prog: before.progressionState, enemies: before.activeEnemies, heroX: before.heroX, renata: before.npcLifecycle.renata };
    let pausedCheck = null;
    let renataNudged = false;
    let wavesClearedByHarness = 0;
    let lastClearAt = -99999;
    const renata = await sample(
      cdp,
      'renata',
      (s) => s.npcLifecycle.renata === 'COMPLETED',
      70000,
      async (s, t) => {
        if (s.npcLifecycle.renata === 'IDLE' && t > 6000 && !renataNudged) {
          renataNudged = true;
          res.notes.push('Renata não disparou sozinha em 6 s: onda limpa novamente (damageAllEnemies)');
          await stage(cdp, 'damageAllEnemies(999)');
        }
        // Onda de Zona 2 que acompanha a Renata: "o jogador vence a onda" (instrumentação declarada), no máximo 3x
        if (s.npcLifecycle.renata !== 'IDLE' && s.activeEnemies > 0 && t > 5000 && t - lastClearAt > 8000 && wavesClearedByHarness < 3) {
          lastClearAt = t;
          wavesClearedByHarness++;
          await stage(cdp, 'damageAllEnemies(999)');
        }
        if (s.npcLifecycle.renata !== 'IDLE' && !res._renataBehaved) {
          res._renataBehaved = true;
          void behave(cdp, run.behavior, 7000).catch(() => {});
        }
        // Pausa/retomada no meio do evento (somente na execução 'center')
        if (run.pauseTest && !pausedCheck && s.npcLifecycle.renata === 'ACTIVE') {
          pausedCheck = { phase: 'started' };
          const a = (await getState(cdp)).npcEvents.find((n) => n.id === 'renata');
          await cdp.tap('Escape', 60);
          await sleep(3500);
          const mid = await getState(cdp);
          const b = mid.npcEvents.find((n) => n.id === 'renata');
          await cdp.tap('Escape', 60);
          await sleep(500);
          const c = (await getState(cdp)).npcEvents.find((n) => n.id === 'renata');
          pausedCheck = { phase: 'done', pausedOpen: mid.pauseOpen, presentingBefore: a?.presentingMs, presentingDuringPause: b?.presentingMs, presentingAfterResume: c?.presentingMs, stateBefore: a?.state, stateDuring: b?.state, frozen: a && b ? Math.abs((b.presentingMs ?? 0) - (a.presentingMs ?? 0)) < 300 : null };
        }
      }
    );
    const s2 = await getState(cdp);
    res.renata = { ok: renata.ok, ms: renata.ms, offscreenSamples: renata.offscreenSamples, heroScreenXRange: renata.heroScreenXRange, states: [...new Set(renata.rows.map((r) => r.renata))], earlyExit: renata.rows.some((r) => r.earlyExit), wavesClearedByHarness };
    res.pauseResume = pausedCheck;
    await cdp.screenshot(path.join(SCR_DIR, `matrix_${tag}_renata_fim.png`)).catch(() => {});

    // --- Resultado: log, recompensa, progressão, mobilidade
    const log = await stage(cdp, 'getNpcEventLog()');
    res.durations = { joao: durationsFromLog(log, 'joao'), renata: durationsFromLog(log, 'renata') };
    res.coffeeCues = log.filter((e) => e.npc === 'renata' && e.event === 'cue' && e.detail === 'renata_coffee').length;
    res.renataLines = log.filter((e) => e.npc === 'renata' && e.event === 'line').map((e) => e.detail);
    res.joaoLines = log.filter((e) => e.npc === 'joao' && e.event === 'line').map((e) => e.detail);
    res.joaoExtraWaveCues = log.filter((e) => e.npc === 'joao' && e.event === 'cue' && e.detail === 'joao_extra_wave').length;
    res.flags = s2.npcFlags;
    res.invariants = s2.invariants;
    res.progressionAfter = s2.progressionState;
    res.hpAfter = `${s2.hp}/${s2.maxHp}`;
    const x0 = s2.heroX;
    await cdp.keyDown('ArrowRight');
    await sleep(1600);
    await cdp.keyUp('ArrowRight');
    await sleep(300);
    const s3 = await getState(cdp);
    res.canMoveRightAfter = { before: x0, after: s3.heroX, moved: s3.heroX - x0 > 30 };
    res.consoleErrors = cdp.consoleErrors ?? [];

    const stateOrderOk = (d) => ['ENTERING', 'APPROACHING', 'PRESENTING', 'ACTIVE', 'FAREWELL', 'LEAVING', 'COMPLETED'].every((n) => d.order.includes(n));
    const chk = (name, pass, detail = '') => res.checks.push({ name, pass: Boolean(pass), detail });
    chk('João concluiu (COMPLETED)', joao.ok, `${joao.ms}ms`);
    chk('Renata concluiu (COMPLETED)', renata.ok, `${renata.ms}ms`);
    chk('Herói nunca ficou fora da tela (João)', joao.offscreenSamples === 0, `offscreen=${joao.offscreenSamples} range=${joao.heroScreenXRange}`);
    chk('Herói nunca ficou fora da tela (Renata)', renata.offscreenSamples === 0, `offscreen=${renata.offscreenSamples} range=${renata.heroScreenXRange}`);
    chk('Ciclo de estados completo (João)', stateOrderOk(res.durations.joao), res.durations.joao.order.join('>'));
    chk('Ciclo de estados completo (Renata)', stateOrderOk(res.durations.renata), res.durations.renata.order.join('>'));
    const dwell = (d) => (d.completed != null && d.entering != null ? d.completed - d.entering : null);
    res.dwellMs = { joao: dwell(res.durations.joao), renata: dwell(res.durations.renata) };
    chk('Permanência João >= 25 s (ou saída antecipada por jogador à frente)', (res.dwellMs.joao ?? 0) >= 25000 || res.joao.earlyExit, `${res.dwellMs.joao}ms earlyExit=${res.joao.earlyExit}`);
    chk('Permanência Renata >= 20 s (ou saída antecipada por jogador à frente)', (res.dwellMs.renata ?? 0) >= 20000 || res.renata.earlyExit, `${res.dwellMs.renata}ms earlyExit=${res.renata.earlyExit}`);
    chk('Herói sobreviveu ao evento (sem Game Over do harness)', s2.hp > 0, `hp=${s2.hp}`);
    chk('Recompensa da Renata entregue uma única vez', res.coffeeCues === 1 && s2.npcFlags.renataRewardDelivered === true, `cues=${res.coffeeCues}`);
    chk('Onda extra do João disparada no máximo 1x', res.joaoExtraWaveCues <= 1, `cues=${res.joaoExtraWaveCues}`);
    chk('Herói pode se mover após os eventos', res.canMoveRightAfter.moved || ['GATE', 'ZONE3'].some((k) => String(s2.progressionState).includes(k)), JSON.stringify(res.canMoveRightAfter));
    chk('Sem erros de console', (cdp.consoleErrors ?? []).length === 0, String((cdp.consoleErrors ?? []).length));
    if (run.pauseTest) chk('Pausa congela o ciclo do NPC (tempo de apresentação)', pausedCheck?.phase === 'done' && pausedCheck.pausedOpen && pausedCheck.frozen !== false, JSON.stringify(pausedCheck));
    if (VIDEO) {
      const mp4 = path.join(VID_DIR, `matrix_${tag}.mp4`);
      res.video = await cdp.stopRecording(mp4, 24);
    }
  } catch (e) {
    res.error = String(e);
    res.checks.push({ name: 'Execução sem exceção do harness', pass: false, detail: String(e) });
  } finally {
    delete res._joaoBehaved;
    delete res._renataBehaved;
    cdp.ws.onclose = null;
    close();
    await sleep(700);
  }
  const failed = res.checks.filter((c) => !c.pass);
  console.log(`${failed.length ? '✘' : '✔'} ${tag}: ${res.checks.length - failed.length}/${res.checks.length}` + (failed.length ? ' — ' + failed.map((f) => `${f.name} (${f.detail})`).join(' | ') : ''));
  return res;
}

const all = [];
let idx = 0;
for (const hero of HEROES) {
  for (const run of RUNS) all.push(await runOne(hero, run, idx++));
}
const total = all.flatMap((r) => r.checks);
console.log(`\nResumo: ${total.filter((c) => c.pass).length}/${total.length} verificações OK em ${all.length} execuções`);
fs.writeFileSync(path.join(DATA, `npc_matrix_${heroArg}.json`), JSON.stringify(all, null, 2));
process.exit(0);
