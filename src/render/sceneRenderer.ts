import { display } from '../config/display';
import { clamp, lerp } from '../core/math';
import { enemySize } from '../game/enemies/enemy';
import { nullPointerVisibility } from '../game/enemies/nullPointer';
import type { ProjectileKind } from '../game/projectiles';
import type { GameState } from '../game/simulation';
import type { WeaponKind } from '../game/weapons';
import { createProjection, getStride, projectPoint, type Camera, type Projection } from './camera';
import { tints, type CellBuffer, type Tint } from './cellBuffer';
import { drawParticles, type Effects } from './effects';
import { rainbowTint } from './palette';
import { blitSprite } from './sprites/blitSprite';
import { createErrorModel } from './sprites/budgetModel';
import { createEnemyModels } from './sprites/enemyModels';
import { createItemModels } from './sprites/itemModels';
import type { SpriteFrame } from './sprites/painter';
import { createRevertModel } from './sprites/revertModel';
import { createShotgunModel } from './sprites/shotgunModel';
import { createWeaponModel, type WeaponModel } from './sprites/weaponModel';
import { lightAt, type WorldRenderer } from './worldRenderer';

const models = createEnemyModels();
const items = createItemModels();
const weapons: Readonly<Record<WeaponKind, WeaponModel>> = {
  consoleLog: createWeaponModel(),
  tryCatch: createShotgunModel(),
  gitRevert: createRevertModel(),
};
const errors: Readonly<Record<ProjectileKind, SpriteFrame>> = {
  ref: createErrorModel('#REF!'),
  div: createErrorModel('#DIV/0!'),
  na: createErrorModel('#N/A'),
};
const attackSeconds = 0.22;
const hurtSeconds = 0.07;
/** Avec l'étoile, les tirs se suivent de si près que les bugs resteraient blancs. */
const starHurtSeconds = 0.025;
/** Bugs et soins luisent un peu : on doit toujours pouvoir les distinguer du décor. */
const spriteGlow = 0.72;
/** Les objets gris n'ont pas de couleur pour se signaler : ils brillent davantage. */
const itemGlow = 1;

interface VisibleSprite {
  frame: SpriteFrame;
  depth: number;
  x: number;
  y: number;
  size: number;
  /** Hauteur au-dessus du sol. */
  elevation: number;
  tint: Tint;
  /** Lumière propre, visible même de loin. */
  glow: number;
  visibility: number;
  dissolve: number;
  isFlashing: boolean;
  seed: number;
}

/** Dessine le décor, les ennemis du plus loin au plus proche, les éclats, puis l'arme. */
export function renderScene(
  buffer: CellBuffer,
  cellAspect: number,
  world: WorldRenderer,
  state: GameState,
  effects: Effects,
  camera: Camera,
  blend: number,
): void {
  const projection = createProjection(camera, buffer.columns, buffer.rows, cellAspect);
  world.render(buffer, projection, state, effects.flash);
  for (const sprite of collectSprites(state, effects, projection, blend)) {
    drawSprite(buffer, projection, world.depths, sprite, effects.flash);
  }
  drawParticles(buffer, projection, world.depths, effects);
  drawWeapon(buffer, cellAspect, state, effects, blend);
}

