import { expect, test } from '@playwright/test';

test('se juega una ronda completa sin errores', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));

  const shot = (name: string) =>
    page.screenshot({ path: testInfo.outputPath(`${testInfo.project.name}-${name}.jpg`), fullPage: true, quality: 75 });

  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Blackjack' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Repartir/ })).toBeDisabled();

  // Sin scroll horizontal en ningún tamaño.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await shot('1-apuesta');

  await page.getByRole('button', { name: 'Apostar $50', exact: true }).click();
  await page.getByRole('button', { name: 'Apostar $25', exact: true }).click();
  await expect(page.locator('[data-ref="bet"]')).toHaveText('$75');

  await page.getByRole('button', { name: /Repartir/ }).click();
  await expect(page.locator('[data-ref="player-hand"] .card')).toHaveCount(2);
  await expect(page.locator('[data-ref="dealer-hand"] .card')).toHaveCount(2);
  await page.waitForTimeout(1500);
  await shot('2-turno');

  const stand = page.getByRole('button', { name: /Plantarse/ });
  if (await stand.isVisible()) await stand.click();
  await expect(page.getByRole('button', { name: /Repetir/ })).toBeEnabled({ timeout: 10_000 });
  await expect(page.locator('.card.is-facedown')).toHaveCount(0);
  await shot('3-resultado');

  // El saldo sobrevive a una recarga de página.
  const balance = await page.locator('[data-ref="balance"]').textContent();
  await page.reload();
  await expect(page.locator('[data-ref="balance"]')).toHaveText(balance ?? '');

  expect(errors).toEqual([]);
});
