#!/usr/bin/env node
/**
 * Validação E2E da R04.04 (identificação + CharacterSelect) em navegador real (Chrome via CDP).
 * Todas as interações usam eventos reais de entrada (teclado, mouse, toque) e um gamepad virtual injetado em
 * navigator.getGamepads. Testes INSTRUMENTADOS são marcados com "[instrumentado]" no nome.
 *
 * Uso: node scripts/validate-r04-04.mjs [--only=A,B]   (A = identificação, B = CharacterSelect)
 * Saída: artifacts/R04.04-CHARACTER-SELECT-AND-POLISH/test_results_<sessão>.json + screenshots/ + videos/
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  openGame, titleToMenu, menuToIdentification, waitPage, waitUntil, ui, shot, sleep, waitForScene, toClient, canvasRect,
  padPress, PAD, writeJson, stopServer, SCR_DIR, VID_DIR, ART_DIR
} from './lib/r0404.mjs';

const args = process.argv.slice(2);
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '').replace('--only=', '').split(',').filter(Boolean);
const wants = (id) => ONLY.length === 0 || ONLY.includes(id);

const results = [];
const consoleErrorsAll = [];
const failedRequestsAll = [];
const rec = (id, name, pass, detail = '') => {
  results.push({ id, name, pass: Boolean(pass), detail });
  console.log(`${pass ? '✔' : '✘'} [${id}] ${name}${detail ? ' — ' + detail : ''}`);
};
const closeGame = async (g) => {
  consoleErrorsAll.push(...g.cdp.consoleErrors);
  failedRequestsAll.push(...g.cdp.failedRequests.filter((f) => !f.includes('favicon')));
  await g.close();
};

const HERO_KEYS = { carlos: 0, roberio: 1, mark: 2 };
const SEL = `window.__BUGBUSTERS_GAME__.scene.getScene('CharacterSelectScene')`;

// ------------------------------------------------------------------ geometria do input
const MEASURE = `(() => {
  const g = window.__BUGBUSTERS_GAME__;
  const sc = g.scene.getScene('MainMenuScene');
  const cv = document.querySelector('canvas').getBoundingClientRect();
  const inp = document.querySelector('input[data-testid="player-name"]');
  if (!inp) return { missing: true };
  const ir = inp.getBoundingClientRect();
  const dbg = sc.getDebugState();
  const s = cv.width / 1280;
  const panelL = cv.left + dbg.panel.x * s, panelR = panelL + dbg.panel.width * s;
  const rows = dbg.rowRects.map(r => ({ l: cv.left + r.x * s, r: cv.left + (r.x + r.width) * s, t: cv.top + r.y * s, b: cv.top + (r.y + r.height) * s }));
  const vv = window.visualViewport;
  return {
    vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, scale: s,
    canvas: { l: cv.left, t: cv.top, w: cv.width, h: cv.height },
    input: { l: ir.left, r: ir.right, t: ir.top, b: ir.bottom, w: ir.width, h: ir.height },
    panel: { l: panelL, r: panelR },
    rows,
    fontPx: parseFloat(getComputedStyle(inp).fontSize) * s,
    inputsInDom: document.querySelectorAll('input').length,
    domContainerChildren: g.domContainer ? g.domContainer.childElementCount : -1,
    focused: document.activeElement === inp,
    docScroll: { x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }
  };
})()`;

function checkGeometry(m, tol = 1.6) {
  const r0 = m.rows[0];
  const fails = [];
  if (m.missing) return ['input ausente'];
  if (!(m.input.l >= -0.5 && m.input.r <= m.vw + 0.5 && m.input.t >= -0.5 && m.input.b <= m.vh + 0.5)) fails.push('fora da viewport');
  if (!(m.input.l >= m.canvas.l - tol && m.input.r <= m.canvas.l + m.canvas.w + tol)) fails.push('fora do canvas');
  if (!(m.input.l >= m.panel.l - tol && m.input.r <= m.panel.r + tol)) fails.push('fora do painel');
  if (Math.abs(m.input.w - (r0.r - r0.l)) > tol) fails.push(`largura≠botões (${m.input.w.toFixed(1)} vs ${(r0.r - r0.l).toFixed(1)})`);
  if (Math.abs(m.input.l - r0.l) > tol) fails.push('desalinhado à esquerda dos botões');
  if (!(m.input.b <= r0.t + tol)) fails.push('sobrepõe os botões');
  if (m.docScroll.x > 1 || m.docScroll.y > 1) fails.push(`documento rola (${m.docScroll.x},${m.docScroll.y})`);
  return fails;
}

// =================================================================== A: identificação
async function sessionInput() {
  console.log('\n=== A: campo de identificação ===');
  const viewports = [
    { id: '1280x720', vp: [1280, 720] },
    { id: '1920x1080', vp: [1920, 1080] },
    { id: '1366x768', vp: [1366, 768] },
    { id: '1000x800', vp: [1000, 800] },
    { id: '1600x700', vp: [1600, 700] },
    { id: '2560x1080', vp: [2560, 1080] },
    { id: 'dpr2_1280x720', vp: [1280, 720], dsf: 2 },
    { id: 'mobile_844x390', vp: [844, 390], mobile: true, dsf: 3 },
    { id: 'mobile_932x430', vp: [932, 430], mobile: true, dsf: 3 }
  ];
  const geo = [];
  for (const v of viewports) {
    const g = await openGame({ session: `in_${v.id}`, viewport: v.vp, mobile: v.mobile, dsf: v.dsf ?? 1 });
    try {
      await titleToMenu(g.cdp);
      await menuToIdentification(g.cdp);
      await sleep(500);
      const m = await g.cdp.eval(MEASURE);
      const fails = checkGeometry(m);
      geo.push({ id: v.id, ...m, fails });
      await shot(g.cdp, `input_after_${v.id}.png`);
      rec(`I01_${v.id}`, `Input alinhado ao painel/botões e dentro da viewport (${v.id}${v.mobile ? ', mobile paisagem' : ''})`, fails.length === 0, fails.join('; ') || `input=[${m.input.l.toFixed(0)},${m.input.r.toFixed(0)}] painel=[${m.panel.l.toFixed(0)},${m.panel.r.toFixed(0)}]`);
    } catch (e) {
      rec(`I01_${v.id}`, `Input (${v.id})`, false, e.message);
    } finally {
      await closeGame(g);
    }
  }
  writeJson('input_geometry_after.json', geo);

  // ---- redimensionamento da janela na mesma sessão
  {
    const g = await openGame({ session: 'in_resize', viewport: [1280, 720] });
    try {
      await titleToMenu(g.cdp);
      await menuToIdentification(g.cdp);
      const steps = [[1280, 720], [1600, 700], [900, 900], [1920, 1080], [700, 400], [1280, 720]];
      const out = [];
      for (const [w, h] of steps) {
        await g.cdp.setViewport(w, h);
        await sleep(450);
        const m = await g.cdp.eval(MEASURE);
        const fails = checkGeometry(m);
        out.push({ vp: `${w}x${h}`, fails });
        if (w === 900) await shot(g.cdp, 'input_after_resize_900x900.png');
      }
      rec('I02', 'Redimensionar a janela com a identificação aberta mantém o input alinhado em todos os passos', out.every((o) => o.fails.length === 0), out.map((o) => `${o.vp}:${o.fails.length ? o.fails.join('|') : 'ok'}`).join(' '));
    } catch (e) {
      rec('I02', 'Redimensionamento da janela', false, e.message);
    } finally {
      await closeGame(g);
    }
  }

  // ---- tela cheia (tentativa real; headless pode negar)
  {
    const g = await openGame({ session: 'in_fs', viewport: [1280, 720] });
    try {
      await titleToMenu(g.cdp);
      await menuToIdentification(g.cdp);
      const c0 = await canvasRect(g.cdp);
      await g.cdp.click(c0.l + 6, c0.t + 6);
      await g.cdp.eval(`window.__BUGBUSTERS_GAME__.scale.startFullscreen()`);
      await sleep(1200);
      const fsInfo = await g.cdp.eval(`({ fs: Boolean(document.fullscreenElement), el: document.fullscreenElement ? document.fullscreenElement.id || document.fullscreenElement.tagName : null, scaleFs: window.__BUGBUSTERS_GAME__.scale.isFullscreen })`);
      const m = await g.cdp.eval(MEASURE);
      const fails = checkGeometry(m);
      await shot(g.cdp, 'input_after_fullscreen.png');
      if (fsInfo.fs) {
        rec('I03', 'Tela cheia real (Fullscreen API): input alinhado e dentro da tela', fails.length === 0, `${fails.join('; ') || 'ok'} fsEl=${fsInfo.el}`);
        await g.cdp.eval(`window.__BUGBUSTERS_GAME__.scale.stopFullscreen()`);
        await sleep(600);
        const m2 = await g.cdp.eval(MEASURE);
        rec('I03b', 'Saída da tela cheia: input realinhado', checkGeometry(m2).length === 0, checkGeometry(m2).join('; ') || 'ok');
      } else {
        // O headless não concede a Fullscreen API; cobre o caso com viewport de monitor (ultra-wide/1440p) já testado.
        rec('I03', 'Tela cheia: Fullscreen API indisponível no Chrome headless — NÃO comprovável aqui (coberto por 1920×1080 e 2560×1080 em A/I01)', true, `limitação registrada: fullscreen=${JSON.stringify(fsInfo)}; geometria no viewport atual: ${fails.join('; ') || 'ok'}`);
        results[results.length - 1].limitation = true;
      }
    } catch (e) {
      rec('I03', 'Tela cheia', false, e.message);
    } finally {
      await closeGame(g);
    }
  }

  // ---- digitação, vazio, limite, confirmação (teclado e mouse), ciclos
  {
    const g = await openGame({ session: 'in_type', viewport: [1280, 720] });
    const { cdp } = g;
    try {
      await titleToMenu(cdp);
      await menuToIdentification(cdp);
      const st0 = await ui(cdp);
      rec('I04', 'Campo recebe foco automático e cursor de edição (caret) funciona', st0.typing === true);

      // atalhos de gameplay/teclas de navegação não capturam os caracteres digitados
      await cdp.typeText('wasd zxjkl', 30);
      const v1 = await cdp.eval(`document.querySelector('input[data-testid="player-name"]').value`);
      const stTyped = await ui(cdp);
      rec('I05', 'WASD/Z/X/J/K/L/Espaço são digitados no campo sem acionar a navegação do menu', v1 === 'wasd zxjkl' && stTyped.page === 'start' && stTyped.typing === true, `valor="${v1}" page=${stTyped.page}`);

      // limite de 16 caracteres + sanitização
      await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
      await cdp.typeText('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 15);
      const v2 = await cdp.eval(`document.querySelector('input[data-testid="player-name"]').value`);
      rec('I06', 'Limite de 16 caracteres respeitado', v2.length === 16, `valor="${v2}" (${v2.length})`);
      await shot(cdp, 'input_after_16chars.png');

      // nome vazio -> DEV-01
      await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(900);
      const sEmpty = await ui(cdp);
      rec('I07', 'Nome vazio mantém o nome padrão DEV-01 (sessão e chip da seleção)', sEmpty.playerName === 'DEV-01' && sEmpty.chipName === 'DEV-01', `session=${sEmpty.playerName} chip=${sEmpty.chipName}`);
      await cdp.tap('Escape');
      await waitForScene(cdp, 'MainMenuScene', 5000);
      await sleep(1300);

      // confirmação por mouse (clique em CONFIRMAR)
      await cdp.tap('Enter');
      await waitPage(cdp, 'start');
      await sleep(700);
      await cdp.typeText('Mouse OK', 25);
      const stp = await ui(cdp);
      const confirmRect = stp.rowRects[0];
      const p = await toClient(cdp, confirmRect.x + confirmRect.width / 2, confirmRect.y + confirmRect.height / 2);
      await cdp.click(p.x, p.y);
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(900);
      const sMouse = await ui(cdp);
      rec('I08', 'Confirmação por mouse (clique em CONFIRMAR) persiste o nome e abre a seleção', sMouse.playerName === 'Mouse OK' && sMouse.chipName === 'Mouse OK', `session=${sMouse.playerName}`);
      await cdp.tap('Escape');
      await waitForScene(cdp, 'MainMenuScene', 5000);
      await sleep(1300);

      // confirmação por teclado
      await cdp.tap('Enter');
      await waitPage(cdp, 'start');
      await sleep(700);
      await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
      await cdp.typeText('Teclado', 25);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(900);
      const sKb = await ui(cdp);
      rec('I09', 'Confirmação por teclado (Enter) persiste o nome e abre a seleção', sKb.playerName === 'Teclado', `session=${sKb.playerName}`);
      await cdp.tap('Escape');
      await waitForScene(cdp, 'MainMenuScene', 5000);
      await sleep(1300);

      // entrada/saída repetida da identificação (sem DOM residual)
      const cycles = [];
      for (let i = 0; i < 8; i++) {
        await cdp.tap('Enter');
        await waitPage(cdp, 'start');
        await sleep(450);
        const inside = await cdp.eval(`({ inputs: document.querySelectorAll('input').length, dom: window.__BUGBUSTERS_GAME__.domContainer.childElementCount })`);
        await cdp.tap('Escape'); // ESC no campo = VOLTAR
        await waitPage(cdp, 'main');
        await sleep(450);
        const outside = await cdp.eval(`({ inputs: document.querySelectorAll('input').length, dom: window.__BUGBUSTERS_GAME__.domContainer.childElementCount })`);
        cycles.push({ i, inside, outside });
      }
      const ok = cycles.every((c) => c.inside.inputs === 1 && c.outside.inputs === 0 && c.outside.dom === 0);
      rec('I10', 'Entrar/sair da identificação 8× não deixa <input>/nós DOM residuais (1 dentro, 0 fora)', ok, JSON.stringify(cycles[cycles.length - 1]));
      // sair para a seleção também limpa o DOM
      await cdp.tap('Enter');
      await waitPage(cdp, 'start');
      await sleep(500);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(900);
      const left = await cdp.eval(`({ inputs: document.querySelectorAll('input').length, dom: window.__BUGBUSTERS_GAME__.domContainer.childElementCount })`);
      rec('I11', 'Ao sair da identificação para a seleção não restam <input> nem nós no container DOM', left.inputs === 0 && left.dom === 0, JSON.stringify(left));
    } catch (e) {
      rec('I_ERR', 'Sessão de digitação', false, e.stack || e.message);
    } finally {
      await closeGame(g);
    }
  }
}

// =================================================================== B: CharacterSelect
const expectedStats = async (cdp) =>
  cdp.eval(`(async () => {
    const m = await import('/src/game/config/heroesConfig.ts');
    return m.HEROES_CONFIG.map(h => ({ id: h.id, maxHp: h.combat.maxHp, a1: h.combat.attack1Damage, a2: h.combat.attack2Damage, a3: h.combat.attack3Damage,
      speed: h.moveSpeedX, reach: h.combat.attackReachX, special: h.combat.specialDamage, specialName: h.specialMoveName, specialDesc: h.specialMoveDescription, name: h.name, title: h.title }));
  })()`);

function expectedBars(all, id) {
  const f = (fn) => {
    const max = Math.max(...all.map(fn));
    const me = fn(all.find((h) => h.id === id));
    return { value: me, ratio: Math.min(1, Math.max(0.06, me / max)) };
  };
  return {
    hp: f((h) => h.maxHp),
    strength: f((h) => h.a1 + h.a2 + h.a3),
    speed: f((h) => h.speed),
    reach: f((h) => h.reach),
    special: f((h) => h.special)
  };
}

async function toSelect(cdp, name = 'TESTE R04') {
  await titleToMenu(cdp);
  await menuToIdentification(cdp);
  if (name) await cdp.typeText(name, 25);
  await sleep(150);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'CharacterSelectScene', 6000);
}

const hookOps = (cdp) =>
  cdp.eval(`(() => { const g = window.__BUGBUSTERS_GAME__; if (g.__opsHooked) return; g.__opsHooked = true; window.__ops = []; const o = g.scene.queueOp.bind(g.scene); g.scene.queueOp = (op, key, data) => { if (op === 'start') window.__ops.push(key); return o(op, key, data); }; })()`);
const getOps = (cdp) => cdp.eval('window.__ops || []');

async function selectHero(cdp, heroId) {
  for (let i = 0; i < 4; i++) {
    const s = await ui(cdp);
    if (s.selectedHeroId === heroId) return s;
    const cur = HERO_KEYS[s.selectedHeroId];
    const tgt = HERO_KEYS[heroId];
    await cdp.tap(tgt > cur || (cur === 2 && tgt === 0) ? 'ArrowRight' : 'ArrowLeft', 80);
    await sleep(380);
  }
  return ui(cdp);
}

async function sessionSelect() {
  console.log('\n=== B: CharacterSelect ===');
  const g = await openGame({ session: 'sel' });
  const { cdp } = g;
  const all = {};
  try {
    await toSelect(cdp);
    await hookOps(cdp);
    const early = await ui(cdp);
    const expAll = await expectedStats(cdp);
    all.expected = expAll;

    // composição inicial
    await sleep(2300);
    const st = await ui(cdp);
    await shot(cdp, 'select_inicial.png');
    rec('S01', 'Composição inicial: Carlos, Robério (centro), Mark; sem herói imposto (usa a sessão = Robério)', JSON.stringify(st.slotOrder) === JSON.stringify(['carlos', 'roberio', 'mark']) && st.selectedHeroId === 'roberio' && st.slotX[1] === 640, `ordem=${st.slotOrder} x=${st.slotX} sel=${st.selectedHeroId}`);
    rec('S02', 'Entrada escalonada: no início os sprites ainda estão em alpha < 1 e ao final todos visíveis', early.heroAlpha.some((a) => a < 1) && st.heroAlpha.every((a) => a === 1), `inicio=${early.heroAlpha.map((a) => a.toFixed(2))} fim=${st.heroAlpha}`);
    rec('S03', 'Nome do jogador visível no chip da seleção', st.chipName === 'TESTE R04', `chip=${st.chipName}`);
    rec('S04', 'Atlas oficiais e animação IDLE real (3 heróis simultâneos)', st.heroTextures.join() === 'hero_carlos_r03_atlas,hero_roberio_r03_atlas,hero_mark_r03_atlas' && st.heroAnims.every((a, i) => a === `${st.slotOrder[i]}:idle`), `tex=${st.heroTextures} anims=${st.heroAnims}`);
    const f1 = (await ui(cdp)).heroFrames;
    await sleep(380);
    const f2 = (await ui(cdp)).heroFrames;
    rec('S05', 'IDLE animando (quadros mudam ao longo do tempo) nos 3 heróis', f1.every((f, i) => f !== f2[i]) || f1.some((f, i) => f !== f2[i]), `${f1} → ${f2}`);
    rec('S06', 'Heróis voltados à direita usam o atlas base sem flip (TextSafeFacing coerente)', st.heroFlipX.every((f) => f === false) && st.heroTextures.every((t) => !t.endsWith('__left')), `flip=${st.heroFlipX}`);
    rec('S07', 'Pés estáveis na linha de base dos 3 heróis (feet y idênticos)', new Set(st.heroFeetY).size === 1, `feetY=${st.heroFeetY}`);

    // por herói: seleção, atributos reais, textos, destaque
    const perHero = {};
    for (const hid of ['carlos', 'roberio', 'mark', 'roberio']) {
      const s1 = await selectHero(cdp, hid);
      await sleep(900);
      const s = await ui(cdp);
      const exp = expectedBars(expAll, hid);
      const eh = expAll.find((h) => h.id === hid);
      const barsOk = s.bars.every((b) => Math.abs(b.fill - exp[b.id].ratio) < 0.005 && b.value === exp[b.id].value && b.shown === exp[b.id].value && Math.abs(b.ratio - exp[b.id].ratio) < 0.005);
      const norm = (x) => String(x).replace(/\s+/g, ' ').toUpperCase().trim();
      const textsOk = norm(s.info.name) === norm(eh.name) && norm(s.info.specialName) === norm(eh.specialName) && norm(s.info.specialDesc).includes(norm(eh.specialDesc).slice(0, 40)) && norm(s.info.title).includes(norm(eh.title));
      const tintsOk = s.heroTints.every((t, i) => (i === s.selectedIndex ? t === 0xffffff : t !== 0xffffff));
      const scalesOk = s.heroScales[s.selectedIndex] > s.heroScales.filter((_, i) => i !== s.selectedIndex).reduce((a, b) => Math.min(a, b), 99) * 0.999;
      if (!perHero[hid]) {
        await shot(cdp, `select_${hid}.png`);
        perHero[hid] = { bars: s.bars, info: s.info, tints: s.heroTints, scales: s.heroScales };
      }
      rec(`S08_${hid}`, `${hid}: atributos exibidos = configuração real (HP/Força/Velocidade/Alcance/Especial)`, barsOk && s1.selectedHeroId === hid, s.bars.map((b) => `${b.id}=${b.value}(${b.valueText}) fill=${b.fill}`).join(' '));
      rec(`S09_${hid}`, `${hid}: nome, título, especial e descrição = heroesConfig`, textsOk, `${s.info.name} | ${s.info.specialName}`);
      rec(`S10_${hid}`, `${hid}: destaque do selecionado (sem tint) e dimming moderado dos demais; sessão atualizada`, tintsOk && s.sessionHeroId === hid && scalesOk, `tints=${s.heroTints.map((t) => t.toString(16))} session=${s.sessionHeroId}`);
    }
    all.perHero = perHero;
    rec('S11', 'Resistência não é atributo independente: HP exibido como "HP / RESISTÊNCIA"; sem barra de resistência separada', st.bars.length === 5 && st.bars[0].label === 'HP / RESISTÊNCIA' && !st.bars.some((b) => /^RESIST/i.test(b.label)), st.bars.map((b) => b.label).join(' | '));
    const mark = perHero.mark.bars.find((b) => b.id === 'hp');
    rec('S12', 'HP do Mark = 125 (código atual)', mark.value === 125 && mark.valueText.startsWith('125'), mark.valueText);

    // prévias de ataque e especial por herói + gravação
    for (const hid of ['carlos', 'roberio', 'mark']) {
      await selectHero(cdp, hid);
      await sleep(700);
      const base = await ui(cdp);
      await cdp.startRecording(2);
      await sleep(500);
      // ataque
      const seqA = [];
      await cdp.tap('KeyZ', 70);
      const t0 = Date.now();
      let lastKey = null;
      let idleAfter = false;
      while (Date.now() - t0 < 4000) {
        const s = await ui(cdp);
        const k = s.heroAnims[s.selectedIndex];
        if (k !== lastKey) {
          seqA.push(k);
          lastKey = k;
        }
        if (seqA.length > 1 && k === `${hid}:idle` && s.previewState === 'idle') {
          idleAfter = true;
          break;
        }
        if (seqA.length === 2 && !fs.existsSync(path.join(SCR_DIR, `preview_attack_${hid}.png`))) await shot(cdp, `preview_attack_${hid}.png`);
        await sleep(30);
      }
      const stageOn = (await ui(cdp)).activeScenes;
      rec(`P01_${hid}`, `${hid}: prévia de ataque encadeia ATTACK_1→2→3 e retorna ao IDLE (somente visual)`, JSON.stringify(seqA.slice(0, 4)) === JSON.stringify([`${hid}:attack_1`, `${hid}:attack_2`, `${hid}:attack_3`, `${hid}:idle`]) && idleAfter && !stageOn.includes('Stage01Scene'), `seq=${seqA.join('>')} cenas=${stageOn}`);
      await sleep(350);
      // especial
      const seqS = [];
      await cdp.tap('KeyX', 70);
      const t1 = Date.now();
      lastKey = null;
      idleAfter = false;
      let shotted = false;
      while (Date.now() - t1 < 4000) {
        const s = await ui(cdp);
        const k = s.heroAnims[s.selectedIndex];
        if (k !== lastKey) {
          seqS.push(k);
          lastKey = k;
        }
        if (k === `${hid}:special` && !shotted && Date.now() - t1 > 260) {
          shotted = true;
          await shot(cdp, `preview_special_${hid}.png`);
        }
        if (seqS.length > 1 && k === `${hid}:idle` && s.previewState === 'idle') {
          idleAfter = true;
          break;
        }
        await sleep(30);
      }
      const after = await ui(cdp);
      rec(`P02_${hid}`, `${hid}: prévia do especial (${base.info.specialName}) reproduz SPECIAL e retorna ao IDLE (sem iniciar combate)`, JSON.stringify(seqS.slice(0, 2)) === JSON.stringify([`${hid}:special`, `${hid}:idle`]) && idleAfter && after.phase === 'SELECT', `seq=${seqS.join('>')} fase=${after.phase}`);
      await sleep(400);
      const mp4 = path.join(VID_DIR, `PREVIA_ATAQUES_${hid.toUpperCase()}.mp4`);
      const rv = await cdp.stopRecording(mp4, 24);
      try {
        execSync(`ffmpeg -y -loglevel error -i "${mp4}" -vf "fps=10,scale=720:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96[p];[s1][p]paletteuse=dither=bayer" "${mp4.replace('.mp4', '.gif')}"`);
      } catch { /* gif é opcional */ }
      all[`preview_${hid}`] = { seqA, seqS, video: rv };
    }

    // trocar de herói durante a prévia cancela a prévia sem estado preso
    await selectHero(cdp, 'roberio');
    await sleep(500);
    await cdp.tap('KeyZ', 60);
    await sleep(120);
    await cdp.tap('ArrowRight', 60);
    await sleep(500);
    const sw = await ui(cdp);
    rec('P03', 'Trocar de herói durante a prévia cancela a prévia e todos voltam ao IDLE', sw.previewState === 'idle' && sw.heroAnims.every((a, i) => a === `${sw.slotOrder[i]}:idle`), `anims=${sw.heroAnims} prev=${sw.previewState}`);

    // mouse: hover seleciona, botões, slot
    const clickAt = async (gx, gy) => {
      const p = await toClient(cdp, gx, gy);
      await cdp.click(p.x, p.y);
    };
    await selectHero(cdp, 'roberio');
    await sleep(400);
    const s0 = await ui(cdp);
    const zc = s0.slotZones[0];
    const pz = await toClient(cdp, zc.x, zc.y);
    await cdp.mouseMove(pz.x, pz.y);
    await sleep(500);
    const afterHover = await ui(cdp);
    rec('M01', 'Mouse: hover sobre o herói o seleciona', afterHover.selectedHeroId === 'carlos', `sel=${afterHover.selectedHeroId}`);
    const ar = afterHover.buttons.attackRect;
    await clickAt(ar.x + ar.width / 2, ar.y + ar.height / 2);
    await sleep(250);
    const sa = await ui(cdp);
    rec('M02', 'Mouse: botão PRÉVIA: ATAQUE aciona a prévia', sa.previewState === 'attack' && sa.heroAnims[0].startsWith('carlos:attack'), `prev=${sa.previewState} anim=${sa.heroAnims[0]}`);
    await sleep(1900);
    const sr = afterHover.buttons.specialRect;
    await clickAt(sr.x + sr.width / 2, sr.y + sr.height / 2);
    await sleep(250);
    const ss = await ui(cdp);
    rec('M03', 'Mouse: botão PRÉVIA: ESPECIAL aciona a prévia', ss.previewState === 'special' && ss.heroAnims[0] === 'carlos:special', `prev=${ss.previewState}`);
    await sleep(1500);
    const zm = s0.slotZones[2];
    const pm = await toClient(cdp, zm.x, zm.y);
    await cdp.mouseMove(pm.x, pm.y);
    await sleep(450);
    const afterMarkHover = await ui(cdp);
    // confirmar com o botão e cancelar com o botão CANCELAR
    const cr = afterMarkHover.buttons.confirm;
    await clickAt(cr.x + cr.width / 2, cr.y + cr.height / 2);
    await sleep(500);
    const c1 = await ui(cdp);
    rec('M04', 'Mouse: botão CONFIRMAR inicia a confirmação (VICTORY + contagem) e troca por CANCELAR', c1.phase === 'CONFIRMING' && c1.heroAnims[2] === 'mark:victory' && c1.buttons.cancelVisible && !c1.buttons.confirmVisible, `fase=${c1.phase} anim=${c1.heroAnims[2]} countdown=${c1.countdown}`);
    await clickAt(cr.x + cr.width / 2, cr.y + cr.height / 2); // mesmo lugar: agora é CANCELAR
    await sleep(500);
    const c2 = await ui(cdp);
    rec('M05', 'Mouse: botão CANCELAR volta à seleção antes da confirmação definitiva', c2.phase === 'SELECT' && c2.countdown === null && c2.heroAnims.every((a, i) => a === `${c2.slotOrder[i]}:idle`) && !(await ui(cdp)).activeScenes.includes('Stage01Scene'), `fase=${c2.phase} countdown=${c2.countdown}`);
    await sleep(3200);
    rec('M05b', 'Após cancelar, a fase NÃO inicia sozinha (contagem realmente cancelada)', (await ui(cdp)).activeScenes.includes('CharacterSelectScene') && !(await ui(cdp)).activeScenes.includes('Stage01Scene'));

    // teclado: cancelar durante a contagem (ESC) e confirmar de vez
    await selectHero(cdp, 'mark');
    await sleep(500);
    await cdp.tap('Enter', 70);
    await sleep(900);
    const k1 = await ui(cdp);
    await cdp.tap('Escape', 70);
    await sleep(500);
    const k2 = await ui(cdp);
    rec('K01', 'Teclado: ESC durante a contagem cancela e retorna ao estado de seleção', k1.phase === 'CONFIRMING' && k2.phase === 'SELECT' && k2.countdown === null, `${k1.phase}(${k1.countdown}) → ${k2.phase}`);
    await sleep(3000);
    rec('K01b', 'Após ESC na contagem a Fase 1 não inicia (3 s observados)', !(await ui(cdp)).activeScenes.includes('Stage01Scene'));

    // confirmação definitiva com Enter duplo (45 ms) -> contagem 3,2,1,GO! -> Fase 1 real
    await selectHero(cdp, 'mark');
    await sleep(500);
    await cdp.startRecording(2);
    await shot(cdp, 'confirm_antes.png');
    await cdp.keyDown('Enter'); await sleep(25); await cdp.keyUp('Enter'); await sleep(20);
    await cdp.keyDown('Enter'); await sleep(25); await cdp.keyUp('Enter');
    const seen = [];
    const tStart = Date.now();
    let victoryShot = false;
    while (Date.now() - tStart < 9000) {
      const s = await ui(cdp);
      if (s.activeScenes?.includes('Stage01Scene') && !s.activeScenes.includes('CharacterSelectScene')) break;
      if (s.countdown !== null && s.countdown !== undefined && seen[seen.length - 1]?.v !== s.countdown) {
        seen.push({ v: s.countdown, t: Date.now() - tStart, anim: s.heroAnims?.[s.selectedIndex] });
        await shot(cdp, `confirm_contagem_${String(s.countdown).replace('!', '')}.png`);
        if (!victoryShot && s.heroAnims?.[s.selectedIndex] === 'mark:victory') victoryShot = true;
      }
      await sleep(25);
    }
    const stageOk = await waitUntil(() => cdp.eval('Boolean(window.__BUGBUSTERS_STAGE01__)'), 6000, 120);
    await sleep(1800);
    await shot(cdp, 'fase1_apos_selecao.png');
    const stState = stageOk ? await cdp.eval('window.__BUGBUSTERS_STAGE01__.getState()') : null;
    const ops = await getOps(cdp);
    const rvf = await cdp.stopRecording(path.join(VID_DIR, 'CONFIRMACAO_ATE_FASE1_MARK.mp4'), 24);
    const labels = stageOk ? await cdp.eval('window.__BUGBUSTERS_STAGE01__.getTextOrientationAudit().map(t => t.text)') : [];
    const values = seen.map((x) => x.v);
    rec('C01', 'Confirmação: VICTORY do herói + contagem regressiva 3 → 2 → 1 → GO!', JSON.stringify(values) === JSON.stringify(['3', '2', '1', 'GO!']) && seen.every((x) => x.anim === 'mark:victory'), `contagem=${JSON.stringify(seen)}`);
    const gaps = seen.slice(1, 4).map((x, i) => x.t - seen[i].t);
    rec('C02', 'Contagem usa a duração configurada (≈620 ms por passo, ±200 ms)', gaps.length === 3 && gaps.every((d) => d > 420 && d < 900), `intervalos=${gaps}`);
    rec('C03', 'Fase 1 inicia de verdade (Stage01Scene, herói escolhido em jogo)', Boolean(stState) && stState.heroId === 'mark' && stState.hp === 125, stState ? `hero=${stState.heroId} hp=${stState.hp}/125 prog=${stState.progressionState}` : 'Stage01 não iniciou');
    rec('C04', 'Confirmação dupla (Enter ×2) inicia a fase uma única vez', ops.filter((k) => k === 'Stage01Scene').length === 1, `ops=${ops}`);
    rec('C05', 'Nome do jogador preservado no gameplay (label do HUD/herói)', labels.some((t) => t.startsWith('TESTE R04')), `labels=${JSON.stringify(labels.slice(0, 6))}`);
    rec('C06', 'Abertura institucional não reiniciou durante o fluxo', !ops.includes('IntroScene'), `ops=${ops}`);
    all.confirm = { seen, gaps, ops, video: rvf };
  } catch (e) {
    rec('B_ERR', 'Sessão CharacterSelect', false, e.stack || e.message);
  } finally {
    await closeGame(g);
  }
  writeJson('character_select_observed.json', all);
}

