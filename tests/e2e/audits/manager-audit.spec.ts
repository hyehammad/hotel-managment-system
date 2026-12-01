import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

test('capture manager dashboard screenshot', async ({ page }) => {
  const managerPwd = process.env.E2E_MANAGER_PWD;
  if (!managerPwd) throw new Error('E2E_MANAGER_PWD environment variable is required');
  await page.context().clearCookies();
  await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
  
  await page.locator('input[name="username"]').fill('manager');
  await page.locator('input[name="password"]').fill(managerPwd);
  
  await Promise.all([
    page.waitForURL(/\/staff\/dashboard/),
    page.locator('button[type="submit"]').click(),
  ]);

  const badge = page.getByText('Hotel Manager', { exact: false }).first();
  await expect(badge).toBeVisible();

  const screenshotDir = path.join(__dirname, 'screenshots', 'roles');
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }
  const screenshotPath = path.join(screenshotDir, 'dashboard-manager.png');
  await page.screenshot({ path: screenshotPath, fullPage: true });

  // Copy directly to artifact dir
  const artifactDir = 'C:/Users/UT/.gemini/antigravity/brain/78f60ccb-367d-4105-a104-10439737c7c2';
  fs.copyFileSync(screenshotPath, path.join(artifactDir, 'dashboard-manager.png'));
});
