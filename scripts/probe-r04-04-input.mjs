#!/usr/bin/env node
/**
 * Mede a geometria do input de identificação (canvas, container DOM do Phaser, input, painel) em várias
 * viewports. Uso: node scripts/probe-r04-04-input.mjs [tag]   (tag = "before" | "after")
 */
import path from 'node:path';
import { openGame, titleToMenu, menuToIdentification, shot, sleep, writeJson, stopServer, SCR_DIR } from './lib/r0404.mjs';

const tag = process.argv[2] ?? 'before';
const VIEWPORTS = [
  { id: '1280x720', vp: [1280, 720] },
  { id: '1920x1080', vp: [1920, 1080] },
  { id: '1366x768', vp: [1366, 768] },
  { id: '1000x800', vp: [1000, 800] },
  { id: '1600x700', vp: [1600, 700] },
  { id: 'dpr2_1280x720', vp: [1280, 720], dsf: 2 },
  { id: 'mobile_844x390', vp: [844, 390], mobile: true, dsf: 3 }
];

const MEASURE = `(() => {
  const g = window.__BUGBUSTERS_GAME__;
  const sc = g.scene.getScene('MainMenuScene');
  const cv = document.querySelector('canvas').getBoundingClientRect();
  const inp = document.querySelector('input[data-testid="player-name"]');
  const ir = inp ? inp.getBoundingClientRect() : null;
  const cont = g.domContainer ? g.domContainer.getBoundingClientRect() : null;
  const dbg = sc.getDebugState();
  const rows = dbg.rowRects;
  const s = cv.width / 1280;
  const panelL = cv.left + dbg.panel.x * s, panelR = panelL + dbg.panel.width * s;
  const btn = rows[0] ? { l: cv.left + rows[0].x * s, r: cv.left + (rows[0].x + rows[0].width) * s, t: cv.top + rows[0].y * s } : null;
  const cs = g.domContainer ? getComputedStyle(g.domContainer) : null;
  return {
    vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, scale: s,
    canvas: { l: cv.left, t: cv.top, w: cv.width, h: cv.height },
    container: cont && { l: cont.left, t: cont.top, w: cont.width, h: cont.height, transform: cs.transform, origin: cs.transformOrigin, pos: cs.position, display: cs.display },
    input: ir && { l: ir.left, r: ir.right, t: ir.top, b: ir.bottom, w: ir.width, h: ir.height },
    panel: { l: panelL, r: panelR, w: panelR - panelL },
    firstButton: btn,
    insideViewport: ir ? (ir.left >= 0 && ir.right <= innerWidth && ir.top >= 0 && ir.bottom <= innerHeight) : null,
    insidePanel: ir ? (ir.left >= panelL - 1 && ir.right <= panelR + 1) : null,
    insideCanvas: ir ? (ir.left >= cv.left - 1 && ir.right <= cv.left + cv.width + 1 && ir.top >= cv.top - 1 && ir.bottom <= cv.top + cv.height + 1) : null,
    parentDisplay: getComputedStyle(document.getElementById('app')).display
  };
})()`;

const out = [];
for (const v of VIEWPORTS) {
  const { cdp, close } = await openGame({ session: `probe_${v.id}`, viewport: v.vp, mobile: v.mobile, dsf: v.dsf ?? 1 });
  try {
    await titleToMenu(cdp);
    await menuToIdentification(cdp);
    await sleep(500);
    const m = await cdp.eval(MEASURE);
    out.push({ id: v.id, ...m });
    await shot(cdp, `input_${tag}_${v.id}.png`);
    console.log(v.id, JSON.stringify({ input: m.input, panel: m.panel, canvas: m.canvas, container: m.container, inV: m.insideViewport, inP: m.insidePanel }));
  } catch (e) {
    console.log(v.id, 'ERRO', e.message);
    out.push({ id: v.id, error: e.message });
  } finally {
    await close();
  }
}
writeJson(`input_probe_${tag}.json`, out);
stopServer();
console.log('screenshots em', path.relative(process.cwd(), SCR_DIR));
