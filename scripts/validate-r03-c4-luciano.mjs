#!/usr/bin/env node
/**
 * R03-C4 — Evento do Luciano (Rádio RDM → autorização → Blindado PLAC → apoio → saída), sem duplicação e sem softlock.
 * Uso: R03C3_ART_DIR=artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE node scripts/validate-r03-c4-luciano.mjs [--video]
 * Cenários: (A) prop real RADIO_RDM coletada com teclas reais; (B) herói à esquerda correndo; (C) herói à direita recuando
 * + segundo acionamento durante o evento (deve ser ignorado). Instrumentação declarada: teleportHero (posicionar).
 */
import fs from 'node:fs';
import path from 'node:path';
import { boot, getState, stage, teleport, sleep, SCR_DIR, VID_DIR, ART_DIR } from './lib/r03c3.mjs';

const VIDEO = process.argv.includes('--video');
const DATA = path.join(ART_DIR, 'data');
fs.mkdirSync(DATA, { recursive: true });

async function sampleUntil(cdp, done, timeoutMs, onTick) {
  const t0 = Date.now();
  const rows = [];
  let offscreen = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  while (Date.now() - t0 < timeoutMs) {
    const s = await getState(cdp);
    const hx = s.invariants.heroScreenX;
    minX = Math.min(minX, hx);
    maxX = Math.max(maxX, hx);
    if (!s.invariants.heroOnScreen) offscreen++;
    rows.push({ t: Date.now() - t0, luciano: s.npcLifecycle.luciano, earlyExit: (s.npcEvents ?? []).some((n) => n.id === 'luciano' && n.earlyExit), hx, hp: s.hp, enemies: s.activeEnemies });
    if (onTick) await onTick(s, Date.now() - t0);
    if (done(s)) return { ok: true, ms: Date.now() - t0, rows, offscreen, range: [minX, maxX] };
    await sleep(250);
  }
  return { ok: false, ms: Date.now() - t0, rows, offscreen, range: [minX, maxX] };
}

async function scenario(id, idx, fn) {
  const res = { id, checks: [] };
  const { cdp, close } = await boot({ port: 5900 + idx, cdpPort: 9900 + idx, heroId: 'roberio', freeRoam: false });
  const chk = (name, pass, detail = '') => res.checks.push({ name, pass: Boolean(pass), detail });
  try {
    if (VIDEO && idx === 0) await cdp.startRecording(1);
    await fn(cdp, res, chk);
    res.consoleErrors = cdp.consoleErrors ?? [];
    chk('Sem erros de console', res.consoleErrors.length === 0, String(res.consoleErrors.length));
    if (VIDEO && idx === 0) res.video = await cdp.stopRecording(path.join(VID_DIR, 'evento_luciano_prop_real.mp4'), 24);
  } catch (e) {
    res.error = String(e);
    chk('Execução sem exceção', false, String(e));
  } finally {
    cdp.ws.onclose = null;
    close();
    await sleep(700);
  }
  const failed = res.checks.filter((c) => !c.pass);
  console.log(`${failed.length ? '✘' : '✔'} ${id}: ${res.checks.length - failed.length}/${res.checks.length}` + (failed.length ? ' — ' + failed.map((f) => `${f.name} (${f.detail})`).join(' | ') : ''));
  return res;
}

async function evaluate(cdp, res, chk, label) {
  const log = await stage(cdp, 'getNpcEventLog()');
  const st = log.filter((e) => e.npc === 'luciano' && e.event === 'state').map((e) => e.detail);
  const radioCues = log.filter((e) => e.npc === 'luciano' && e.event === 'cue' && e.detail === 'luciano_radio_command').length;
  const lines = log.filter((e) => e.npc === 'luciano' && e.event === 'line').map((e) => e.detail);
  const s = await getState(cdp);
  res.log = log.filter((e) => e.npc === 'luciano');
  res.flags = s.npcFlags;
  res.lines = lines;
  chk(`${label}: ciclo de estados completo`, ['ENTERING', 'APPROACHING', 'PRESENTING', 'ACTIVE', 'FAREWELL', 'LEAVING', 'COMPLETED'].every((n) => st.includes(n)), st.join('>'));
  chk(`${label}: Rádio RDM/Blindado acionado exatamente 1 vez`, radioCues === 1, `cues=${radioCues}`);
  chk(`${label}: fala existente exibida 1 vez (sem falas novas)`, lines.length === 1, lines.join(','));
  const entering = log.find((e) => e.npc === 'luciano' && e.detail === 'COMPLETED')?.tMs;
  res.dwellMs = entering ?? null;
  chk(`${label}: permanência >= 20 s (ou saída antecipada)`, (entering ?? 0) >= 20000 || res.earlyExit, `${entering}ms earlyExit=${res.earlyExit}`);
  chk(`${label}: estado final sem flags presas`, s.npcFlags.rdmStrikeActive === false, JSON.stringify(s.npcFlags));
  const x0 = s.heroX;
  await cdp.keyDown('ArrowRight');
  await sleep(1400);
  await cdp.keyUp('ArrowRight');
  await sleep(300);
  const s2 = await getState(cdp);
  chk(`${label}: herói continua controlável após o evento`, s2.heroX - x0 > 30, `${x0}->${s2.heroX}`);
}

const all = [];

