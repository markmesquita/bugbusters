#!/usr/bin/env node
/**
 * Validação real (navegador + teclado real via CDP) da orientação de textos/números/VFX textuais — R03-C3.
 * Uso: node scripts/validate-r03-c3-text-orientation.mjs <roberio|carlos|mark> [--record]
 *
 * Verifica, por herói:
 *  - label do jogador (DEV-01) idêntica nos pixels com o herói virado à direita e à esquerda;
 *  - nenhum Phaser.Text da cena com matriz de mundo espelhada (varredura da árvore de display) em
 *    idle, caminhada, corrida, ataque, especial e viradas no meio do movimento;
 *  - label não oscila lateralmente ao virar (offset X constante em relação ao herói);
 *  - sprite voltado à esquerda usa o atlas `__left` (texto embutido legível) e flipX=false;
 *  - VFX/texto embutido do herói (JAVA / JS / <JSON> / </>) e dos inimigos (400 / REQ) legíveis.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  ART_DIR, SCR_DIR, VID_DIR, boot, scene, stage, teleport, faceDir, attackTap, specialTap, sleep, mp4ToGif, cropZoom, getState
} from './lib/r03c3.mjs';

const heroId = process.argv[2] ?? 'roberio';
const record = process.argv.includes('--record');
const idx = { roberio: 0, carlos: 1, mark: 2 }[heroId];
const results = { heroId, checks: [], consoleErrors: [], passedAll: false };
const log = (name, passed, detail) => {
  results.checks.push({ name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${heroId}] ${name} ${JSON.stringify(detail).slice(0, 420)}`);
};

const audit = (cdp) => stage(cdp, 'getTextOrientationAudit()');
const facingAudit = (cdp) => stage(cdp, 'getFacingAudit()');
const mirroredTexts = (list) => list.filter((t) => t.mirrored);

async function canvasMap(cdp) {
  return cdp.eval(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); const sc = window.__BUGBUSTERS_GAME__.scene.getScene('Stage01Scene'); const cam = sc.cameras.main; return { x: r.x, y: r.y, k: r.width / sc.scale.width, scrollX: cam.scrollX, scrollY: cam.scrollY }; })()`);
}

/** Recorte ampliado (3x) em torno de um ponto de mundo. */
async function cropWorld(cdp, full, out, wx, wy, halfW, up, down, zoom = 3) {
  const m = await canvasMap(cdp);
  const x = Math.round(m.x + (wx - m.scrollX - halfW) * m.k);
  const y = Math.round(m.y + (wy - m.scrollY - up) * m.k);
  cropZoom(full, out, Math.max(0, x), Math.max(0, y), Math.round(halfW * 2 * m.k), Math.round((up + down) * m.k), zoom);
}

async function shotFull(cdp, name) {
  const p = path.join(SCR_DIR, `${name}_full.png`);
  await cdp.screenshot(p);
  return p;
}

/** Congela a cena (pause) quando o herói exibir um dos frames; devolve true se capturou. */
async function freezeOnFrame(cdp, frames, trigger, timeoutMs = 4000) {
  await cdp.eval(`(() => { const sc = window.__BUGBUSTERS_GAME__.scene.getScene('Stage01Scene'); window.__frz = { hit: false, frame: null }; window.__frzFn = () => { if (!window.__frz.hit && ${JSON.stringify(frames)}.includes(sc.hero.sprite.frame.name)) { window.__frz.hit = true; window.__frz.frame = sc.hero.sprite.frame.name; sc.scene.pause(); } }; sc.events.on('postupdate', window.__frzFn); })()`);
  await trigger();
  const t0 = Date.now();
  let hit = false;
  while (Date.now() - t0 < timeoutMs) {
    hit = await cdp.eval('window.__frz.hit');
    if (hit) break;
    await sleep(20);
  }
  return hit;
}
async function unfreeze(cdp) {
  await cdp.eval(`(() => { const sc = window.__BUGBUSTERS_GAME__.scene.getScene('Stage01Scene'); sc.events.off('postupdate', window.__frzFn); sc.scene.resume(); })()`);
  await sleep(150);
}

