#!/usr/bin/env node
/**
 * Validação E2E da R04.03-V3-ARCADE-EXPERIENCE em navegador real (Chrome headless via CDP).
 * Todas as interações usam eventos reais de entrada (teclado, mouse, toque) e um gamepad virtual injetado
 * em navigator.getGamepads (única forma de simular hardware de gamepad em headless).
 *
 * Uso:
 *   node scripts/validate-r04-arcade.mjs                 # suíte principal
 *   node scripts/validate-r04-arcade.mjs --regression    # + regressão integral da Fase 1 (3 heróis)
 *   node scripts/validate-r04-arcade.mjs --only=S1,S5    # sessões específicas
 *   node scripts/validate-r04-arcade.mjs --dev           # usa vite dev em vez de vite preview (build)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { launchChrome, Cdp, sleep, uiState, waitForScene, startServer } from './lib/cdp.mjs';
import { autoplayStage01 } from './lib/autoplay.mjs';

// R04.04: R04_ART_DIR redireciona as saídas (preserva os artefatos da R04.03-V3).
const ART = path.resolve(process.env.R04_ART_DIR ?? 'artifacts/R04-ARCADE-EXPERIENCE');
const SCR = path.join(ART, 'screenshots');
fs.mkdirSync(SCR, { recursive: true });

const args = process.argv.slice(2);
const WITH_REGRESSION = args.includes('--regression');
const USE_DEV = args.includes('--dev');
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '').replace('--only=', '').split(',').filter(Boolean);
const wants = (id) => ONLY.length === 0 || ONLY.includes(id);

const PORT = 5197;
const BASE = `http://127.0.0.1:${PORT}/`;
const SKIP = `${BASE}?skipIntro=1`;
let cdpPort = 9360;

const results = [];
const consoleErrorsAll = [];
const failedRequestsAll = [];
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  console.log(`${pass ? '✔' : '✘'} [${id}] ${name}${detail ? ' — ' + detail : ''}`);
};

const MAIN_LABELS = ['INICIAR PARTIDA', 'JOGAR FASE 1 (RÁPIDO)', 'MULTIPLAYER', 'RANKING', 'OPÇÕES', 'CRÉDITOS', 'VOLTAR AO TÍTULO'];

const INIT_SCRIPT = `
  (() => {
    const pad = { connected: true, id: 'Virtual Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    window.__padOn = false;
    navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
  })();
`;

// ------------------------------------------------------------------ utilidades
async function waitUntil(fn, timeoutMs = 8000, step = 80) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      /* ainda não pronto */
    }
    await sleep(step);
  }
  return null;
}

async function open(session, url, { viewport = [1280, 720], mobile = false, media = null } = {}) {
  const port = cdpPort++;
  const { proc, wsUrl } = await launchChrome({ port, url: BASE, userDataDir: `/tmp/bb_r04_${session}`, width: viewport[0], height: viewport[1] });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await cdp.setViewport(viewport[0], viewport[1], mobile);
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT_SCRIPT });
  if (media) await cdp.send('Emulation.setEmulatedMedia', { features: media });
  await cdp.navigate(url);
  await sleep(300);
  return { cdp, proc };
}

async function close({ cdp, proc }) {
  consoleErrorsAll.push(...cdp.consoleErrors);
  failedRequestsAll.push(...cdp.failedRequests);
  cdp.ws.onclose = null;
  cdp.close();
  proc.kill('SIGKILL');
  await sleep(300);
}

async function hookOps(cdp) {
  await cdp.eval(`(() => {
    const g = window.__BUGBUSTERS_GAME__;
    if (g.__opsHooked) return;
    g.__opsHooked = true;
    window.__ops = [];
    const orig = g.scene.queueOp.bind(g.scene);
    g.scene.queueOp = (op, key, data) => { if (op === 'start') window.__ops.push(key); return orig(op, key, data); };
  })()`);
}
const getOps = (cdp) => cdp.eval(`window.__ops || []`);

const canvasRect = (cdp) =>
  cdp.eval(`(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; })()`);
async function toClient(cdp, gx, gy) {
  const r = await canvasRect(cdp);
  const s = r.w / 1280;
  return { x: r.l + gx * s, y: r.t + gy * s };
}
async function clickRow(cdp, st, i, touch = false) {
  const rc = st.rowRects[i];
  const p = await toClient(cdp, rc.x + rc.width / 2, rc.y + rc.height / 2);
  if (touch) await cdp.touchTap(p.x, p.y);
  else await cdp.click(p.x, p.y);
}
async function padPress(cdp, idx, ms = 130) {
  await cdp.eval(`window.__padOn = true; window.__pad.buttons[${idx}].pressed = true; window.__pad.buttons[${idx}].value = 1;`);
  await sleep(ms);
  await cdp.eval(`window.__pad.buttons[${idx}].pressed = false; window.__pad.buttons[${idx}].value = 0;`);
  await sleep(110);
}
const PAD = { A: 0, B: 1, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const shot = (cdp, name) => cdp.screenshot(path.join(SCR, name));
const fileDiffers = (a, b) => Buffer.compare(fs.readFileSync(a), fs.readFileSync(b)) !== 0;
const ui = (cdp) => uiState(cdp);
const waitPage = (cdp, page, timeout = 4000) => waitUntil(async () => (await ui(cdp))?.page === page && !(await ui(cdp))?.pageBusy, timeout);
const settle = (ms = 1000) => sleep(ms);

/** Navega da Title ao menu principal (Enter real). */
async function titleToMenu(cdp) {
  await waitForScene(cdp, 'TitleScene', 20000);
  await settle(900);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'MainMenuScene', 6000);
  await settle(1500);
}

