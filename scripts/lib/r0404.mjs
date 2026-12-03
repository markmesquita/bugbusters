/**
 * Helpers compartilhados das validações R04.04 (identificação, CharacterSelect, VFX do Mark, regressão).
 * Todas as ações usam eventos reais de entrada via CDP (teclado/mouse/toque).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Cdp, launchChrome, sleep, startServer, uiState, waitForScene } from './cdp.mjs';

export const ART_DIR = path.resolve(process.env.R0404_ART_DIR ?? 'artifacts/R04.04-CHARACTER-SELECT-AND-POLISH');
export const SCR_DIR = path.join(ART_DIR, 'screenshots');
export const VID_DIR = path.join(ART_DIR, 'videos');
for (const d of [ART_DIR, SCR_DIR, VID_DIR]) fs.mkdirSync(d, { recursive: true });

export { sleep, uiState, waitForScene, Cdp };

const INIT_SCRIPT = `
  (() => {
    const pad = { connected: true, id: 'Virtual Pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    window.__padOn = false;
    navigator.getGamepads = () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]);
  })();
`;

let serverProc = null;
let serverPort = 0;
let nextCdpPort = 9500 + Math.floor(Math.random() * 200);

/** Sobe o Vite uma única vez por processo. */
export async function ensureServer(port = 5400 + Math.floor(Math.random() * 300)) {
  if (serverProc) return serverPort;
  serverPort = port;
  serverProc = await startServer({ port });
  process.on('exit', () => {
    try { serverProc?.kill('SIGKILL'); } catch { /* noop */ }
  });
  return serverPort;
}

export function stopServer() {
  try { serverProc?.kill('SIGKILL'); } catch { /* noop */ }
  serverProc = null;
}

export async function openGame({
  session,
  query = '?skipIntro=1',
  viewport = [1280, 720],
  mobile = false,
  dsf = 1,
  media = null,
  gamepad = true
} = {}) {
  const port = await ensureServer();
  const cdpPort = nextCdpPort++;
  const base = `http://127.0.0.1:${port}/`;
  const { proc, wsUrl } = await launchChrome({
    port: cdpPort,
    url: base,
    userDataDir: `/tmp/bb_r0404_${session}_${cdpPort}`,
    width: viewport[0],
    height: viewport[1]
  });
  const cdp = new Cdp(wsUrl);
  await cdp.connect();
  await cdp.setViewport(viewport[0], viewport[1], mobile, dsf);
  if (gamepad) await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT_SCRIPT });
  if (media) await cdp.send('Emulation.setEmulatedMedia', { features: media });
  await cdp.navigate(base + query);
  await sleep(300);
  const close = async () => {
    cdp.ws.onclose = null;
    cdp.close();
    try { proc.kill('SIGKILL'); } catch { /* noop */ }
    await sleep(250);
  };
  return { cdp, close, base };
}

export async function waitUntil(fn, timeoutMs = 8000, step = 80) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const v = await fn();
      if (v) return v;
    } catch { /* ainda não pronto */ }
    await sleep(step);
  }
  return null;
}

export const canvasRect = (cdp) =>
  cdp.eval(`(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { l: c.left, t: c.top, w: c.width, h: c.height }; })()`);

/** Converte coordenadas lógicas (1280×720) em coordenadas de cliente. */
export async function toClient(cdp, gx, gy) {
  const r = await canvasRect(cdp);
  const s = r.w / 1280;
  return { x: r.l + gx * s, y: r.t + gy * s };
}

export const ui = (cdp) => uiState(cdp);

/** Title → Menu principal (Enter real). */
export async function titleToMenu(cdp) {
  await waitForScene(cdp, 'TitleScene', 25000);
  await sleep(900);
  await cdp.tap('Enter');
  await waitForScene(cdp, 'MainMenuScene', 6000);
  await sleep(1400);
}

export const waitPage = (cdp, page, timeout = 5000) =>
  waitUntil(async () => {
    const s = await ui(cdp);
    return s?.page === page && !s?.pageBusy;
  }, timeout);

/** Menu → página de identificação (primeira opção do menu). */
export async function menuToIdentification(cdp) {
  await cdp.tap('Enter');
  const ok = await waitPage(cdp, 'start');
  await sleep(650);
  return ok;
}

export const shot = (cdp, name) => cdp.screenshot(path.join(SCR_DIR, name));

export async function padPress(cdp, idx, ms = 130) {
  await cdp.eval(`window.__padOn = true; window.__pad.buttons[${idx}].pressed = true; window.__pad.buttons[${idx}].value = 1;`);
  await sleep(ms);
  await cdp.eval(`window.__pad.buttons[${idx}].pressed = false; window.__pad.buttons[${idx}].value = 0;`);
  await sleep(110);
}
export const PAD = { A: 0, B: 1, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

export function writeJson(name, data) {
  fs.writeFileSync(path.join(ART_DIR, name), JSON.stringify(data, null, 2));
}
