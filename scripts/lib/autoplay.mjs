/**
 * Jogador simulado da Fase 1 (100% teclas reais via CDP).
 * Extraído de validate-r03-c2-full-gameplay.mjs para ser reutilizado pela regressão da R04.
 * PROIBIDO: stepSceneMs, teleportHero, damageAllEnemies, damageBoss, manipulação de HP/estados.
 */
import { sleep } from './cdp.mjs';

const KNOWN_HAZARDS = [
  { x: 760, y: 596, rx: 52, ry: 26 },
  { x: 1660, y: 622, rx: 78, ry: 28 },
  { x: 4020, y: 642, rx: 78, ry: 28 }
];

const KNOWN_CARS = [
  { minX: 2610, maxX: 2880, minY: 550, maxY: 604 },
  { minX: 3005, maxX: 3320, minY: 548, maxY: 604 },
  { minX: 3435, maxX: 3745, minY: 548, maxY: 604 }
];

function shouldJumpHazard(hx, hy, hz, movingRight, movingLeft) {
  if (hz > 0) return false;
  for (const h of KNOWN_HAZARDS) {
    if (Math.abs(hy - h.y) <= h.ry + 18) {
      const distX = movingRight ? h.x - hx : movingLeft ? hx - h.x : Math.abs(h.x - hx);
      if (distX > -12 && distX < h.rx + 56) return true;
    }
  }
  return false;
}

function adjustYAroundObstacles(hx, hy, targetX, targetY) {
  for (const h of KNOWN_HAZARDS) {
    const nearHazardX =
      Math.abs(hx - h.x) <= h.rx + 42 || (Math.min(hx, targetX) <= h.x + h.rx && Math.max(hx, targetX) >= h.x - h.rx);
    if (nearHazardX && Math.abs(targetY - h.y) <= h.ry + 12) return h.y > 605 ? 545 : 650;
  }
  if (Math.abs(targetX - hx) > 65) {
    for (const car of KNOWN_CARS) {
      const crossesCarX = (hx <= car.maxX && targetX >= car.minX) || (hx >= car.minX && targetX <= car.maxX);
      if (crossesCarX && hy >= car.minY - 8 && hy <= car.maxY + 8) return hy < 576 ? 496 : 644;
    }
  }
  return targetY;
}

export async function setMoveKeys(cdp, { left = false, right = false, up = false, down = false, run = false }) {
  const apply = async (name, on) => (on ? cdp.keyDown(name) : cdp.keyUp(name));
  await apply('ArrowLeft', left);
  await apply('ArrowRight', right);
  await apply('ArrowUp', up);
  await apply('ArrowDown', down);
  await apply('ShiftLeft', run);
}

/**
 * Joga a Fase 1 até vitória/game over/tempo limite.
 * `onTick(state)` permite capturar screenshots/marcos. Retorna os marcos observados.
 */
