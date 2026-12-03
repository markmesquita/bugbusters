import { arcadeAudio } from '../systems/ArcadeAudio';
import Phaser from 'phaser';
import { GAME_RESOLUTION } from '../config/constants';
import { settingsStore } from '../systems/SettingsStore';

/**
 * R03-C4 — Ambiente mobile (única engine, mesmas fases/regras para desktop e mobile).
 *
 * - Detecção de toque primário (`pointer: coarse`) com override de teste via `?touch=1|0`.
 * - Guarda de orientação: em retrato (dispositivo de toque) mostra a instrução "gire o dispositivo" e
 *   suspende a jogabilidade (a cena de jogo abre a pausa) SEM perder a sessão; não depende de orientation lock.
 * - Escala efetiva do canvas (para decisões de layout compacto) e eventos de ciclo de vida
 *   (blur/visibilidade/orientação) para soltar entradas e pausar.
 */

export type MobileLifecycleReason = 'portrait' | 'blur' | 'hidden' | 'resize' | 'orientation' | 'cancel';

type Listener = (reason: MobileLifecycleReason) => void;

const COMPACT_SCALE_THRESHOLD = 0.75;

let overlayEl: HTMLElement | null = null;
const listeners = new Set<Listener>();
let installed = false;
let portraitActive = false;

function queryParam(name: string): string | null {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

/** Dispositivo cujo método de entrada principal é toque. `?touch=1|0` força (somente testes/diagnóstico). */
export function isTouchPrimaryDevice(): boolean {
  const forced = queryParam('touch');
  if (forced === '1') return true;
  if (forced === '0') return false;
  try {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const noHover = window.matchMedia('(hover: none)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (coarse || noHover) return true;
    return navigator.maxTouchPoints > 0 && !fine;
  } catch {
    return false;
  }
}

/** Controles virtuais visíveis? (auto = dispositivo de toque; on/off explícitos prevalecem). */
export function resolveTouchControlsVisible(): boolean {
  const mode = settingsStore.get().touchControlsMode;
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return isTouchPrimaryDevice();
}

export function isPortraitViewport(): boolean {
  return window.innerHeight > window.innerWidth;
}

/** Fator de escala CSS efetivo do canvas (largura exibida ÷ 1280). */
export function effectiveCanvasScale(scene: Phaser.Scene): number {
  const w = scene.scale.displaySize.width;
  return w > 0 ? w / GAME_RESOLUTION.WIDTH : 1;
}

/** Viewport compacto (celulares em paisagem / telas pequenas): ativa layouts de HUD/menus para toque. */
export function isCompactViewport(scene: Phaser.Scene): boolean {
  return effectiveCanvasScale(scene) < COMPACT_SCALE_THRESHOLD;
}

/** Tamanho CSS (px) efetivo de um comprimento lógico. */
export function logicalToCssPx(scene: Phaser.Scene, logicalPx: number): number {
  return logicalPx * effectiveCanvasScale(scene);
}

export function subscribeMobileLifecycle(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(reason: MobileLifecycleReason): void {
  for (const l of [...listeners]) l(reason);
}

function ensureOverlay(): HTMLElement {
  if (overlayEl) return overlayEl;
  const el = document.createElement('div');
  el.id = 'bb-rotate-overlay';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-label', 'Gire o dispositivo para o modo paisagem');
  el.innerHTML =
    '<div class="bb-rotate-card">' +
    '<div class="bb-rotate-icon" aria-hidden="true"><div class="bb-phone"></div></div>' +
    '<div class="bb-rotate-title">GIRE O DISPOSITIVO</div>' +
    '<div class="bb-rotate-sub">BUGBUSTERS é jogado na horizontal (paisagem).<br/>A partida fica pausada e será retomada ao girar.</div>' +
    '</div>';
  document.body.appendChild(el);
  overlayEl = el;
  return el;
}

function refreshOrientation(reason: MobileLifecycleReason): void {
  const shouldBlock = isTouchPrimaryDevice() && isPortraitViewport();
  const el = ensureOverlay();
  el.classList.toggle('bb-visible', shouldBlock);
  document.documentElement.dataset.bbOrientation = isPortraitViewport() ? 'portrait' : 'landscape';
  if (shouldBlock && !portraitActive) {
    portraitActive = true;
    emit('portrait');
  } else if (!shouldBlock) {
    portraitActive = false;
  }
  if (reason === 'orientation' || reason === 'resize') emit(reason);
}

export function isPortraitBlocked(): boolean {
  return portraitActive;
}

/** Instala os listeners globais (idempotente). Chamar uma vez no bootstrap. */
/**
 * Causa raiz (R03-C4): no `orientationchange` o Phaser 3.90 chama `refresh()` com o `parentSize` ANTIGO e, ao final de
 * `updateScale()`, atualiza o `parentSize` — consumindo a mudança: o `step()` seguinte não vê diferença e o canvas fica
 * no tamanho da orientação anterior. Reforço: após resize/orientação, recalcula o pai e força `refresh()` quando o layout
 * já assentou (rAF + atrasos curtos). Idempotente e barato.
 */
function scheduleScaleRefresh(game: Phaser.Game): void {
  const run = (): void => {
    if (!game.scale || !game.canvas) return;
    game.scale.getParentBounds();
    game.scale.refresh();
  };
  window.requestAnimationFrame(run);
  for (const delay of [120, 400, 900]) window.setTimeout(run, delay);
}

export function installMobileEnvironment(game: Phaser.Game): void {
  if (installed) return;
  installed = true;
  refreshOrientation('resize');
  window.addEventListener('resize', () => scheduleScaleRefresh(game));
  window.addEventListener('orientationchange', () => scheduleScaleRefresh(game));
  if (screen.orientation && typeof screen.orientation.addEventListener === 'function') {
    screen.orientation.addEventListener('change', () => scheduleScaleRefresh(game));
  }

  window.addEventListener('resize', () => refreshOrientation('resize'));
  window.addEventListener('orientationchange', () => {
    // alguns navegadores atualizam innerWidth/innerHeight após o evento
    refreshOrientation('orientation');
    window.setTimeout(() => refreshOrientation('orientation'), 250);
  });
  window.addEventListener('blur', () => emit('blur'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) emit('hidden');
  });
  // Cancelamento de toque/ponteiro pelo navegador (gesto do sistema, chamada, etc.): soltar tudo.
  const cancel = (): void => emit('cancel');
  window.addEventListener('pointercancel', cancel, { passive: true });
  window.addEventListener('touchcancel', cancel, { passive: true });

  // Áudio mobile: qualquer gesto real (toque/tecla) destrava ou retoma o AudioContext (inclusive 'interrupted' do iOS
  // após voltar de outra aba/app). Não cria contexto novo nem reinicia a trilha (ArcadeAudio.musicActive evita duplicidade).
  const resumeAudio = (): void => arcadeAudio.tryResume();
  window.addEventListener('pointerdown', resumeAudio, { passive: true });
  window.addEventListener('touchend', resumeAudio, { passive: true });
  window.addEventListener('keydown', resumeAudio, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resumeAudio();
  });

  game.events.on(Phaser.Core.Events.BLUR, () => emit('blur'));
  game.events.on(Phaser.Core.Events.HIDDEN, () => emit('hidden'));
}