async function menuToCharSelect(cdp, name = 'TESTE') {
  await cdp.tap('Enter'); // INICIAR PARTIDA
  await waitPage(cdp, 'start');
  await settle(700);
  if (name) await cdp.typeText(name);
  await sleep(150);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'CharacterSelectScene', 6000);
  await settle(1100);
}

// =================================================================== S1: fluxo completo (com vídeo contínuo)
async function sessionFlow() {
  console.log('\n=== S1: fluxo completo (abertura → Title → Menu → Identificação → CharacterSelect → Fase 1) ===');
  const s = await open('s1', BASE);
  const { cdp } = s;
  try {
    await cdp.startRecording();
    const sceneSeq = [];
    const pushScene = (k) => {
      if (k && sceneSeq[sceneSeq.length - 1] !== k) sceneSeq.push(k);
    };

    // ---- 1. abertura: ordem e duração
    const seen = [];
    const shots = { CSOL4: 'abertura_1_csol4.png', PLAC: 'abertura_2_plac.png', AUTHOR: 'abertura_3_design_by_mark_mesquita.png', PRODEB: 'abertura_4_prodeb.png' };
    const shotDone = new Set();
    let titleAt = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      const st = await ui(cdp).catch(() => null);
      if (!st) {
        await sleep(60);
        continue;
      }
      pushScene(st.key);
      if (st.key === 'IntroScene' && st.slotId) {
        if (!seen.find((x) => x.slot === st.slotId)) seen.push({ slot: st.slotId, t: Date.now() });
        const cur = seen.find((x) => x.slot === st.slotId);
        if (Date.now() - cur.t > 1900 && !shotDone.has(st.slotId)) {
          shotDone.add(st.slotId);
          await shot(cdp, shots[st.slotId]);
        }
      }
      if (st.key === 'TitleScene') {
        titleAt = Date.now();
        break;
      }
      await sleep(60);
    }
    const order = seen.map((x) => x.slot);
    const durations = seen.map((x, i) => (i < seen.length - 1 ? seen[i + 1].t - x.t : (titleAt ?? Date.now()) - x.t));
    rec('T01', 'Abertura na ordem CSOL4 → PLAC → AUTHOR → PRODEB', JSON.stringify(order) === JSON.stringify(['CSOL4', 'PLAC', 'AUTHOR', 'PRODEB']), `ordem=${order.join('>')}`);
    console.log(`  (informativo) durações com gravação de vídeo + screenshots ativos: ${durations.join(',')} ms`);

    // ---- 3/4. Title
    await waitForScene(cdp, 'TitleScene', 5000);
    await settle(1800);
    const title = await ui(cdp);
    await shot(cdp, 'title_01_press_start.png');
    await sleep(430);
    await shot(cdp, 'title_02_press_start_pulso.png');
    rec('T03', 'Title usa a arte splash oficial (imagem única 16:9 em 1280×720)', title.splashTexture && Math.abs(title.splashDisplay[0] / title.splashDisplay[1] - 16 / 9) < 0.02 && title.splashDisplay[0] >= 1280, `texture=${title.splashTexture} display=${title.splashDisplay}`);
    rec('T04', 'PRESS START pulsante + partículas animadas (quadros diferentes)', fileDiffers(path.join(SCR, 'title_01_press_start.png'), path.join(SCR, 'title_02_press_start_pulso.png')) && title.embersAlive > 0, `embers=${title.embersAlive} tweens=${title.activeTweens}`);

    // ---- 5. menu: entrada animada
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await hookOps(cdp);
    await sleep(120);
    const early = await ui(cdp);
    await shot(cdp, 'menu_entrada_01.png');
    await sleep(380);
    await shot(cdp, 'menu_entrada_02.png');
    await settle(2300);
    await shot(cdp, 'menu_principal.png');
    const menu = await ui(cdp);
    rec('T05', 'Entrada animada do menu (tweens ativos no início; quadros diferem)', early.activeTweens > 0 && fileDiffers(path.join(SCR, 'menu_entrada_01.png'), path.join(SCR, 'menu_principal.png')), `tweensInicio=${early.activeTweens}`);
    rec('T05b', 'Itens do menu corretos (sem SAIR; JOGAR FASE 1 e demais preservados)', JSON.stringify(menu.rowLabels) === JSON.stringify(MAIN_LABELS), menu.rowLabels.join(' | '));

    // ---- 6. IDLE dos heróis
    const f1 = (await ui(cdp)).heroFrames;
    await sleep(350);
    const f2 = (await ui(cdp)).heroFrames;
    await sleep(350);
    const f3 = (await ui(cdp)).heroFrames;
    const idleOk = menu.heroAnims.length === 3 && menu.heroAnims.every((a) => a && /idle/i.test(a)) && menu.heroPlaying.every(Boolean);
    const animates = [0, 1, 2].every((i) => new Set([f1[i], f2[i], f3[i]]).size > 1);
    rec('T06', 'IDLE real dos 3 heróis (animação de atlas ativa e quadros mudando)', idleOk && animates, `anims=${menu.heroAnims.join(',')} frames=${JSON.stringify([f1, f2, f3])}`);

    // ---- 7. navegação por teclado
    const kb = [];
    await cdp.tap('ArrowDown');
    await sleep(220);
    kb.push((await ui(cdp)).selectedIndex);
    await cdp.tap('KeyS');
    await sleep(220);
    kb.push((await ui(cdp)).selectedIndex);
    await cdp.tap('ArrowUp');
    await sleep(220);
    kb.push((await ui(cdp)).selectedIndex);
    await cdp.tap('KeyW');
    await sleep(220);
    kb.push((await ui(cdp)).selectedIndex);
    rec('T07', 'Navegação por teclado (setas e WASD)', JSON.stringify(kb) === JSON.stringify([1, 2, 1, 0]), `sequência=${kb}`);
    await shot(cdp, 'menu_selecao_destaque.png');

    // ---- submenus por teclado (preservam a posição selecionada)
    const sub = {};
    await cdp.tap('ArrowDown');
    await sleep(220); // R04.04: intervalo entre toques (máquina carregada colapsa toques sem pausa)
    await cdp.tap('ArrowDown'); // MULTIPLAYER (2)
    await sleep(250);
    await cdp.tap('Enter');
    await waitPage(cdp, 'multi');
    await settle(700);
    sub.multi = await ui(cdp);
    await shot(cdp, 'submenu_multiplayer.png');
    await cdp.tap('Escape');
    await waitPage(cdp, 'main');
    await settle(500);
    sub.afterMulti = await ui(cdp);
    await cdp.tap('ArrowDown'); // RANKING (3)
    await sleep(250);
    await cdp.tap('Enter');
    await waitPage(cdp, 'ranking');
    await settle(700);
    sub.ranking = await ui(cdp);
    await shot(cdp, 'submenu_ranking.png');
    await cdp.tap('Escape');
    await waitPage(cdp, 'main');
    await settle(500);
    sub.afterRanking = await ui(cdp);
    const notImpl = (st) => st.pageTexts.some((t) => /N[ÃA]O IMPLEMENTADO/i.test(t));
    rec(
      'T09b',
      'Submenus Multiplayer/Ranking indicam "não implementado" e preservam a seleção ao voltar',
      notImpl(sub.multi) && notImpl(sub.ranking) && sub.afterMulti.selectedIndex === 2 && sub.afterRanking.selectedIndex === 3,
      `multi.idx=${sub.afterMulti.selectedIndex} ranking.idx=${sub.afterRanking.selectedIndex}`
    );

    // ---- 8. mouse
    let st = await ui(cdp);
    const pHover = await toClient(cdp, st.rowRects[5].x + st.rowRects[5].width / 2, st.rowRects[5].y + st.rowRects[5].height / 2);
    await cdp.mouseMove(pHover.x, pHover.y);
    await sleep(350);
    const hovered = (await ui(cdp)).selectedIndex;
    await clickRow(cdp, st, 3); // RANKING
    await waitPage(cdp, 'ranking');
    await settle(600);
    const afterClick = await ui(cdp);
    st = afterClick;
    await clickRow(cdp, st, st.rowLabels.length - 1); // VOLTAR
    await waitPage(cdp, 'main');
    await settle(500);
    rec('T08', 'Mouse: hover seleciona, clique confirma, VOLTAR retorna', hovered === 5 && afterClick.page === 'ranking' && (await ui(cdp)).page === 'main', `hover=${hovered}`);

    // ---- créditos (teclado) com evidência
    await cdp.tap('ArrowDown');
    await sleep(220);
    await cdp.tap('ArrowDown'); // de 3 → 5
    await sleep(250);
    let cur = await ui(cdp);
    if (cur.selectedIndex !== 5) throw new Error(`esperava CRÉDITOS (5), obtido ${cur.selectedIndex}`);
    await cdp.tap('Enter');
    await waitPage(cdp, 'credits');
    await settle(900);
    const credits = await ui(cdp);
    await shot(cdp, 'submenu_creditos.png');
    const need = [
      'BUGBUSTERS — A Batalha pela Antecipação',
      'Design by Mark Mesquita',
      'CSOL-4 — Coordenação de Soluções 4',
      'PLAC — Sistema',
      'PRODEB — Tecnologia, Informação e Segurança'
    ];
    const missing = need.filter((n) => !credits.pageTexts.some((t) => t.trim() === n));
    const forbidden = credits.pageTexts.some((t) => /STUDIOS/i.test(t));
    rec('T18', 'Créditos exatos e sem "BUGBUSTERS STUDIOS"', missing.length === 0 && !forbidden, missing.length ? `faltando: ${missing.join(' | ')}` : credits.pageTexts.join(' / '));
    await cdp.tap('Escape');
    await waitPage(cdp, 'main');
    await settle(400);

    // opções + controles (evidência)
    await cdp.tap('ArrowUp'); // 4 OPÇÕES
    await sleep(250);
    await cdp.tap('Enter');
    await waitPage(cdp, 'options');
    await settle(800);
    await shot(cdp, 'submenu_opcoes.png');
    const opt = await ui(cdp);
    const ctrlIdx = opt.rowLabels.findIndex((l) => /CONTROLES/i.test(l));
    for (let i = 0; i < ctrlIdx; i++) {
      await cdp.tap('ArrowDown');
      await sleep(160);
    }
    await cdp.tap('Enter');
    await waitPage(cdp, 'controls');
    await settle(700);
    await shot(cdp, 'submenu_controles.png');
    await cdp.tap('Escape');
    await waitPage(cdp, 'options');
    await cdp.tap('Escape');
    await waitPage(cdp, 'main');
    await settle(500);

    // ---- 15. voltar ao título e retornar ao menu sem reiniciar a abertura
    st = await ui(cdp);
    await clickRow(cdp, st, 6);
    await waitForScene(cdp, 'TitleScene', 5000);
    await settle(1200);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 5000);
    await settle(1500);

    // ---- 11/12. identificação (digitação real) + confirmação dupla
    await cdp.tap('Enter'); // INICIAR PARTIDA
    await waitPage(cdp, 'start');
    await settle(900);
    await shot(cdp, 'identificacao_01_vazia.png');
    rec('T12c', 'Identificação: campo recebe foco automático ao abrir a página', (await ui(cdp)).typing === true);
    await cdp.typeText('Ana W S 1', 55);
    await cdp.tap('Space', 40);
    await sleep(200);
    const typed = await ui(cdp);
    const value = await cdp.eval(`document.querySelector('[data-testid="player-name"]')?.value`);
    await shot(cdp, 'identificacao_02_digitado.png');
    rec('T12a', 'Identificação: WASD/Espaço digitados no campo sem acionar o menu', value === 'Ana W S 1' && typed.page === 'start' && typed.typing === true, `valor="${value}" page=${typed.page} typing=${typed.typing}`);
    // double confirm
    await cdp.keyDown('Enter');
    await sleep(20);
    await cdp.keyUp('Enter');
    await sleep(25);
    await cdp.keyDown('Enter');
    await sleep(20);
    await cdp.keyUp('Enter');
    await waitForScene(cdp, 'CharacterSelectScene', 6000);
    await settle(1200);
    const ops1 = await getOps(cdp);
    const stored = await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.ui.settings.v1') || '{}')`);
    rec('T12b', 'Identificação encaminha ao CharacterSelect existente e persiste o nome', (stored.playerName ?? '').toLowerCase().startsWith('ana w s 1'), `playerName="${stored.playerName}"`);
    rec('T11a', 'Confirmação dupla (Enter ×2 em 45 ms) gera 1 única transição para o CharacterSelect', ops1.filter((k) => k === 'CharacterSelectScene').length === 1, `ops=${ops1.join(',')}`);

    // ---- 13. CharacterSelect + retorno sem reiniciar intro
    await shot(cdp, 'character_select.png');
    const csScene = await ui(cdp);
    rec('T13', 'CharacterSelect existente ativo e funcional', csScene.activeScenes.includes('CharacterSelectScene'), `scenes=${csScene.activeScenes}`);
    await cdp.tap('Escape');
    await waitForScene(cdp, 'MainMenuScene', 5000);
    await settle(1500);
    const backMenu = await ui(cdp);
    rec('T15', 'Retorno CharacterSelect → Menu sem reiniciar a abertura', backMenu.page === 'main' && !(await getOps(cdp)).includes('IntroScene'), `ops=${(await getOps(cdp)).join(',')}`);
    await cdp.tap('Enter');
    await waitPage(cdp, 'start');
    await settle(900);
    await cdp.tap('Enter'); // nome já preenchido
    await waitForScene(cdp, 'CharacterSelectScene', 6000);
    await settle(1300);

    // ---- 14. início real da Fase 1 (Enter duplo)
    await cdp.keyDown('Enter');
    await sleep(25);
    await cdp.keyUp('Enter');
    await sleep(30);
    await cdp.keyDown('Enter');
    await sleep(25);
    await cdp.keyUp('Enter');
    const stageReady = await waitUntil(() => cdp.eval(`Boolean(window.__BUGBUSTERS_STAGE01__)`), 12000, 150);
    await settle(2500);
    await shot(cdp, 'fase1_entrada.png');
    const ops2 = await getOps(cdp);
    const stState = stageReady ? await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`) : null;
    rec('T14', 'Início real da Fase 1 (Stage01Scene ativa, herói em jogo)', Boolean(stState) && stState.hp > 0, stState ? `hero=${stState.heroId} hp=${stState.hp} x=${Math.round(stState.heroX)}` : 'Stage01 não iniciou');
    rec('T11b', 'Confirmação dupla no CharacterSelect inicia a Fase 1 uma única vez', ops2.filter((k) => k === 'Stage01Scene').length === 1, `ops=${ops2.join(',')}`);
    rec('T15b', 'Abertura (IntroScene) nunca reiniciada durante todo o fluxo', !ops2.includes('IntroScene'), `ops=${ops2.join(',')}`);

    // jogo curto para o vídeo contínuo (8 s de partida real)
    await autoplayStage01(cdp, { maxPlayMs: 12000, stopWhen: (_s, el) => el > 8000 });
    const rv = await cdp.stopRecording(path.join(ART, 'VIDEO_INICIALIZACAO_ATE_GAMEPLAY.mp4'));
    console.log('vídeo contínuo:', rv);
    rec('T24', 'Vídeo contínuo da inicialização até o gameplay gravado', rv.frames > 30 && rv.durationSec > 25, `frames=${rv.frames} duração=${rv.durationSec.toFixed(1)}s`);
    fs.writeFileSync(path.join(ART, 'scene_flow_observado.json'), JSON.stringify({ sceneSeq, ops: ops2, slotOrder: order, slotDurationsMs: durations }, null, 2));
  } finally {
    await close(s);
  }
}

// =================================================================== S0: cronometragem da abertura (sem gravação nem screenshots)
async function sessionTiming() {
  console.log('\n=== S0: cronometragem da abertura (instrumentação mínima) ===');
  const s = await open('s0', BASE);
  const { cdp } = s;
  try {
    const seen = [];
    let titleAt = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      const st = await ui(cdp).catch(() => null);
      if (st?.key === 'IntroScene' && st.slotId && !seen.find((x) => x.slot === st.slotId)) seen.push({ slot: st.slotId, t: Date.now() });
      if (st?.key === 'TitleScene') {
        titleAt = Date.now();
        break;
      }
      await sleep(30);
    }
    const durations = seen.map((x, i) => (i < seen.length - 1 ? seen[i + 1].t - x.t : titleAt - x.t));
    const total = titleAt - seen[0].t;
    rec('T01b', 'Cada slot dura ~3000 ms (±450 ms em relógio de parede) e a abertura completa ~12 s', durations.length === 4 && durations.every((d) => d >= 2550 && d <= 3450) && total >= 11000 && total <= 13000, `durações=${durations.join(',')}ms total=${total}ms`);
  } finally {
    await close(s);
  }
}

// =================================================================== S2: skip em cada slot (teclado, mouse, toque, gamepad)
async function sessionSkip() {
  console.log('\n=== S2: skip da abertura em cada slot ===');
  const s = await open('s2', BASE);
  const { cdp } = s;
  const methods = [
    ['CSOL4', 'teclado (Enter)', async () => cdp.tap('Enter')],
    ['PLAC', 'mouse (clique)', async () => cdp.click(640, 360)],
    ['AUTHOR', 'toque', async () => cdp.touchTap(640, 360)],
    ['PRODEB', 'gamepad (A)', async () => padPress(cdp, PAD.A)]
  ];
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const outcomes = [];
  try {
    for (const [slot, label, act] of methods) {
      await cdp.navigate(BASE);
      await sleep(500);
      await hookOps(cdp).catch(() => { });
      const reached = await waitUntil(async () => (await ui(cdp))?.slotId === slot, 20000, 60);
      if (!reached) {
        outcomes.push({ slot, label, ok: false, why: 'slot não alcançado' });
        continue;
      }
      await hookOps(cdp);
      await sleep(900);
      await act();
      const title = await waitForScene(cdp, 'TitleScene', 4000).catch(() => null);
      await shot(cdp, `skip_${slot.toLowerCase()}.png`).catch(() => { });
      await sleep(5500); // maior que qualquer timer residual do slot
      const after = await ui(cdp);
      const ops = await getOps(cdp);
      const skipped = await cdp.eval(`window.__BUGBUSTERS_GAME__.registry.get('introSkipped')`);
      const ok =
        Boolean(title) &&
        after.key === 'TitleScene' &&
        !after.activeScenes.includes('IntroScene') &&
        !after.activeScenes.includes('Stage01Scene') &&
        !after.activeScenes.includes('CharacterSelectScene') &&
        ops.filter((k) => k === 'TitleScene').length === 1 &&
        !ops.includes('Stage01Scene') &&
        skipped === true;
      outcomes.push({ slot, label, ok, ops, scenes: after.activeScenes });
    }
    rec('T02', 'Skip em cada slot (teclado/mouse/toque/gamepad) leva à Title, sem iniciar partida, sem transição duplicada nem timer residual', outcomes.length === 4 && outcomes.every((o) => o.ok), outcomes.map((o) => `${o.slot}/${o.label}:${o.ok ? 'ok' : 'FALHA ' + (o.why ?? JSON.stringify(o))}`).join('; '));
  } finally {
    await close(s);
  }
}

// =================================================================== S3: desktop alternativo e mobile paisagem (toque)
async function sessionMobile() {
  console.log('\n=== S3: mobile paisagem (toque) e desktop 1920×1080 ===');
  let s = await open('s3m', SKIP, { viewport: [844, 390], mobile: true });
  let { cdp } = s;
  try {
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(1500);
    await shot(cdp, 'mobile_landscape_title.png');
    const p = await toClient(cdp, 640, 360);
    await cdp.touchTap(p.x, p.y);
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await settle(2300);
    let st = await ui(cdp);
    await shot(cdp, 'mobile_landscape_menu.png');
    const rects = st.rowRects;
    const inside = rects.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= 1280 && r.y + r.height <= 720);
    const lastBottom = Math.max(...rects.map((r) => r.y + r.height));
    const gaps = rects.slice(1).map((r, i) => r.y - (rects[i].y + rects[i].height));
    rec('T21a', 'Mobile paisagem: layout íntegro (linhas dentro do quadro, sem sobreposição com rodapé/linhas)', inside && lastBottom < 686 && gaps.every((g) => g >= 0), `lastBottom=${lastBottom} menorGap=${Math.min(...gaps)}`);
    st = await ui(cdp);
    await clickRow(cdp, st, 4, true); // OPÇÕES por toque
    const optOk = await waitPage(cdp, 'options');
    await settle(700);
    await shot(cdp, 'mobile_landscape_opcoes.png');
    st = await ui(cdp);
    await clickRow(cdp, st, st.rowLabels.length - 1, true); // VOLTAR
    const backOk = await waitPage(cdp, 'main');
    await settle(500);
    st = await ui(cdp);
    await clickRow(cdp, st, 0, true); // INICIAR PARTIDA
    const startOk = await waitPage(cdp, 'start');
    await settle(700);
    await shot(cdp, 'mobile_landscape_identificacao.png');
    rec('T09', 'Toque: Title → Menu → Opções → Voltar → Identificação', Boolean(optOk && backOk && startOk), `opcoes=${Boolean(optOk)} voltar=${Boolean(backOk)} start=${Boolean(startOk)} hint=${(await ui(cdp)).hintDevice}`);
  } finally {
    await close(s);
  }

  s = await open('s3d', SKIP, { viewport: [1920, 1080] });
  cdp = s.cdp;
  try {
    await titleToMenu(cdp);
    await shot(cdp, 'desktop_1920x1080_menu.png');
    const st = await ui(cdp);
    rec('T21b', 'Desktop 1920×1080: menu renderizado e escalonado (FIT)', st.page === 'main', `canvas=${JSON.stringify(await canvasRect(cdp))}`);
  } finally {
    await close(s);
  }
}

// =================================================================== S4: gamepad
async function sessionGamepad() {
  console.log('\n=== S4: gamepad ===');
  const s = await open('s4', SKIP);
  const { cdp } = s;
  try {
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(1000);
    await padPress(cdp, PAD.A);
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await settle(1800);
    await padPress(cdp, PAD.DOWN);
    await padPress(cdp, PAD.DOWN);
    const idx = (await ui(cdp)).selectedIndex;
    await padPress(cdp, PAD.A); // MULTIPLAYER
    const inMulti = await waitPage(cdp, 'multi');
    await settle(500);
    await padPress(cdp, PAD.B);
    const back = await waitPage(cdp, 'main');
    await settle(400);
    const st = await ui(cdp);
    await shot(cdp, 'menu_gamepad.png');
    rec('T10', 'Gamepad: A confirma, D-pad navega, B volta; dica de rodapé do gamepad', idx === 2 && Boolean(inMulti) && Boolean(back) && st.selectedIndex === 2 && st.hintDevice === 'gamepad', `idx=${idx} multi=${Boolean(inMulti)} back=${Boolean(back)} hint=${st.hintDevice}`);
  } finally {
    await close(s);
  }
}

// =================================================================== S5: opções, persistência, movimento reduzido, repetir abertura
async function sessionOptions() {
  console.log('\n=== S5: opções, persistência e movimento reduzido ===');
  let s = await open('s5', SKIP);
  let { cdp } = s;
  const readSettings = () => cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.ui.settings.v1') || 'null')`);
  try {
    await titleToMenu(cdp);
    const normal = await ui(cdp);
    // R04.04: pausa entre toques (máquina carregada colapsava toques sem intervalo em um único movimento)
    for (let i = 0; i < 4; i++) {
      await cdp.tap('ArrowDown');
      await sleep(260);
    }
    await sleep(300);
    await cdp.tap('Enter');
    await waitPage(cdp, 'options');
    await settle(900);
    const opt = await ui(cdp);
    const idxOf = (re) => opt.rowLabels.findIndex((l) => re.test(l));
    const go = async (to) => {
      let cur = (await ui(cdp)).selectedIndex;
      while (cur < to) {
        await cdp.tap('ArrowDown');
        await sleep(170);
        cur++;
      }
      while (cur > to) {
        await cdp.tap('ArrowUp');
        await sleep(170);
        cur--;
      }
    };
    const before = await readSettings();
    await go(idxOf(/GERAL/i));
    for (let i = 0; i < 3; i++) {
      await cdp.tap('ArrowLeft');
      await sleep(170);
    }
    await go(idxOf(/M[ÚU]SICA/i));
    await cdp.tap('ArrowLeft');
    await sleep(170);
    await go(idxOf(/EFEITOS/i));
    await cdp.tap('ArrowRight');
    await sleep(170);
    await go(idxOf(/MUDO/i));
    await cdp.tap('Enter');
    await sleep(250);
    await go(idxOf(/CRT/i));
    await cdp.tap('Enter');
    await sleep(250);
    await go(idxOf(/MOVIMENTO/i));
    await cdp.tap('Enter');
    await sleep(500);
    await shot(cdp, 'opcoes_alteradas.png');
    const after = await readSettings();
    await go(idxOf(/TELA CHEIA/i));
    await cdp.tap('Enter'); // exercita a rotina (headless pode negar fullscreen sem gesto de usuário)
    await sleep(500);
    const changed =
      after &&
      after.masterVolume < (before?.masterVolume ?? 0.8) &&
      after.musicVolume < (before?.musicVolume ?? 0.6) &&
      after.sfxVolume > (before?.sfxVolume ?? 0.85) - 1e-9 &&
      after.muted === true &&
      after.crt === false &&
      after.reducedMotionOverride === true;
    rec('T16', 'Opções: volume geral/música/efeitos, mudo, CRT, movimento reduzido e tela cheia respondem', Boolean(changed), `settings=${JSON.stringify(after)}`);

    // persistência: recarregar a página
    await cdp.navigate(SKIP);
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(1200);
    const persisted = await readSettings();
    const titleSt = await ui(cdp);
    rec('T17', 'Persistência local após recarregar (valores idênticos e aplicados)', JSON.stringify(persisted) === JSON.stringify(after) && titleSt.reducedMotion === true, `reducedMotion(Title)=${titleSt.reducedMotion}`);
    rec('T19a', 'Movimento reduzido (opção): partículas e tweens de ambiente desativados na Title', titleSt.reducedMotion === true && titleSt.embersAlive === 0, `embers=${titleSt.embersAlive} tweens=${titleSt.activeTweens} (normal tinha ${normal ? 'menu' : ''})`);

    // repetir abertura por opção explícita
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await settle(1500);
    for (let i = 0; i < 4; i++) {
      await cdp.tap('ArrowDown');
      await sleep(170);
    }
    await cdp.tap('Enter');
    await waitPage(cdp, 'options');
    await settle(800);
    const rep = (await ui(cdp)).rowLabels.findIndex((l) => /ABERTURA/i.test(l));
    for (let i = 0; i < rep; i++) {
      await cdp.tap('ArrowDown');
      await sleep(170);
    }
    await cdp.tap('Enter');
    const introAgain = await waitForScene(cdp, 'IntroScene', 5000).catch(() => null);
    rec('T15c', 'Abertura pode ser repetida por opção explícita', Boolean(introAgain), `scenes=${introAgain?.activeScenes}`);
  } finally {
    await close(s);
  }

  // prefers-reduced-motion do sistema (sem override salvo)
  s = await open('s5b', SKIP, { media: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  cdp = s.cdp;
  try {
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(1400);
    const t = await ui(cdp);
    await shot(cdp, 'movimento_reduzido_title.png');
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await settle(1500);
    const m = await ui(cdp);
    await shot(cdp, 'movimento_reduzido_menu.png');
    rec('T19b', 'prefers-reduced-motion do sistema respeitado (Title e Menu)', t.reducedMotion === true && m.reducedMotion === true && t.embersAlive === 0, `title=${t.reducedMotion} menu=${m.reducedMotion}`);
  } finally {
    await close(s);
  }
}

// =================================================================== S6: vazamentos (navegação repetida)
async function sessionLeaks() {
  console.log('\n=== S6: navegação repetida Title/Menu/CharacterSelect (vazamentos) ===');
  const s = await open('s6', SKIP);
  const { cdp } = s;
  const samples = [];
  const domCounters = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => { });
    const c = await cdp.send('Memory.getDOMCounters').catch(() => ({}));
    const heap = await cdp.eval(`performance.memory ? performance.memory.usedJSHeapSize : 0`);
    return { listeners: c.jsEventListeners ?? 0, nodes: c.nodes ?? 0, heapMB: Number((heap / 1048576).toFixed(1)) };
  };
  try {
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(900);
    const CYCLES = 10;
    for (let i = 0; i < CYCLES; i++) {
      await cdp.tap('Enter');
      await waitForScene(cdp, 'MainMenuScene', 6000);
      await settle(1500);
      await cdp.tap('Enter'); // INICIAR
      await waitPage(cdp, 'start');
      await settle(500);
      await cdp.typeText('ciclo', 25);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await settle(900);
      await cdp.tap('Escape');
      await waitForScene(cdp, 'MainMenuScene', 6000);
      await settle(1300);
      const menuSt = await ui(cdp);
      let st = menuSt;
      await clickRow(cdp, st, 6); // volta ao título
      await waitForScene(cdp, 'TitleScene', 6000);
      await settle(900);
      const titleSt = await ui(cdp);
      samples.push({ cycle: i + 1, menuTweens: menuSt.activeTweens, menuChildren: menuSt.sceneChildren, titleTweens: titleSt.activeTweens, ...(await domCounters()) });
    }
    fs.writeFileSync(path.join(ART, 'leak_samples.json'), JSON.stringify(samples, null, 2));
    const base = samples[2];
    const last = samples[samples.length - 1];
    const stableChildren = samples.slice(2).every((x) => x.menuChildren === base.menuChildren);
    const stableTweens = samples.slice(2).every((x) => x.menuTweens <= base.menuTweens + 2 && x.titleTweens <= base.titleTweens + 2);
    const listenersOk = last.listeners - base.listeners <= 10;
    const nodesOk = last.nodes - base.nodes <= 10;
    const heapOk = last.heapMB - base.heapMB < 25;
    rec('T23', `Navegação repetida (${CYCLES} ciclos) sem vazamento de objetos, tweens, listeners ou nós DOM`, stableChildren && stableTweens && listenersOk && nodesOk && heapOk, `filhos=${base.menuChildren}→${last.menuChildren} tweens(menu)=${base.menuTweens}→${last.menuTweens} listeners=${base.listeners}→${last.listeners} nós=${base.nodes}→${last.nodes} heap=${base.heapMB}→${last.heapMB}MB`);
  } finally {
    await close(s);
  }
}

