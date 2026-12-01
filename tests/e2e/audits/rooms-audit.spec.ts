import { test, expect } from '@playwright/test';

test('extract status and room type for 105, 205, 305', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
  await page.locator('input[name="username"]').fill('admin');
  const adminPwd = process.env.E2E_ADMIN_PWD;
  if (!adminPwd) throw new Error('E2E_ADMIN_PWD environment variable is required');
  await page.locator('input[name="password"]').fill(adminPwd);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/staff\/dashboard/);

  await page.goto('/staff/dashboard/rooms', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  for (const num of ['105', '205', '305']) {
    // Find heading or container for room
    const roomHeading = page.getByText(`Room ${num}`, { exact: false }).first();
    const parentContainer = roomHeading.locator('xpath=./ancestor::div[contains(@class, "rounded") or contains(@class, "p-")][1]');
    const cardText = await parentContainer.innerText();
    console.log(`=== ROOM ${num} UI CARD ===\n${cardText.trim()}\n`);
  }
});
