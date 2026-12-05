import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetStaffSession,
  mockStaffFindUnique,
  mockStaffFindFirst,
  mockStaffCreate,
  mockRolesFindUnique,
  mockExpireOverdue,
} = vi.hoisted(() => ({
  mockGetStaffSession: vi.fn(),
  mockStaffFindUnique: vi.fn(),
  mockStaffFindFirst: vi.fn(),
  mockStaffCreate: vi.fn(),
  mockRolesFindUnique: vi.fn(),
  mockExpireOverdue: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  getStaffSession: mockGetStaffSession,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    staff: {
      findUnique: mockStaffFindUnique,
      findFirst: mockStaffFindFirst,
      create: mockStaffCreate,
    },
    roles: {
      findUnique: mockRolesFindUnique,
    },
  },
}));

vi.mock("@/lib/expiry-cron", () => ({
  expireOverdueReservations: mockExpireOverdue,
}));

import { createStaffAccount } from "@/app/actions/staff";
import { GET as cronExpiryGet } from "@/app/api/cron/expiry/route";

describe("Phase 2 — Staff Account Integrity & Cron Endpoint Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetStaffSession.mockResolvedValue({
      staff_id: 2,
      username: "admin",
      full_name: "System Administrator",
      role_id: 1,
      role_name: "Admin",
    });
  });

  it("createStaffAccount rejects missing required fields", async () => {
    const fd = new FormData();
    fd.set("username", "chef_test");
    const res = await createStaffAccount(fd);
    expect(res).toEqual({ success: false, error: "Please provide all required fields." });
  });

  it("createStaffAccount rejects duplicate username cleanly", async () => {
    mockStaffFindUnique.mockResolvedValue({ staff_id: 5, username: "chef_test" });
    const fd = new FormData();
    fd.set("username", "chef_test");
    fd.set("password", "StrongPass1!");
    fd.set("firstName", "Tariq");
    fd.set("lastName", "Mahmood");
    fd.set("roleId", "7");

    const res = await createStaffAccount(fd);
    expect(res).toEqual({ success: false, error: "Username 'chef_test' is already in use." });
    expect(mockStaffCreate).not.toHaveBeenCalled();
  });

  it("createStaffAccount rejects duplicate email (case-insensitive)", async () => {
    mockStaffFindUnique.mockResolvedValue(null);
    mockStaffFindFirst.mockResolvedValue({ staff_id: 9, email: "chef@aurelmont.com" });
    const fd = new FormData();
    fd.set("username", "chef_new");
    fd.set("password", "StrongPass1!");
    fd.set("firstName", "Tariq");
    fd.set("lastName", "Mahmood");
    fd.set("email", "CHEF@Aurelmont.COM");
    fd.set("roleId", "7");

    const res = await createStaffAccount(fd);
    expect(res).toEqual({ success: false, error: "Email 'chef@aurelmont.com' is already in use." });
    expect(mockStaffCreate).not.toHaveBeenCalled();
  });

  it("createStaffAccount rejects non-existent or invalid roleId cleanly", async () => {
    mockStaffFindUnique.mockResolvedValue(null);
    mockStaffFindFirst.mockResolvedValue(null);
    mockRolesFindUnique.mockResolvedValue(null);
    const fd = new FormData();
    fd.set("username", "chef_new");
    fd.set("password", "StrongPass1!");
    fd.set("firstName", "Tariq");
    fd.set("lastName", "Mahmood");
    fd.set("roleId", "9999");

    const res = await createStaffAccount(fd);
    expect(res).toEqual({
      success: false,
      error: "Selected role does not exist or is not assignable.",
    });
    expect(mockStaffCreate).not.toHaveBeenCalled();
  });

  describe("/api/cron/expiry security", () => {
    const origSecret = process.env.CRON_SECRET;
    const origEnv = process.env.NODE_ENV;

    beforeEach(() => {
      process.env.CRON_SECRET = "super-secret-cron-token-32-bytes";
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      mockExpireOverdue.mockResolvedValue({ expiredCount: 0 });
    });

    it("fails closed (500) when CRON_SECRET is missing in production", async () => {
      delete process.env.CRON_SECRET;
      const req = new Request("http://localhost/api/cron/expiry");
      const res = await cronExpiryGet(req);
      expect(res.status).toBe(500);
      process.env.CRON_SECRET = origSecret;
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
    });

    it("rejects missing or invalid cron credentials with 401", async () => {
      const req1 = new Request("http://localhost/api/cron/expiry");
      expect((await cronExpiryGet(req1)).status).toBe(401);

      const req2 = new Request("http://localhost/api/cron/expiry", {
        headers: { authorization: "Bearer wrong-secret" },
      });
      expect((await cronExpiryGet(req2)).status).toBe(401);
      process.env.CRON_SECRET = origSecret;
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
    });

    it("accepts valid Bearer or x-cron-secret and executes expiry", async () => {
      const req = new Request("http://localhost/api/cron/expiry", {
        headers: { authorization: "Bearer super-secret-cron-token-32-bytes" },
      });
      const res = await cronExpiryGet(req);
      expect(res.status).toBe(200);
      expect(mockExpireOverdue).toHaveBeenCalledTimes(1);
      process.env.CRON_SECRET = origSecret;
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
    });
  });
});
