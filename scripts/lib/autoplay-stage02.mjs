/**
 * Jogador simulado da Fase 2 (somente teclas reais via CDP).
 * PROIBIDO: stepSceneMs, teleportHero, damageAllEnemies, damageBoss, alteração de HP.
 */
import { sleep } from './cdp.mjs';
import { setMoveKeys } from './autoplay.mjs';

/** Obstáculos sólidos no corredor (centro x/y e meia-caixa). A faixa livre fica em y≈548. */
const BLOCKS = [
  { x: 520, y: 528, hw: 46, hh: 18 },
  { x: 700, y: 560, hw: 24, hh: 16 },
  { x: 860, y: 662, hw: 46, hh: 18 },
  { x: 980, y: 650, hw: 26, hh: 16 },
  { x: 1240, y: 590, hw: 52, hh: 20 },
  { x: 1500, y: 530, hw: 18, hh: 14 },
  { x: 1680, y: 640, hw: 50, hh: 18 },
  { x: 2460, y: 648, hw: 52, hh: 18 },
  { x: 2860, y: 560, hw: 34, hh: 16 },
  { x: 3300, y: 650, hw: 30, hh: 16 },
  { x: 3560, y: 560, hw: 26, hh: 16 },
  { x: 3900, y: 640, hw: 24, hh: 16 },
  { x: 4680, y: 560, hw: 24, hh: 16 },
  { x: 5000, y: 640, hw: 56, hh: 18 },
  { x: 5400, y: 545, hw: 26, hh: 16 },
  { x: 5800, y: 650, hw: 18, hh: 14 }
];

function desiredLaneY(hx) {
  let y = 548;
  for (const b of BLOCKS) {
    const ahead = b.x - hx;
    if (ahead > -20 && ahead < 110 && Math.abs(y - b.y) < b.hh + 22) {
      y = b.y >= 600 ? 528 : 668;
    }
  }
  if (hx > 1040 && hx < 1160) y = Math.min(y, 548);
  return y;
}