all.push(
  await scenario('A_prop_real_RADIO_RDM', 0, async (cdp, res, chk) => {
    // Prop real: caixa destrutível "prop_z2_case_rdm" (dropItemType RADIO_RDM, x=4140; public/assets/maps/stage01_map.json).
    // Para chegar até ela sem violar os portões, a progressão da Zona 1/2 é percorrida com a instrumentação DECLARADA
    // (teleportHero/damageAllEnemies para "vencer" ondas); a quebra da caixa e a coleta usam TECLAS REAIS.
    await teleport(cdp, 460, 600, 500);
    await stage(cdp, 'damageAllEnemies(999)');
    await sleep(1200);
    await stage(cdp, 'damageAllEnemies(999)');
    await sleep(1800);
    await teleport(cdp, 2440, 600, 400);
    let cleared = 0;
    let lastClear = -99999;
    const prog = await sampleUntil(
      cdp,
      (st) => st.npcLifecycle.renata === 'COMPLETED' || st.progressionState.includes('ZONE3') || st.progressionState.includes('GATE'),
      140000,
      async (st, t) => {
        if (st.activeEnemies > 0 && t - lastClear > 9000 && cleared < 6 && (st.npcFlags.joaoMechanicsDone || st.npcLifecycle.renata !== 'IDLE')) {
          lastClear = t;
          cleared++;
          await stage(cdp, 'damageAllEnemies(999)');
        }
      }
    );
    res.prelude = { ok: prog.ok, ms: prog.ms, cleared };
    chk('Prelúdio (Zonas 1-2, João e Renata) concluído', prog.ok, `${prog.ms}ms`);
    await sleep(1500);
    await teleport(cdp, 4030, 496, 700);
    await cdp.keyDown('ArrowRight');
    await sleep(120);
    await cdp.keyUp('ArrowRight');
    let radio = null;
    for (let i = 0; i < 14 && !radio; i++) {
      await cdp.tap('KeyZ', 60);
      await sleep(450);
      const s = await getState(cdp);
      radio = s.collectibles.find((c) => String(c.type).includes('RADIO')) ?? null;
    }
    res.radioCollectible = radio;
    chk('Caixa quebrada por ataques reais solta o Rádio RDM', Boolean(radio), JSON.stringify(radio));
    let triggered = false;
    const lucianoBefore = (await getState(cdp)).npcLifecycle.luciano;
    if (radio) {
      await cdp.keyDown('ArrowRight');
      for (let i = 0; i < 60; i++) {
        const s = await getState(cdp);
        if (s.npcLifecycle.luciano !== lucianoBefore || s.pickedUp.some((p) => String(p.type ?? p).includes('RADIO'))) {
          triggered = true;
          break;
        }
        await sleep(150);
      }
      await cdp.keyUp('ArrowRight');
    }
    if (!triggered) {
      res.notes = ['Prop RADIO_RDM não encontrada/coletada por teclas; usado o mesmo caminho via hook triggerLucianoRdm'];
      await stage(cdp, 'triggerLucianoRdm()');
    }
    chk('Evento disparado ao coletar o Rádio RDM (teclas reais)', triggered, radio ? `x=${radio.x}` : 'sem rádio');
    const r = await sampleUntil(cdp, (s) => s.npcLifecycle.luciano === 'COMPLETED', 60000);
    res.sample = { ms: r.ms, offscreen: r.offscreen, range: r.range };
    res.earlyExit = r.rows.some((x) => x.earlyExit);
    chk('Luciano concluiu', r.ok, `${r.ms}ms`);
    chk('Herói nunca fora da tela', r.offscreen === 0, `range=${r.range}`);
    await cdp.screenshot(path.join(SCR_DIR, 'luciano_A_fim.png')).catch(() => {});
    await evaluate(cdp, res, chk, 'A');
  })
);

for (const [idx, cfg] of [[1, { id: 'B_heroi_esquerda_correndo', x: 300, behavior: 'run' }], [2, { id: 'C_heroi_direita_recuando_duplo_acionamento', x: 3800, behavior: 'back' }]]) {
  all.push(
    await scenario(cfg.id, idx, async (cdp, res, chk) => {
      await teleport(cdp, cfg.x, 600, 600);
      await stage(cdp, 'triggerLucianoRdm()');
      let second = false;
      let behaved = false;
      const r = await sampleUntil(
        cdp,
        (s) => s.npcLifecycle.luciano === 'COMPLETED',
        60000,
        async (s, t) => {
          if (t > 1500 && !behaved) {
            behaved = true;
            void (async () => {
              if (cfg.behavior === 'run') {
                await cdp.keyDown('ArrowRight');
                await cdp.keyDown('ShiftLeft');
                await sleep(6000);
                await cdp.keyUp('ShiftLeft');
                await cdp.keyUp('ArrowRight');
              } else {
                await cdp.keyDown('ArrowLeft');
                await sleep(6000);
                await cdp.keyUp('ArrowLeft');
              }
            })().catch(() => {});
          }
          if (cfg.id.startsWith('C') && !second && t > 4000) {
            second = true;
            await stage(cdp, 'triggerLucianoRdm()'); // segundo acionamento durante o evento: deve ser ignorado
          }
        }
      );
      res.sample = { ms: r.ms, offscreen: r.offscreen, range: r.range };
      res.earlyExit = r.rows.some((x) => x.earlyExit);
      chk('Luciano concluiu', r.ok, `${r.ms}ms`);
      chk('Herói nunca fora da tela', r.offscreen === 0, `range=${r.range}`);
      await evaluate(cdp, res, chk, cfg.id[0]);
    })
  );
}

const total = all.flatMap((r) => r.checks);
console.log(`\nResumo: ${total.filter((c) => c.pass).length}/${total.length} verificações OK em ${all.length} cenários`);
fs.writeFileSync(path.join(DATA, 'luciano_event.json'), JSON.stringify(all, null, 2));
process.exit(0);
