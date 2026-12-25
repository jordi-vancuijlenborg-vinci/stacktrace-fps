import type { Vector } from '../core/math';
import type { GameEvent } from '../game/events';
import type { PickupKind } from '../game/pickups';

export interface Sound {
  /** À appeler lors d'une action du joueur : les navigateurs refusent le son avant. */
  unlock(): void;
  /** Volume de 0 à 100. */
  setVolume(volume: number): void;
  /** Bref signal, pour juger du volume choisi. */
  playPreview(): void;
  play(event: GameEvent, listener: { position: Vector; angle: number }): void;
  dispose(): void;
}

interface Tone {
  type: OscillatorType;
  from: number;
  to: number;
  seconds: number;
  volume: number;
  delay?: number;
}

interface Noise {
  filter: BiquadFilterType;
  from: number;
  to: number;
  seconds: number;
  volume: number;
  delay?: number;
}

const loudest = 0.5;

/** Notes jouées au ramassage. La documentation périmée descend, forcément. */
const pickupTunes: Readonly<Record<PickupKind, readonly number[]>> = {
  health: [523, 659, 784, 1047],
  outdatedDoc: [440, 330],
  freshDoc: [523, 784, 1047, 1319, 1568],
  tryCatch: [262, 330, 392, 523, 392, 523],
  ammo: [392, 523],
  gitRevert: [1047, 784, 523, 392, 262, 523],
  star: [523, 659, 784, 1047, 1319, 1568, 2093],
  key: [988, 1319, 1976],
};

/** Musique de l'étoile : quatre accords de deux secondes, égrenés note par note. */
const starChords = [
  [349, 440, 523, 659],
  [392, 494, 587, 784],
  [330, 392, 494, 659],
  [440, 523, 659, 880],
] as const;
const starPattern = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 3, 2, 1, 3, 2, 1] as const;
/** Volume d'un tir automatique : la musique doit rester audible. */
const automaticVolume = 0.45;

/** Ligne de basse du boss, en demi-tons au-dessus d'un la très grave. */
const bossBass = [0, 0, 3, 0, 5, 0, 3, 2, 0, 0, 3, 0, 6, 5, 3, -2] as const;
/** Un modem qui se connecte, ou presque. */
const modemTones = [1200, 2400, 1800, 2100, 1200, 980, 2250, 1650] as const;

/** L'oreille perçoit le volume de façon non linéaire : le carré rend le curseur régulier. */
function gainFor(volume: number): number {
  return loudest * (volume / 100) ** 2;
}

