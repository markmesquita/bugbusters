/**
 * Biblioteca mínima de automação (Chrome DevTools Protocol) para as validações da R04.
 * Todas as interações usam eventos reais de entrada do navegador (Input.dispatchKeyEvent / dispatchMouseEvent / dispatchTouchEvent).
 */
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KEY_TABLE = {
  Enter: ['Enter', 'Enter', 13],
  Space: [' ', 'Space', 32],
  Escape: ['Escape', 'Escape', 27],
  Backspace: ['Backspace', 'Backspace', 8],
  Tab: ['Tab', 'Tab', 9],
  ArrowUp: ['ArrowUp', 'ArrowUp', 38],
  ArrowDown: ['ArrowDown', 'ArrowDown', 40],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37],
  ArrowRight: ['ArrowRight', 'ArrowRight', 39],
  ShiftLeft: ['Shift', 'ShiftLeft', 16],
  KeyW: ['w', 'KeyW', 87],
  KeyA: ['a', 'KeyA', 65],
  KeyS: ['s', 'KeyS', 83],
  KeyD: ['d', 'KeyD', 68],
  KeyZ: ['z', 'KeyZ', 90],
  KeyX: ['x', 'KeyX', 88],
  F3: ['F3', 'F3', 114]
};

export class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pending = new Map();
    this.held = new Set();
    this.consoleErrors = [];
    this.consoleLogs = [];
    this.failedRequests = [];
    this.frameHandler = null;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (!msg.method) return;
      const p = msg.params;
      if (msg.method === 'Inspector.targetCrashed') {
        console.error('!! PÁGINA CRASHOU (Inspector.targetCrashed)');
        process.exit(3);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        this.consoleErrors.push(p?.exceptionDetails?.exception?.description || p?.exceptionDetails?.text || 'exception');
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (p.type === 'error') this.consoleErrors.push(`console.error: ${text}`);
        else if (p.type === 'warning') this.consoleLogs.push(`warn: ${text}`);
      } else if (msg.method === 'Network.responseReceived') {
        if (p.response.status >= 400) this.failedRequests.push(`${p.response.status} ${p.response.url}`);
      } else if (msg.method === 'Page.screencastFrame') {
        this.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
        if (this.frameHandler) this.frameHandler(p);
      }
    };
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
    await this.send('Inspector.enable').catch(() => {});
    this.ws.onclose = () => {
      console.error('!! WebSocket CDP fechado (navegador encerrou)');
      process.exit(4);
    };
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(`JS error: ${JSON.stringify(res.exceptionDetails)}`);
    return res.result?.value;
  }

  async setViewport(width, height, mobile = false, deviceScaleFactor = 1) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
    if (mobile) await this.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  }

  async screenshot(outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
    return outPath;
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
  }

  // ---- teclado
  async keyDown(name) {
    if (this.held.has(name)) return;
    const [key, code, vk] = KEY_TABLE[name];
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk
    });
    this.held.add(name);
  }

  async keyUp(name) {
    if (!this.held.has(name)) return;
    const [key, code, vk] = KEY_TABLE[name];
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: vk,
      nativeVirtualKeyCode: vk
    });
    this.held.delete(name);
  }

  async tap(name, holdMs = 70) {
    await this.keyDown(name);
    await sleep(holdMs);
    await this.keyUp(name);
  }

  async releaseAll() {
    for (const k of [...this.held]) await this.keyUp(k);
  }

  /** Digita texto com eventos de teclado reais (inclui o caractere em `text`). */
  async typeText(text, delay = 45) {
    for (const ch of text) {
      const upper = ch.toUpperCase();
      const vk = upper.charCodeAt(0);
      const code = /[a-z]/i.test(ch) ? `Key${upper}` : ch === ' ' ? 'Space' : `Digit${ch}`;
      await this.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: ch,
        code,
        text: ch,
        unmodifiedText: ch,
        windowsVirtualKeyCode: vk,
        nativeVirtualKeyCode: vk
      });
      await this.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: ch,
        code,
        windowsVirtualKeyCode: vk,
        nativeVirtualKeyCode: vk
      });
      await sleep(delay);
    }
  }

  // ---- mouse / touch
  async mouseMove(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  }

  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(40);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }

  async touchTap(x, y) {
    await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await sleep(60);
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  // ---- gravação contínua (screencast com timestamps reais)
  async startRecording(everyNthFrame = 1) {
    this.frames = [];
    this.frameHandler = (p) => this.frames.push({ ts: p.metadata.timestamp, data: p.data });
    await this.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame });
  }

  async stopRecording(outMp4, fps = 30) {
    await this.send('Page.stopScreencast').catch(() => {});
    this.frameHandler = null;
    const frames = this.frames || [];
    if (frames.length < 2) return { frames: frames.length, durationSec: 0 };
    const dir = `/tmp/bb_rec_${Date.now()}`;
    fs.mkdirSync(dir, { recursive: true });
    const lines = [];
    frames.forEach((f, i) => {
      const fp = path.join(dir, `f_${String(i).padStart(6, '0')}.jpg`);
      fs.writeFileSync(fp, Buffer.from(f.data, 'base64'));
      const dur = i < frames.length - 1 ? Math.max(0.001, frames[i + 1].ts - f.ts) : 0.1;
      lines.push(`file '${fp}'`, `duration ${dur.toFixed(4)}`);
    });
    lines.push(`file '${path.join(dir, `f_${String(frames.length - 1).padStart(6, '0')}.jpg`)}'`);
    fs.writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));
    fs.mkdirSync(path.dirname(outMp4), { recursive: true });
    execSync(
      `ffmpeg -y -loglevel error -f concat -safe 0 -i ${path.join(dir, 'list.txt')} -vf "fps=${fps},scale=1280:-2,format=yuv420p" -c:v libx264 -preset veryfast -crf 24 ${outMp4}`
    );
    fs.rmSync(dir, { recursive: true, force: true });
    const durationSec = frames[frames.length - 1].ts - frames[0].ts;
    return { frames: frames.length, durationSec };
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* noop */
    }
  }
}

