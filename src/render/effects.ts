import { display } from '../config/display';
import type { Vector } from '../core/math';
import type { EnemyKind } from '../game/enemies/types';
import type { GameEvent } from '../game/events';
import { text } from '../text/fr';
import { drawText, packCell, tints, type CellBuffer, type Tint } from './cellBuffer';
import { projectPoint, type Camera, type Projection } from './camera';
import { glyphIndex } from './glyphs';

interface Particle {
  position: Vector;
  height: number;
  velocity: Vector;
  rise: number;
  age: number;
  life: number;
  glyph: number;
  tint: Tint;
}

interface Label {
  position: Vector;
  height: number;
  content: string;
  age: number;
}

/** Ennemi qui n'existe plus dans la simulation, mais qui se désagrège encore à l'écran. */
export interface Remains {
  kind: EnemyKind;
  position: Vector;
  size: number;
  age: number;
  life: number;
}

export interface LogLine {
  content: string;
  tint: Tint;
  age: number;
}

/** Tout ce qui n'est que spectacle : secousses, éclats, textes. Rien ici n'influence la partie. */
export interface Effects {
  /** Recul de l'arme, de 0 à 1. */
  recoil: number;
  /** Lumière du tir, de 0 à 1. */
  flash: number;
  /** Rouge au bord de l'écran, de 0 à 1. */
  hurt: number;
  /** Vert au bord de l'écran, de 0 à 1. */
  heal: number;
  shake: number;
  particles: Particle[];
  labels: Label[];
  remains: Remains[];
  log: LogLine[];
}

const { effects: tuning } = display;
// Un bug ne saigne pas : il perd sa ponctuation.
const debrisGlyphs = [...';{}()<>/*!?&|'].map(glyphIndex);
const healGlyphs = [glyphIndex('+')];
const sparkGlyphs = [...'*+.\'`'].map(glyphIndex);

export function createEffects(): Effects {
  return { recoil: 0, flash: 0, hurt: 0, heal: 0, shake: 0, particles: [], labels: [], remains: [], log: [] };
}

function pickRandom<Item>(items: readonly Item[]): Item {
  const item = items[Math.floor(Math.random() * items.length)];
  if (item === undefined) throw new Error('Liste vide');
  return item;
}

function burst(
  effects: Effects,
  position: Vector,
  height: number,
  count: number,
  speed: number,
  tint: Tint,
): void {
  const glyphs = tint === tints.red ? debrisGlyphs : tint === tints.green ? healGlyphs : sparkGlyphs;
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const force = speed * (0.3 + Math.random() * 0.7);
    effects.particles.push({
      position: { ...position },
      height,
      velocity: { x: Math.cos(angle) * force, y: Math.sin(angle) * force },
      rise: (Math.random() - 0.1) * speed * 1.4,
      age: 0,
      life: 0.35 + Math.random() * (tint === tints.gray ? 0.25 : 0.7),
      glyph: pickRandom(glyphs),
      tint,
    });
  }
}

function addLog(effects: Effects, content: string, tint: Tint = tints.gray): void {
  effects.log.push({ content, tint, age: 0 });
  if (effects.log.length > tuning.maxLogLines) effects.log.shift();
}

function addLabel(effects: Effects, position: Vector, height: number): void {
  effects.labels.push({ position: { ...position }, height, content: pickRandom(text.consoleOutputs), age: 0 });
}

/** Recule légèrement un point vers le joueur, pour qu'un impact ne soit pas caché dans le mur. */
function pullToward(position: Vector, viewer: Vector, amount: number): Vector {
  const gapX = viewer.x - position.x;
  const gapY = viewer.y - position.y;
  const gap = Math.hypot(gapX, gapY) || 1;
  return { x: position.x + (gapX / gap) * amount, y: position.y + (gapY / gap) * amount };
}

