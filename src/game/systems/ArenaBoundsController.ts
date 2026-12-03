/**
 * R03-C4 — Controlador de limites de arena com a invariante "jogador primeiro".
 *
 * Causa raiz do softlock (ver CAMERA_SOFTLOCK_ROOT_CAUSE.md): `setArenaBounds(min, max)` aplicava o novo limite
 * IMEDIATAMENTE à câmera e à colisão. Se o herói estivesse fora do novo intervalo (ex.: Renata dispara
 * `setArenaBounds(2580, 4450)` com o herói em x=2300), a câmera era travada em scrollX >= 2580 (herói fora da tela)
 * e `isFootFootprintBlocked` rejeitava QUALQUER posição à esquerda de min+12 — inclusive o passo de volta para
 * dentro. Resultado: herói invisível e imóvel para sempre.
 *
 * Política (invariantes):
 *  - EXPANSÃO de limites é imediata (sempre segura).
 *  - RESTRIÇÃO de limites nunca exclui o jogador: o limite efetivo "alcança" o limite-alvo à medida que o herói
 *    avança para dentro (catraca monotônica); enquanto o herói estiver fora do alvo, o limite efetivo mantém uma
 *    folga de `LEAD_PX` atrás dele. O herói não é teletransportado.
 */
export const ARENA_LEAD_PX = 110;

export interface ArenaBoundsSnapshot {
  targetMinX: number;
  targetMaxX: number;
  effectiveMinX: number;
  effectiveMaxX: number;
  /** true enquanto o limite efetivo ainda não alcançou o alvo (herói fora/na borda da nova arena). */
  transitioning: boolean;
}

export class ArenaBoundsController {
  private targetMinX: number;
  private targetMaxX: number;
  private effMinX: number;
  private effMaxX: number;

  constructor(minX: number, maxX: number) {
    this.targetMinX = minX;
    this.targetMaxX = maxX;
    this.effMinX = minX;
    this.effMaxX = maxX;
  }

  /** Define o novo alvo. `heroX` = posição atual do herói (null no setup inicial: aplica direto). */
  public setTarget(minX: number, maxX: number, heroX: number | null): void {
    this.targetMinX = minX;
    this.targetMaxX = maxX;
    if (heroX === null) {
      this.effMinX = minX;
      this.effMaxX = maxX;
      return;
    }
    this.update(heroX);
  }

  /** Recalcula os limites efetivos (chamar a cada frame, antes de câmera/colisão). */
  public update(heroX: number): ArenaBoundsSnapshot {
    // Lado esquerdo
    if (this.targetMinX <= this.effMinX) {
      this.effMinX = this.targetMinX;
    } else {
      const candidate = Math.min(this.targetMinX, heroX - ARENA_LEAD_PX);
      this.effMinX = Math.max(this.effMinX, candidate);
    }
    // Lado direito
    if (this.targetMaxX >= this.effMaxX) {
      this.effMaxX = this.targetMaxX;
    } else {
      const candidate = Math.max(this.targetMaxX, heroX + ARENA_LEAD_PX);
      this.effMaxX = Math.min(this.effMaxX, candidate);
    }
    return this.snapshot();
  }

  public snapshot(): ArenaBoundsSnapshot {
    return {
      targetMinX: this.targetMinX,
      targetMaxX: this.targetMaxX,
      effectiveMinX: this.effMinX,
      effectiveMaxX: this.effMaxX,
      transitioning: this.effMinX !== this.targetMinX || this.effMaxX !== this.targetMaxX
    };
  }

  public get minX(): number {
    return this.effMinX;
  }

  public get maxX(): number {
    return this.effMaxX;
  }
}

/**
 * Garante que o herói esteja dentro da janela visível, com margem mínima (o herói encostado no limite de arena
 * fica a ~30 px da borda; margem de 24 px só atua em casos anômalos). O scroll devolvido nunca sai do mundo.
 */
export function ensureHeroInViewport(
  scrollX: number,
  heroX: number,
  viewportW: number,
  worldW: number,
  margin = 24
): number {
  let next = scrollX;
  if (heroX < scrollX + margin) next = heroX - margin;
  else if (heroX > scrollX + viewportW - margin) next = heroX - (viewportW - margin);
  return Math.min(Math.max(0, worldW - viewportW), Math.max(0, next));
}
