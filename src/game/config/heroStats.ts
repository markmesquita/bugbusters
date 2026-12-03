import { HEROES_CONFIG, HeroProfile } from './heroesConfig';

/**
 * Atributos comparativos da seleção de personagem (R04.04).
 *
 * NENHUM valor é duplicado aqui: tudo é lido de `heroesConfig.ts` (os mesmos campos que `HeroEntity` usa em gameplay).
 * Não existe configuração própria de resistência/defesa no gameplay; por isso HP é exibido como
 * "HP / RESISTÊNCIA" (indicador explícito) e NÃO há uma barra independente de resistência.
 *
 * Normalização da barra: `ratio = max(STAT_BAR_MIN_FILL, valor / maiorValorDoElenco)`, onde o maior valor é
 * calculado dinamicamente sobre `HEROES_CONFIG` (o melhor herói em cada atributo enche 100%).
 */
export const STAT_BAR_MIN_FILL = 0.06;

export type HeroStatId = 'hp' | 'strength' | 'speed' | 'reach' | 'special';

export interface HeroStatBar {
  id: HeroStatId;
  label: string;
  /** Valor real (unidade de gameplay). */
  value: number;
  /** Maior valor do elenco para o mesmo atributo (denominador da normalização). */
  rosterMax: number;
  /** 0..1 para preenchimento da barra. */
  ratio: number;
  /** Sufixo exibido após o valor. */
  unit: string;
  /** Campo(s) de `heroesConfig.ts` que originam o valor (rastreabilidade). */
  source: string;
}

interface StatDef {
  id: HeroStatId;
  label: string;
  unit: string;
  source: string;
  read: (h: HeroProfile) => number;
}

export const HERO_STAT_DEFS: readonly StatDef[] = [
  { id: 'hp', label: 'HP / RESISTÊNCIA', unit: 'HP', source: 'combat.maxHp', read: (h) => h.combat.maxHp },
  {
    id: 'strength',
    label: 'FORÇA (COMBO)',
    unit: 'dano',
    source: 'combat.attack1Damage + attack2Damage + attack3Damage',
    read: (h) => h.combat.attack1Damage + h.combat.attack2Damage + h.combat.attack3Damage
  },
  { id: 'speed', label: 'VELOCIDADE', unit: 'px/s', source: 'moveSpeedX', read: (h) => h.moveSpeedX },
  { id: 'reach', label: 'ALCANCE', unit: 'px', source: 'combat.attackReachX', read: (h) => h.combat.attackReachX },
  { id: 'special', label: 'ESPECIAL', unit: 'dano', source: 'combat.specialDamage', read: (h) => h.combat.specialDamage }
];

export function buildHeroStatBars(hero: HeroProfile, roster: readonly HeroProfile[] = HEROES_CONFIG): HeroStatBar[] {
  return HERO_STAT_DEFS.map((def) => {
    const value = def.read(hero);
    const rosterMax = Math.max(...roster.map((h) => def.read(h)));
    const ratio = Math.min(1, Math.max(STAT_BAR_MIN_FILL, rosterMax > 0 ? value / rosterMax : 0));
    return { id: def.id, label: def.label, value, rosterMax, ratio, unit: def.unit, source: def.source };
  });
}
