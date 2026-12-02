import {
  DashboardKpiSkeleton,
  TableSkeleton,
} from "@/components/ui/Skeleton";

export default function StaffDashboardLoading() {
  return (
    <div className="space-y-6">
      <DashboardKpiSkeleton count={4} />
      <TableSkeleton rows={6} columns={5} />
    </div>
  );
}
