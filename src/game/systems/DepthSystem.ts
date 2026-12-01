import Phaser from 'phaser';
import { STAGE_01_BOUNDS } from '../config/constants';

export class DepthSystem {
  public static clampGroundY(y: number): number {
    return Phaser.Math.Clamp(y, STAGE_01_BOUNDS.WALKABLE_MIN_Y, STAGE_01_BOUNDS.WALKABLE_MAX_Y);
  }

  public static clampWorldX(x: number, halfWidth = 42): number {
    return Phaser.Math.Clamp(x, halfWidth, STAGE_01_BOUNDS.WORLD_WIDTH - halfWidth);
  }

  public static computeDepthFromGroundY(groundY: number, layerOffset = 0): number {
    return Math.round(groundY) + layerOffset;
  }
}
