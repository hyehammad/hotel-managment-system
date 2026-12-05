import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const { mockCreateStaffAccount, mockToggleStaffActive, mockAdminResetStaffPassword } = vi.hoisted(() => ({
  mockCreateStaffAccount: vi.fn(),
  mockToggleStaffActive: vi.fn(),
  mockAdminResetStaffPassword: vi.fn(),
}));

vi.mock("@/app/actions/staff", () => ({
  createStaffAccount: mockCreateStaffAccount,
  toggleStaffActive: mockToggleStaffActive,
  adminResetStaffPassword: mockAdminResetStaffPassword,
}));

import StaffClient from "@/app/staff/dashboard/staff/StaffClient";

const sampleStaff = [
  {
    staff_id: 2,
    username: "admin",
    first_name: "System",
    last_name: "Administrator",
    full_name: "System Administrator",
    email: "admin@aurelmonthouse.com",
    phone: "+923001112233",
    role_id: 1,
    role_name: "Admin",
    role_description: "System Administrator",
    is_active: true,
    hire_date: "2026-01-01",
  },
];

const sampleRoles = [
  { role_id: 1, role_name: "Admin", description: "System Administrator" },
  { role_id: 7, role_name: "Chef", description: "Kitchen Display & Recipes" },
];

describe("Phase 3 Component — StaffClient Create Modal & Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays multiple inline field errors inside the modal dialog and clears each error when corrected", async () => {
    render(
      <StaffClient
        staffList={sampleStaff}
        roles={sampleRoles}
        currentUserRole="Admin"
      />
    );

    // Open Create Staff modal
    fireEvent.click(screen.getByRole("button", { name: /create staff account/i }));
    const dialog = screen.getByRole("dialog", { name: /create staff account/i });
    expect(dialog).toBeInTheDocument();

    // Submit empty/invalid form directly
    fireEvent.change(within(dialog).getByLabelText(/temporary password/i), {
      target: { value: "short" },
    });
    fireEvent.change(within(dialog).getByLabelText(/email address/i), {
      target: { value: "bad-email" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /create account/i }));

    // Multiple inline errors appear INSIDE the modal dialog (not hidden behind overlay)
    const alerts = within(dialog).getAllByRole("alert");
    expect(alerts.length).toBeGreaterThanOrEqual(4);
    expect(within(dialog).getByLabelText(/first name/i)).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText(/temporary password/i)).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText(/email address/i)).toHaveAttribute("aria-invalid", "true");

    // Correcting First Name clears its error while other errors remain
    fireEvent.change(within(dialog).getByLabelText(/first name/i), {
      target: { value: "Tariq" },
    });
    expect(within(dialog).getByLabelText(/first name/i)).toHaveAttribute("aria-invalid", "false");
    expect(within(dialog).getByLabelText(/temporary password/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("renders server-side errors (e.g. duplicate username) inside the modal overlay", async () => {
    mockCreateStaffAccount.mockResolvedValue({
      success: false,
      error: "Username 'tkhan' is already in use.",
    });

    render(
      <StaffClient
        staffList={sampleStaff}
        roles={sampleRoles}
        currentUserRole="Admin"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /create staff account/i }));
    const dialog = screen.getByRole("dialog", { name: /create staff account/i });

    fireEvent.change(within(dialog).getByLabelText(/first name/i), { target: { value: "Tariq" } });
    fireEvent.change(within(dialog).getByLabelText(/last name/i), { target: { value: "Khan" } });
    fireEvent.change(within(dialog).getByLabelText(/username/i), { target: { value: "tkhan" } });
    fireEvent.change(within(dialog).getByLabelText(/temporary password/i), { target: { value: "StrongPass1!" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(within(dialog).getByText("Username 'tkhan' is already in use.")).toBeInTheDocument();
    });
  });

  it("closes modal on Escape key press", () => {
    render(
      <StaffClient
        staffList={sampleStaff}
        roles={sampleRoles}
        currentUserRole="Admin"
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /create staff account/i }));
    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
