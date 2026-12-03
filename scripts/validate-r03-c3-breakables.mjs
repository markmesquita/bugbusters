#!/usr/bin/env node
/**
 * Validação real (navegador + teclado real via CDP) dos props destrutíveis — R03-C3.
 * Uso: node scripts/validate-r03-c3-breakables.mjs <roberio|carlos|mark> [--record]
 * Cenários: golpe frontal, lado oposto, combo completo, especial, colisão pós-destruição,
 * não-destrutíveis intactos, hidrante.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ART_DIR, SCR_DIR, VID_DIR, boot, scene, stage, teleport, faceDir, attackTap, specialTap, sleep, mp4ToGif, cropZoom, getState
} from './lib/r03c3.mjs';

const heroId = process.argv[2] ?? 'roberio';
const record = process.argv.includes('--record');
const idx = { roberio: 0, carlos: 1, mark: 2 }[heroId];
const results = { heroId, scenarios: [], consoleErrors: [], passedAll: false };
const log = (name, passed, detail) => {
  results.scenarios.push({ name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${heroId}] ${name} ${JSON.stringify(detail)}`);
};

const propState = (cdp, id) =>
  scene(cdp, `(() => { const p = sc.mapSystem.props.find(p => p.config.id === '${id}'); return p ? { id: p.config.id, destructible: p.config.destructible, category: p.category, hp: p.hp, maxHp: p.maxHp, state: p.damageState, broken: p.isBroken, frame: p.sprite.frame.name, solid: p.isSolidForHero(0), x: p.x, y: p.groundY } : null; })()`);

const collectiblesNear = (cdp, x) =>
  scene(cdp, `sc.collectibles.filter(c => Math.abs(c.x - ${x}) < 40 && !c.collected).map(c => c.config?.type ?? c.type ?? 'ITEM').length`);

async function shot(cdp, name) {
  const p = path.join(SCR_DIR, `${name}.png`);
  await cdp.screenshot(p);
  return p;
}

/** Recorte ampliado ao redor do prop (coordenadas de tela derivadas da câmera). */
async function propCrop(cdp, id, name) {
  const info = await scene(cdp, `(() => { const p = sc.mapSystem.props.find(p => p.config.id === '${id}'); const cam = sc.cameras.main; const z = cam.zoom; return { sx: (p.x - cam.scrollX) * z, sy: (p.groundY - cam.scrollY) * z, vw: window.innerWidth, vh: window.innerHeight, cw: sc.scale.canvas.clientWidth, ch: sc.scale.canvas.clientHeight, gw: sc.scale.width, gh: sc.scale.height }; })()`);
  const full = await shot(cdp, `${name}_full`);
  const canvasRect = await cdp.eval(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
  const k = canvasRect.w / info.gw;
  const cx = Math.round(canvasRect.x + info.sx * k - 150 * k);
  const cy = Math.round(canvasRect.y + info.sy * k - 130 * k);
  const out = path.join(SCR_DIR, `${name}.png`);
  cropZoom(full, out, Math.max(0, cx), Math.max(0, cy), Math.round(300 * k), Math.round(180 * k), 2);
  return out;
}

async function walkInto(cdp, dir, ms) {
  const k = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
  await cdp.keyDown(k);
  await sleep(ms);
  await cdp.keyUp(k);
  await sleep(120);
  return (await getState(cdp)).heroX;
}

async function main() {
  const { cdp, close } = await boot({ port: 5300 + idx, cdpPort: 9440 + idx, heroId });
  try {
    if (record) await cdp.startRecording(1);

    // --- S1: golpe frontal (crate_coffee) + S2: combo completo ---
    await teleport(cdp, 1262, 508);
    await faceDir(cdp, +1, 40);
    const c0 = await propState(cdp, 'prop_z1_crate_coffee');
    await propCrop(cdp, 'prop_z1_crate_coffee', `crate_intact_${heroId}`);
    await teleport(cdp, 1262, 508);
    await faceDir(cdp, +1, 40);
    await attackTap(cdp, 520);
    const c1 = await propState(cdp, 'prop_z1_crate_coffee');
    log('S1 golpe frontal reduz durabilidade e racha a caixa', c1.hp === c0.hp - 1 && c1.frame === 'destruct_crate_02' && !c1.broken, { before: c0, after: c1 });
    await propCrop(cdp, 'prop_z1_crate_coffee', `crate_cracked_${heroId}`);
    await attackTap(cdp, 520);
    const c2 = await propState(cdp, 'prop_z1_crate_coffee');
    await propCrop(cdp, 'prop_z1_crate_coffee', `crate_damaged_${heroId}`);
    await attackTap(cdp, 650);
    const c3 = await propState(cdp, 'prop_z1_crate_coffee');
    const dropped = await collectiblesNear(cdp, 1350);
    log('S2 combo completo (3 golpes) destrói a caixa, vira escombros, solta drop', c3.broken && c3.state === 'DESTROYED' && c3.frame === 'destruct_crate_04' && !c3.solid && dropped >= 1, { c2, c3, dropsNearby: dropped });
    await sleep(500);
    await propCrop(cdp, 'prop_z1_crate_coffee', `crate_destroyed_${heroId}`);
    await shot(cdp, `crate_destroyed_scene_${heroId}`);

    // --- S3: colisão pós-destruição (caixa destruída deixa de bloquear) ---
    await teleport(cdp, 1290, 498);
    await faceDir(cdp, +1, 30);
    const xAfter = await walkInto(cdp, +1, 1100);
    log('S3 caixa destruída deixa de bloquear o movimento', xAfter > 1400, { heroXAfterWalking: xAfter, cratePassedX: 1350 });

    // --- S4: lado oposto + colisão antes (crate_key, Zona 3), golpes pela direita ---
    await teleport(cdp, 5300, 498);
    const xBlocked = await walkInto(cdp, -1, 1000);
    const k0 = await propState(cdp, 'prop_z3_crate_key');
    log('S4a caixa intacta bloqueia o herói (colisão antes da quebra)', xBlocked > 5190 && k0.solid, { heroX: xBlocked, solid: k0.solid });
    await propCrop(cdp, 'prop_z3_crate_key', `crate2_intact_${heroId}`);
    await faceDir(cdp, -1, 40);
    for (let i = 0; i < 3; i++) await attackTap(cdp, i === 2 ? 650 : 520);
    const k1 = await propState(cdp, 'prop_z3_crate_key');
    log('S4b golpes pelo lado oposto (direita→esquerda) destroem a caixa', k1.broken && !k1.solid, { after: k1 });
    await propCrop(cdp, 'prop_z3_crate_key', `crate2_destroyed_${heroId}`);
    const xThrough = await walkInto(cdp, -1, 1100);
    log('S4c após a quebra o herói atravessa a posição da caixa', xThrough < 5150, { heroX: xThrough });

    // --- S5: especial destrói o palete (Zona 2) ---
    await teleport(cdp, 3800, 520);
    await faceDir(cdp, +1, 40);
    const p0 = await propState(cdp, 'prop_z2_crate_dock_heal');
    await propCrop(cdp, 'prop_z2_crate_dock_heal', `pallet_intact_${heroId}`);
    await specialTap(cdp, 1000);
    const p1 = await propState(cdp, 'prop_z2_crate_dock_heal');
    log('S5 especial destrói o palete (um único golpe especial)', p0.hp === 3 && p1.broken && !p1.solid, { before: p0, after: p1 });
    await propCrop(cdp, 'prop_z2_crate_dock_heal', `pallet_destroyed_${heroId}`);

    // --- S6: especial destrói a maleta metálica (Zona 2) ---
    await teleport(cdp, 4050, 520);
    await faceDir(cdp, +1, 40);
    await sleep(1500); // cooldown do especial
    const m0 = await propState(cdp, 'prop_z2_case_rdm');
    await propCrop(cdp, 'prop_z2_case_rdm', `case_intact_${heroId}`);
    await specialTap(cdp, 1000);
    const m1 = await propState(cdp, 'prop_z2_case_rdm');
    log('S6 especial destrói a maleta tática (metal)', m1.broken && !m1.solid, { before: m0, after: m1 });
    await propCrop(cdp, 'prop_z2_case_rdm', `case_destroyed_${heroId}`);

    // --- S7: hidrante (3 golpes básicos) ---
    await teleport(cdp, 1440, 520);
    await faceDir(cdp, +1, 40);
    const h0 = await propState(cdp, 'prop_z1_hydrant');
    await propCrop(cdp, 'prop_z1_hydrant', `hydrant_intact_${heroId}`);
    for (let i = 0; i < 3; i++) await attackTap(cdp, i === 2 ? 700 : 520);
    const h1 = await propState(cdp, 'prop_z1_hydrant');
    const geyser = await scene(cdp, `sc.mapSystem.props.find(p => p.config.id === 'prop_z1_hydrant').geyserActive`);
    log('S7 hidrante quebra com combo (frame de destruído + gêiser)', h1.broken && h1.frame === 'hydrant_destroyed_01' && geyser, { before: h0, after: h1, geyser });
    await sleep(300);
    await propCrop(cdp, 'prop_z1_hydrant', `hydrant_destroyed_${heroId}`);

    // --- S8: não-destrutíveis permanecem íntegros ---
    const immune = [
      ['prop_z1_planter_commercial', 741, 520],
      ['prop_z1_bench_cafe', 910, 524],
      ['prop_z1_trash_cafe', 1140, 520],
      ['prop_z2_car_sedan_78', 2640, 640],
      ['prop_z3_planter_west', 4990, 520]
    ];
    const immuneResults = [];
    for (const [id, x, y] of immune) {
      const before = await propState(cdp, id);
      await teleport(cdp, x - 90, y);
      await faceDir(cdp, +1, 40);
      for (let i = 0; i < 3; i++) await attackTap(cdp, 450);
      await specialTap(cdp, 900);
      await sleep(1300);
      const after = await propState(cdp, id);
      immuneResults.push({ id, before, after, intact: !after.broken && after.frame === before.frame && after.solid === before.solid });
    }
    log('S8 props não destrutíveis (jardineira, banco, lixeira, carro) seguem íntegros e sólidos', immuneResults.every((r) => r.intact), immuneResults.map((r) => ({ id: r.id, frame: r.after.frame, broken: r.after.broken, solid: r.after.solid, intact: r.intact })));

    // --- S9: especial destrói maleta da arena + estado final de todos ---
    await teleport(cdp, 6030, 520);
    await faceDir(cdp, +1, 40);
    await sleep(1500);
    await specialTap(cdp, 1000);
    const a1 = await propState(cdp, 'prop_z3_case_cafe_boss');
    log('S9 especial destrói a caixa de café da arena', a1.broken && !a1.solid, { after: a1 });

    const final = (await getState(cdp)).destructibles;
    results.finalDestructibles = final;
    log('S10 todos os 6 destrutíveis mapeados quebram em gameplay real', final.length === 6 && final.every((p) => p.broken), final.map((p) => ({ id: p.id, state: p.state, solid: p.solid })));
    await shot(cdp, `final_state_${heroId}`);

    results.consoleErrors = cdp.consoleErrors.slice();
    if (record) {
      const mp4 = path.join(VID_DIR, `BREAKABLES_${heroId.toUpperCase()}.mp4`);
      const info = await cdp.stopRecording(mp4, 30);
      results.video = { file: path.relative(process.cwd(), mp4), ...info };
      mp4ToGif(mp4, path.join(VID_DIR, `BREAKABLES_${heroId.toUpperCase()}.gif`), { fps: 10, width: 560 });
    }
  } finally {
    results.passedAll = results.scenarios.length > 0 && results.scenarios.every((s) => s.passed) && results.consoleErrors.length === 0;
    fs.writeFileSync(path.join(ART_DIR, `breakables_results_${heroId}.json`), JSON.stringify(results, null, 2));
    close();
  }
  console.log(results.passedAll ? `\nTODOS OS CENÁRIOS OK (${heroId})` : `\nFALHAS (${heroId}) — consoleErrors=${results.consoleErrors.length}`);
  process.exit(results.passedAll ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
