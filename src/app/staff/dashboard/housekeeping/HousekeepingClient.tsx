"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  submitHousekeepingRoomStatus,
  markNotificationRead,
  assignHousekeepingTask,
  updateEmployeeWorkforceStatus,
} from "@/app/actions/staff";
import type { WorkforceStatus } from "@/lib/operations-store";

interface TaskItem {
  task_id: number;
  room_id: number;
  room_number: string;
  room_type: string;
  floor: number | null;
  status: "pending" | "in_progress" | "done";
  assigned_to: string;
  assigned_to_id: number | null;
  notes: string;
  created_at: string;
  completed_at: string | null;
}

interface RoomCleaningItem {
  room_id: number;
  room_number: string;
  floor: number | null;
  room_type: string;
  status: string;
}

interface RoomMaintenanceItem {
  room_id: number;
  room_number: string;
  floor: number | null;
  room_type: string;
  status: string;
  notes: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: string;
  roomNumber?: string;
}

interface EligibleEmployee {
  staff_id: number;
  full_name: string;
  active_tasks: number;
  workforce_status: WorkforceStatus;
}

export default function HousekeepingClient({
  data,
  currentUserRole,
  currentStaffId,
  highlightTaskId,
  highlightRoom,
}: {
  data: {
    pendingTasks: TaskItem[];
    inProgressTasks: TaskItem[];
    completedTasks: TaskItem[];
    roomsAwaitingCleaning: RoomCleaningItem[];
    roomsWaitingForMaintenance?: RoomMaintenanceItem[];
    eligibleEmployees?: EligibleEmployee[];
    notifications: NotificationItem[];
  };
  currentUserRole: string;
  currentStaffId?: number;
  highlightTaskId?: number;
  highlightRoom?: string;
}) {
  const router = useRouter();
  const isSupervisor = ["admin", "manager"].includes(currentUserRole.toLowerCase());
  const eligibleEmployees = data.eligibleEmployees ?? [];
  const [selectedActionRoom, setSelectedActionRoom] = useState<number | null>(null);
  const [maintenanceComment, setMaintenanceComment] = useState("");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "mine" | "unassigned">("all");

  const highlightRef = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    if (highlightTaskId || highlightRoom) {
      setTimeout(() => {
        highlightRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    }
  }, [highlightTaskId, highlightRoom]);

  // Combine rooms requiring attention
  const activeRooms = data.roomsAwaitingCleaning;
  const inProgressList = data.inProgressTasks;
  const pendingList = data.pendingTasks;
  const allActiveTasks = [...inProgressList, ...pendingList];
  const myTasks = currentStaffId ? allActiveTasks.filter((t) => t.assigned_to_id === currentStaffId) : [];
  const unassignedTasks = allActiveTasks.filter((t) => !t.assigned_to_id);

  const displayedTasks = filterMode === "mine"
    ? myTasks
    : filterMode === "unassigned"
    ? unassignedTasks
    : allActiveTasks;

  // Handle the single 3-option dropdown change
  const handleDropdownChange = (
    roomId: number,
    value: "in_progress" | "cleaned" | "need_maintenance"
  ) => {
    setFeedback(null);

    if (value === "need_maintenance") {
      // Open the inline comment field for this room
      setSelectedActionRoom(roomId);
      setMaintenanceComment("");
      return;
    }

    setSelectedActionRoom(null);
    startTransition(async () => {
      const res = await submitHousekeepingRoomStatus(roomId, value);
      if (res.success) {
        setFeedback({ type: "success", text: res.message || "Room status updated." });
      } else {
        setFeedback({ type: "error", text: res.error || "Failed to update room." });
      }
    });
  };

  const handleMaintenanceSubmit = (roomId: number) => {
    if (!maintenanceComment.trim()) {
      setFeedback({ type: "error", text: "Please enter a comment describing the maintenance problem." });
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const res = await submitHousekeepingRoomStatus(roomId, "need_maintenance", maintenanceComment);
      if (res.success) {
        setFeedback({ type: "success", text: res.message || "Maintenance request dispatched." });
        setSelectedActionRoom(null);
        setMaintenanceComment("");
      } else {
        setFeedback({ type: "error", text: res.error || "Failed to submit request." });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-[#D6CEC0] pb-4">
        <h1 className="text-2xl font-serif font-bold text-[#1E1D1B] flex items-center gap-2.5">
          
          Housekeeping – Room Cleanliness
        </h1>
        <p className="text-xs text-[#5C574F] mt-1">
          Manage room turnaround. Select a status for each room to update cleaning progress, complete turnover, or dispatch maintenance.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-[4px] border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-[#3F5E4D]/10 border-[#3F5E4D]/35 text-[#3F5E4D]"
              : "bg-[#8C3B2B]/10 border-[#8C3B2B]/35 text-[#8C3B2B]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Summary Counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C574F]">
            Awaiting Cleaning
          </div>
          <div className="text-2xl font-bold font-serif text-[#1E1D1B] mt-1">
            {activeRooms.length}
          </div>
        </div>

        <div className="p-3.5 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C574F]">
            In Progress
          </div>
          <div className="text-2xl font-bold font-serif text-[#1E1D1B] mt-1">
            {inProgressList.length}
          </div>
        </div>

        <div className="p-3.5 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5C574F]">
            Cleaned Today
          </div>
          <div className="text-2xl font-bold font-serif text-[#1E1D1B] mt-1">
            {data.completedTasks.length}
          </div>
        </div>
      </div>

      {/* Admin / Manager Workforce Availability & Absence Redistribution */}
      {isSupervisor && eligibleEmployees.length > 0 && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#1E1D1B]">
              Housekeeping Workforce Availability &amp; Workload
            </h2>
            <span className="text-[11px] text-[#5C574F]">
              Marking an employee Absent automatically redistributes pending tasks
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {eligibleEmployees.map((emp) => (
              <div
                key={emp.staff_id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1E1D1B] truncate">{emp.full_name}</p>
                  <p className="text-[11px] text-[#5C574F]">{emp.active_tasks} active task(s)</p>
                </div>
                <select
                  aria-label={`Workforce status for ${emp.full_name}`}
                  value={emp.workforce_status}
                  disabled={isPending}
                  onChange={(e) => {
                    const nextStatus = e.target.value as WorkforceStatus;
                    setFeedback(null);
                    startTransition(async () => {
                      const res = await updateEmployeeWorkforceStatus(emp.staff_id, nextStatus);
                      if (res.success) {
                        setFeedback({ type: "success", text: res.message || "Workforce status updated." });
                        router.refresh();
                      } else {
                        setFeedback({ type: "error", text: res.error || "Failed to update status." });
                      }
                    });
                  }}
                  className="p-1 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] text-[11px] font-medium text-[#1E1D1B]"
                >
                  <option value="available">Available</option>
                  <option value="assigned">Assigned</option>
                  <option value="busy">Busy</option>
                  <option value="absent">Absent</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Room Cleanliness Table with Single Status Dropdown */}
      <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
        <div className="p-4 border-b border-[#D6CEC0] bg-[#F7F4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#1E1D1B]">
              Housekeeping Queue &amp; Turnover Tasks
            </h2>
            <span className="text-xs text-[#5C574F] font-medium">
              {allActiveTasks.length} active room turnaround{allActiveTasks.length === 1 ? "" : "s"} in queue
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-[#F7F4EE] p-1 rounded-[4px] border border-[#D6CEC0] text-xs">
            <button
              onClick={() => setFilterMode("all")}
              className={`px-3 py-1 rounded-[4px] font-semibold transition cursor-pointer ${
                filterMode === "all"
                  ? "bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35"
                  : "text-[#5C574F] hover:text-[#1E1D1B]"
              }`}
            >
              All Workload ({allActiveTasks.length})
            </button>
            {currentStaffId && (
              <button
                onClick={() => setFilterMode("mine")}
                className={`px-3 py-1 rounded-[4px] font-semibold transition cursor-pointer ${
                  filterMode === "mine"
                    ? "bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/30"
                    : "text-[#5C574F] hover:text-[#1E1D1B]"
                }`}
              >
                Assigned to Me ({myTasks.length})
              </button>
            )}
            <button
              onClick={() => setFilterMode("unassigned")}
              className={`px-3 py-1 rounded-[4px] font-semibold transition cursor-pointer ${
                filterMode === "unassigned"
                  ? "bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40"
                  : "text-[#5C574F] hover:text-[#1E1D1B]"
              }`}
            >
              Unassigned ({unassignedTasks.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
              <tr>
                <th className="py-3 px-4">Room</th>
                <th className="py-3 px-4">Floor / Category</th>
                <th className="py-3 px-4">Assigned Cleaner</th>
                <th className="py-3 px-4">Current Cleaning State</th>
                <th className="py-3 px-4">Turnover Notes</th>
                <th className="py-3 px-4 text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6CEC0]">
              {displayedTasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5C574F] text-xs">
                    {filterMode === "mine"
                      ? "No tasks currently assigned to you."
                      : filterMode === "unassigned"
                      ? "No unassigned tasks. All turnover rooms have designated cleaners."
                      : "No rooms currently requiring cleaning. All rooms are clean."}
                  </td>
                </tr>
              ) : (
                displayedTasks.map((t) => {
                  const isInProgress = t.status === "in_progress";
                  const isCommentOpen = selectedActionRoom === t.room_id;
                  const isTarget = t.task_id === highlightTaskId || t.room_number === highlightRoom;

                  return (
                    <tr
                      key={t.task_id}
                      ref={isTarget ? highlightRef : undefined}
                      className={`transition ${
                        isTarget
                          ? "bg-violet-950/40 ring-2 ring-violet-500"
                          : "hover:bg-[#E6DFD1]"
                      }`}
                    >
                      <td className="py-3.5 px-4 font-serif font-bold text-[#1E1D1B] text-sm">
                        Room {t.room_number}
                      </td>

                      <td className="py-3.5 px-4 text-[#1E1D1B]">
                        <div>{t.room_type}</div>
                        <div className="text-[#5C574F] text-[11px]">Floor {t.floor}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          {t.assigned_to_id ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                currentStaffId && t.assigned_to_id === currentStaffId
                                  ? "bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35 font-bold"
                                  : "bg-[#E6DFD1] text-[#1E1D1B] border border-[#D6CEC0]"
                              }`}
                            >
                              {currentStaffId && t.assigned_to_id === currentStaffId
                                ? "Assigned to You"
                                : t.assigned_to}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40">
                              Unassigned
                            </span>
                          )}
                          {isSupervisor && eligibleEmployees.length > 0 && (
                            <div>
                              <select
                                aria-label={`Reassign cleaning task for Room ${t.room_number}`}
                                value={t.assigned_to_id ?? ""}
                                disabled={isPending}
                                onChange={(e) => {
                                  const staffId = Number(e.target.value);
                                  if (!staffId) return;
                                  setFeedback(null);
                                  startTransition(async () => {
                                    const res = await assignHousekeepingTask(t.task_id, staffId);
                                    if (res.success) {
                                      setFeedback({ type: "success", text: `Room ${t.room_number} reassigned.` });
                                      router.refresh();
                                    } else {
                                      setFeedback({ type: "error", text: res.error || "Failed to reassign task." });
                                    }
                                  });
                                }}
                                className="mt-1 w-full max-w-[180px] p-1 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-[11px] text-[#1E1D1B]"
                              >
                                <option value="" disabled>
                                  Reassign Housekeeper...
                                </option>
                                {eligibleEmployees.map((emp) => (
                                  <option key={emp.staff_id} value={emp.staff_id} disabled={emp.workforce_status === "absent"}>
                                    {emp.full_name} ({emp.active_tasks} tasks · {emp.workforce_status})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                            isInProgress
                              ? "bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/30"
                              : "bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40"
                          }`}
                        >
                          
                          {isInProgress ? "In Progress" : "Pending Cleaning"}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-[#5C574F] max-w-xs">
                        {t.notes}
                      </td>

                      {/* Single Status Dropdown with 3 options */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex flex-col items-end gap-2">
                          <select
                            disabled={isPending}
                            value={isCommentOpen ? "need_maintenance" : isInProgress ? "in_progress" : ""}
                            onChange={(e) =>
                              handleDropdownChange(
                                t.room_id,
                                e.target.value as "in_progress" | "cleaned" | "need_maintenance"
                              )
                            }
                            className="py-1.5 px-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-xs text-[#1E1D1B] focus:outline-none focus:border-emerald-500 transition cursor-pointer"
                          >
                            <option value="" disabled>
                              Select Status...
                            </option>
                            <option value="in_progress">In Progress</option>
                            <option value="cleaned">Cleaned</option>
                            <option value="need_maintenance">Need Maintenance</option>
                          </select>

                          {/* Inline comment field when Need Maintenance is selected */}
                          {isCommentOpen && (
                            <div className="w-72 p-3 rounded-[4px] bg-[#F7F4EE] border border-[#9A6B2F]/35 text-left space-y-2 mt-1 ">
                              <label className="block text-[11px] font-semibold text-[#9A6B2F] uppercase tracking-wider">
                                Describe Maintenance Issue
                              </label>
                              <input
                                type="text"
                                value={maintenanceComment}
                                onChange={(e) => setMaintenanceComment(e.target.value)}
                                placeholder="e.g. Air conditioning is not working properly."
                                className="w-full p-2 rounded-md bg-[#EFEAE0] border border-[#D6CEC0] text-xs text-[#1E1D1B] focus:outline-none focus:border-orange-500"
                              />
                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedActionRoom(null)}
                                  className="px-2.5 py-1 text-[11px] text-[#5C574F] hover:text-[#1E1D1B]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMaintenanceSubmit(t.room_id)}
                                  disabled={isPending || !maintenanceComment.trim()}
                                  className="px-3 py-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-[#F7F4EE] font-semibold text-[11px] rounded-md transition"
                                >
                                  Submit Request
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rooms Awaiting Maintenance Section */}
      {data.roomsWaitingForMaintenance && data.roomsWaitingForMaintenance.length > 0 && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9A6B2F] mb-2 flex items-center gap-1.5">
            
            Rooms Awaiting Maintenance ({data.roomsWaitingForMaintenance.length})
          </h3>
          <p className="text-xs text-[#5C574F] mb-3">
            These rooms are currently under active repair or blocked by maintenance. Cleaning turnover will be dispatched once technicians complete repairs.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {data.roomsWaitingForMaintenance.map((r) => (
              <div key={r.room_id} className="p-3 rounded-[4px] bg-[#F7F4EE] border border-[#9A6B2F]/35 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1E1D1B]">Room {r.room_number}</span>
                  <span className="text-[10px] uppercase font-bold text-[#9A6B2F] bg-[#9A6B2F]/10 px-2 py-0.5 rounded border border-[#9A6B2F]/35">
                    Maintenance
                  </span>
                </div>
                <div className="text-[11px] text-[#5C574F] mt-1">{r.room_type} (Floor {r.floor})</div>
                {r.notes && (
                  <div className="text-[11px] text-[#745A36]/80 italic mt-1 line-clamp-2">
                    Issue: {r.notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Checkout Notifications Section */}
      <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-3 flex items-center gap-1.5">
          
          Recent Checkout Notifications
        </h3>

        {data.notifications.length === 0 ? (
          <div className="text-xs text-[#5C574F] py-3 text-center">
            No recent checkout notifications.
          </div>
        ) : (
          <div className="space-y-2">
            {data.notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => {
                  startTransition(async () => {
                    await markNotificationRead(notif.id);
                  });
                }}
                className="p-3 rounded-[4px] bg-[#F7F4EE] hover:bg-[#E6DFD1] hover:border-[#3F5E4D]/35 cursor-pointer transition border border-[#D6CEC0] flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold text-[#1E1D1B]">{notif.title}</span>
                  <span className="text-[#5C574F] ml-2">{notif.message}</span>
                </div>
                <div className="flex items-center gap-2">
                  {notif.roomNumber && (
                    <span className="px-2 py-0.5 rounded bg-[#E6DFD1] font-mono text-[11px] text-[#745A36]">
                      Room {notif.roomNumber}
                    </span>
                  )}
                  <span className="text-[11px] text-[#5C574F] font-mono">
                    {new Date(notif.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
