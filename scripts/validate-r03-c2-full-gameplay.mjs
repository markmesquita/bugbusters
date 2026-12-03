#!/usr/bin/env node
/**
 * Validação Real de Gameplay Integral (Seção 15) — BUGBUSTERS R03-C2
 * - Executa 1 partida completa com CADA herói (Róberio, Carlos, Mark)
 * - 100% entradas reais de teclado via Chrome DevTools Protocol (Input.dispatchKeyEvent)
 * - PROIBIDO: stepSceneMs, teleportHero, damageAllEnemies, damageBoss, manipulação de HP/estados
 * - Grava vídeo contínuo integral da partida de Róberio desde CharacterSelect até Victory
 *   em artifacts/R03-C2-STAGE01-LEVEL-DESIGN/STAGE01_FULL_GAMEPLAY_ROBERIO.mp4
 */
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ART_DIR = path.resolve(process.env.R03C2_ART_DIR ?? 'artifacts/R03-C2-STAGE01-LEVEL-DESIGN');
const SCR_DIR = path.join(ART_DIR, 'screenshots');
fs.mkdirSync(SCR_DIR, { recursive: true });

const PORT = 4178;
const CDP_PORT = 9228;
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
  KeyZ: ['z', 'KeyZ', 90],
  KeyX: ['x', 'KeyX', 88],
};

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pending = new Map();
    this.heldKeys = new Set();
    this.onEvent = null;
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
      } else if (msg.method && this.onEvent) {
        this.onEvent(msg.method, msg.params);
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
  async setKey(name, down) {
    const isHeld = this.heldKeys.has(name);
    if (down === isHeld) return;
    const [key, code, keyCode] = KEYS[name];
    await this.send('Input.dispatchKeyEvent', {
      type: down ? 'keyDown' : 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
    if (down) this.heldKeys.add(name);
    else this.heldKeys.delete(name);
  }
  async setMoveKeys({ left = false, right = false, up = false, down = false, run = false }) {
    await this.setKey('ArrowLeft', left);
    await this.setKey('ArrowRight', right);
    await this.setKey('ArrowUp', up);
    await this.setKey('ArrowDown', down);
    await this.setKey('ShiftLeft', run);
  }
  async releaseAllKeys() {
    for (const k of [...this.heldKeys]) {
      await this.setKey(k, false);
    }
  }
  async tapKey(name, holdMs = 70) {
    await this.setKey(name, true);
    await sleep(holdMs);
    await this.setKey(name, false);
  }
  close() {
    this.ws.close();
  }
}

async function startBrowser(userDataDir) {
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

// Hazards e carros conhecidos na pista para o jogador simulado saltar ou contornar naturalmente
const KNOWN_HAZARDS = [
  { x: 760, y: 596, rx: 52, ry: 26 },
  { x: 1660, y: 622, rx: 78, ry: 28 },
  { x: 4020, y: 642, rx: 78, ry: 28 },
];

const KNOWN_CARS = [
  { minX: 2610, maxX: 2880, minY: 550, maxY: 604 },
  { minX: 3005, maxX: 3320, minY: 548, maxY: 604 },
  { minX: 3435, maxX: 3745, minY: 548, maxY: 604 },
];

function shouldJumpHazard(hx, hy, hz, movingRight, movingLeft) {
  if (hz > 0) return false;
  for (const h of KNOWN_HAZARDS) {
    if (Math.abs(hy - h.y) <= h.ry + 18) {
      const distX = movingRight ? h.x - hx : movingLeft ? hx - h.x : Math.abs(h.x - hx);
      if (distX > -12 && distX < h.rx + 56) {
        return true;
      }
    }
  }
  return false;
}

function adjustYAroundObstacles(hx, hy, targetX, targetY) {
  // Evita caminhar pelo centro exato de crateras e bueiros durante o combate
  for (const h of KNOWN_HAZARDS) {
    const nearHazardX =
      Math.abs(hx - h.x) <= h.rx + 42 ||
      (Math.min(hx, targetX) <= h.x + h.rx && Math.max(hx, targetX) >= h.x - h.rx);
    if (nearHazardX && Math.abs(targetY - h.y) <= h.ry + 12) {
      return h.y > 605 ? 545 : 650;
    }
  }
  // Na Zona 2 entre 2580..3760, contornar os carros pelos corredores livres (sul y=644 ou norte y=496)
  if (Math.abs(targetX - hx) > 65) {
    for (const car of KNOWN_CARS) {
      const crossesCarX =
        (hx <= car.maxX && targetX >= car.minX) || (hx >= car.minX && targetX <= car.maxX);
      if (crossesCarX && hy >= car.minY - 8 && hy <= car.maxY + 8) {
        return hy < 576 ? 496 : 644;
      }
    }
  }
  return targetY;
}

async function runSingleHeroFullPlaythrough(heroId, heroIndex, recordVideo) {
  const userDataDir = `/tmp/bb_chrome_play_${heroId}`;
  const frameDir = `/tmp/bb_frames_${heroId}`;
  if (recordVideo) {
    fs.rmSync(frameDir, { recursive: true, force: true });
    fs.mkdirSync(frameDir, { recursive: true });
  }

  let chrome;
  let cdp;
  const consoleErrors = [];
  const frameFiles = [];
  let screencastActive = false;

  try {
    chrome = await startBrowser(userDataDir);
    cdp = new CDPClient(chrome.wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });

    cdp.onEvent = async (method, params) => {
      if (method === 'Runtime.exceptionThrown') {
        consoleErrors.push(params?.exceptionDetails?.text || 'exception');
      } else if (method === 'Page.screencastFrame' && screencastActive) {
        const idx = frameFiles.length;
        const fpath = path.join(frameDir, `frame_${String(idx).padStart(5, '0')}.jpg`);
        fs.writeFileSync(fpath, Buffer.from(params.data, 'base64'));
        frameFiles.push({ path: fpath, ts: params.metadata?.timestamp ?? Date.now() / 1000 });
        try {
          await cdp.send('Page.screencastFrameAck', { sessionId: params.sessionId });
        } catch {}
      }
    };

    // Aguarda inicialização do MainMenuScene e avança para CharacterSelectScene com Enter real
    for (let i = 0; i < 40; i++) {
      const inMenu = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_GAME__?.scene?.isActive('MainMenuScene'))`);
      if (inMenu) break;
      await sleep(200);
    }
    await sleep(350);
    await cdp.tapKey('Enter', 90);

    // Aguarda CharacterSelectScene ativa na tela
    for (let i = 0; i < 30; i++) {
      const inCharSel = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_GAME__?.scene?.isActive('CharacterSelectScene'))`);
      if (inCharSel) break;
      await sleep(200);
    }
    await sleep(350);

    if (recordVideo) {
      screencastActive = true;
      await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 82,
        maxWidth: 1280,
        maxHeight: 720,
        everyNthFrame: 2,
      });
    }

    // Seleciona o herói desejado (0=Róberio, 1=Carlos, 2=Mark) com ArrowRight real
    for (let s = 0; s < heroIndex; s++) {
      await cdp.tapKey('ArrowRight', 90);
      await sleep(260);
    }
    if (recordVideo || heroId !== 'roberio') {
      await cdp.screenshot(
        path.join(SCR_DIR, recordVideo ? 'gameplay_01_character_select.png' : `gameplay_01_select_${heroId}.png`)
      );
    }

    // Confirma o herói com Enter real para iniciar a Fase 1
    await cdp.tapKey('Enter', 90);
    for (let i = 0; i < 40; i++) {
      const ready = await cdp.evalJS(`Boolean(window.__BUGBUSTERS_STAGE01__)`);
      if (ready) break;
      await sleep(200);
    }

    const startWallMs = Date.now();
    const maxPlayMs = 240_000; // 4 minutos de teto real para evitar loop infinito em falha
    const milestones = {
      selectedHero: null,
      statesVisited: new Set(),
      zonesVisited: new Set(),
      maxHeroX: 0,
      joaoSeen: false,
      renataSeen: false,
      bossSeen: false,
      bossTimeFreezeObserved: false,
      bossDefeated: false,
      victoryReached: false,
      fallCount: 0,
      finalScore: 0,
      finalHp: 0,
      sprintRemainingSec: 0,
    };

    const savedShots = new Set();
    let tick = 0;
    let lastAttackMs = 0;
    let lastSpecialMs = 0;
    let lastJumpMs = 0;
    let stuckCheckPos = { x: 0, y: 0, since: Date.now() };

    while (Date.now() - startWallMs < maxPlayMs) {
      tick++;
      const st = await cdp.evalJS(`window.__BUGBUSTERS_STAGE01__.getState()`);
      milestones.selectedHero = st.heroId;
      milestones.statesVisited.add(st.progressionState);
      milestones.zonesVisited.add(st.zone);
      milestones.maxHeroX = Math.max(milestones.maxHeroX, st.heroX);
      milestones.fallCount = st.heroFallCount;
      milestones.finalScore = st.score;
      milestones.finalHp = st.hp;
      milestones.sprintRemainingSec = st.sprintRemainingSec;

      if (st.progressionState === 'ZONE2_JOAO_EVENT') milestones.joaoSeen = true;
      if (st.progressionState === 'ZONE2_RENATA_SUPPORT') milestones.renataSeen = true;
      if (st.bossHp !== null) milestones.bossSeen = true;
      if (st.bossState === 'PREP_TIME_FREEZE' || st.bossState === 'ACTIVE_TIME_FREEZE') {
        milestones.bossTimeFreezeObserved = true;
      }
      if (st.bossDefeated) milestones.bossDefeated = true;

      if (recordVideo) {
        if (!savedShots.has('z1_combat') && st.progressionState === 'ZONE1_COMBAT' && st.activeEnemies > 0) {
          savedShots.add('z1_combat');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_02_z1_combat.png'));
        }
        if (!savedShots.has('z1_jump') && st.heroZ > 55 && st.heroX > 650 && st.heroX < 1800) {
          savedShots.add('z1_jump');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_03_z1_jump_hazard.png'));
        }
        if (!savedShots.has('z2_joao') && st.progressionState === 'ZONE2_JOAO_EVENT') {
          savedShots.add('z2_joao');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_04_z2_joao_parking.png'));
        }
        if (!savedShots.has('z2_renata') && st.progressionState === 'ZONE2_RENATA_SUPPORT') {
          savedShots.add('z2_renata');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_05_z2_renata_support.png'));
        }
        if (!savedShots.has('z3_gate_pass') && st.heroX >= 4520 && st.gates.zone2) {
          savedShots.add('z3_gate_pass');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_06_z3_gate_open_pass.png'));
        }
        if (!savedShots.has('boss_telegraph') && (st.bossState === 'PREP_SLAM' || st.bossState === 'PREP_PUNCH' || st.bossState === 'PREP_CHRONO')) {
          savedShots.add('boss_telegraph');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_07_boss_telegraph.png'));
        }
        if (!savedShots.has('boss_freeze') && (st.bossState === 'PREP_TIME_FREEZE' || st.bossState === 'ACTIVE_TIME_FREEZE')) {
          savedShots.add('boss_freeze');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_08_boss_time_freeze_dodge.png'));
        }
        if (!savedShots.has('boss_defeated') && st.bossDefeated && st.gates.exit) {
          savedShots.add('boss_defeated');
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_09_boss_defeated_exit_open.png'));
        }
      }

      if (st.victoryOpen || st.progressionState === 'STAGE_COMPLETED') {
        milestones.victoryReached = true;
        await cdp.releaseAllKeys();
        if (recordVideo) {
          await sleep(500);
          await cdp.screenshot(path.join(SCR_DIR, 'gameplay_10_stage_victory.png'));
        }
        break;
      }

      if (st.gameOverOpen) {
        await cdp.releaseAllKeys();
        if (recordVideo) {
          await cdp.screenshot(path.join(SCR_DIR, `gameplay_gameover_${heroId}.png`));
        }
        break;
      }

      // Controle humano simulado 100% via teclas reais
      const now = Date.now();
      const hx = st.heroX;
      const hy = st.heroY;
      const hz = st.heroZ;

      // Detecção simples de bloqueio momentâneo (desvia em Y caso encoste em obstáculo)
      if (Math.hypot(hx - stuckCheckPos.x, hy - stuckCheckPos.y) > 8) {
        stuckCheckPos = { x: hx, y: hy, since: now };
      }
      const isStuck = now - stuckCheckPos.since > 900;

      let moveLeft = false;
      let moveRight = false;
      let moveUp = false;
      let moveDown = false;
      let run = false;
      let wantJump = false;
      let wantAttack = false;
      let wantSpecial = false;

      if (st.bossDefeated && st.gates.exit) {
        // Caminha normalmente pelo portão aberto de saída da PRODEB até completar!
        const targetY = 590;
        if (hy < targetY - 18) moveDown = true;
        else if (hy > targetY + 18) moveUp = true;
        moveRight = true;
        run = true;
      } else if (st.bossHp !== null && !st.bossDefeated && st.bossX !== null && st.bossY !== null) {
        // Prioriza limpar os 2 guardas se houver algum muito próximo, senão foca no Capitão Timeout
        let targetX = st.bossX;
        let targetY = st.bossY;
        const nearEnemy = st.enemies.find((e) => Math.abs(e.x - hx) < 260);
        if (nearEnemy && st.bossState !== 'VULNERABLE') {
          targetX = nearEnemy.x;
          targetY = nearEnemy.y;
        }

        const bossDist = Math.hypot(st.bossX - hx, st.bossY - hy);
        // Leitura do telegráfico do Capitão Timeout!
        if (
          (st.bossState === 'PREP_TIME_FREEZE' || st.bossState === 'ACTIVE_TIME_FREEZE') &&
          bossDist <= 245 &&
          now - lastJumpMs > 650
        ) {
          wantJump = true; // Salta a onda temporal!
        } else if (
          (st.bossState === 'PREP_PUNCH' || st.bossState === 'PREP_SLAM') &&
          bossDist <= 145
        ) {
          // Sai da linha de impacto em Y ou recua!
          moveUp = hy > 560;
          moveDown = hy <= 560;
          if (hx < st.bossX) moveLeft = true;
          else moveRight = true;
        } else {
          // Aproxima e golpeia!
          const standOffset = hx <= st.bossX ? -72 : 72;
          const desiredX = targetX + standOffset;
          const dx = desiredX - hx;
          const dy = targetY - hy;
          if (Math.abs(dx) > 22) {
            moveRight = dx > 0;
            moveLeft = dx < 0;
            run = Math.abs(dx) > 120;
          }
          if (Math.abs(dy) > 16) {
            moveDown = dy > 0;
            moveUp = dy < 0;
          }
          if (Math.abs(targetX - hx) <= 95 && Math.abs(dy) <= 24) {
            if (now - lastAttackMs >= 210) {
              wantAttack = true;
            }
            if ((st.enemies.length >= 2 || st.bossState === 'VULNERABLE') && now - lastSpecialMs >= 2400) {
              wantSpecial = true;
            }
          }
        }
      } else if (st.enemies.length > 0) {
        // Escolhe inimigo vivo mais próximo
        const sorted = [...st.enemies].sort(
          (a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy)
        );
        const target = sorted[0];
        const standOffset = hx <= target.x ? -64 : 64;
        const desiredX = target.x + standOffset;
        const adjY = adjustYAroundObstacles(hx, hy, desiredX, target.y);

        const dx = desiredX - hx;
        const dy = adjY - hy;
        if (Math.abs(dx) > 18) {
          moveRight = dx > 0;
          moveLeft = dx < 0;
          run = Math.abs(dx) > 110;
        }
        if (Math.abs(dy) > 14) {
          moveDown = dy > 0;
          moveUp = dy < 0;
        }
        if (isStuck) {
          moveDown = hy < 610;
          moveUp = hy >= 610;
        }

        if (shouldJumpHazard(hx, hy, hz, moveRight, moveLeft) && now - lastJumpMs > 700) {
          wantJump = true;
        }

        if (Math.abs(target.x - hx) <= 92 && Math.abs(target.y - hy) <= 24) {
          if (now - lastAttackMs >= 200) wantAttack = true;
          if (st.enemies.length >= 2 && now - lastSpecialMs >= 2600) wantSpecial = true;
        }
      } else {
        // Avança pela pista respeitando o limite da câmera/arena atual
        const maxWalk = Math.min(st.camBounds.maxX - 60, 6540);
        if (hx < maxWalk) {
          const desiredY = adjustYAroundObstacles(hx, hy, maxWalk, 588);
          moveRight = true;
          run = true;
          if (hy < desiredY - 14) moveDown = true;
          else if (hy > desiredY + 14) moveUp = true;

          if (shouldJumpHazard(hx, hy, hz, true, false) && now - lastJumpMs > 700) {
            wantJump = true;
          }
          if (isStuck) {
            moveDown = hy < 630;
            moveUp = hy >= 630;
          }
        }
      }

      await cdp.setMoveKeys({ left: moveLeft, right: moveRight, up: moveUp, down: moveDown, run });
      if (wantJump) {
        lastJumpMs = now;
        await cdp.tapKey('Space', 70);
      } else if (wantSpecial) {
        lastSpecialMs = now;
        await cdp.tapKey('KeyX', 65);
      } else if (wantAttack) {
        lastAttackMs = now;
        await cdp.tapKey('KeyZ', 65);
      }

      await sleep(75);
    }

    await cdp.releaseAllKeys();

    if (recordVideo && screencastActive) {
      screencastActive = false;
      try {
        await cdp.send('Page.stopScreencast');
      } catch {}

      if (frameFiles.length > 5) {
        const listTxt = path.join(frameDir, 'frames.txt');
        const lines = [];
        for (let i = 0; i < frameFiles.length; i++) {
          const dur =
            i + 1 < frameFiles.length
              ? Math.max(0.03, Math.min(0.4, frameFiles[i + 1].ts - frameFiles[i].ts))
              : 0.1;
          lines.push(`file '${frameFiles[i].path}'`);
          lines.push(`duration ${dur.toFixed(4)}`);
        }
        lines.push(`file '${frameFiles[frameFiles.length - 1].path}'`);
        fs.writeFileSync(listTxt, lines.join('\n'));
        const outMp4 = path.join(ART_DIR, 'STAGE01_FULL_GAMEPLAY_ROBERIO.mp4');
        execSync(
          `ffmpeg -y -f concat -safe 0 -i "${listTxt}" -vf "scale=1280:720,format=yuv420p" -c:v libx264 -preset fast -crf 23 -movflags +faststart "${outMp4}"`,
          { stdio: 'ignore' }
        );
      }
    }

    return {
      heroId,
      elapsedWallSec: Number(((Date.now() - startWallMs) / 1000).toFixed(1)),
      consoleErrors,
      selectedHero: milestones.selectedHero,
      victoryReached: milestones.victoryReached,
      bossSeen: milestones.bossSeen,
      bossTimeFreezeObserved: milestones.bossTimeFreezeObserved,
      bossDefeated: milestones.bossDefeated,
      joaoSeen: milestones.joaoSeen,
      renataSeen: milestones.renataSeen,
      maxHeroX: milestones.maxHeroX,
      fallCount: milestones.fallCount,
      finalScore: milestones.finalScore,
      finalHp: milestones.finalHp,
      sprintRemainingSec: milestones.sprintRemainingSec,
      statesVisited: [...milestones.statesVisited],
      zonesVisited: [...milestones.zonesVisited],
      recordedFrames: frameFiles.length,
    };
  } finally {
    if (cdp) cdp.close();
    if (chrome?.proc) chrome.proc.kill('SIGKILL');
    await sleep(400);
  }
}

