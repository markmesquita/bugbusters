import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { UI_COLORS } from '../config/uiConfig';
import { effectiveCanvasScale, isTouchPrimaryDevice } from '../mobile/MobileEnvironment';

const FONT = '"Courier New", Courier, monospace';

export interface ArcadeModalButton {
  label: string;
  color: number;
  action: () => void;
}

export interface ArcadeModalRect {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Modal de pausa e game over no mesmo desenho do menu: painel chanfrado, ouro e azul-escuro.
 * O primeiro botão é o principal. Os demais ficam quietos, no mesmo sistema.
 */
export function presentArcadeModal(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  rects: ArcadeModalRect[],
  header: string,
  headerColor: string,
  lines: string[],
  buttons: ArcadeModalButton[]
): void {
  const W = GAME_RESOLUTION.WIDTH;
  const H = GAME_RESOLUTION.HEIGHT;
  container.removeAll(true);
  container.setVisible(true);
  rects.length = 0;

  const scale = Math.max(0.01, effectiveCanvasScale(scene));
  const compact = isTouchPrimaryDevice() || scale < 0.9;
  const bh = Math.max(compact ? 56 : 52, Math.ceil(48 / scale));
  const cardW = compact ? 1080 : 860;
  const titlePx = compact ? Math.min(40, Math.ceil(22 / scale)) : 34;
  const bodyPx = compact ? Math.min(26, Math.ceil(15 / scale)) : 20;
  const buttonPx = compact ? Math.min(24, Math.ceil(15 / scale)) : 18;
  const bodyBlock = lines.length * (bodyPx + 10) + 24;
  const buttonBlock = buttons.length * (bh + 14);
  const cardH = Math.min(H - 36, 150 + bodyBlock + buttonBlock);
  const left = W / 2 - cardW / 2;
  const top = H / 2 - cardH / 2;

  const dim = scene.add.rectangle(W / 2, H / 2, W, H, UI_COLORS.NAVY_DEEP, 0.78);
  const frame = scene.add.graphics();
  drawChamfer(frame, left, top, cardW, cardH);

  const title = scene.add
    .text(W / 2, top + 58, header, {
      fontFamily: FONT,
      fontSize: `${titlePx}px`,
      color: headerColor,
      fontStyle: 'bold',
      resolution: 2
    })
    .setOrigin(0.5);
  const rule = scene.add.rectangle(W / 2, top + 96, cardW - 120, 2, UI_COLORS.GOLD, 0.9);
  const body = scene.add
    .text(W / 2, top + 128 + bodyBlock / 2, lines.join('\n'), {
      fontFamily: FONT,
      fontSize: `${bodyPx}px`,
      color: UI_COLORS.TEXT_WHITE,
      align: 'center',
      lineSpacing: 8,
      resolution: 2,
      wordWrap: { width: cardW - 120 }
    })
    .setOrigin(0.5);

  const nodes: Phaser.GameObjects.GameObject[] = [dim, frame, title, rule, body];
  const firstButtonY = top + cardH - 36 - (buttons.length - 1) * (bh + 14) - bh / 2;
  buttons.forEach((btn, index) => {
    const by = firstButtonY + index * (bh + 14);
    const bw = Math.min(560, cardW - 160);
    const primary = index === 0;
    const plate = scene.add.graphics();
    drawButton(plate, W / 2 - bw / 2, by - bh / 2, bw, bh, primary);
    const hit = scene.add
      .rectangle(W / 2, by, bw, bh, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });
    const label = scene.add
      .text(W / 2, by, btn.label, {
        fontFamily: FONT,
        fontSize: `${buttonPx}px`,
        color: primary ? '#0c1430' : UI_COLORS.TEXT_GOLD,
        fontStyle: 'bold',
        resolution: 2
      })
      .setOrigin(0.5);
    hit.on('pointerdown', btn.action);
    rects.push({ label: btn.label, x: W / 2, y: by, w: bw, h: bh });
    nodes.push(plate, hit, label);
  });

  nodes.forEach((node) => {
    const item = node as unknown as { setScrollFactor?: (x: number, y?: number) => void };
    item.setScrollFactor?.(0);
  });
  container.add(nodes);
}

function chamfer(x: number, y: number, w: number, h: number, c = 18): Phaser.Types.Math.Vector2Like[] {
  return [
    { x, y },
    { x: x + w - c, y },
    { x: x + w, y: y + c },
    { x: x + w, y: y + h },
    { x: x + c, y: y + h },
    { x, y: y + h - c }
  ];
}

export function paintArcadePlate(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  drawChamfer(g, x, y, w, h);
}

function drawChamfer(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  g.clear();
  g.fillStyle(UI_COLORS.NAVY, 0.96);
  g.fillPoints(chamfer(x, y, w, h), true);
  g.lineStyle(2, UI_COLORS.GOLD, 0.95);
  g.strokePoints(chamfer(x + 1, y + 1, w - 2, h - 2), true, true);
  g.fillStyle(UI_COLORS.BLUE_EDGE, 0.85);
  g.fillRect(x + w - 64, y + 14, 28, 3);
}

function drawButton(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  primary: boolean
): void {
  g.fillStyle(primary ? UI_COLORS.GOLD : 0x102348, 1);
  g.fillPoints(chamfer(x, y, w, h, 10), true);
  g.lineStyle(2, primary ? UI_COLORS.GOLD_SOFT : UI_COLORS.GOLD, primary ? 1 : 0.85);
  g.strokePoints(chamfer(x, y, w, h, 10), true, true);
}
