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

test('la sortie affiche le bilan, puis Entrée mène au niveau 2 avec le même équipement', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startAt(page, 27.5, 18.5, Math.PI / 2);
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    state.keys = ['STAGING', 'PROD'];
    state.weapons = ['consoleLog', 'tryCatch'];
    state.ammo = 9;
    state.stats.kills = 7;
  });
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('finished');
  await page.keyboard.up('KeyW');
  const report = await readFrame(page);
  expect(report).toContain('Bugs corrigés   7');
  expect(report).toContain('le monolithe Java 8');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect.poll(() => readFrame(page)).toContain('Niveau 2 : Le monolithe Java 8');
  const next = await page.evaluate(() => {
    const { levelIndex, phase, state } = window.stacktrace!;
    return { levelIndex, phase, keys: state.keys, ammo: state.ammo, enemies: state.enemies.length };
  });
  expect(next).toMatchObject({ levelIndex: 1, phase: 'playing', keys: [], ammo: 9 });
  expect(next.enemies).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('mourir au niveau 2 ramène au début du niveau 2, portes fermées', async ({ page }) => {
  await page.goto('/?niveau=2');
  await page.keyboard.press('Enter');
  const doors = await page.evaluate(() => {
    const { state } = window.stacktrace!;
    const { cells, locks } = state.level.grid;
    for (const cell of locks.keys()) cells[cell] = 0;
    state.player.health = 1;
    const [enemy] = state.enemies;
    enemy!.position = { x: state.player.position.x + 0.6, y: state.player.position.y };
    return locks.size;
  });
  expect(doors).toBe(3);
  await expect.poll(() => page.evaluate(() => window.stacktrace!.phase)).toBe('dead');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  const restarted = await page.evaluate(() => {
    const { levelIndex, phase, state } = window.stacktrace!;
    const { cells, locks } = state.level.grid;
    const openDoors = [...locks.keys()].filter((cell) => cells[cell] === 0).length;
    return { levelIndex, phase, openDoors, health: state.player.health };
  });
  expect(restarted).toMatchObject({ levelIndex: 1, phase: 'playing', openDoors: 0 });
  expect(restarted.health).toBeGreaterThan(50);
});

test('la sortie du dernier niveau affiche l’évaluation de stage, puis ramène au premier', async ({ page }) => {
  await page.goto('/?niveau=3');
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const { state } = window.stacktrace!;
    Object.assign(state.stats, { kills: 7, trapsTouched: 4 });
    state.isFinished = true;
  });
  await expect.poll(() => readFrame(page)).toContain('Évaluation de fin de stage');
  const evaluation = await readFrame(page);
  expect(evaluation).toContain('Bugs corrigés   7');
  expect(evaluation).toContain('Ne lit pas les panneaux');
  expect(evaluation).toContain('tu viens de supprimer le budget');
  await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.levelIndex)).toBe(0);
  expect(await page.evaluate(() => window.stacktrace!.state.weapons)).toEqual(['consoleLog']);
});

test('git revert vide la pièce, une seule fois', async ({ page }) => {
  await page.goto('/?niveau=2');
  await page.keyboard.press('Enter');
  const before = await page.evaluate(() => {
    const { state } = window.stacktrace!;
    // Sans attaque, la partie ne peut pas se terminer avant la fin du test.
    for (const enemy of state.enemies) enemy.attackCooldown = 60;
    state.pickups.push({ id: 99, kind: 'gitRevert', position: { ...state.player.position } });
    return state.enemies.length;
  });
  await expect.poll(() => readFrame(page)).toContain('git revert récupéré');
  await page.keyboard.press('Digit3');
  await expect.poll(() => readFrame(page)).toContain('git revert HEAD');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.stacktrace!.state.weapon), { timeout: 8000 }).toBe('consoleLog');
  const after = await page.evaluate(() => {
    const { enemies, stats, weapons } = window.stacktrace!.state;
    return { enemies: enemies.length, reverted: stats.reverted, weapons };
  });
  expect(after.reverted).toBe(5);
  expect(after.enemies).toBe(before - 5);
  expect(after.weapons).toEqual(['consoleLog']);
});
