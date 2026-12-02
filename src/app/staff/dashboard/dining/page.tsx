import { redirect } from "next/navigation";
import { getStaffSession } from "@/app/actions/auth";
import { getDiningPosDataAction } from "@/app/actions/dining";
import DiningPosClient from "./DiningPosClient";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["admin", "manager", "receptionist", "diningstaff"];

export default async function DiningPosPage() {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (!ALLOWED_ROLES.includes(roleLower)) {
    redirect("/staff/dashboard");
  }

  const data = await getDiningPosDataAction();

  return <DiningPosClient initialData={data} userRole={session.role_name} />;
}
