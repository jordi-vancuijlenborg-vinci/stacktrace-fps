import { expect, test, type Page } from '@playwright/test';

/** Largeur de la dernière ligne, qui appartient toujours au décor. */
const readColumns = (page: Page) =>
  page.evaluate(() => window.stacktrace!.readFrame().split('\n').at(-1)!.length);

test('la précision change en jeu, sans arrêter la partie, et reste mémorisée', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Enter');
  const before = await readColumns(page);

  await page.keyboard.press('KeyP');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.readFrame())).toContain('maximale');
  const after = await readColumns(page);
  expect(after).toBeGreaterThan(before);
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('playing');

  await page.reload();
  expect(await readColumns(page)).toBe(after);
});
