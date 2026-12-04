/**
 * Jogador simulado da Fase 3 (somente teclas reais via CDP).
 * Sem teleport e sem dano forçado.
 */
import { sleep } from './cdp.mjs';
import { setMoveKeys } from './autoplay.mjs';

export async function autoplayStage03(cdp, { maxPlayMs = 200_000 } = {}) {
  const start = Date.now();
  const m = {
    heroId: null,
    statesVisited: new Set(),
    maxHeroX: 0,
    bossSeen: false,
    bossDefeated: false,
    victoryReached: false,
    gameOver: false,
    lucianoSeen: false,
    zeSeen: false,
    rtmReleased: false,
    destructibleBroken: false,
    vanSpawned: false,
    npcMaxX: 0,
    finalHp: 0,
    finalScore: 0
  };
  let lastAttack = 0;
  let stuck = { x: 0, since: Date.now() };
  let nudgeSouth = false;
  let missingSince = 0;

  while (Date.now() - start < maxPlayMs) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE03__ && window.__BUGBUSTERS_STAGE03__.getState()`);
    if (!st) {
      missingSince = missingSince || Date.now();
      if (Date.now() - missingSince > 15000) {
        m.gameOver = true;
        m.error = 'sem estado da Fase 3';
        break;
      }
      await sleep(200);
      continue;
    }
    missingSince = 0;
    m.heroId = st.heroId;
    m.statesVisited.add(st.progressionState);
    m.maxHeroX = Math.max(m.maxHeroX, st.heroX);
    m.finalHp = st.hp;
    m.finalScore = st.score;
    m.bossSeen = m.bossSeen || st.bossHp !== null;
    m.bossDefeated = m.bossDefeated || st.bossDefeated === true;
    m.victoryReached = m.victoryReached || st.victoryOpen === true || st.progressionState === 'STAGE_VICTORY' || st.progressionState === 'STAGE_COMPLETED';
    m.gameOver = m.gameOver || st.gameOverOpen === true;
    m.lucianoSeen = m.lucianoSeen || Boolean(st.luciano);
    m.zeSeen = m.zeSeen || Boolean(st.ze);
    m.rtmReleased = m.rtmReleased || st.rtmReleased === true;
    m.vanSpawned = m.vanSpawned || st.van?.spawned === true || st.van?.active === true;
    if (Array.isArray(st.npcEvents)) {
      for (const npc of st.npcEvents) m.npcMaxX = Math.max(m.npcMaxX, Number(npc.x) || 0);
    }
    if (Array.isArray(st.destructibles) && st.destructibles.some((item) => item.broken)) m.destructibleBroken = true;
    if (m.gameOver || st.progressionState === 'STAGE_COMPLETED') break;

    const now = Date.now();
    if (Math.abs(st.heroX - stuck.x) < 6) {
      if (now - stuck.since > 1400) {
        nudgeSouth = !nudgeSouth;
        stuck.since = now;
      }
    } else {
      stuck = { x: st.heroX, since: now };
    }

    let right = true;
    let left = false;
    let up = false;
    let down = false;
    const lane = nudgeSouth ? 660 : 560;
    if (st.heroY < lane - 18) down = true;
    else if (st.heroY > lane + 18) up = true;

    const lock = (st.destructibles || []).find((item) => item.id === 'rtm_lock');
    if (lock && !lock.broken && st.heroX > 3600 && st.heroX < 4100) {
      right = st.heroX < lock.x - 36;
      left = st.heroX > lock.x + 20;
      if (st.heroY < lock.groundY - 16) down = true;
      else if (st.heroY > lock.groundY + 16) up = true;
    }

    if (st.bossHp !== null && !st.bossDefeated && st.bossX) {
      const gap = st.bossX - st.heroX;
      right = gap > 70;
      left = gap < 46;
      if (String(st.bossState || '').includes('SLAM')) {
        await cdp.tap('Space', 60);
      }
    }

    if (m.victoryReached) {
      right = st.heroX < 6320;
      left = false;
    }

    await setMoveKeys(cdp, { left, right, up, down, run: true });
    if (now - lastAttack > 170) {
      lastAttack = now;
      await cdp.tap('KeyZ', 50);
    }
    await sleep(80);
  }

  await cdp.releaseAll();
  m.elapsedWallSec = Number(((Date.now() - start) / 1000).toFixed(1));
  m.statesVisited = [...m.statesVisited];
  return m;
}
