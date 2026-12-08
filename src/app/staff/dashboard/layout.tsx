import { redirect } from "next/navigation";
import { getStaffSession, staffLogout } from "@/app/actions/auth";
import { getNotificationsForRole } from "@/lib/events";
import NotificationBell from "./NotificationBell";
import { StaffShell, type StaffNavItem } from "@/components/layout/StaffShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStaffSession();

  if (!session) {
    redirect("/staff/login");
  }

  const roleLower = session.role_name.toLowerCase();
  const isAdmin = roleLower === "admin";
  const isManager = roleLower === "manager";
  const isReceptionist = roleLower === "receptionist";
  const isHousekeeper = roleLower === "housekeeping";
  const isMaintenance = roleLower === "maintenance";
  const isDiningStaff = roleLower === "diningstaff";
  const isChef = roleLower === "chef";
  const isAccountant = roleLower === "accountant";
  const isInventoryStaff =
    roleLower === "inventorymanager" || roleLower === "inventorystaff";

  const roleLabel = isAdmin
    ? "Administrator"
    : isManager
    ? "Hotel Manager"
    : isReceptionist
    ? "Frontdesk Reception"
    : isMaintenance
    ? "Maintenance Staff"
    : isDiningStaff
    ? "Dining & POS Staff"
    : isChef
    ? "Kitchen Chef"
    : isAccountant
    ? "Accountant"
    : isInventoryStaff
    ? "Inventory & Purchasing"
    : "Housekeeping Staff";

  const navItems: StaffNavItem[] = [];

  if (isAdmin || isManager) {
    navItems.push({ href: "/staff/dashboard", label: "Overview" });
  }

  if (isAdmin || isManager || isReceptionist) {
    navItems.push({
      href: "/staff/dashboard/reservations",
      label: isReceptionist ? "Frontdesk & Check-in" : "Reservations & Stays",
    });
  }

  navItems.push({
    href: "/staff/dashboard/rooms",
    label: isHousekeeper
      ? "Room Cleanliness"
      : isMaintenance
      ? "Room Maintenance"
      : isReceptionist
      ? "Room Availability"
      : "Rooms & Inventory",
  });

  if (isAdmin || isManager || isHousekeeper) {
    navItems.push({
      href: "/staff/dashboard/housekeeping",
      label: isHousekeeper ? "My Cleaning Tasks" : "Housekeeping Tasks",
    });
  }

  if (isAdmin || isManager || isMaintenance) {
    navItems.push({
      href: "/staff/dashboard/maintenance",
      label: isMaintenance ? "Repair Requests" : "Maintenance",
    });
  }

  if (isAdmin || isManager || isReceptionist || isDiningStaff) {
    navItems.push({
      href: "/staff/dashboard/dining",
      label: "Dining POS & Breakfast",
    });
  }

  if (isAdmin || isManager || isChef || isDiningStaff) {
    navItems.push({
      href: "/staff/dashboard/kds",
      label: "Kitchen Display (KDS)",
    });
  }

  if (
    isAdmin ||
    isManager ||
    isChef ||
    isDiningStaff ||
    isAccountant ||
    isInventoryStaff ||
    isHousekeeper ||
    isMaintenance
  ) {
    navItems.push({
      href: "/staff/dashboard/inventory",
      label: "Inventory & Purchasing",
    });
  }

  if (isAdmin || isManager || isAccountant) {
    navItems.push({
      href: "/staff/dashboard/accounting",
      label: "Accounting & AP",
    });
    navItems.push({
      href: "/staff/dashboard/reports",
      label: "Financial Reports",
    });
  }

  if (isAdmin || isManager) {
    navItems.push({
      href: "/staff/dashboard/staff",
      label: isAdmin ? "Staff & Access Control" : "Staff Directory",
    });
    navItems.push({
      href: "/staff/dashboard/activity",
      label: "Activity History",
    });
  }

  const notifications = getNotificationsForRole(session.role_name);

  return (
    <StaffShell
      pageTitle={`Department Portal — ${roleLabel}`}
      roleLabel={roleLabel}
      staffName={session.full_name}
      navItems={navItems}
      headerActions={
        <NotificationBell
          notifications={notifications}
          role={session.role_name}
        />
      }
      onSignOut={
        <form action={staffLogout}>
          <button
            type="submit"
            className="w-full py-2 px-3 text-xs uppercase tracking-[0.1em] text-[#F7F4EE] bg-[#8C3B2B]/80 hover:bg-[#8C3B2B] border border-[#8C3B2B] rounded-[4px] transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </form>
      }
    >
      {children}
    </StaffShell>
  );
}
