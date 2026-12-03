/**
 * Suporte emergencial do Luciano (PO).
 * Parâmetros PROVISÓRIOS — aguardam avaliação do PO. Não alteram atributos dos heróis.
 */
export const LUCIANO_EMERGENCY_SUPPORT = {
  provisional: true,
  /** HP atual / HP máximo. */
  hpRatioAtMost: 0.25,
  minThreateningEnemies: 3,
  /** Distância em px para um inimigo contar como ameaça ao herói. */
  threatRangePx: 320,
  /** A condição precisa permanecer verdadeira por este tempo. */
  persistMs: 3000,
  maxInterventionsPerStage: 1,
  allowDuringBoss: false
} as const;

export interface LucianoEmergencyClock {
  persistMs: number;
}

export interface LucianoEmergencyInput {
  hp: number;
  maxHp: number;
  threateningEnemies: number;
  bossActive: boolean;
  supportAlreadyUsed: boolean;
  vehiclePathAvailable: boolean;
  dtMs: number;
}

/** Relógio puro. Não dispara suporte sozinho; a cena só age quando `trigger` é verdadeiro. */
export function tickLucianoEmergency(
  clock: LucianoEmergencyClock,
  input: LucianoEmergencyInput
): { trigger: boolean } {
  const cfg = LUCIANO_EMERGENCY_SUPPORT;
  const ratio = input.maxHp > 0 ? input.hp / input.maxHp : 1;
  const armed =
    !input.supportAlreadyUsed &&
    input.vehiclePathAvailable &&
    (cfg.allowDuringBoss || !input.bossActive) &&
    ratio <= cfg.hpRatioAtMost &&
    input.threateningEnemies >= cfg.minThreateningEnemies;
  if (!armed) {
    clock.persistMs = 0;
    return { trigger: false };
  }
  clock.persistMs += Math.max(0, input.dtMs);
  if (clock.persistMs >= cfg.persistMs) {
    return { trigger: true };
  }
  return { trigger: false };
}
