import Phaser from 'phaser';
import { settingsStore } from './SettingsStore';

/**
 * Áudio arcade 100% procedural (Web Audio API) — efeitos ORIGINAIS sem arquivos externos nem licenças de terceiros.
 * - Reaproveita o AudioContext do SoundManager do Phaser (um único contexto, desbloqueio nativo do Phaser).
 * - Se o contexto estiver bloqueado pelo navegador (autoplay), os efeitos são descartados (nunca enfileirados),
 *   e voltam a soar automaticamente após a primeira interação válida do jogador.
 * - A trilha de menu é um loop provisório procedural (NÃO é a identidade musical definitiva do jogo).
 */

export type SfxName =
  | 'introCsol'
  | 'introPlac'
  | 'introAuthor'
  | 'introProdeb'
  | 'titleEnter'
  | 'pressStart'
  | 'nav'
  | 'confirm'
  | 'back'
  | 'denied'
  | 'transition'
  | 'toggle'
  | 'startGame'
  | 'propHit'
  | 'propBreak'
  | 'previewAttack'
  | 'previewSpecial'
  | 'countTick'
  | 'victory';

interface ToneSpec {
  type: OscillatorType;
  freq: number;
  freqEnd?: number;
  start: number;
  duration: number;
  gain: number;
  attack?: number;
}

const MUSIC_STEP_SEC = 0.21;
// Progressão provisória (Am – F – C – G), arpejo em colcheias.
const MUSIC_CHORDS: ReadonlyArray<readonly number[]> = [
  [220.0, 261.63, 329.63, 440.0],
  [174.61, 220.0, 261.63, 349.23],
  [261.63, 329.63, 392.0, 523.25],
  [196.0, 246.94, 293.66, 392.0]
];
const MUSIC_BASS: readonly number[] = [55.0, 43.65, 65.41, 49.0];

class ArcadeAudioSystem {
  private game: Phaser.Game | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private musicNextTime = 0;
  private musicStep = 0;
  private musicActive = false;
  private unsubscribeSettings: (() => void) | null = null;

  public attach(game: Phaser.Game): void {
    if (this.game === game && this.ctx) return;
    this.game = game;
    const soundManager = game.sound as unknown as { context?: AudioContext };
    this.ctx = soundManager.context ?? null;
    if (!this.ctx) return;

    this.master = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.applyVolumes();
    this.unsubscribeSettings?.();
    this.unsubscribeSettings = settingsStore.subscribe(() => this.applyVolumes());
  }

  public isWebAudioAvailable(): boolean {
    return this.ctx !== null;
  }

  /** `true` quando o navegador ainda bloqueia o áudio (aguardando gesto válido). */
  public isLocked(): boolean {
    return !this.ctx || this.ctx.state !== 'running';
  }

  /** Chamado a partir de handlers de gestos do usuário para destravar o contexto. */
  public tryResume(): void {
    // iOS Safari também usa o estado 'interrupted' (ligação, troca de app, bloqueio de tela): exige novo gesto.
    const state = this.ctx?.state as string | undefined;
    if (this.ctx && (state === 'suspended' || state === 'interrupted')) {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master || !this.sfxBus || !this.musicBus) return;
    const s = settingsStore.get();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.masterVolume, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(s.sfxVolume, t, 0.02);
    this.musicBus.gain.setTargetAtTime(s.musicVolume * 0.55, t, 0.05);
  }

  private canPlay(): boolean {
    if (!this.ctx || !this.sfxBus) return false;
    if (this.ctx.state !== 'running') {
      this.tryResume();
      return false;
    }
    return true;
  }

  private getNoise(): AudioBuffer {
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer as AudioBuffer;
  }

