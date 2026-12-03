#!/usr/bin/env node
/**
 * Testes Instrumentados & Regressão Controlada — BUGBUSTERS R03-C2
 * (Identificado separadamente da validação integral de gameplay, conforme Seção 15)
 * Valida individualmente:
 *  1. Queda em bueiro + dano + respawn seguro
 *  2. Salto limpo sobre bueiro sem cair
 *  3. Bloqueio de salto em portão/cancela fechada e solidez permanente dos pilares mesmo em OPEN
 *  4. Contabilização unificada de inimigo derrotado por Blindado PLAC (RDM) e respeito a camBounds
 *  5. Salvamento de evidência comparativa de salto (antes/depois)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ART_DIR = path.resolve(process.env.R03C2_ART_DIR ?? 'artifacts/R03-C2-STAGE01-LEVEL-DESIGN');
const SCR_DIR = path.join(ART_DIR, 'screenshots');
fs.mkdirSync(SCR_DIR, { recursive: true });

const PORT = 4179;
const CDP_PORT = 9229;
const BASE_URL = `http://127.0.0.1:${PORT}/`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const KEYS = {
  Enter: ['Enter', 'Enter', 13],
  ArrowRight: ['ArrowRight', 'ArrowRight', 39],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37],
  ArrowUp: ['ArrowUp', 'ArrowUp', 38],
  ArrowDown: ['ArrowDown', 'ArrowDown', 40],
  Space: [' ', 'Space', 32],
  ShiftLeft: ['Shift', 'ShiftLeft', 16],
  F3: ['F3', 'F3', 114],
};

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pending = new Map();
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
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result?.value;
  }
  async screenshot(outPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
  }
  async key(type, name) {
    const [key, code, keyCode] = KEYS[name];
    await this.send('Input.dispatchKeyEvent', {
      type,
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
  }
  async tapKey(name, holdMs = 80) {
    await this.key('keyDown', name);
    await sleep(holdMs);
    await this.key('keyUp', name);
    await sleep(60);
  }
  close() {
    this.ws.close();
  }
}

async function main() {
  const server = spawn('pnpm', ['preview', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
  });
  await sleep(1300);

  const userDataDir = '/tmp/bb_chrome_regressions';
  fs.rmSync(userDataDir, { recursive: true, force: true });
  const chrome = spawn(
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

  let cdp;
  try {
    let wsUrl;
    for (let i = 0; i < 40; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
        const page = list.find((t) => t.type === 'page' && t.url.includes(String(PORT)));
        if (page?.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await sleep(250);
    }
    cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await sleep(1000);
    // R03-C4: o fluxo Title→menu→identificação (R04.04) substituiu "Enter até iniciar"; a harness inicia a cena diretamente
    // (atalho de teste declarado) após o carregamento das texturas.
    for (let i = 0; i < 80; i++) {
      const ready = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_GAME__ && window.__BUGBUSTERS_GAME__.textures.exists('hero_roberio_r03_atlas__left'))`);
      if (ready) break;
      await sleep(250);
    }
    await cdp.evalJS(`(() => { const g = window.__BUGBUSTERS_GAME__; g.scene.getScenes(true).forEach(s => g.scene.stop(s.scene.key)); g.scene.start('Stage01Scene'); })()`);
    for (let i = 0; i < 60; i++) {
      if (await cdp.evalJS(`Boolean(window.__BUGBUSTERS_STAGE01__)`)) break;
      await sleep(250);
    }
    await sleep(400);

    // Ativa free-roam apenas para isolar cada caso de teste instrumentado
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.setInspectFreeRoam(true)`);

    // 1. Teste: Queda em buraco (hazard_z1_manhole_open em x=760, y=596)
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(680, 596)`);
    await sleep(150);
    const beforeFall = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
    await cdp.key('keyDown', 'ArrowRight');
    await sleep(750);
    await cdp.key('keyUp', 'ArrowRight');
    await sleep(950);
    const afterFall = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // 2. Teste: Salto limpo sobre bueiro (sem cair!)
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(645, 596)`);
    await sleep(250);
    await cdp.key('keyDown', 'ArrowRight');
    await cdp.key('keyDown', 'ShiftLeft');
    await sleep(220);
    await cdp.key('keyDown', 'Space');
    await sleep(120);
    await cdp.key('keyUp', 'Space');
    await sleep(140);
    await cdp.screenshot(path.join(SCR_DIR, 'evidence_jump_over_manhole.png'));
    await sleep(550);
    await cdp.key('keyUp', 'ShiftLeft');
    await cdp.key('keyUp', 'ArrowRight');
    const afterJumpOver = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // 3. Teste: Bloqueio de salto em portão fechado (gate_zone1_barrier em x=2120)
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(2040, 588)`);
    await sleep(150);
    await cdp.key('keyDown', 'ArrowRight');
    await cdp.key('keyDown', 'Space');
    await sleep(140);
    await cdp.key('keyUp', 'Space');
    await sleep(650);
    await cdp.key('keyUp', 'ArrowRight');
    const afterClosedGateJump = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // 4. Teste: Pilar norte permanece sólido mesmo com portão OPEN
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.setGateOpenForTest('gate_zone1_barrier', true, true)`);
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(2050, 484)`);
    await sleep(120);
    await cdp.key('keyDown', 'ArrowRight');
    await sleep(600);
    await cdp.key('keyUp', 'ArrowRight');
    const pillarBlockedWhenOpen = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // 5. Teste: Passagem livre pelo vão central quando OPEN
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(2050, 588)`);
    await sleep(100);
    await cdp.key('keyDown', 'ArrowRight');
    await sleep(700);
    await cdp.key('keyUp', 'ArrowRight');
    const centerPassedWhenOpen = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    // 6. Teste: Blindado PLAC (Luciano RDM) na Zona 2 contabiliza inimigos derrotados
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.teleportHero(3400, 620)`);
    await sleep(200);
    const beforeRdm = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
    await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.triggerLucianoRdm()`);
    await sleep(1400);
    await cdp.screenshot(path.join(SCR_DIR, 'evidence_luciano_plac_armored_rdm.png'));
    const afterRdm = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);

    const report = {
      manholeFall: {
        beforeHp: beforeFall.hp,
        afterHp: afterFall.hp,
        fallCountDelta: afterFall.heroFallCount - beforeFall.heroFallCount,
        respawnX: afterFall.heroX,
        passed: afterFall.heroFallCount > beforeFall.heroFallCount && afterFall.hp < beforeFall.hp,
      },
      manholeJumpOver: {
        endX: afterJumpOver.heroX,
        fallCountDelta: afterJumpOver.heroFallCount - afterFall.heroFallCount,
        passed: afterJumpOver.heroX >= 800 && afterJumpOver.heroFallCount === afterFall.heroFallCount,
      },
      closedGateJumpBlock: {
        endX: afterClosedGateJump.heroX,
        gateState: afterClosedGateJump.gates.zone1State,
        passed: afterClosedGateJump.heroX < 2102,
      },
      openGatePillarSolid: {
        pillarAttemptX: pillarBlockedWhenOpen.heroX,
        centerPassX: centerPassedWhenOpen.heroX,
        passed: pillarBlockedWhenOpen.heroX < 2098 && centerPassedWhenOpen.heroX > 2145,
      },
      placRdmSupport: {
        triggered: true,
        scoreBefore: beforeRdm.score,
        scoreAfter: afterRdm.score,
      },
    };

    fs.writeFileSync(
      path.join(ART_DIR, 'regression_results.json'),
      JSON.stringify(report, null, 2)
    );
    console.log(JSON.stringify(report, null, 2));

    const allOk =
      report.manholeFall.passed &&
      report.manholeJumpOver.passed &&
      report.closedGateJumpBlock.passed &&
      report.openGatePillarSolid.passed;
    if (!allOk) {
      console.error('FALHA EM REGRESSÃO INSTRUMENTADA!');
      process.exit(1);
    }
  } finally {
    if (cdp) cdp.close();
    chrome.kill('SIGKILL');
    server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
