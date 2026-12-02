"use client";

import { useState } from "react";
import type { ActivityLogItem } from "@/lib/events";
import {
  BrandBadge,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

export default function ActivityClient({
  initialLogs,
}: {
  initialLogs: ActivityLogItem[];
  currentUserRole: string;
}) {
  const [logs] = useState(initialLogs);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const filtered = logs.filter((log) => {
    const role = log.staffRole ?? "";
    const matchesRole =
      roleFilter === "all" || role.toLowerCase() === roleFilter.toLowerCase();
    const query = searchQuery.toLowerCase();
    const matchesQuery =
      !query ||
      (log.staffName ?? "").toLowerCase().includes(query) ||
      (log.action ?? "").toLowerCase().includes(query) ||
      (log.details ?? "").toLowerCase().includes(query) ||
      (log.roomNumber && log.roomNumber.toLowerCase().includes(query));

    return matchesRole && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
          Operational Activity History &amp; Audit Trail
        </h2>
        <p className="text-xs sm:text-sm text-[#5C574F]">
          Accountability record of check-ins, check-outs, room status
          transitions, cleaning turnovers, and maintenance repairs.
        </p>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-4">
        <input
          type="text"
          placeholder="Search by employee name, action, details, or room..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 px-3.5 py-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] placeholder:text-[#5C574F]/60 focus:outline-none focus:border-[#14213D]"
        />

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            "all",
            "admin",
            "manager",
            "receptionist",
            "housekeeping",
            "maintenance",
          ].map((rf) => (
            <button
              key={rf}
              type="button"
              onClick={() => setRoleFilter(rf)}
              className={`px-3.5 py-2 rounded-[4px] text-xs font-medium uppercase tracking-[0.08em] whitespace-nowrap border transition-colors cursor-pointer ${
                roleFilter === rf
                  ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                  : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B]"
              }`}
            >
              {rf}
            </button>
          ))}
        </div>
      </div>

      {/* Activity Table */}
      <BrandSurface tone="ivory" className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <BrandEmptyState
              title="No Activity Logs Found"
              description="No operational audit records match the active search or role filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Staff Member</th>
                  <th className="py-3 px-4 font-medium">Departmental Role</th>
                  <th className="py-3 px-4 font-medium">Action Executed</th>
                  <th className="py-3 px-4 font-medium">Operational Details</th>
                  <th className="py-3 px-4 text-right font-medium">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {filtered.map((log) => {
                  const roleLower = (log.staffRole ?? "").toLowerCase();
                  const badgeStatus =
                    roleLower === "admin" || roleLower === "maintenance"
                      ? "maintenance"
                      : roleLower === "manager"
                      ? "bronze"
                      : roleLower === "housekeeping"
                      ? "available"
                      : "neutral";

                  return (
                    <tr key={log.id} className="hover:bg-[#EFEAE0]/60">
                      <td className="py-3.5 px-4 text-[#5C574F] ah-tabular whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#1E1D1B]">
                        {log.staffName}
                      </td>
                      <td className="py-3.5 px-4">
                        <BrandBadge status={badgeStatus}>
                          {log.staffRole || "Unknown"}
                        </BrandBadge>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#14213D]">
                        {log.action}
                      </td>
                      <td className="py-3.5 px-4 text-[#5C574F] max-w-md">
                        {log.details}
                      </td>
                      <td className="py-3.5 px-4 text-right ah-tabular">
                        {log.roomNumber ? (
                          <span className="px-2 py-0.5 rounded-[2px] bg-[#EFEAE0] border border-[#D6CEC0] text-[#14213D] font-medium">
                            Room {log.roomNumber}
                          </span>
                        ) : (
                          <span className="text-[#5C574F]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </BrandSurface>
    </div>
  );
}
