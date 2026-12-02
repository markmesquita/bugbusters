import Phaser from 'phaser';
import { GAME_RESOLUTION, SCENE_KEYS } from '../config/constants';
import { sessionState } from '../systems/SessionStateSystem';
import { settingsStore } from '../systems/SettingsStore';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_KEYS.BOOT });
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#090d16');

    // Garante foco de teclado e configuração proporcional do Scale Manager
    this.scale.setGameSize(GAME_RESOLUTION.WIDTH, GAME_RESOLUTION.HEIGHT);
    this.input.mouse?.disableContextMenu();

    // Recupera o apelido salvo localmente (sem duplicar o SessionStateSystem)
    const savedName = settingsStore.get().playerName;
    if (savedName) sessionState.setPlayerName(savedName);

    this.registry.set('bootTimestamp', Date.now());
    this.registry.set('engineResolution', `${GAME_RESOLUTION.WIDTH}x${GAME_RESOLUTION.HEIGHT}`);
    this.registry.set('targetFps', GAME_RESOLUTION.TARGET_FPS);

    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
