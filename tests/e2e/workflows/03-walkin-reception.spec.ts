import { test, expect } from '@playwright/test';
import { getStagingPrismaClient, closeStagingPrismaClient } from '../fixtures/staging-db';
import { E2ERunTracker, executeSafeCleanup } from '../fixtures/safe-cleanup';
import { loadTestEnv } from './env-helper';

loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 90000 });

test.describe('Workflow 3: Walk-In and Reception Lifecycle', () => {
  const prisma = getStagingPrismaClient();
  const tracker = new E2ERunTracker('WF3-WALKIN-RECEPTION');

  let bookingReference = '';
  let createdReservationId = 0;
  let assignedRoomId = 0;
  let assignedRoomNumber = '';
  let syntheticPhone = '';

  test.afterAll(async () => {
    console.log(`\n[WF3] Executing safe cleanup for run: ${tracker.runId}...`);
    const summary = await executeSafeCleanup(prisma, tracker);
    console.log(`[WF3] Cleanup summary:`, {
      success: summary.success,
      deleted: summary.recordsDeleted,
      roomsRestored: summary.roomsRestored,
      skipped: summary.roomsSkippedDueToDependencies,
    });
    expect(summary.success).toBe(true);
    await closeStagingPrismaClient();
  });

  test('Step 1: Receptionist creates walk-in booking with direct check-in and cash payment', async ({ page }) => {
    test.setTimeout(120000);
    // 1. Staff login as Receptionist
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const userInput = page.locator('input[name="username"]');
    await userInput.click();
    await userInput.fill(process.env.E2E_RECEPTIONIST_USER || 'receptionist');

    const pwdInput = page.locator('input[name="password"]');
    await pwdInput.click();
    await pwdInput.fill(process.env.E2E_RECEPTIONIST_PWD!);

    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    // 2. Navigate to reservations view
    await page.goto('/staff/dashboard/reservations', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // 3. Open Walk-In Booking modal
    const walkInBtn = page.getByRole('button', { name: /New Walk-In Booking/i });
    await expect(walkInBtn).toBeVisible({ timeout: 10000 });
    await walkInBtn.click();

    await expect(page.getByText('New Walk-In Reservation')).toBeVisible({ timeout: 5000 });

    // 4. Fill synthetic guest details (alphabetic names only per validation rules)
    syntheticPhone = `+92300${Math.floor(1000000 + Math.random() * 9000000)}`;
    console.log(`[WF3] Generated synthetic phone: ${syntheticPhone}`);

    const firstNameInput = page.locator('input[placeholder="Guest First Name"]');
    await firstNameInput.click();
    await firstNameInput.fill('ETest');

    const lastNameInput = page.locator('input[placeholder="Guest Last Name"]');
    await lastNameInput.click();
    await lastNameInput.fill('WalkInGuest');

    const phoneInput = page.locator('input[placeholder*="03001234567"]');
    await phoneInput.click();
    await phoneInput.fill(syntheticPhone);

    const emailInput = page.locator('input[placeholder*="guest@example.com"]');
    await emailInput.click();
    await emailInput.fill('etest.walkin@example.com');

    // 5. Select an available room without overlapping reservations
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(todayStart);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);

    const freeRooms = await prisma.rooms.findMany({
      where: {
        status: 'available',
        room_id: { not: 103 },
        reservation_rooms: {
          none: {
            reservations: {
              status: { in: ['pending', 'confirmed', 'checked_in'] },
              check_in_date: { lt: tomorrowEnd },
              check_out_date: { gt: todayStart },
            },
          },
        },
      },
      orderBy: { room_id: 'asc' },
      take: 1,
    });
    expect(freeRooms.length).toBeGreaterThan(0);
    assignedRoomId = freeRooms[0].room_id;
    assignedRoomNumber = freeRooms[0].room_number;
    const selectedRoomValue = String(assignedRoomId);

    const roomSelect = page.locator('select').filter({ hasText: /Select an available room/i });
    await expect(roomSelect).toBeVisible();
    console.log(`[WF3] Selected room: ${assignedRoomNumber} (ID: ${assignedRoomId})`);
    await roomSelect.selectOption(selectedRoomValue);

    // Record baseline in tracker for fail-safe restoration
    tracker.recordRoomBaseline({ room_id: assignedRoomId, room_number: assignedRoomNumber, status: 'available', notes: null });

    // 6. Ensure Direct Check-In is checked
    const directCheckInBox = page.locator('label', { hasText: /Direct Check-In Now/i }).locator('input[type="checkbox"]');
    if (!(await directCheckInBox.isChecked())) {
      await directCheckInBox.check();
    }

    // 7. Ensure Payment Collection is checked with Cash method
    const paymentBox = page.locator('label', { hasText: /Record Payment Received at Front Desk/i }).locator('input[type="checkbox"]');
    if (!(await paymentBox.isChecked())) {
      await paymentBox.check();
    }

    const paymentSelect = page.locator('select').filter({ hasText: /Cash \(Front Desk\)/i });
    if (await paymentSelect.isVisible()) {
      await paymentSelect.selectOption('cash');
    }

    // 8. Submit Walk-In Booking
    const submitBtn = page.getByRole('button', { name: /Check In Guest Now|Confirm Walk-In/i });
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // 9. Verify success notification and modal closure
    await expect(page.locator('text=/Walk-in guest registered|Walk-in booking created/i')).toBeVisible({ timeout: 60000 });
    console.log(`[WF3] Walk-In successfully processed via Receptionist UI`);

    // Wait for modal to disappear
    await expect(page.getByText('New Walk-In Reservation')).toBeHidden({ timeout: 5000 });

    // 10. Extract booking reference and immediately track in DB
    await page.waitForTimeout(1500);
    const createdRes = await prisma.reservations.findFirst({
      where: { guests: { phone: syntheticPhone } },
      include: {
        guests: true,
        invoices: true,
        reservation_rooms: {
          include: { stays: true },
        },
      },
    });

    expect(createdRes).not.toBeNull();
    createdReservationId = createdRes!.reservation_id;
    bookingReference = `RES-${String(createdReservationId).padStart(4, '0')}`;
    tracker.trackReservation(createdReservationId);
    tracker.trackGuest(createdRes!.guest_id);
    if (createdRes!.invoices) tracker.trackInvoice(createdRes!.invoices.invoice_id);
    if (createdRes!.reservation_rooms[0]) {
      tracker.trackReservationRoom(createdRes!.reservation_rooms[0].reservation_room_id);
      if (createdRes!.reservation_rooms[0].stays) {
        tracker.trackStay(createdRes!.reservation_rooms[0].stays.stay_id);
      }
    }
    console.log(`[WF3] Extracted Booking Reference from DB: ${bookingReference}`);

    // 11. Search and verify in UI table
    const searchInput = page.locator('input[placeholder*="Search by reference"]');
    await searchInput.fill(bookingReference);
    await page.waitForTimeout(1000);

    const refCell = page.locator('td.font-mono.font-bold').first();
    await expect(refCell).toBeVisible({ timeout: 10000 });
    await expect(refCell).toHaveText(bookingReference);
    console.log(`[WF3] Verified booking reference ${bookingReference} visible in UI table`);
  });

  test('Step 2: Verify database state for walk-in reservation, payment, active stay & room occupied', async () => {
    // 1. Query DB for reservation
    const reservation = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
      include: {
        guests: true,
        invoices: true,
        payments: true,
        reservation_rooms: {
          include: {
            rooms: true,
            stays: true,
          },
        },
      },
    });

    expect(reservation).not.toBeNull();
    tracker.trackReservation(createdReservationId);
    tracker.trackGuest(reservation!.guest_id);

    // 2. Validate Reservation properties
    expect(reservation!.source).toBe('walk_in');
    expect(reservation!.status).toBe('checked_in');
    expect(reservation!.created_by).not.toBeNull(); // Receptionist staff ID

    // 3. Validate Invoice & Payment
    expect(reservation!.invoices).not.toBeNull();
    const invoice = reservation!.invoices!;
    tracker.trackInvoice(invoice.invoice_id);
    expect(invoice.status).toBe('paid');

    expect(reservation!.payments.length).toBeGreaterThan(0);
    const payment = reservation!.payments[0];
    tracker.trackPayment(payment.payment_id);
    expect(payment.method).toBe('cash');
    expect(Number(payment.amount)).toBeGreaterThan(0);

    // 4. Validate Assignment, Active Stay & Room
    expect(reservation!.reservation_rooms.length).toBeGreaterThan(0);
    const rr = reservation!.reservation_rooms[0];
    tracker.trackReservationRoom(rr.reservation_room_id);

    expect(rr.stays).not.toBeNull();
    const stay = rr.stays!;
    tracker.trackStay(stay.stay_id);
    expect(stay.actual_check_in).not.toBeNull();
    expect(stay.actual_check_out).toBeNull(); // Still actively checked in

    // 5. Room status MUST be occupied
    const room = await prisma.rooms.findUnique({
      where: { room_id: rr.room_id },
    });
    expect(room).not.toBeNull();
    expect(room!.status).toBe('occupied');

    console.log(`[WF3] DB Verification Passed: Res ID ${createdReservationId}, Stay ID ${stay.stay_id}, Room ${room!.room_number} is 'occupied'`);
  });

  test('Step 3: Receptionist performs check-out via Front Desk UI', async ({ page }) => {
    test.setTimeout(120000);
    // 1. Login as Receptionist and go to reservations page
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const userInput = page.locator('input[name="username"]');
    await userInput.click();
    await userInput.fill(process.env.E2E_RECEPTIONIST_USER || 'receptionist');

    const pwdInput = page.locator('input[name="password"]');
    await pwdInput.click();
    await pwdInput.fill(process.env.E2E_RECEPTIONIST_PWD!);

    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/, { timeout: 15000 }),
      page.locator('button[type="submit"]').click(),
    ]);

    await page.goto('/staff/dashboard/reservations', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // 2. Search for the walk-in reservation
    const searchInput = page.locator('input[placeholder*="Search by reference"]');
    await searchInput.fill(bookingReference);
    await page.waitForTimeout(1000);

    // 3. Find and click "Check Out" button
    const checkoutBtn = page.getByRole('button', { name: /^Check Out$/i }).first();
    await expect(checkoutBtn).toBeVisible({ timeout: 10000 });
    await checkoutBtn.click();

    // 4. Verify Checkout Modal appears
    await expect(page.getByText('Complete Guest Check-Out')).toBeVisible({ timeout: 5000 });

    // 5. Confirm and complete checkout
    const confirmBtn = page.getByRole('button', { name: /Confirm & Complete Check-Out/i });
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    // 6. Verify success notification or modal closed
    await expect(page.getByText('Complete Guest Check-Out')).toBeHidden({ timeout: 60000 });
    console.log(`[WF3] Check-out action executed successfully in UI`);
  });

  test('Step 4: Verify post-checkout DB state, turnover task dispatch & room cleaning status', async () => {
    // 1. Verify reservation status is checked_out
    const reservation = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
      include: {
        reservation_rooms: {
          include: {
            stays: true,
          },
        },
      },
    });

    expect(reservation).not.toBeNull();
    expect(reservation!.status).toBe('checked_out');

    const stay = reservation!.reservation_rooms[0]?.stays;
    expect(stay).not.toBeNull();
    expect(stay!.actual_check_out).not.toBeNull();

    // 2. Verify room status transitioned to 'cleaning'
    const room = await prisma.rooms.findUnique({
      where: { room_id: assignedRoomId },
    });
    expect(room).not.toBeNull();
    expect(room!.status).toBe('cleaning');

    // 3. Verify housekeeping turnover task was automatically created
    const turnoverTask = await prisma.housekeeping_tasks.findFirst({
      where: {
        room_id: assignedRoomId,
        notes: { contains: 'Guest checkout turnover' },
      },
      orderBy: { created_at: 'desc' },
    });

    expect(turnoverTask).not.toBeNull();
    console.log(`[WF3] Housekeeping task automatically created: ID ${turnoverTask!.task_id}, Assigned to: Staff ${turnoverTask!.assigned_to}`);
    tracker.trackHousekeepingTask(turnoverTask!.task_id);

    console.log(`[WF3] Post-checkout DB verification passed! Ready for safe cleanup.`);
  });
});
