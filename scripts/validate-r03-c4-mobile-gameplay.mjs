#!/usr/bin/env node
/**
 * R03-C4 — Gameplay mobile: joystick 8 direções, D-pad, multitouch (combinações), ausência de comandos presos
 * (pausa, blur, touchcancel, rotação/retrato, visibilidade, Game Over, menu) e alvos dos modais, por toque REAL emulado (CDP).
 * Uso: node scripts/validate-r03-c4-mobile-gameplay.mjs [--only=phone_844x390] [--label=run1]
 * LIMITAÇÃO: emulação Chrome (não é Safari iOS nem hardware físico) => MOBILE_DEVICE_VALIDATION_PENDING.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, stopServer, sleep, TouchRig, MOBILE_VIEWPORTS, SCR_DIR, DATA_DIR, waitFor, getState, stage, startStageDirect } from './lib/r03c4.mjs';
import { waitForScene } from './lib/cdp.mjs';

const args = process.argv.slice(2);
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '--only=phone_844x390').replace('--only=', '').split(',').filter(Boolean);
const LABEL = (args.find((a) => a.startsWith('--label=')) ?? '--label=run').replace('--label=', '');

const results = [];
const rec = (vp, id, name, pass, detail = '') => {
  results.push({ viewport: vp, id, name, pass: Boolean(pass), detail });
  console.log(`${pass ? '✔' : '✘'} [${vp}] ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

const DIRS = {
  RIGHT: { dx: 1, dy: 0, cmds: ['MOVE_RIGHT'] },
  LEFT: { dx: -1, dy: 0, cmds: ['MOVE_LEFT'] },
  UP: { dx: 0, dy: -1, cmds: ['MOVE_UP'] },
  DOWN: { dx: 0, dy: 1, cmds: ['MOVE_DOWN'] },
  UP_RIGHT: { dx: 0.707, dy: -0.707, cmds: ['MOVE_UP', 'MOVE_RIGHT'] },
  UP_LEFT: { dx: -0.707, dy: -0.707, cmds: ['MOVE_UP', 'MOVE_LEFT'] },
  DOWN_RIGHT: { dx: 0.707, dy: 0.707, cmds: ['MOVE_DOWN', 'MOVE_RIGHT'] },
  DOWN_LEFT: { dx: -0.707, dy: 0.707, cmds: ['MOVE_DOWN', 'MOVE_LEFT'] }
};
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

async function runViewport(vp) {
  const tag = vp.name;
  const shot = (cdp, n) => cdp.screenshot(path.join(SCR_DIR, `mobile_gameplay_${tag}_${n}.png`));
  const { cdp, close } = await openGame({ session: `gp_${tag}`, viewport: [vp.w, vp.h], mobile: vp.mobile, dsf: vp.mobile ? 2 : 1 });
  const metrics = { viewport: vp };
  try {
    const rig = new TouchRig(cdp);
    await waitForScene(cdp, 'TitleScene', 60000);
    await startStageDirect(cdp, 'roberio');
    await rig.refreshRect();
    const pad = () => stage(cdp, 'getTouchPad()');
    const held = async () => (await pad()).held;
    const geo0 = await pad();
    const mc = geo0.moveCenter;
    const R = geo0.moveRadius;
    const btn = (id) => geo0.buttons.find((b) => b.id === id);
    rec(tag, 'G00', 'Controles virtuais visíveis por padrão em dispositivo de toque', geo0.visible, `moveType=${geo0.moveType}`);

    // Mapa botão -> comando (descoberto)
    const btnCmd = { ATTACK: 'ATTACK', JUMP: 'JUMP', SPECIAL: 'SPECIAL', RUN: 'RUN' };

    const settle = async () => sleep(160);

    // ------------------------------------------------------------------ G01/G02: 8 direções (joystick e D-pad)
    for (const mode of ['joystick', 'dpad']) {
      await stage(cdp, `setSettingForTest('touchMoveType','${mode}')`);
      await sleep(250);
      const okDirs = [];
      const badDirs = [];
      for (const [name, d] of Object.entries(DIRS)) {
        await rig.down(1, mc.x, mc.y);
        await rig.move(1, mc.x + d.dx * R * 0.85, mc.y + d.dy * R * 0.85);
        await settle();
        const h = (await held()).filter((c) => c.startsWith('MOVE_'));
        (sameSet(h, d.cmds) ? okDirs : badDirs).push(sameSet(h, d.cmds) ? name : `${name}:${h.join('+') || '-'}`);
        await rig.up(1);
        await settle();
      }
      const afterAll = await held();
      rec(tag, mode === 'joystick' ? 'G01' : 'G02', `${mode === 'joystick' ? 'Joystick' : 'D-pad'}: 8 direções corretas`, badDirs.length === 0, badDirs.length ? `falhas: ${badDirs.join(', ')}` : okDirs.join(','));
      rec(tag, `${mode === 'joystick' ? 'G01' : 'G02'}b`, `${mode}: retorno automático (nenhum comando preso após soltar)`, afterAll.length === 0, afterAll.join(','));
      await shot(cdp, `dirs_${mode}`);
    }

    // Zona morta: deslocamento pequeno não gera movimento
    await stage(cdp, `setSettingForTest('touchMoveType','joystick')`);
    await sleep(200);
    await rig.down(1, mc.x, mc.y);
    await rig.move(1, mc.x + R * 0.1, mc.y);
    await settle();
    const dz = (await held()).filter((c) => c.startsWith('MOVE_'));
    await rig.up(1);
    rec(tag, 'G03', 'Joystick: zona morta (10% do raio) não move', dz.length === 0, dz.join(','));

    // Velocidade real do herói (não escala com o raio do joystick): deslocamento parcial x total
    const speedAt = async (frac) => {
      await rig.down(1, mc.x, mc.y);
      await rig.move(1, mc.x + R * frac, mc.y);
      const a = await getState(cdp);
      await sleep(700);
      const b = await getState(cdp);
      await rig.up(1);
      await sleep(300);
      return b.heroX - a.heroX;
    };
    await stage(cdp, `teleportHero(300, 588)`);
    await sleep(300);
    const d50 = await speedAt(0.5);
    await stage(cdp, `teleportHero(300, 588)`);
    await sleep(300);
    const d100 = await speedAt(1.0);
    rec(tag, 'G04', 'Joystick usa a velocidade real do herói (50% e 100% do curso equivalentes)', d50 > 40 && Math.abs(d50 - d100) <= Math.max(25, d100 * 0.25), `Δx@50%=${d50} Δx@100%=${d100}`);

    // ------------------------------------------------------------------ G05: Multitouch (combinações)
    const press = async (id, name) => {
      const b = btn(name);
      await rig.down(id, b.cx, b.cy);
    };
    const combos = [
      { name: 'mover+ATAQUE', move: 'RIGHT', btns: ['ATTACK'] },
      { name: 'mover+PULO', move: 'RIGHT', btns: ['JUMP'] },
      { name: 'mover+ESPECIAL', move: 'RIGHT', btns: ['SPECIAL'] },
      { name: 'CORRER+ATAQUE', move: null, btns: ['RUN', 'ATTACK'] },
      { name: 'CORRER+PULO', move: null, btns: ['RUN', 'JUMP'] },
      { name: 'PULO+ATAQUE', move: null, btns: ['JUMP', 'ATTACK'] },
      { name: 'mover+CORRER+ATAQUE', move: 'RIGHT', btns: ['RUN', 'ATTACK'] },
      { name: 'mover+CORRER+PULO', move: 'RIGHT', btns: ['RUN', 'JUMP'] },
      { name: 'mover(diag)+PULO+ATAQUE', move: 'UP_RIGHT', btns: ['JUMP', 'ATTACK'] }
    ];
    const comboFails = [];
    for (const c of combos) {
      let fid = 1;
      const expected = [];
      if (c.move) {
        const d = DIRS[c.move];
        await rig.down(fid, mc.x, mc.y);
        await rig.move(fid, mc.x + d.dx * R * 0.85, mc.y + d.dy * R * 0.85);
        expected.push(...d.cmds);
        fid++;
      }
      for (const b of c.btns) {
        await press(fid++, b);
        expected.push(btnCmd[b]);
      }
      await settle();
      const h = await held();
      if (!sameSet(h.slice().sort(), expected.slice().sort())) comboFails.push(`${c.name}: obtido [${h.join('+')}] esperado [${expected.join('+')}]`);
      // solta em ordem inversa e valida que os restantes continuam
      const ids = [...rig.points.keys()];
      for (let i = ids.length - 1; i >= 0; i--) {
        await rig.up(ids[i]);
        await sleep(90);
      }
      const hEnd = await held();
      if (hEnd.length) comboFails.push(`${c.name}: preso após soltar [${hEnd.join('+')}]`);
      await sleep(120);
    }
    rec(tag, 'G05', `Multitouch: ${combos.length} combinações sem perda/preso`, comboFails.length === 0, comboFails.join(' | ') || combos.map((c) => c.name).join('; '));

    // Soltar apenas o dedo do movimento mantém os botões; soltar um botão mantém movimento
    await rig.down(1, mc.x, mc.y);
    await rig.move(1, mc.x + R * 0.85, mc.y);
    await press(2, 'RUN');
    await press(3, 'ATTACK');
    await settle();
    await rig.up(1);
    await settle();
    const afterMoveUp = await held();
    rec(tag, 'G06', 'Soltar só o movimento mantém CORRER+ATAQUE', sameSet(afterMoveUp.slice().sort(), ['ATTACK', 'RUN']), afterMoveUp.join('+'));
    await rig.up(3);
    await rig.up(2);
    await settle();

    // ------------------------------------------------------------------ G07: Game state por toque (ataque e pulo reais)
    await stage(cdp, `teleportHero(300, 588)`);
    await sleep(300);
    const s0 = await getState(cdp);
    await press(5, 'JUMP');
    await sleep(260);
    const sj = await getState(cdp);
    await rig.up(5);
    rec(tag, 'G07', 'PULO por toque eleva o herói (heroZ>0)', sj.heroZ > 0, `heroZ=${sj.heroZ} state=${sj.heroState}`);
    await sleep(900);
    await press(6, 'ATTACK');
    await sleep(160);
    const sa = await getState(cdp);
    await rig.up(6);
    rec(tag, 'G08', 'ATAQUE por toque dispara o estado de ataque', /ATTACK/i.test(String(sa.heroState)), `state=${sa.heroState}`);
    await sleep(900);
    void s0;

    // ------------------------------------------------------------------ G10..: comandos presos
    const mkHold = async () => {
      await rig.down(1, mc.x, mc.y);
      await rig.move(1, mc.x + R * 0.85, mc.y);
      await press(2, 'RUN');
      await press(3, 'ATTACK');
      await settle();
    };
    const nothingHeld = async () => (await held()).length === 0;
    /** Retoma a partida tocando em CONTINUAR (com conferência de estado; registra tentativas = diagnóstico do harness). */
    let resumeAttempts = 0;
    const resumeByTouch = async () => {
      await sleep(200); // dá tempo ao Chrome para consolidar touchCancel/touchEnd antes do novo toque (artefato do harness CDP)
      for (let i = 0; i < 3; i++) {
        const st = await getState(cdp);
        if (!st.pauseOpen) return i;
        const b = (st.modalButtons ?? []).find((x) => /CONTINUAR/.test(x.label));
        if (!b) return -1;
        resumeAttempts++;
        await rig.tap(b.x, b.y, 120);
        await sleep(350);
      }
      return (await getState(cdp)).pauseOpen ? -2 : 3;
    };
    const heroStill = async () => {
      const a = await getState(cdp);
      await sleep(500);
      const b = await getState(cdp);
      return Math.abs(b.heroX - a.heroX) < 3;
    };

    // a) PAUSE por toque com 3 dedos ativos — com a CÂMERA ROLADA (hero longe do X=0): regressão do hit-test dos modais
    await stage(cdp, `teleportHero(1900, 588)`);
    await sleep(600);
    await mkHold();
    const pb = btn('PAUSE');
    await rig.down(4, pb.cx, pb.cy);
    await sleep(120);
    const stPause = await getState(cdp);
    rec(tag, 'G10', 'PAUSE por toque abre a pausa e solta todos os comandos (câmera rolada)', stPause.pauseOpen && (await nothingHeld()), `pauseOpen=${stPause.pauseOpen} camScrollX=${await cdp.eval(`Math.round(window.__BUGBUSTERS_GAME__.scene.getScene('Stage01Scene').cameras.main.scrollX)`)}`);
    await rig.up(4);
    await rig.up(1);
    await rig.up(2);
    await rig.up(3);
    await shot(cdp, 'pausa');
    // alvos do modal
    const mb = (await getState(cdp)).modalButtons ?? [];
    const rect = rig.rect;
    const scale = rect.width / 1280;
    const minModal = mb.length ? Math.round(Math.min(...mb.map((b) => Math.min(b.w, b.h))) * scale * 10) / 10 : 0;
    metrics.modalMinCss = minModal;
    rec(tag, 'G11', `Botões da pausa: menor alvo ${minModal}px CSS (meta >= 44)`, mb.length > 0 && minModal >= (vp.mobile ? 44 : 30), `${mb.length} botões`);
    // retomar por toque
    await resumeByTouch();
    const stAfterResume = await getState(cdp);
    rec(tag, 'G12', 'Retomar por toque fecha a pausa; herói parado e nada preso', !stAfterResume.pauseOpen && (await nothingHeld()) && (await heroStill()), `pauseOpen=${stAfterResume.pauseOpen}`);
    // b) blur
    await mkHold();
    await cdp.eval(`window.dispatchEvent(new Event('blur'))`);
    await sleep(200);
    const stBlur = await getState(cdp);
    rec(tag, 'G13', 'Perda de foco (blur) pausa e solta comandos', stBlur.pauseOpen && (await nothingHeld()));
    await rig.cancelAll();
    await resumeByTouch();
    // c) touchcancel
    await mkHold();
    await rig.cancelAll();
    await sleep(250);
    rec(tag, 'G14', 'touchcancel do navegador solta todos os comandos', await nothingHeld(), (await held()).join('+'));
    // d) visibilitychange (aba oculta)
    await mkHold();
    await cdp.eval(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()`);
    await sleep(200);
    const stHidden = await getState(cdp);
    rec(tag, 'G15', 'Aba oculta (visibilitychange) pausa e solta comandos', stHidden.pauseOpen && (await nothingHeld()));
    await cdp.eval(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); })()`);
    await rig.cancelAll();
    await resumeByTouch();

    // e) orientação: retrato bloqueia e preserva a sessão
    const before = await getState(cdp);
    const canvasBefore = await cdp.eval(`(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return [Math.round(c.width), Math.round(c.height)]; })()`);
    await mkHold();
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.h, height: vp.w, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
    await sleep(700);
    const portrait = await cdp.eval(`(() => { const o = document.getElementById('bb-rotate-overlay'); return { visible: !!o && o.classList.contains('bb-visible') && getComputedStyle(o).display !== 'none', ow: innerWidth, oh: innerHeight }; })()`);
    const stPortrait = await getState(cdp);
    await shot(cdp, 'retrato');
    rec(tag, 'G16', 'Retrato: instrução "gire o dispositivo" visível', portrait.visible, JSON.stringify(portrait));
    rec(tag, 'G17', 'Retrato: partida pausada e comandos soltos', stPortrait.pauseOpen && (await nothingHeld()));
    await rig.cancelAll();
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
    await sleep(900);
    const land = await cdp.eval(`(() => { const o = document.getElementById('bb-rotate-overlay'); const c = document.querySelector('canvas').getBoundingClientRect(); return { visible: !!o && o.classList.contains('bb-visible'), cw: c.width, ch: c.height }; })()`);
    const stLand = await getState(cdp);
    rec(tag, 'G18', 'Paisagem restaurada: overlay some; sessão preservada (herói/HP/placar)', !land.visible && Math.abs(Math.round(land.cw) - canvasBefore[0]) <= 1 && Math.abs(Math.round(land.ch) - canvasBefore[1]) <= 1 && stLand.heroId === before.heroId && stLand.hp === before.hp && stLand.score >= before.score, `canvas ${canvasBefore.join('x')} -> ${Math.round(land.cw)}x${Math.round(land.ch)} hp ${before.hp}->${stLand.hp}`);
    await rig.refreshRect();
    await resumeByTouch();
    rec(tag, 'G19', 'Retomada após rotação: sem movimento involuntário', (await nothingHeld()) && (await heroStill()));

    // f) Game Over por toque: nada preso e botões acessíveis
    await mkHold();
    await stage(cdp, `triggerGameOverTest('R03-C4 teste mobile')`);
    await sleep(300);
    const stGO = await getState(cdp);
    rec(tag, 'G20', 'Game Over solta comandos', stGO.gameOverOpen && (await nothingHeld()));
    await rig.cancelAll();
    await shot(cdp, 'game_over');
    const goBtns = stGO.modalButtons ?? [];
    const goMin = goBtns.length ? Math.round(Math.min(...goBtns.map((b) => Math.min(b.w, b.h))) * scale * 10) / 10 : 0;
    rec(tag, 'G21', `Game Over: menor alvo ${goMin}px CSS`, goMin >= (vp.mobile ? 44 : 30), `${goBtns.length} botões`);
    const retry = goBtns.find((b) => /TENTAR/.test(b.label));
    if (retry) await rig.tap(retry.x, retry.y);
    await waitFor(cdp, `!!window.__BUGBUSTERS_STAGE01__ && !window.__BUGBUSTERS_STAGE01__.getState().gameOverOpen`, { timeoutMs: 8000, what: 'reinício após Game Over' }).catch(() => {});
    await sleep(500);
    const stRestart = await getState(cdp);
    rec(tag, 'G22', 'TENTAR NOVAMENTE por toque reinicia a fase (HP cheio, nada preso)', !stRestart.gameOverOpen && stRestart.hp === stRestart.maxHp && (await nothingHeld()), `hp=${stRestart.hp}/${stRestart.maxHp}`);

    // g) retorno ao menu pela pausa por toque
    await rig.tap(pb.cx, pb.cy);
    await sleep(250);
    const pm = (await getState(cdp)).modalButtons.find((b) => /MENU PRINCIPAL/.test(b.label));
    if (pm) await rig.tap(pm.x, pm.y);
    const menuOk = await waitForScene(cdp, 'MainMenuScene', 8000).then(() => true).catch(() => false);
    rec(tag, 'G23', 'Pausa > MENU PRINCIPAL por toque retorna ao menu', menuOk);
    await shot(cdp, 'menu_pos_pausa');
    metrics.resumeTapAttempts = resumeAttempts;
    metrics.combosTested = combos.map((c) => c.name);
  } catch (e) {
    console.log('  [diag-erro] cenas ativas:', await cdp.eval(`window.__BUGBUSTERS_GAME__.scene.getScenes(true).map(s => s.scene.key + ':' + s.sys.settings.status).join(',')`).catch((x) => 'n/d ' + x.message));
    throw e;
  } finally {
    await close();
  }
  return metrics;
}

const all = [];
// Em viewports "desktop" a suíte de toque roda com emulação de tela touch (notebook/monitor touch): --touch-large
const TOUCH_LARGE = args.includes('--touch-large');
for (const base of MOBILE_VIEWPORTS.filter((v) => ONLY.includes(v.name))) {
  const vp = TOUCH_LARGE && !base.mobile ? { ...base, mobile: true, name: base.name + '_touch' } : base;
  try {
    all.push(await runViewport(vp));
  } catch (e) {
    rec(vp.name, 'ERR', `Exceção no harness: ${e.message}`, false);
  }
}
await stopServer();
const failed = results.filter((r) => !r.pass);
console.log(`\nResumo: ${results.length - failed.length}/${results.length} OK; ${failed.length} falhas`);
for (const f of failed) console.log(`  ✘ [${f.viewport}] ${f.id} ${f.name} — ${f.detail}`);
fs.writeFileSync(path.join(DATA_DIR, `mobile_gameplay_${LABEL}.json`), JSON.stringify({ results, metrics: all }, null, 2));
process.exit(0);
