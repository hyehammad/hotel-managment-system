import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetStaffSession,
  mockTransaction,
  mockReservationFindUnique,
  mockTaskFindUnique,
  mockStaysFindFirst,
} = vi.hoisted(() => ({
  mockGetStaffSession: vi.fn(),
  mockTransaction: vi.fn(),
  mockReservationFindUnique: vi.fn(),
  mockTaskFindUnique: vi.fn(),
  mockStaysFindFirst: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  getStaffSession: mockGetStaffSession,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mockTransaction,
    reservations: {
      findUnique: mockReservationFindUnique,
    },
    housekeeping_tasks: {
      findUnique: mockTaskFindUnique,
    },
    stays: {
      findFirst: mockStaysFindFirst,
    },
  },
}));

import {
  checkInGuest,
  checkOutGuest,
  recordReservationPayment,
  completeMaintenanceTask,
  completeCleaningTask,
} from "@/app/actions/staff";

describe("Phase 5 — Transaction Safety & Business Rule Regression Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetStaffSession.mockResolvedValue({
      staff_id: 1,
      username: "admin",
      full_name: "System Admin",
      role_id: 1,
      role_name: "Admin",
    });
  });

  it("checkInGuest prevents TOCTOU double check-in when room becomes occupied inside transaction", async () => {
    mockReservationFindUnique.mockResolvedValue({
      reservation_id: 10,
      status: "confirmed",
      guests: { first_name: "A", last_name: "B" },
      invoices: null,
      reservation_rooms: [
        {
          reservation_room_id: 100,
          room_id: 101,
          rooms: { room_id: 101, room_number: "101", status: "available" },
          stays: null,
        },
      ],
    });
    mockStaysFindFirst.mockResolvedValue(null);

    const mockTxStaysCreate = vi.fn();
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      return cb({
        $queryRaw: vi.fn().mockResolvedValue([{ status: "occupied" }]),
        stays: { findFirst: vi.fn(), create: mockTxStaysCreate },
        rooms: { update: vi.fn() },
        reservation_rooms: { findMany: vi.fn() },
        reservations: { update: vi.fn() },
      });
    });

    const res = await checkInGuest(10);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/occupied/i);
    expect(mockTxStaysCreate).not.toHaveBeenCalled();
  });

  it("checkInGuest rejects a checked_out reservation", async () => {
    mockReservationFindUnique.mockResolvedValue({
      reservation_id: 11,
      status: "checked_out",
      guests: { first_name: "A", last_name: "B" },
      invoices: null,
      reservation_rooms: [],
    });

    const res = await checkInGuest(11);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/checked_out/i);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("checkOutGuest aborts and prevents room update when stay was concurrently checked out", async () => {
    mockReservationFindUnique.mockResolvedValue({
      reservation_id: 12,
      status: "checked_in",
      guests: { first_name: "A", last_name: "B" },
      invoices: null,
      reservation_rooms: [
        {
          reservation_room_id: 102,
          room_id: 102,
          rooms: { room_id: 102, room_number: "102", status: "occupied" },
          stays: { stay_id: 55, actual_check_out: null },
        },
      ],
    });

    const mockTxRoomsUpdate = vi.fn();
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      return cb({
        stays: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          count: vi.fn(),
        },
        rooms: { update: mockTxRoomsUpdate },
        housekeeping_tasks: { findFirst: vi.fn(), create: vi.fn() },
        reservations: { update: vi.fn() },
      });
    });

    const res = await checkOutGuest(12);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/already been checked out/i);
    expect(mockTxRoomsUpdate).not.toHaveBeenCalled();
  });

  it("recordReservationPayment rejects payments on cancelled reservations", async () => {
    mockReservationFindUnique.mockResolvedValue({
      reservation_id: 15,
      status: "cancelled",
      guests: { first_name: "A", last_name: "B" },
      invoices: null,
      payments: [],
      reservation_rooms: [],
    });

    const res = await recordReservationPayment(15, 5000, "cash");
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/cancelled/i);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("completeMaintenanceTask runs atomically and rejects duplicate completion", async () => {
    mockTaskFindUnique.mockResolvedValue({
      task_id: 77,
      room_id: 201,
      status: "done",
      notes: "[MAINTENANCE] Leak",
      rooms: { room_id: 201, room_number: "201", status: "cleaning", notes: null },
    });

    const mockTxRoomsUpdate = vi.fn();
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      return cb({
        housekeeping_tasks: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        rooms: { update: mockTxRoomsUpdate },
      });
    });

    const res = await completeMaintenanceTask(77, "Already done", true);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/already completed/i);
    expect(mockTxRoomsUpdate).not.toHaveBeenCalled();
  });

  it("completeCleaningTask runs atomically and rejects duplicate completion", async () => {
    mockTaskFindUnique.mockResolvedValue({
      task_id: 88,
      room_id: 202,
      status: "done",
      notes: "Turnover",
      rooms: {
        room_id: 202,
        room_number: "202",
        status: "available",
        housekeeping_tasks: [],
      },
    });

    const mockTxRoomsUpdate = vi.fn();
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      return cb({
        housekeeping_tasks: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        rooms: { update: mockTxRoomsUpdate },
      });
    });

    const res = await completeCleaningTask(88);
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/already completed/i);
    expect(mockTxRoomsUpdate).not.toHaveBeenCalled();
  });
});
