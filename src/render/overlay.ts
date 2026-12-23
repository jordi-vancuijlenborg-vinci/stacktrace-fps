import type { Precision } from '../config/display';
import { text } from '../text/fr';
import {
  clearArea,
  drawCenteredText,
  drawText,
  type CellBuffer,
} from './cellBuffer';
import { pixelFontHeight, rasterizeText } from './pixelFont';

/** Écrit un titre en gros caractères, un pixel de police valant deux colonnes. */
function drawBigTitle(buffer: CellBuffer, row: number, content: string): void {
  const lines = rasterizeText(content);
  const width = (lines[0]?.length ?? 0) * 2;
  if (width + 4 > buffer.columns) {
    drawCenteredText(buffer, row + 2, content);
    return;
  }
  lines.forEach((line, index) => {
    const pixels = [...line].map((pixel) => (pixel === '1' ? '##' : '  ')).join('');
    drawCenteredText(buffer, row + index, pixels);
  });
}

function drawPrompt(buffer: CellBuffer, row: number, content: string, time: number): void {
  drawCenteredText(buffer, row, `> ${content}${Math.floor(time * 2) % 2 === 0 ? ' _' : '  '}`);
}

function describePrecision(precision: Precision): string {
  return `${text.precision.label} : ${text.precision.names[precision]}`;
}

/** Message bref en bas de l'écran, après un changement de précision en pleine partie. */
export function drawPrecisionNotice(buffer: CellBuffer, precision: Precision): void {
  const row = buffer.rows - 4;
  const line = describePrecision(precision);
  const width = line.length + 4;
  clearArea(buffer, Math.floor((buffer.columns - width) / 2), row - 1, width, 3);
  drawCenteredText(buffer, row, line);
}

export function drawStartOverlay(buffer: CellBuffer, precision: Precision, time: number): void {
  const { controls, pitch, prompt } = text.start;
  const controlsWidth = Math.max(...controls.map((line) => line.length));
  const width = Math.min(buffer.columns, 84);
  const height = pixelFontHeight + pitch.length + controls.length + 13;
  const top = Math.max(0, Math.floor((buffer.rows - height) / 2));
  clearArea(buffer, Math.floor((buffer.columns - width) / 2), top, width, height);

  let row = top + 2;
  drawBigTitle(buffer, row, text.title);
  row += pixelFontHeight + 2;
  for (const line of pitch) drawCenteredText(buffer, row++, line, 0.65);
  row += 2;
  drawPrompt(buffer, row, prompt, time);
  row += 3;
  const left = Math.floor((buffer.columns - controlsWidth) / 2);
  for (const line of controls) drawText(buffer, left, row++, line, 0.5);
  drawCenteredText(buffer, row + 1, describePrecision(precision), 0.5);
}

export function drawPauseOverlay(buffer: CellBuffer, precision: Precision, time: number): void {
  const { lines, prompt, title } = text.pause;
  const width = Math.min(buffer.columns, 70);
  const height = pixelFontHeight + lines.length + 11;
  const top = Math.max(0, Math.floor((buffer.rows - height) / 2));
  clearArea(buffer, Math.floor((buffer.columns - width) / 2), top, width, height);

  let row = top + 2;
  drawBigTitle(buffer, row, title);
  row += pixelFontHeight + 1;
  for (const line of lines) drawCenteredText(buffer, row++, line, 0.65);
  drawPrompt(buffer, row + 1, prompt, time);
  drawCenteredText(buffer, row + 4, `${describePrecision(precision)} (${text.precision.key})`, 0.5);
}

export function drawCrosshair(buffer: CellBuffer): void {
  drawText(buffer, Math.floor(buffer.columns / 2), Math.floor(buffer.rows / 2), '+');
}

export function drawStats(buffer: CellBuffer, framesPerSecond: number, frameMs: number, drawn: number): void {
  const line = ` ${framesPerSecond.toFixed(0)} FPS  ${frameMs.toFixed(1)} ms  ${drawn} cellules `;
  drawText(buffer, 0, 0, line, 0.9);
}
