import Phaser from 'phaser';
import { HEROES_CONFIG, HeroId } from '../config/heroesConfig';

export type HeroAnimationState =
  | 'IDLE'
  | 'WALK'
  | 'RUN'
  | 'ATTACK_1'
  | 'ATTACK_2'
  | 'ATTACK_3'
  | 'ATTACK_COMBO'
  | 'WEAPON'
  | 'SPECIAL'
  | 'JUMP'
  | 'JUMP_ATTACK'
  | 'LAND'
  | 'HURT'
  | 'KNOCKDOWN'
  | 'GETUP'
  | 'VICTORY';

export interface HeroAnimationDefinition {
  state: HeroAnimationState;
  animKey: string;
  frames: string[];
  frameRate: number;
  repeat: number;
  description: string;
}

export interface HeroSheetCatalogSpec {
  heroId: HeroId;
  atlasKey: string;
  sheetTextureKey: string;
  conceptTextureKey: string;
  sheetDimensions: { width: number; height: number };
  visualGridReference: '6x8 R03 + Complementares R02 (52 Frames RGBA)';
  atlasCoordinatesHomologated: true;
  allFrameNames: readonly string[];
  animations: Record<HeroAnimationState, HeroAnimationDefinition>;
  missingAnimationsNote: string[];
}

const BASE_48_FRAMES: readonly string[] = [
  'idle_01', 'idle_02', 'idle_03', 'idle_04', 'idle_05', 'idle_06',
  'walk_01', 'walk_02', 'walk_03', 'walk_04', 'walk_05', 'walk_06',
  'run_01', 'run_02', 'run_03', 'run_04', 'run_05', 'run_06',
  'attack1_01', 'attack1_02', 'attack1_03', 'attack1_04', 'attack1_05', 'attack1_06',
  'attack2_01', 'attack2_02', 'attack2_03', 'attack2_04', 'attack2_05', 'attack2_06',
  'jump_01', 'jump_02', 'jump_03', 'jump_04', 'jump_05', 'jump_06',
  'hurt_01', 'hurt_02', 'hurt_03', 'hurt_04', 'hurt_05', 'hurt_06',
  'victory_01', 'victory_02', 'victory_03', 'victory_04', 'victory_05', 'victory_06'
];