async function main() {
  const onlyHero = process.argv.find((a) => a.startsWith('--hero='))?.split('=')[1];
  const heroes = [
    { id: 'roberio', idx: 0, record: true },
    { id: 'carlos', idx: 1, record: false },
    { id: 'mark', idx: 2, record: false },
  ].filter((h) => !onlyHero || h.id === onlyHero);

  const server = spawn('pnpm', ['preview', '--port', String(PORT), '--strictPort'], {
    stdio: 'ignore',
  });
  await sleep(1400);

  const results = [];
  try {
    for (const h of heroes) {
      console.log(`▶ Iniciando validação real integral: ${h.id.toUpperCase()}...`);
      const res = await runSingleHeroFullPlaythrough(h.id, h.idx, h.record);
      results.push(res);
      console.log(
        `✔ ${h.id.toUpperCase()}: victory=${res.victoryReached} bossDefeated=${res.bossDefeated} ` +
          `score=${res.finalScore} hp=${res.finalHp} sprintLeft=${res.sprintRemainingSec}s ` +
          `wall=${res.elapsedWallSec}s frames=${res.recordedFrames}`
      );
    }
    fs.writeFileSync(
      path.join(ART_DIR, 'full_gameplay_results.json'),
      JSON.stringify(results, null, 2)
    );
    const allWon = results.every((r) => r.victoryReached && r.consoleErrors.length === 0);
    if (!allWon) {
      console.error('NEM TODOS OS HERÓIS CONCLUÍRAM A FASE!');
      process.exit(1);
    }
  } finally {
    server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