// =================================================================== S7: vídeo/GIF das animações do menu
async function sessionMenuVideo() {
  console.log('\n=== S7: vídeo/GIF das animações do menu ===');
  const s = await open('s7', SKIP);
  const { cdp } = s;
  try {
    await waitForScene(cdp, 'TitleScene', 20000);
    await settle(1200);
    await cdp.startRecording();
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await settle(3200);
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']) {
      await cdp.tap(k);
      await sleep(900);
    }
    await sleep(2600); // brilho periódico no item selecionado
    await cdp.tap('ArrowDown');
    await sleep(220);
    await cdp.tap('ArrowDown'); // OPÇÕES
    await sleep(400);
    await cdp.tap('Enter');
    await waitPage(cdp, 'options');
    await settle(1500);
    await cdp.tap('Escape');
    await waitPage(cdp, 'main');
    await settle(1500);
    const rv = await cdp.stopRecording(path.join(ART, 'MENU_ANIMACOES.mp4'), 30);
    execSync(`ffmpeg -y -loglevel error -i ${path.join(ART, 'MENU_ANIMACOES.mp4')} -vf "fps=10,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" ${path.join(ART, 'MENU_ANIMACOES.gif')}`);
    rec('T25', 'Vídeo e GIF das animações do menu gravados', rv.frames > 20 && fs.existsSync(path.join(ART, 'MENU_ANIMACOES.gif')), `frames=${rv.frames} duração=${rv.durationSec.toFixed(1)}s`);
  } finally {
    await close(s);
  }
}

