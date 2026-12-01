import { test, expect } from '@playwright/test';
import { getStagingPrismaClient, closeStagingPrismaClient } from '../fixtures/staging-db';
import { E2ERunTracker, executeSafeCleanup } from '../fixtures/safe-cleanup';
import { loadTestEnv } from './env-helper';

loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 90000 });

test.describe('Workflow 1: Guest Booking and Approval', () => {
  const prisma = getStagingPrismaClient();
  const tracker = new E2ERunTracker('WF1-BOOKING-APPROVAL');

  let bookingReference = '';
  let createdReservationId = 0;
  let assignedRoomId = 0;
  let assignedRoomNumber = '';
  let syntheticPhone = '';

  test.afterAll(async () => {
    console.log(`\n[WF1] Executing safe cleanup for run: ${tracker.runId}...`);
    const summary = await executeSafeCleanup(prisma, tracker);
    console.log(`[WF1] Cleanup summary:`, {
      success: summary.success,
      deleted: summary.recordsDeleted,
      roomsRestored: summary.roomsRestored,
      skipped: summary.roomsSkippedDueToDependencies,
    });
    expect(summary.success).toBe(true);
    await closeStagingPrismaClient();
  });

  test('Step 1: Submit synthetic guest reservation on /book', async ({ page }) => {
    page.on('console', (msg) => console.log('[PAGE CONSOLE]', msg.type(), msg.text()));
    page.on('pageerror', (err) => console.log('[PAGE ERROR]', err.message));

    // Record baseline for candidate clean rooms (e.g. 104, 105)
    const cleanRoom = await prisma.rooms.findFirst({
      where: {
        room_number: { in: ['104', '105'] },
        status: 'available',
      },
    });
    expect(cleanRoom).toBeTruthy();
    tracker.recordRoomBaseline({
      room_id: cleanRoom!.room_id,
      room_number: cleanRoom!.room_number,
      status: cleanRoom!.status,
      notes: cleanRoom!.notes,
    });

    // 1. Navigate to /book and wait for full hydration
    await page.goto('/book', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    await expect(page).toHaveTitle(/Grand Horizon/i);
    await expect(page.getByText('Reserve Your Stay')).toBeVisible({ timeout: 10000 });

    // 2. Set dates: 12 days in the future to 14 days in the future
    const checkIn = new Date();
    checkIn.setDate(checkIn.getDate() + 12);
    const checkOut = new Date(checkIn);
    checkOut.setDate(checkOut.getDate() + 2);

    const checkInStr = checkIn.toISOString().split('T')[0];
    const checkOutStr = checkOut.toISOString().split('T')[0];

    // Fill dates
    const checkInInput = page.locator('input[type="date"]').first();
    const checkOutInput = page.locator('input[type="date"]').nth(1);
    await checkInInput.fill(checkInStr);
    await checkOutInput.fill(checkOutStr);

    // 3. Fill Guest Information (Strict synthetic format: first_name = ETest, strictly letters only)
    const fnInput = page.locator('input[placeholder="Ahmed"]');
    await fnInput.click();
    await fnInput.fill('ETest');

    const lnInput = page.locator('input[placeholder="Khan"]');
    await lnInput.click();
    await lnInput.fill('ApprovalFlow');

    syntheticPhone = '+92300' + Math.floor(1000000 + Math.random() * 9000000);
    const phoneInput = page.locator('input[type="tel"]');
    await phoneInput.click();
    await phoneInput.fill(syntheticPhone);

    const emailInput = page.locator('input[placeholder="ahmed.khan@example.com"]');
    await emailInput.click();
    await emailInput.fill('etest.approval@example.com');

    const reqInput = page.locator('textarea[placeholder*="Quiet room preferred"]');
    await reqInput.click();
    await reqInput.fill('Automated E2E Workflow 1 Test Booking');

    // 4. Ensure Pay on Arrival is selected
    const payOnArrivalRadio = page.locator('input[value="pay_on_arrival"]');
    await payOnArrivalRadio.check();
    await expect(payOnArrivalRadio).toBeChecked();

    // Log input values
    const fnVal = await page.locator('input[placeholder="Ahmed"]').inputValue();
    const lnVal = await page.locator('input[placeholder="Khan"]').inputValue();
    const phVal = await page.locator('input[type="tel"]').inputValue();
    console.log(`[WF1 FORM DEBUG] firstName=${fnVal}, lastName=${lnVal}, phone=${phVal}`);

    // 5. Submit Reservation
    const submitBtn = page.getByRole('button', { name: /Confirm & Request Reservation/i });
    await expect(submitBtn).toBeVisible();
    await submitBtn.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/before-submit.png', fullPage: true });
    await submitBtn.click();

    // Wait for server action to respond
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'test-results/after-submit.png', fullPage: true });

    // Debug: check for error messages
    const errorAlert = page.locator('.text-red-400, .text-rose-400, .bg-red-500\\/10, .bg-rose-500\\/10');
    if (await errorAlert.count() > 0) {
      const errorText = await errorAlert.first().innerText();
      console.log(`[WF1] ERROR from server action: ${errorText}`);
    }

    // 6. Verify Confirmation Screen
    await expect(page.getByText('Reservation Submitted', { exact: false })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('Thank You, ETest!', { exact: false })).toBeVisible();

    // Extract Booking Reference Code (e.g. RES-0012)
    const refLocator = page.locator('span.font-mono.tracking-wider').first();
    await expect(refLocator).toBeVisible();
    bookingReference = (await refLocator.innerText()).trim();
    console.log(`[WF1] Extracted Booking Reference: ${bookingReference}`);
    expect(bookingReference).toMatch(/^RES-\d{4,}$/);

    createdReservationId = parseInt(bookingReference.replace('RES-', ''), 10);
    expect(createdReservationId).toBeGreaterThan(0);
    tracker.trackReservation(createdReservationId);
  });

  test('Step 2: Verify database state for newly submitted reservation', async () => {
    expect(createdReservationId).toBeGreaterThan(0);

    const res = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
      include: {
        guests: true,
        invoices: true,
        reservation_rooms: { include: { rooms: true } },
      },
    });

    expect(res).toBeTruthy();
    expect(res!.status).toBe('pending');
    expect(res!.source).toBe('online');
    expect(res!.created_by).toBeNull();

    // Verify Guest
    expect(res!.guests.first_name).toBe('ETest');
    expect(res!.guests.last_name).toBe('ApprovalFlow');
    tracker.trackGuest(res!.guest_id);

    // Verify Reservation Room
    expect(res!.reservation_rooms.length).toBe(1);
    const rr = res!.reservation_rooms[0];
    assignedRoomId = rr.room_id;
    assignedRoomNumber = rr.rooms.room_number;
    tracker.trackReservationRoom(rr.reservation_room_id);
    tracker.recordRoomBaseline({
      room_id: rr.rooms.room_id,
      room_number: rr.rooms.room_number,
      status: rr.rooms.status,
      notes: rr.rooms.notes,
    });
    console.log(`[WF1] Assigned room: ${assignedRoomNumber} (ID: ${assignedRoomId})`);

    // Verify Invoice
    expect(res!.invoices).toBeTruthy();
    expect(res!.invoices!.status).toBe('issued');
    expect(Number(res!.invoices!.total_amount)).toBeGreaterThan(0);
    tracker.trackInvoice(res!.invoices!.invoice_id);
  });

  test('Step 3: Staff approval via Receptionist Dashboard', async ({ page }) => {
    const receptionistPwd = process.env.E2E_RECEPTIONIST_PWD;
    expect(receptionistPwd).toBeTruthy();

    // 1. Staff Login as Receptionist
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[name="username"]').fill('receptionist');
    await page.locator('input[name="password"]').fill(receptionistPwd!);
    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/),
      page.locator('button[type="submit"]').click(),
    ]);

    // 2. Navigate to Reservations
    await page.goto('/staff/dashboard/reservations', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // 3. Search for reservation by booking reference
    const searchInput = page.locator('input[placeholder*="Search by reference"]').first();
    await expect(searchInput).toBeVisible({ timeout: 15000 });
    await searchInput.fill(bookingReference);
    await page.waitForTimeout(1000);

    // 4. Locate table row and click Confirm
    const row = page.getByRole('row', { name: new RegExp(bookingReference, 'i') });
    await expect(row).toBeVisible({ timeout: 10000 });
    await expect(row.getByText('pending', { exact: false })).toBeVisible();

    const confirmBtn = row.getByRole('button', { name: 'Confirm', exact: true });
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    // 5. Verify success alert/toast
    await expect(page.getByText(/Reservation confirmed successfully/i)).toBeVisible({ timeout: 10000 });
  });

  test('Step 4: Verify database status transitioned to confirmed', async () => {
    const res = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
    });

    expect(res).toBeTruthy();
    expect(res!.status).toBe('confirmed');
    console.log(`[WF1] Database confirmed: Reservation ${bookingReference} status = ${res!.status}`);
  });
});
