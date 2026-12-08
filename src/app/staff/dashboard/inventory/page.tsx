import { redirect } from "next/navigation";
import { getStaffSession } from "@/app/actions/auth";
import { getInventoryOverviewDataAction } from "@/app/actions/inventory";
import InventoryClient from "./InventoryClient";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = [
  "admin",
  "manager",
  "chef",
  "diningstaff",
  "accountant",
  "inventorymanager",
  "inventorystaff",
  "housekeeping",
  "maintenance",
];

export default async function InventoryPage() {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (!ALLOWED_ROLES.includes(roleLower)) {
    redirect("/staff/dashboard");
  }

  const data = await getInventoryOverviewDataAction();

  return <InventoryClient initialData={data} userRole={session.role_name} />;
}
