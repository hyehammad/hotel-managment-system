import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetStaffSession,
  mockRedirect,
  mockRoomsFindMany,
  mockRoomsCount,
  mockReservationsCount,
  mockStaysCount,
  mockTasksCount,
  mockStaffCount,
} = vi.hoisted(() => ({
  mockGetStaffSession: vi.fn(),
  mockRedirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
  mockRoomsFindMany: vi.fn(),
  mockRoomsCount: vi.fn(),
  mockReservationsCount: vi.fn(),
  mockStaysCount: vi.fn(),
  mockTasksCount: vi.fn(),
  mockStaffCount: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  getStaffSession: mockGetStaffSession,
  staffLogout: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    rooms: {
      findMany: mockRoomsFindMany,
      count: mockRoomsCount,
    },
    reservations: {
      count: mockReservationsCount,
      findMany: vi.fn().mockResolvedValue([]),
    },
    stays: {
      count: mockStaysCount,
      findMany: vi.fn().mockResolvedValue([]),
    },
    housekeeping_tasks: {
      count: mockTasksCount,
      findMany: vi.fn().mockResolvedValue([]),
    },
    staff: {
      count: mockStaffCount,
      findMany: vi.fn().mockResolvedValue([]),
    },
    roles: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb({})),
    $queryRaw: vi.fn().mockResolvedValue([
      {
        totalRooms: 10,
        cleaningRooms: 0,
        maintenanceRooms: 0,
        totalReservations: 5,
        pendingReservations: 1,
        confirmedReservations: 2,
        activeStays: 2,
        pendingHousekeeping: 1,
        pendingMaintenance: 0,
        totalStaff: 9,
      },
    ]),
  },
}));

vi.mock("@/app/actions/finance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/actions/finance")>();
  return {
    ...actual,
    getAccountingWorkspaceDataAction: vi.fn().mockResolvedValue({}),
    getDetailedReportsWorkspaceAction: vi.fn().mockResolvedValue({}),
  };
});

import {
  getDashboardStats,
  getStaffRooms,
  reportMaintenanceIssue,
  getStaffReservations,
  getActiveCheckedInStays,
  adminOverrideRoomStatus,
  getHousekeepingDashboardData,
  startCleaningTask,
  completeCleaningTask,
  assignHousekeepingTask,
  getMaintenanceDashboardData,
  getStaffMembers,
  toggleStaffActive,
  adminResetStaffPassword,
  getActivityHistory,
  reviewEscalatedIssue,
  getSeriousEscalatedIssues,
} from "@/app/actions/staff";
import {
  redeemBreakfastAction,
  cancelDiningOrderAction,
  getDiningPosDataAction,
  getKdsQueueAction,
} from "@/app/actions/dining";
import {
  importBankStatementAction,
  matchBankLineAction,
  finalizeReconciliationAction,
  postManualJournalAction,
  reverseJournalEntryAction,
  lockAccountingPeriodAction,
} from "@/app/actions/finance";
import {
  getInventoryOverviewDataAction,
  receiveGoodsAction,
  createStockTransferAction,
  dispatchTransferAction,
  receiveTransferAction,
} from "@/app/actions/inventory";

import DashboardOverviewPage from "@/app/staff/dashboard/page";
import StaffReservationsPage from "@/app/staff/dashboard/reservations/page";
import StaffHousekeepingPage from "@/app/staff/dashboard/housekeeping/page";
import StaffMaintenancePage from "@/app/staff/dashboard/maintenance/page";
import AccountingPage from "@/app/staff/dashboard/accounting/page";
import FinancialReportsPage from "@/app/staff/dashboard/reports/page";
import DiningPosPage from "@/app/staff/dashboard/dining/page";
import KdsPage from "@/app/staff/dashboard/kds/page";
import InventoryPage from "@/app/staff/dashboard/inventory/page";
import StaffManagementPage from "@/app/staff/dashboard/staff/page";
import ActivityHistoryPage from "@/app/staff/dashboard/activity/page";