/** Tous les sons sont calculés à la volée : aucun fichier audio. */
export function createSound(initialVolume: number): Sound {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let volume = initialVolume;

  const unlock = (): void => {
    if (context === null) {
      if (typeof AudioContext === 'undefined') return;
      context = new AudioContext();
      const compressor = context.createDynamicsCompressor();
      master = context.createGain();
      master.gain.value = gainFor(volume);
      master.connect(compressor).connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') void context.resume();
  };

  const playTone = (output: AudioNode, tone: Tone): void => {
    if (context === null) return;
    const start = context.currentTime + (tone.delay ?? 0);
    const end = start + tone.seconds;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
    gain.gain.setValueAtTime(tone.volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(end);
  };

  const playNoise = (output: AudioNode, noise: Noise): void => {
    if (context === null) return;
    const start = context.currentTime + (noise.delay ?? 0);
    const end = start + noise.seconds;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = noise.filter;
    filter.frequency.setValueAtTime(noise.from, start);
    filter.frequency.exponentialRampToValueAtTime(noise.to, end);
    gain.gain.setValueAtTime(noise.volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    source.connect(filter).connect(gain).connect(output);
    source.start(start, Math.random() * 0.5);
    source.stop(end);
  };

  /** Place un son à gauche ou à droite, et l'affaiblit avec la distance. */
  const createSpatialOutput = (
    position: Vector,
    listener: { position: Vector; angle: number },
  ): AudioNode | null => {
    if (context === null || master === null) return null;
    const gapX = position.x - listener.position.x;
    const gapY = position.y - listener.position.y;
    const distance = Math.hypot(gapX, gapY);
    const side = (gapY * Math.cos(listener.angle) - gapX * Math.sin(listener.angle)) / (distance || 1);
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    gain.gain.value = 1 / (1 + distance * 0.22);
    panner.pan.value = side * 0.8 * Math.min(1, distance);
    gain.connect(panner).connect(master);
    return gain;
  };

  return {
    unlock,
    setVolume(value) {
      volume = value;
      if (context !== null) master?.gain.setTargetAtTime(gainFor(value), context.currentTime, 0.01);
    },
    playPreview() {
      if (volume === 0 || master === null) return;
      playTone(master, { type: 'square', from: 420, to: 210, seconds: 0.12, volume: 0.42 });
    },
    play(event, listener) {
      if (volume === 0 || context === null || master === null) return;
      const place = event.type === 'enemyTeleported' ? event.to : 'position' in event ? event.position : null;
      const output = place === null ? master : createSpatialOutput(place, listener);
      if (output === null) return;
      switch (event.type) {
        case 'shotFired': {
          const share = event.isAutomatic ? automaticVolume : 1;
          if (event.weapon === 'tryCatch') {
            playNoise(output, { filter: 'lowpass', from: 7000, to: 120, seconds: 0.42, volume: 1.1 * share });
            playTone(output, { type: 'square', from: 190, to: 32, seconds: 0.28, volume: 0.7 * share });
            if (event.isAutomatic) break;
            // Le réarmement, en deux temps.
            playNoise(output, { filter: 'bandpass', from: 1900, to: 1300, seconds: 0.06, volume: 0.6, delay: 0.42 });
            playNoise(output, { filter: 'bandpass', from: 2600, to: 1900, seconds: 0.07, volume: 0.7, delay: 0.56 });
            break;
          }
          playNoise(output, { filter: 'lowpass', from: 5200, to: 260, seconds: 0.17, volume: 0.85 * share });
          playTone(output, { type: 'square', from: 420, to: 65, seconds: 0.12, volume: 0.42 * share });
          break;
        }
        case 'wallHit':
          playNoise(output, { filter: 'highpass', from: 2600, to: 5200, seconds: 0.05, volume: 0.4 });
          break;
        case 'enemyHit':
          playTone(output, { type: 'sawtooth', from: 330, to: 120, seconds: 0.11, volume: 0.5 });
          playNoise(output, { filter: 'bandpass', from: 1500, to: 500, seconds: 0.08, volume: 0.6 });
          break;
        case 'enemyDied':
          [392, 311, 233, 116].forEach((from, index) => {
            playTone(output, { type: 'square', from, to: from * 0.6, seconds: 0.13, volume: 0.42, delay: index * 0.065 });
          });
          playNoise(output, { filter: 'lowpass', from: 2400, to: 90, seconds: 0.45, volume: 0.75 });
          break;
        case 'enemySplit':
          playTone(output, { type: 'triangle', from: 260, to: 620, seconds: 0.09, volume: 0.6 });
          playTone(output, { type: 'triangle', from: 260, to: 780, seconds: 0.09, volume: 0.6, delay: 0.08 });
          break;
        case 'enemyTeleported':
          playTone(output, { type: 'sine', from: 1700, to: 190, seconds: 0.13, volume: 0.45 });
          playTone(output, { type: 'sine', from: 190, to: 1300, seconds: 0.1, volume: 0.35, delay: 0.1 });
          break;
        case 'enemyAwake':
          playTone(output, { type: 'sawtooth', from: 82, to: 156, seconds: 0.3, volume: 0.5 });
          playTone(output, { type: 'sawtooth', from: 87, to: 148, seconds: 0.3, volume: 0.5 });
          break;
        case 'playerHurt':
          playTone(master, { type: 'sawtooth', from: 170, to: 55, seconds: 0.22, volume: 0.75 });
          playNoise(master, { filter: 'lowpass', from: 900, to: 120, seconds: 0.16, volume: 0.7 });
          break;
        case 'pickupTaken':
          pickupTunes[event.kind].forEach((from, index) => {
            playTone(master ?? output, { type: 'triangle', from, to: from * 1.01, seconds: 0.16, volume: 0.55, delay: index * 0.055 });
          });
          break;
        case 'weaponChanged':
        case 'ammoEmpty':
          playNoise(output, { filter: 'bandpass', from: 2300, to: 1500, seconds: 0.06, volume: 0.5 });
          break;
        case 'revertStarted':
          // Un son à l'envers : le souffle monte au lieu de retomber.
          playNoise(output, { filter: 'lowpass', from: 110, to: 7500, seconds: 0.9, volume: 0.9 });
          playTone(output, { type: 'sawtooth', from: 48, to: 960, seconds: 0.9, volume: 0.4 });
          [1568, 1319, 1047, 784, 523, 262].forEach((from, index) => {
            playTone(output, { type: 'square', from, to: from * 1.5, seconds: 0.1, volume: 0.28, delay: index * 0.1 });
          });
          break;
        case 'revertRefused':
          playTone(output, { type: 'square', from: 210, to: 196, seconds: 0.12, volume: 0.4 });
          break;
        case 'doorOpened':
          playNoise(output, { filter: 'lowpass', from: 420, to: 1500, seconds: 0.5, volume: 0.9 });
          playTone(output, { type: 'sawtooth', from: 55, to: 120, seconds: 0.5, volume: 0.4 });
          break;
        case 'doorDenied':
        case 'exitDenied':
        case 'revertResisted':
          for (const delay of [0, 0.14]) {
            playTone(output, { type: 'square', from: 140, to: 132, seconds: 0.1, volume: 0.45, delay });
          }
          break;
        case 'trapTouched':
          for (const delay of [0, 0.22, 0.44]) {
            playTone(master, { type: 'square', from: 880, to: 620, seconds: 0.18, volume: 0.35, delay });
          }
          break;
        case 'starBeat': {
          const chord = starChords[Math.floor(event.beat / starPattern.length) % starChords.length] ?? starChords[0];
          const note = chord[starPattern[event.beat % starPattern.length] ?? 0];
          // À l'approche de la fin, tout monte d'un ton.
          const pitch = event.isEnding ? 1.122 : 1;
          playTone(master, { type: 'square', from: note * pitch, to: note * pitch, seconds: 0.12, volume: 0.2 });
          if (event.beat % 4 === 0) {
            const bass = (chord[0] / 2) * pitch;
            playTone(master, { type: 'triangle', from: bass, to: bass, seconds: 0.36, volume: 0.6 });
          }
          break;
        }
        case 'bossBeat': {
          const semitones = (bossBass[event.beat % bossBass.length] ?? 0) + event.phase * 2;
          const from = 55 * 2 ** (semitones / 12);
          playTone(master, { type: 'sawtooth', from, to: from, seconds: 0.14, volume: 0.42 });
          if (event.beat % 4 === 0) playTone(master, { type: 'sine', from: 130, to: 38, seconds: 0.16, volume: 0.8 });
          if (event.beat % 4 === 2) {
            playNoise(master, { filter: 'highpass', from: 5200, to: 7000, seconds: 0.05, volume: 0.25 });
          }
          break;
        }
        case 'projectileFired':
          if (event.kind === 'na') {
            playTone(output, { type: 'square', from: 980, to: 520, seconds: 0.05, volume: 0.3 });
            break;
          }
          playTone(output, { type: 'square', from: event.kind === 'ref' ? 720 : 360, to: 150, seconds: 0.2, volume: 0.5 });
          playNoise(output, { filter: 'bandpass', from: 1800, to: 600, seconds: 0.14, volume: 0.5 });
          break;
        case 'projectileBurst':
          playNoise(output, { filter: 'highpass', from: 1800, to: 3600, seconds: 0.07, volume: 0.35 });
          break;
        case 'bossPhase':
          modemTones.forEach((from, index) => {
            playTone(output, { type: 'sawtooth', from, to: from * 1.02, seconds: 0.1, volume: 0.3, delay: index * 0.11 });
          });
          playNoise(output, { filter: 'bandpass', from: 1500, to: 2600, seconds: 0.9, volume: 0.6, delay: 0.3 });
          break;
        case 'bossDied':
          playNoise(master, { filter: 'lowpass', from: 6000, to: 50, seconds: 2.2, volume: 1 });
          playTone(master, { type: 'sawtooth', from: 440, to: 24, seconds: 2, volume: 0.6 });
          [523, 659, 784, 1047].forEach((from, index) => {
            playTone(master ?? output, { type: 'triangle', from, to: from, seconds: 0.4, volume: 0.5, delay: 1.6 + index * 0.14 });
          });
          break;
        case 'starEnded':
          [784, 587, 392, 196].forEach((from, index) => {
            playTone(output, { type: 'square', from, to: from * 0.94, seconds: 0.16, volume: 0.3, delay: index * 0.1 });
          });
          break;
        case 'levelFinished':
          [392, 523, 659, 784, 1047].forEach((from, index) => {
            playTone(output, { type: 'square', from, to: from, seconds: index === 4 ? 0.6 : 0.12, volume: 0.35, delay: index * 0.11 });
          });
          break;
        case 'pickupDropped':
          playTone(output, { type: 'triangle', from: 1047, to: 784, seconds: 0.18, volume: 0.45, delay: 0.25 });
          break;
        case 'playerDied':
          playTone(master, { type: 'sawtooth', from: 220, to: 30, seconds: 1.3, volume: 0.8 });
          playTone(master, { type: 'square', from: 110, to: 28, seconds: 1.5, volume: 0.4, delay: 0.1 });
          break;
      }
    },
    dispose() {
      void context?.close();
      context = null;
    },
  };
}
