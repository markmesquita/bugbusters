import { WORLD_CHARACTER_SCALES } from './worldScaleConfig';
import { JUMP_PHYSICS_CONFIG } from './jumpConfig';

export type HeroId = 'roberio' | 'carlos' | 'mark';

export interface HeroAttributes {
  strength: 1 | 2 | 3 | 4 | 5;
  speed: 1 | 2 | 3 | 4 | 5;
  reach: 1 | 2 | 3 | 4 | 5;
}

export interface HeroCombatStats {
  maxHp: number;
  attack1Damage: number;
  attack2Damage: number;
  attack3Damage: number;
  jumpAttackDamage: number;
  specialDamage: number;
  attackReachX: number;
  attackDepthY: number;
  specialRadiusX: number;
  specialRadiusY: number;
}

export interface HeroProfile {
  id: HeroId;
  name: string;
  title: string;
  capeAndBadge: string;
  emblemText: string;
  primaryColorHex: number;
  accentColorHex: number;
  cssColor: string;
  attributes: HeroAttributes;
  moveSpeedX: number;
  moveSpeedY: number;
  runSpeedX: number;
  runSpeedY: number;
  jumpVelocity: number;
  combat: HeroCombatStats;
  basicCombo: string[];
  specialMoveName: string;
  specialMoveDescription: string;
  favoriteWeapon: string;
  conceptTextureKey: string;
  sheetTextureKey: string;
  atlasKey: string;
  atlasTexturePath: string;
  atlasJsonPath: string;
  baseScale: number;
  virtualOrigin: { x: number; y: number };
}

export const HEROES_CONFIG: readonly HeroProfile[] = [
  {
    id: 'roberio',
    name: 'RÓBERIO',
    title: 'O Tanque Fullstack',
    capeAndBadge: 'Capa Vermelha / Emblema Java Amarelo',
    emblemText: 'JAVA',
    primaryColorHex: 0xdc2626,
    accentColorHex: 0xfacc15,
    cssColor: '#ef4444',
    attributes: {
      strength: 5,
      speed: 3,
      reach: 4
    },
    moveSpeedX: 235,
    moveSpeedY: 168,
    runSpeedX: 348,
    runSpeedY: 242,
    jumpVelocity: JUMP_PHYSICS_CONFIG.profiles.roberio.initialVelocityZ,
    combat: {
      maxHp: 140,
      attack1Damage: 18,
      attack2Damage: 26,
      attack3Damage: 38,
      jumpAttackDamage: 24,
      specialDamage: 44,
      attackReachX: 112,
      attackDepthY: 36,
      specialRadiusX: 185,
      specialRadiusY: 74
    },
    basicCombo: ['Soco Direto', 'Golpe de Teclado Mecânico', 'Impacto JAVA no chão'],
    specialMoveName: 'Stack Overflow',
    specialMoveDescription:
      'Gira a capa vermelha criando uma onda de choque que derruba todos os bugs ao redor.',
    favoriteWeapon: 'Teclado Mecânico Pesado / Monitor CRT',
    conceptTextureKey: 'hero_roberio_concept',
    sheetTextureKey: 'hero_roberio_sheet',
    atlasKey: 'hero_roberio_r03_atlas',
    atlasTexturePath: 'assets/processed/r03/heroes/hero_roberio_r03_atlas.png',
    atlasJsonPath: 'assets/processed/r03/heroes/hero_roberio_r03_atlas.json',
    baseScale: WORLD_CHARACTER_SCALES.roberio.renderScale,
    virtualOrigin: { x: 0.5, y: 1.0 }
  },
  {
    id: 'carlos',
    name: 'CARLOS',
    title: 'O Ágil',
    capeAndBadge: 'Capa Azul / Boina Branca',
    emblemText: 'PY',
    primaryColorHex: 0x2563eb,
    accentColorHex: 0x38bdf8,
    cssColor: '#3b82f6',
    attributes: {
      strength: 3,
      speed: 5,
      reach: 3
    },
    moveSpeedX: 325,
    moveSpeedY: 228,
    runSpeedX: 478,
    runSpeedY: 326,
    jumpVelocity: JUMP_PHYSICS_CONFIG.profiles.carlos.initialVelocityZ,
    combat: {
      maxHp: 110,
      attack1Damage: 13,
      attack2Damage: 19,
      attack3Damage: 29,
      jumpAttackDamage: 20,
      specialDamage: 35,
      attackReachX: 94,
      attackDepthY: 32,
      specialRadiusX: 205,
      specialRadiusY: 60
    },
    basicCombo: ['Sequência relâmpago de socos', 'Gancho Elétrico', 'Voadora Dupla Python'],
    specialMoveName: 'Hotfix Relâmpago',
    specialMoveDescription:
      'Avança em alta velocidade atravessando a arena com um rastro elétrico azul.',
    favoriteWeapon: 'Notebook PLAC (arremesso de alto impacto)',
    conceptTextureKey: 'hero_carlos_concept',
    sheetTextureKey: 'hero_carlos_sheet',
    atlasKey: 'hero_carlos_r03_atlas',
    atlasTexturePath: 'assets/processed/r03/heroes/hero_carlos_r03_atlas.png',
    atlasJsonPath: 'assets/processed/r03/heroes/hero_carlos_r03_atlas.json',
    baseScale: WORLD_CHARACTER_SCALES.carlos.renderScale,
    virtualOrigin: { x: 0.5, y: 1.0 }
  },
  {
    id: 'mark',
    name: 'MARK',
    title: 'O Técnico Preciso',
    capeAndBadge: 'Capa Escura / Headphone',
    emblemText: 'C++',
    primaryColorHex: 0x334155,
    accentColorHex: 0x22d3ee,
    cssColor: '#22d3ee',
    attributes: {
      strength: 4,
      speed: 4,
      reach: 4
    },
    moveSpeedX: 285,
    moveSpeedY: 202,
    runSpeedX: 418,
    runSpeedY: 290,
    jumpVelocity: JUMP_PHYSICS_CONFIG.profiles.mark.initialVelocityZ,
    combat: {
      maxHp: 125,
      attack1Damage: 15,
      attack2Damage: 22,
      attack3Damage: 33,
      jumpAttackDamage: 22,
      specialDamage: 38,
      attackReachX: 122,
      attackDepthY: 34,
      specialRadiusX: 198,
      specialRadiusY: 66
    },
    basicCombo: ['Golpe Preciso de Artes Marciais', 'Chute Frontal Técnico', 'Rajada JSON / API'],
    specialMoveName: 'Onda Sonora Bass',
    specialMoveDescription:
      'Usa o headphone para disparar uma onda sônica C++ que atordoa os inimigos.',
    favoriteWeapon: 'Pistola de Código API / REST',
    conceptTextureKey: 'hero_mark_concept',
    sheetTextureKey: 'hero_mark_sheet',
    atlasKey: 'hero_mark_r03_atlas',
    atlasTexturePath: 'assets/processed/r03/heroes/hero_mark_r03_atlas.png',
    atlasJsonPath: 'assets/processed/r03/heroes/hero_mark_r03_atlas.json',
    baseScale: WORLD_CHARACTER_SCALES.mark.renderScale,
    virtualOrigin: { x: 0.5, y: 1.0 }
  }
] as const;

export function getHeroProfile(heroId: HeroId): HeroProfile {
  const found = HEROES_CONFIG.find((h) => h.id === heroId);
  return found ?? HEROES_CONFIG[0];
}
