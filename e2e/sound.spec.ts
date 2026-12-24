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

for (const viewport of [
  { width: 800, height: 600 },
  { width: 1100, height: 600 },
  { width: 1366, height: 650 },
  { width: 1920, height: 1080 },
]) {
  test(`le réglage du son ne recouvre aucun texte en ${viewport.width} x ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const countCoveredPixels = async (): Promise<number> => {
      await page.waitForTimeout(150);
      return page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('canvas.interface')!;
        const area = canvas.getBoundingClientRect();
        const control = document.querySelector('.sound')!.getBoundingClientRect();
        const { data } = canvas
          .getContext('2d')!
          .getImageData(control.left - area.left, control.top - area.top, control.width, control.height);
        return data.filter((value, index) => index % 4 === 0 && value > 0).length;
      });
    };
    expect(await countCoveredPixels()).toBe(0);

    await page.keyboard.press('Enter');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('paused');
    expect(await countCoveredPixels()).toBe(0);

    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      const { state } = window.stacktrace!;
      // Le bilan le plus long possible.
      Object.assign(state.stats, { shots: 90, tryCatches: 12, docs: 4, outdatedDocs: 3, trapsTouched: 2 });
      state.killer = 'concurrentModification';
    });
    await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('dead');
    expect(await countCoveredPixels()).toBe(0);

    await page.waitForTimeout(700);
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      window.stacktrace!.state.isFinished = true;
    });
    await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('finished');
    expect(await countCoveredPixels()).toBe(0);
  });
}