export async function autoplayStage01(cdp, { maxPlayMs = 240_000, onTick, stopWhen } = {}) {
  const startWallMs = Date.now();
  const m = {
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
    gameOver: false,
    fallCount: 0,
    finalScore: 0,
    finalHp: 0,
    sprintRemainingSec: 0
  };
  let lastAttackMs = 0;
  let lastSpecialMs = 0;
  let lastJumpMs = 0;
  let stuck = { x: 0, y: 0, since: Date.now() };

  while (Date.now() - startWallMs < maxPlayMs) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE01__.getState()`);
    m.selectedHero = st.heroId;
    m.statesVisited.add(st.progressionState);
    m.zonesVisited.add(st.zone);
    m.maxHeroX = Math.max(m.maxHeroX, st.heroX);
    m.fallCount = st.heroFallCount;
    m.finalScore = st.score;
    m.finalHp = st.hp;
    m.sprintRemainingSec = st.sprintRemainingSec;
    if (st.progressionState === 'ZONE2_JOAO_EVENT') m.joaoSeen = true;
    if (st.progressionState === 'ZONE2_RENATA_SUPPORT') m.renataSeen = true;
    if (st.bossHp !== null) m.bossSeen = true;
    if (st.bossState === 'PREP_TIME_FREEZE' || st.bossState === 'ACTIVE_TIME_FREEZE') m.bossTimeFreezeObserved = true;
    if (st.bossDefeated) m.bossDefeated = true;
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
    if (Math.hypot(hx - stuck.x, hy - stuck.y) > 8) stuck = { x: hx, y: hy, since: now };
    const isStuck = now - stuck.since > 900;

    let moveLeft = false;
    let moveRight = false;
    let moveUp = false;
    let moveDown = false;
    let run = false;
    let wantJump = false;
    let wantAttack = false;
    let wantSpecial = false;

    if (st.bossDefeated && st.gates.exit) {
      const targetY = 590;
      if (hy < targetY - 18) moveDown = true;
      else if (hy > targetY + 18) moveUp = true;
      moveRight = true;
      run = true;
    } else if (st.bossHp !== null && !st.bossDefeated && st.bossX !== null && st.bossY !== null) {
      let targetX = st.bossX;
      let targetY = st.bossY;
      const nearEnemy = st.enemies.find((e) => Math.abs(e.x - hx) < 260);
      if (nearEnemy && st.bossState !== 'VULNERABLE') {
        targetX = nearEnemy.x;
        targetY = nearEnemy.y;
      }
      const bossDist = Math.hypot(st.bossX - hx, st.bossY - hy);
      if ((st.bossState === 'PREP_TIME_FREEZE' || st.bossState === 'ACTIVE_TIME_FREEZE') && bossDist <= 245 && now - lastJumpMs > 650) {
        wantJump = true;
      } else if ((st.bossState === 'PREP_PUNCH' || st.bossState === 'PREP_SLAM') && bossDist <= 145) {
        moveUp = hy > 560;
        moveDown = hy <= 560;
        if (hx < st.bossX) moveLeft = true;
        else moveRight = true;
      } else {
        const standOffset = hx <= st.bossX ? -72 : 72;
        const dx = targetX + standOffset - hx;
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
          if (now - lastAttackMs >= 210) wantAttack = true;
          if ((st.enemies.length >= 2 || st.bossState === 'VULNERABLE') && now - lastSpecialMs >= 2400) wantSpecial = true;
        }
      }
    } else if (st.enemies.length > 0) {
      const sorted = [...st.enemies].sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy));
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
      if (shouldJumpHazard(hx, hy, hz, moveRight, moveLeft) && now - lastJumpMs > 700) wantJump = true;
      if (Math.abs(target.x - hx) <= 92 && Math.abs(target.y - hy) <= 24) {
        if (now - lastAttackMs >= 200) wantAttack = true;
        if (st.enemies.length >= 2 && now - lastSpecialMs >= 2600) wantSpecial = true;
      }
    } else {
      const maxWalk = Math.min(st.camBounds.maxX - 60, 6540);
      if (hx < maxWalk) {
        const desiredY = adjustYAroundObstacles(hx, hy, maxWalk, 588);
        moveRight = true;
        run = true;
        if (hy < desiredY - 14) moveDown = true;
        else if (hy > desiredY + 14) moveUp = true;
        if (shouldJumpHazard(hx, hy, hz, true, false) && now - lastJumpMs > 700) wantJump = true;
        if (isStuck) {
          moveDown = hy < 630;
          moveUp = hy >= 630;
        }
      }
    }

    await setMoveKeys(cdp, { left: moveLeft, right: moveRight, up: moveUp, down: moveDown, run });
    if (wantJump) {
      lastJumpMs = now;
      await cdp.tap('Space', 70);
    } else if (wantSpecial) {
      lastSpecialMs = now;
      await cdp.tap('KeyX', 65);
    } else if (wantAttack) {
      lastAttackMs = now;
      await cdp.tap('KeyZ', 65);
    }
    await sleep(75);
  }
  await cdp.releaseAll();
  m.elapsedWallSec = Number(((Date.now() - startWallMs) / 1000).toFixed(1));
  m.statesVisited = [...m.statesVisited];
  m.zonesVisited = [...m.zonesVisited];
  return m;
}