function buildR03HeroAnimations(
  heroId: HeroId,
  r02SpecialFrame: string,
  r02FinisherFrame: string
): Record<HeroAnimationState, HeroAnimationDefinition> {
  return {
    IDLE: {
      state: 'IDLE',
      animKey: `${heroId}:idle`,
      frames: ['idle_01', 'idle_02', 'idle_03', 'idle_04', 'idle_05', 'idle_06'],
      frameRate: 6,
      repeat: -1,
      description: 'Animação de repouso permanente (6 frames a 6 FPS em loop)'
    },
    WALK: {
      state: 'WALK',
      animKey: `${heroId}:walk`,
      frames: ['walk_01', 'walk_02', 'walk_03', 'walk_04', 'walk_05', 'walk_06'],
      frameRate: 10,
      repeat: -1,
      description: 'Ciclo completo de caminhada (6 frames a 10 FPS em loop)'
    },
    RUN: {
      state: 'RUN',
      animKey: `${heroId}:run`,
      frames: ['run_01', 'run_02', 'run_03', 'run_04', 'run_05', 'run_06'],
      frameRate: 14,
      repeat: -1,
      description: 'Ciclo de corrida independente (6 frames a 14 FPS em loop)'
    },
    ATTACK_1: {
      state: 'ATTACK_1',
      animKey: `${heroId}:attack_1`,
      frames: ['attack1_01', 'attack1_02', 'attack1_03', 'attack1_04', 'attack1_05', 'attack1_06'],
      frameRate: 14,
      repeat: 0,
      description: 'Ataque 1 com preparação, janela ativa e recuperação (6 frames a 14 FPS)'
    },
    ATTACK_2: {
      state: 'ATTACK_2',
      animKey: `${heroId}:attack_2`,
      frames: ['attack2_01', 'attack2_02', 'attack2_03', 'attack2_04', 'attack2_05', 'attack2_06'],
      frameRate: 14,
      repeat: 0,
      description: 'Ataque 2 / Arma característica com preparação, impacto e recuperação (6 frames a 14 FPS)'
    },
    ATTACK_3: {
      state: 'ATTACK_3',
      animKey: `${heroId}:attack_3`,
      frames: ['attack2_01', 'attack2_02', r02FinisherFrame, r02FinisherFrame, 'attack2_05', 'attack2_06'],
      frameRate: 13,
      repeat: 0,
      description: 'Finalizador do combo básico integrando pose complementar homologada da R02'
    },
    ATTACK_COMBO: {
      state: 'ATTACK_COMBO',
      animKey: `${heroId}:attack_combo`,
      frames: [
        'attack1_01', 'attack1_03', 'attack1_04', 'attack1_06',
        'attack2_01', 'attack2_03', 'attack2_04', r02FinisherFrame
      ],
      frameRate: 10,
      repeat: -1,
      description: 'Sequência demonstrativa do combo completo para o Inspetor Técnico'
    },
    WEAPON: {
      state: 'WEAPON',
      animKey: `${heroId}:weapon`,
      frames: ['victory_04', 'victory_05', 'attack2_03', 'attack2_04', 'attack2_05', 'attack2_06'],
      frameRate: 13,
      repeat: 0,
      description: 'Ataque utilizando a arma característica do herói'
    },
    SPECIAL: {
      state: 'SPECIAL',
      animKey: `${heroId}:special`,
      frames: ['attack1_01', r02SpecialFrame, r02SpecialFrame, r02SpecialFrame, 'victory_04', 'victory_06'],
      frameRate: 11,
      repeat: 0,
      description: 'Golpe Especial oficial do GDD (Stack Overflow / Hotfix Relâmpago / Onda Sonora Bass)'
    },
    JUMP: {
      state: 'JUMP',
      animKey: `${heroId}:jump`,
      frames: ['jump_01', 'jump_02', 'jump_03', 'jump_04', 'jump_05', 'jump_06'],
      frameRate: 12,
      repeat: 0,
      description: 'Salto com preparação, elevação, ápice e descida sincronizados com física Z'
    },
    JUMP_ATTACK: {
      state: 'JUMP_ATTACK',
      animKey: `${heroId}:jump_attack`,
      frames: ['jump_03', 'attack1_03', 'attack1_04', 'jump_05'],
      frameRate: 14,
      repeat: 0,
      description: 'Ataque aéreo durante o salto'
    },
    LAND: {
      state: 'LAND',
      animKey: `${heroId}:land`,
      frames: ['jump_06', 'idle_01'],
      frameRate: 14,
      repeat: 0,
      description: 'Aterrissagem tática no solo'
    },
    HURT: {
      state: 'HURT',
      animKey: `${heroId}:hurt`,
      frames: ['hurt_01', 'hurt_02', 'hurt_03', 'hurt_04', 'hurt_05', 'hurt_06'],
      frameRate: 12,
      repeat: 0,
      description: 'Reação a dano (6 frames a 12 FPS)'
    },
    KNOCKDOWN: {
      state: 'KNOCKDOWN',
      animKey: `${heroId}:knockdown`,
      frames: ['hurt_02', 'hurt_04', 'knockdown_02', 'knockdown_02', 'getup_03'],
      frameRate: 7,
      repeat: 0,
      description: 'Queda ao solo e recuperação'
    },
    GETUP: {
      state: 'GETUP',
      animKey: `${heroId}:getup`,
      frames: ['getup_03', 'idle_01'],
      frameRate: 8,
      repeat: 0,
      description: 'Recuperação após queda'
    },
    VICTORY: {
      state: 'VICTORY',
      animKey: `${heroId}:victory`,
      frames: ['victory_01', 'victory_02', 'victory_03', 'victory_04', 'victory_05', 'victory_06'],
      frameRate: 8,
      repeat: 0,
      description: 'Sequência de vitória e empunhadura de equipamento (6 frames a 8 FPS)'
    }
  };
}

