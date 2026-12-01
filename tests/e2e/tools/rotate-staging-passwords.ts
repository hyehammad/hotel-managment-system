import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

function loadTestEnv() {
  const envPath = path.join(__dirname, '..', '..', '.env.test.local');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const val = match[2].trim().replace(/^["']|["']$/g, '');
        process.env[key] = val;
      }
    }
  }
}
loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 60000 });

test.describe('Stage A: Staging Staff Password Rotation via Admin UI', () => {
  test('rotate passwords for Receptionist and Housekeeper via Admin UI', async ({ page }) => {
    const adminPwd = process.env.E2E_ADMIN_PWD;
    if (!adminPwd) throw new Error('E2E_ADMIN_PWD environment variable is required');
    const newReceptionistPwd = process.env.E2E_RECEPTIONIST_PWD;
    const newHousekeeperPwd = process.env.E2E_HOUSEKEEPER_PWD;

    expect(newReceptionistPwd).toBeTruthy();
    expect(newHousekeeperPwd).toBeTruthy();

    // 1. Log in as Admin
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="username"]').fill('admin');
    await page.locator('input[name="password"]').fill(adminPwd);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/),
      page.locator('button[type="submit"]').click(),
    ]);

    // 2. Navigate to Staff & Access Control
    await page.goto('/staff/dashboard/staff', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Staff & Access Control' })).toBeVisible();
    await page.waitForTimeout(1500);

    // Helper to rotate password via UI modal
    async function rotateUser(username: string, newPassword: string) {
      console.log(`[ROTATION] Locating row for @${username}...`);
      const row = page.getByRole('row', { name: new RegExp(`@${username}`, 'i') });
      await expect(row).toBeVisible();

      const resetBtn = row.getByRole('button', { name: /Reset Password/i });
      await expect(resetBtn).toBeVisible();
      await resetBtn.click();

      // Modal inputs
      const newPwdInput = page.locator('input[placeholder="Enter new strong password"]');
      const confirmPwdInput = page.locator('input[placeholder="Re-enter new password"]');
      await expect(newPwdInput).toBeVisible({ timeout: 5000 });

      await newPwdInput.fill(newPassword);
      await confirmPwdInput.fill(newPassword);

      // Verify passwords match indicator
      await expect(page.getByText('• Passwords match')).toHaveClass(/text-emerald-400/);

      // Submit
      const updateBtn = page.locator('button[type="submit"]', { hasText: /Update Password/i });
      await updateBtn.click();

      // Verify modal closes
      await expect(newPwdInput).not.toBeVisible({ timeout: 15000 });
      console.log(`[ROTATION] Reset modal completed and closed for @${username}.`);
      await page.waitForTimeout(1000);
    }

    // Rotate Receptionist
    await rotateUser('receptionist', newReceptionistPwd!);

    // Rotate Housekeeper
    await rotateUser('housekeeper', newHousekeeperPwd!);

    // Sign out Admin cleanly
    await page.goto('/staff/dashboard');
    const signOutBtn = page.locator('button', { hasText: /Sign Out/i });
    if (await signOutBtn.isVisible()) {
      await signOutBtn.click();
      await page.waitForURL(/\/staff\/login/);
    }
    console.log('[ROTATION] Rotations completed and Admin signed out.');
  });

  test('verify Receptionist re-authentication with newly rotated password', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="username"]').fill('receptionist');
    await page.locator('input[name="password"]').fill(process.env.E2E_RECEPTIONIST_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard\/reservations/),
      page.locator('button[type="submit"]').click(),
    ]);
    await expect(page.getByText('Frontdesk Reception', { exact: false }).first()).toBeVisible();
    console.log('[VERIFICATION] Receptionist authenticated successfully with newly rotated password.');
  });

  test('verify Housekeeper re-authentication with newly rotated password', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="username"]').fill('housekeeper');
    await page.locator('input[name="password"]').fill(process.env.E2E_HOUSEKEEPER_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard\/housekeeping/),
      page.locator('button[type="submit"]').click(),
    ]);
    await expect(page.getByText('Housekeeping Staff', { exact: false }).first()).toBeVisible();
    console.log('[VERIFICATION] Housekeeper authenticated successfully with newly rotated password.');
  });
});
