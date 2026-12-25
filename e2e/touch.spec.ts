import { devices, expect, test, type Browser, type Page } from '@playwright/test';

const readFrame = (page: Page): Promise<string> => page.evaluate(() => window.stacktrace!.readFrame());
const readPhase = (page: Page): Promise<string> => page.evaluate(() => window.stacktrace!.phase);

async function openOn(browser: Browser, device: string, baseURL: string | undefined): Promise<Page> {
  const { defaultBrowserType: _, ...options } = devices[device]!;
  const context = await browser.newContext({ ...options, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

for (const device of ['Pixel 7', 'iPhone SE', 'iPhone SE landscape', 'iPhone 14', 'iPhone 14 landscape', 'iPad Mini']) {
  test(`sur ${device}, le jeu demande un ordinateur et ne démarre pas`, async ({ browser, baseURL }) => {
    const page = await openOn(browser, device, baseURL);
    for (const line of ['Il faut un clavier et une souris.', 'Reviens depuis un ordinateur.', 'Le bug, lui, t’attendra.']) {
      await expect.poll(() => readFrame(page)).toContain(line);
    }
    expect(await readFrame(page)).not.toContain('Clique ou appuie');
    await expect(page.locator('.sound')).toBeHidden();
    const { width, height } = page.viewportSize()!;
    await page.touchscreen.tap(width / 2, height / 2);
    await page.waitForTimeout(300);
    expect(await readPhase(page)).toBe('start');
    await page.context().close();
  });
}

test('sur une tablette, un vrai clavier suffit pour jouer', async ({ browser, baseURL }) => {
  const page = await openOn(browser, 'iPad Mini', baseURL);
  await expect.poll(() => readFrame(page)).toContain('Il faut un clavier');
  await page.keyboard.press('Enter');
  expect(await readPhase(page)).toBe('playing');
  await expect.poll(() => readFrame(page)).toContain('BUGS OUVERTS');
  await page.context().close();
});
