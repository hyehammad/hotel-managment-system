import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetStaffSession, mockRevalidatePath } = vi.hoisted(() => ({
  mockGetStaffSession: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  getStaffSession: mockGetStaffSession,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

import { markNotificationRead } from "@/app/actions/staff";
import { addNotification, getNotificationsForRole } from "@/lib/events";

function setSessionRole(roleName: string | null) {
  if (!roleName) {
    mockGetStaffSession.mockResolvedValue(null);
    return;
  }
  mockGetStaffSession.mockResolvedValue({
    staff_id: 10,
    username: `user_${roleName.toLowerCase()}`,
    full_name: `Test ${roleName}`,
    role_id: 3,
    role_name: roleName,
  });
}

describe("Phase 4 Closeout — markNotificationRead Authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows authorized staff to mark their own role's notification as read", async () => {
    const hkNotif = addNotification(
      "housekeeping",
      "Room 105 Turnover",
      "Room 105 needs cleaning",
      "cleaning",
      "105"
    );
    expect(hkNotif.read).toBe(false);

    setSessionRole("Housekeeping");
    const res = await markNotificationRead(hkNotif.id);

    expect(res).toMatchObject({
      success: true,
      item: { id: hkNotif.id, read: true },
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/staff/dashboard");
    const list = getNotificationsForRole("Housekeeping");
    expect(list.find((n) => n.id === hkNotif.id)?.read).toBe(true);
  });

  it("allows any authenticated staff role to mark an 'all' broadcast notification as read", async () => {
    const broadcastNotif = addNotification(
      "all",
      "System Maintenance Window",
      "Scheduled maintenance at midnight",
      "system"
    );
    expect(broadcastNotif.read).toBe(false);

    setSessionRole("Chef");
    const res = await markNotificationRead(broadcastNotif.id);

    expect(res).toMatchObject({
      success: true,
      item: { id: broadcastNotif.id, read: true },
    });
  });

  it("rejects unauthorized roles attempting to mark another role's notification as read", async () => {
    const maintNotif = addNotification(
      "maintenance",
      "Boiler Pressure Alert",
      "Check boiler room pressure",
      "maintenance",
      "201"
    );
    expect(maintNotif.read).toBe(false);

    const unauthorizedRoles = ["Receptionist", "Housekeeping", "Chef", "DiningStaff", "Accountant", "InventoryStaff", "Admin", "Manager"];
    for (const role of unauthorizedRoles) {
      setSessionRole(role);
      await expect(markNotificationRead(maintNotif.id)).rejects.toThrow(/Access restricted/i);
    }

    // Verify notification remained unread and revalidatePath was never called
    expect(maintNotif.read).toBe(false);
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("fails securely for invalid or nonexistent notification IDs", async () => {
    setSessionRole("Receptionist");

    const emptyRes = await markNotificationRead("");
    expect(emptyRes).toEqual({
      success: false,
      error: "Invalid notification ID.",
      item: null,
    });

    const whitespaceRes = await markNotificationRead("   ");
    expect(whitespaceRes).toEqual({
      success: false,
      error: "Invalid notification ID.",
      item: null,
    });

    const missingRes = await markNotificationRead("notif-nonexistent-99999");
    expect(missingRes).toEqual({
      success: false,
      error: "Notification not found.",
      item: null,
    });

    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated or inactive staff (null session)", async () => {
    const hkNotif = addNotification(
      "housekeeping",
      "Room 108 Turnover",
      "Room 108 needs cleaning",
      "cleaning",
      "108"
    );

    setSessionRole(null);
    await expect(markNotificationRead(hkNotif.id)).rejects.toThrow(/Unauthorized/i);
    expect(hkNotif.read).toBe(false);
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
