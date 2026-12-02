#!/usr/bin/env node
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ART_DIR = path.resolve('artifacts/R03-C2-STAGE01-LEVEL-DESIGN');
const PREV_DIR = path.join(ART_DIR, 'screenshots');
fs.mkdirSync(PREV_DIR, { recursive: true });

const PORT = 4177;
const CDP_PORT = 9227;
const BASE_URL = `http://127.0.0.1:${PORT}/`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pending = new Map();
    this.events = [];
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
      } else if (msg.method) {
        this.events.push(msg);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJS(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`JS error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }
  async screenshot(outPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
  }
  async dispatchKey(type, key, code, keyCode) {
    await this.send('Input.dispatchKeyEvent', {
      type,
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
  }
  async tapKey(key, code, keyCode, holdMs = 80) {
    await this.dispatchKey('keyDown', key, code, keyCode);
    await sleep(holdMs);
    await this.dispatchKey('keyUp', key, code, keyCode);
    await sleep(60);
  }
  close() {
    this.ws.close();
  }
}

const KEYS = {
  Enter: ['Enter', 'Enter', 13],
  ArrowRight: ['ArrowRight', 'ArrowRight', 39],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37],
  ArrowUp: ['ArrowUp', 'ArrowUp', 38],
  ArrowDown: ['ArrowDown', 'ArrowDown', 40],
  Space: [' ', 'Space', 32],
  ShiftLeft: ['Shift', 'ShiftLeft', 16],
  KeyZ: ['z', 'KeyZ', 90],
  KeyX: ['x', 'KeyX', 88],
  F3: ['F3', 'F3', 114],
  F4: ['F4', 'F4', 115],
  Digit1: ['1', 'Digit1', 49],
  Digit2: ['2', 'Digit2', 50],
  Digit3: ['3', 'Digit3', 51],
};

async function startBrowser() {
  const userDataDir = '/tmp/bb_chrome_r03_c2_inspect';
  fs.rmSync(userDataDir, { recursive: true, force: true });
  const proc = spawn(
    'google-chrome',
    [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1280,720',
      '--no-sandbox',
      '--disable-gpu',
      '--autoplay-policy=no-user-gesture-required',
      BASE_URL,
    ],
    { stdio: 'ignore' }
  );
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.url.includes(String(PORT)));
      if (page?.webSocketDebuggerUrl) return { proc, wsUrl: page.webSocketDebuggerUrl };
    } catch {}
    await sleep(250);
  }
  throw new Error('Timeout esperando Chrome CDP');
}

async function main() {
  const server = spawn('pnpm', ['preview', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
  });
  await sleep(1400);

  let chrome;
  let cdp;
  const consoleErrors = [];
  const failedRequests = [];

  try {
    chrome = await startBrowser();
    cdp = new CDPClient(chrome.wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    cdp.ws.addEventListener('message', (evt) => {
      const m = JSON.parse(evt.data);
      if (m.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(m.params?.exceptionDetails?.text || 'exception');
      } else if (m.method === 'Network.responseReceived' && m.params?.response?.status >= 400) {
        failedRequests.push(`${m.params.response.status} ${m.params.response.url}`);
      }
    });

    // Aguarda carregamento do menu principal e entra via Enter -> Enter
    for (let i = 0; i < 40; i++) {
      const ready = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_MENU__ || window.__BUGBUSTERS_STAGE01__)`);
      if (ready) break;
      await sleep(250);
    }
    await sleep(600);
    // Avança splash -> menu -> seleção -> fase 1 com Enter real
    for (let k = 0; k < 4; k++) {
      const inStage = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_STAGE01__)`);
      if (inStage) break;
      await cdp.tapKey(...KEYS.Enter, 90);
      await sleep(700);
    }

    for (let i = 0; i < 30; i++) {
      const inStage = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_STAGE01__)`);
      if (inStage) break;
      await sleep(200);
    }
    await sleep(700);

    // 1. Mede o salto real de cada herói via teclado real Space
    const jumpReport = {};
    for (const [heroKey, heroName] of [
      ['Digit1', 'roberio'],
      ['Digit2', 'carlos'],
      ['Digit3', 'mark'],
    ]) {
      await cdp.tapKey(...KEYS[heroKey], 80);
      await sleep(180);
      let maxZ = 0;
      let startMs = 0;
      let endMs = 0;
      await cdp.dispatchKey('keyDown', ...KEYS.Space);
      const t0 = Date.now();
      for (let i = 0; i < 45; i++) {
        const st = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
        if (st.heroZ > 0 && startMs === 0) startMs = Date.now() - t0;
        if (st.heroZ > maxZ) maxZ = st.heroZ;
        if (i === 2) await cdp.dispatchKey('keyUp', ...KEYS.Space);
        if (startMs > 0 && st.heroZ === 0) {
          endMs = Date.now() - t0;
          break;
        }
        await sleep(32);
      }
      if (endMs === 0) endMs = Date.now() - t0;
      jumpReport[heroName] = { maxZ, durationMs: endMs - startMs };
      await sleep(200);
    }
    // Volta para Róberio
    await cdp.tapKey(...KEYS.Digit1, 80);
    await sleep(300);

    // 2. Captura Prancha de Escala F4
    await cdp.tapKey(...KEYS.F4, 80);
    await sleep(250);
    await cdp.screenshot(path.join(PREV_DIR, 'inspect_scale_board_f4.png'));
    await cdp.tapKey(...KEYS.F4, 80);
    await sleep(200);

    // 3. Panorama completo das 3 zonas (sem debug e com F3 ON) via modo free-roam de câmera
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.setInspectFreeRoam(true)`);
    const camStops = [0, 950, 1950, 2650, 3550, 4420, 5200, 5650];
    const tilePathsNoDbg = [];
    const tilePathsDbg = [];

    for (let i = 0; i < camStops.length; i++) {
      const cx = camStops[i];
      await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(${cx + 380}, 620)`);
      await sleep(180);
      const pNo = path.join(PREV_DIR, `pano_nodebug_${i}.png`);
      await cdp.screenshot(pNo);
      tilePathsNoDbg.push(pNo);

      await cdp.tapKey(...KEYS.F3, 70);
      await sleep(160);
      const pDbg = path.join(PREV_DIR, `pano_f3_${i}.png`);
      await cdp.screenshot(pDbg);
      tilePathsDbg.push(pDbg);
      await cdp.tapKey(...KEYS.F3, 70);
      await sleep(100);
    }

    // 4. Screenshots nominais das 3 zonas (sem debug e F3 ON)
    const zoneShots = [
      ['z1_rua_cafeteria', 880, 595],
      ['z1_portao_transicao', 1980, 595],
      ['z2_estacionamento_carros', 3160, 636],
      ['z2_doca_guarita_cancela', 4350, 600],
      ['z3_portaria_sede_prodeb', 5580, 600],
      ['z3_saida_leste', 6280, 600],
    ];
    for (const [zname, zx, zy] of zoneShots) {
      await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(${zx}, ${zy})`);
      await sleep(200);
      await cdp.screenshot(path.join(PREV_DIR, `after_${zname}.png`));
      await cdp.tapKey(...KEYS.F3, 70);
      await sleep(160);
      await cdp.screenshot(path.join(PREV_DIR, `after_${zname}_f3.png`));
      await cdp.tapKey(...KEYS.F3, 70);
      await sleep(100);
    }

    // 5. Teste físico real de contorno de veículo (Vaga 79 SUV em x=3160) usando teclas reais pelos 4 lados!
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(2940, 580)`);
    await sleep(150);
    // Tenta entrar para direita na altura do chassi (y=580 -> deve bloquear na frente/esquerda do pneu em ~3000)
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await sleep(600);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    const carBlockLeft = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // Contorna por trás (norte y ~ 495) e avança até o corredor entre SUV e Picape (x ~ 3375)
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowUp);
    await sleep(550);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowUp);
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await sleep(1650);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    const carPassNorth = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // Desce pelo corredor lateral livre entre SUV (3303) e Picape (3450) até o corredor sul (y ~ 642)
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowDown);
    await sleep(850);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowDown);
    const carPassBetween = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // Contorna pela frente (sul) voltando para esquerda até x ~ 2970
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowLeft);
    await sleep(1700);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowLeft);
    const carPassSouth = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // Volta em frente ao SUV para registrar evidência com F3 ON
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await sleep(750);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    await cdp.tapKey(...KEYS.F3, 70);
    await sleep(140);
    await cdp.screenshot(path.join(PREV_DIR, 'evidence_vehicle_contour_f3.png'));
    await cdp.tapKey(...KEYS.F3, 70);

    // 6. Teste físico real de cancela fechada vs aberta (gate_zone2_boom em x=4480)
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.setGateOpenForTest('gate_zone2_boom', false, true)`);
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(4380, 588)`);
    await sleep(180);
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await sleep(700);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    const boomClosedPos = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
    // Tenta pular a cancela fechada -> não pode transpor!
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await cdp.dispatchKey('keyDown', ...KEYS.Space);
    await sleep(150);
    await cdp.dispatchKey('keyUp', ...KEYS.Space);
    await sleep(500);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    const boomClosedJumpPos = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
    await cdp.screenshot(path.join(PREV_DIR, 'evidence_boom_gate_closed.png'));

    // Abre a cancela e atravessa pela via real
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.setGateOpenForTest('gate_zone2_boom', true, false)`);
    await sleep(600);
    await cdp.dispatchKey('keyDown', ...KEYS.ArrowRight);
    await sleep(700);
    await cdp.dispatchKey('keyUp', ...KEYS.ArrowRight);
    const boomOpenPassPos = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
    await cdp.screenshot(path.join(PREV_DIR, 'evidence_boom_gate_open.png'));

    console.log(
      JSON.stringify(
        {
          consoleErrors,
          failedRequests,
          jumpReport,
          vehicleContour: {
            blockedLeft: { x: carBlockLeft.heroX, y: carBlockLeft.heroY },
            passedNorth: { x: carPassNorth.heroX, y: carPassNorth.heroY },
            passedBetween: { x: carPassBetween.heroX, y: carPassBetween.heroY },
            passedSouth: { x: carPassSouth.heroX, y: carPassSouth.heroY },
          },
          boomGate: {
            closedWalkX: boomClosedPos.heroX,
            closedJumpX: boomClosedJumpPos.heroX,
            openWalkX: boomOpenPassPos.heroX,
            gateStateOpen: boomOpenPassPos.gates.zone2State,
          },
        },
        null,
        2
      )
    );
  } finally {
    if (cdp) cdp.close();
    if (chrome?.proc) chrome.proc.kill('SIGKILL');
    server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
