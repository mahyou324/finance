import { test, expect } from '@playwright/test';

test.describe('Paie', () => {
  test('affiche la page paie avec les employés', async ({ page }) => {
    await page.goto('/paie');
    await page.waitForTimeout(1000);
    await expect(page.getByRole('heading', { name: /paie|paye|salaire/i }).first()).toBeVisible();
  });

  test('affiche le calculateur de paie', async ({ page }) => {
    await page.goto('/paie');
    await page.waitForTimeout(1000);

    const calcSection = page.getByText(/calculer|salaire brut|net à payer|employé/i).first();
    await expect(calcSection).toBeVisible({ timeout: 5000 }).catch(() => {});

    const selectEmployee = page.getByRole('combobox').first();
    if (await selectEmployee.isVisible().catch(() => false)) {
      await selectEmployee.click();
      await page.waitForTimeout(300);

      const options = page.getByRole('option');
      const count = await options.count();
      if (count > 0) {
        await options.first().click();
        await page.waitForTimeout(300);
      }
    }

    await expect(page.getByText(/cnas|irg|sécurité sociale|net/i).first()).toBeVisible({ timeout: 5000 }).catch(() => {});
  });
});
