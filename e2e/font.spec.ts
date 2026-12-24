import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1501, height: 843 },
  { width: 1920, height: 1080 },
]) {
  test(`la police pixel reste nette en ${viewport.width} x ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => [...document.fonts].map((font) => [font.family, font.status]))).toEqual([
      ['Monocraft', 'loaded'],
    ]);
    // Attend l'image dessinée avec la police définitive.
    await page.waitForTimeout(150);
    const result = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.interface')!;
      const { left, top } = canvas.getBoundingClientRect();
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      const tones = new Set<number>();
      for (let index = 0; index < data.length; index += 4) {
        if (data[index + 3] !== 0) tones.add(data[index]!);
      }
      return { left, top, tones: tones.size };
    });
    // Trois luminosités de texte et le fond : sans flou, aucune teinte intermédiaire.
    expect(result.tones).toBeLessThanOrEqual(5);
    expect(Number.isInteger(result.left) && Number.isInteger(result.top)).toBe(true);
  });
}
