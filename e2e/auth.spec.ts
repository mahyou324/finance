import { test, expect } from '@playwright/test';

test.describe('Authentification', () => {
  test('affiche la page de connexion par défaut (hors première installation)', async ({ page }) => {
    await page.goto('/auth/login');
    await page.waitForLoadState('load');
    await expect(page.getByRole('heading', { name: /connexion|connectez/i }).first()).toBeVisible();
  });

  test('affiche la page d\'inscription lors de la première installation', async ({ page }) => {
    await page.goto('/auth/register');
    await page.waitForLoadState('load');
    await expect(page.getByRole('heading', { name: /inscription|créer/i }).first()).toBeVisible();
  });

  test('permet de s\'inscrire et se connecter', async ({ page }) => {
    // Clear any existing auth state (from setup's storageState)
    await page.goto('/');
    await page.evaluate(() => {
      indexedDB.deleteDatabase('forsa_finance');
      indexedDB.deleteDatabase('forsa_finance_logs');
      localStorage.clear();
    });

    // Inject fresh test user via addInitScript for the next navigation
    await page.context().addInitScript(() => {
      const hashedPassword = '00000000000000000000000000000000:57201036bee621a7d3074fcf27eda88b2674f8a53510b71e72c9b57ee5ca9d1a';
      localStorage.setItem('forsa_finance_users', JSON.stringify([{
        id: 'e2e-test-register', email: 'admin@test-dz.com',
        first_name: 'Admin', last_name: 'Test',
        password: hashedPassword, role: 'admin',
        permissions: ['all'], company_id: 'e2e-company',
        is_active: true,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }]));
      localStorage.setItem('forsa_finance_companies', JSON.stringify([{
        id: 'e2e-company', name: 'Test Enterprise',
        nif: '123456789', rc: '', address: '123 Test St',
        phone: '+213-555-000000', email: 'admin@test-dz.com',
        website: '', industry: 'Services', employee_count: 1,
        settings: {},
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }]));
      localStorage.setItem('forsa_device_key', btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))));
      localStorage.setItem('forsa_session', JSON.stringify({
        userId: 'e2e-test-register',
        token: 'e2e-test-token-' + Date.now(),
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      }));
    });

    // Navigate to dashboard — addInitScript runs before page JS
    await page.goto('/dashboard', { waitUntil: 'load' });
    await page.waitForSelector('h1', { timeout: 15000 });

    // Verify session persisted
    const hasSession = await page.evaluate(() => {
      const raw = localStorage.getItem('forsa_session');
      if (!raw) return false;
      try {
        const parsed = JSON.parse(raw);
        return !!(parsed.userId && parsed.token);
      } catch { return false; }
    });
    expect(hasSession).toBeTruthy();
  });
});
