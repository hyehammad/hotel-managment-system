import { test, expect } from '@playwright/test';
import { getStagingPrismaClient, closeStagingPrismaClient } from '../fixtures/staging-db';
import { E2ERunTracker, executeSafeCleanup } from '../fixtures/safe-cleanup';
import { loadTestEnv } from './env-helper';

loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 90000 });

test.describe('Workflow 4: Housekeeping and Maintenance Lifecycle', () => {
  const prisma = getStagingPrismaClient();
  const tracker = new E2ERunTracker('WF4-HOUSEKEEPING-MAINT');

  let targetRoomId = 0;
  let targetRoomNumber = '';
  let turnoverTaskId = 0;
  let maintenanceTaskId = 0;
  let postRepairTaskId = 0;
  const issueText = 'E2E Test: Leaking bathroom faucet';

  test.afterAll(async () => {
    console.log(`\n[WF4] Executing safe cleanup for run: ${tracker.runId}...`);
    const summary = await executeSafeCleanup(prisma, tracker);
    console.log(`[WF4] Cleanup summary:`, {
      success: summary.success,
      deleted: summary.recordsDeleted,
      roomsRestored: summary.roomsRestored,
      skipped: summary.roomsSkippedDueToDependencies,
    });
    expect(summary.success).toBe(true);
    await closeStagingPrismaClient();
  });

  test('Step 1: Housekeeper reports maintenance issue on turnover room, blocking cleaning', async ({ page }) => {
    // 1. Find an available room (excluding 103 which has pre-existing bookings) and simulate checkout turnover state
    const availableRoom = await prisma.rooms.findFirst({
      where: { status: 'available', room_id: { not: 103 } },
      orderBy: { room_id: 'asc' },
    });
    expect(availableRoom).not.toBeNull();
    targetRoomId = availableRoom!.room_id;
    targetRoomNumber = availableRoom!.room_number;
    tracker.recordRoomBaseline({ room_id: targetRoomId, room_number: targetRoomNumber, status: 'available', notes: null });

    // Set room to cleaning and create turnover task
    await prisma.rooms.update({
      where: { room_id: targetRoomId },
      data: { status: 'cleaning' },
    });
    const turnoverTask = await prisma.housekeeping_tasks.create({
      data: {
        room_id: targetRoomId,
        status: 'pending',
        notes: 'E2E Guest checkout turnover.',
      },
    });
    turnoverTaskId = turnoverTask.task_id;
    tracker.trackHousekeepingTask(turnoverTaskId);
    console.log(`[WF4] Prepared Room ${targetRoomNumber} (ID: ${targetRoomId}) in 'cleaning' state with task #${turnoverTaskId}`);

    // 2. Login as Housekeeper
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.locator('input[name="username"]').fill(process.env.E2E_HOUSEKEEPER_USER || 'housekeeper');
    await page.locator('input[name="password"]').fill(process.env.E2E_HOUSEKEEPER_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    await page.goto('/staff/dashboard/housekeeping', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // 3. Locate the room row and select 'need_maintenance'
    const row = page.locator('tr', { hasText: `Room ${targetRoomNumber}` }).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    const statusSelect = row.locator('select');
    await statusSelect.selectOption('need_maintenance');

    // 4. Fill inline maintenance issue inside the target room row
    const issueInput = row.locator('input[type="text"]').first();
    await expect(issueInput).toBeVisible({ timeout: 5000 });
    await issueInput.fill(issueText);

    const submitBtn = row.getByRole('button', { name: /Submit Request/i });
    await submitBtn.click();
    await expect(page.getByText(/set to Maintenance Required/i)).toBeVisible({ timeout: 30000 });

    // 5. Verify DB: room is 'maintenance' and maintenance task exists
    const updatedRoom = await prisma.rooms.findUnique({ where: { room_id: targetRoomId } });
    expect(updatedRoom?.status).toBe('maintenance');

    const maintTask = await prisma.housekeeping_tasks.findFirst({
      where: {
        room_id: targetRoomId,
        notes: { startsWith: '[MAINTENANCE]' },
        status: { in: ['pending', 'in_progress'] },
      },
      orderBy: { task_id: 'desc' },
    });
    expect(maintTask).not.toBeNull();
    maintenanceTaskId = maintTask!.task_id;
    tracker.trackHousekeepingTask(maintenanceTaskId);
    console.log(`[WF4] Maintenance task #${maintenanceTaskId} created; Room ${targetRoomNumber} status is 'maintenance'`);

    // 6. Verify room is shown under maintenance-blocked section on Housekeeping page
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/currently under active repair or blocked by maintenance/i).first()).toBeVisible({ timeout: 10000 });
  });

  test('Step 2: Maintenance technician starts and completes repair with post-repair cleaning', async ({ page }) => {
    // 1. Login as Maintenance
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

    // 2. Start Repair on the task
    const row = page.locator('tr', { hasText: `Room ${targetRoomNumber}` }).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    const startBtn = row.getByRole('button', { name: /Start Repair/i });
    if (await startBtn.isVisible()) {
      await startBtn.click();
      await expect(page.getByText(/Repair started for Room/i)).toBeVisible({ timeout: 30000 });
    }

    // Switch to In Progress tab
    const inProgressTab = page.getByRole('button', { name: /In Progress/i }).first();
    await inProgressTab.click();
    await page.waitForTimeout(1000);

    // 3. Complete Repair
    const inProgressRow = page.locator('tr', { hasText: `Room ${targetRoomNumber}` }).first();
    await expect(inProgressRow).toBeVisible({ timeout: 10000 });
    const completeBtn = inProgressRow.getByRole('button', { name: /Mark Repair Completed/i }).first();
    await expect(completeBtn).toBeVisible({ timeout: 10000 });
    await completeBtn.click();

    const notesInput = page.locator('textarea, input[placeholder*="resolution" i]').last();
    if (await notesInput.isVisible()) {
      await notesInput.fill('Replaced faucet washer and tested.');
    }

    const confirmBtn = page.getByRole('button', { name: /Verify & Complete/i }).last();
    await confirmBtn.click();
    await expect(page.getByText(/Repair completed for Room/i)).toBeVisible({ timeout: 30000 });

    // 4. Verify DB: maintenance task is 'done', room is 'cleaning', post-repair cleaning task created
    const doneTask = await prisma.housekeeping_tasks.findUnique({ where: { task_id: maintenanceTaskId } });
    expect(doneTask?.status).toBe('done');

    const roomAfterRepair = await prisma.rooms.findUnique({ where: { room_id: targetRoomId } });
    expect(roomAfterRepair?.status).toBe('cleaning');

    const postRepairTask = await prisma.housekeeping_tasks.findFirst({
      where: {
        room_id: targetRoomId,
        status: { in: ['pending', 'in_progress'] },
        NOT: { notes: { startsWith: '[MAINTENANCE]' } },
      },
      orderBy: { task_id: 'desc' },
    });
    expect(postRepairTask).not.toBeNull();
    postRepairTaskId = postRepairTask!.task_id;
    tracker.trackHousekeepingTask(postRepairTaskId);
    console.log(`[WF4] Repair completed; Room ${targetRoomNumber} transitioned to 'cleaning' with task #${postRepairTaskId}`);
  });

  test('Step 3: Housekeeper completes post-repair cleaning, restoring room to available', async ({ page }) => {
    // 1. Login as Housekeeper
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.locator('input[name="username"]').fill(process.env.E2E_HOUSEKEEPER_USER || 'housekeeper');
    await page.locator('input[name="password"]').fill(process.env.E2E_HOUSEKEEPER_PWD!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    await page.goto('/staff/dashboard/housekeeping', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // 2. Select 'cleaned' in the room's dropdown
    const row = page.locator('tr', { hasText: `Room ${targetRoomNumber}` }).first();
    await expect(row).toBeVisible({ timeout: 10000 });
    await row.locator('select').selectOption('cleaned');
    await expect(row).toBeHidden({ timeout: 30000 });

    // 3. Verify DB: room is 'available' and cleaning task is 'done'
    const finalRoom = await prisma.rooms.findUnique({ where: { room_id: targetRoomId } });
    expect(finalRoom?.status).toBe('available');

    const finalTask = await prisma.housekeeping_tasks.findUnique({ where: { task_id: postRepairTaskId } });
    expect(finalTask?.status).toBe('done');
    console.log(`[WF4] Post-repair cleaning completed; Room ${targetRoomNumber} restored to 'available'`);
  });
});
