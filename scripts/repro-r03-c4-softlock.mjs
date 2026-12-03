/**
 * R03-C4 — Reprodução/validação do softlock de câmera (herói fora da área visível/jogável após evento).
 * Uso: R03C3_ART_DIR=artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE node scripts/repro-r03-c4-softlock.mjs <label> [video]
 *   label = baseline | fixed  (prefixo dos artefatos)
 *
 * Instrumentação (declarada): teleportHero e damageAllEnemies são usados SOMENTE para colocar o cenário no estado
 * descrito pelo PO (herói no limite esquerdo; inimigos contidos) — o mesmo estado alcançável jogando normalmente.
 * Após o posicionamento, o movimento do herói usa teclas reais via CDP.
 */
import fs from 'node:fs';
import path from 'node:path';
import { boot, getState, stage, teleport, sleep, SCR_DIR, VID_DIR, ART_DIR } from './lib/r03c3.mjs';

const label = process.argv[2] ?? 'baseline';
const record = process.argv[3] === 'video';
const out = { label, scenarios: [] };

const heroScreenX = (s) => s.heroX - s.camScrollX;

async function measure(cdp, tag) {
  const s = await getState(cdp);
  return {
    tag,
    prog: s.progressionState,
    heroX: s.heroX,
    camScrollX: s.camScrollX,
    camBounds: s.camBounds,
    heroScreenX: heroScreenX(s),
    heroVisible: heroScreenX(s) >= 0 && heroScreenX(s) <= 1280,
    effectiveBounds: s.effectiveBounds ?? null,
    npc: s.npcEvents ?? null
  };
}

async function tryMoveRight(cdp, ms = 1400) {
  const before = await getState(cdp);
  await cdp.keyDown('ArrowRight');
  await sleep(ms);
  await cdp.keyUp('ArrowRight');
  await sleep(250);
  const after = await getState(cdp);
  return { before: before.heroX, after: after.heroX, moved: after.heroX - before.heroX };
}

async function toZone1Wave2Trigger(cdp) {
  await teleport(cdp, 460, 600, 500);
  await sleep(600);
}

async function scenarioZ1(cdp) {
  const sc = { id: 'z1_wave2_hero_far_left', steps: [] };
  await toZone1Wave2Trigger(cdp); // dispara wave1 (arena 40..1620)
  await teleport(cdp, 120, 600, 400);
  sc.steps.push(await measure(cdp, 'antes_limpar_wave1'));
  await stage(cdp, 'damageAllEnemies(999)');
  await sleep(1200); // z1_wave2 -> setArenaBounds(440, 2090)
  sc.steps.push(await measure(cdp, 'apos_wave2_disparada'));
  await cdp.screenshot(path.join(SCR_DIR, `${label}_z1_wave2_apos_trigger.png`));
  sc.moveRight = await tryMoveRight(cdp);
  sc.steps.push(await measure(cdp, 'apos_tentar_mover'));
  return sc;
}

async function scenarioRenata(cdp) {
  const sc = { id: 'renata_hero_far_left_of_arena', steps: [] };
  // Zona 1 limpa (estado de progressão real do jogo)
  await teleport(cdp, 460, 600, 500);
  await stage(cdp, 'damageAllEnemies(999)');
  await sleep(1200);
  await stage(cdp, 'damageAllEnemies(999)');
  await sleep(1800);
  sc.steps.push(await measure(cdp, 'zona1_limpa'));
  // João
  await teleport(cdp, 2440, 600, 400);
  await sleep(600);
  sc.steps.push(await measure(cdp, 'joao_disparado'));
  // espera o evento do João terminar (qualquer duração) e inimigos surgirem
  for (let i = 0; i < 80; i++) {
    const s = await getState(cdp);
    if (s.progressionState === 'ZONE2_COMBAT' && s.activeEnemies > 0) break;
    await sleep(500);
  }
  await teleport(cdp, 2300, 600, 400);
  if (record) await cdp.startRecording(1);
  sc.steps.push(await measure(cdp, 'herói_a_esquerda_apos_joao'));
  await stage(cdp, 'damageAllEnemies(999)');
  await sleep(1500); // Renata dispara: setArenaBounds(2580, 4450)
  sc.steps.push(await measure(cdp, 'renata_disparada'));
  await cdp.screenshot(path.join(SCR_DIR, `${label}_renata_apos_trigger_heroi_esquerda.png`));
  // Herói tenta andar para a direita DURANTE a entrada da Renata (tecla real)
  sc.moveRight = await tryMoveRight(cdp, 1800);
  sc.steps.push(await measure(cdp, 'apos_tentar_mover'));
  await cdp.screenshot(path.join(SCR_DIR, `${label}_renata_apos_mover.png`));
  // Linha do tempo do evento (amostragem a cada 500 ms até COMPLETED ou 50 s)
  sc.timeline = [];
  let shotDone = false;
  const t0 = Date.now();
  for (let i = 0; i < 100; i++) {
    const s2 = await getState(cdp);
    const r = (s2.npcEvents ?? []).find((n) => n.id === 'renata');
    sc.timeline.push({
      wallMs: Date.now() - t0,
      renata: r ? { state: r.state, screenX: r.screenX, onScreen: r.onScreen, presentingMs: r.presentingMs, bubble: r.bubbleText } : s2.npcLifecycle.renata,
      heroScreenX: s2.invariants.heroScreenX,
      heroOnScreen: s2.invariants.heroOnScreen,
      cafes: s2.collectibles.filter((c) => c.type === 'CAFE_EXPRESSO').length,
      pickedUp: s2.pickedUp.length
    });
    if (!shotDone && r && r.state === 'PRESENTING') {
      await cdp.screenshot(path.join(SCR_DIR, `${label}_renata_dialogo.png`));
      shotDone = true;
    }
    if (s2.npcLifecycle.renata === 'COMPLETED') break;
    await sleep(500);
  }
  sc.finalState = await measure(cdp, 'final');
  sc.finalInvariants = (await getState(cdp)).invariants;
  sc.npcLog = await stage(cdp, 'getNpcEventLog()');
  if (record) {
    const mp4 = path.join(VID_DIR, `${label}_renata_entrada_heroi_extremo_esquerdo.mp4`);
    sc.video = await cdp.stopRecording(mp4, 30);
  }
  return sc;
}

for (const fn of [scenarioZ1, scenarioRenata]) {
  const { cdp, close } = await boot({ port: 5601 + out.scenarios.length, cdpPort: 9601 + out.scenarios.length, freeRoam: false });
  try {
    out.scenarios.push(await fn(cdp));
    out.consoleErrors = (out.consoleErrors ?? []).concat(cdp.consoleErrors);
  } catch (e) {
    out.scenarios.push({ id: fn.name, error: String(e) });
  } finally {
    cdp.ws.onclose = null;
    close();
    await sleep(500);
  }
}

fs.writeFileSync(path.join(ART_DIR, `softlock_${label}.json`), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
process.exit(0);