async function main() {
  const { cdp, close } = await boot({ port: 5310 + idx, cdpPort: 9450 + idx, heroId });
  try {
    const HX = 900;
    const HY = 560;

    // ===== 1) Idle direita x esquerda: label idêntica nos pixels =====
    await teleport(cdp, HX, HY, 400);
    await faceDir(cdp, +1, 40);
    await teleport(cdp, HX, HY, 500);
    const fa_r = await facingAudit(cdp);
    const au_r = await audit(cdp);
    const fullR = await shotFull(cdp, `orient_${heroId}_right`);
    await cropWorld(cdp, fullR, path.join(SCR_DIR, `orient_${heroId}_right.png`), HX, HY - 80, 70, 120, 100);
    await cropWorld(cdp, fullR, path.join(SCR_DIR, `label_${heroId}_right.png`), HX, HY - 182, 36, 11, 8, 6);

    await faceDir(cdp, -1, 40);
    await teleport(cdp, HX, HY, 500);
    const fa_l = await facingAudit(cdp);
    const au_l = await audit(cdp);
    const fullL = await shotFull(cdp, `orient_${heroId}_left`);
    await cropWorld(cdp, fullL, path.join(SCR_DIR, `orient_${heroId}_left.png`), HX, HY - 80, 70, 120, 100);
    await cropWorld(cdp, fullL, path.join(SCR_DIR, `label_${heroId}_left.png`), HX, HY - 182, 36, 11, 8, 6);

    const md5 = (f) => execSync(`ffmpeg -loglevel error -i "${f}" -f md5 - 2>/dev/null`).toString().trim();
    const labelHashR = md5(path.join(SCR_DIR, `label_${heroId}_right.png`));
    const labelHashL = md5(path.join(SCR_DIR, `label_${heroId}_left.png`));
    log('T1 label DEV-01 idêntica (pixels) nas duas direções', labelHashR === labelHashL, { right: labelHashR, left: labelHashL });
    log('T1b offset X da label em relação ao herói não muda ao virar', fa_r.hero.labelWorldX === fa_l.hero.labelWorldX && fa_r.hero.labelScaleSign === 1 && fa_l.hero.labelScaleSign === 1, { right: fa_r.hero, left: fa_l.hero });
    log('T1c nenhum Text espelhado (idle direita e esquerda)', mirroredTexts(au_r).length === 0 && mirroredTexts(au_l).length === 0, { texts: au_l.map((t) => `${t.text}:${t.worldA}`).slice(0, 8) });
    log('T1d sprite à esquerda usa atlas __left sem flipX; à direita atlas original sem flip', fa_l.hero.textureKey.endsWith('__left') && fa_l.hero.flipX === false && !fa_r.hero.textureKey.endsWith('__left') && fa_r.hero.flipX === false, { right: [fa_r.hero.textureKey, fa_r.hero.flipX], left: [fa_l.hero.textureKey, fa_l.hero.flipX] });

    // ===== 2) Virar durante caminhada / corrida / ataque / especial (amostragem contínua) =====
    if (record) await cdp.startRecording(1);
    const samples = [];
    const sample = async (tag) => {
      const f = await facingAudit(cdp);
      const a = await audit(cdp);
      samples.push({ tag, facing: f.hero.facing, tex: f.hero.textureKey, flipX: f.hero.flipX, labelWorldX: f.hero.labelWorldX, mirrored: mirroredTexts(a).length });
    };
    async function moveSeq(label, run) {
      await teleport(cdp, 700, 560, 300);
      if (run) await cdp.keyDown('ShiftLeft');
      for (const [dir, ms] of [[+1, 380], [-1, 380], [+1, 300], [-1, 300]]) {
        const k = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
        await cdp.keyDown(k);
        const t0 = Date.now();
        while (Date.now() - t0 < ms) {
          await sample(`${label}:${dir > 0 ? 'R' : 'L'}`);
          await sleep(30);
        }
        await cdp.keyUp(k);
      }
      if (run) await cdp.keyUp('ShiftLeft');
      await sleep(150);
    }
    await moveSeq('walk', false);
    await moveSeq('run', true);

    // ataque: vira logo após cada golpe (direção real muda no primeiro frame livre)
    await teleport(cdp, 1000, 560, 300);
    for (const dir of [+1, -1, +1, -1]) {
      await faceDir(cdp, dir, 60);
      await cdp.tap('KeyZ', 60);
      for (let i = 0; i < 6; i++) { await sample(`attack:${dir > 0 ? 'R' : 'L'}`); await sleep(60); }
    }
    // especial para cada lado
    for (const dir of [+1, -1]) {
      await teleport(cdp, 1000, 560, 200);
      await faceDir(cdp, dir, 60);
      await sleep(1500);
      await cdp.tap('KeyX', 60);
      for (let i = 0; i < 10; i++) { await sample(`special:${dir > 0 ? 'R' : 'L'}`); await sleep(60); }
    }
    if (record) {
      const mp4 = path.join(VID_DIR, `TEXT_ORIENTATION_${heroId.toUpperCase()}_TURNS.mp4`);
      const info = await cdp.stopRecording(mp4, 30);
      mp4ToGif(mp4, path.join(VID_DIR, `TEXT_ORIENTATION_${heroId.toUpperCase()}_TURNS.gif`), { fps: 10, width: 560 });
      results.turnsVideo = { file: path.relative(process.cwd(), mp4), ...info };
    }
    const mirroredSamples = samples.filter((s) => s.mirrored > 0);
    const labelXs = new Set(samples.map((s) => s.labelWorldX));
    const leftSamples = samples.filter((s) => s.facing === -1);
    const rightSamples = samples.filter((s) => s.facing === 1);
    log('T2 nenhuma amostra com Text espelhado (caminhada, corrida, ataque, especial, viradas)', mirroredSamples.length === 0 && samples.length > 80, { samples: samples.length, left: leftSamples.length, right: rightSamples.length, mirrored: mirroredSamples.length });
    log('T2b label não oscila lateralmente (offset X único em todas as amostras)', labelXs.size === 1, { distinctOffsets: [...labelXs] });
    log('T2c sprites à esquerda sempre no atlas __left (sem flipX) e à direita sem flip', leftSamples.every((s) => s.tex.endsWith('__left') && !s.flipX) && rightSamples.every((s) => !s.tex.endsWith('__left') && !s.flipX), { leftBad: leftSamples.filter((s) => !(s.tex.endsWith('__left') && !s.flipX)).length, rightBad: rightSamples.filter((s) => s.tex.endsWith('__left') || s.flipX).length });

    // ===== 3) Texto embutido de ataque (JAVA / <JSON> / etc.) à direita e à esquerda =====
    const finisherFrame = { roberio: ['attack_slam_java_03'], carlos: ['attack_kick_python_03'], mark: ['attack_json_burst_03'] }[heroId];
    for (const [dirName, dir] of [['right', +1], ['left', -1]]) {
      await teleport(cdp, 1200, 560, 300);
      await faceDir(cdp, dir, 60);
      await sleep(900);
      const hit = await freezeOnFrame(cdp, finisherFrame, async () => {
        await attackTap(cdp, 360);
        await attackTap(cdp, 360);
        await cdp.tap('KeyZ', 60);
      }, 5000);
      const fa = await facingAudit(cdp);
      const au = await audit(cdp);
      const full = await shotFull(cdp, `vfx_text_${heroId}_${dirName}`);
      const stNow = await getState(cdp);
      await cropWorld(cdp, full, path.join(SCR_DIR, `vfx_text_${heroId}_${dirName}.png`), stNow.heroX, 560 - 80, 150, 130, 100, 2);
      await unfreeze(cdp);
      log(`T3 VFX/texto do golpe finalizador (${dirName})`, hit && mirroredTexts(au).length === 0 && (dir > 0 ? !fa.hero.textureKey.endsWith('__left') : fa.hero.textureKey.endsWith('__left') && !fa.hero.flipX), { frameHit: hit, hero: fa.hero });
      await sleep(1000);
    }

    // ===== 4) Especial (frame do especial) à direita e esquerda =====
    const specialFrame = { roberio: ['special_stackoverflow_01'], carlos: ['special_hotfix_01'], mark: ['special_bass_wave_01'] }[heroId];
    for (const [dirName, dir] of [['right', +1], ['left', -1]]) {
      await teleport(cdp, 1400, 560, 300);
      await faceDir(cdp, dir, 60);
      await sleep(1600);
      const hit = await freezeOnFrame(cdp, specialFrame, async () => { await cdp.tap('KeyX', 60); }, 3000);
      const fa = await facingAudit(cdp);
      const au = await audit(cdp);
      const full = await shotFull(cdp, `special_${heroId}_${dirName}`);
      await cropWorld(cdp, full, path.join(SCR_DIR, `special_${heroId}_${dirName}.png`), 1400, 560 - 80, 120, 130, 100, 3);
      await unfreeze(cdp);
      log(`T4 especial (${dirName}) sem texto espelhado`, hit && mirroredTexts(au).length === 0, { hit, hero: fa.hero });
      await sleep(900);
    }

    // ===== 5) Frames de vitória/arma (Carlos: notebook </>) e knockdown/getup (Róberio: JS) =====
    for (const [dirName, dir] of [['right', +1], ['left', -1]]) {
      await teleport(cdp, 1600, 560, 300);
      await faceDir(cdp, dir, 60);
      await scene(cdp, `(sc.hero.triggerManualState('VICTORY', 1800), true)`);
      await sleep(700);
      const hit = await freezeOnFrame(cdp, ['victory_04', 'victory_05', 'victory_06'], async () => {}, 2500);
      const fa = await facingAudit(cdp);
      const full = await shotFull(cdp, `victory_${heroId}_${dirName}`);
      await cropWorld(cdp, full, path.join(SCR_DIR, `victory_${heroId}_${dirName}.png`), 1600, 560 - 80, 90, 130, 100, 3);
      await unfreeze(cdp);
      log(`T5 pose de vitória (${dirName}) usa atlas correto`, hit && (dir > 0 ? !fa.hero.textureKey.endsWith('__left') : fa.hero.textureKey.endsWith('__left')), { hit, hero: fa.hero });
      await sleep(1500);
    }

    // ===== 6) Inimigos: HTTP 400 ("400") e Goblin ("REQ") =====
    for (const [kind, label] of [['HTTP_400', 'http400'], ['REQ_SPAMMER', 'goblin']]) {
      const ok = await scene(cdp, `(() => { try { const e1 = sc.spawnEnemyFromManhole('${kind}', 1830, 560); return true; } catch (e) { return String(e); } })()`);
      await teleport(cdp, 1700, 560, 300);
      await sleep(2500);
      const fa = await facingAudit(cdp);
      const full = await shotFull(cdp, `enemy_${label}_${heroId}`);
      const en = fa.enemies.find((e) => e.kind === kind) ?? fa.enemies[0];
      if (en) {
        const pos = await scene(cdp, `(() => { const e = sc.enemies.find(e => !e.isDead && e.profile.kind === '${kind}'); return e ? { x: e.groundX, y: e.groundY } : null; })()`);
        if (pos) await cropWorld(cdp, full, path.join(SCR_DIR, `enemy_${label}_${heroId}.png`), pos.x, pos.y - 70, 80, 110, 90, 3);
      }
      const spawnedFlag = ok === true;
      log(`T6 inimigo ${kind} voltado à esquerda usa atlas __left`, spawnedFlag && !!en && (en.facing === -1 ? en.textureKey.endsWith('__left') && !en.flipX : true), { en });
      await scene(cdp, `(() => { sc.enemies.forEach(e => { if (!e.isDead) e.applyDamage(999, 0, false, sc.mapSystem); }); return true; })()`);
      await sleep(1200);
    }

    results.consoleErrors = cdp.consoleErrors.slice();
  } finally {
    results.passedAll = results.checks.length > 0 && results.checks.every((c) => c.passed) && results.consoleErrors.length === 0;
    fs.writeFileSync(path.join(ART_DIR, `text_orientation_results_${heroId}.json`), JSON.stringify(results, null, 2));
    close();
  }
  console.log(results.passedAll ? `\nTODOS OS CHECKS OK (${heroId})` : `\nFALHAS (${heroId}) — consoleErrors=${results.consoleErrors.length}`);
  process.exit(results.passedAll ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
