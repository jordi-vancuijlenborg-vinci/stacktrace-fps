import type { Precision } from '../config/display';
import { balance } from '../config/balance';
import { display } from '../config/display';
import type { GameState } from '../game/simulation';
import { findBoss } from '../game/enemies/bossState';
import { profileIntern, summarizeRun, type Career } from '../game/report';
import { text } from '../text/fr';
import {
  clearArea,
  drawCenteredText,
  drawRainbowText,
  drawText,
  tints,
  type CellBuffer,
  type Tint,
} from './cellBuffer';
import type { Effects } from './effects';
import { pixelFontHeight, rasterizeText } from './pixelFont';

/** Écrit un titre en gros caractères, un pixel de police valant deux colonnes. */
function drawBigTitle(buffer: CellBuffer, row: number, content: string, tint: Tint = tints.gray): void {
  const lines = rasterizeText(content);
  const width = (lines[0]?.length ?? 0) * 2;
  if (width + 2 > buffer.columns) {
    drawCenteredText(buffer, row + 2, content, 1, tint);
    return;
  }
  lines.forEach((line, index) => {
    const pixels = [...line].map((pixel) => (pixel === '1' ? '##' : '  ')).join('');
    drawCenteredText(buffer, row + index, pixels, 1, tint);
  });
}

function drawPrompt(buffer: CellBuffer, row: number, content: string, time: number): void {
  drawCenteredText(buffer, row, `> ${content}${Math.floor(time * 2) % 2 === 0 ? ' _' : '  '}`);
}

/** Écrit un bloc aligné à gauche, centré dans l'écran. */
function drawBlock(buffer: CellBuffer, row: number, lines: readonly string[], brightness: number): void {
  const width = Math.max(...lines.map((line) => line.length));
  const left = Math.max(0, Math.floor((buffer.columns - width) / 2));
  lines.forEach((line, index) => drawText(buffer, left, row + index, line, brightness));
}

/** Pose un cadre noir centré et renvoie la première rangée utilisable. */
function openPanel(buffer: CellBuffer, wantedWidth: number, height: number): number {
  const width = Math.min(buffer.columns, wantedWidth);
  const top = Math.max(0, Math.floor((buffer.rows - height) / 2));
  clearArea(buffer, Math.floor((buffer.columns - width) / 2), top, width, height);
  return top + 2;
}

function describePrecision(precision: Precision): string {
  return `${text.precision.label} : ${text.precision.names[precision]}`;
}

/** Message bref en bas de l'écran, après un changement de réglage en pleine partie. */
export function drawNotice(buffer: CellBuffer, content: string): void {
  const row = Math.floor(buffer.rows * 0.3);
  const width = content.length + 4;
  clearArea(buffer, Math.floor((buffer.columns - width) / 2), row - 1, width, 3);
  drawCenteredText(buffer, row, content);
}

export function getPrecisionNotice(precision: Precision): string {
  return describePrecision(precision);
}

/** Niveau choisi sur l'écran d'accueil, parmi les niveaux débloqués. */
export interface LevelChoice {
  readonly index: number;
  readonly count: number;
  readonly name: string;
}

export function drawStartOverlay(
  buffer: CellBuffer,
  precision: Precision,
  { count, index, name }: LevelChoice,
  time: number,
): void {
  const { controls, describeChoice, pitch, prompt, resume } = text.start;
  let row = openPanel(buffer, 84, pixelFontHeight + pitch.length + controls.length + 13);
  drawBigTitle(buffer, row, text.title);
  row += pixelFontHeight + 2;
  for (const line of pitch) drawCenteredText(buffer, row++, line, 0.65);
  drawPrompt(buffer, row + 2, index === 0 ? prompt : resume, time);
  // Avec un seul niveau débloqué, il n'y a rien à choisir.
  if (count > 1) drawCenteredText(buffer, row + 3, describeChoice(index + 1, name, count), 0.75);
  drawBlock(buffer, row + 5, controls, 0.5);
  drawCenteredText(buffer, row + 6 + controls.length, describePrecision(precision), 0.5);
}

