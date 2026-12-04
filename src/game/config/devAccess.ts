import { HeroId } from './heroesConfig';

function param(name: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

/** `?devStage=2` ou `?devStage=3` libera a tecla correspondente e, com `autostart=1`, entra direto. Não adiciona item ao menu. */
export function isDevStageRequested(stage: 1 | 2 | 3): boolean {
  return param('devStage') === String(stage);
}

export function isDevAutostart(): boolean {
  return param('autostart') === '1';
}

export function devHeroFromQuery(): HeroId | null {
  const hero = param('hero');
  if (hero === 'roberio' || hero === 'carlos' || hero === 'mark') return hero;
  return null;
}
