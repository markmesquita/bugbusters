#!/usr/bin/env node
/**
 * R03-C4 — Medição de desempenho (frame time por rAF, FPS do Phaser e heap JS) com a Fase 1 em andamento por TOQUE.
 * Cenários: viewport de celular emulado (844x390 DPR2) sem throttle e com CPU throttling 4x e 6x (PROXY de aparelho mais fraco).
 * LIMITAÇÃO: medição em Chrome headless no Mac do desenvolvimento; NÃO representa hardware real de celular.
 * Uso: node scripts/measure-r03-c4-performance.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, stopServer, sleep, TouchRig, DATA_DIR, waitFor, getState, stage, startStageDirect } from './lib/r03c4.mjs';
import { waitForScene } from './lib/cdp.mjs';

const SCENARIOS = [
  { name: 'phone_844x390_cpu1x', vp: [844, 390], mobile: true, dsf: 2, cpu: 1 },
  { name: 'phone_844x390_cpu4x', vp: [844, 390], mobile: true, dsf: 2, cpu: 4 },
  { name: 'phone_844x390_cpu6x', vp: [844, 390], mobile: true, dsf: 2, cpu: 6 },
  { name: 'desktop_1280x720_cpu1x', vp: [1280, 720], mobile: false, dsf: 1, cpu: 1 }
];
const MEASURE_MS = 25000;
const out = [];

for (const sc of SCENARIOS) {
  const { cdp, close } = await openGame({ session: `perf_${sc.name}`, viewport: sc.vp, mobile: sc.mobile, dsf: sc.dsf });
  const row = { scenario: sc.name, viewport: sc.vp, dsf: sc.dsf, cpuThrottle: sc.cpu };
  try {
    await waitForScene(cdp, 'TitleScene', 60000);
    await startStageDirect(cdp, 'roberio');
    if (sc.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: sc.cpu });
    await cdp.eval(`(() => {
      window.__perf = { deltas: [], last: performance.now(), running: true };
      const loop = (t) => { if (!window.__perf.running) return; window.__perf.deltas.push(t - window.__perf.last); window.__perf.last = t; requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    })()`);
    const heap0 = await cdp.eval(`performance.memory ? performance.memory.usedJSHeapSize : null`);
    // Jogador: corre para a direita por toque (joystick + CORRER) e ataca em intervalos — carga representativa.
    const rig = new TouchRig(cdp);
    await rig.refreshRect();
    const geo = await stage(cdp, 'getTouchPad()');
    const runB = geo.buttons.find((b) => b.id === 'RUN');
    const atkB = geo.buttons.find((b) => b.id === 'ATTACK');
    const t0 = Date.now();
    let nextAtk = 0;
    let flip = 1;
    let nextFlip = Date.now() + 3500;
    await rig.down(1, geo.moveCenter.x, geo.moveCenter.y);
    await rig.move(1, geo.moveCenter.x + geo.moveRadius * 0.9, geo.moveCenter.y);
    await rig.down(2, runB.cx, runB.cy);
    while (Date.now() - t0 < MEASURE_MS) {
      if (Date.now() > nextFlip) {
        flip = -flip;
        await rig.move(1, geo.moveCenter.x + flip * geo.moveRadius * 0.9, geo.moveCenter.y);
        nextFlip = Date.now() + 3500;
      }
      if (Date.now() > nextAtk) {
        await rig.down(3, atkB.cx, atkB.cy);
        await sleep(70);
        await rig.up(3);
        nextAtk = Date.now() + 500;
      }
      await sleep(50);
    }
    await rig.up(2);
    await rig.up(1);
    const stats = await cdp.eval(`(() => {
      const d = window.__perf.deltas.slice(5); window.__perf.running = false;
      const s = d.slice().sort((a, b) => a - b);
      const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
      const mean = d.reduce((a, b) => a + b, 0) / d.length;
      return { frames: d.length, meanMs: +mean.toFixed(2), p50Ms: +q(0.5).toFixed(2), p95Ms: +q(0.95).toFixed(2), p99Ms: +q(0.99).toFixed(2), maxMs: +s[s.length - 1].toFixed(2),
        over33msPct: +(100 * d.filter((x) => x > 33.4).length / d.length).toFixed(2), over50msPct: +(100 * d.filter((x) => x > 50).length / d.length).toFixed(2),
        fpsMean: +(1000 / mean).toFixed(1), phaserFps: Math.round(window.__BUGBUSTERS_GAME__.loop.actualFps) };
    })()`);
    const heap1 = await cdp.eval(`performance.memory ? performance.memory.usedJSHeapSize : null`);
    const st = await getState(cdp);
    Object.assign(row, stats, {
      heapStartMB: heap0 ? +(heap0 / 1048576).toFixed(1) : null,
      heapEndMB: heap1 ? +(heap1 / 1048576).toFixed(1) : null,
      heroXEnd: st.heroX,
      consoleErrors: (cdp.consoleErrors ?? []).length
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
  } catch (e) {
    row.error = String(e);
  } finally {
    await close();
  }
  console.log(JSON.stringify(row));
  out.push(row);
}
await stopServer();
fs.writeFileSync(path.join(DATA_DIR, 'performance.json'), JSON.stringify({ measuredAt: new Date().toISOString(), method: 'rAF deltas + performance.memory em Chrome headless (macOS); CPU throttling = proxy', measureMs: MEASURE_MS, scenarios: out }, null, 2));
process.exit(0);
