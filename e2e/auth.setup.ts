import { test as setup } from '@playwright/test';
import { resolve } from 'path';

const authFile = resolve('playwright/.auth/user.json');

setup('register and authenticate', async ({ page }) => {
  // Inject auth data via addInitScript so it's available before app JS runs
  await page.context().addInitScript(() => {
    const hashedPassword = '00000000000000000000000000000000:57201036bee621a7d3074fcf27eda88b2674f8a53510b71e72c9b57ee5ca9d1a';

    localStorage.setItem('forsa_finance_users', JSON.stringify([{
      id: 'e2e-test-user', email: 'admin@test-dz.com',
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
      settings: {
        currency: 'DZD', timezone: 'Africa/Algiers',
        date_format: 'DD/MM/YYYY', language: 'fr',
        fiscal_year_start: '01-01',
        tax_settings: {
          tva_rates: { standard: 19, reduced: 9 },
          irg_settings: { threshold: 30000, brackets: [{ min: 0, max: 30000, rate: 0 }, { min: 30001, max: 120000, rate: 23 }, { min: 120001, max: Infinity, rate: 35 }] },
        },
        payroll_settings: { cnas_rates: { employee: 9, employer: 25 }, cacobatph_rate: 1.5, minimum_wage: 20000, working_hours_per_month: 173.33 },
      },
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }]));

    localStorage.setItem('forsa_device_key', btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))));
    localStorage.setItem('forsa_session', JSON.stringify({
      userId: 'e2e-test-user',
      token: 'e2e-test-token-' + Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }));
  });

  // Navigate to the app to ensure localStorage is captured
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Save state including localStorage
  await page.context().storageState({ path: authFile });
});
