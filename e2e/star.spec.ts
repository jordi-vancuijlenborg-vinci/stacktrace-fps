import { expect, test, type Page } from '@playwright/test';

/** Lance le niveau 2 avec l'étoile aux pieds du joueur et un bug devant lui. */
async function takeStar(page: Page): Promise<void> {
  await page.goto('/?niveau=2');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { enemies, pickups, player } = window.stacktrace!.state;
    pickups.push({ id: 99, kind: 'star', position: { ...player.position } });
    const enemy = enemies.find((other) => other.kind === 'memoryLeak')!;
    enemy.position = { x: player.position.x + 1.5, y: player.position.y };
  });
}

test('l’étoile rend invincible, fait tirer toute seule et colore l’écran', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await takeStar(page);
  const readFrame = (): Promise<string> => page.evaluate(() => window.stacktrace!.readFrame());
  await expect.poll(readFrame).toContain('Ton ego te rend intouchable.');
  // Aucune touche de tir n'est enfoncée : c'est l'étoile qui corrige le bug.
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.stats.kills), { timeout: 10_000 }).toBeGreaterThan(0);
  await expect.poll(readFrame).toMatch(/ÉTOILE \[\*+\.*\] 1\d s/);
  expect(await readFrame()).toContain('munitions : ton ego');
  // Un grand bug apparaît à côté de l'arme, juste avant la capture.
  await page.evaluate(() => {
    const { enemies, player } = window.stacktrace!.state;
    const tall = enemies.find((other) => other.kind === 'stackOverflow')!;
    tall.position = { x: player.position.x + 1.6, y: player.position.y - 0.9 };
    tall.health = 50_000;
  });
  await page.waitForTimeout(100);
  // L'analyse porte sur l'image finale : toutes les couleurs au bord, du rouge pour le bug au centre.
  const screenshot = (await page.screenshot()).toString('base64');
  const colors = await page.evaluate(async (base64) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${base64}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const hues = new Set<number>();
    let redAtCenter = 0;
    for (let index = 0; index < data.length; index += 4) {
      const [r = 0, g = 0, b = 0] = data.subarray(index, index + 3);
      const [low, high] = [Math.min(r, g, b), Math.max(r, g, b)];
      if (high < 60 || low > high * 0.5) continue;
      const x = ((index / 4) % canvas.width) / canvas.width;
      const y = Math.floor(index / 4 / canvas.width) / canvas.height;
      const isEdge = x < 0.06 || x > 0.94 || y < 0.06 || y > 0.94;
      const range = high - low;
      const turn = high === r ? (g - b) / range : high === g ? 2 + (b - r) / range : 4 + (r - g) / range;
      if (isEdge) hues.add(Math.round((turn + 6) % 6) % 6);
      else if (g === b && r >= g * 3 && Math.abs(x - 0.5) < 0.35) redAtCenter += 1;
    }
    return { hues: hues.size, redAtCenter };
  }, screenshot);
  expect(colors.hues).toBe(6);
  expect(colors.redAtCenter).toBeGreaterThan(2000);
  expect(await page.evaluate(() => window.stacktrace!.state.player.health)).toBe(100);
  expect(errors).toEqual([]);
});

test('l’étoile s’arrête quand le temps est écoulé, et pas pendant une pause', async ({ page }) => {
  await takeStar(page);
  const readTime = (): Promise<number> => page.evaluate(() => window.stacktrace!.state.starTime);
  await expect.poll(readTime).toBeGreaterThan(15);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const paused = await readTime();
  await page.waitForTimeout(600);
  expect(await readTime()).toBe(paused);
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    window.stacktrace!.state.enemies = [];
    window.stacktrace!.state.starTime = 0.4;
  });
  await expect.poll(() => page.evaluate(() => window.stacktrace!.readFrame())).toContain('étoile retirée');
  expect(await readTime()).toBe(0);
});
