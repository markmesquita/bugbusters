import Phaser from 'phaser';
import { phaserGameConfig } from './game/config/gameConfig';
import { installMobileEnvironment } from './game/mobile/MobileEnvironment';

declare global {
  interface Window {
    __BUGBUSTERS_GAME__?: Phaser.Game;
  }
}

const game = new Phaser.Game(phaserGameConfig);
window.__BUGBUSTERS_GAME__ = game;
installMobileEnvironment(game);

export default game;