  private tone(bus: GainNode, base: number, spec: ToneSpec): void {
    if (!this.ctx) return;
    const t0 = base + spec.start;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.freq, t0);
    if (spec.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, spec.freqEnd), t0 + spec.duration);
    }
    const attack = spec.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(spec.gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + spec.duration);
    osc.connect(g).connect(bus);
    osc.start(t0);
    osc.stop(t0 + spec.duration + 0.03);
  }

  private noise(
    bus: GainNode,
    base: number,
    start: number,
    duration: number,
    gain: number,
    filterFrom: number,
    filterTo: number
  ): void {
    if (!this.ctx) return;
    const t0 = base + start;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t0 + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + duration * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(g).connect(bus);
    src.start(t0, 0, duration + 0.05);
  }

  public play(name: SfxName): void {
    if (!this.canPlay() || !this.ctx || !this.sfxBus) return;
    const bus = this.sfxBus;
    const t = this.ctx.currentTime + 0.005;

    switch (name) {
      case 'introCsol':
        // Materialização tecnológica: varredura senoidal ascendente + estalos digitais
        this.tone(bus, t, { type: 'sine', freq: 320, freqEnd: 1900, start: 0, duration: 0.55, gain: 0.16, attack: 0.05 });
        this.tone(bus, t, { type: 'square', freq: 1480, start: 0.45, duration: 0.07, gain: 0.07 });
        this.tone(bus, t, { type: 'square', freq: 1976, start: 0.56, duration: 0.09, gain: 0.07 });
        this.noise(bus, t, 0.05, 0.4, 0.05, 2400, 7000);
        break;
      case 'introPlac':
        [523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((f, i) =>
          this.tone(bus, t, { type: 'square', freq: f, start: 0.08 + i * 0.09, duration: 0.11, gain: 0.07 })
        );
        this.tone(bus, t, { type: 'triangle', freq: 261.63, freqEnd: 523.25, start: 0, duration: 0.9, gain: 0.1, attack: 0.1 });
        this.noise(bus, t, 1.5, 0.8, 0.045, 1200, 6000);
        break;
      case 'introAuthor':
        [880, 1318.5, 1760].forEach((f, i) =>
          this.tone(bus, t, { type: 'sine', freq: f, start: 0.2 + i * 0.22, duration: 0.9, gain: 0.09, attack: 0.01 })
        );
        this.tone(bus, t, { type: 'triangle', freq: 220, start: 0, duration: 1.3, gain: 0.08, attack: 0.2 });
        break;
      case 'introProdeb':
        this.tone(bus, t, { type: 'sine', freq: 196, start: 0, duration: 1.8, gain: 0.12, attack: 0.5 });
        this.tone(bus, t, { type: 'sine', freq: 294, start: 0.1, duration: 1.7, gain: 0.09, attack: 0.5 });
        this.tone(bus, t, { type: 'triangle', freq: 392, start: 0.2, duration: 1.6, gain: 0.07, attack: 0.5 });
        this.noise(bus, t, 0.6, 0.9, 0.04, 800, 5000);
        break;
      case 'titleEnter':
        this.tone(bus, t, { type: 'sine', freq: 140, freqEnd: 38, start: 0, duration: 0.5, gain: 0.3 });
        this.noise(bus, t, 0, 0.35, 0.12, 600, 150);
        [392, 523.25, 659.25, 783.99].forEach((f, i) =>
          this.tone(bus, t, { type: 'square', freq: f, start: 0.12 + i * 0.07, duration: 0.2, gain: 0.06 })
        );
        break;
      case 'pressStart':
        this.tone(bus, t, { type: 'square', freq: 988, start: 0, duration: 0.07, gain: 0.1 });
        this.tone(bus, t, { type: 'square', freq: 1319, start: 0.07, duration: 0.2, gain: 0.1 });
        break;
      case 'nav':
        this.tone(bus, t, { type: 'square', freq: 660, freqEnd: 740, start: 0, duration: 0.05, gain: 0.07 });
        break;
      case 'confirm':
        this.tone(bus, t, { type: 'square', freq: 523.25, start: 0, duration: 0.07, gain: 0.09 });
        this.tone(bus, t, { type: 'square', freq: 784, start: 0.07, duration: 0.12, gain: 0.09 });
        break;
      case 'back':
        this.tone(bus, t, { type: 'square', freq: 440, start: 0, duration: 0.06, gain: 0.08 });
        this.tone(bus, t, { type: 'square', freq: 330, start: 0.06, duration: 0.1, gain: 0.08 });
        break;
      case 'denied':
        this.tone(bus, t, { type: 'sawtooth', freq: 150, freqEnd: 110, start: 0, duration: 0.18, gain: 0.09 });
        break;
      case 'toggle':
        this.tone(bus, t, { type: 'triangle', freq: 880, start: 0, duration: 0.06, gain: 0.09 });
        break;
      case 'transition':
        this.noise(bus, t, 0, 0.32, 0.1, 400, 5200);
        break;
      case 'startGame':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(bus, t, { type: 'square', freq: f, start: i * 0.07, duration: 0.14, gain: 0.09 })
        );
        this.noise(bus, t, 0.05, 0.4, 0.08, 500, 6500);
        break;
      case 'previewAttack':
        // Prévia de golpe básico na seleção (R04.04): estalo curto, puramente sonoro
        this.tone(bus, t, { type: 'square', freq: 300, freqEnd: 180, start: 0, duration: 0.06, gain: 0.08 });
        this.noise(bus, t, 0, 0.05, 0.06, 1200, 5200);
        break;
      case 'previewSpecial':
        // Prévia de especial: varredura ascendente + brilho
        this.tone(bus, t, { type: 'sawtooth', freq: 180, freqEnd: 900, start: 0, duration: 0.28, gain: 0.07, attack: 0.02 });
        this.tone(bus, t, { type: 'square', freq: 1320, start: 0.22, duration: 0.1, gain: 0.06 });
        this.noise(bus, t, 0.05, 0.22, 0.05, 800, 6000);
        break;
      case 'countTick':
        this.tone(bus, t, { type: 'square', freq: 880, start: 0, duration: 0.08, gain: 0.09 });
        break;
      case 'victory':
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(bus, t, { type: 'square', freq: f, start: 0.05 + i * 0.09, duration: 0.22, gain: 0.08 })
        );
        this.tone(bus, t, { type: 'triangle', freq: 196, freqEnd: 392, start: 0, duration: 0.9, gain: 0.1, attack: 0.04 });
        this.tone(bus, t, { type: 'sine', freq: 1568, start: 0.48, duration: 0.35, gain: 0.05 });
        this.noise(bus, t, 0.02, 0.45, 0.05, 700, 6400);
        break;
      case 'propHit':
        // Impacto seco em madeira/metal (R03-C3)
        this.tone(bus, t, { type: 'square', freq: 210, freqEnd: 120, start: 0, duration: 0.07, gain: 0.1 });
        this.noise(bus, t, 0, 0.09, 0.12, 1800, 500);
        break;
      case 'propBreak':
        // Quebra: estalo grave + estilhaços de ruído (R03-C3)
        this.tone(bus, t, { type: 'sawtooth', freq: 180, freqEnd: 55, start: 0, duration: 0.22, gain: 0.14 });
        this.noise(bus, t, 0, 0.35, 0.2, 2600, 300);
        this.noise(bus, t, 0.05, 0.25, 0.1, 5000, 900);
        break;
    }
  }

  // ---- Trilha provisória (única instância garantida) ----

  public startMusic(): void {
    if (this.musicActive || !this.ctx || !this.musicBus) return;
    this.musicActive = true;
    this.musicStep = 0;
    this.musicNextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 90);
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public isMusicPlaying(): boolean {
    return this.musicActive;
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicBus || !this.musicActive) return;
    if (this.ctx.state !== 'running') {
      // Aguardando desbloqueio: não acumular notas atrasadas.
      this.musicNextTime = this.ctx.currentTime + 0.1;
      return;
    }
    while (this.musicNextTime < this.ctx.currentTime + 0.3) {
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8) % 4;
      const chord = MUSIC_CHORDS[bar];
      const note = chord[step % 4];
      const base = this.musicNextTime;
      this.tone(this.musicBus, base, {
        type: 'triangle',
        freq: note * (step % 8 >= 4 ? 2 : 1),
        start: 0,
        duration: MUSIC_STEP_SEC * 0.95,
        gain: 0.1
      });
      if (step % 4 === 0) {
        this.tone(this.musicBus, base, {
          type: 'square',
          freq: MUSIC_BASS[bar],
          start: 0,
          duration: MUSIC_STEP_SEC * 1.9,
          gain: 0.07
        });
      }
      this.musicStep++;
      this.musicNextTime += MUSIC_STEP_SEC;
    }
  }
}

export const arcadeAudio = new ArcadeAudioSystem();
