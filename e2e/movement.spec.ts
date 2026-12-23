import { expect, test, type Page } from '@playwright/test';

const readPosition = (page: Page) =>
  page.evaluate(() => ({ ...window.stacktrace!.state.player.position, angle: window.stacktrace!.state.player.angle }));

test('le jeu démarre, se joue au clavier et se met en pause', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect.poll(() => page.evaluate(() => window.stacktrace?.readFrame())).toContain('petit bug');

  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('playing');

  // KeyW : la touche Z d'un clavier AZERTY, W d'un clavier QWERTY.
  const start = await readPosition(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  const moved = await readPosition(page);
  expect(moved.x).toBeGreaterThan(start.x + 0.8);
  expect(moved.y).toBeCloseTo(start.y, 3);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  expect((await readPosition(page)).angle).toBeGreaterThan(moved.angle + 0.3);

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('paused');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.readFrame())).toContain('reprendre');
  expect(errors).toEqual([]);
});
