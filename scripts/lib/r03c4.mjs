/**
 * Helpers R03-C4 (mobile/touch). Entrada via eventos REAIS de toque do navegador (CDP Input.dispatchTouchEvent),
 * com emulação de dispositivo móvel (Emulation.setDeviceMetricsOverride mobile=true + touch emulation).
 * LIMITAÇÃO: é emulação do Chrome desktop — não equivale a Safari iOS nem a hardware físico.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openGame, ensureServer, stopServer, sleep } from './r0404.mjs';

export const ART_DIR = path.resolve('artifacts/R03-C4-CAMERA-NPC-MOBILE-EXPERIENCE');
export const SCR_DIR = path.join(ART_DIR, 'screenshots');
export const VID_DIR = path.join(ART_DIR, 'videos');
export const DATA_DIR = path.join(ART_DIR, 'data');
for (const d of [ART_DIR, SCR_DIR, VID_DIR, DATA_DIR]) fs.mkdirSync(d, { recursive: true });

export { openGame, ensureServer, stopServer, sleep };

export const MOBILE_VIEWPORTS = [
  { name: 'phone_667x375', w: 667, h: 375, mobile: true },
  { name: 'phone_812x375', w: 812, h: 375, mobile: true },
  { name: 'phone_844x390', w: 844, h: 390, mobile: true },
  { name: 'phone_932x430', w: 932, h: 430, mobile: true },
  { name: 'tablet_1024x768', w: 1024, h: 768, mobile: true },
  { name: 'desktop_1280x720', w: 1280, h: 720, mobile: false },
  { name: 'desktop_1920x1080', w: 1920, h: 1080, mobile: false }
];

/** Retângulo CSS do canvas (para converter coordenadas lógicas 1280x720 -> px CSS). */
export async function canvasRect(cdp) {
  return cdp.eval(`(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, iw: innerWidth, ih: innerHeight }; })()`);
}

export const toCss = (rect, lx, ly) => ({ x: rect.left + (lx * rect.width) / 1280, y: rect.top + (ly * rect.height) / 720 });

/** Equipamento de multitouch: mantém os dedos ativos e envia o conjunto completo a cada evento. */
export class TouchRig {
  constructor(cdp) {
    this.cdp = cdp;
    this.points = new Map(); // id -> {x,y} (CSS)
    this.rect = null;
  }

  async refreshRect() {
    this.rect = await canvasRect(this.cdp);
    return this.rect;
  }

  list() {
    return [...this.points.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 12, radiusY: 12, force: 1 }));
  }

  async down(id, lx, ly) {
    if (!this.rect) await this.refreshRect();
    this.points.set(id, toCss(this.rect, lx, ly));
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: this.list() });
  }

  async move(id, lx, ly) {
    if (!this.points.has(id)) return;
    this.points.set(id, toCss(this.rect, lx, ly));
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: this.list() });
  }

  async up(id) {
    if (!this.points.has(id)) return;
    const p = this.points.get(id);
    this.points.delete(id);
    // Empiricamente (Chrome 1xx): touchEnd libera exatamente os pontos listados (changedTouches).
    await this.cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [{ id, x: p.x, y: p.y, radiusX: 12, radiusY: 12, force: 0 }]
    });
  }

  async cancelAll() {
    this.points.clear();
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  }

  async tap(lx, ly, holdMs = 80, id = 1) {
    await this.down(id, lx, ly);
    await sleep(holdMs);
    await this.up(id);
  }
}

export const stage = (cdp, expr) => cdp.eval(`window.__BUGBUSTERS_STAGE01__.${expr}`);
export const getState = (cdp) => stage(cdp, 'getState()');

/** Espera condicional (sem tempo fixo) com timeout e mensagem de diagnóstico. */
export async function waitFor(cdp, predicateExpr, { timeoutMs = 15000, pollMs = 150, what = 'condição' } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const ok = await cdp.eval(`(() => { try { return !!(${predicateExpr}); } catch (e) { return false; } })()`).catch(() => false);
    if (ok) return Date.now() - t0;
    await sleep(pollMs);
  }
  throw new Error(`timeout (${timeoutMs}ms) aguardando ${what}: ${predicateExpr}`);
}

/** Inicia a Fase 1 diretamente (atalho de teste) e espera o hook de telemetria. */
export async function startStageDirect(cdp, heroId = 'roberio') {
  await waitFor(cdp, `window.__BUGBUSTERS_GAME__ && window.__BUGBUSTERS_GAME__.textures.exists('hero_roberio_r03_atlas__left')`, {
    timeoutMs: 60000,
    what: 'carregamento de texturas'
  });
  await cdp.eval(`(() => { const g = window.__BUGBUSTERS_GAME__; g.scene.getScenes(true).forEach(s => g.scene.stop(s.scene.key)); g.scene.start('Stage01Scene'); })()`);
  await waitFor(cdp, `!!window.__BUGBUSTERS_STAGE01__`, { timeoutMs: 20000, what: 'hook Stage01' });
  await sleep(500);
  if (heroId !== 'roberio') {
    await stage(cdp, `switchHero('${heroId}')`);
    await sleep(500);
  }
}
