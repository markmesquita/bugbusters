import Phaser from 'phaser';
import { GAME_RESOLUTION } from './constants';
import { BootScene } from '../scenes/BootScene';
import { PreloadScene } from '../scenes/PreloadScene';
import { IntroScene } from '../scenes/IntroScene';
import { TitleScene } from '../scenes/TitleScene';
import { MainMenuScene } from '../scenes/MainMenuScene';
import { CharacterSelectScene } from '../scenes/CharacterSelectScene';
import { Stage01Scene } from '../scenes/Stage01Scene';
import { Stage02Scene } from '../scenes/Stage02Scene';
import { Stage03Scene } from '../scenes/Stage03Scene';
import { Stage04Scene } from '../scenes/Stage04Scene';
import { Stage05Scene } from '../scenes/Stage05Scene';
import { Stage06Scene } from '../scenes/Stage06Scene';

export const phaserGameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  title: 'BUGBUSTERS – A Batalha pela Antecipação',
  backgroundColor: '#090d16',
  width: GAME_RESOLUTION.WIDTH,
  height: GAME_RESOLUTION.HEIGHT,
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_RESOLUTION.WIDTH,
    height: GAME_RESOLUTION.HEIGHT
  },
  fps: {
    target: GAME_RESOLUTION.TARGET_FPS,
    forceSetTimeOut: true
  },
  render: {
    preserveDrawingBuffer: true
  },
  input: {
    keyboard: true,
    mouse: true,
    touch: true,
    gamepad: true,
    // R03-C4: multitouch (mover + correr + atacar/pular/especial simultâneos). Padrão do Phaser = 1 ponteiro.
    activePointers: 6
  },
  dom: {
    createContainer: true
  },
  scene: [
    BootScene,
    PreloadScene,
    IntroScene,
    TitleScene,
    MainMenuScene,
    CharacterSelectScene,
    Stage01Scene,
    Stage02Scene,
    Stage03Scene,
    Stage04Scene,
    Stage05Scene,
    Stage06Scene
  ]
};
