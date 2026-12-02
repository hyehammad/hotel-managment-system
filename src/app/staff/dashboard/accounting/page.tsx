import { redirect } from "next/navigation";
import { getStaffSession } from "@/app/actions/auth";
import { getAccountingWorkspaceDataAction } from "@/app/actions/finance";
import AccountingClient from "./AccountingClient";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["admin", "manager", "accountant"];

export default async function AccountingPage() {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (!ALLOWED_ROLES.includes(roleLower)) {
    redirect("/staff/dashboard");
  }

  const data = await getAccountingWorkspaceDataAction();

  return <AccountingClient initialData={data} userRole={session.role_name} />;
}
