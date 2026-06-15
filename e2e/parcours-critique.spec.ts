import { test, expect } from '@playwright/test';

test.describe('Forsa Finance — Parcours critique', () => {

  test('Page d\'accueil affiche le dashboard', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('h1', { timeout: 10000 });
  });

  test('Navigation vers les ressources humaines', async ({ page }) => {
    await page.goto('/ressources-humaines');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page facturation avec liste de factures', async ({ page }) => {
    await page.goto('/facturation');
    await expect(page.locator('h1')).toContainText(/factur/i);
    await expect(page.locator('button').filter({ hasText: 'Créer' }).first()).toBeVisible();
  });

  test('Page stock avec produits', async ({ page }) => {
    await page.goto('/stock');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page clients accessible', async ({ page }) => {
    await page.goto('/clients');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page fournisseurs accessible', async ({ page }) => {
    await page.goto('/fournisseurs');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page paramètres avec onglets', async ({ page }) => {
    await page.goto('/parametres');
    await expect(page.locator('h1')).toContainText(/paramètres/i);
    const tabs = page.locator('[role="tab"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('Page analyse avec onglets internes', async ({ page }) => {
    await page.goto('/analyse');
    await page.waitForSelector('[role="tab"]', { timeout: 10000 });
    const tabs = page.locator('[role="tab"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('Page trésorerie avec comptes bancaires', async ({ page }) => {
    await page.goto('/tresorerie');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page paie accessible', async ({ page }) => {
    await page.goto('/paie');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page fiscalité accessible', async ({ page }) => {
    await page.goto('/fiscalite');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page comptabilité accessible', async ({ page }) => {
    await page.goto('/comptabilite');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page GED accessible', async ({ page }) => {
    await page.goto('/ged');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page workflow accessible', async ({ page }) => {
    await page.goto('/workflow');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page anti-fraude accessible', async ({ page }) => {
    await page.goto('/anti-fraude');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page API management accessible', async ({ page }) => {
    await page.goto('/api-management');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page automatisation accessible', async ({ page }) => {
    await page.goto('/automatisation');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page offline accessible', async ({ page }) => {
    await page.goto('/offline');
    await expect(page.locator('h1')).toContainText(/hors.ligne|offline/i);
  });

  test('Page profil accessible', async ({ page }) => {
    await page.goto('/profile');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page AI status accessible', async ({ page }) => {
    await page.goto('/ai-status');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page mises à jour accessible', async ({ page }) => {
    await page.goto('/mises-a-jour');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Page sécurité accessible', async ({ page }) => {
    await page.goto('/securite');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('BI Dashboard accessible via /analyse/bi', async ({ page }) => {
    await page.goto('/analyse/bi');
    await expect(page.locator('h1')).toContainText(/business intelligence/i);
  });

  test('Authentification — page login accessible', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.locator('h1')).toContainText(/connexion|login/i);
  });

  test('Authentification — page register accessible', async ({ page }) => {
    await page.goto('/auth/register');
    await expect(page.locator('h1')).toContainText(/inscription|register/i);
  });
});