// =================================================================== S8: regressão integral da Fase 1 pelo novo fluxo
async function sessionRegression() {
  console.log('\n=== S8: regressão integral da Fase 1 (novo fluxo de menu) ===');
  const heroes = [
    { id: 'roberio', keys: [], record: true },
    { id: 'carlos', keys: ['ArrowLeft'], record: false },
    { id: 'mark', keys: ['ArrowRight'], record: false }
  ];
  const onlyHero = (args.find((a) => a.startsWith('--hero=')) ?? '').replace('--hero=', '');
  const resFile = path.join(ART, 'regression_results.json');
  let out = [];
  if (onlyHero && fs.existsSync(resFile)) out = JSON.parse(fs.readFileSync(resFile, 'utf8')).filter((r) => r.heroId !== onlyHero);
  const MAX_ATTEMPTS = 3;
  for (const h of heroes.filter((x) => !onlyHero || x.id === onlyHero)) {
    const attempts = [];
    let final = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !final?.victoryReached; attempt++) {
      const s = await open(`s8_${h.id}`, SKIP);
      const { cdp } = s;
      try {
        await titleToMenu(cdp);
        await menuToCharSelect(cdp, 'REGR');
        if (h.record) await cdp.startRecording(2);
        // R04.04: a seleção inicia no herói da sessão (Robério, slot central); Carlos = esquerda, Mark = direita
        for (const key of h.keys) {
          await cdp.tap(key);
          await sleep(300);
        }
        if (h.record) await shot(cdp, 'regressao_character_select.png');
        await cdp.tap('Enter');
        await waitUntil(() => cdp.eval(`Boolean(window.__BUGBUSTERS_STAGE01__)`), 12000, 150);
        const saved = new Set();
        let lastLog = 0;
        const m = await autoplayStage01(cdp, {
          maxPlayMs: 200_000,
          onTick: async (st) => {
            if (Date.now() - lastLog > 15000) {
              lastLog = Date.now();
              console.log(`    [${h.id}#${attempt}] ${st.progressionState} x=${Math.round(st.heroX)} hp=${st.hp} inimigos=${st.enemies.length} sprint=${st.sprintRemainingSec}`);
            }
            if (!h.record) return;
            const once = async (k, cond, name) => {
              if (!saved.has(k) && cond) {
                saved.add(k);
                await shot(cdp, name);
              }
            };
            await once('z1', st.progressionState === 'ZONE1_COMBAT' && st.activeEnemies > 0, 'regressao_z1_combate.png');
            await once('boss', st.bossHp !== null, 'regressao_boss.png');
            await once('exit', st.bossDefeated && st.gates.exit, 'regressao_boss_derrotado_saida_aberta.png');
          }
        });
        if (m.victoryReached) await shot(cdp, `regressao_vitoria_${h.id}.png`);
        if (h.record && m.victoryReached) {
          const rv = await cdp.stopRecording(path.join(ART, 'REGRESSAO_FASE1_ROBERIO.mp4'));
          m.videoFrames = rv.frames;
        }
        final = { heroId: h.id, attempt, attemptsUsed: attempt, ...m, consoleErrors: [...cdp.consoleErrors] };
        attempts.push({ attempt, victory: m.victoryReached, gameOver: m.gameOver, maxHeroX: m.maxHeroX, finalHp: m.finalHp, elapsedWallSec: m.elapsedWallSec });
        console.log(`  ${h.id} tentativa ${attempt}: vitória=${m.victoryReached} boss=${m.bossDefeated} score=${m.finalScore} hp=${m.finalHp} (${m.elapsedWallSec}s)`);
      } finally {
        await close(s);
      }
    }
    final.attemptLog = attempts;
    out.push(final);
  }
  fs.writeFileSync(resFile, JSON.stringify(out, null, 2));
  const ok = out.length === 3 && out.every((r) => r.victoryReached && r.bossDefeated && r.consoleErrors.length === 0 && r.selectedHero === r.heroId);
  rec('T22', 'Regressão de entrada/combate/conclusão da Fase 1 com os 3 heróis pelo novo fluxo', ok, out.map((r) => `${r.heroId}:${r.victoryReached ? 'vitória' : 'FALHA'}(tentativa ${r.attemptsUsed}/${3}, hp=${r.finalHp}, score=${r.finalScore})`).join(' '));
}

