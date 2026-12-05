import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "crypto";

const { mockCookiesGet, mockStaffFindUnique } = vi.hoisted(() => ({
  mockCookiesGet: vi.fn(),
  mockStaffFindUnique: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((p: string) => {
    throw new Error(`NEXT_REDIRECT:${p}`);
  }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    staff: {
      findUnique: mockStaffFindUnique,
      findFirst: vi.fn(),
    },
  },
}));

import { getStaffSession } from "@/app/actions/auth";

function makeSignedCookie(payloadObj: Record<string, unknown>, secret: string): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

describe("Phase 4 — Live Session Revalidation & Permission Change Propagation", () => {
  const secret = "development_session_secret_for_local_testing_only_32_bytes";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("immediately invalidates session when staff account is deactivated in DB", async () => {
    const cookieVal = makeSignedCookie(
      { staff_id: 5, username: "alice", full_name: "Alice", role_id: 1, role_name: "Admin" },
      secret
    );
    mockCookiesGet.mockReturnValue({ value: cookieVal });
    mockStaffFindUnique.mockResolvedValue({
      staff_id: 5,
      username: "alice",
      first_name: "Alice",
      last_name: "Smith",
      role_id: 1,
      is_active: false,
      roles: { role_name: "Admin" },
    });

    const session = await getStaffSession();
    expect(session).toBeNull();
  });

  it("immediately reflects role changes from DB even if cookie holds previous role", async () => {
    const cookieVal = makeSignedCookie(
      { staff_id: 5, username: "alice", full_name: "Alice", role_id: 1, role_name: "Admin" },
      secret
    );
    mockCookiesGet.mockReturnValue({ value: cookieVal });
    mockStaffFindUnique.mockResolvedValue({
      staff_id: 5,
      username: "alice",
      first_name: "Alice",
      last_name: "Smith",
      role_id: 4,
      is_active: true,
      roles: { role_name: "Housekeeping" },
    });

    const session = await getStaffSession();
    expect(session).not.toBeNull();
    expect(session?.role_name).toBe("Housekeeping");
    expect(session?.role_id).toBe(4);
  });

  it("rejects tampered session cookies without querying DB", async () => {
    mockCookiesGet.mockReturnValue({ value: "tampered.signature" });
    const session = await getStaffSession();
    expect(session).toBeNull();
    expect(mockStaffFindUnique).not.toHaveBeenCalled();
  });
});