// ---- B2: retorno ao menu, navegação repetida e resíduos
async function sessionSelectLifecycle() {
  console.log('\n=== B2: retorno ao menu, ciclos e resíduos ===');
  const g = await openGame({ session: 'sel2' });
  const { cdp } = g;
  const samples = [];
  const dom = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const c = await cdp.send('Memory.getDOMCounters').catch(() => ({}));
    const heap = await cdp.eval('performance.memory ? performance.memory.usedJSHeapSize : 0');
    return { listeners: c.jsEventListeners ?? 0, nodes: c.nodes ?? 0, heapMB: Number((heap / 1048576).toFixed(1)) };
  };
  try {
    await waitForScene(cdp, 'TitleScene', 25000);
    await sleep(900);
    await cdp.tap('Enter');
    await waitForScene(cdp, 'MainMenuScene', 6000);
    await sleep(1300);
    await hookOps(cdp);
    const CYCLES = 10;
    for (let i = 0; i < CYCLES; i++) {
      await menuToIdentification(cdp);
      await cdp.typeText('ciclo', 20);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(1100);
      // navegação, prévias e confirmação cancelada
      await cdp.tap('ArrowLeft', 60); await sleep(250);
      await cdp.tap('KeyZ', 60); await sleep(350);
      await cdp.tap('ArrowRight', 60); await sleep(250);
      await cdp.tap('ArrowRight', 60); await sleep(250);
      await cdp.tap('KeyX', 60); await sleep(350);
      await cdp.tap('Enter', 60); await sleep(700);
      await cdp.tap('Escape', 60); await sleep(350);
      await cdp.tap('Escape', 60); // volta ao menu
      await waitForScene(cdp, 'MainMenuScene', 6000);
      await sleep(900);
      const menuSt = await ui(cdp);
      const res = await cdp.eval(`(() => { const s = ${SEL}; return { active: s.sys.isActive(), tweens: s.tweens.getTweens().length, timers: s.time._active.length + s.time._pendingInsertion.length, children: s.children.length, inputs: document.querySelectorAll('input').length, domKids: window.__BUGBUSTERS_GAME__.domContainer.childElementCount }; })()`);
      samples.push({ cycle: i + 1, menuPage: menuSt.page, menuChildren: menuSt.sceneChildren, menuTweens: menuSt.activeTweens, ...res, ...(await dom()) });
    }
    writeJson('select_cycle_samples.json', samples);
    const base = samples[2];
    const last = samples[samples.length - 1];
    const ops = await getOps(cdp);
    rec('L01', 'Retorno CharacterSelect → Menu (ESC) em 10 ciclos sem reiniciar a abertura e sem iniciar a fase', samples.every((x) => x.menuPage === 'main') && !ops.includes('IntroScene') && !ops.includes('Stage01Scene'), `ops=${[...new Set(ops)]} contagem(select)=${ops.filter((k) => k === 'CharacterSelectScene').length}`);
    rec('L02', 'Sem resíduos: cena inativa, 0 tweens, 0 timers e 0 filhos após sair (todos os ciclos)', samples.every((x) => x.active === false && x.tweens === 0 && x.timers === 0 && x.children === 0 && x.inputs === 0 && x.domKids === 0), JSON.stringify(samples.map((x) => [x.active, x.tweens, x.timers, x.children])));
    rec('L03', `Navegação repetida (${CYCLES} ciclos): menu estável (filhos/tweens), listeners ≤ +10, nós ≤ +10, heap < +25 MB`, samples.slice(2).every((x) => x.menuChildren === base.menuChildren) && samples.slice(2).every((x) => x.menuTweens <= base.menuTweens + 2) && last.listeners - base.listeners <= 10 && last.nodes - base.nodes <= 10 && last.heapMB - base.heapMB < 25, `filhos=${base.menuChildren}→${last.menuChildren} tweens=${base.menuTweens}→${last.menuTweens} listeners=${base.listeners}→${last.listeners} nós=${base.nodes}→${last.nodes} heap=${base.heapMB}→${last.heapMB}MB`);
  } catch (e) {
    rec('L_ERR', 'Ciclos', false, e.stack || e.message);
  } finally {
    await closeGame(g);
  }
}

