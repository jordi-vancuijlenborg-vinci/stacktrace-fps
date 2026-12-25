import { expect, test, type Page } from '@playwright/test';

const readFrame = (page: Page): Promise<string> => page.evaluate(() => window.stacktrace!.readFrame());
const readGame = (page: Page) =>
  page.evaluate(() => {
    const { levelIndex, phase, state } = window.stacktrace!;
    return { levelIndex, phase, ammo: state.ammo, weapon: state.weapon, armor: state.player.armor };
  });

/** Finit le niveau 1 avec un équipement reconnaissable. */
async function finishFirstLevel(page: Page): Promise<void> {
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.weapons = ['consoleLog', 'tryCatch'];
    Object.assign(state, { weapon: 'tryCatch', ammo: 11, isFinished: true });
    state.player.armor = 35;
  });
  await expect.poll(() => readFrame(page)).toContain('Niveau 2 débloqué');
}

test('un niveau débloqué le reste après avoir fermé la page, avec son équipement', async ({ page }) => {
  await finishFirstLevel(page);
  // La page est rechargée dès l'écran de bilan, sans passer au niveau suivant.
  await page.reload();
  await expect.poll(() => readFrame(page)).toContain('reprendre au dernier commit');
  expect(await readFrame(page)).toContain('Niveau 2 : Le monolithe Java 8 (1 ou 2 pour choisir)');
  await page.keyboard.press('Enter');
  expect(await readGame(page)).toEqual({ levelIndex: 1, phase: 'playing', ammo: 11, weapon: 'tryCatch', armor: 35 });
});

test('on peut choisir un niveau débloqué, et seulement ceux-là', async ({ page }) => {
  await finishFirstLevel(page);
  await page.reload();
  await page.keyboard.press('Digit3');
  expect((await readGame(page)).levelIndex).toBe(1);
  await page.keyboard.press('Digit1');
  await expect.poll(() => readFrame(page)).toContain('Niveau 1 : Les microservices');
  await page.keyboard.press('Enter');
  expect(await readGame(page)).toEqual({ levelIndex: 0, phase: 'playing', ammo: 0, weapon: 'consoleLog', armor: 0 });
  // En jeu, les mêmes touches ne changent plus que d'arme.
  await page.keyboard.press('Digit2');
  await page.waitForTimeout(100);
  expect((await readGame(page)).levelIndex).toBe(0);
});

test('la première visite commence au niveau 1, sans proposer de choix', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => readFrame(page)).toContain('cloner le dépôt');
  expect(await readFrame(page)).not.toContain('pour choisir');
  await page.keyboard.press('Digit2');
  expect((await readGame(page)).levelIndex).toBe(0);
});

test('un redémarrage reste au dossier, même après avoir fermé la page', async ({ page }) => {
  await finishFirstLevel(page);
  await page.reload();
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.player.health = 1;
    state.enemies[0]!.position = { x: state.player.position.x + 0.6, y: state.player.position.y };
  });
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('dead');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('playing');
  await page.reload();
  expect(await page.evaluate(() => window.stacktrace!.state.career.crashes)).toBe(1);
});
