import { test, expect } from '@playwright/test';
import { getStagingPrismaClient, closeStagingPrismaClient } from '../fixtures/staging-db';
import { E2ERunTracker, executeSafeCleanup } from '../fixtures/safe-cleanup';
import { loadTestEnv } from './env-helper';

loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 90000 });

test.describe('Workflow 5: Escalations and Role Permission Boundaries', () => {
  const prisma = getStagingPrismaClient();
  const tracker = new E2ERunTracker('WF5-ESCALATIONS-RBAC');
  const issueTitle = `E2E Test: HVAC Compressor Failure ${Date.now()}`;

  test.afterAll(async () => {
    console.log(`\n[WF5] Executing safe cleanup for run: ${tracker.runId}...`);
    const summary = await executeSafeCleanup(prisma, tracker);
    console.log(`[WF5] Cleanup summary:`, {
      success: summary.success,
      deleted: summary.recordsDeleted,
    });
    expect(summary.success).toBe(true);
    await closeStagingPrismaClient();
  });

  test('Step 1: Maintenance reports serious budget escalation on /staff/dashboard/maintenance', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.locator('input[name="username"]').fill(process.env.E2E_MAINTENANCE_USER || 'maintenance');
    await page.locator('input[name="password"]').fill(process.env.E2E_MAINTENANCE_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    await page.goto('/staff/dashboard/maintenance', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Open Report Serious Issue modal
    const reportBtn = page.getByRole('button', { name: /Report Issue \(Serious \/ Major\)/i });
    await expect(reportBtn).toBeVisible({ timeout: 10000 });
    await reportBtn.click();

    await expect(page.getByText(/Report Serious Problem \/ Budget Escalation/i)).toBeVisible({ timeout: 5000 });

    // Fill modal fields
    const titleInput = page.locator('input[placeholder*="HVAC Compressor Failure" i]');
    await titleInput.fill(issueTitle);

    const costInput = page.locator('input[placeholder*="850" i]');
    if (await costInput.isVisible()) {
      await costInput.fill('45000');
    }

    const descInput = page.locator('textarea').last();
    await descInput.fill('E2E synthetic escalation test for compressor replacement.');

    const submitBtn = page.getByRole('button', { name: /Submit to Manager & Admin/i });
    await submitBtn.click();
    await page.waitForTimeout(2000);

    // Switch to Serious / Escalated tab and verify escalation appears in UI
    const seriousTab = page.getByRole('button', { name: /Serious|Escalated/i }).first();
    if (await seriousTab.isVisible()) {
      await seriousTab.click();
      await page.waitForTimeout(1000);
    }
    await expect(page.getByText(issueTitle)).toBeVisible({ timeout: 10000 });
    console.log(`[WF5] Serious escalation "${issueTitle}" created via Maintenance UI`);
  });

  test('Step 2: Verify role permission boundaries (Receptionist cannot access Maintenance or approve escalations)', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.locator('input[name="username"]').fill(process.env.E2E_RECEPTIONIST_USER || 'receptionist');
    await page.locator('input[name="password"]').fill(process.env.E2E_RECEPTIONIST_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    // Receptionist dashboard should NOT show Serious Issues Approval buttons
    await expect(page.getByRole('button', { name: /^Approve$/i })).toHaveCount(0);

    // Attempting to navigate directly to /staff/dashboard/maintenance should redirect or deny
    await page.goto('/staff/dashboard/maintenance', { waitUntil: 'domcontentloaded' });
    await page.waitForURL((u) => !u.pathname.includes('/staff/dashboard/maintenance'), { timeout: 15000 });
    const url = page.url();
    const hasAccessDenied = await page.getByText(/Access Denied|Unauthorized|Permission/i).isVisible().catch(() => false);
    expect(url.includes('/staff/dashboard/maintenance') === false || hasAccessDenied).toBe(true);
    console.log(`[WF5] RBAC verified: Receptionist blocked from Maintenance & Escalation approval`);
  });

  test('Step 3: Manager approves serious escalation on /staff/dashboard', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.locator('input[name="username"]').fill(process.env.E2E_MANAGER_USER || 'manager');
    await page.locator('input[name="password"]').fill(process.env.E2E_MANAGER_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Locate the escalation card/row and approve it
    const issueCard = page.locator('div, tr').filter({ hasText: issueTitle }).first();
    await expect(issueCard).toBeVisible({ timeout: 30000 });

    const approveBtn = issueCard.getByRole('button', { name: /Approve/i }).first();
    await expect(approveBtn).toBeVisible({ timeout: 5000 });
    await approveBtn.click();
    await page.waitForTimeout(2000);

    console.log(`[WF5] Manager approved serious escalation "${issueTitle}"`);
  });
});