/** À la place de l'accueil, sur un appareil où le jeu n'est pas jouable. */
export function drawTouchOnlyOverlay(buffer: CellBuffer): void {
  const { lines, need, title } = text.touchOnly;
  const lineHeight = pixelFontHeight + 1;
  const messageHeight = lines.length + 6;
  // Le titre d'un seul tenant occupe 78 colonnes : sur un écran étroit, il se coupe en deux.
  const titles = buffer.columns >= 80 ? [title.join('')] : title;
  const isBig = buffer.columns >= 40 && buffer.rows >= titles.length * lineHeight + messageHeight;
  let row = openPanel(buffer, 84, (isBig ? titles.length * lineHeight : 1) + messageHeight);
  if (isBig) {
    for (const line of titles) {
      drawBigTitle(buffer, row, line);
      row += lineHeight;
    }
  } else drawCenteredText(buffer, row++, title.join(''));
  drawCenteredText(buffer, row + 1, need);
  lines.forEach((line, index) => drawCenteredText(buffer, row + 2 + index, line, 0.65));
}

export function drawPauseOverlay(buffer: CellBuffer, precision: Precision, time: number): void {
  const { lines, prompt, title } = text.pause;
  let row = openPanel(buffer, 70, pixelFontHeight + lines.length + 11);
  drawBigTitle(buffer, row, title);
  row += pixelFontHeight + 1;
  for (const line of lines) drawCenteredText(buffer, row++, line, 0.65);
  drawPrompt(buffer, row + 1, prompt, time);
  drawCenteredText(buffer, row + 4, `${describePrecision(precision)} (${text.precision.key})`, 0.5);
}

/** Demande confirmation avant de recommencer. Continuer reste l'action la plus facile. */
export function drawConfirmOverlay(buffer: CellBuffer, levelIndex: number, time: number): void {
  const { confirm, prompt, title } = text.restart;
  const lines = text.restart.lines(levelIndex);
  let row = openPanel(buffer, 76, pixelFontHeight + lines.length + 11);
  drawBigTitle(buffer, row, title, tints.red);
  row += pixelFontHeight + 1;
  for (const line of lines) drawCenteredText(buffer, row++, line, 0.65);
  drawPrompt(buffer, row + 1, prompt, time);
  drawCenteredText(buffer, row + 4, confirm, 0.65);
}

export function drawDeathOverlay(buffer: CellBuffer, state: GameState, time: number): void {
  if (state.killer === null) return;
  const { prompt, title, trace } = text.death;
  const killer = state.killer === 'trap' ? text.trapError : text.enemies[state.killer];
  const lines = trace(summarizeRun(state), killer);
  let row = openPanel(buffer, 90, pixelFontHeight + lines.length + 8);
  drawBigTitle(buffer, row, title, tints.red);
  row += pixelFontHeight + 2;
  drawBlock(buffer, row, lines, 0.75);
  drawPrompt(buffer, row + lines.length + 2, prompt, time);
}

export function drawFinishOverlay(buffer: CellBuffer, state: GameState, levelIndex: number, time: number): void {
  const { levels, report, title } = text.finish;
  const { next, prompt, subtitle } = levels[levelIndex] ?? levels[0];
  const lines = report(summarizeRun(state));
  let row = openPanel(buffer, 80, pixelFontHeight + lines.length + 12);
  drawBigTitle(buffer, row, title);
  row += pixelFontHeight + 1;
  drawCenteredText(buffer, row, subtitle, 0.75);
  drawBlock(buffer, row + 2, lines, 0.65);
  row += lines.length + 3;
  drawCenteredText(buffer, row, next, 0.5);
  drawPrompt(buffer, row + 2, prompt, time);
}

/** Fin du dernier niveau : le bilan de tout le stage. */
export function drawEvaluationOverlay(buffer: CellBuffer, career: Career, time: number): void {
  const { lines, prompt, subtitle, title } = text.evaluation;
  const content = lines(career, profileIntern(career));
  let row = openPanel(buffer, 84, pixelFontHeight + content.length + 10);
  drawBigTitle(buffer, row, title);
  row += pixelFontHeight + 1;
  drawCenteredText(buffer, row, subtitle, 0.75);
  drawBlock(buffer, row + 2, content, 0.65);
  drawPrompt(buffer, row + content.length + 3, prompt, time);
}

/** Jauge de dix cases, avec son pourcentage. */
function drawGauge(buffer: CellBuffer, row: number, label: string, value: number, tint: Tint): void {
  const bar = '#'.repeat(Math.ceil(value / 10)).padEnd(10, '.');
  drawText(buffer, 2, row, `${label} [${bar}] ${value} %`, 1, tint);
}