export function handleEvent(effects: Effects, event: GameEvent, viewer: Vector): void {
  switch (event.type) {
    case 'shotFired':
      effects.recoil = 1;
      effects.flash = 1;
      effects.shake = Math.max(effects.shake, tuning.shake.shot);
      break;
    case 'wallHit': {
      const position = pullToward(event.position, viewer, 0.08);
      burst(effects, position, 0.5, 9, 1.1, tints.gray);
      addLabel(effects, position, 0.58);
      break;
    }
    case 'enemyHit': {
      const position = pullToward(event.position, viewer, 0.3);
      burst(effects, position, event.size * 0.6, 12, 1.6, tints.red);
      addLabel(effects, position, Math.min(0.95, event.size + 0.05));
      effects.shake = Math.max(effects.shake, tuning.shake.hit);
      break;
    }
    case 'enemyDied':
      burst(effects, event.position, event.size * 0.5, 42, 2.4, tints.red);
      effects.remains.push({ ...event, age: 0, life: tuning.deathSeconds });
      effects.shake = Math.max(effects.shake, tuning.shake.kill);
      addLog(effects, text.log.fixed(text.enemies[event.kind]));
      break;
    case 'enemySplit':
      addLog(effects, text.log.split, tints.red);
      break;
    case 'enemyTeleported':
      burst(effects, event.from, event.size * 0.5, 10, 1.2, tints.red);
      break;
    case 'enemyAwake':
      addLog(effects, text.log.thrown(text.enemies[event.kind]), tints.red);
      break;
    case 'playerHurt':
      effects.hurt = Math.min(1, effects.hurt + 0.35 + event.damage / 40);
      effects.shake = Math.max(effects.shake, tuning.shake.hurt);
      break;
    case 'playerDied':
      effects.hurt = 1;
      break;
    case 'pickupTaken':
      effects.heal = 1;
      burst(effects, event.position, 0.35, 14, 1.3, tints.green);
      addLog(effects, text.log.healed(event.amount), tints.green);
      break;
    case 'pickupDropped':
      burst(effects, event.position, 0.3, 8, 1, tints.green);
      break;
  }
}

export function stepEffects(effects: Effects, seconds: number): void {
  effects.recoil *= Math.exp(-tuning.recoilDecay * seconds);
  effects.shake *= Math.exp(-tuning.shakeDecay * seconds);
  effects.flash = Math.max(0, effects.flash - seconds / tuning.flashSeconds);
  effects.hurt = Math.max(0, effects.hurt - seconds * tuning.hurtDecay);
  effects.heal = Math.max(0, effects.heal - seconds * tuning.healDecay);

  for (const particle of effects.particles) {
    particle.age += seconds;
    particle.position.x += particle.velocity.x * seconds;
    particle.position.y += particle.velocity.y * seconds;
    particle.rise -= 6 * seconds;
    particle.height += particle.rise * seconds;
    if (particle.height < 0.02) {
      particle.height = 0.02;
      particle.rise *= -0.35;
      particle.velocity.x *= 0.6;
      particle.velocity.y *= 0.6;
    }
  }
  for (const item of [...effects.labels, ...effects.remains, ...effects.log]) item.age += seconds;
  effects.particles = effects.particles.filter((particle) => particle.age < particle.life);
  effects.labels = effects.labels.filter((label) => label.age < tuning.labelSeconds);
  effects.remains = effects.remains.filter((remains) => remains.age < remains.life);
  effects.log = effects.log.filter((line) => line.age < tuning.logSeconds);
}

/** Ajoute les secousses et le recul à la caméra. */
export function shakeCamera(camera: Camera, effects: Effects, now: number): Camera {
  const { shake } = effects;
  return {
    ...camera,
    angle: camera.angle + Math.sin(now * 91) * shake * 0.02,
    pitch: camera.pitch + Math.sin(now * 113 + 1) * shake * 0.022 + effects.recoil * 0.012,
  };
}

export function drawParticles(
  buffer: CellBuffer,
  projection: Projection,
  depths: Float32Array,
  effects: Effects,
): void {
  for (const particle of effects.particles) {
    const point = projectPoint(projection, particle.position.x, particle.position.y, particle.height);
    if (point.depth < 0.15) continue;
    // De près, un éclat occupe plusieurs cellules.
    const size = Math.max(1, Math.min(4, Math.round((projection.unitRows * 0.022) / point.depth)));
    const brightness = 1 - (particle.age / particle.life) * 0.6;
    const cell = packCell(particle.glyph, brightness, particle.tint);
    const firstColumn = Math.floor(point.column - size / 2);
    const firstRow = Math.floor(point.row - size / 2);
    for (let column = firstColumn; column < firstColumn + size; column += 1) {
      if (column < 0 || column >= buffer.columns || (depths[column] ?? 0) <= point.depth) continue;
      for (let row = firstRow; row < firstRow + size; row += 1) {
        if (row >= 0 && row < buffer.rows) buffer.cells[row * buffer.columns + column] = cell;
      }
    }
  }
}

/** Ce que `console.log` affiche là où il touche. Dessiné sur le calque des textes. */
export function drawLabels(buffer: CellBuffer, projection: Projection, effects: Effects): void {
  for (const { age, content, height, position } of effects.labels) {
    const point = projectPoint(projection, position.x, position.y, height);
    if (point.depth < 0.15) continue;
    const progress = age / tuning.labelSeconds;
    const row = Math.round(point.row - progress * 5);
    drawText(buffer, Math.round(point.column - content.length / 2), row, content, 1 - progress * 0.7);
  }
}
