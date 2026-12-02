/**
 * Preferências locais de interface (R04.03-V3).
 * - Persistência exclusivamente em localStorage (sem coleta externa de dados).
 * - Movimento reduzido: por padrão segue `prefers-reduced-motion`; qualquer escolha explícita do jogador prevalece.
 */

export interface UiSettingsSnapshot {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  crt: boolean;
  /** `null` = seguir o sistema (prefers-reduced-motion). */
  reducedMotionOverride: boolean | null;
  playerName: string;
}

const STORAGE_KEY = 'bugbusters.ui.settings.v1';

const DEFAULTS: UiSettingsSnapshot = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.85,
  muted: false,
  crt: true,
  reducedMotionOverride: null,
  playerName: ''
};

type Listener = (settings: Readonly<UiSettingsSnapshot>) => void;

function clamp01(v: unknown, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.min(1, Math.max(0, n));
}

class SettingsStoreImpl {
  private data: UiSettingsSnapshot = { ...DEFAULTS };
  private readonly listeners = new Set<Listener>();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<UiSettingsSnapshot>;
      this.data = {
        masterVolume: clamp01(parsed.masterVolume, DEFAULTS.masterVolume),
        musicVolume: clamp01(parsed.musicVolume, DEFAULTS.musicVolume),
        sfxVolume: clamp01(parsed.sfxVolume, DEFAULTS.sfxVolume),
        muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULTS.muted,
        crt: typeof parsed.crt === 'boolean' ? parsed.crt : DEFAULTS.crt,
        reducedMotionOverride:
          typeof parsed.reducedMotionOverride === 'boolean' ? parsed.reducedMotionOverride : null,
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName.slice(0, 16) : ''
      };
    } catch {
      this.data = { ...DEFAULTS };
    }
  }

  private persist(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch {
      // Armazenamento indisponível (modo privado): preferências valem apenas na sessão.
    }
    for (const l of this.listeners) l(this.data);
  }

  public get(): Readonly<UiSettingsSnapshot> {
    return this.data;
  }

  public set<K extends keyof UiSettingsSnapshot>(key: K, value: UiSettingsSnapshot[K]): void {
    if (this.data[key] === value) return;
    this.data = { ...this.data, [key]: value };
    this.persist();
  }

  public adjustVolume(key: 'masterVolume' | 'musicVolume' | 'sfxVolume', delta: number): number {
    const next = Math.round(clamp01(this.data[key] + delta, this.data[key]) * 20) / 20;
    this.set(key, Math.min(1, Math.max(0, next)));
    return this.data[key];
  }

  public systemPrefersReducedMotion(): boolean {
    try {
      return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  /** Estado efetivo de movimento reduzido (preferência explícita > sistema). */
  public isReducedMotion(): boolean {
    return this.data.reducedMotionOverride ?? this.systemPrefersReducedMotion();
  }

  public toggleReducedMotion(): boolean {
    const next = !this.isReducedMotion();
    this.set('reducedMotionOverride', next);
    return next;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Somente testes: restaura os padrões e limpa o armazenamento. */
  public resetForTests(): void {
    this.data = { ...DEFAULTS };
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* noop */
    }
    for (const l of this.listeners) l(this.data);
  }
}

export const settingsStore = new SettingsStoreImpl();
