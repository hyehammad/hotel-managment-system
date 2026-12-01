import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

test.describe.configure({ mode: 'serial', timeout: 45000 });

const ROLES = [
  { username: 'admin', roleName: 'Admin', expectedBadge: 'Administrator', pwd: process.env.E2E_ADMIN_PWD || '' },
  { username: 'manager', roleName: 'Manager', expectedBadge: 'Hotel Manager', pwd: process.env.E2E_MANAGER_PWD || '' },
  { username: 'receptionist', roleName: 'Receptionist', expectedBadge: 'Frontdesk Reception', pwd: process.env.E2E_RECEPTIONIST_PWD || '' },
  { username: 'housekeeper', roleName: 'Housekeeping', expectedBadge: 'Housekeeping Staff', pwd: process.env.E2E_HOUSEKEEPER_PWD || '' },
  { username: 'maintenance', roleName: 'Maintenance', expectedBadge: 'Maintenance Staff', pwd: process.env.E2E_MAINTENANCE_PWD || '' },
];

test.describe('Stage F: Staging Role Authentication & Route Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.context().clearCookies();
  });

  for (const r of ROLES) {
    test(`verify role [${r.roleName}] authentication and navigation layout`, async ({ page }) => {
      // 1. Navigate to login
      const res = await page.goto('/staff/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
      expect(res?.status()).toBe(200);

      // 2. Fill login form
      await page.locator('input[name="username"]').fill(r.username);
      await page.locator('input[name="password"]').fill(r.pwd);

      // 3. Submit login form and wait for redirect
      await Promise.all([
        page.waitForURL(/\/staff\/dashboard/, { timeout: 20000 }),
        page.locator('button[type="submit"]').click(),
      ]);

      expect(page.url()).toContain('/staff/dashboard');

      // 4. Verify role badge in header / sidebar
      const badge = page.getByText(r.expectedBadge, { exact: false }).first();
      await expect(badge).toBeVisible({ timeout: 10000 });

      // 5. Inspect visible sidebar navigation links
      const links = await page.locator('aside nav a').allInnerTexts();
      console.log(`[AUDIT] Role ${r.roleName} visible sidebar links:`, links.map(l => l.trim()));

      // 6. Capture screenshot for audit evidence
      const screenshotDir = path.join(__dirname, 'screenshots', 'roles');
      if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
      }
      const screenshotPath = path.join(screenshotDir, `dashboard-${r.username}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });

      // 7. Verify RBAC route boundary: try navigating to a restricted route
      if (r.username === 'receptionist' || r.username === 'housekeeper' || r.username === 'maintenance') {
        await page.goto('/staff/dashboard/staff', { waitUntil: 'domcontentloaded' });
        const staffHeader = page.getByText('Staff & Access Control');
        await expect(staffHeader).not.toBeVisible();
      }
    });
  }
});