export function drawHud(buffer: CellBuffer, state: GameState, { banner, log }: Effects): void {
  const { hud } = text;
  const row = buffer.rows - 2;
  const { armor, health } = state.player;
  drawGauge(buffer, row, hud.health, health, health <= 30 ? tints.red : tints.gray);
  if (armor > 0) drawGauge(buffer, row - 1, hud.armor, armor, tints.gray);
  if (state.keys.length > 0) drawText(buffer, 2, row - (armor > 0 ? 2 : 1), hud.keys(state.keys), 0.7);

  const right = (content: string): number => buffer.columns - content.length - 2;
  // Sur un petit écran, la place revient à la vie du joueur.
  if (buffer.columns >= 60) {
    const weapon = hud.weapons[state.weapon];
    const count = state.weapon === 'gitRevert' ? state.reverts : state.ammo;
    const isFree = state.starTime > 0 && state.weapon !== 'gitRevert';
    const ammo = isFree ? text.star.ammo : hud.ammo[state.weapon](count);
    const isEmpty = state.weapon === 'tryCatch' && state.ammo === 0 && !isFree;
    drawText(buffer, right(weapon), row - 1, weapon);
    drawText(buffer, right(ammo), row, ammo, isEmpty ? 1 : 0.5, isEmpty ? tints.red : tints.gray);
  }
  const bugs = text.hud.bugs(state.enemies.length);
  drawText(buffer, right(bugs), 1, bugs, 0.9, state.enemies.length > 0 ? tints.red : tints.gray);
  log.forEach((line, index) => {
    const brightness = Math.min(0.9, 4.5 - line.age);
    drawText(buffer, 2, 2 + index, line.content, brightness, line.tint);
  });
  drawBossBar(buffer, state);
  if (state.starTime > 0) drawStarHud(buffer, state.starTime);
  else if (banner !== null) {
    banner.lines.forEach((line, index) => {
      drawCenteredText(buffer, Math.floor(buffer.rows * 0.2) + index * 2, line, 1, index === 0 ? banner.tint : tints.gray);
    });
  } else if (state.enemies.length === 0 && state.stats.kills > 0) {
    text.cleared.forEach((line, index) => {
      drawCenteredText(buffer, Math.floor(buffer.rows * 0.22) + index * 2, line, index === 0 ? 1 : 0.6);
    });
  }
}

/** Nom et vie du boss, tant qu'il est debout. Le nom change à chaque enregistrement. */
function drawBossBar(buffer: CellBuffer, state: GameState): void {
  const enemy = findBoss(state);
  if (enemy === null || enemy.boss === null || !enemy.isAwake) return;
  const width = buffer.columns >= 100 ? 20 : 10;
  const filled = Math.ceil((enemy.health / balance.enemies.budget.health) * width);
  const name = text.boss.names[enemy.boss.phase] ?? text.boss.names[0];
  drawCenteredText(buffer, 1, `${name} [${'#'.repeat(filled).padEnd(width, '.')}]`, 1, tints.red);
}

/** Temps d'étoile restant, et bref message quand on vient de la prendre. */
function drawStarHud(buffer: CellBuffer, starTime: number): void {
  const { announce, gauge } = text.star;
  const { rainbowSpeed, starNoticeSeconds } = display.effects;
  const { seconds } = balance.star;
  const phase = starTime * -rainbowSpeed;
  const bar = '*'.repeat(Math.ceil((starTime / seconds) * 10)).padEnd(10, '.');
  const line = `${gauge} [${bar}] ${String(Math.ceil(starTime)).padStart(2)} s`;
  drawRainbowText(buffer, buffer.columns - line.length - 2, 3, line, phase);
  if (seconds - starTime > starNoticeSeconds) return;
  announce.forEach((content, index) => {
    const column = Math.floor((buffer.columns - content.length) / 2);
    drawRainbowText(buffer, column, Math.floor(buffer.rows * 0.3) + index * 2, content, phase);
  });
}

export function drawCrosshair(buffer: CellBuffer): void {
  drawText(buffer, Math.floor(buffer.columns / 2), Math.floor(buffer.rows / 2), '+');
}

export function drawStats(buffer: CellBuffer, framesPerSecond: number, frameMs: number, drawn: number): void {
  const line = ` ${framesPerSecond.toFixed(0)} FPS  ${frameMs.toFixed(1)} ms  ${drawn} cellules `;
  drawText(buffer, 0, 0, line, 0.9);
}
