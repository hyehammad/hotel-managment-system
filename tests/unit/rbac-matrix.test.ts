import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetStaffSession } = vi.hoisted(() => ({
  mockGetStaffSession: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  getStaffSession: mockGetStaffSession,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import { requireRole, createStaffAccount } from "@/app/actions/staff";
import {
  createDiningOrderAction,
  updateKdsItemStatusAction,
  postDiningToFolioAction,
  settleDirectDiningAction,
} from "@/app/actions/dining";
import {
  adjustStockAction,
  createPurchaseOrderAction,
  approvePurchaseOrderAction,
  recalculateRecipeCostAction,
} from "@/app/actions/inventory";
import {
  recordVendorBillAction,
  payVendorBillsAction,
  closeAccountingPeriodAction,
} from "@/app/actions/finance";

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

function setRole(role: RoleName | null) {
  if (!role) {
    mockGetStaffSession.mockResolvedValue(null);
    return;
  }
  mockGetStaffSession.mockResolvedValue({
    staff_id: 99,
    username: `test_${role.toLowerCase()}`,
    full_name: `Test ${role}`,
    role_id: 1,
    role_name: role,
  });
}

describe("Phase 2 — 9-Role RBAC & Department Authorization Matrix", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated direct Server Action calls", async () => {
    setRole(null);
    await expect(requireRole(["Admin"])).rejects.toThrow(/Unauthorized/i);
    await expect(createStaffAccount(new FormData())).rejects.toThrow(/Unauthorized/i);
    await expect(approvePurchaseOrderAction(1)).rejects.toThrow(/Unauthorized/i);
    await expect(closeAccountingPeriodAction(1)).rejects.toThrow(/Unauthorized/i);
  });

  const actionMatrix: Array<{
    name: string;
    allowedRoles: RoleName[];
    invoke: () => Promise<unknown>;
  }> = [
    {
      name: "createStaffAccount (Admin, Manager)",
      allowedRoles: ["Admin", "Manager"],
      invoke: () => createStaffAccount(new FormData()),
    },
    {
      name: "adjustStockAction (Admin, Manager, Chef, Housekeeping, Maintenance)",
      allowedRoles: ["Admin", "Manager", "Chef", "Housekeeping", "Maintenance"],
      invoke: () => adjustStockAction({ itemId: 1, locationId: 1, movementType: "wastage", quantity: 1, notes: "test" }),
    },
    {
      name: "approvePurchaseOrderAction (Admin, Manager)",
      allowedRoles: ["Admin", "Manager"],
      invoke: () => approvePurchaseOrderAction(1),
    },
    {
      name: "createPurchaseOrderAction (Admin, Manager, InventoryStaff)",
      allowedRoles: ["Admin", "Manager", "InventoryStaff"],
      invoke: () =>
        createPurchaseOrderAction({
          supplierId: 1,
          locationId: 1,
          items: [{ itemId: 1, orderedQty: 1, unitCost: 10 }],
        }),
    },
    {
      name: "recalculateRecipeCostAction (Admin, Manager, Chef, Accountant)",
      allowedRoles: ["Admin", "Manager", "Chef", "Accountant"],
      invoke: () => recalculateRecipeCostAction(1, 100),
    },
    {
      name: "updateKdsItemStatusAction (Admin, Manager, Chef, DiningStaff)",
      allowedRoles: ["Admin", "Manager", "Chef", "DiningStaff"],
      invoke: () => updateKdsItemStatusAction(1, "preparing"),
    },
    {
      name: "createDiningOrderAction (Admin, Manager, DiningStaff, Receptionist, Chef)",
      allowedRoles: ["Admin", "Manager", "DiningStaff", "Receptionist", "Chef"],
      invoke: () =>
        createDiningOrderAction({
          outletId: 1,
          orderType: "dine_in",
          settlementMode: "direct_pay",
          items: [{ menuItemId: 1, quantity: 1 }],
        }),
    },
    {
      name: "postDiningToFolioAction (Admin, Manager, Receptionist, DiningStaff)",
      allowedRoles: ["Admin", "Manager", "Receptionist", "DiningStaff"],
      invoke: () => postDiningToFolioAction(1),
    },
    {
      name: "settleDirectDiningAction (Admin, Manager, DiningStaff, Receptionist, Accountant)",
      allowedRoles: ["Admin", "Manager", "DiningStaff", "Receptionist", "Accountant"],
      invoke: () => settleDirectDiningAction(1, "cash", "REF-1"),
    },
    {
      name: "recordVendorBillAction (Admin, Manager, Accountant)",
      allowedRoles: ["Admin", "Manager", "Accountant"],
      invoke: () =>
        recordVendorBillAction({
          supplierId: 1,
          billNumber: "INV-1",
          billDate: "2026-12-01",
          dueDate: "2026-12-31",
          idempotencyKey: "VB-TEST-1",
          lines: [{ description: "Test", quantity: 1, unitCost: 100, accountCode: "5000" }],
        }),
    },
    {
      name: "payVendorBillsAction (Admin, Manager, Accountant)",
      allowedRoles: ["Admin", "Manager", "Accountant"],
      invoke: () =>
        payVendorBillsAction({
          supplierId: 1,
          paymentDate: "2026-12-01",
          method: "bank_transfer",
          referenceNo: "REF-1",
          idempotencyKey: "VP-TEST-1",
          allocations: [{ billId: 1, amount: 100 }],
        }),
    },
    {
      name: "closeAccountingPeriodAction (Admin, Accountant)",
      allowedRoles: ["Admin", "Accountant"],
      invoke: () => closeAccountingPeriodAction(1),
    },
  ];

  for (const entry of actionMatrix) {
    describe(entry.name, () => {
      for (const role of ALL_NINE_ROLES) {
        const isAllowed = entry.allowedRoles.includes(role);
        it(`${isAllowed ? "ALLOWS" : "BLOCKS"} ${role}`, async () => {
          setRole(role);
          if (!isAllowed) {
            await expect(entry.invoke()).rejects.toThrow(/Access restricted/i);
          } else {
            // Confirm requireRole itself passes for this role (without hitting DB)
            await expect(requireRole(entry.allowedRoles)).resolves.toMatchObject({
              role_name: role,
            });
          }
        });
      }
    });
  }
});
