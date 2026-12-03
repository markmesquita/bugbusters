/**
 * Helpers compartilhados das validações R03-C3 (breakables + orientação de texto).
 * Todas as ações de jogo usam teclas reais via CDP (Input.dispatchKeyEvent).
 * Teleporte/free-roam são usados APENAS para posicionar o herói nos cenários unitários
 * (a partida integral em scripts/validate-r03-c3-regression.mjs não usa nenhum atalho).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer } from './cdp.mjs';

// R04.04: permite redirecionar as saídas (preserva os artefatos da R03-C3) via R03C3_ART_DIR.
export const ART_DIR = path.resolve(process.env.R03C3_ART_DIR ?? 'artifacts/R03-C3-STAGE01-BREAKABLES-UI-FIX');
export const SCR_DIR = path.join(ART_DIR, 'screenshots');
export const VID_DIR = path.join(ART_DIR, 'videos');
for (const d of [ART_DIR, SCR_DIR, VID_DIR]) fs.mkdirSync(d, { recursive: true });

export async function boot({ port, cdpPort, heroId = 'roberio', freeRoam = true, viewport } = {}) {
  const server = await startServer({ port });
  const { proc, wsUrl } = await launchChrome({
    port: cdpPort,
    url: `http://127.0.0.1:${port}/`,
    userDataDir: `/tmp/bb_r03c3_${cdpPort}`
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  for (let i = 0; i < 80; i++) {
    if (await cdp.eval('!!window.__BUGBUSTERS_GAME__').catch(() => false)) break;
    await sleep(400);
  }
  for (let i = 0; i < 80; i++) {
    if (await cdp.eval(`window.__BUGBUSTERS_GAME__.textures.exists('hero_roberio_r03_atlas__left') && window.__BUGBUSTERS_GAME__.textures.exists('enemy_http_400_atlas__left')`).catch(() => false)) break;
    await sleep(400);
  }
  await sleep(1200);
  if (viewport) await cdp.setViewport(viewport.w, viewport.h);
  await cdp.eval(`(() => { const g = window.__BUGBUSTERS_GAME__; g.scene.getScenes(true).forEach(s => g.scene.stop(s.scene.key)); g.scene.start('Stage01Scene'); })()`);
  for (let i = 0; i < 60; i++) {
    if (await cdp.eval('!!window.__BUGBUSTERS_STAGE01__').catch(() => false)) break;
    await sleep(250);
  }
  await sleep(800);
  if (heroId !== 'roberio') {
    await cdp.eval(`window.__BUGBUSTERS_STAGE01__.switchHero('${heroId}')`);
    await sleep(500);
  }
  if (freeRoam) await cdp.eval(`window.__BUGBUSTERS_STAGE01__.setInspectFreeRoam(true)`);
  const close = () => {
    try { cdp.close(); } catch { /* noop */ }
    try { proc.kill('SIGKILL'); } catch { /* noop */ }
    try { server.kill('SIGKILL'); } catch { /* noop */ }
  };
  return { cdp, close };
}

export const stage = (cdp, expr) => cdp.eval(`window.__BUGBUSTERS_STAGE01__.${expr}`);
export const getState = (cdp) => stage(cdp, 'getState()');
export const teleport = async (cdp, x, y, settleMs = 250) => {
  await stage(cdp, `teleportHero(${x}, ${y})`);
  await sleep(settleMs);
};
export const scene = (cdp, expr) =>
  cdp.eval(`(() => { const sc = window.__BUGBUSTERS_GAME__.scene.getScene('Stage01Scene'); return (${expr}); })()`);

/** Gira o herói para o lado desejado com tecla real e solta (sem andar muito). */
export async function faceDir(cdp, dir, holdMs = 90) {
  const k = dir < 0 ? 'ArrowLeft' : 'ArrowRight';
  await cdp.keyDown(k);
  await sleep(holdMs);
  await cdp.keyUp(k);
  await sleep(60);
}

export async function attackTap(cdp, gapMs = 420) {
  await cdp.tap('KeyZ', 60);
  await sleep(gapMs);
}

export async function specialTap(cdp, waitMs = 900) {
  await cdp.tap('KeyX', 60);
  await sleep(waitMs);
}

export function mp4ToGif(mp4, gif, { fps = 12, width = 640 } = {}) {
  execSync(
    `ffmpeg -y -loglevel error -i "${mp4}" -vf "fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer" "${gif}"`
  );
}

/** Recorta uma região (em px da tela) de um PNG e amplia — usado para mostrar label/texto em detalhe. */
export function cropZoom(src, dst, x, y, w, h, scale = 3) {
  execSync(
    `ffmpeg -y -loglevel error -i "${src}" -vf "crop=${w}:${h}:${x}:${y},scale=iw*${scale}:ih*${scale}:flags=neighbor" "${dst}"`
  );
}

export { sleep };