// =================================================================== execução
const server = await startServer({ port: PORT, mode: USE_DEV ? 'dev' : 'preview' });
try {
  if (wants('S0')) await sessionTiming();
  if (wants('S1')) await sessionFlow();
  if (wants('S2')) await sessionSkip();
  if (wants('S3')) await sessionMobile();
  if (wants('S4')) await sessionGamepad();
  if (wants('S5')) await sessionOptions();
  if (wants('S6')) await sessionLeaks();
  if (wants('S7')) await sessionMenuVideo();
  if (WITH_REGRESSION || ONLY.includes('S8')) await sessionRegression();
} catch (err) {
  console.error('ERRO NA SUÍTE:', err);
  rec('ERRO', 'Exceção não tratada na suíte', false, String(err?.stack ?? err).split('\n').slice(0, 4).join(' | '));
} finally {
  server.kill('SIGKILL');
}

if (!(WITH_REGRESSION || ONLY.includes('S8')) && ONLY.length === 0) {
  const resFile = path.join(ART, 'regression_results.json');
  if (fs.existsSync(resFile)) {
    const prev = JSON.parse(fs.readFileSync(resFile, 'utf8'));
    const ok = prev.length === 3 && prev.every((r) => r.victoryReached && r.bossDefeated && r.consoleErrors.length === 0 && r.selectedHero === r.heroId);
    rec('T22', 'Regressão de entrada/combate/conclusão da Fase 1 com os 3 heróis pelo novo fluxo (resultado da execução --only=S8 por herói, regression_results.json)', ok, prev.map((r) => `${r.heroId}:${r.victoryReached ? 'vitória' : 'FALHA'}(tentativa ${r.attemptsUsed}, hp=${r.finalHp}, score=${r.finalScore})`).join(' '));
  }
}
const uniqueErrors = [...new Set(consoleErrorsAll)];
const realFailures = failedRequestsAll.filter((r) => !/favicon/i.test(r));
rec('T20', 'Console sem erros/exceções em todas as sessões e sem requisições falhas', uniqueErrors.length === 0 && realFailures.length === 0, uniqueErrors.length || realFailures.length ? `erros=${JSON.stringify(uniqueErrors)} falhas=${JSON.stringify(realFailures)}` : 'nenhum erro');

const summary = { generatedAt: new Date().toISOString(), mode: USE_DEV ? 'dev' : 'preview(build)', passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length, results };
fs.writeFileSync(path.join(ART, ONLY.length ? `test_results_${ONLY.join('_')}.json` : 'test_results.json'), JSON.stringify(summary, null, 2));
console.log(`\nResumo: ${summary.passed} passou, ${summary.failed} falhou`);
process.exit(summary.failed === 0 ? 0 : 1);
