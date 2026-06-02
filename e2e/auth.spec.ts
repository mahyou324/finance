import { test, expect } from '@playwright/test';

test.describe('Authentification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Clear any existing session
    await page.evaluate(() => localStorage.clear());
  });

  test('affiche la page de connexion par défaut (hors première installation)', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { name: /connexion|Connectez/i })).toBeVisible();
    await expect(page.getByLabel(/email|identifiant/i).first()).toBeVisible();
    await expect(page.getByLabel(/mot de passe/i).first()).toBeVisible();
  });

  test('affiche la page d\'inscription lors de la première installation', async ({ page }) => {
    await page.goto('/auth/register');
    await expect(page.getByRole('heading', { name: /installation|inscription|créer/i })).toBeVisible();
  });

  test('permet de s\'inscrire et se connecter', async ({ page }) => {
    // Register
    await page.goto('/auth/register');
    await page.waitForTimeout(500);

    // Fill registration form — adapt selectors to actual form fields
    const emailInput = page.getByLabel(/email/i).first();
    const passwordInput = page.getByLabel(/mot de passe/i).first();
    const nameInput = page.getByLabel(/nom|entreprise|société/i).first();

    if (await emailInput.isVisible()) {
      await emailInput.fill('admin@test-dz.com');
      if (await passwordInput.isVisible()) {
        await passwordInput.fill('Test1234!');
      }
      if (await nameInput.isVisible()) {
        await nameInput.fill('Test Enterprise');
      }

      // Submit
      const submitBtn = page.getByRole('button', { name: /créer|inscrire|commencer/i }).first();
      if (await submitBtn.isVisible()) {
        await submitBtn.click();
      }
    }

    // Wait for redirect to dashboard
    await page.waitForURL(/\/dashboard/, { timeout: 10000 }).catch(() => {});
    const currentUrl = page.url();
    expect(currentUrl).toContain('dashboard');

    // Verify auth state persisted in localStorage
    const session = await page.evaluate(() => localStorage.getItem('forsa_session'));
    expect(session).toBeTruthy();
  });
});
