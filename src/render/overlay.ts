import type { Precision } from '../config/display';
import type { GameState } from '../game/simulation';
import { text } from '../text/fr';
import {
  clearArea,
  drawCenteredText,
  drawText,
  tints,
  type CellBuffer,
  type Tint,
} from './cellBuffer';
import type { LogLine } from './effects';
import { pixelFontHeight, rasterizeText } from './pixelFont';

/** Écrit un titre en gros caractères, un pixel de police valant deux colonnes. */
function drawBigTitle(buffer: CellBuffer, row: number, content: string, tint: Tint = tints.gray): void {
  const lines = rasterizeText(content);
  const width = (lines[0]?.length ?? 0) * 2;
  if (width + 4 > buffer.columns) {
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

export function drawStartOverlay(buffer: CellBuffer, precision: Precision, time: number): void {
  const { controls, pitch, prompt } = text.start;
  let row = openPanel(buffer, 84, pixelFontHeight + pitch.length + controls.length + 13);
  drawBigTitle(buffer, row, text.title);
  row += pixelFontHeight + 2;
  for (const line of pitch) drawCenteredText(buffer, row++, line, 0.65);
  drawPrompt(buffer, row + 2, prompt, time);
  drawBlock(buffer, row + 5, controls, 0.5);
  drawCenteredText(buffer, row + 6 + controls.length, describePrecision(precision), 0.5);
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

export function drawDeathOverlay(buffer: CellBuffer, state: GameState, time: number): void {
  if (state.killer === null) return;
  const { prompt, stats, title, trace } = text.death;
  const { hits, kills, shots } = state.stats;
  const lines = trace(text.enemies[state.killer]);
  let row = openPanel(buffer, 90, pixelFontHeight + lines.length + 12);
  drawBigTitle(buffer, row, title, tints.red);
  row += pixelFontHeight + 2;
  drawBlock(buffer, row, lines, 0.75);
  row += lines.length + 1;
  drawCenteredText(buffer, row, stats(kills, shots, Math.round((hits / Math.max(1, shots)) * 100)), 0.5);
  drawPrompt(buffer, row + 3, prompt, time);
}

export function drawHud(buffer: CellBuffer, state: GameState, log: readonly LogLine[]): void {
  const row = buffer.rows - 2;
  const { health } = state.player;
  const isLow = health <= 30;
  const bar = '#'.repeat(Math.ceil(health / 10)).padEnd(10, '.');
  drawText(buffer, 2, row, `${text.hud.health} [${bar}] ${health} %`, 1, isLow ? tints.red : tints.gray);

  const right = (content: string): number => buffer.columns - content.length - 2;
  // Sur un petit écran, la place revient à la vie du joueur.
  if (buffer.columns >= 100) {
    drawText(buffer, right(text.hud.weapon), row - 1, text.hud.weapon);
    drawText(buffer, right(text.hud.ammo), row, text.hud.ammo, 0.5);
  }
  const bugs = text.hud.bugs(state.enemies.length);
  drawText(buffer, right(bugs), 1, bugs, 0.9, state.enemies.length > 0 ? tints.red : tints.gray);
  log.forEach((line, index) => {
    const brightness = Math.min(0.9, 4.5 - line.age);
    drawText(buffer, 2, 2 + index, line.content, brightness, line.isDanger ? tints.red : tints.gray);
  });
  if (state.enemies.length === 0 && state.stats.kills > 0) {
    text.cleared.forEach((line, index) => {
      drawCenteredText(buffer, Math.floor(buffer.rows * 0.22) + index * 2, line, index === 0 ? 1 : 0.6);
    });
  }
}

export function drawCrosshair(buffer: CellBuffer): void {
  drawText(buffer, Math.floor(buffer.columns / 2), Math.floor(buffer.rows / 2), '+');
}

export function drawStats(buffer: CellBuffer, framesPerSecond: number, frameMs: number, drawn: number): void {
  const line = ` ${framesPerSecond.toFixed(0)} FPS  ${frameMs.toFixed(1)} ms  ${drawn} cellules `;
  drawText(buffer, 0, 0, line, 0.9);
}
