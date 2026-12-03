#!/usr/bin/env node
/**
 * R03-C4 — Partida contínua 100% por TOQUE emulado (CDP Input.dispatchTouchEvent) em viewport de celular:
 * intro (skip por toque, SEM ?skipIntro) → PRESS START → menu → identificação → Character Select → Fase 1 → chefe → vitória/Game Over.
 * MÉTODO: emulação do Chrome (touch + mobile). Não é Safari iOS nem hardware físico => MOBILE_DEVICE_VALIDATION_PENDING.
 * O "jogador" é o autoplay de estado (scripts/lib/autoplay.mjs) cujas teclas são traduzidas em toques no joystick/botões do overlay
 * (multitouch real: joystick id 1, CORRER id 2, ação id 3). Sem teleportHero/damageAllEnemies/HP.
 * Uso: node scripts/record-r03-c4-touch-session.mjs [--vp=844x390] [--hero=roberio|carlos|mark] [--no-video] [--dpad]
 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, stopServer, sleep, TouchRig, SCR_DIR, VID_DIR, DATA_DIR, waitFor, getState, stage } from './lib/r03c4.mjs';
import { waitForScene, uiState } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const [VW, VH] = String(args.vp ?? '844x390').split('x').map(Number);
const HERO = args.hero ?? 'roberio';
const VIDEO = !('no-video' in args);
const DPAD = 'dpad' in args;
const tag = `touch_session_${VW}x${VH}_${HERO}${DPAD ? '_dpad' : ''}`;
fs.mkdirSync(VID_DIR, { recursive: true });
fs.mkdirSync(SCR_DIR, { recursive: true });

const log = [];
const note = (m) => { log.push(`${new Date().toISOString()} ${m}`); console.log(m); };

const { cdp, close } = await openGame({ session: tag, query: '', viewport: [VW, VH], mobile: true, dsf: 2 });
const result = { tag, viewport: [VW, VH], hero: HERO, dpad: DPAD, method: 'emulação Chrome (CDP touch), sem dispositivo físico', steps: [] };
const step = (name, pass, detail = '') => { result.steps.push({ name, pass: Boolean(pass), detail }); note(`${pass ? '✔' : '✘'} ${name} ${detail}`); };

try {
  const rig = new TouchRig(cdp);
  if (VIDEO) await cdp.startRecording(2);
  const shot = (n) => cdp.screenshot(path.join(SCR_DIR, `${tag}_${n}.png`));

  // ---- Intro: pular por toque (sem skipIntro)
  await waitForScene(cdp, 'IntroScene', 60000);
  await sleep(2500);
  await shot('01_intro');
  await rig.refreshRect();
  await rig.tap(640, 360);
  const toTitle = await waitForScene(cdp, 'TitleScene', 8000).then(() => true).catch(() => false);
  step('Intro: toque pula a abertura e leva à Title', toTitle);
  await sleep(1500);
  await shot('02_title');
  await rig.tap(640, 450);
  step('PRESS START por toque', await waitForScene(cdp, 'MainMenuScene', 8000).then(() => true).catch(() => false));
  await sleep(1800);

  const MM = `window.__BUGBUSTERS_GAME__.scene.getScene('MainMenuScene')`;
  let st = await uiState(cdp);
  await rig.refreshRect();
  const r0 = st.rowRects[0];
  await rig.tap(r0.x + r0.width / 2, r0.y + r0.height / 2);
  await waitFor(cdp, `${MM}.page === 'start'`, { timeoutMs: 6000, what: 'identificação' });
  await sleep(900);
  const scale = rig.rect.width / 1280;
  const ii = await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); const r = i.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; })()`);
  await rig.tap(((ii.l + ii.r) / 2 - rig.rect.left) / scale, ((ii.t + ii.b) / 2 - rig.rect.top) / scale);
  await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true})); i.focus(); })()`);
  await cdp.typeText('TOUCH-PO', 60);
  await sleep(300);
  const typed = await cdp.eval(`document.querySelector('input[data-testid="player-name"]').value`);
  step('Identificação digitada (teclado virtual simulado)', typed === 'TOUCH-PO', typed);
  await shot('03_identificacao');
  st = await uiState(cdp);
  const idxConf = st.rowLabels.findIndex((l) => /CONFIRMAR/.test(l));
  const rc = st.rowRects[idxConf];
  await rig.tap(rc.x + rc.width / 2, rc.y + rc.height / 2);
  step('CONFIRMAR leva ao Character Select', await waitForScene(cdp, 'CharacterSelectScene', 8000).then(() => true).catch(() => false));
  await sleep(1800);

  // ---- Character Select: escolher herói por toque (slotZones na ordem exibida)
  const cs = await uiState(cdp);
  const wantIndex = { carlos: 0, roberio: 1, mark: 2 }[HERO];
  const z = cs.slotZones[wantIndex];
  await rig.tap(z.x, z.y, 90);
  await sleep(900);
  await shot('04_character_select');
  for (let attempt = 0; attempt < 3; attempt++) {
    const csn = await uiState(cdp);
    if (csn.phase !== 'SELECT') break;
    const cf = csn.buttons.confirm;
    note(`confirmar tentativa ${attempt + 1}: rect=${JSON.stringify(cf)} fase=${csn.phase}`);
    await rig.tap(cf.x + cf.width / 2, cf.y + cf.height / 2, 110);
    await sleep(1200);
  }
  const inStage = await waitFor(cdp, `!!window.__BUGBUSTERS_STAGE01__`, { timeoutMs: 30000, what: 'Fase 1' }).then(() => true).catch(() => false);
  step('Character Select → Fase 1 por toque', inStage);
  if (!inStage) { await shot('99_debug_cs'); note(JSON.stringify(await uiState(cdp)).slice(0, 1500)); }
  await sleep(2500);
  const s0 = await getState(cdp);
  step(`Herói em jogo = ${HERO}`, s0.heroId === HERO, s0.heroId);

  if (DPAD) await stage(cdp, `setSettingForTest('touchMoveType','dpad')`);
  await sleep(300);
  const geo = await stage(cdp, 'getTouchPad()');
  step('Controles virtuais visíveis', geo.visible, geo.moveType);
  await shot('05_gameplay_inicio');

  // ---- Tradutor teclas -> toques (multitouch real)
  const keys = new Set();
  let moveActive = false;
  let runActive = false;
  const btn = (name) => geo.buttons.find((b) => b.id === name);
  const R = geo.moveRadius;
  const mc = geo.moveCenter;
  const applyMove = async () => {
    const dx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const dy = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    const run = keys.has('ShiftLeft');
    if (dx !== 0 || dy !== 0) {
      const n = Math.hypot(dx, dy);
      const tx = mc.x + (dx / n) * R * 0.92;
      const ty = mc.y + (dy / n) * R * 0.92;
      if (!moveActive) { await rig.down(1, mc.x, mc.y); moveActive = true; }
      await rig.move(1, tx, ty);
    } else if (moveActive) { await rig.up(1); moveActive = false; }
    if (run && !runActive) { const b = btn('RUN'); await rig.down(2, b.cx, b.cy); runActive = true; }
    else if (!run && runActive) { await rig.up(2); runActive = false; }
  };
  const proxy = {
    eval: (e) => cdp.eval(e),
    // setMoveKeys() chama as 5 teclas em sequência e termina em ShiftLeft: aplica os toques uma vez por tick.
    async keyDown(k) { keys.add(k); if (k === 'ShiftLeft') await applyMove(); },
    async keyUp(k) { keys.delete(k); if (k === 'ShiftLeft') await applyMove(); },
    async tap(code, ms = 70) {
      const id = { Space: 'JUMP', KeyX: 'SPECIAL', KeyZ: 'ATTACK', Enter: null }[code];
      if (!id) return;
      const b = btn(id);
      await rig.down(3, b.cx, b.cy);
      await sleep(ms);
      await rig.up(3);
    },
    async releaseAll() {
      keys.clear();
      if (moveActive) { await rig.up(1); moveActive = false; }
      if (runActive) { await rig.up(2); runActive = false; }
    }
  };

  let shots = 0;
  const seen = new Set();
  const play = await autoplayStage01(proxy, {
    maxPlayMs: 330_000,
    onTick: async (s) => {
      for (const npc of ['joao', 'renata']) {
        const lc = s.npcLifecycle?.[npc];
        const k = `${npc}:${lc}`;
        if ((lc === 'PRESENTING' || lc === 'ACTIVE') && !seen.has(k)) {
          seen.add(k);
          await sleep(1500);
          await shot(`08_dialogo_${npc}_${lc}`);
        }
      }
      if (!seen.has(s.progressionState) && shots < 12) {
        seen.add(s.progressionState);
        shots++;
        await shot(`06_${String(shots).padStart(2, '0')}_${s.progressionState}`);
      }
    }
  });
  await proxy.releaseAll();
  const end = await getState(cdp);
  result.play = play;
  result.end = { prog: end.progressionState, hp: end.hp, victory: end.victoryOpen, gameOver: end.gameOverOpen, bossDefeated: end.bossDefeated, held: (await stage(cdp, 'getTouchPad()')).held };
  step('Sem comandos presos ao final', result.end.held.length === 0, result.end.held.join(','));
  step(`Desfecho: ${end.victoryOpen ? 'VITÓRIA' : end.gameOverOpen ? 'GAME OVER' : 'TEMPO'}`, true, `${end.progressionState} hp=${end.hp} boss=${end.bossDefeated}`);
  await sleep(1500);
  await shot('07_desfecho');
  if (VIDEO) {
    result.video = await cdp.stopRecording(path.join(VID_DIR, `${tag}.mp4`), 24);
  }
} catch (e) {
  result.error = String(e);
  step('Execução sem exceção', false, String(e));
} finally {
  result.consoleErrors = cdp.consoleErrors ?? [];
  fs.writeFileSync(path.join(DATA_DIR, `${tag}.json`), JSON.stringify({ ...result, log }, null, 2));
  await close();
  await stopServer();
}
process.exit(0);
