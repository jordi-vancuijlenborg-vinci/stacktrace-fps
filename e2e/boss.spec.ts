import { expect, test, type Page } from '@playwright/test';

const readFrame = (page: Page): Promise<string> => page.evaluate(() => window.stacktrace!.readFrame());

/** Place le joueur dans l'arène, seul avec le boss déjà réveillé. */
async function startFight(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?niveau=3');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.enemies = state.enemies.filter(({ boss }) => boss !== null);
    state.enemies[0]!.isAwake = true;
    state.player.position = { x: 27.5, y: 14.5 };
    state.player.angle = -Math.PI / 2;
  });
  return errors;
}

test('le boss affiche sa vie et lance des erreurs qui blessent', async ({ page }) => {
  const errors = await startFight(page);
  await expect.poll(() => readFrame(page)).toContain('budget_FINAL_v7(2).xlsx [####################]');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.projectiles.length)).toBeGreaterThan(0);
  await expect
    .poll(() => page.evaluate(() => window.stacktrace!.state.stats.damageTaken), { timeout: 10_000 })
    .toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('le boss change de nom en perdant de la vie, puis libère la sortie', async ({ page }) => {
  const errors = await startFight(page);
  // Des tirs réels, contre un boss immobile et presque arrivé au seuil suivant.
  const weaken = (share: number): Promise<void> =>
    page.evaluate((value) => {
      const { state } = window.stacktrace!;
      const boss = state.enemies.find((enemy) => enemy.boss !== null)!;
      state.enemies = [boss];
      state.projectiles = [];
      state.player.health = 100;
      state.player.position = { x: 27.5, y: 14.5 };
      state.player.angle = -Math.PI / 2;
      boss.boss!.pause = 60;
      boss.position = { x: 27.5, y: 12 };
      boss.health = value;
    }, share);
  await weaken(794);
  await page.keyboard.down('Space');
  await expect.poll(() => readFrame(page)).toContain('Enregistré sous budget_FINAL_v7(3).xlsx');
  await weaken(398);
  await expect.poll(() => readFrame(page)).toContain('Enregistré sous budget_FINAL_v8_DEF.xlsx');
  await weaken(1);
  await expect.poll(() => readFrame(page)).toContain('La sortie est ouverte.');
  await page.keyboard.up('Space');

  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.player.position = { x: 27.5, y: 2 };
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('finished');
  await page.keyboard.up('KeyW');
  await expect.poll(() => readFrame(page)).toContain('Évaluation de fin de stage');
  expect(errors).toEqual([]);
});

test('la sortie reste fermée tant que le budget est ouvert', async ({ page }) => {
  await startFight(page);
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.enemies[0]!.boss!.pause = 60;
    state.player.position = { x: 27.5, y: 2 };
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => readFrame(page)).toContain('budget non clôturé : personne ne sort');
  await page.keyboard.up('KeyW');
  expect(await page.evaluate(() => window.stacktrace!.phase)).toBe('playing');
});
