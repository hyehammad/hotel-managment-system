import { test, expect } from '@playwright/test';

test.describe('Read-Only Staging Public Route Inspection', () => {
  test('verify /book page renders form inputs and payment selector', async ({ page }) => {
    const res = await page.goto('/book', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBe(200);

    // Verify guest input fields via placeholder
    await expect(page.locator('input[placeholder="Ahmed"]')).toBeVisible();
    await expect(page.locator('input[placeholder="Khan"]')).toBeVisible();
    await expect(page.locator('input[placeholder*="03001234567"]')).toBeVisible();

    // Verify payment arrangement radio inputs
    const payOnArrivalRadio = page.locator('input[value="pay_on_arrival"]');
    const onlineCardRadio = page.locator('input[value="online_card"]');
    await expect(payOnArrivalRadio).toBeVisible();
    await expect(onlineCardRadio).toBeVisible();
  });

  test('verify /lookup page renders booking reference search inputs', async ({ page }) => {
    const res = await page.goto('/lookup', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBe(200);

    // Verify search inputs and lookup button
    await expect(page.locator('input[placeholder*="RES-"]').first()).toBeVisible();
    await expect(page.locator('button', { hasText: /Lookup|Search/i }).first()).toBeVisible();
  });

  test('verify /staff/login page renders staff credential inputs', async ({ page }) => {
    const res = await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBe(200);

    // Verify login inputs
    await expect(page.locator('input[name="username"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });
});
