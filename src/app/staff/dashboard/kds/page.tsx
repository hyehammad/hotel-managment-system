import { redirect } from "next/navigation";
import { getStaffSession } from "@/app/actions/auth";
import { getKdsQueueAction } from "@/app/actions/dining";
import KdsClient from "./KdsClient";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["admin", "manager", "chef", "diningstaff"];

export default async function KdsPage() {
  const session = await getStaffSession();
  if (!session) redirect("/staff/login");

  const roleLower = session.role_name.toLowerCase();
  if (!ALLOWED_ROLES.includes(roleLower)) {
    redirect("/staff/dashboard");
  }

  const data = await getKdsQueueAction();

  return <KdsClient initialData={data} userRole={session.role_name} />;
}
