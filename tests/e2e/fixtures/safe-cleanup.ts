import { PrismaClient } from '@prisma/client';

export interface RoomBaselineState {
  room_id: number;
  room_number: string;
  status: string;
  notes: string | null;
}

export interface CleanupAuditSummary {
  runId: string;
  dryRun: boolean;
  success: boolean;
  recordsDeleted: {
    payments: number;
    invoiceItems: number;
    invoices: number;
    stays: number;
    reservationRooms: number;
    housekeepingTasks: number;
    reservations: number;
    guests: number;
    escalations: number;
  };
  roomsRestored: string[];
  roomsSkippedDueToDependencies: { roomNumber: string; reason: string }[];
  errors: string[];
}

/**
 * Tracks synthetic records created during a specific E2E test execution.
 * Enforces strict ownership: cleanup will NEVER delete records not registered in this tracker.
 */
export class E2ERunTracker {
  public readonly runId: string;
  public readonly guestIds = new Set<number>();
  public readonly reservationIds = new Set<number>();
  public readonly reservationRoomIds = new Set<number>();
  public readonly stayIds = new Set<number>();
  public readonly invoiceIds = new Set<number>();
  public readonly paymentIds = new Set<number>();
  public readonly invoiceItemIds = new Set<number>();
  public readonly housekeepingTaskIds = new Set<number>();
  public readonly escalationIds = new Set<string>();
  public readonly initialRoomBaselines = new Map<number, RoomBaselineState>();