const ALL_NINE_ROLES = [
  "Admin",
  "Manager",
  "Receptionist",
  "Housekeeping",
  "Maintenance",
  "Accountant",
  "Chef",
  "DiningStaff",
  "InventoryStaff",
] as const;

type RoleName = (typeof ALL_NINE_ROLES)[number];

function setRole(role: RoleName | "UnknownCustomRole" | null) {
  if (!role) {
    mockGetStaffSession.mockResolvedValue(null);
    return;
  }
  mockGetStaffSession.mockResolvedValue({
    staff_id: 99,
    username: `test_${role.toLowerCase()}`,
    full_name: `Test ${role}`,
    role_id: 2,
    role_name: role,
  });
}

describe("Phase 4 — Extended Server Action Authorization & PII Redaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRoomsCount.mockResolvedValue(10);
    mockReservationsCount.mockResolvedValue(5);
    mockStaysCount.mockResolvedValue(2);
    mockTasksCount.mockResolvedValue(1);
    mockStaffCount.mockResolvedValue(9);
    mockRoomsFindMany.mockResolvedValue([
      {
        room_id: 101,
        room_number: "101",
        floor: 1,
        status: "occupied",
        notes: null,
        room_types: { name: "Standard", base_price: { toString: () => "5000" } },
        housekeeping_tasks: [],
        reservation_rooms: [
          {
            reservations: {
              reservation_id: 42,
              status: "checked_in",
              check_in_date: new Date("2026-12-01"),
              check_out_date: new Date("2026-12-05"),
              guests: {
                first_name: "Alice",
                last_name: "Guest",
                phone: "+923001112233",
                email: "alice@example.com",
              },
            },
            stays: { actual_check_out: null, actual_check_in: new Date("2026-12-01") },
          },
        ],
      },
    ]);
  });

  it("enforces Admin/Manager-only access on getDashboardStats()", async () => {
    for (const role of ALL_NINE_ROLES) {
      setRole(role);
      if (role === "Admin" || role === "Manager") {
        const stats = await getDashboardStats();
        expect(stats.rooms.total).toBe(10);
      } else {
        await expect(getDashboardStats()).rejects.toThrow(/Access restricted/i);
      }
    }
  });

  it("restricts reportMaintenanceIssue() to operational room roles only", async () => {
    const allowed: RoleName[] = ["Admin", "Manager", "Receptionist", "Housekeeping", "Maintenance"];
    for (const role of ALL_NINE_ROLES) {
      setRole(role);
      if (allowed.includes(role)) {
        // Passes requireRole and reaches validation/DB
        const res = await reportMaintenanceIssue(101, "ab");
        expect(res).toMatchObject({ success: false });
      } else {
        await expect(reportMaintenanceIssue(101, "Broken AC")).rejects.toThrow(/Access restricted/i);
      }
    }
  });

  it("redacts guest PII in getStaffRooms() for non-frontdesk/non-management roles", async () => {
    const piiAllowed: RoleName[] = ["Admin", "Manager", "Receptionist"];
    for (const role of ALL_NINE_ROLES) {
      setRole(role);
      const rooms = await getStaffRooms();
      expect(rooms).toHaveLength(1);
      if (piiAllowed.includes(role)) {
        expect(rooms[0].active_stay_guest).not.toBeNull();
        expect(rooms[0].active_stay_guest?.guest_name).toBe("Alice Guest");
        expect(rooms[0].active_stay_guest?.guest_phone).toBe("+923001112233");
      } else {
        expect(rooms[0].active_stay_guest).toBeNull();
      }
    }
  });

  const extendedMatrix: Array<{
    name: string;
    allowedRoles: RoleName[];
    invoke: () => Promise<unknown>;
  }> = [
    { name: "getStaffReservations", allowedRoles: ["Admin", "Manager", "Receptionist"], invoke: () => getStaffReservations() },
    { name: "getActiveCheckedInStays", allowedRoles: ["Admin", "Manager", "Receptionist"], invoke: () => getActiveCheckedInStays() },
    { name: "adminOverrideRoomStatus", allowedRoles: ["Admin", "Manager"], invoke: () => adminOverrideRoomStatus(101, "available", "Audit test") },
    { name: "getHousekeepingDashboardData", allowedRoles: ["Admin", "Manager", "Housekeeping"], invoke: () => getHousekeepingDashboardData() },
    { name: "startCleaningTask", allowedRoles: ["Admin", "Manager", "Housekeeping"], invoke: () => startCleaningTask(1) },
    { name: "completeCleaningTask", allowedRoles: ["Admin", "Manager", "Housekeeping"], invoke: () => completeCleaningTask(1) },
    { name: "assignHousekeepingTask", allowedRoles: ["Admin", "Manager", "Housekeeping"], invoke: () => assignHousekeepingTask(1, 2) },
    { name: "getMaintenanceDashboardData", allowedRoles: ["Admin", "Manager", "Maintenance"], invoke: () => getMaintenanceDashboardData() },
    { name: "getSeriousEscalatedIssues", allowedRoles: ["Admin", "Manager", "Maintenance"], invoke: () => getSeriousEscalatedIssues() },
    { name: "reviewEscalatedIssue", allowedRoles: ["Admin", "Manager"], invoke: () => reviewEscalatedIssue("ESC-1", "approved", "Approved") },
    { name: "getStaffMembers", allowedRoles: ["Admin", "Manager"], invoke: () => getStaffMembers() },
    { name: "toggleStaffActive", allowedRoles: ["Admin", "Manager"], invoke: () => toggleStaffActive(2) },
    { name: "adminResetStaffPassword", allowedRoles: ["Admin"], invoke: () => adminResetStaffPassword(2, "StrongPass!123") },
    { name: "getActivityHistory", allowedRoles: ["Admin", "Manager"], invoke: () => getActivityHistory() },
    { name: "redeemBreakfastAction", allowedRoles: ["Admin", "Manager", "DiningStaff", "Receptionist"], invoke: () => redeemBreakfastAction({ stayId: 1, redemptionDate: "2026-12-04", guestSlot: 1 }) },
    { name: "cancelDiningOrderAction", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff"], invoke: () => cancelDiningOrderAction(1, "Mistake") },
    { name: "getDiningPosDataAction", allowedRoles: ["Admin", "Manager", "DiningStaff", "Receptionist", "Chef"], invoke: () => getDiningPosDataAction() },
    { name: "getKdsQueueAction", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff"], invoke: () => getKdsQueueAction() },
    { name: "importBankStatementAction", allowedRoles: ["Admin", "Manager", "Accountant"], invoke: () => importBankStatementAction({ bankAccountId: 1, statementDate: "2026-12-01", openingBalance: 0, closingBalance: 0, csvContent: "" }) },
    { name: "matchBankLineAction", allowedRoles: ["Admin", "Manager", "Accountant"], invoke: () => matchBankLineAction({ lineId: 1, matchStatus: "matched" }) },
    { name: "finalizeReconciliationAction", allowedRoles: ["Admin", "Manager", "Accountant"], invoke: () => finalizeReconciliationAction(1) },
    { name: "postManualJournalAction", allowedRoles: ["Admin", "Manager", "Accountant"], invoke: () => postManualJournalAction({ entryDate: "2026-12-01", description: "Adj", lines: [] }) },
    { name: "reverseJournalEntryAction", allowedRoles: ["Admin", "Manager", "Accountant"], invoke: () => reverseJournalEntryAction(1, "Err") },
    { name: "lockAccountingPeriodAction", allowedRoles: ["Admin", "Accountant"], invoke: () => lockAccountingPeriodAction(1) },
    { name: "getInventoryOverviewDataAction", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff", "Accountant", "InventoryStaff", "Housekeeping", "Maintenance"], invoke: () => getInventoryOverviewDataAction() },
    { name: "receiveGoodsAction", allowedRoles: ["Admin", "Manager", "InventoryStaff", "DiningStaff"], invoke: () => receiveGoodsAction({ supplierId: 1, locationId: 1, lines: [] }) },
    { name: "createStockTransferAction", allowedRoles: ["Admin", "Manager", "InventoryStaff", "Chef", "DiningStaff"], invoke: () => createStockTransferAction({ fromLocationId: 1, toLocationId: 2, items: [] }) },
    { name: "dispatchTransferAction", allowedRoles: ["Admin", "Manager", "InventoryStaff"], invoke: () => dispatchTransferAction(1) },
    { name: "receiveTransferAction", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff", "InventoryStaff"], invoke: () => receiveTransferAction(1, []) },
  ];

  for (const entry of extendedMatrix) {
    it(`denies unauthorized roles for ${entry.name}`, async () => {
      for (const role of ALL_NINE_ROLES) {
        if (entry.allowedRoles.includes(role)) continue;
        setRole(role);
        try {
          const result = await entry.invoke();
          expect(result).toMatchObject({
            success: false,
            error: expect.stringMatching(/Access restricted/i),
          });
        } catch (err: unknown) {
          expect((err as Error).message).toMatch(/Access restricted/i);
        }
      }
    });
  }
});

describe("Phase 4 — Protected Page Route Guards (Deny-by-Default)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const pageMatrix: Array<{
    name: string;
    allowedRoles: RoleName[];
    renderPage: () => Promise<unknown>;
  }> = [
    { name: "/staff/dashboard (Overview)", allowedRoles: ["Admin", "Manager"], renderPage: () => DashboardOverviewPage({}) },
    { name: "/staff/dashboard/reservations", allowedRoles: ["Admin", "Manager", "Receptionist"], renderPage: () => StaffReservationsPage({}) },
    { name: "/staff/dashboard/housekeeping", allowedRoles: ["Admin", "Manager", "Housekeeping"], renderPage: () => StaffHousekeepingPage({}) },
    { name: "/staff/dashboard/maintenance", allowedRoles: ["Admin", "Manager", "Maintenance"], renderPage: () => StaffMaintenancePage({}) },
    { name: "/staff/dashboard/accounting", allowedRoles: ["Admin", "Manager", "Accountant"], renderPage: () => AccountingPage() },
    { name: "/staff/dashboard/reports", allowedRoles: ["Admin", "Manager", "Accountant"], renderPage: () => FinancialReportsPage({}) },
    { name: "/staff/dashboard/dining", allowedRoles: ["Admin", "Manager", "Receptionist", "DiningStaff"], renderPage: () => DiningPosPage() },
    { name: "/staff/dashboard/kds", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff"], renderPage: () => KdsPage() },
    { name: "/staff/dashboard/inventory", allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff", "Accountant", "InventoryStaff", "Housekeeping", "Maintenance"], renderPage: () => InventoryPage() },
    { name: "/staff/dashboard/staff", allowedRoles: ["Admin", "Manager"], renderPage: () => StaffManagementPage() },
    { name: "/staff/dashboard/activity", allowedRoles: ["Admin", "Manager"], renderPage: () => ActivityHistoryPage() },
  ];

  for (const page of pageMatrix) {
    it(`redirects unauthenticated and unknown roles away from ${page.name}`, async () => {
      setRole(null);
      await expect(page.renderPage()).rejects.toThrow("NEXT_REDIRECT:/staff/login");

      setRole("UnknownCustomRole");
      await expect(page.renderPage()).rejects.toThrow(/NEXT_REDIRECT:/);
    });

    it(`blocks unauthorized department roles from ${page.name}`, async () => {
      for (const role of ALL_NINE_ROLES) {
        if (page.allowedRoles.includes(role)) continue;
        setRole(role);
        await expect(page.renderPage()).rejects.toThrow(/NEXT_REDIRECT:/);
      }
    });
  }
});
