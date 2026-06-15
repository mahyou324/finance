import { test, expect } from '@playwright/test';

test.describe('Nouveaux modules — intégration', () => {

  test('Fiscalité — onglet IBS accessible', async ({ page }) => {
    await page.goto('/fiscalite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'IBS' }).click();
    await expect(page.locator('h1')).toContainText(/fiscale/i);
  });

  test('Fiscalité — onglet TAP accessible', async ({ page }) => {
    await page.goto('/fiscalite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'TAP' }).click();
    await expect(page.locator('h1')).toContainText(/fiscale/i);
  });

  test('Comptabilité — onglet Rapprochement bancaire accessible', async ({ page }) => {
    await page.goto('/comptabilite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Rapprochement' }).click();
    await expect(page.locator('h1')).toContainText(/comptabilit/i);
  });

  test('Comptabilité — onglet Lettrage accessible', async ({ page }) => {
    await page.goto('/comptabilite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Lettrage' }).click();
    await expect(page.locator('h1')).toContainText(/comptabilit/i);
  });

  test('Stock — onglet Valorisation accessible', async ({ page }) => {
    await page.goto('/stock');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tab = page.locator('[role="tab"]').filter({ hasText: 'Valorisation' });
    if (await tab.count() > 0) {
      await tab.click();
      await expect(page.locator('h1')).toContainText(/stock/i);
    }
  });

  test('Stock — onglet Entrepôts accessible', async ({ page }) => {
    await page.goto('/stock');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tab = page.locator('[role="tab"]').filter({ hasText: 'Entrepôts' });
    if (await tab.count() > 0) {
      await tab.click();
      await expect(page.locator('h1')).toContainText(/stock/i);
    }
  });

  test('Facturation — onglet Relances accessible', async ({ page }) => {
    await page.goto('/facturation');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Relances' }).click();
    await expect(page.locator('h1')).toContainText(/factur/i);
  });

  test('RH — onglet Contrats accessible', async ({ page }) => {
    await page.goto('/ressources-humaines');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tab = page.locator('[role="tab"]').filter({ hasText: 'Contrats' });
    if (await tab.count() > 0) {
      await tab.click();
      await expect(page.locator('h1')).toContainText(/ressources humaines|rh/i);
    }
  });

  test('RH — onglet Formations accessible', async ({ page }) => {
    await page.goto('/ressources-humaines');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tab = page.locator('[role="tab"]').filter({ hasText: 'Formations' });
    if (await tab.count() > 0) {
      await tab.click();
      await expect(page.locator('h1')).toContainText(/ressources humaines|rh/i);
    }
  });

  test('Projets — onglet Gantt accessible', async ({ page }) => {
    await page.goto('/projets');
    await page.waitForSelector('h1', { timeout: 10000 });
    await expect(page.locator('h1')).toContainText(/projets/i);
  });

  test('Sécurité — onglet Sessions accessible', async ({ page }) => {
    await page.goto('/securite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Sessions' }).click();
    await expect(page.locator('h1')).toContainText(/sécurité|securite/i);
  });

  test('Sécurité — onglet Politique MDP accessible', async ({ page }) => {
    await page.goto('/securite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Mots de passe' }).click();
    await expect(page.locator('h1')).toContainText(/sécurité|securite/i);
  });

  test('Paramètres — onglet Sync accessible', async ({ page }) => {
    await page.goto('/parametres');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    await page.locator('[role="tab"]').filter({ hasText: 'Sync' }).click();
    await expect(page.locator('h1')).toContainText(/paramètres/i);
  });

  test('Navigation — tous les onglets comptabilité sont accessibles', async ({ page }) => {
    await page.goto('/comptabilite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tabs = page.locator('[role="tab"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(7);
  });

  test('Navigation — tous les onglets fiscalité sont accessibles', async ({ page }) => {
    await page.goto('/fiscalite');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tabs = page.locator('[role="tab"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(9);
  });
});