export async function autoplayStage02(cdp, { maxPlayMs = 280_000, onTick, stopWhen } = {}) {
  const startWallMs = Date.now();
  const m = {
    selectedHero: null,
    statesVisited: new Set(),
    zonesVisited: new Set(),
    maxHeroX: 0,
    minHeroY: 9999,
    maxHeroY: 0,
    joaoSeen: false,
    bossSeen: false,
    bossSlamSeen: false,
    bossThrowSeen: false,
    bossDefeated: false,
    victoryReached: false,
    gameOver: false,
    textOrientationOk: true,
    weaponCollected: false,
    destructibleBroken: false,
    cameraLocked: false,
    finalScore: 0,
    finalHp: 0,
    camSamples: []
  };
  let lastAttackMs = 0;
  let lastSpecialMs = 0;
  let lastJumpMs = 0;
  let stuck = { x: 0, y: 0, since: Date.now() };
  let nudgeSouth = false;

  while (Date.now() - startWallMs < maxPlayMs) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE02__ && window.__BUGBUSTERS_STAGE02__.getState()`);
    if (!st) {
      await sleep(200);
      continue;
    }
    m.selectedHero = st.heroId;
    m.statesVisited.add(st.progressionState);
    m.zonesVisited.add(st.zone);
    m.maxHeroX = Math.max(m.maxHeroX, st.heroX);
    m.minHeroY = Math.min(m.minHeroY, st.heroY);
    m.maxHeroY = Math.max(m.maxHeroY, st.heroY);
    m.finalScore = st.score;
    m.finalHp = st.hp;
    if (st.textOrientationOk === false) m.textOrientationOk = false;
    if (st.weaponStock > 0) m.weaponCollected = true;
    if (st.joao && st.joao.phase && st.joao.phase !== 'idle') m.joaoSeen = true;
    if (st.progressionState === 'ZONE2_JOAO_EVENT' || st.progressionState === 'ZONE2_COMBAT') m.joaoSeen = true;
    if (st.bossHp !== null) m.bossSeen = true;
    if (st.bossState === 'PREP_SLAM' || st.bossState === 'ACTIVE_SLAM') m.bossSlamSeen = true;
    if (st.bossState === 'PREP_THROW' || st.bossState === 'ACTIVE_THROW') m.bossThrowSeen = true;
    if (st.bossDefeated) m.bossDefeated = true;
    if ((st.destructibles || []).some((d) => d.broken || d.hp < d.maxHp)) m.destructibleBroken = true;
    if (st.camBounds && (st.camBounds.minX > 80 || st.camBounds.maxX < 6200)) m.cameraLocked = true;
    if (onTick) await onTick(st, m);

    if (st.victoryOpen || st.progressionState === 'STAGE_COMPLETED') {
      m.victoryReached = true;
      await cdp.releaseAll();
      break;
    }
    if (st.gameOverOpen) {
      m.gameOver = true;
      await cdp.releaseAll();
      break;
    }
    if (stopWhen && stopWhen(st, Date.now() - startWallMs)) {
      await cdp.releaseAll();
      break;
    }

    const now = Date.now();
    const hx = st.heroX;
    const hy = st.heroY;
    const hz = st.heroZ;
    if (Math.hypot(hx - stuck.x, hy - stuck.y) > 10) {
      stuck = { x: hx, y: hy, since: now };
    }
    const isStuck = now - stuck.since > 850;
    if (isStuck && now - stuck.since > 1600) nudgeSouth = !nudgeSouth;

    let moveLeft = false;
    let moveRight = false;
    let moveUp = false;
    let moveDown = false;
    let run = false;
    let wantJump = false;
    let wantAttack = false;
    let wantSpecial = false;

    const nearestCrate = (st.destructibles || []).find(
      (d) => !d.broken && Math.abs(d.x - hx) < 70 && Math.abs(d.groundY - hy) < 36
    );

    if (st.bossDefeated && st.gates.exit) {
      const targetY = desiredLaneY(hx);
      moveRight = true;
      run = true;
      if (hy < targetY - 16) moveDown = true;
      else if (hy > targetY + 16) moveUp = true;
    } else if (st.bossHp !== null && !st.bossDefeated && st.bossX !== null) {
      const nearEnemy = (st.enemies || []).find((e) => Math.hypot(e.x - hx, e.y - hy) < 220);
      const targetX = nearEnemy ? nearEnemy.x : st.bossX;
      const targetY = nearEnemy ? nearEnemy.y : st.bossY;
      const bossDist = Math.hypot(st.bossX - hx, (st.bossY ?? hy) - hy);
      const slamming = st.bossState === 'PREP_SLAM' || st.bossState === 'ACTIVE_SLAM';
      if (slamming && bossDist < 220 && hz <= 0 && now - lastJumpMs > 500) {
        wantJump = true;
        moveLeft = hx >= st.bossX;
        moveRight = hx < st.bossX;
      } else {
        const stand = hx <= targetX ? -78 : 78;
        const dx = targetX + stand - hx;
        const dy = targetY - hy;
        if (Math.abs(dx) > 20) {
          moveRight = dx > 0;
          moveLeft = dx < 0;
          run = Math.abs(dx) > 140;
        }
        if (Math.abs(dy) > 16) {
          moveDown = dy > 0;
          moveUp = dy < 0;
        }
        if (Math.abs(targetX - hx) <= 100 && Math.abs(dy) <= 28) {
          if (now - lastAttackMs >= 190) wantAttack = true;
          if (now - lastSpecialMs >= 2200) wantSpecial = true;
        }
      }
    } else if ((st.enemies || []).length > 0) {
      const target = [...st.enemies].sort(
        (a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy)
      )[0];
      const stand = hx <= target.x ? -68 : 68;
      const desiredX = target.x + stand;
      const adjY = isStuck ? (nudgeSouth ? 660 : 528) : desiredLaneY(hx);
      const fightY = Math.abs(target.x - hx) < 140 ? target.y : adjY;
      const dx = desiredX - hx;
      const dy = fightY - hy;
      if (Math.abs(dx) > 16) {
        moveRight = dx > 0;
        moveLeft = dx < 0;
        run = Math.abs(dx) > 100;
      }
      if (Math.abs(dy) > 14) {
        moveDown = dy > 0;
        moveUp = dy < 0;
      }
      if (Math.abs(target.x - hx) <= 96 && Math.abs(target.y - hy) <= 30) {
        if (now - lastAttackMs >= 180) wantAttack = true;
        if (st.enemies.length >= 2 && now - lastSpecialMs >= 2400) wantSpecial = true;
      }
    } else if (nearestCrate) {
      const dy = nearestCrate.groundY - hy;
      if (Math.abs(dy) > 12) {
        moveDown = dy > 0;
        moveUp = dy < 0;
      }
      if (now - lastAttackMs >= 180) wantAttack = true;
    } else {
      const cap = Math.min((st.camBounds?.maxX ?? 6400) - 40, 6360);
      if (hx < cap) {
        const lane = isStuck ? (nudgeSouth ? 662 : 522) : desiredLaneY(hx);
        moveRight = true;
        run = true;
        if (hy < lane - 14) moveDown = true;
        else if (hy > lane + 14) moveUp = true;
      }
    }

    await setMoveKeys(cdp, { left: moveLeft, right: moveRight, up: moveUp, down: moveDown, run });
    if (wantJump) {
      lastJumpMs = now;
      await cdp.tap('Space', 70);
    } else if (wantSpecial) {
      lastSpecialMs = now;
      await cdp.tap('KeyX', 60);
    } else if (wantAttack) {
      lastAttackMs = now;
      await cdp.tap('KeyZ', 60);
    }
    await sleep(70);
  }

  await cdp.releaseAll();
  m.elapsedWallSec = Number(((Date.now() - startWallMs) / 1000).toFixed(1));
  m.statesVisited = [...m.statesVisited];
  m.zonesVisited = [...m.zonesVisited];
  return m;
}
