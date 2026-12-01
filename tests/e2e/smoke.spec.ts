import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

test.describe('Staging Smoke Test', () => {
  test('verify staging homepage loads cleanly and renders branding', async ({ page }, testInfo) => {
    // Navigate to staging homepage
    const response = await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    // 1. Verify HTTP response status is successful
    expect(response?.status()).toBe(200);

    // 2. Verify page title
    await expect(page).toHaveTitle(/Grand Horizon/i);

    // 3. Verify Navbar branding is visible
    const brandHeading = page.locator('header').getByText('Grand Horizon', { exact: false }).first();
    await expect(brandHeading).toBeVisible({ timeout: 10000 });

    // 4. Ensure screenshot directory exists
    const screenshotDir = path.join(__dirname, 'screenshots');
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }

    // 5. Capture full-page screenshot specific to project (desktop vs mobile)
    const screenshotFileName = `staging-homepage-${testInfo.project.name}.png`;
    const screenshotPath = path.join(screenshotDir, screenshotFileName);
    await page.screenshot({ path: screenshotPath, fullPage: true });

    // Also update canonical staging-homepage.png if chromium desktop
    if (testInfo.project.name === 'chromium') {
      fs.copyFileSync(screenshotPath, path.join(screenshotDir, 'staging-homepage.png'));
    }

    // Verify screenshot was saved on disk
    expect(fs.existsSync(screenshotPath)).toBe(true);
    const stats = fs.statSync(screenshotPath);
    expect(stats.size).toBeGreaterThan(1000);
  });
});
