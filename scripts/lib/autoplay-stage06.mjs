/** Jogador simulado da Fase 6: usa somente entradas reais via CDP. */
import { sleep } from './cdp.mjs';
import { setMoveKeys } from './autoplay.mjs';

export async function autoplayStage06(cdp, { maxPlayMs = 320_000, onSample = null } = {}) {
  const start = Date.now();
  const metrics = {
    heroId: null, statesVisited: new Set(), finaleSteps: new Set(), maxHeroX: 0,
    bossSeen: false, bossDefeated: false, finaleStarted: false, victoryPersisted: false,
    rdmReleased: false, zeSeen: false, gameOver: false, finalHp: 0, finalScore: 0,
    menuReached: false
  };
  let lastAttack = 0;
  let lastSpecial = 0;
  let lastLog = 0;
  let stuck = { x: 0, since: Date.now() };
  let laneSouth = false;
  let missingSince = 0;

  while (Date.now() - start < maxPlayMs) {
    const active = await cdp.eval(`window.__BUGBUSTERS_GAME__?.scene?.getScenes?.(true)?.map(s => s.sys.settings.key) || []`);
    if (Array.isArray(active) && active.includes('MainMenuScene') &&
        !active.includes('Stage06Scene') && metrics.finaleStarted) {
      const evidence = await cdp.eval(`window.__BUGBUSTERS_FINALE_EVIDENCE__ || null`);
      for (const step of evidence?.steps || []) metrics.finaleSteps.add(step);
      metrics.victoryPersisted ||= evidence?.victoryPersisted === true;
      metrics.menuReached = true;
      break;
    }
    const state = await cdp.eval(`window.__BUGBUSTERS_STAGE06__?.getState()`);
    if (!state) {
      missingSince ||= Date.now();
      if (Date.now() - missingSince > 15000) {
        metrics.error = 'sem estado da Fase 6';
        break;
      }
      await sleep(180);
      continue;
    }
    missingSince = 0;
    metrics.heroId = state.heroId;
    metrics.statesVisited.add(state.progressionState);
    for (const step of state.finaleStepsVisited || []) metrics.finaleSteps.add(step);
    metrics.maxHeroX = Math.max(metrics.maxHeroX, state.heroX);
    metrics.finalHp = state.hp;
    metrics.finalScore = state.score;
    metrics.bossSeen ||= state.bossHp !== null;
    metrics.bossDefeated ||= state.bossDefeated === true;
    metrics.finaleStarted ||= state.finaleStarted === true;
    metrics.victoryPersisted ||= state.victoryPersisted === true || state.session?.campaignCompleted === true;
    metrics.rdmReleased ||= state.rdmReleased === true;
    metrics.zeSeen ||= Boolean(state.ze);
    metrics.gameOver ||= state.gameOverOpen === true;
    if (onSample) await onSample(state, cdp);
    if (metrics.gameOver) break;

    if (state.finaleStarted) {
      await setMoveKeys(cdp, {});
      if (Date.now() - lastAttack > 900) {
        lastAttack = Date.now();
        await cdp.tap('Space', 40);
        await cdp.tap('Enter', 40);
      }
      await sleep(120);
      continue;
    }

    const now = Date.now();
    if (now - lastLog > 15000) {
      lastLog = now;
      console.log(`[stage06] ${state.progressionState} x=${state.heroX} hp=${state.hp} enemies=${state.activeEnemies} boss=${state.bossHp}`);
    }
    if (Math.abs(state.heroX - stuck.x) < 6) {
      if (now - stuck.since > 1500) {
        laneSouth = !laneSouth;
        stuck.since = now;
      }
    } else stuck = { x: state.heroX, since: now };

    const forceAdvance = ['ZONE1_CLEARED', 'ZONE2_ENTRY', 'ZONE2_CLEARED', 'ZONE2_RDM_SYNC'].includes(state.progressionState);
    const nearest = (state.enemies || []).slice()
      .sort((a, b) => Math.abs(a.x - state.heroX) - Math.abs(b.x - state.heroX))[0];
    let right = !nearest || forceAdvance;
    let left = false;
    let up = false;
    let down = false;
    const lane = laneSouth ? 638 : 555;
    if (state.heroY < lane - 18) down = true;
    else if (state.heroY > lane + 18) up = true;

    if (nearest && state.bossHp === null && !forceAdvance) {
      const gap = nearest.x - state.heroX;
      right = gap > 56;
      left = gap < 28;
      if (state.heroY < nearest.y - 17) down = true;
      else if (state.heroY > nearest.y + 17) up = true;
      else up = down = false;
    }
    if (forceAdvance) { right = true; left = false; }
    if (state.bossHp !== null && !state.bossDefeated && state.bossX) {
      const gap = state.bossX - state.heroX;
      right = gap > 76;
      left = gap < 42;
      if (String(state.bossState).includes('STORM') || String(state.bossState).includes('PROJECTILE')) {
        await cdp.tap('Space', 45);
      }
      if (state.heroY < state.bossY - 17) down = true;
      else if (state.heroY > state.bossY + 17) up = true;
    }
    await setMoveKeys(cdp, { left, right, up, down, run: true });
    if (nearest && nearest.kind === 'DRONE_500' && Math.abs(nearest.y - state.heroY) > 20) {
      await cdp.tap('Space', 40);
    }
    if (now - stuck.since > 5000 && (nearest || state.bossHp !== null)) {
      await cdp.tap('KeyX', 55);
      await cdp.tap('Space', 40);
      stuck.since = now;
    }
    if (now - lastAttack > 140) {
      lastAttack = now;
      await cdp.tap('KeyZ', 42);
    }
    if (now - lastSpecial > 1800 && (nearest || state.bossHp !== null)) {
      lastSpecial = now;
      await cdp.tap('KeyX', 55);
    }
    await sleep(70);
  }
  await cdp.releaseAll();
  metrics.elapsedWallSec = Number(((Date.now() - start) / 1000).toFixed(1));
  metrics.statesVisited = [...metrics.statesVisited];
  metrics.finaleSteps = [...metrics.finaleSteps];
  return metrics;
}
