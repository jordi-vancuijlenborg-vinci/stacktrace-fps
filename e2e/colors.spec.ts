import { expect, test } from '@playwright/test';

test("l'image est noire et grise, et seuls les bugs sont rouges", async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Enter');
  // Place un bug devant le joueur, qui le voit de près.
  await page.evaluate(() => {
    const { enemies, player } = window.stacktrace!.state;
    const enemy = enemies.find((other) => other.kind === 'stackOverflow')!;
    enemy.position = { x: player.position.x + 2, y: player.position.y };
    enemy.attackCooldown = 60;
  });
  await page.waitForTimeout(100);
  const screenshot = (await page.screenshot()).toString('base64');
  // L'analyse porte sur l'image finale : c'est elle que voit le joueur.
  const result = await page.evaluate(async (base64) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${base64}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let otherColors = 0;
    let red = 0;
    let bright = 0;
    for (let index = 0; index < data.length; index += 4) {
      const [r = 0, g = 0, b = 0] = data.subarray(index, index + 3);
      const isGray = r === g && g === b;
      // Rapport exact de 3 pour le rouge le plus sombre, (3, 1, 1), à cause de l'arrondi.
      const isRed = g === b && r > g && r >= g * 3;
      if (isRed) red += 1;
      else if (!isGray) otherColors += 1;
      if (g > 128) bright += 1;
    }
    return { otherColors, redShare: red / (data.length / 4), brightShare: bright / (data.length / 4) };
  }, screenshot);

  expect(result.otherColors).toBe(0);
  expect(result.redShare).toBeGreaterThan(0.01);
  expect(result.redShare).toBeLessThan(0.3);
  expect(result.brightShare).toBeGreaterThan(0.005);
  expect(result.brightShare).toBeLessThan(0.3);
});