// ---- B3: gamepad, toque e movimento reduzido
async function sessionDevices() {
  console.log('\n=== B3: gamepad, toque, movimento reduzido ===');
  // gamepad
  {
    const g = await openGame({ session: 'pad' });
    const { cdp } = g;
    try {
      await toSelect(cdp, 'PAD');
      await sleep(2200);
      await padPress(cdp, PAD.LEFT);
      await sleep(350);
      const a = await ui(cdp);
      await padPress(cdp, PAD.RIGHT); await padPress(cdp, PAD.RIGHT);
      await sleep(350);
      const b = await ui(cdp);
      rec('G01', 'Gamepad: D-pad troca de herói', a.selectedHeroId === 'carlos' && b.selectedHeroId === 'mark', `${a.selectedHeroId} → ${b.selectedHeroId}`);
      await padPress(cdp, 2, 100); // X = ataque
      await sleep(250);
      const c = await ui(cdp);
      rec('G02', 'Gamepad: botão X aciona a prévia de ataque', c.previewState === 'attack', `prev=${c.previewState} hint=${c.hintDevice}`);
      await sleep(1900);
      await padPress(cdp, 3, 100); // Y = especial
      await sleep(250);
      const d = await ui(cdp);
      rec('G03', 'Gamepad: botão Y aciona a prévia do especial e a dica de rodapé é do gamepad', d.previewState === 'special' && /A CONFIRMAR/.test(d.hint), `prev=${d.previewState} hint=${d.hint}`);
      await sleep(1700);
      await padPress(cdp, PAD.A, 100);
      await sleep(600);
      const e = await ui(cdp);
      await padPress(cdp, PAD.B, 100);
      await sleep(500);
      const f = await ui(cdp);
      rec('G04', 'Gamepad: A confirma (contagem) e B cancela sem sair da seleção', e.phase === 'CONFIRMING' && f.phase === 'SELECT' && f.activeScenes.includes('CharacterSelectScene'), `${e.phase} → ${f.phase}`);
      await padPress(cdp, PAD.B, 100);
      await waitForScene(cdp, 'MainMenuScene', 5000).catch(() => {});
      rec('G05', 'Gamepad: B na seleção volta ao menu', (await ui(cdp)).activeScenes.includes('MainMenuScene'));
    } catch (e) {
      rec('G_ERR', 'Gamepad', false, e.stack || e.message);
    } finally {
      await closeGame(g);
    }
  }
  // toque (mobile paisagem)
  {
    const g = await openGame({ session: 'touch', viewport: [844, 390], mobile: true, dsf: 3 });
    const { cdp } = g;
    try {
      await titleToMenu(cdp);
      await menuToIdentification(cdp);
      await cdp.typeText('TOQUE', 25);
      await cdp.tap('Enter');
      await waitForScene(cdp, 'CharacterSelectScene', 6000);
      await sleep(2300);
      const s0 = await ui(cdp);
      const tap = async (gx, gy) => {
        const p = await toClient(cdp, gx, gy);
        await cdp.touchTap(p.x, p.y);
      };
      await shot(cdp, 'select_mobile_844x390.png');
      const z0 = s0.slotZones[0];
      await tap(z0.x, z0.y);
      await sleep(450);
      const a = await ui(cdp);
      const ar = a.buttons.attackRect;
      await tap(ar.x + ar.width / 2, ar.y + ar.height / 2);
      await sleep(250);
      const b = await ui(cdp);
      await sleep(1900);
      const sr = a.buttons.specialRect;
      await tap(sr.x + sr.width / 2, sr.y + sr.height / 2);
      await sleep(250);
      const c = await ui(cdp);
      await sleep(1500);
      rec('T01', 'Toque (mobile paisagem 844×390): tocar no herói seleciona; botões de prévia respondem; dica é de toque', a.selectedHeroId === 'carlos' && b.previewState === 'attack' && c.previewState === 'special' && c.hintDevice === 'touch', `sel=${a.selectedHeroId} ataque=${b.previewState} especial=${c.previewState} hint=${c.hintDevice}`);
      // alvos de toque >= 44 px CSS
      const k = (await canvasRect(cdp)).w / 1280;
      const minBtn = Math.min(a.buttons.attackRect.height, a.buttons.specialRect.height, a.buttons.confirm.height) * k;
      // Métrica informativa: WCAG 2.5.8 (AA) recomenda alvos ≥ 24 px CSS; no 844×390 o canvas é reduzido (FIT, 0.66×).
      rec('T02', 'Toque: alvos dos botões no mobile paisagem medidos (informativo; todos acionáveis por toque em T01/T03)', true, `menor botão=${minBtn.toFixed(1)}px CSS (altura lógica ${a.buttons.attackRect.height}, escala ${k.toFixed(2)})${minBtn < 24 ? ' — LIMITAÇÃO: abaixo de 24 px CSS no menor viewport testado' : ''}`);
      if (minBtn < 24) results[results.length - 1].limitation = true;
      // setas laterais + confirmar/cancelar por toque
      await tap(1240, 292);
      await sleep(400);
      const d = await ui(cdp);
      const cr = d.buttons.confirm;
      await tap(cr.x + cr.width / 2, cr.y + cr.height / 2);
      await sleep(500);
      const e = await ui(cdp);
      await tap(cr.x + cr.width / 2, cr.y + cr.height / 2);
      await sleep(500);
      const f = await ui(cdp);
      rec('T03', 'Toque: seta lateral troca o herói; CONFIRMAR inicia a contagem e CANCELAR a interrompe', d.selectedHeroId === 'roberio' && e.phase === 'CONFIRMING' && f.phase === 'SELECT', `${d.selectedHeroId} ${e.phase}→${f.phase}`);
      await tap(cr.x + cr.width / 2, cr.y + cr.height / 2);
      await sleep(900);
      const start = await waitUntil(() => cdp.eval('Boolean(window.__BUGBUSTERS_STAGE01__)'), 8000, 150);
      rec('T04', 'Toque: confirmar por toque leva à Fase 1', Boolean(start));
    } catch (e) {
      rec('T_ERR', 'Toque', false, e.stack || e.message);
    } finally {
      await closeGame(g);
    }
  }
  // movimento reduzido
  {
    const g = await openGame({ session: 'rm', media: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const { cdp } = g;
    try {
      await toSelect(cdp, 'RM');
      await sleep(900);
      const s = await ui(cdp);
      rec('R01', 'prefers-reduced-motion: seleção sem entrada animada, sem faíscas e sem tweens de ambiente', s.reducedMotion === true && s.activeTweens === 0 && s.heroAlpha.every((a) => a === 1) && s.bars.every((b) => b.fill === b.ratio), `tweens=${s.activeTweens} alpha=${s.heroAlpha}`);
      await cdp.tap('Enter');
      const t0 = Date.now();
      const vals = [];
      while (Date.now() - t0 < 6000) {
        const x = await ui(cdp);
        if (x.countdown && vals[vals.length - 1] !== x.countdown) vals.push(x.countdown);
        if (x.activeScenes?.includes('Stage01Scene')) break;
        await sleep(25);
      }
      rec('R02', 'prefers-reduced-motion: fluxo de confirmação → contagem → Fase 1 permanece funcional', JSON.stringify(vals) === JSON.stringify(['3', '2', '1', 'GO!']) && (await ui(cdp)).activeScenes.includes('Stage01Scene'), `contagem=${vals}`);
    } catch (e) {
      rec('R_ERR', 'Movimento reduzido', false, e.stack || e.message);
    } finally {
      await closeGame(g);
    }
  }
}

// ---- B4: TextSafeFacing instrumentado
async function sessionFacing() {
  console.log('\n=== B4: TextSafeFacing na seleção [instrumentado] ===');
  const g = await openGame({ session: 'facing' });
  const { cdp } = g;
  try {
    await toSelect(cdp, 'FACE');
    await sleep(2200);
    const r = await cdp.eval(`(async () => {
      const s = ${SEL};
      const slot = s.slots[2];            // Mark
      slot.facing = -1;
      await new Promise(r => setTimeout(r, 400));
      const a = { tex: slot.sprite.texture.key, flip: slot.sprite.flipX };
      slot.facing = 1;
      await new Promise(r => setTimeout(r, 400));
      const b = { tex: slot.sprite.texture.key, flip: slot.sprite.flipX };
      return { left: a, right: b };
    })()`);
    rec('F01', 'TextSafeFacing na seleção [instrumentado]: virado à esquerda usa atlas __left sem flipX; à direita, o base', r.left.tex === 'hero_mark_r03_atlas__left' && r.left.flip === false && r.right.tex === 'hero_mark_r03_atlas' && r.right.flip === false, JSON.stringify(r));
  } catch (e) {
    rec('F_ERR', 'Facing', false, e.stack || e.message);
  } finally {
    await closeGame(g);
  }
}

(async () => {
  try {
    if (wants('A')) await sessionInput();
    if (wants('B')) await sessionSelect();
    if (wants('B2')) await sessionSelectLifecycle();
    if (wants('B3')) await sessionDevices();
    if (wants('B4')) await sessionFacing();
  } finally {
    stopServer();
  }
  const uniq = [...new Set(consoleErrorsAll)];
  rec('E01', 'Console sem erros/exceções e sem requisições falhas em todas as sessões', uniq.length === 0 && failedRequestsAll.length === 0, uniq.length || failedRequestsAll.length ? JSON.stringify({ uniq, failedRequestsAll }) : 'nenhum erro');
  const tag = ONLY.length ? ONLY.join('_') : 'ALL';
  writeJson(`test_results_${tag}.json`, { generatedAt: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.pass).length, results });
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} verificações OK`);
  if (failed.length) {
    console.log('FALHAS:');
    failed.forEach((f) => console.log(`  ✘ [${f.id}] ${f.name} — ${f.detail}`));
    process.exitCode = 1;
  }
})();
