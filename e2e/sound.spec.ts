import { expect, test } from '@playwright/test';

test('le haut-parleur coupe le son, puis rend le même volume', async ({ page }) => {
  await page.goto('/');
  const slider = page.getByRole('slider', { name: 'Volume' });
  await expect(slider).toHaveValue('80');

  await page.getByRole('button', { name: 'Couper le son' }).click();
  await expect(slider).toHaveValue('0');
  await expect(page.locator('.sound .slash')).toBeVisible();
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('start');

  await page.reload();
  await expect(slider).toHaveValue('0');
  await page.getByRole('button', { name: 'Remettre le son' }).click();
  await expect(slider).toHaveValue('80');
  await expect(page.locator('.sound .slash')).toBeHidden();
});

test('le curseur règle le volume à la souris, sans empêcher de lancer la partie', async ({ page }) => {
  await page.goto('/');
  const slider = page.getByRole('slider', { name: 'Volume' });
  const box = (await slider.boundingBox())!;
  const middle = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.8, middle);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, middle, { steps: 5 });
  await page.mouse.up();
  const volume = Number(await slider.inputValue());
  expect(volume).toBeGreaterThan(24);
  expect(volume).toBeLessThan(36);

  // Glisser à zéro coupe le son. Le réactiver rend le volume d'avant ce geste.
  await page.mouse.move(box.x + box.width * 0.3, middle);
  await page.mouse.down();
  await page.mouse.move(box.x - 20, middle, { steps: 8 });
  await page.mouse.up();
  await expect(slider).toHaveValue('0');
  await page.getByRole('button', { name: 'Remettre le son' }).click();
  await expect(slider).toHaveValue(String(volume));

  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('playing');
  await expect(slider).toBeHidden();
  await page.keyboard.press('m');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.readFrame())).toContain('Son coupé');
});

test('le curseur répond aux flèches du clavier', async ({ page }) => {
  await page.goto('/');
  const slider = page.getByRole('slider', { name: 'Volume' });
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveValue('79');
});
