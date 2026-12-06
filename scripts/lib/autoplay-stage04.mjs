/**
 * Jogador simulado da Fase 4 (somente teclas reais via CDP).
 * Sem teleport e sem dano forçado.
 */
import { sleep } from './cdp.mjs';
import { setMoveKeys } from './autoplay.mjs';

export async function autoplayStage04(cdp, { maxPlayMs = 200_000, onSample = null } = {}) {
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
    rdmReleased: false,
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
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE04__ && window.__BUGBUSTERS_STAGE04__.getState()`);
    if (!st) {
      missingSince = missingSince || Date.now();
      if (Date.now() - missingSince > 15000) {
        m.gameOver = true;
        m.error = 'sem estado da Fase 4';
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
    m.rdmReleased = m.rdmReleased || st.rdmReleased === true;
    m.vanSpawned = m.vanSpawned || st.van?.spawned === true || st.van?.active === true;
    if (onSample) await onSample(st, cdp);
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

    const nearest = (st.enemies || []).slice().sort((a, b) => Math.abs(a.x - st.heroX) - Math.abs(b.x - st.heroX))[0];
    let right = !nearest;
    let left = false;
    let up = false;
    let down = false;
    const lane = nudgeSouth ? 660 : 560;
    if (st.heroY < lane - 18) down = true;
    else if (st.heroY > lane + 18) up = true;

    if (nearest && st.bossHp === null) {
      const gap = nearest.x - st.heroX;
      const want = nearest.kind === 'DRONE_500' ? 160 : 48;
      right = gap > want;
      left = gap < want - 24;
      if (st.heroY < nearest.y - 18) down = true;
      else if (st.heroY > nearest.y + 18) up = true;
      else {
        down = false;
        up = false;
      }
      if (nearest.kind === 'DRONE_500' && Math.abs(gap) < 190 && now - lastAttack > 500) {
        await cdp.tap('Space', 40);
      }
    }

    const lock = (st.destructibles || []).find((item) => item.id === 'rdm_lock');
    if (lock && !lock.broken && st.heroX > 2700 && st.heroX < 3400) {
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
