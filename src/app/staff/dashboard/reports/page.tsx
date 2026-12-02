import { redirect } from "next/navigation";
import { getStaffSession } from "@/app/actions/auth";
import { getDetailedReportsWorkspaceAction } from "@/app/actions/finance";
import ReportsClient from "./ReportsClient";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["admin", "manager", "accountant"];

export default async function FinancialReportsPage({
  searchParams,
}: {
  searchParams?: Promise<{
    startDate?: string;
    endDate?: string;
    periodId?: string;
    accountCode?: string;
  }>;
}) {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (!ALLOWED_ROLES.includes(roleLower)) {
    redirect("/staff/dashboard");
  }

  const params = searchParams ? await searchParams : {};
  const now = new Date();
  const defaultStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  )
    .toISOString()
    .split("T")[0];
  const defaultEnd = now.toISOString().split("T")[0];

  const startDate = params.startDate || defaultStart;
  const endDate = params.endDate || defaultEnd;
  const periodId = params.periodId ? Number(params.periodId) : undefined;
  const accountCode = params.accountCode || undefined;

  const data = await getDetailedReportsWorkspaceAction({
    startDate,
    endDate,
    periodId: Number.isInteger(periodId) ? periodId : undefined,
    accountCode,
  });

  return (
    <ReportsClient
      initialData={data}
      userRole={session.role_name}
      filters={{
        startDate,
        endDate,
        periodId: Number.isInteger(periodId) ? periodId : undefined,
        accountCode: accountCode ?? "",
      }}
    />
  );
}