export async function launchChrome({
  port, url, userDataDir, width = 1280, height = 720, extraFlags = [],
  preserveUserDataDir = false
}) {
  if (!preserveUserDataDir) fs.rmSync(userDataDir, { recursive: true, force: true });
  const proc = spawn(
    process.env.CHROME_PATH || 'google-chrome',
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      `--window-size=${width},${height}`,
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      ...extraFlags,
      url
    ],
    { stdio: 'ignore' }
  );
  const host = new URL(url).host;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.url.includes(host.split(':')[1] ?? host));
      if (page?.webSocketDebuggerUrl) return { proc, wsUrl: page.webSocketDebuggerUrl };
    } catch {
      /* aguardando */
    }
    await sleep(250);
  }
  proc.kill();
  throw new Error('Timeout aguardando Chrome CDP');
}

export const uiState = (cdp) =>
  cdp.eval(`(() => {
    const g = window.__BUGBUSTERS_GAME__;
    if (!g) return null;
    const active = g.scene.getScenes(true).map(s => s.scene.key);
    const key = active.find(k => ['IntroScene','TitleScene','MainMenuScene','CharacterSelectScene','Stage01Scene','PreloadScene'].includes(k)) || active[0];
    const sc = g.scene.getScene(key);
    const base = { activeScenes: active, key };
    if (sc && typeof sc.getDebugState === 'function') return { ...base, ...sc.getDebugState() };
    return base;
  })()`);

export async function waitForScene(cdp, key, timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const st = await uiState(cdp).catch(() => null);
    if (st && st.activeScenes?.includes(key)) return st;
    await sleep(100);
  }
  throw new Error(`Timeout aguardando cena ${key}`);
}

/** Sobe o Vite (dev ou preview do build) em processo filho e aguarda HTTP 200. */
export async function startServer({ port, mode = 'dev' }) {
  const args = mode === 'preview' ? ['preview', '--port', String(port), '--host', '127.0.0.1', '--strictPort'] : ['--port', String(port), '--host', '127.0.0.1', '--strictPort'];
  const proc = spawn('node_modules/.bin/vite', args, { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/`);
      if (r.ok) return proc;
    } catch {
      /* aguardando */
    }
    await sleep(250);
  }
  proc.kill();
  throw new Error('Servidor Vite não iniciou');
}
