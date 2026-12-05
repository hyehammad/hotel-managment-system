import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getDashboardStats,
  getSeriousEscalatedIssues,
  getActiveCheckedInStays,
} from "@/app/actions/staff";
import { getStaffSession } from "@/app/actions/auth";
import { formatPKR } from "@/lib/brand";
import {
  BrandBadge,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";
import SeriousIssuesReview from "./SeriousIssuesReview";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage({
  searchParams,
}: {
  searchParams?: Promise<{ escalationId?: string }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (roleLower === "housekeeping") {
    redirect("/staff/dashboard/housekeeping");
  } else if (roleLower === "maintenance") {
    redirect("/staff/dashboard/maintenance");
  } else if (roleLower === "receptionist") {
    redirect("/staff/dashboard/reservations");
  } else if (roleLower === "diningstaff") {
    redirect("/staff/dashboard/dining");
  } else if (roleLower === "chef") {
    redirect("/staff/dashboard/kds");
  } else if (roleLower === "accountant") {
    redirect("/staff/dashboard/accounting");
  } else if (roleLower === "inventorymanager" || roleLower === "inventorystaff") {
    redirect("/staff/dashboard/inventory");
  } else if (roleLower !== "admin" && roleLower !== "manager") {
    redirect("/staff/login");
  }

  const params = searchParams ? await searchParams : {};

  const [stats, seriousIssues, activeStays] = await Promise.all([
    getDashboardStats(),
    getSeriousEscalatedIssues(),
    getActiveCheckedInStays(),
  ]);

  const occupancyRate =
    stats.rooms.total > 0
      ? Math.round((stats.rooms.occupied / stats.rooms.total) * 100)
      : 0;

  const isAdmin = roleLower === "admin";

  return (
    <div className="space-y-8">
      {/* Executive Welcome Header */}
      <BrandSurface
        tone="stone"
        className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <BrandBadge status="bronze">
            {isAdmin
              ? "Administrator System Oversight"
              : "General Manager Operations"}
          </BrandBadge>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Welcome back, {session.full_name}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C574F] max-w-2xl">
            {isAdmin
              ? "Complete oversight of hotel operations, room statuses, staff accounts, financial transactions, and audit trails."
              : "Operations overview covering daily occupancy, room turnaround, reservations, and staff activity."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/staff/dashboard/reservations"
            className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#14213D] text-[#F7F4EE] hover:bg-[#1C2D52] rounded-[4px] transition-colors"
          >
            Manage Bookings
          </Link>
          <Link
            href="/staff/dashboard/dining"
            className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#F7F4EE] text-[#1E1D1B] border border-[#D6CEC0] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
          >
            Dining POS
          </Link>
          <Link
            href="/staff/dashboard/inventory"
            className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#F7F4EE] text-[#1E1D1B] border border-[#D6CEC0] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
          >
            Inventory
          </Link>
          <Link
            href="/staff/dashboard/accounting"
            className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#F7F4EE] text-[#1E1D1B] border border-[#D6CEC0] hover:bg-[#E6DFD1] rounded-[4px] transition-colors"
          >
            Accounting &amp; AP
          </Link>
          <Link
            href="/staff/dashboard/reports"
            className="px-4 py-2.5 text-xs uppercase tracking-[0.1em] font-medium bg-[#9A7B4F] text-[#F7F4EE] hover:bg-[#866A42] rounded-[4px] transition-colors"
          >
            Financial Reports
          </Link>
        </div>
      </BrandSurface>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y sm:divide-y-0 sm:divide-x divide-[#D6CEC0]">
        <div className="p-5 flex flex-col justify-between gap-3">
          <span className="text-[11px] uppercase tracking-[0.12em] text-[#745A36] font-medium">
            Pending Approvals
          </span>
          <div className="flex items-baseline gap-2 ah-tabular">
            <span className="font-serif text-3xl text-[#1E1D1B]">
              {stats.reservations.pending}
            </span>
            <span className="text-xs text-[#5C574F]">needs review</span>
          </div>
          <Link
            href="/staff/dashboard/reservations?status=pending"
            className="text-xs text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
          >
            Review pending →
          </Link>
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <span className="text-[11px] uppercase tracking-[0.12em] text-[#3F5E4D] font-medium">
            Active Stays
          </span>
          <div className="flex items-baseline gap-2 ah-tabular">
            <span className="font-serif text-3xl text-[#1E1D1B]">
              {activeStays.length}
            </span>
            <span className="text-xs text-[#5C574F]">guests checked in</span>
          </div>
          <Link
            href="/staff/dashboard/reservations?view=occupied"
            className="text-xs text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
          >
            View active stays →
          </Link>
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <span className="text-[11px] uppercase tracking-[0.12em] text-[#14213D] font-medium">
            Occupancy Rate
          </span>
          <div className="flex items-baseline gap-2 ah-tabular">
            <span className="font-serif text-3xl text-[#1E1D1B]">
              {occupancyRate}%
            </span>
            <span className="text-xs text-[#5C574F]">
              ({stats.rooms.occupied}/{stats.rooms.total} rooms)
            </span>
          </div>
          <Link
            href="/staff/dashboard/rooms"
            className="text-xs text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
          >
            Room inventory →
          </Link>
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <span className="text-[11px] uppercase tracking-[0.12em] text-[#9A6B2F] font-medium">
            Turnover &amp; Repairs
          </span>
          <div className="flex items-baseline gap-3 ah-tabular">
            <div>
              <span className="font-serif text-3xl text-[#1E1D1B]">
                {stats.housekeeping.pending}
              </span>
              <span className="text-xs text-[#5C574F] ml-1">cleanings</span>
            </div>
            <span className="text-[#D6CEC0]">|</span>
            <div>
              <span className="font-serif text-3xl text-[#8C3B2B]">
                {stats.maintenance.pending}
              </span>
              <span className="text-xs text-[#5C574F] ml-1">repairs</span>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <Link
              href="/staff/dashboard/housekeeping"
              className="text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
            >
              Cleaning →
            </Link>
            <Link
              href="/staff/dashboard/maintenance"
              className="text-[#8C3B2B] hover:text-[#1E1D1B] font-medium underline underline-offset-4"
            >
              Maintenance →
            </Link>
          </div>
        </div>
      </div>

      {/* Serious Issues Escalation Section */}
      <SeriousIssuesReview
        issues={seriousIssues}
        userRole={session.role_name}
        highlightEscalationId={params.escalationId}
      />

      {/* Active In-House Stays */}
      <BrandSurface tone="ivory" className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D6CEC0] pb-4">
          <div>
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              In-House Guests &amp; Active Checked-In Stays
            </h3>
            <p className="text-xs text-[#5C574F] mt-0.5">
              Live active stays occupying chambers. Checkout automatically
              dispatches a housekeeping turnover task.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <BrandBadge status="available">
              {activeStays.length} active stays
            </BrandBadge>
            <Link
              href="/staff/dashboard/reservations"
              className="text-xs text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
            >
              Manage in Front Desk →
            </Link>
          </div>
        </div>

        {activeStays.length === 0 ? (
          <BrandEmptyState
            title="No Active In-House Stays"
            description="No guests are currently checked into hotel rooms."
          />
        ) : (
          <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3 px-4 font-medium">Room</th>
                  <th className="py-3 px-4 font-medium">Guest</th>
                  <th className="py-3 px-4 font-medium">Check-in</th>
                  <th className="py-3 px-4 font-medium">Scheduled Checkout</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Folio Ledger</th>
                  <th className="py-3 px-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                {activeStays.map((stay) => (
                  <tr key={stay.stay_id} className="hover:bg-[#EFEAE0]/60">
                    <td className="py-3 px-4 ah-tabular">
                      <div className="font-serif text-sm text-[#1E1D1B]">
                        Room {stay.room_number}
                      </div>
                      <div className="text-[11px] text-[#5C574F]">
                        {stay.room_type} (Floor {stay.floor})
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1E1D1B]">
                        {stay.guest_name}
                      </div>
                      <div className="text-[11px] text-[#5C574F] ah-tabular">
                        {stay.guest_phone}
                      </div>
                    </td>
                    <td className="py-3 px-4 ah-tabular text-[#1E1D1B]">
                      <div>{stay.check_in_date}</div>
                      <div className="text-[10px] text-[#5C574F]">
                        by {stay.checked_in_by}
                      </div>
                    </td>
                    <td className="py-3 px-4 ah-tabular font-medium text-[#745A36]">
                      {stay.expected_check_out}
                    </td>
                    <td className="py-3 px-4">
                      <BrandBadge status="available">Checked In</BrandBadge>
                    </td>
                    <td className="py-3 px-4 ah-tabular">
                      <BrandBadge
                        status={
                          stay.payment_status === "PAID"
                            ? "available"
                            : stay.payment_status === "PARTIALLY PAID"
                            ? "cleaning"
                            : "maintenance"
                        }
                      >
                        {stay.payment_status}
                      </BrandBadge>
                      <div className="text-[11px] text-[#5C574F] mt-1">
                        {formatPKR(stay.amount_paid)} /{" "}
                        {formatPKR(stay.total_amount)}
                        {stay.remaining_balance > 0 && (
                          <span className="text-[#8C3B2B] font-medium ml-1">
                            (Due: {formatPKR(stay.remaining_balance)})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/staff/dashboard/reservations?reservationId=${stay.reservation_id}`}
                        className="text-xs text-[#14213D] hover:text-[#9A7B4F] font-medium underline underline-offset-4"
                      >
                        Details →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </BrandSurface>

      {/* Room Inventory Status Breakdown */}
      <BrandSurface tone="stone" className="p-6 space-y-4">
        <h3 className="font-serif text-xl text-[#1E1D1B]">
          Room Inventory Status Overview
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 ah-tabular">
          <div className="p-4 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#3F5E4D] font-medium">
              Available
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
              {stats.rooms.available}
            </p>
            <p className="text-[11px] text-[#5C574F] mt-0.5">
              Clean &amp; inspected
            </p>
          </div>
          <div className="p-4 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#745A36] font-medium">
              Occupied
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
              {stats.rooms.occupied}
            </p>
            <p className="text-[11px] text-[#5C574F] mt-0.5">Active stay</p>
          </div>
          <div className="p-4 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#9A6B2F] font-medium">
              Cleaning
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
              {stats.rooms.cleaning}
            </p>
            <p className="text-[11px] text-[#5C574F] mt-0.5">
              Turnover pending
            </p>
          </div>
          <div className="p-4 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#8C3B2B] font-medium">
              Maintenance
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
              {stats.rooms.maintenance}
            </p>
            <p className="text-[11px] text-[#5C574F] mt-0.5">
              Repair logged
            </p>
          </div>
          <div className="p-4 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] col-span-2 sm:col-span-1">
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#5C574F] font-medium">
              Total Property
            </p>
            <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
              {stats.rooms.total}
            </p>
            <p className="text-[11px] text-[#5C574F] mt-0.5">All chambers</p>
          </div>
        </div>
      </BrandSurface>
    </div>
  );
}
