import { test, expect } from '@playwright/test';
test('browser fallback, keyboard navigation, panels and bounded rendering', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('desktop connection is unavailable');
  await page.screenshot({ path: `artifacts/phase06-${testInfo.project.name}.png` });
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await expect(page.getByRole('tab')).toHaveCount(2);
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  await expect(page.getByRole('complementary', { name: 'Navigation sidebar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle sidebar' }).click();
  const separator = page.getByRole('separator', { name: 'Resize sidebar' });
  await separator.focus();
  await page.keyboard.press('ArrowRight');
  await expect(separator).toHaveAttribute('aria-valuenow', '210');
  const box = (await separator.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 42, box.y + 80);
  await page.mouse.up();
  await expect(separator).toHaveAttribute('aria-valuenow', '250');
  await page.getByRole('button', { name: 'Application menu' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Application menu' })).toBeFocused();
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  await page.getByRole('button', { name: 'Rendering diagnostic' }).click();
  const viewport = page.getByRole('region', { name: 'Synthetic row viewport' });
  await expect(viewport).toBeVisible();
  expect(await page.getByRole('listitem').count()).toBeLessThan(200);
  await viewport.evaluate((element) => {
    element.scrollTop = 1_000_000;
  });
  await expect(page.getByRole('listitem').first()).not.toContainText('Sample 000001');
  expect(await page.getByRole('listitem').count()).toBeLessThan(200);
  await page.context().setOffline(true);
  await expect(
    page.getByText('Offline · Local work remains available.', { exact: false }),
  ).toBeVisible();
});
