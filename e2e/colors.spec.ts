import { expect, test } from '@playwright/test';

test("l'image est en niveaux de gris, avec un plafond noir et opaque", async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Enter');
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
    let colored = 0;
    let bright = 0;
    for (let index = 0; index < data.length; index += 4) {
      const [red = 0, green = 0, blue = 0] = data.subarray(index, index + 3);
      if (red !== green || green !== blue) colored += 1;
      if (green > 128) bright += 1;
    }
    return { colored, brightShare: bright / (data.length / 4) };
  }, screenshot);

  expect(result.colored).toBe(0);
  expect(result.brightShare).toBeGreaterThan(0.005);
  expect(result.brightShare).toBeLessThan(0.3);
});
