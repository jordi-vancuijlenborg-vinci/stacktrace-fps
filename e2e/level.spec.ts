import { expect, test, type Page } from '@playwright/test';

/** Lance la partie sans ennemi, avec le joueur à l'endroit voulu. Un angle nul regarde vers l'est. */
async function startAt(page: Page, x: number, y: number, angle = 0): Promise<void> {
  await page.goto('/');
  await page.keyboard.press('Enter');
  await page.evaluate(
    (place) => {
      const { state } = window.stacktrace!;
      state.enemies = [];
      state.player.position = { x: place.x, y: place.y };
      state.player.angle = place.angle;
    },
    { x, y, angle },
  );
}

const readFrame = (page: Page): Promise<string> => page.evaluate(() => window.stacktrace!.readFrame());
const readX = (page: Page): Promise<number> => page.evaluate(() => window.stacktrace!.state.player.position.x);

test('une porte refuse le passage sans clé, puis se lève', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startAt(page, 14.5, 10.5);
  await page.keyboard.down('KeyW');
  await expect.poll(() => readFrame(page)).toContain('staging : Permission denied (publickey)');
  expect(await readX(page)).toBeLessThan(16);

  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.pickups = [{ id: 1, kind: 'key', lock: 'STAGING', position: { ...state.player.position } }];
  });
  await expect.poll(() => readX(page)).toBeGreaterThan(17);
  await page.keyboard.up('KeyW');
  const frame = await readFrame(page);
  expect(frame).toContain('connecté à staging');
  expect(frame).toContain('CLÉS SSH : staging');
  expect(errors).toEqual([]);
});

test('le mur « ne pas toucher » blesse quand on le touche', async ({ page }) => {
  await startAt(page, 7, 15.5);
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.player.health)).toBeLessThan(100);
  await page.keyboard.up('KeyW');
  await expect.poll(() => readFrame(page)).toContain("C'était écrit dessus.");
});

test('le fusil se ramasse, puis on change d’arme au clavier et à la molette', async ({ page }) => {
  await startAt(page, 11.5, 17);
  await page.evaluate(() => {
    window.stacktrace!.state.player.angle = Math.PI / 2;
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => readFrame(page)).toContain('blocs try : 6');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Digit1');
  await expect.poll(() => readFrame(page)).toContain('console.log()');
  await page.keyboard.press('Digit2');
  await expect.poll(() => readFrame(page)).toContain('try { } catch { }');
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.weapon)).toBe('consoleLog');
});

test('la sortie affiche le bilan, puis Entrée recommence avec les portes fermées', async ({ page }) => {
  await startAt(page, 27.5, 18.5, Math.PI / 2);
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.keys = ['STAGING', 'PROD'];
    state.stats.kills = 7;
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('finished');
  await page.keyboard.up('KeyW');
  await expect.poll(() => readFrame(page)).toContain('Bugs corrigés   7');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  const restarted = await page.evaluate(() => {
    const { phase, state } = window.stacktrace!;
    return { phase, keys: state.keys, isFinished: state.isFinished, enemies: state.enemies.length };
  });
  expect(restarted).toMatchObject({ phase: 'playing', keys: [], isFinished: false });
  expect(restarted.enemies).toBeGreaterThan(5);
});
