import { expect, test, type Page } from '@playwright/test';

/** Garde un seul bug, devant le joueur. */
async function faceEnemy(page: Page, distance: number, health: number): Promise<void> {
  await page.evaluate(
    ([gap, life]) => {
      const { state } = window.stacktrace!;
      const enemy = state.enemies.find((other) => other.kind === 'memoryLeak')!;
      enemy.position = { x: state.player.position.x + gap!, y: state.player.position.y };
      enemy.health = life!;
      state.enemies = [enemy];
    },
    [distance, health],
  );
}

test('on abat un bug avec Espace, puis on les réintroduit avec R', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.keyboard.press('Enter');
  await faceEnemy(page, 2, 25);

  await page.keyboard.down('Space');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.stats.kills)).toBe(1);
  await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.readFrame())).toContain('[corrigé] MemoryLeak');

  await page.keyboard.press('KeyR');
  const restarted = await page.evaluate(() => {
    const { enemies, stats } = window.stacktrace!.state;
    return { enemies: enemies.length, kills: stats.kills };
  });
  expect(restarted.enemies).toBeGreaterThan(5);
  expect(restarted.kills).toBe(0);
  expect(errors).toEqual([]);
});

test('le clic tire quand la souris est capturée', async ({ page }) => {
  await page.goto('/');
  await page.mouse.click(600, 300);
  await page.waitForFunction(() => document.pointerLockElement !== null);
  expect(await page.evaluate(() => window.stacktrace!.state.stats.shots)).toBe(0);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  const shots = await page.evaluate(() => window.stacktrace!.state.stats.shots);
  expect(shots).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.stacktrace!.state.stats.shots)).toBe(shots);
});

test('la mort affiche le crash, puis Entrée relance la partie', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Enter');
  await faceEnemy(page, 0.7, 50);
  await page.evaluate(() => {
    window.stacktrace!.state.player.health = 1;
  });
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('dead');
  await expect
    .poll(() => page.evaluate(() => window.stacktrace!.readFrame()))
    .toContain('Exception in thread "stagiaire" MemoryLeak');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('playing');
  expect(await page.evaluate(() => window.stacktrace!.state.player.health)).toBe(100);
});

test('un soin ramassé remonte la vie affichée', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.enemies = [];
    state.player.health = 50;
    state.pickups = [{ id: 1, kind: 'health', position: { x: state.player.position.x + 1.5, y: state.player.position.y } }];
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.player.health)).toBe(75);
  await page.keyboard.up('KeyW');
  const frame = await page.evaluate(() => window.stacktrace!.readFrame());
  expect(frame).toContain('75 %');
  expect(frame).toContain('[café]');
});