function collectSprites(
  state: GameState,
  effects: Effects,
  projection: Projection,
  blend: number,
): VisibleSprite[] {
  const sprites: VisibleSprite[] = [];
  const shimmer = Math.floor(state.time * 14);
  const flashSeconds = state.starTime > 0 ? starHurtSeconds : hurtSeconds;
  const add = (
    x: number,
    y: number,
    details: Pick<VisibleSprite, 'frame' | 'size'> & Partial<VisibleSprite>,
  ): void => {
    const { depth } = projectPoint(projection, x, y, 0);
    if (depth < 0.2) return;
    const defaults = { elevation: 0, tint: tints.red, glow: spriteGlow, visibility: 1, dissolve: 0, isFlashing: false, seed: shimmer };
    sprites.push({ ...defaults, ...details, depth, x, y });
  };

  for (const enemy of state.enemies) {
    const model = models[enemy.kind];
    const pace = enemy.isAwake ? 9 : 3;
    const step = Math.floor(enemy.age * pace + enemy.id * 1.7) % model.walk.length;
    const isAttacking = enemy.sinceAttack < attackSeconds;
    const frame = isAttacking ? model.attack : (model.walk[step] ?? model.attack);
    const isFlashing = enemy.sinceHurt < flashSeconds;
    const size = enemySize(enemy) * (isAttacking ? 1.12 : 1);
    const x = lerp(enemy.previousPosition.x, enemy.position.x, blend);
    const y = lerp(enemy.previousPosition.y, enemy.position.y, blend);
    const isHidden = enemy.kind === 'nullPointer' && !isFlashing;
    const visibility = isHidden ? nullPointerVisibility(projectPoint(projection, x, y, 0).depth) : 1;
    add(x, y, { frame, size, isFlashing, visibility, glow: enemy.boss === null ? spriteGlow : 1 });
    // L'autre position de l'exception concurrente apparaît comme un reflet instable.
    if (enemy.twin !== null) add(enemy.twin.x, enemy.twin.y, { frame, size, visibility: 0.28 });
  }
  for (const { age, kind, life, position, size } of effects.remains) {
    const progress = clamp(age / life, 0, 1);
    add(position.x, position.y, {
      frame: models[kind].attack,
      size: size * (1 - progress * 0.45),
      dissolve: progress,
      seed: 1,
    });
  }
  for (const { kind, position, previousPosition } of state.projectiles) {
    const x = lerp(previousPosition.x, position.x, blend);
    const y = lerp(previousPosition.y, position.y, blend);
    add(x, y, { frame: errors[kind], size: display.projectiles.size, elevation: display.projectiles.elevation, glow: 1 });
  }
  const { elevation, hover, sizes, turnsPerSecond } = display.pickups;
  for (const { id, kind, position } of state.pickups) {
    const { frames, turns } = items[kind];
    const turn = (state.time * turnsPerSecond + id * 0.15) / turns;
    const frame = frames[Math.floor((turn % 1) * frames.length)];
    if (frame === undefined) continue;
    add(position.x, position.y, {
      frame,
      size: sizes[kind],
      elevation: elevation + Math.sin(state.time * 2.4 + id) * hover,
      tint: kind === 'star' ? tints.gold : tints.green,
      glow: kind === 'health' ? spriteGlow : itemGlow,
    });
  }
  return sprites.sort((first, second) => second.depth - first.depth);
}

function drawSprite(
  buffer: CellBuffer,
  projection: Projection,
  depths: Float32Array,
  sprite: VisibleSprite,
  flash: number,
): void {
  const { depth, size } = sprite;
  const feet = projectPoint(projection, sprite.x, sprite.y, sprite.elevation);
  blitSprite(buffer, sprite.frame, {
    centerColumn: feet.column,
    bottomRow: feet.row,
    columns: (projection.unitColumns * size) / depth,
    rows: (projection.unitRows * size) / depth,
    tint: sprite.tint,
    light: Math.min(1, Math.max(sprite.glow, lightAt(depth)) + flash * 0.3),
    occlusion: { depths, depth },
    visibility: sprite.visibility,
    dissolve: sprite.dissolve,
    isFlashing: sprite.isFlashing,
    seed: sprite.seed,
  });
}

function drawWeapon(
  buffer: CellBuffer,
  cellAspect: number,
  state: GameState,
  effects: Effects,
  blend: number,
): void {
  if (state.killer !== null) return;
  const { recoil } = effects;
  const stride = getStride(state.player, blend);
  const weapon = weapons[state.weapon];
  const rows = buffer.rows * 0.54 * (1 + recoil * 0.1);
  const swayX = Math.cos(stride.phase / 2) * stride.strength * buffer.rows * 0.03;
  const swayY = Math.abs(Math.sin(stride.phase / 2)) * stride.strength * buffer.rows * 0.022;
  // La poignée du `git revert` reste enfoncée tant que la vague avance.
  const isFiring = state.weapon === 'gitRevert' ? state.revert !== null : effects.flash > 0;
  blitSprite(buffer, isFiring ? weapon.firing : weapon.idle, {
    centerColumn: buffer.columns / 2 + swayX * cellAspect,
    bottomRow: buffer.rows * (1.03 + recoil * 0.075 + effects.lowered * 0.55) + swayY,
    columns: rows * cellAspect,
    rows,
    tint: tints.gray,
    light: Math.min(1, 0.85 + effects.flash * 0.15),
    ...(state.starTime > 0 && {
      paint: (column: number, row: number) =>
        rainbowTint((column / cellAspect + row) / buffer.rows + state.starTime * display.effects.rainbowSpeed),
    }),
  });
}