export const HERO_ANIMATION_REGISTRY: Record<HeroId, HeroSheetCatalogSpec> = {
  roberio: {
    heroId: 'roberio',
    atlasKey: 'hero_roberio_r03_atlas',
    sheetTextureKey: 'hero_roberio_sheet',
    conceptTextureKey: 'hero_roberio_concept',
    sheetDimensions: { width: 1320, height: 1800 },
    visualGridReference: '6x8 R03 + Complementares R02 (52 Frames RGBA)',
    atlasCoordinatesHomologated: true,
    allFrameNames: [
      ...BASE_48_FRAMES,
      'special_stackoverflow_01',
      'attack_slam_java_03',
      'knockdown_02',
      'getup_03'
    ],
    animations: buildR03HeroAnimations('roberio', 'special_stackoverflow_01', 'attack_slam_java_03'),
    missingAnimationsNote: [
      'Todos os 8 estados base R03 (48 frames) + 4 frames complementares R02 integrados.',
      'Halo verde de borda removido preservando o emblema amarelo Java.'
    ]
  },
  carlos: {
    heroId: 'carlos',
    atlasKey: 'hero_carlos_r03_atlas',
    sheetTextureKey: 'hero_carlos_sheet',
    conceptTextureKey: 'hero_carlos_concept',
    sheetDimensions: { width: 1320, height: 1800 },
    visualGridReference: '6x8 R03 + Complementares R02 (52 Frames RGBA)',
    atlasCoordinatesHomologated: true,
    allFrameNames: [
      ...BASE_48_FRAMES,
      'special_hotfix_01',
      'attack_kick_python_03',
      'knockdown_02',
      'getup_03'
    ],
    animations: buildR03HeroAnimations('carlos', 'special_hotfix_01', 'attack_kick_python_03'),
    missingAnimationsNote: [
      'Todos os 8 estados base R03 (48 frames) + 4 frames complementares R02 integrados.'
    ]
  },
  mark: {
    heroId: 'mark',
    atlasKey: 'hero_mark_r03_atlas',
    sheetTextureKey: 'hero_mark_sheet',
    conceptTextureKey: 'hero_mark_concept',
    sheetDimensions: { width: 1320, height: 1800 },
    visualGridReference: '6x8 R03 + Complementares R02 (52 Frames RGBA)',
    atlasCoordinatesHomologated: true,
    allFrameNames: [
      ...BASE_48_FRAMES,
      'special_bass_wave_01',
      'attack_json_burst_03',
      'knockdown_02',
      'getup_03'
    ],
    animations: buildR03HeroAnimations('mark', 'special_bass_wave_01', 'attack_json_burst_03'),
    missingAnimationsNote: [
      'Todos os 8 estados base R03 (48 frames) + 4 frames complementares R02 integrados.'
    ]
  }
};

export function registerAllHeroAnimations(scene: Phaser.Scene): void {
  for (const hero of HEROES_CONFIG) {
    const spec = HERO_ANIMATION_REGISTRY[hero.id];
    if (!scene.textures.exists(spec.atlasKey)) continue;

    for (const def of Object.values(spec.animations)) {
      if (scene.anims.exists(def.animKey)) continue;

      scene.anims.create({
        key: def.animKey,
        frames: def.frames.map((frameName) => ({
          key: spec.atlasKey,
          frame: frameName
        })),
        frameRate: def.frameRate,
        repeat: def.repeat
      });
    }
  }
}

export function registerCharacterAnimations(
  scene: Phaser.Scene,
  atlasKey: string,
  prefixKey: string,
  rows: Array<{ name: string; fps: number; repeat: number }>
): void {
  if (!scene.textures.exists(atlasKey)) return;
  for (const row of rows) {
    const animKey = `${prefixKey}:${row.name}`;
    if (scene.anims.exists(animKey)) continue;
    const texture = scene.textures.get(atlasKey);
    const frames: Array<{ key: string; frame: string }> = [];
    for (let i = 1; i <= 8; i += 1) {
      const frame = `${row.name}_${i.toString().padStart(2, '0')}`;
      if (!texture.has(frame)) break;
      frames.push({ key: atlasKey, frame });
    }
    if (frames.length === 0) continue;
    scene.anims.create({
      key: animKey,
      frames,
      frameRate: row.fps,
      repeat: row.repeat
    });
  }
}