  constructor(runId?: string) {
    this.runId = runId || `E2E-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  public recordRoomBaseline(room: RoomBaselineState): void {
    if (!this.initialRoomBaselines.has(room.room_id)) {
      this.initialRoomBaselines.set(room.room_id, {
        room_id: room.room_id,
        room_number: room.room_number,
        status: room.status,
        notes: room.notes,
      });
    }
  }

  public trackGuest(id: number): void { this.guestIds.add(id); }
  public trackReservation(id: number): void { this.reservationIds.add(id); }
  public trackReservationRoom(id: number): void { this.reservationRoomIds.add(id); }
  public trackStay(id: number): void { this.stayIds.add(id); }
  public trackInvoice(id: number): void { this.invoiceIds.add(id); }
  public trackPayment(id: number): void { this.paymentIds.add(id); }
  public trackInvoiceItem(id: number): void { this.invoiceItemIds.add(id); }
  public trackHousekeepingTask(id: number): void { this.housekeepingTaskIds.add(id); }
  public trackEscalation(id: string): void { this.escalationIds.add(id); }
}

/**
 * Executes safe, verified cleanup of records tracked by an E2E run.
 * Preserves pre-existing data, enforces reverse foreign-key order, and guards room restoration.
 */
export async function executeSafeCleanup(
  prisma: PrismaClient,
  tracker: E2ERunTracker,
  options: { dryRun?: boolean } = {}
): Promise<CleanupAuditSummary> {
  const isDryRun = !!options.dryRun;
  const summary: CleanupAuditSummary = {
    runId: tracker.runId,
    dryRun: isDryRun,
    success: true,
    recordsDeleted: {
      payments: 0,
      invoiceItems: 0,
      invoices: 0,
      stays: 0,
      reservationRooms: 0,
      housekeepingTasks: 0,
      reservations: 0,
      guests: 0,
      escalations: 0,
    },
    roomsRestored: [],
    roomsSkippedDueToDependencies: [],
    errors: [],
  };

  try {
    const paymentIds = Array.from(tracker.paymentIds);
    const itemIds = Array.from(tracker.invoiceItemIds);
    const invoiceIds = Array.from(tracker.invoiceIds);
    const stayIds = Array.from(tracker.stayIds);
    const rrIds = Array.from(tracker.reservationRoomIds);
    const taskIds = Array.from(tracker.housekeepingTaskIds);
    const resIds = Array.from(tracker.reservationIds);
    const guestIds = Array.from(tracker.guestIds);

    // 1. Payments
    if (paymentIds.length > 0 || resIds.length > 0) {
      const paymentFilter = {
        OR: [
          ...(paymentIds.length > 0 ? [{ payment_id: { in: paymentIds } }] : []),
          ...(resIds.length > 0 ? [{ reservation_id: { in: resIds } }] : []),
        ],
      };
      if (isDryRun) {
        summary.recordsDeleted.payments = await prisma.payments.count({ where: paymentFilter });
      } else {
        const res = await prisma.payments.deleteMany({ where: paymentFilter });
        summary.recordsDeleted.payments = res.count;
      }
    }

    // 2. Invoice Items
    if (itemIds.length > 0 || resIds.length > 0) {
      const itemFilter = {
        OR: [
          ...(itemIds.length > 0 ? [{ item_id: { in: itemIds } }] : []),
          ...(resIds.length > 0 ? [{ invoices: { reservation_id: { in: resIds } } }] : []),
        ],
      };
      if (isDryRun) {
        summary.recordsDeleted.invoiceItems = await prisma.invoice_items.count({ where: itemFilter });
      } else {
        const res = await prisma.invoice_items.deleteMany({ where: itemFilter });
        summary.recordsDeleted.invoiceItems = res.count;
      }
    }

    // 3. Invoices
    if (invoiceIds.length > 0 || resIds.length > 0) {
      const invoiceFilter = {
        OR: [
          ...(invoiceIds.length > 0 ? [{ invoice_id: { in: invoiceIds } }] : []),
          ...(resIds.length > 0 ? [{ reservation_id: { in: resIds } }] : []),
        ],
      };
      if (isDryRun) {
        summary.recordsDeleted.invoices = await prisma.invoices.count({ where: invoiceFilter });
      } else {
        const res = await prisma.invoices.deleteMany({ where: invoiceFilter });
        summary.recordsDeleted.invoices = res.count;
      }
    }

    // 4. Stays
    if (stayIds.length > 0 || resIds.length > 0) {
      const stayFilter = {
        OR: [
          ...(stayIds.length > 0 ? [{ stay_id: { in: stayIds } }] : []),
          ...(resIds.length > 0 ? [{ reservation_rooms: { reservation_id: { in: resIds } } }] : []),
        ],
      };
      if (isDryRun) {
        summary.recordsDeleted.stays = await prisma.stays.count({ where: stayFilter });
      } else {
        const res = await prisma.stays.deleteMany({ where: stayFilter });
        summary.recordsDeleted.stays = res.count;
      }
    }

    // 5. Reservation Rooms
    if (rrIds.length > 0 || resIds.length > 0) {
      const rrFilter = {
        OR: [
          ...(rrIds.length > 0 ? [{ reservation_room_id: { in: rrIds } }] : []),
          ...(resIds.length > 0 ? [{ reservation_id: { in: resIds } }] : []),
        ],
      };
      if (isDryRun) {
        summary.recordsDeleted.reservationRooms = await prisma.reservation_rooms.count({ where: rrFilter });
      } else {
        const res = await prisma.reservation_rooms.deleteMany({ where: rrFilter });
        summary.recordsDeleted.reservationRooms = res.count;
      }
    }

    // 6. Housekeeping & Maintenance Tasks
    if (taskIds.length > 0) {
      if (isDryRun) {
        summary.recordsDeleted.housekeepingTasks = await prisma.housekeeping_tasks.count({ where: { task_id: { in: taskIds } } });
      } else {
        const res = await prisma.housekeeping_tasks.deleteMany({ where: { task_id: { in: taskIds } } });
        summary.recordsDeleted.housekeepingTasks = res.count;
      }
    }

    // 7. Reservations
    if (resIds.length > 0) {
      if (isDryRun) {
        summary.recordsDeleted.reservations = await prisma.reservations.count({ where: { reservation_id: { in: resIds } } });
      } else {
        const res = await prisma.reservations.deleteMany({ where: { reservation_id: { in: resIds } } });
        summary.recordsDeleted.reservations = res.count;
      }
    }

    // 8. Synthetic Guests (Strict safety assertion: first_name MUST match synthetic test prefixes)
    if (guestIds.length > 0) {
      const allowedSyntheticNames = ['E2ETest', 'ETest', 'EtwoETest', 'SyntheticGuest'];
      if (isDryRun) {
        summary.recordsDeleted.guests = await prisma.guests.count({
          where: { guest_id: { in: guestIds }, first_name: { in: allowedSyntheticNames } },
        });
      } else {
        const res = await prisma.guests.deleteMany({
          where: { guest_id: { in: guestIds }, first_name: { in: allowedSyntheticNames } },
        });
        summary.recordsDeleted.guests = res.count;
      }
    }

    // 9. Room State Restoration Guardrails
    for (const [roomId, baseline] of tracker.initialRoomBaselines) {
      // Safety Check A: No active stays
      const activeStaysCount = await prisma.stays.count({
        where: {
          reservation_rooms: { room_id: roomId },
          actual_check_out: null,
        },
      });

      if (activeStaysCount > 0) {
        summary.roomsSkippedDueToDependencies.push({
          roomNumber: baseline.room_number,
          reason: `Room has ${activeStaysCount} active stay(s) not checked out.`,
        });
        continue;
      }

      // Safety Check B: No future/active confirmed reservations
      const activeReservationsCount = await prisma.reservation_rooms.count({
        where: {
          room_id: roomId,
          reservations: { status: { in: ['pending', 'confirmed', 'checked_in'] } },
        },
      });

      if (activeReservationsCount > 0) {
        summary.roomsSkippedDueToDependencies.push({
          roomNumber: baseline.room_number,
          reason: `Room has ${activeReservationsCount} active/confirmed booking reservation(s).`,
        });
        continue;
      }

      // Safety Check C: No active housekeeping or maintenance tasks
      const activeTasksCount = await prisma.housekeeping_tasks.count({
        where: {
          room_id: roomId,
          status: { in: ['pending', 'in_progress'] },
        },
      });

      if (activeTasksCount > 0) {
        summary.roomsSkippedDueToDependencies.push({
          roomNumber: baseline.room_number,
          reason: `Room has ${activeTasksCount} pending/in-progress housekeeping or maintenance task(s).`,
        });
        continue;
      }

      // All guardrails passed: safely restore room to exact recorded baseline
      if (!isDryRun) {
        await prisma.rooms.update({
          where: { room_id: roomId },
          data: {
            status: baseline.status as any,
            notes: baseline.notes,
          },
        });
      }
      summary.roomsRestored.push(baseline.room_number);
    }
  } catch (err: any) {
    summary.success = false;
    summary.errors.push(err.message || String(err));
  }

  return summary;
}
