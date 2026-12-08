import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const { mockStaffLogin, mockMarkRead, mockMarkAllRead } = vi.hoisted(() => ({
  mockStaffLogin: vi.fn(),
  mockMarkRead: vi.fn(),
  mockMarkAllRead: vi.fn(),
}));

vi.mock("@/app/actions/auth", () => ({
  staffLogin: mockStaffLogin,
}));

vi.mock("@/app/actions/staff", () => ({
  markNotificationRead: mockMarkRead,
  markAllStaffNotificationsRead: mockMarkAllRead,
}));

import LoginClient from "@/app/staff/login/LoginClient";
import NotificationBell from "@/app/staff/dashboard/NotificationBell";

describe("Phase 3 Component — LoginClient & NotificationBell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders LoginClient form with required username and password fields", () => {
    render(<LoginClient />);
    const userField = screen.getByLabelText(/staff username/i);
    const passField = screen.getByLabelText(/^password$/i);
    expect(userField).toBeRequired();
    expect(passField).toBeRequired();
    expect(screen.getByRole("button", { name: /access operations portal/i })).toBeEnabled();
  });

  it("NotificationBell opens dropdown, displays unread count, and marks all read", async () => {
    render(
      <NotificationBell
        role="Admin"
        notifications={[
          {
            id: "n-1",
            role: "admin",
            type: "online_booking",
            title: "New Reservation",
            message: "Booking pending approval",
            timestamp: "2026-12-01T10:00:00Z",
            read: false,
            link: "/staff/dashboard/reservations",
          },
        ]}
      />
    );

    const bellBtn = screen.getByRole("button");
    expect(bellBtn).toHaveTextContent("1");
    fireEvent.click(bellBtn);

    expect(screen.getByText("New Reservation")).toBeInTheDocument();
    const markAll = screen.getByRole("button", { name: /mark all read/i });
    fireEvent.click(markAll);
    expect(mockMarkAllRead).toHaveBeenCalledTimes(1);
  });
});
