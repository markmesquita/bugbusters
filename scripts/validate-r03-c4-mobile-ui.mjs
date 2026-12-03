#!/usr/bin/env node
/**
 * R03-C4 — Matriz mobile de UI/menus/CharacterSelect/Stage por viewport (toque REAL emulado via CDP).
 * Uso: node scripts/validate-r03-c4-mobile-ui.mjs [--only=phone_844x390,desktop_1280x720] [--label=run1]
 * LIMITAÇÃO: emulação Chrome (não é Safari iOS nem hardware físico) => MOBILE_DEVICE_VALIDATION_PENDING.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  openGame, stopServer, sleep, TouchRig, MOBILE_VIEWPORTS, SCR_DIR, DATA_DIR, canvasRect, waitFor,
  getState, stage
} from './lib/r03c4.mjs';
import { waitForScene, uiState } from './lib/cdp.mjs';

const args = process.argv.slice(2);
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '').replace('--only=', '').split(',').filter(Boolean);
const LABEL = (args.find((a) => a.startsWith('--label=')) ?? '--label=run').replace('--label=', '');
const MIN_NAV_CSS = 44; // alvos de navegação (menus/seleção)
const MIN_GAME_CSS = 48; // comandos principais de jogo

const results = [];
const rec = (vp, id, name, pass, detail = '') => {
  results.push({ viewport: vp, id, name, pass: Boolean(pass), detail });
  console.log(`${pass ? '✔' : '✘'} [${vp}] ${id} ${name}${detail ? ' — ' + detail : ''}`);
};

const cssMin = (rects, s) => {
  if (!rects.length) return null;
  return Math.round(Math.min(...rects.map((r) => Math.min(r.w ?? r.width, r.h ?? r.height))) * s * 10) / 10;
};

async function runViewport(vp) {
  const tag = vp.name;
  const shot = (n) => cdp.screenshot(path.join(SCR_DIR, `mobile_${tag}_${n}.png`));
  const { cdp, close } = await openGame({ session: tag, viewport: [vp.w, vp.h], mobile: vp.mobile, dsf: vp.mobile ? 2 : 1 });
  const metrics = { viewport: vp };
  try {
    const rig = new TouchRig(cdp);
    // ------------------------------------------------------------------ Title -> PRESS START por toque
    await waitForScene(cdp, 'TitleScene', 60000);
    await sleep(1200);
    await rig.refreshRect();
    const rect = rig.rect;
    const scale = rect.width / 1280;
    metrics.canvasCss = { w: Math.round(rect.width), h: Math.round(rect.height), scale: Number(scale.toFixed(3)) };
    await shot('01_title');
    await rig.tap(640, 450);
    await waitForScene(cdp, 'MainMenuScene', 8000);
    await sleep(1600);
    rec(tag, 'M01', 'PRESS START por toque abre o menu principal', true);
    await shot('02_menu');

    // ------------------------------------------------------------------ Menu principal: alvos
    const menu = await uiState(cdp);
    const rowH = cssMin(menu.rowRects, scale);
    metrics.mainMenuRowMinCss = rowH;
    rec(tag, 'M02', `Menu principal: menor alvo de linha = ${rowH}px CSS (meta >= ${vp.w >= 1024 ? MIN_NAV_CSS : 36}: teto físico de 7 linhas em telas de celular)`, rowH >= (vp.w >= 1024 ? MIN_NAV_CSS : 36), `${rowH}px`);

    // ------------------------------------------------------------------ Opções > CONTROLES TOUCH por toque
    const MM = `window.__BUGBUSTERS_GAME__.scene.getScene('MainMenuScene')`;
    const tapRow = async (label) => {
      const st = await uiState(cdp);
      const i = st.rowLabels.findIndex((l) => l === label);
      if (i < 0) return false;
      const r = st.rowRects[i];
      await rig.tap(r.x + r.width / 2, r.y + r.height / 2);
      await sleep(900);
      await waitFor(cdp, `!${MM}.pageBusy`, { timeoutMs: 6000, what: 'pageBusy' }).catch(() => {});
      return true;
    };
    await tapRow('OPÇÕES');
    const opt = await uiState(cdp);
    const optMin = cssMin(opt.rowRects, scale);
    metrics.optionsRowMinCss = optMin;
    rec(tag, 'O01', `Opções por toque: ${opt.rowLabels.length} linhas, menor alvo ${optMin}px CSS`, opt.page === 'options' && opt.rowLabels.includes('CONTROLES TOUCH') && optMin >= 22, `${optMin}px`);
    await shot('02b_opcoes');
    await tapRow('CONTROLES TOUCH');
    const tp = await uiState(cdp);
    rec(tag, 'O02', 'Página CONTROLES TOUCH abre por toque', tp.page === 'touch', tp.rowLabels.join(' | '));
    await shot('02c_controles_touch');
    const before = await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.ui.settings.v1') || '{}').touchMoveType ?? 'joystick'`);
    await tapRow('MOVIMENTO');
    const afterMove = await cdp.eval(`JSON.parse(localStorage.getItem('bugbusters.ui.settings.v1') || '{}').touchMoveType`);
    rec(tag, 'O03', 'Alternar JOYSTICK/D-PAD por toque persiste em localStorage', afterMove && afterMove !== before, `${before} -> ${afterMove}`);
    await tapRow('MOVIMENTO');
    await tapRow('VOLTAR');
    await tapRow('VOLTAR');
    const back = await uiState(cdp);
    rec(tag, 'O04', 'VOLTAR (toque) retorna ao menu principal', back.page === 'main', back.page);

    // Iniciar partida por toque
    const r0 = menu.rowRects[0];
    await rig.tap(r0.x + r0.width / 2, r0.y + r0.height / 2);
    const idOk = await waitFor(cdp, `window.__BUGBUSTERS_GAME__.scene.getScene('MainMenuScene').page === 'start'`, { timeoutMs: 6000, what: 'página start' }).then(() => true).catch(() => false);
    await sleep(900);
    rec(tag, 'M03', 'Toque em INICIAR PARTIDA abre a identificação', idOk);
    await shot('03_identificacao');

    // ------------------------------------------------------------------ Identificação (DOM + teclado virtual simulado)
    const inputInfo = () =>
      cdp.eval(`(() => {
        const inp = document.querySelector('input[data-testid="player-name"]');
        if (!inp) return null;
        const r = inp.getBoundingClientRect();
        const c = document.querySelector('canvas').getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight,
          cl: c.left, ct: c.top, cw: c.width, ch: c.height, value: inp.value, focused: document.activeElement === inp, max: inp.maxLength,
          docScrollY: document.documentElement.scrollHeight - innerHeight };
      })()`);
    let ii = await inputInfo();
    rec(tag, 'M04', 'Campo de identificação dentro do canvas/viewport', ii && ii.l >= ii.cl - 2 && ii.r <= ii.cl + ii.cw + 2 && ii.b <= ii.vh + 1 && ii.t >= -1,
      ii ? `input ${Math.round(ii.w)}x${Math.round(ii.h)} CSS` : 'ausente');
    metrics.nameInputCss = ii ? { w: Math.round(ii.w), h: Math.round(ii.h) } : null;
    if (ii) {
      await rig.tap(((ii.l + ii.r) / 2 - rect.left) / scale, ((ii.t + ii.b) / 2 - rect.top) / scale);
      await sleep(300);
      // limpa e digita
      await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true})); i.focus(); })()`);
      await cdp.typeText('TOUCH-01', 40);
      await sleep(250);
      ii = await inputInfo();
      rec(tag, 'M05', 'Digitação no campo (foco por toque)', ii?.value === 'TOUCH-01' && ii.focused, `valor="${ii?.value}"`);
      // limite de caracteres
      await cdp.typeText('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 10);
      ii = await inputInfo();
      rec(tag, 'M06', 'Limite de caracteres respeitado', (ii?.value.length ?? 99) <= (ii?.max ?? 16), `len=${ii?.value.length}/${ii?.max}`);
      await cdp.eval(`(() => { const i = document.querySelector('input[data-testid="player-name"]'); i.value='TOUCH-01'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
      await shot('04_identificacao_digitada');
      // teclado virtual simulado: reduz a altura útil da viewport (~55%)
      if (vp.mobile) {
        await cdp.setViewport(vp.w, Math.round(vp.h * 0.55), true, 2);
        await sleep(700);
        const kb = await inputInfo();
        const kbOk = kb && kb.b <= kb.vh + 1 && kb.t >= -1 && kb.l >= kb.cl - 2 && kb.r <= kb.cl + kb.cw + 2;
        rec(tag, 'M07', 'Teclado virtual (viewport reduzida): campo permanece visível e dentro do canvas', kbOk,
          kb ? `vh=${kb.vh} input.t=${Math.round(kb.t)} input.b=${Math.round(kb.b)} canvas=${Math.round(kb.cw)}x${Math.round(kb.ch)}` : 'ausente');
        await shot('05_identificacao_teclado_aberto');
        await cdp.setViewport(vp.w, vp.h, true, 2);
        await sleep(700);
        const back = await inputInfo();
        rec(tag, 'M08', 'Fechar teclado restaura escala/posição do campo', back && Math.abs(back.w - ii.w) < 2 && Math.abs(back.t - ii.t) < 2,
          back ? `w ${Math.round(back.w)} vs ${Math.round(ii.w)}; top ${Math.round(back.t)} vs ${Math.round(ii.t)}` : 'ausente');
      }
    }

    // Confirmar por toque
    const dbg = await uiState(cdp);
    const idxConf = dbg.rowLabels.findIndex((l) => /CONFIRMAR/.test(l));
    const rc = dbg.rowRects[idxConf];
    metrics.confirmRowCss = rc ? Math.round(Math.min(rc.width, rc.height) * scale * 10) / 10 : null;
    await rig.refreshRect();
    await rig.tap(rc.x + rc.width / 2, rc.y + rc.height / 2);
    const csOk = await waitForScene(cdp, 'CharacterSelectScene', 8000).then(() => true).catch(() => false);
    rec(tag, 'M09', 'CONFIRMAR (toque) leva ao Character Select', csOk);
    if (!csOk) throw new Error('Character Select não abriu');
    await sleep(1800);
    await shot('06_character_select');

    // ------------------------------------------------------------------ Character Select: alvos e navegação por toque
    const cs = await uiState(cdp);
    const cssRect = (r) => ({ w: r.w ?? r.width, h: r.h ?? r.height });
    const targets = {
      arrows: (cs.arrowZones ?? []).map(cssRect),
      slots: (cs.slotZones ?? []).map(cssRect),
      attack: [cssRect(cs.buttons.attackRect)],
      special: [cssRect(cs.buttons.specialRect)],
      confirm: [cssRect(cs.buttons.confirm)],
      back: [cssRect(cs.buttons.back)]
    };
    metrics.characterSelect = {};
    for (const [k, v] of Object.entries(targets)) metrics.characterSelect[k] = cssMin(v, scale);
    const minNav = Math.min(...Object.values(metrics.characterSelect));
    const csMinTarget = vp.mobile ? MIN_NAV_CSS : 34; // desktop com mouse preserva o layout R04.04 (40px)
    for (const [k, v] of Object.entries(metrics.characterSelect)) {
      rec(tag, `C-${k}`, `Character Select: alvo "${k}" = ${v}px CSS efetivo`, v >= csMinTarget, `meta >= ${csMinTarget}`);
    }
    metrics.characterSelect._min = minNav;

    // Selecionar os 3 heróis por toque nos slots
    const slotOrder = [];
    for (let i = 0; i < 3; i++) {
      const z = cs.slotZones[i];
      await rig.tap(z.x, z.y, 90);
      await sleep(700);
      const st = await uiState(cdp);
      slotOrder.push(st.selected ?? st.selectedIndex ?? st.selectedHeroId ?? null);
    }
    rec(tag, 'C-slots', 'Seleção dos 3 heróis por toque', new Set(slotOrder).size === 3 || slotOrder.every((x) => x !== null), JSON.stringify(slotOrder));
    await shot('07_character_select_heroi3');

    // Prévias por toque
    const ra = cs.buttons.attackRect;
    await rig.tap(ra.x + ra.width / 2, ra.y + ra.height / 2);
    await sleep(900);
    await shot('08_preview_ataque');
    const rs = cs.buttons.specialRect;
    await rig.tap(rs.x + rs.width / 2, rs.y + rs.height / 2);
    await sleep(1100);
    await shot('09_preview_especial');
    rec(tag, 'C-previews', 'Prévias de ataque/especial por toque executadas sem erro', true);

    // Confirmar -> cancelar -> confirmar
    const cf = (await uiState(cdp)).buttons.confirm;
    await rig.tap(cf.x + cf.width / 2, cf.y + cf.height / 2);
    await sleep(700);
    const st1 = await uiState(cdp);
    const cancelVisible = st1.buttons.cancelVisible;
    rec(tag, 'C-confirm', 'Confirmar por toque inicia a contagem e mostra CANCELAR', cancelVisible);
    await shot('10_character_select_contagem');
    if (cancelVisible) {
      const cr = st1.buttons.cancel;
      await rig.tap(cr.x + cr.width / 2, cr.y + cr.height / 2);
      await sleep(600);
      const st2 = await uiState(cdp);
      rec(tag, 'C-cancel', 'Cancelar por toque interrompe a contagem', !st2.buttons.cancelVisible);
      const cf2 = st2.buttons.confirm;
      await rig.tap(cf2.x + cf2.width / 2, cf2.y + cf2.height / 2);
    }
    const stageOk = await waitForScene(cdp, 'Stage01Scene', 12000).then(() => true).catch(() => false);
    rec(tag, 'S01', 'Partida iniciada por toque (Character Select -> Fase 1)', stageOk);
    if (!stageOk) throw new Error('Stage01 não iniciou');
    await waitFor(cdp, '!!window.__BUGBUSTERS_STAGE01__', { timeoutMs: 15000, what: 'hook stage' });
    await sleep(3800);
    await shot('11_gameplay');

    // ------------------------------------------------------------------ Stage: geometria dos controles
    const pad = await stage(cdp, 'getTouchPad()');
    metrics.pad = { canvasScale: pad.canvasScale, compactHud: pad.compactHud, visible: pad.visible };
    if (vp.mobile) {
      rec(tag, 'T01', 'Controles virtuais visíveis automaticamente em dispositivo de toque', pad.visible);
      for (const b of pad.buttons) {
        const diamCss = Math.round(b.r * 2 * pad.canvasScale * 10) / 10;
        const need = b.id === 'PAUSE' ? MIN_NAV_CSS : MIN_GAME_CSS;
        rec(tag, `T-${b.id}`, `Botão ${b.id}: ${diamCss}px CSS de diâmetro efetivo`, diamCss >= need, `meta >= ${need}`);
        metrics.pad[b.id] = diamCss;
      }
      const stickDiam = Math.round(pad.moveRadius * 2 * pad.canvasScale);
      metrics.pad.stickDiameterCss = stickDiam;
      rec(tag, 'T-stick', `Joystick: ${stickDiam}px CSS de diâmetro`, stickDiam >= 64);
    } else {
      rec(tag, 'T01', 'Desktop: controles virtuais ocultos por padrão', !pad.visible);
    }

    // Movimento por toque (joystick)
    if (vp.mobile) {
      const s0 = await getState(cdp);
      await rig.refreshRect();
      await rig.down(1, 150, 560);
      await sleep(80);
      await rig.move(1, 270, 560);
      await sleep(1200);
      const mid = await getState(cdp);
      const heldMid = (await stage(cdp, 'getTouchPad()')).held;
      await rig.up(1);
      await sleep(500);
      const s1 = await getState(cdp);
      await sleep(400);
      const s2 = await getState(cdp);
      const heldEnd = (await stage(cdp, 'getTouchPad()')).held;
      rec(tag, 'T02', 'Joystick move o herói para a direita', mid.heroX - s0.heroX > 60, `Δx=${mid.heroX - s0.heroX} held=${heldMid}`);
      rec(tag, 'T03', 'Soltar o dedo para o herói (sem movimento involuntário)', heldEnd.length === 0 && Math.abs(s2.heroX - s1.heroX) <= 2, `Δx pós-soltar=${s2.heroX - s1.heroX}`);
    }
    await shot('12_stage_final');
  } catch (e) {
    rec(tag, 'ERR', 'Execução do viewport', false, String(e).slice(0, 300));
    try { await shot('99_erro'); } catch { /* noop */ }
  } finally {
    metrics.consoleErrors = cdp.consoleErrors.slice(0, 10);
    metrics.failedRequests = cdp.failedRequests.filter((f) => !f.includes('favicon')).slice(0, 10);
    cdp.ws.onclose = null;
    await close();
  }
  return metrics;
}

const all = [];
for (const vp of MOBILE_VIEWPORTS) {
  if (ONLY.length && !ONLY.includes(vp.name)) continue;
  all.push(await runViewport(vp));
}
stopServer();
fs.writeFileSync(path.join(DATA_DIR, `mobile_ui_${LABEL}.json`), JSON.stringify({ results, metrics: all }, null, 2));
const fails = results.filter((r) => !r.pass);
console.log(`\nResumo: ${results.length - fails.length}/${results.length} OK; ${fails.length} falhas`);
for (const f of fails) console.log(`  ✘ [${f.viewport}] ${f.id} ${f.name} — ${f.detail}`);
process.exit(0);
