import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
test.beforeEach(async ({ page }) => {
  await page.goto('/?gallery');
  await expect(page.getByRole('grid', { name: 'Files' })).toBeVisible();
});
test('theme, density, system appearance and reduced motion', async ({ page }) => {
  const appearance = page.getByLabel('Appearance', { exact: true });
  const density = page.getByLabel('Density', { exact: true });
  await appearance.selectOption('dark');
  await density.selectOption('comfortable');
  await page.reload();
  await expect(appearance).toHaveValue('dark');
  await expect(density).toHaveValue('comfortable');
  await expect(page.getByRole('button', { name: 'New folder', exact: true })).toHaveCSS(
    'min-height',
    '34px',
  );
  await appearance.selectOption('system');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect(page.getByRole('button', { name: 'New folder', exact: true })).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
});
test('file keyboard selection, sorting and column resize', async ({ page }) => {
  const grid = page.getByRole('grid', { name: 'Files' });
  await grid.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(grid.locator('[role=row][aria-selected=true]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Size', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Size', exact: true })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  const size = page.getByRole('separator', { name: 'Resize Size column' });
  await size.focus();
  await page.keyboard.press('ArrowRight');
  await expect(size).toHaveAttribute('aria-valuenow', '90');
  await page.getByRole('button', { name: 'Name', exact: true }).focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page.getByRole('columnheader').first()).toContainText('Kind');
});
test('sidebar, inspector, favorites and tabs support keyboard manipulation', async ({ page }) => {
  const sidebar = page.getByRole('separator', { name: 'Resize sidebar', exact: true });
  await sidebar.focus();
  await page.keyboard.press('ArrowRight');
  await expect(sidebar).toHaveAttribute('aria-valuenow', '218');
  const inspector = page.getByRole('separator', { name: 'Resize inspector' });
  await inspector.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(inspector).toHaveAttribute('aria-valuenow', '288');
  await page.getByRole('button', { name: 'New tab', exact: true }).click();
  await expect(page.getByRole('tab')).toHaveCount(3);
  await page.getByRole('tab', { name: 'Home', exact: true }).focus();
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(page.getByRole('tab').nth(1)).toHaveText('Home');
  const downloads = page.getByRole('button', { name: 'Downloads', exact: false }).first();
  await downloads.focus();
  await page.keyboard.press('Alt+ArrowUp');
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menu', { name: 'Favorite actions' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(downloads).toBeFocused();
  await page.getByRole('button', { name: 'Toggle inspector', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Preview and properties' })).toHaveCount(0);
});
test('context menu and dialog restore focus; synthetic folder creation works', async ({ page }) => {
  const main = page.getByRole('tabpanel');
  await main.focus();
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menuitem', { name: 'Open preview' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(main).toBeFocused();
  const trigger = page.getByRole('button', { name: 'New folder', exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Folder name')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByLabel('Folder name').fill('Test folder');
  await page.getByRole('button', { name: 'Create sample folder' }).click();
  await expect(page.getByRole('status')).toContainText('preview only');
  await expect(page.getByRole('grid').getByText('Test folder', { exact: true })).toBeVisible();
});
test('search, filters, gallery comparison, storage and settings', async ({ page }) => {
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Search', exact: true })
    .click();
  await page.getByRole('searchbox').fill('notes');
  await expect(page.getByRole('grid').getByText('Project notes.md')).toBeVisible();
  await expect(page.locator('[data-file-index]')).toHaveCount(1);
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Photography', exact: true })
    .click();
  await page.getByRole('button', { name: 'gallery view', exact: true }).click();
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(page.locator('.gallery-stage img')).toHaveCount(2);
  await page.getByRole('listbox', { name: 'Filmstrip' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Storage', exact: true })
    .click();
  await page.getByRole('button', { name: 'Video 186 GB', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'Largest files in video' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  const toggle = page.getByRole('switch', { name: 'Show hidden files' });
  await toggle.check();
  await expect(toggle).toBeChecked();
});
test('100k item window stays bounded and records comparable measurements', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Additional actions', exact: true }).click();
  await page.getByRole('menuitem', { name: '100,000-item rendering check' }).click();
  const grid = page.getByRole('grid', { name: 'Files' });
  await expect(page.locator('[data-file-index]').first()).toBeVisible();
  expect(await page.locator('[data-file-index]').count()).toBeLessThan(100);
  await grid.focus();
  await page.keyboard.press('End');
  await expect(grid).toHaveAttribute('aria-activedescendant', /file-row-99999$/);
  await expect(page.locator('[id$="file-row-99999"]')).toBeVisible();
  expect(await page.locator('[data-file-index]').count()).toBeLessThan(100);
  const metrics = await page.evaluate(async () => {
    const grid = document.querySelector<HTMLElement>('[aria-label=Files]')!;
    const start = performance.now();
    grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      jumpTwoFramesMs: performance.now() - start,
      mountedCells: document.querySelectorAll('[data-file-index]').length,
      totalDom: document.querySelectorAll('*').length,
      heapBytes: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
        ?.usedJSHeapSize,
    };
  });
  mkdirSync('artifacts/phase071', { recursive: true });
  writeFileSync(
    `artifacts/phase071/after-${info.project.name}.json`,
    JSON.stringify(metrics, null, 2),
  );
});
for (const [width, height] of [
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
]) {
  for (const theme of ['light', 'dark'])
    test(`responsive ${width} ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: width!, height: height! });
      await page.getByLabel('Appearance', { exact: true }).selectOption(theme);
      await page
        .getByLabel('Density', { exact: true })
        .selectOption(theme === 'dark' ? 'comfortable' : 'compact');
      await expect(page.getByRole('grid', { name: 'Files' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const bounds = await page.getByRole('grid', { name: 'Files' }).boundingBox();
      expect(bounds!.width).toBeGreaterThan(200);
      await page.screenshot({
        path: `artifacts/phase071/${info.project.name}-${width}-${theme}.png`,
      });
    });
}
test('workspace screenshot review set', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Appearance', { exact: true }).selectOption('dark');
  const capture = async (name: string) => {
    await page.screenshot({ path: `artifacts/phase071/${info.project.name}-${name}.png` });
  };
  await capture('explorer-details');
  for (const view of ['list', 'grid', 'gallery', 'columns']) {
    await page.getByRole('button', { name: 'All view modes' }).click();
    await page.getByRole('menuitem', { name: new RegExp(`${view} view`, 'i') }).click();
    await capture(`explorer-${view}`);
  }
  for (const workspace of ['Photography', 'Storage', 'Search', 'Settings']) {
    await page
      .getByRole('navigation', { name: 'Workspaces' })
      .getByRole('button', { name: workspace, exact: true })
      .click();
    await capture(workspace.toLowerCase());
  }
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Explorer', exact: true })
    .click();
  await page.getByRole('tabpanel').click({ button: 'right' });
  await capture('context-menu');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'New folder', exact: true }).click();
  await capture('dialog');
  await page.keyboard.press('Escape');
  for (const state of ['empty', 'error']) {
    await page.getByRole('button', { name: 'Additional actions', exact: true }).click();
    await page.getByRole('menuitem', { name: `Preview ${state} state` }).click();
    await capture(state);
  }
});
test('stable desktop visual baseline', async ({ page }) => {
  test.skip(
    process.platform !== 'darwin',
    'Native-host screenshots require independently approved Windows baselines.',
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Appearance', { exact: true }).selectOption('dark');
  await expect(page).toHaveScreenshot('explorer-dark.png', {
    maxDiffPixelRatio: 0.002,
    animations: 'disabled',
  });
});

test('shared controls expose names and selected rows to accessibility', async ({ page }) => {
  const unnamed = await page
    .locator('button:visible')
    .evaluateAll(
      (nodes) =>
        nodes.filter((n) => !n.getAttribute('aria-label') && !n.textContent?.trim()).length,
    );
  expect(unnamed).toBe(0);
  await expect(page.getByRole('grid', { name: 'Files' })).toHaveAttribute(
    'aria-multiselectable',
    'true',
  );
  await page
    .getByRole('navigation', { name: 'Workspaces' })
    .getByRole('button', { name: 'Settings', exact: true })
    .click();
  await page.getByLabel('Appearance', { exact: true }).first().selectOption('dark');
  await expect(page.getByLabel('Appearance', { exact: true }).last()).toHaveValue('dark');
});

test('choice specimens distinguish view selection, removable filters and passive status', async ({
  page,
}, info) => {
  await page.getByRole('button', { name: 'Additional actions', exact: true }).click();
  await page.getByRole('menuitem', { name: /component|interaction/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Interaction specimens' });
  const group = dialog.getByRole('group', { name: 'Sample view mode' });
  const list = group.getByRole('radio', { name: 'List' });
  const grid = group.getByRole('radio', { name: 'Grid' });
  await expect(list).toBeChecked();
  await list.focus();
  await page.keyboard.press('ArrowRight');
  await expect(grid).toBeChecked();
  await expect(group.getByRole('radio', { name: 'Gallery' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Remove filter: Images' }).click();
  await expect(dialog.getByRole('button', { name: 'Add images filter' })).toBeVisible();
  await expect(dialog.getByText('Review required')).toBeVisible();
  mkdirSync('artifacts/phase26', { recursive: true });
  await dialog.screenshot({ path: `artifacts/phase26/choice-controls-${info.project.name}.png` });
});
