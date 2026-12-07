import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { HEROES_CONFIG } from '../config/heroesConfig';
import { preloadTextSafeAtlases } from '../systems/TextSafeFacing';
import { UI_ASSET_PATHS, UI_TEXTURE_KEYS } from '../config/uiConfig';
import {
  registerAllHeroAnimations,
  registerCharacterAnimations
} from '../animations/HeroAnimationRegistry';

export class PreloadScene extends Phaser.Scene {
  private progressBarFill!: Phaser.GameObjects.Rectangle;
  private statusText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: SCENE_KEYS.PRELOAD });
  }

  public preload(): void {
    const cx = GAME_RESOLUTION.WIDTH / 2;
    const cy = GAME_RESOLUTION.HEIGHT / 2;

    this.cameras.main.setBackgroundColor('#090d16');

    this.add
      .text(cx, cy - 86, 'BUGBUSTERS – A BATALHA PELA ANTECIPAÇÃO', {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#facc15',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    const barWidth = 520;
    const barHeight = 24;

    this.add
      .rectangle(cx, cy, barWidth + 8, barHeight + 8, 0x1e293b, 1)
      .setStrokeStyle(2, 0x38bdf8, 0.9);

    this.progressBarFill = this.add
      .rectangle(cx - barWidth / 2, cy, 4, barHeight, 0x22c55e, 1)
      .setOrigin(0, 0.5);

    this.statusText = this.add
      .text(cx, cy + 36, 'Carregando recursos da Fase 1...', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e2e8f0'
      })
      .setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      this.progressBarFill.width = Math.max(4, Math.round(barWidth * value));
      this.statusText.setText(`Carregando... ${Math.round(value * 100)}%`);
    });

    // Experiência arcade R04.03-V3: arte splash oficial, marcas institucionais e fundo do menu
    this.load.image(UI_TEXTURE_KEYS.SPLASH, UI_ASSET_PATHS.SPLASH);
    this.load.image(UI_TEXTURE_KEYS.LOGO_CSOL4, UI_ASSET_PATHS.LOGO_CSOL4);
    this.load.image(UI_TEXTURE_KEYS.LOGO_PLAC, UI_ASSET_PATHS.LOGO_PLAC);
    this.load.image(UI_TEXTURE_KEYS.LOGO_PRODEB, UI_ASSET_PATHS.LOGO_PRODEB);
    this.load.image(UI_TEXTURE_KEYS.LOGO_BUGBUSTERS, UI_ASSET_PATHS.LOGO_BUGBUSTERS);
    this.load.image(UI_TEXTURE_KEYS.MENU_BG, UI_ASSET_PATHS.MENU_BG);

    // Recursos reconstruídos da Fase 1 (R02 + R03 + R03-C2)
    this.load.image('stage01_panorama', 'assets/processed/stage01/stage01_panorama.png');
    this.load.image('stage01_floor_tile', 'assets/processed/stage01/stage01_floor_tile.png');
    this.load.image(
      'stage01_c2_parallax_sky',
      'assets/processed/r03_c2/stage01/stage01_parallax_sky.png'
    );
    this.load.image(
      'stage01_c2_parallax_horizon',
      'assets/processed/r03_c2/stage01/stage01_parallax_horizon.png'
    );
    this.load.image(
      'stage01_c2_floor_z1',
      'assets/processed/r03_c2/stage01/stage01_floor_z1.png'
    );
    this.load.image(
      'stage01_c2_floor_z2',
      'assets/processed/r03_c2/stage01/stage01_floor_z2.png'
    );
    this.load.image(
      'stage01_c2_floor_z3',
      'assets/processed/r03_c2/stage01/stage01_floor_z3.png'
    );

    this.load.atlas(
      'stage01_props_atlas',
      'assets/processed/stage01/stage01_props_atlas.png',
      'assets/processed/stage01/stage01_props_atlas.json'
    );
    this.load.atlas(
      'stage01_c2_arch_atlas',
      'assets/processed/r03_c2/stage01/stage01_c2_arch_atlas.png',
      'assets/processed/r03_c2/stage01/stage01_c2_arch_atlas.json'
    );
    this.load.atlas(
      'stage01_hydrant_atlas',
      'assets/processed/r03/stage01/stage01_hydrant_atlas.png',
      'assets/processed/r03/stage01/stage01_hydrant_atlas.json'
    );
    this.load.atlas(
      'stage01_c2_gates_atlas',
      'assets/processed/r03_c2/stage01/stage01_c2_gates_atlas.png',
      'assets/processed/r03_c2/stage01/stage01_c2_gates_atlas.json'
    );
    this.load.atlas(
      'shared_items_atlas',
      'assets/processed/r03/shared/shared_items_atlas.png',
      'assets/processed/r03/shared/shared_items_atlas.json'
    );
    this.load.atlas(
      'shared_vfx_atlas',
      'assets/processed/r03/shared/shared_vfx_atlas.png',
      'assets/processed/r03/shared/shared_vfx_atlas.json'
    );
    this.load.atlas(
      'vehicle_plac_armored_atlas',
      'assets/processed/r03/shared/vehicle_plac_armored_atlas.png',
      'assets/processed/r03/shared/vehicle_plac_armored_atlas.json'
    );

    this.load.json('stage01_map', 'assets/maps/stage01_map.json');
    this.load.json('stage02_map', 'assets/maps/stage02_map.json');
    this.load.json('stage03_map', 'assets/maps/stage03_map.json');
    this.load.image('stage03_ceiling', 'assets/processed/r05/stage03/stage03_ceiling.png');
    this.load.image('stage03_wall_wash', 'assets/processed/r05/stage03/stage03_wall_wash.png');
    this.load.image('stage03_floor_reception', 'assets/processed/r05/stage03/stage03_floor_reception.png');
    this.load.image('stage03_floor_cert', 'assets/processed/r05/stage03/stage03_floor_cert.png');
    this.load.image('stage03_floor_fiscal', 'assets/processed/r05/stage03/stage03_floor_fiscal.png');
    this.load.atlas(
      'stage03_arch_atlas',
      'assets/processed/r05/stage03/stage03_arch_atlas.png',
      'assets/processed/r05/stage03/stage03_arch_atlas.json'
    );
    this.load.atlas(
      'stage03_props_atlas',
      'assets/processed/r05/stage03/stage03_props_atlas.png',
      'assets/processed/r05/stage03/stage03_props_atlas.json'
    );
    this.load.image('stage02_parallax_far', 'assets/processed/r05/stage02/stage02_parallax_far.png');
    this.load.image('stage02_parallax_far_loop', 'assets/processed/r05/stage02/stage02_parallax_far_loop.png');
    this.load.image('stage02_ceiling', 'assets/processed/r05/stage02/stage02_ceiling.png');
    this.load.image('stage02_wall_wash', 'assets/processed/r05/stage02/stage02_wall_wash.png');
    this.load.image('stage02_floor_carpet', 'assets/processed/r05/stage02/stage02_floor_carpet.png');
    this.load.image('stage02_floor_tile', 'assets/processed/r05/stage02/stage02_floor_tile.png');
    this.load.image('stage02_floor_war', 'assets/processed/r05/stage02/stage02_floor_war.png');
    this.load.atlas(
      'stage02_arch_atlas',
      'assets/processed/r05/stage02/stage02_arch_atlas.png',
      'assets/processed/r05/stage02/stage02_arch_atlas.json'
    );
    this.load.atlas(
      'stage02_foreground_atlas',
      'assets/processed/r05/stage02/stage02_foreground_atlas.png',
      'assets/processed/r05/stage02/stage02_foreground_atlas.json'
    );
    this.load.atlas(
      'stage02_props_atlas',
      'assets/processed/r05/stage02/stage02_props_atlas.png',
      'assets/processed/r05/stage02/stage02_props_atlas.json'
    );
    this.load.atlas(
      'enemy_memory_virus_atlas',
      'assets/processed/r05/enemies/enemy_memory_virus_atlas.png',
      'assets/processed/r05/enemies/enemy_memory_virus_atlas.json'
    );
    this.load.atlas(
      'enemy_null_pointer_atlas',
      'assets/processed/r05/enemies/enemy_null_pointer_atlas.png',
      'assets/processed/r05/enemies/enemy_null_pointer_atlas.json'
    );
    this.load.atlas(
      'boss_golem_escopo_atlas',
      'assets/processed/r05/bosses/boss_golem_escopo_atlas.png',
      'assets/processed/r05/bosses/boss_golem_escopo_atlas.json'
    );
    this.load.atlas(
      'boss_dona_fisco_atlas',
      'assets/processed/r05/bosses/boss_dona_fisco_atlas.png',
      'assets/processed/r05/bosses/boss_dona_fisco_atlas.json'
    );
    this.load.atlas(
      'npc_ze_infra_atlas',
      'assets/processed/r05/npcs/npc_ze_infra_atlas.png',
      'assets/processed/r05/npcs/npc_ze_infra_atlas.json'
    );
    this.load.atlas(
      'enemy_glosa_401_atlas',
      'assets/processed/r05/enemies/enemy_glosa_401_atlas.png',
      'assets/processed/r05/enemies/enemy_glosa_401_atlas.json'
    );
    this.load.json('stage04_map', 'assets/maps/stage04_map.json');
    for (const key of ['stage04_wall_z1', 'stage04_wall_z2', 'stage04_wall_z3', 'stage04_floor_tile_z1', 'stage04_floor_tile_z2', 'stage04_floor_tile_z3', 'stage04_parallax_z1', 'stage04_parallax_z2', 'stage04_parallax_z3']) {
      this.load.image(key, `assets/processed/r05/stage04/${key}.png`);
    }
    this.load.atlas(
      'stage04_props_atlas',
      'assets/processed/r05/stage04/stage04_props_atlas.png',
      'assets/processed/r05/stage04/stage04_props_atlas.json'
    );
    this.load.atlas(
      'boss_mecha_mainframe_atlas',
      'assets/processed/r05/bosses/boss_mecha_mainframe_atlas.png',
      'assets/processed/r05/bosses/boss_mecha_mainframe_atlas.json'
    );
    this.load.atlas(
      'enemy_drone_500_atlas',
      'assets/processed/r05/enemies/enemy_drone_500_atlas.png',
      'assets/processed/r05/enemies/enemy_drone_500_atlas.json'
    );
    this.load.atlas(
      'enemy_trojan_atlas',
      'assets/processed/r05/enemies/enemy_trojan_atlas.png',
      'assets/processed/r05/enemies/enemy_trojan_atlas.json'
    );
    this.load.json('stage05_map', 'assets/maps/stage05_map.json');
    for (const key of ['stage05_wall_z1', 'stage05_wall_z2', 'stage05_wall_z3', 'stage05_floor_tile_z1', 'stage05_floor_tile_z2', 'stage05_floor_tile_z3', 'stage05_parallax_z1', 'stage05_parallax_z3']) {
      this.load.image(key, `assets/processed/r05/stage05/${key}.png`);
    }
    this.load.atlas(
      'stage05_props_atlas',
      'assets/processed/r05/stage05/stage05_props_atlas.png',
      'assets/processed/r05/stage05/stage05_props_atlas.json'
    );
    this.load.atlas(
      'boss_genio_corrompido_atlas',
      'assets/processed/r05/bosses/boss_genio_corrompido_atlas.png',
      'assets/processed/r05/bosses/boss_genio_corrompido_atlas.json'
    );
    this.load.atlas(
      'npc_banco_parceiro_atlas',
      'assets/processed/r05/npcs/npc_banco_parceiro_atlas.png',
      'assets/processed/r05/npcs/npc_banco_parceiro_atlas.json'
    );
    this.load.json('stage06_map', 'assets/maps/stage06_map.json');
    for (const key of ['stage06_wall_z1', 'stage06_wall_z2', 'stage06_wall_z3', 'stage06_floor_tile_z1', 'stage06_floor_tile_z2', 'stage06_floor_tile_z3', 'stage06_parallax_z1', 'stage06_parallax_z2', 'stage06_parallax_z3']) {
      this.load.image(key, `assets/processed/r05/stage06/${key}.png`);
    }
    this.load.atlas(
      'stage06_props_atlas',
      'assets/processed/r05/stage06/stage06_props_atlas.png',
      'assets/processed/r05/stage06/stage06_props_atlas.json'
    );
    this.load.atlas(
      'boss_apocalipse_zeroday_atlas',
      'assets/processed/r05/stage06/boss_apocalipse_zeroday_atlas.png',
      'assets/processed/r05/stage06/boss_apocalipse_zeroday_atlas.json'
    );

    // Atlas RGBA + JSON dos 3 Heróis Jogáveis (R03)
    for (const hero of HEROES_CONFIG) {
      this.load.atlas(hero.atlasKey, hero.atlasTexturePath, hero.atlasJsonPath);
    }

    // Atlas RGBA + JSON dos NPCs da Fase 1
    const npcs = ['npc_renata_atlas', 'npc_joao_atlas', 'npc_luciano_atlas'];
    for (const npcKey of npcs) {
      this.load.atlas(
        npcKey,
        `assets/processed/r03/npcs/${npcKey}.png`,
        `assets/processed/r03/npcs/${npcKey}.json`
      );
    }

    // Atlas RGBA + JSON dos Inimigos da Fase 1
    const enemies = [
      'enemy_green_beetle_atlas',
      'enemy_http_400_atlas',
      'enemy_purple_goblin_atlas'
    ];
    for (const enemyKey of enemies) {
      this.load.atlas(
        enemyKey,
        `assets/processed/r03/enemies/${enemyKey}.png`,
        `assets/processed/r03/enemies/${enemyKey}.json`
      );
    }

    // R03-C3: atlases irmãos `__left` (texto embutido preservado ao olhar para a esquerda)
    preloadTextSafeAtlases(this);

    // Atlas RGBA + JSON do Chefão da Fase 1 (Capitão Timeout)
    this.load.atlas(
      'boss_capitao_timeout_atlas',
      'assets/processed/r03/bosses/boss_capitao_timeout_atlas.png',
      'assets/processed/r03/bosses/boss_capitao_timeout_atlas.json'
    );
  }

  public create(): void {
    // 1. Animações dos 3 Heróis (52 frames cada)
    registerAllHeroAnimations(this);

    // 2. Animações dos NPCs da Fase 1
    registerCharacterAnimations(this, 'npc_renata_atlas', 'npc_renata', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'clipboard', fps: 8, repeat: -1 },
      { name: 'kanban', fps: 8, repeat: -1 },
      { name: 'offer_coffee', fps: 8, repeat: 0 },
      { name: 'offer_snack', fps: 8, repeat: 0 },
      { name: 'wave', fps: 8, repeat: -1 }
    ]);

    registerCharacterAnimations(this, 'npc_joao_atlas', 'npc_joao', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'phone', fps: 8, repeat: -1 },
      { name: 'watch', fps: 8, repeat: -1 },
      { name: 'scope_walk', fps: 10, repeat: -1 },
      { name: 'shout', fps: 10, repeat: -1 },
      { name: 'wave', fps: 8, repeat: -1 }
    ]);

    registerCharacterAnimations(this, 'npc_luciano_atlas', 'npc_luciano', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'clipboard', fps: 8, repeat: -1 },
      { name: 'present_rdm', fps: 8, repeat: 0 },
      { name: 'radio', fps: 8, repeat: -1 },
      { name: 'command', fps: 10, repeat: -1 },
      { name: 'wave', fps: 8, repeat: -1 }
    ]);

    // 3. Animações dos Inimigos da Fase 1
    registerCharacterAnimations(this, 'enemy_green_beetle_atlas', 'enemy_beetle', [
      { name: 'idle', fps: 7, repeat: -1 },
      { name: 'walk', fps: 12, repeat: -1 },
      { name: 'run', fps: 14, repeat: -1 },
      { name: 'attack1', fps: 14, repeat: 0 },
      { name: 'attack2', fps: 14, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'rear_up', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);

    registerCharacterAnimations(this, 'enemy_http_400_atlas', 'enemy_http400', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 13, repeat: -1 },
      { name: 'attack1', fps: 13, repeat: 0 },
      { name: 'attack2', fps: 13, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'malfunction', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);

    registerCharacterAnimations(this, 'enemy_purple_goblin_atlas', 'enemy_goblin', [
      { name: 'idle', fps: 7, repeat: -1 },
      { name: 'walk', fps: 11, repeat: -1 },
      { name: 'run', fps: 14, repeat: -1 },
      { name: 'prep_req', fps: 12, repeat: 0 },
      { name: 'throw_req', fps: 14, repeat: 0 },
      { name: 'jump', fps: 12, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);

    // 4. Animações do Capitão Timeout (Chefão da Fase 1)
    registerCharacterAnimations(this, 'enemy_memory_virus_atlas', 'enemy_virus', [
      { name: 'idle', fps: 7, repeat: -1 },
      { name: 'walk', fps: 11, repeat: -1 },
      { name: 'run', fps: 13, repeat: -1 },
      { name: 'attack1', fps: 14, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'enemy_null_pointer_atlas', 'enemy_null', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 13, repeat: -1 },
      { name: 'attack1', fps: 13, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'boss_golem_escopo_atlas', 'boss_golem', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'punch', fps: 13, repeat: 0 },
      { name: 'slam', fps: 12, repeat: 0 },
      { name: 'throw', fps: 12, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'boss_dona_fisco_atlas', 'boss_fisco', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'punch', fps: 13, repeat: 0 },
      { name: 'slam', fps: 12, repeat: 0 },
      { name: 'throw', fps: 12, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'npc_ze_infra_atlas', 'npc_ze', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'clipboard', fps: 8, repeat: -1 },
      { name: 'present', fps: 8, repeat: 0 },
      { name: 'radio', fps: 8, repeat: -1 },
      { name: 'command', fps: 10, repeat: -1 },
      { name: 'wave', fps: 8, repeat: -1 }
    ]);
    registerCharacterAnimations(this, 'boss_mecha_mainframe_atlas', 'boss_mecha', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 8, repeat: -1 },
      { name: 'run', fps: 8, repeat: -1 },
      { name: 'punch', fps: 10, repeat: 0 },
      { name: 'slam', fps: 10, repeat: 0 },
      { name: 'throw', fps: 10, repeat: 0 },
      { name: 'hurt', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'enemy_drone_500_atlas', 'enemy_drone500', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 10, repeat: -1 },
      { name: 'attack1', fps: 8, repeat: 0 },
      { name: 'hurt', fps: 8, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'enemy_trojan_atlas', 'enemy_trojan', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 12, repeat: -1 },
      { name: 'attack1', fps: 12, repeat: 0 },
      { name: 'attack2', fps: 12, repeat: 0 },
      { name: 'hurt', fps: 10, repeat: 0 },
      { name: 'malfunction', fps: 8, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'boss_genio_corrompido_atlas', 'boss_genio', [
      { name: 'intro', fps: 6, repeat: 0 },
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'float', fps: 7, repeat: -1 },
      { name: 'move', fps: 8, repeat: -1 },
      { name: 'attack', fps: 10, repeat: 0 },
      { name: 'scrolls', fps: 10, repeat: 0 },
      { name: 'special', fps: 10, repeat: 0 },
      { name: 'hurt', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 7, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'boss_apocalipse_zeroday_atlas', 'boss_apocalipse', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'float', fps: 7, repeat: -1 },
      { name: 'move', fps: 8, repeat: -1 },
      { name: 'attack', fps: 10, repeat: 0 },
      { name: 'storm', fps: 9, repeat: 0 },
      { name: 'shield', fps: 7, repeat: 0 },
      { name: 'projectile', fps: 10, repeat: 0 },
      { name: 'hurt', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 7, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'npc_banco_parceiro_atlas', 'npc_banco', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 9, repeat: -1 },
      { name: 'run', fps: 11, repeat: -1 },
      { name: 'consent', fps: 8, repeat: 0 },
      { name: 'shield', fps: 8, repeat: -1 },
      { name: 'wave', fps: 8, repeat: 0 }
    ]);
    registerCharacterAnimations(this, 'enemy_glosa_401_atlas', 'enemy_glosa', [
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'run', fps: 13, repeat: -1 },
      { name: 'attack1', fps: 13, repeat: 0 },
      { name: 'attack2', fps: 13, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'malfunction', fps: 10, repeat: 0 },
      { name: 'defeat', fps: 10, repeat: 0 }
    ]);

    registerCharacterAnimations(this, 'boss_capitao_timeout_atlas', 'boss_timeout', [
      { name: 'intro', fps: 8, repeat: 0 },
      { name: 'idle', fps: 6, repeat: -1 },
      { name: 'walk', fps: 10, repeat: -1 },
      { name: 'slam', fps: 12, repeat: 0 },
      { name: 'punch', fps: 13, repeat: 0 },
      { name: 'time_freeze', fps: 10, repeat: 0 },
      { name: 'hurt', fps: 12, repeat: 0 },
      { name: 'defeat', fps: 8, repeat: 0 }
    ]);

    // 5. Animações do Hidrante, Moeda Alada e Blindado PLAC
    this.registerCustomAnim(
      'stage01:hydrant_geyser',
      'stage01_hydrant_atlas',
      [
        'hydrant_geyser_03',
        'hydrant_geyser_04',
        'hydrant_geyser_05',
        'hydrant_geyser_06',
        'hydrant_geyser_07',
        'hydrant_geyser_08'
      ],
      12,
      -1
    );

    this.registerCustomAnim(
      'items:winged_coin',
      'shared_items_atlas',
      [
        'winged_coin_01',
        'winged_coin_02',
        'winged_coin_03',
        'winged_coin_04',
        'winged_coin_05',
        'winged_coin_06'
      ],
      10,
      -1
    );

    this.registerCustomAnim(
      'vehicle:plac_drive',
      'vehicle_plac_armored_atlas',
      [
        'plac_van_drive_01',
        'plac_van_drive_02',
        'plac_van_drive_03',
        'plac_van_drive_04'
      ],
      14,
      -1
    );

    this.registry.set('loadedAssetsCount', 18);

    // Fluxo oficial: Boot → Preload → Intro → Title → Menu. A abertura ocorre na inicialização;
    // `?skipIntro=1` (somente desenvolvimento/testes) leva direto à Title Screen.
    const skipIntro =
      typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('skipIntro') === '1';
    this.scene.start(skipIntro ? SCENE_KEYS.TITLE : SCENE_KEYS.INTRO);
  }

  private registerCustomAnim(
    animKey: string,
    atlasKey: string,
    frameNames: string[],
    frameRate: number,
    repeat: number
  ): void {
    if (this.anims.exists(animKey) || !this.textures.exists(atlasKey)) {
      return;
    }
    const tex = this.textures.get(atlasKey);
    const valid = frameNames
      .filter((f) => tex.has(f))
      .map((f) => ({ key: atlasKey, frame: f }));
    if (valid.length === 0) return;
    this.anims.create({
      key: animKey,
      frames: valid,
      frameRate,
      repeat
    });
  }
}
