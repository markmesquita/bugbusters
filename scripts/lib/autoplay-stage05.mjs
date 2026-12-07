/** Jogador simulado da Fase 5: somente teclas reais via CDP. */
import { sleep } from './cdp.mjs';
import { setMoveKeys } from './autoplay.mjs';

export async function autoplayStage05(cdp, { maxPlayMs = 220_000, onSample = null } = {}) {
  const start = Date.now();
  const m = {
    heroId: null, statesVisited: new Set(), maxHeroX: 0, bossSeen: false,
    bossDefeated: false, victoryReached: false, gameOver: false,
    joaoSeen: false, zeSeen: false, bancoSeen: false, rdmReleased: false,
    consentGranted: false, cloneCapRespected: true, cloneSpawns: 0,
    npcMaxX: 0, finalHp: 0, finalScore: 0
  };
  let lastAttack = 0;
  let stuck = { x: 0, since: Date.now() };
  let south = false;
  let missingSince = 0;

  while (Date.now() - start < maxPlayMs) {
    const st = await cdp.eval(`window.__BUGBUSTERS_STAGE05__ && window.__BUGBUSTERS_STAGE05__.getState()`);
    if (!st) {
      missingSince ||= Date.now();
      if (Date.now() - missingSince > 15000) {
        m.gameOver = true;
        m.error = 'sem estado da Fase 5';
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
    m.bossSeen ||= st.bossHp !== null;
    m.bossDefeated ||= st.bossDefeated === true;
    m.victoryReached ||= st.victoryOpen === true || st.progressionState === 'STAGE_COMPLETED';
    m.gameOver ||= st.gameOverOpen === true;
    m.joaoSeen ||= Boolean(st.joao);
    m.zeSeen ||= Boolean(st.ze);
    m.bancoSeen ||= Boolean(st.banco);
    m.rdmReleased ||= st.rdmReleased === true;
    m.consentGranted ||= st.consentGranted === true;
    m.cloneSpawns = Math.max(m.cloneSpawns, Number(st.parasiteCloneSpawns) || 0);
    m.cloneCapRespected &&= m.cloneSpawns <= (Number(st.parasiteCloneCap) || 4);
    if (Array.isArray(st.npcEvents)) {
      for (const npc of st.npcEvents) m.npcMaxX = Math.max(m.npcMaxX, Number(npc.x) || 0);
    }
    if (onSample) await onSample(st, cdp);
    if (m.gameOver || st.progressionState === 'STAGE_COMPLETED') break;

    const now = Date.now();
    if (Math.abs(st.heroX - stuck.x) < 6) {
      if (now - stuck.since > 1400) {
        south = !south;
        stuck.since = now;
      }
    } else stuck = { x: st.heroX, since: now };

    const nearest = (st.enemies || []).slice().sort((a, b) => Math.abs(a.x - st.heroX) - Math.abs(b.x - st.heroX))[0];
    let right = !nearest;
    let left = false;
    let up = false;
    let down = false;
    const crossingVoid =
      (st.heroX > 1010 && st.heroX < 1270) ||
      (st.heroX > 1610 && st.heroX < 1885);
    // Abismos ficam no sul; o autoplay prioriza a faixa norte.
    const lane = crossingVoid ? 545 : south ? 640 : 545;
    if (st.heroY < lane - 18) down = true;
    else if (st.heroY > lane + 18) up = true;

    if (nearest && st.bossHp === null) {
      const gap = nearest.x - st.heroX;
      right = gap > 52;
      left = gap < 30;
      if (!crossingVoid) {
        if (st.heroY < nearest.y - 16) down = true;
        else if (st.heroY > nearest.y + 16) up = true;
        else up = down = false;
      }
    }
    if (st.bossHp !== null && !st.bossDefeated && st.bossX) {
      const gap = st.bossX - st.heroX;
      right = gap > 72;
      left = gap < 44;
      if (String(st.bossState).includes('SPECIAL') || String(st.bossState).includes('SCROLLS')) {
        await cdp.tap('Space', 45);
      }
    }
    if (crossingVoid) {
      right = true;
      left = false;
      up = st.heroY > 560;
      down = false;
      if (st.heroZ < 36) await cdp.tap('Space', 55);
    }
    if (m.victoryReached || st.progressionState === 'STAGE_VICTORY') {
      right = st.heroX < 6320;
      left = false;
    }
    await setMoveKeys(cdp, { left, right, up, down, run: true });
    if (now - lastAttack > 165) {
      lastAttack = now;
      await cdp.tap('KeyZ', 45);
    }
    await sleep(80);
  }
  await cdp.releaseAll();
  m.elapsedWallSec = Number(((Date.now() - start) / 1000).toFixed(1));
  m.statesVisited = [...m.statesVisited];
  return m;
}
