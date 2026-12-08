"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  toggleStaffActive,
  createStaffAccount,
  adminResetStaffPassword,
} from "@/app/actions/staff";
import {
  validatePersonName,
  validatePhoneNumber,
  validateEmail,
  validateStaffUsername,
  validateStaffPassword,
  sanitizePhoneInput,
} from "@/lib/validation";

interface StaffItem {
  staff_id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  username: string;
  email: string | null;
  phone: string | null;
  role_id: number;
  role_name: string;
  role_description: string | null;
  is_active: boolean;
  hire_date: string;
}

interface RoleOption {
  role_id: number;
  role_name: string;
  description: string | null;
}

export default function StaffClient({
  staffList,
  roles,
  currentUserRole,
}: {
  staffList: StaffItem[];
  roles: RoleOption[];
  currentUserRole: string;
}) {
  const [members, setMembers] = useState(staffList);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const router = useRouter();

  // Create Staff Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});
  const [createServerError, setCreateServerError] = useState<string | null>(null);

  const clearCreateFieldError = (field: string) => {
    setCreateFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Reset Password Modal
  const [resetModalStaff, setResetModalStaff] = useState<StaffItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [actingAdminPassword, setActingAdminPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const isAdmin = currentUserRole.toLowerCase() === "admin";
  const isManager = currentUserRole.toLowerCase() === "manager";
  const canManageStaff = isAdmin || isManager;
  const assignableRoles = isAdmin
    ? roles
    : roles.filter((r) => r.role_name.toLowerCase() !== "admin");

  const handleOpenResetModal = (staff: StaffItem) => {
    setResetModalStaff(staff);
    setNewPassword("");
    setConfirmPassword("");
    setActingAdminPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResetError(null);
  };

  const handleCloseResetModal = () => {
    setResetModalStaff(null);
    setNewPassword("");
    setConfirmPassword("");
    setActingAdminPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResetError(null);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalStaff) return;
    setResetError(null);

    if (newPassword.length < 12) {
      setResetError("Password must be at least 12 characters long.");
      return;
    }
    if (newPassword.length > 128) {
      setResetError("Password cannot exceed 128 characters.");
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      setResetError("Password must contain at least one uppercase letter (A-Z).");
      return;
    }
    if (!/[a-z]/.test(newPassword)) {
      setResetError("Password must contain at least one lowercase letter (a-z).");
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      setResetError("Password must contain at least one number (0-9).");
      return;
    }
    if (!/[^A-Za-z0-9]/.test(newPassword)) {
      setResetError("Password must contain at least one special character.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match. Please verify confirmation.");
      return;
    }

    if (resetModalStaff.role_name.toLowerCase() === "admin" && !actingAdminPassword.trim()) {
      setResetError("Your current Admin password is required to reset an Admin account password.");
      return;
    }

    startTransition(async () => {
      const res = await adminResetStaffPassword(
        resetModalStaff.staff_id,
        newPassword,
        actingAdminPassword || undefined
      );
      if (res.success) {
        setMessage({
          type: "success",
          text: `Password for ${resetModalStaff.full_name} (@${resetModalStaff.username}) was reset successfully.`,
        });
        handleCloseResetModal();
        router.refresh();
      } else {
        setResetError(res.error || "Failed to reset password.");
      }
    });
  };

  const handleToggle = (staffId: number, currentStatus: boolean) => {
    setMessage(null);
    startTransition(async () => {
      const res = await toggleStaffActive(staffId);
      if (res.success) {
        setMembers((prev) =>
          prev.map((m) =>
            m.staff_id === staffId ? { ...m, is_active: !currentStatus } : m
          )
        );
        setMessage({
          type: "success",
          text: `Staff account #${staffId} status updated.`,
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to update staff status." });
      }
    });
  };

  const handleCreateStaff = (formData: FormData) => {
    setMessage(null);
    setCreateServerError(null);
    const fn = (formData.get("firstName") as string) || newFirstName;
    const ln = (formData.get("lastName") as string) || newLastName;
    const un = (formData.get("username") as string) || newUsername;
    const pwd = (formData.get("password") as string) || createPassword;
    const email = (formData.get("email") as string) || newEmail;
    const phone = (formData.get("phone") as string) || newPhone;

    const errors: Record<string, string> = {};
    const fnCheck = validatePersonName(fn, "First name", 50);
    if (!fnCheck.isValid) errors.firstName = fnCheck.error || "Invalid first name.";

    const lnCheck = validatePersonName(ln, "Last name", 50);
    if (!lnCheck.isValid) errors.lastName = lnCheck.error || "Invalid last name.";

    const unCheck = validateStaffUsername(un);
    if (!unCheck.isValid) errors.username = unCheck.error || "Invalid username.";

    const pwdCheck = validateStaffPassword(pwd);
    if (!pwdCheck.isValid) errors.password = pwdCheck.error || "Invalid password.";

    if (phone && phone.trim()) {
      const phoneCheck = validatePhoneNumber(phone, "Phone number", false);
      if (!phoneCheck.isValid) errors.phone = phoneCheck.error || "Invalid phone number.";
    }
    if (email && email.trim()) {
      const emailCheck = validateEmail(email, "Email address", false);
      if (!emailCheck.isValid) errors.email = emailCheck.error || "Invalid email address.";
    }

    if (Object.keys(errors).length > 0) {
      setCreateFieldErrors(errors);
      return;
    }
    setCreateFieldErrors({});

    startTransition(async () => {
      const res = await createStaffAccount(formData);
      if (res.success) {
        setMessage({
          type: "success",
          text: "New staff account created successfully with Argon2id credentials.",
        });
        setCreateModalOpen(false);
        setNewFirstName("");
        setNewLastName("");
        setNewUsername("");
        setCreatePassword("");
        setNewEmail("");
        setNewPhone("");
        setCreateFieldErrors({});
        setCreateServerError(null);
      } else {
        setCreateServerError(res.error || "Failed to create staff account.");
      }
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1E1D1B] flex items-center gap-3">
            
            {isAdmin ? "Staff & Access Control Management" : "Hotel Staff Directory"}
          </h1>
          <p className="text-sm text-[#5C574F] mt-1">
            {isAdmin
              ? "Comprehensive administration of hotel staff accounts, system credentials, and active permissions."
              : "Overview of registered hotel staff members, assigned departments, and contact information."}
          </p>
        </div>

        {canManageStaff && (
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2.5 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] text-[#F7F4EE] font-semibold text-xs transition  flex items-center gap-2 cursor-pointer self-start sm:self-auto"
          >
            
            Create Staff Account
          </button>
        )}
      </div>

      {message && (
        <div
          className={`p-4 rounded-[4px] border text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-[#3F5E4D]/10 border-[#3F5E4D]/35 text-[#3F5E4D]"
              : "bg-[#8C3B2B]/10 border-[#8C3B2B]/35 text-[#8C3B2B]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Staff Roster Table */}
      <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
              <tr>
                <th className="py-3.5 px-4">Staff ID</th>
                <th className="py-3.5 px-4">Staff Member</th>
                <th className="py-3.5 px-4">Role &amp; Permissions</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Hire Date</th>
                <th className="py-3.5 px-4">Status</th>
                {canManageStaff && <th className="py-3.5 px-4 text-right">Access Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6CEC0]">
              {members.map((s) => {
                const roleLower = s.role_name.toLowerCase();
                const isSystem = s.staff_id === 1;

                return (
                  <tr key={s.staff_id} className="hover:bg-[#E6DFD1] transition">
                    <td className="py-4 px-4 font-mono font-medium text-[#745A36]">
                      #{s.staff_id}
                    </td>

                    <td className="py-4 px-4">
                      <div className="font-semibold text-[#1E1D1B] flex items-center gap-2">
                        {s.full_name}
                      </div>
                      <div className="text-xs text-[#5C574F] font-mono">
                        @{s.username}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          roleLower === "admin"
                            ? "bg-[#8C3B2B]/10 text-[#8C3B2B] border border-[#8C3B2B]/35"
                            : roleLower === "manager"
                            ? "bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40"
                            : roleLower === "receptionist"
                            ? "bg-[#14213D]/10 text-[#14213D] border border-[#14213D]/30"
                            : roleLower === "maintenance"
                            ? "bg-[#9A6B2F]/10 text-[#9A6B2F] border border-[#9A6B2F]/35"
                            : "bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35"
                        }`}
                      >
                        {s.role_name}
                      </span>
                      <div className="text-[11px] text-[#5C574F] mt-1 max-w-xs truncate">
                        {s.role_description}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-xs">
                      {s.phone && (
                        <div className="flex items-center gap-1.5 text-[#1E1D1B]">
                          
                          {s.phone}
                        </div>
                      )}
                      {s.email && (
                        <div className="flex items-center gap-1.5 text-[#5C574F] mt-0.5">
                          
                          {s.email}
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-4 text-xs text-[#5C574F] font-mono">
                      {s.hire_date}
                    </td>

                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          s.is_active
                            ? "bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35"
                            : "bg-[#8C3B2B]/10 text-[#8C3B2B] border border-[#8C3B2B]/35"
                        }`}
                      >
                        {s.is_active ? "Active" : "Disabled"}
                      </span>
                    </td>

                    {canManageStaff && (
                      <td className="py-4 px-4 text-right">
                        {isSystem || (!isAdmin && roleLower === "admin") ? (
                          <span className="text-[11px] text-[#5C574F] italic">
                            {isSystem ? "System Lock" : "Admin Protected"}
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            {isAdmin && s.is_active && (
                              <button
                                onClick={() => handleOpenResetModal(s)}
                                disabled={isPending}
                                className="px-2.5 py-1.5 rounded-[4px] text-xs font-semibold bg-[#9A7B4F]/10 hover:bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                                title={`Reset password for @${s.username}`}
                              >
                                
                                Reset Password
                              </button>
                            )}
                            <button
                              onClick={() => handleToggle(s.staff_id, s.is_active)}
                              disabled={isPending}
                              className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                                s.is_active
                                  ? "bg-[#E6DFD1] hover:bg-[#8C3B2B]/10 text-[#1E1D1B] hover:text-[#8C3B2B] border border-[#D6CEC0] hover:border-[#8C3B2B]/35"
                                  : "bg-emerald-500 hover:bg-[#3F5E4D] text-[#F7F4EE]"
                              }`}
                            >
                              {s.is_active ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Staff Account Modal (Admin Exclusive) */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          onKeyDown={(e) => {
            if (e.key === "Escape") setCreateModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-staff-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-6"
          >
            <h3
              id="create-staff-title"
              className="text-lg font-bold text-[#1E1D1B] font-serif flex items-center gap-2"
            >
              Create Staff Account
            </h3>
            <p className="text-xs text-[#5C574F] mt-1">
              Add a new staff member and assign their departmental role and system credentials.
            </p>

            {createServerError && (
              <div
                role="alert"
                className="mt-3 p-3 rounded-[4px] bg-[#8C3B2B]/10 border border-[#8C3B2B]/35 text-[#8C3B2B] text-xs"
              >
                {createServerError}
              </div>
            )}

            <form action={handleCreateStaff} noValidate className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="create-firstName" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    First Name
                  </label>
                  <input
                    id="create-firstName"
                    name="firstName"
                    type="text"
                    required
                    aria-invalid={Boolean(createFieldErrors.firstName)}
                    value={newFirstName}
                    onChange={(e) => {
                      clearCreateFieldError("firstName");
                      setNewFirstName(e.target.value.replace(/[\d\p{N}]/gu, ""));
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      clearCreateFieldError("firstName");
                      const text = e.clipboardData.getData("text").replace(/[\d\p{N}]/gu, "");
                      setNewFirstName((prev) => (prev + text).slice(0, 50));
                    }}
                    placeholder="e.g. Tariq"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                  {createFieldErrors.firstName && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="create-lastName" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Last Name
                  </label>
                  <input
                    id="create-lastName"
                    name="lastName"
                    type="text"
                    required
                    aria-invalid={Boolean(createFieldErrors.lastName)}
                    value={newLastName}
                    onChange={(e) => {
                      clearCreateFieldError("lastName");
                      setNewLastName(e.target.value.replace(/[\d\p{N}]/gu, ""));
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      clearCreateFieldError("lastName");
                      const text = e.clipboardData.getData("text").replace(/[\d\p{N}]/gu, "");
                      setNewLastName((prev) => (prev + text).slice(0, 50));
                    }}
                    placeholder="e.g. Khan"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                  {createFieldErrors.lastName && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.lastName}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="create-username" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Username
                  </label>
                  <input
                    id="create-username"
                    name="username"
                    type="text"
                    required
                    aria-invalid={Boolean(createFieldErrors.username)}
                    value={newUsername}
                    onChange={(e) => {
                      clearCreateFieldError("username");
                      setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_\-\.]/g, "").slice(0, 30));
                    }}
                    placeholder="e.g. tkhan"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D] font-mono"
                  />
                  {createFieldErrors.username && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.username}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="create-password" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Temporary Password
                  </label>
                  <div className="relative">
                    <input
                      id="create-password"
                      name="password"
                      type={showCreatePassword ? "text" : "password"}
                      required
                      aria-invalid={Boolean(createFieldErrors.password)}
                      value={createPassword}
                      onChange={(e) => {
                        clearCreateFieldError("password");
                        setCreatePassword(e.target.value);
                      }}
                      placeholder="••••••••••••"
                      className="w-full p-2.5 pr-16 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword((prev) => !prev)}
                      aria-label={showCreatePassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#745A36] hover:text-[#1E1D1B] focus:outline-none"
                    >
                      {showCreatePassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {createFieldErrors.password && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.password}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="create-roleId" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Departmental Role
                </label>
                <select
                  id="create-roleId"
                  name="roleId"
                  required
                  defaultValue=""
                  className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                >
                  <option value="" disabled>
                    -- Select Departmental Role --
                  </option>
                  {assignableRoles.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {r.role_name} — {r.description}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="create-email" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Email Address
                  </label>
                  <input
                    id="create-email"
                    name="email"
                    type="email"
                    aria-invalid={Boolean(createFieldErrors.email)}
                    value={newEmail}
                    onChange={(e) => {
                      clearCreateFieldError("email");
                      setNewEmail(e.target.value);
                    }}
                    placeholder="tkhan@hotel.com"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                  {createFieldErrors.email && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="create-phone" className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Phone Number
                  </label>
                  <input
                    id="create-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    aria-invalid={Boolean(createFieldErrors.phone)}
                    value={newPhone}
                    onChange={(e) => {
                      clearCreateFieldError("phone");
                      setNewPhone(sanitizePhoneInput(e.target.value));
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      clearCreateFieldError("phone");
                      const text = sanitizePhoneInput(e.clipboardData.getData("text"));
                      setNewPhone(text);
                    }}
                    placeholder="03001234567 or +923001234567"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D] font-mono"
                  />
                  {createFieldErrors.phone && (
                    <p role="alert" className="mt-1 text-xs text-[#8C3B2B]">
                      {createFieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#D6CEC0] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] hover:bg-[#D6CEC0] text-[#1E1D1B] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] disabled:opacity-50 text-[#F7F4EE] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                >
                  {isPending ? "Creating Account..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Staff Password Modal (Admin Exclusive) */}
      {resetModalStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 ">
          <div className="w-full max-w-lg rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-6 ">
            <div className="flex items-center justify-between pb-3 border-b border-[#D6CEC0]">
              <h3 className="text-lg font-bold text-[#1E1D1B] font-serif flex items-center gap-2">
                
                Reset Staff Password
              </h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#E6DFD1] text-[#1E1D1B] font-mono">
                Staff ID #{resetModalStaff.staff_id}
              </span>
            </div>

            {/* Target Account Summary */}
            <div className="mt-4 p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#1E1D1B]">{resetModalStaff.full_name}</p>
                <p className="text-xs text-[#5C574F] font-mono">@{resetModalStaff.username}</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-md bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40 font-medium">
                {resetModalStaff.role_name}
              </span>
            </div>

            {resetError && (
              <div className="mt-4 p-3 rounded-[4px] bg-[#8C3B2B]/10 border border-[#8C3B2B]/35 text-[#8C3B2B] text-xs flex items-center gap-2">
                
                <span>{resetError}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
              {/* Admin Verification when resetting an Admin account */}
              {resetModalStaff.role_name.toLowerCase() === "admin" && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C3B2B] mb-1">
                    Your Current Admin Password (Required)
                  </label>
                  <input
                    type="password"
                    value={actingAdminPassword}
                    onChange={(e) => setActingAdminPassword(e.target.value)}
                    required
                    placeholder="Verify your own Admin password"
                    className="w-full p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#8C3B2B]/50 text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                </div>
              )}

              {/* New Password Input */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="Enter new strong password"
                    className="w-full p-2.5 pr-10 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C574F] hover:text-[#1E1D1B] transition"
                    title={showNewPassword ? "Hide password" : "Show password"}
                  >
                    {showNewPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* Confirm Password Input */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="w-full p-2.5 pr-10 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C574F] hover:text-[#1E1D1B] transition"
                    title={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* Password Policy Guidelines */}
              <div className="p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-xs space-y-1.5">
                <p className="font-semibold text-[#1E1D1B] flex items-center gap-1.5">
                  
                  Security Policy Requirements:
                </p>
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  <span className={newPassword.length >= 12 && newPassword.length <= 128 ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • 12 to 128 characters
                  </span>
                  <span className={/[A-Z]/.test(newPassword) ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • 1+ uppercase letter
                  </span>
                  <span className={/[a-z]/.test(newPassword) ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • 1+ lowercase letter
                  </span>
                  <span className={/[0-9]/.test(newPassword) ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • 1+ digit (0-9)
                  </span>
                  <span className={/[^A-Za-z0-9]/.test(newPassword) ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • 1+ special symbol
                  </span>
                  <span className={newPassword.length > 0 && newPassword === confirmPassword ? "text-[#3F5E4D]" : "text-[#5C574F]"}>
                    • Passwords match
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#D6CEC0] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseResetModal}
                  disabled={isPending}
                  className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] hover:bg-[#D6CEC0] text-[#1E1D1B] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] disabled:opacity-50 text-[#F7F4EE] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                >
                  {isPending ? "Resetting Password..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
