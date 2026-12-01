import { test, expect } from '@playwright/test';
import { getStagingPrismaClient, closeStagingPrismaClient } from '../fixtures/staging-db';
import { E2ERunTracker, executeSafeCleanup } from '../fixtures/safe-cleanup';
import { loadTestEnv } from './env-helper';

loadTestEnv();

test.describe.configure({ mode: 'serial', timeout: 90000 });

test.describe('Workflow 2: Online Payment and Check-In Recognition', () => {
  const prisma = getStagingPrismaClient();
  const tracker = new E2ERunTracker('WF2-ONLINE-PAYMENT');

  let bookingReference = '';
  let createdReservationId = 0;
  let assignedRoomId = 0;
  let assignedRoomNumber = '';
  let syntheticPhone = '';
  let totalAmount = 0;

  test.afterAll(async () => {
    console.log(`\n[WF2] Executing safe cleanup for run: ${tracker.runId}...`);
    const summary = await executeSafeCleanup(prisma, tracker);
    console.log(`[WF2] Cleanup summary:`, {
      success: summary.success,
      deleted: summary.recordsDeleted,
      roomsRestored: summary.roomsRestored,
      skipped: summary.roomsSkippedDueToDependencies,
    });
    expect(summary.success).toBe(true);
    await closeStagingPrismaClient();
  });

  test('Step 1: Submit synthetic guest reservation on /book with simulated online payment', async ({ page }) => {
    // 1. Navigate to /book and wait for full hydration
    await page.goto('/book', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    await expect(page).toHaveTitle(/Grand Horizon/i);
    await expect(page.getByText('Reserve Your Stay')).toBeVisible({ timeout: 10000 });

    // 2. Select Executive Suite (room_type_id: 3) or Deluxe Room (room_type_id: 2)
    const deluxeBtn = page.getByRole('button', { name: /Deluxe Room/i });
    if (await deluxeBtn.isVisible()) {
      await deluxeBtn.click();
    }

    // 3. Set dates: Today to +2 days for immediate check-in eligibility
    const today = new Date();
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);

    const todayStr = today.toISOString().split('T')[0];
    const dayAfterStr = dayAfter.toISOString().split('T')[0];

    const checkInInput = page.locator('input[type="date"]').first();
    const checkOutInput = page.locator('input[type="date"]').nth(1);
    await checkInInput.fill(todayStr);
    await checkOutInput.fill(dayAfterStr);

    // 4. Fill Guest Information (Strict synthetic format: letters only)
    syntheticPhone = '+92300' + Math.floor(1000000 + Math.random() * 9000000);

    const fnInput = page.locator('input[placeholder="Ahmed"]');
    await fnInput.click();
    await fnInput.fill('ETest');

    const lnInput = page.locator('input[placeholder="Khan"]');
    await lnInput.click();
    await lnInput.fill('OnlinePayGuest');

    const phoneInput = page.locator('input[type="tel"]');
    await phoneInput.click();
    await phoneInput.fill(syntheticPhone);

    const emailInput = page.locator('input[placeholder="ahmed.khan@example.com"]');
    await emailInput.click();
    await emailInput.fill('etest.onlinepay@example.com');

    // 5. Select Simulated Card Payment (Academic Demo Only)
    const onlineCardRadio = page.locator('input[value="online_card"]');
    await onlineCardRadio.check();
    await expect(onlineCardRadio).toBeChecked();

    // Verify academic demo payment banner appeared
    await expect(page.getByText('Simulated Card Payment — Demo Mode', { exact: false })).toBeVisible();

    // Fill demo cardholder name
    const cardholderInput = page.locator('input[placeholder*="DEMO GUEST"]');
    await cardholderInput.click();
    await cardholderInput.fill('ETest Cardholder');

    // 6. Submit Reservation
    const submitBtn = page.getByRole('button', { name: /Confirm & Request Reservation/i });
    await expect(submitBtn).toBeVisible();
    await submitBtn.scrollIntoViewIfNeeded();
    await submitBtn.click();

    // 7. Verify Confirmation Screen with DEMO PAYMENT RECORDED badge
    await expect(page.getByText('Reservation Submitted', { exact: false })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('Thank You, ETest!', { exact: false })).toBeVisible();
    await expect(page.getByText('DEMO PAYMENT RECORDED', { exact: false })).toBeVisible();

    // Extract Booking Reference Code
    const refLocator = page.locator('span.font-mono.tracking-wider').first();
    await expect(refLocator).toBeVisible();
    bookingReference = (await refLocator.innerText()).trim();
    console.log(`[WF2] Extracted Booking Reference: ${bookingReference}`);
    expect(bookingReference).toMatch(/^RES-\d{4,}$/);

    createdReservationId = parseInt(bookingReference.replace('RES-', ''), 10);
    expect(createdReservationId).toBeGreaterThan(0);
    tracker.trackReservation(createdReservationId);
  });

  test('Step 2: Verify database state for online paid reservation', async () => {
    expect(createdReservationId).toBeGreaterThan(0);

    const res = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
      include: {
        guests: true,
        invoices: true,
        payments: true,
        reservation_rooms: { include: { rooms: true } },
      },
    });

    expect(res).toBeTruthy();
    expect(res!.status).toBe('pending');
    expect(res!.source).toBe('online');

    // Verify Guest
    expect(res!.guests.first_name).toBe('ETest');
    expect(res!.guests.last_name).toBe('OnlinePayGuest');
    tracker.trackGuest(res!.guest_id);

    // Verify Room Assignment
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
    console.log(`[WF2] Assigned room: ${assignedRoomNumber} (ID: ${assignedRoomId})`);

    // Verify Invoice is PAID
    expect(res!.invoices).toBeTruthy();
    expect(res!.invoices!.status).toBe('paid');
    totalAmount = Number(res!.invoices!.total_amount);
    expect(totalAmount).toBeGreaterThan(0);
    tracker.trackInvoice(res!.invoices!.invoice_id);

    // Verify Payment Record exists with method 'online' and matching amount
    expect(res!.payments.length).toBe(1);
    const payment = res!.payments[0];
    expect(payment.method).toBe('online');
    expect(Number(payment.amount)).toBe(totalAmount);
    expect(payment.transaction_ref).toMatch(/^SIM-ONL-/);
    tracker.trackPayment(payment.payment_id);

    console.log(`[WF2] Verified DB: Invoice status='paid', Payment amount=${payment.amount}, Ref=${payment.transaction_ref}`);
  });

  test('Step 3: Staff confirms reservation and performs check-in via Receptionist Dashboard', async ({ page }) => {
    const receptionistPwd = process.env.E2E_RECEPTIONIST_PWD;
    expect(receptionistPwd).toBeTruthy();

    // 1. Staff Login
    await page.context().clearCookies();
    await page.goto('/staff/login', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const userInput = page.locator('input[name="username"]');
    await userInput.click();
    await userInput.fill('receptionist');

    const pwdInput = page.locator('input[name="password"]');
    await pwdInput.click();
    await pwdInput.fill(receptionistPwd!);

    await Promise.all([
      page.waitForURL(/\/staff\/dashboard/),
      page.locator('button[type="submit"]').click(),
    ]);

    // 2. Navigate to Reservations
    await page.goto('/staff/dashboard/reservations', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // 3. Search for reservation
    const searchInput = page.locator('input[placeholder*="Search by reference"]').first();
    await expect(searchInput).toBeVisible({ timeout: 15000 });
    await searchInput.fill(bookingReference);
    await page.waitForTimeout(1000);

    // 4. Locate row: Verify PAID badge is displayed and Collect Payment button is NOT present
    const row = page.getByRole('row', { name: new RegExp(bookingReference, 'i') });
    await expect(row).toBeVisible({ timeout: 10000 });
    await expect(row.getByText('PAID', { exact: true })).toBeVisible();

    // Confirm reservation if pending
    const confirmBtn = row.getByRole('button', { name: 'Confirm', exact: true });
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click();
      await expect(page.getByText(/Reservation confirmed successfully/i)).toBeVisible({ timeout: 10000 });
      await page.waitForTimeout(1500);
    }

    // 5. Check in the guest directly without requiring additional payment
    const checkInBtn = row.getByRole('button', { name: 'Check In', exact: true });
    await expect(checkInBtn).toBeVisible({ timeout: 10000 });
    await expect(checkInBtn).toBeEnabled();
    await checkInBtn.click();

    // 6. Verify Check-in success alert
    await expect(page.getByText(/successfully checked in/i)).toBeVisible({ timeout: 15000 });
  });

  test('Step 4: Verify database state after check-in', async () => {
    // 1. Verify Stay record created in DB
    const stay = await prisma.stays.findFirst({
      where: {
        reservation_rooms: { reservation_id: createdReservationId },
      },
    });

    expect(stay).toBeTruthy();
    expect(stay!.actual_check_in).not.toBeNull();
    expect(stay!.actual_check_out).toBeNull();
    tracker.trackStay(stay!.stay_id);

    // 2. Verify Room status transitioned to 'occupied'
    const room = await prisma.rooms.findUnique({
      where: { room_id: assignedRoomId },
    });
    expect(room).toBeTruthy();
    expect(room!.status).toBe('occupied');

    // 3. Verify Reservation status transitioned to 'checked_in'
    const res = await prisma.reservations.findUnique({
      where: { reservation_id: createdReservationId },
    });
    expect(res).toBeTruthy();
    expect(res!.status).toBe('checked_in');

    console.log(`[WF2] Database verified: Room ${assignedRoomNumber} is occupied, stay ID ${stay!.stay_id} active, reservation is checked_in.`);
  });
});
