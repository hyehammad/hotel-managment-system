"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  startMaintenanceTask,
  completeMaintenanceTask,
  requestCleaningFromMaintenance,
  escalateSeriousIssue,
  startSeriousEscalationRepair,
  completeSeriousEscalationRepair,
  markNotificationRead,
  assignMaintenanceTask,
  updateEmployeeWorkforceStatus,
  submitMaintenanceExpenditureReport,
} from "@/app/actions/staff";
import type { SeriousIssueItem } from "@/lib/events";
import type { WorkforceStatus, MaintenanceExpenditureReport } from "@/lib/operations-store";

interface MaintTaskItem {
  task_id: number;
  room_id: number;
  room_number: string;
  room_type: string;
  floor: number | null;
  status: "pending" | "in_progress" | "done";
  assigned_to: string;
  assigned_to_id: number | null;
  issue_description: string;
  request_source?: string;
  created_at: string;
  completed_at: string | null;
}

interface RoomMaintItem {
  room_id: number;
  room_number: string;
  floor: number | null;
  room_type: string;
  status: string;
  notes?: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: string;
  roomNumber?: string;
}

interface EligibleTech {
  staff_id: number;
  full_name: string;
  active_tasks: number;
  workforce_status: WorkforceStatus;
}

export default function MaintenanceClient({
  data,
  seriousIssues,
  currentUserRole,
  initialTab,
  highlightEscalationId,
  highlightTaskId,
}: {
  data: {
    pendingRepairs: MaintTaskItem[];
    inProgressRepairs: MaintTaskItem[];
    completedRepairs: MaintTaskItem[];
    roomsUnderMaintenance: RoomMaintItem[];
    eligibleEmployees?: EligibleTech[];
    expenditures?: MaintenanceExpenditureReport[];
    notifications: NotificationItem[];
  };
  seriousIssues: SeriousIssueItem[];
  currentUserRole: string;
  initialTab?: "pending" | "in_progress" | "serious" | "rooms" | "completed" | "notifications";
  highlightEscalationId?: string;
  highlightTaskId?: number;
}) {
  const router = useRouter();
  const isSupervisor = ["admin", "manager"].includes(currentUserRole.toLowerCase());
  const eligibleEmployees = data.eligibleEmployees ?? [];
  const expenditures = data.expenditures ?? [];
  const expenditureByTask = new Map(expenditures.map((e) => [e.taskId, e]));
  const [activeTab, setActiveTab] = useState<
    "pending" | "in_progress" | "serious" | "rooms" | "completed" | "notifications"
  >(
    initialTab ||
      (highlightEscalationId
        ? "serious"
        : highlightTaskId
        ? "pending"
        : "pending")
  );
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Complete Repair Modal (Normal repairs)
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string>("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [requestCleaningAfterRepair, setRequestCleaningAfterRepair] = useState(true);

  // Report Serious Issue Modal (Only in Maintenance)
  const [seriousModalOpen, setSeriousModalOpen] = useState(false);
  const [seriousRoomNumber, setSeriousRoomNumber] = useState("");
  const [seriousTitle, setSeriousTitle] = useState("");
  const [seriousDescription, setSeriousDescription] = useState("");
  const [seriousEstimatedCost, setSeriousEstimatedCost] = useState("");

  // Expenditure Report Modal (Issue 2B & 15)
  const [expModalTask, setExpModalTask] = useState<MaintTaskItem | null>(null);
  const [expMaterials, setExpMaterials] = useState<Array<{ name: string; quantity: string; unitPrice: string }>>([
    { name: "", quantity: "1", unitPrice: "0" },
  ]);
  const [expLabourCost, setExpLabourCost] = useState("0");
  const [expServiceCost, setExpServiceCost] = useState("0");
  const [expApprovedBudget, setExpApprovedBudget] = useState("0");
  const [expReceiptRef, setExpReceiptRef] = useState("");
  const [expNotes, setExpNotes] = useState("");

  const openExpenditureModal = (task: MaintTaskItem) => {
    setExpModalTask(task);
    setExpMaterials([{ name: "", quantity: "1", unitPrice: "0" }]);
    setExpLabourCost("0");
    setExpServiceCost("0");
    setExpApprovedBudget("15000");
    setExpReceiptRef(`RCP-${task.task_id}-${Date.now().toString().slice(-4)}`);
    setExpNotes("");
  };

  const handleSubmitExpenditure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expModalTask) return;
    setMessage(null);
    startTransition(async () => {
      const res = await submitMaintenanceExpenditureReport({
        taskId: expModalTask.task_id,
        materials: expMaterials
          .filter((m) => m.name.trim().length > 0)
          .map((m) => ({
            name: m.name.trim(),
            quantity: Number(m.quantity) || 0,
            unitPrice: Number(m.unitPrice) || 0,
          })),
        labourCost: Number(expLabourCost) || 0,
        serviceCost: Number(expServiceCost) || 0,
        approvedBudget: Number(expApprovedBudget) || 0,
        receiptRef: expReceiptRef.trim(),
        notes: expNotes.trim() || undefined,
      });
      if (res.success) {
        setMessage({
          type: "success",
          text: `Expenditure report submitted for Room ${expModalTask.room_number} (Total: PKR ${res.report?.totalExpenditure.toLocaleString()}). Admin, Manager & Finance notified.`,
        });
        setExpModalTask(null);
        router.refresh();
      } else {
        setMessage({ type: "error", text: res.error || "Failed to submit expenditure report." });
      }
    });
  };

  // Complete Serious Issue Modal
  const [completeSeriousModalOpen, setCompleteSeriousModalOpen] = useState(false);
  const [selectedSeriousIssue, setSelectedSeriousIssue] = useState<SeriousIssueItem | null>(null);
  const [seriousCompletionNotes, setSeriousCompletionNotes] = useState("");

  const highlightRef = useRef<HTMLTableRowElement | HTMLDivElement | null>(null);

  useEffect(() => {
    if (highlightEscalationId) {
      setActiveTab("serious");
      setTimeout(() => {
        highlightRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    } else if (highlightTaskId) {
      const inProg = data.inProgressRepairs.some((t) => t.task_id === highlightTaskId);
      if (inProg) {
        setActiveTab("in_progress");
      } else {
        setActiveTab("pending");
      }
      setTimeout(() => {
        highlightRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 150);
    }
  }, [highlightEscalationId, highlightTaskId, data]);

  const handleStartRepair = (taskId: number, roomNumber: string) => {
    setMessage(null);
    startTransition(async () => {
      const res = await startMaintenanceTask(taskId);
      if (res.success) {
        setMessage({
          type: "success",
          text: `Repair started for Room ${roomNumber}. Status updated to 'In Progress'.`,
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to start repair." });
      }
    });
  };

  const handleOpenCompleteModal = (taskId: number, roomNumber: string) => {
    setSelectedTaskId(taskId);
    setSelectedRoomNumber(roomNumber);
    setResolutionNotes("");
    setCompleteModalOpen(true);
  };

  const handleConfirmComplete = () => {
    if (!selectedTaskId) return;
    setMessage(null);
    startTransition(async () => {
      const res = await completeMaintenanceTask(
        selectedTaskId,
        resolutionNotes,
        requestCleaningAfterRepair
      );
      if (res.success) {
        setMessage({
          type: "success",
          text: `Repair completed for Room ${selectedRoomNumber}. ${requestCleaningAfterRepair ? "Turnover cleaning dispatched to Housekeeping." : "System verified room status."}`,
        });
        setCompleteModalOpen(false);
      } else {
        setMessage({ type: "error", text: res.error || "Failed to complete repair task." });
      }
    });
  };

  const handleRequestCleaning = (roomId: number, roomNumber: string) => {
    setMessage(null);
    startTransition(async () => {
      const res = await requestCleaningFromMaintenance(roomId);
      if (res.success) {
        setMessage({
          type: "success",
          text: res.message || `Cleaning requested for Room ${roomNumber}.`,
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to request cleaning." });
      }
    });
  };

  const handleSubmitSeriousIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!seriousTitle.trim() || !seriousDescription.trim()) {
      setMessage({ type: "error", text: "Please provide a title and detailed problem description." });
      return;
    }

    setMessage(null);
    startTransition(async () => {
      const res = await escalateSeriousIssue(
        seriousRoomNumber || undefined,
        seriousTitle,
        seriousDescription,
        seriousEstimatedCost || undefined
      );

      if (res.success) {
        setMessage({
          type: "success",
          text: "Serious issue submitted with status 'WAITING FOR APPROVAL'. Manager and Administrator notified.",
        });
        setSeriousModalOpen(false);
        setSeriousRoomNumber("");
        setSeriousTitle("");
        setSeriousDescription("");
        setSeriousEstimatedCost("");
        setActiveTab("serious");
      } else {
        setMessage({ type: "error", text: res.error || "Failed to submit serious issue." });
      }
    });
  };

  // Serious Escalation Lifecycle: Step 3 (Start Maintenance)
  const handleStartSeriousMaintenance = (issueId: string) => {
    setMessage(null);
    startTransition(async () => {
      const res = await startSeriousEscalationRepair(issueId);
      if (res.success) {
        setMessage({
          type: "success",
          text: "Serious maintenance started! Status updated to 'MAINTENANCE IN PROGRESS'.",
        });
      } else {
        setMessage({ type: "error", text: res.error || "Failed to start maintenance." });
      }
    });
  };

  // Serious Escalation Lifecycle: Step 4 (Complete Maintenance)
  const handleOpenCompleteSeriousModal = (issue: SeriousIssueItem) => {
    setSelectedSeriousIssue(issue);
    setSeriousCompletionNotes("");
    setCompleteSeriousModalOpen(true);
  };

  const handleConfirmCompleteSerious = () => {
    if (!selectedSeriousIssue) return;
    setMessage(null);
    startTransition(async () => {
      const res = await completeSeriousEscalationRepair(
        selectedSeriousIssue.id,
        seriousCompletionNotes
      );
      if (res.success) {
        setMessage({
          type: "success",
          text: `Serious maintenance completed! Room ${selectedSeriousIssue.roomNumber || ""} returned to service (or cleaning queue if turnover is needed).`,
        });
        setCompleteSeriousModalOpen(false);
        setSelectedSeriousIssue(null);
      } else {
        setMessage({ type: "error", text: res.error || "Failed to complete maintenance." });
      }
    });
  };

  const pendingSeriousCount = seriousIssues.filter(
    (i) => i.status === "pending_approval"
  ).length;
  const activeSeriousCount = seriousIssues.filter(
    (i) => i.status === "pending_approval" || i.status === "approved" || i.status === "in_progress"
  ).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1E1D1B] flex items-center gap-3">
            
            Maintenance Operations
          </h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Resolve normal room repairs dispatched from Housekeeping/Reception, or report serious issues requiring management authorization.
          </p>
        </div>

        {/* Section 2 B: Report Issue button specifically for serious problems */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSeriousModalOpen(true)}
            className="px-4 py-2.5 rounded-[4px] bg-[#8C3B2B] hover:bg-red-700 text-[#F7F4EE] font-semibold text-xs transition cursor-pointer flex items-center gap-2 "
          >
            
            Report Issue (Serious / Major)
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-[4px] border text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-[#3F5E4D]/10 border-[#3F5E4D]/35 text-[#3F5E4D]"
              : "bg-[#8C3B2B]/10 border-[#8C3B2B]/35 text-[#8C3B2B]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Admin / Manager Maintenance Workforce Availability & Absence Redistribution */}
      {isSupervisor && eligibleEmployees.length > 0 && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#1E1D1B]">
              Maintenance Workforce Availability &amp; Workload
            </h2>
            <span className="text-[11px] text-[#5C574F]">
              Marking a technician Absent automatically redistributes pending tasks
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
                    setMessage(null);
                    startTransition(async () => {
                      const res = await updateEmployeeWorkforceStatus(emp.staff_id, nextStatus);
                      if (res.success) {
                        setMessage({ type: "success", text: res.message || "Workforce status updated." });
                        router.refresh();
                      } else {
                        setMessage({ type: "error", text: res.error || "Failed to update status." });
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

      {/* KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab("pending")}
          className={`p-4 rounded-[4px] border transition cursor-pointer ${
            activeTab === "pending"
              ? "bg-[#9A7B4F]/10 border-[#9A7B4F]/40 text-[#745A36]"
              : "bg-[#EFEAE0] border-[#D6CEC0] text-[#1E1D1B] hover:border-[#D6CEC0]"
          }`}
        >
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
            
            Pending Normal Repairs
          </div>
          <div className="text-3xl font-bold font-serif text-[#1E1D1B] mt-2">
            {data.pendingRepairs.length}
          </div>
          <div className="text-[10px] text-[#5C574F] mt-1">Awaiting technician pickup</div>
        </div>

        <div
          onClick={() => setActiveTab("in_progress")}
          className={`p-4 rounded-[4px] border transition cursor-pointer ${
            activeTab === "in_progress"
              ? "bg-[#14213D]/10 border-[#14213D]/30 text-[#14213D]"
              : "bg-[#EFEAE0] border-[#D6CEC0] text-[#1E1D1B] hover:border-[#D6CEC0]"
          }`}
        >
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
            
            Repairs In Progress
          </div>
          <div className="text-3xl font-bold font-serif text-[#1E1D1B] mt-2">
            {data.inProgressRepairs.length}
          </div>
          <div className="text-[10px] text-[#5C574F] mt-1">Under active work</div>
        </div>

        <div
          onClick={() => setActiveTab("serious")}
          className={`p-4 rounded-[4px] border transition cursor-pointer ${
            activeTab === "serious"
              ? "bg-[#8C3B2B]/10 border-[#8C3B2B]/35 text-[#8C3B2B]"
              : "bg-[#EFEAE0] border-[#D6CEC0] text-[#1E1D1B] hover:border-[#D6CEC0]"
          }`}
        >
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
            
            Serious Escalations
          </div>
          <div className="text-3xl font-bold font-serif text-[#1E1D1B] mt-2">
            {activeSeriousCount}
          </div>
          <div className="text-[10px] text-[#8C3B2B] mt-1">
            {activeSeriousCount === 0
              ? "All critical escalations resolved"
              : `${pendingSeriousCount} awaiting Manager/Admin approval`}
          </div>
        </div>

        <div
          onClick={() => setActiveTab("completed")}
          className={`p-4 rounded-[4px] border transition cursor-pointer ${
            activeTab === "completed"
              ? "bg-[#3F5E4D]/10 border-[#3F5E4D]/35 text-[#3F5E4D]"
              : "bg-[#EFEAE0] border-[#D6CEC0] text-[#1E1D1B] hover:border-[#D6CEC0]"
          }`}
        >
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
            
            Completed History
          </div>
          <div className="text-3xl font-bold font-serif text-[#1E1D1B] mt-2">
            {data.completedRepairs.length}
          </div>
          <div className="text-[10px] text-[#5C574F] mt-1">Resolved work orders</div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-[#D6CEC0] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab("pending")}
          className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider transition ${
            activeTab === "pending"
              ? "bg-[#14213D] text-[#F7F4EE] font-bold"
              : "bg-[#EFEAE0] text-[#5C574F] hover:text-[#1E1D1B]"
          }`}
        >
          Pending Normal Repairs ({data.pendingRepairs.length})
        </button>
        <button
          onClick={() => setActiveTab("in_progress")}
          className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider transition ${
            activeTab === "in_progress"
              ? "bg-sky-500 text-[#F7F4EE] font-bold"
              : "bg-[#EFEAE0] text-[#5C574F] hover:text-[#1E1D1B]"
          }`}
        >
          In Progress ({data.inProgressRepairs.length})
        </button>
        <button
          onClick={() => setActiveTab("serious")}
          className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider transition flex items-center gap-1.5 ${
            activeTab === "serious"
              ? "bg-[#8C3B2B] text-[#F7F4EE] font-bold"
              : "bg-[#EFEAE0] text-[#5C574F] hover:text-[#1E1D1B]"
          }`}
        >
          
          Serious Escalations ({activeSeriousCount})
        </button>
        <button
          onClick={() => setActiveTab("rooms")}
          className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider transition ${
            activeTab === "rooms"
              ? "bg-[#E6DFD1] text-[#1E1D1B] font-bold"
              : "bg-[#EFEAE0] text-[#5C574F] hover:text-[#1E1D1B]"
          }`}
        >
          Rooms Out of Order ({data.roomsUnderMaintenance.length})
        </button>
        <button
          onClick={() => setActiveTab("completed")}
          className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider transition ${
            activeTab === "completed"
              ? "bg-emerald-500 text-[#F7F4EE] font-bold"
              : "bg-[#EFEAE0] text-[#5C574F] hover:text-[#1E1D1B]"
          }`}
        >
          History ({data.completedRepairs.length})
        </button>
      </div>

      {/* 1. Pending Normal Repairs */}
      {activeTab === "pending" && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
          <div className="p-4 border-b border-[#D6CEC0] bg-[#F7F4EE]">
            <h2 className="text-sm font-semibold text-[#1E1D1B]">
              Repairs Awaiting Technician Pickup
            </h2>
            <p className="text-xs text-[#5C574F] mt-0.5">
              Normal repairs reported by Housekeeping or Reception. Click &quot;Start Repair&quot; to begin work.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Reported Issue / Defect</th>
                  <th className="py-3.5 px-4">Dispatched At</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {data.pendingRepairs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#5C574F] text-sm">
                      No pending repairs awaiting attention.
                    </td>
                  </tr>
                ) : (
                  data.pendingRepairs.map((task) => {
                    const isTarget = task.task_id === highlightTaskId;
                    return (
                      <tr
                        key={task.task_id}
                        ref={isTarget ? (highlightRef as any) : undefined}
                        className={`transition ${
                          isTarget
                            ? "bg-amber-950/40 ring-2 ring-amber-500"
                            : "hover:bg-[#E6DFD1]"
                        }`}
                      >
                        <td className="py-4 px-4 font-mono text-xs text-[#5C574F]">
                          #{task.task_id}
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-serif font-bold text-[#1E1D1B] text-base">
                            Room {task.room_number}
                          </span>
                          <span className="text-[11px] text-[#5C574F] block">
                            {task.room_type} (Floor {task.floor})
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="text-sm text-[#1E1D1B]">{task.issue_description}</div>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {task.request_source && (
                              <span className="text-[10px] text-[#5C574F]">
                                via {task.request_source}
                              </span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E6DFD1] text-[#1E1D1B]">
                              Tech: {task.assigned_to}
                            </span>
                          </div>
                          {isSupervisor && eligibleEmployees.length > 0 && (
                            <select
                              aria-label={`Assign maintenance technician for Room ${task.room_number}`}
                              value={task.assigned_to_id ?? ""}
                              disabled={isPending}
                              onChange={(e) => {
                                const staffId = Number(e.target.value);
                                if (!staffId) return;
                                setMessage(null);
                                startTransition(async () => {
                                  const res = await assignMaintenanceTask(task.task_id, staffId);
                                  if (res.success) {
                                    setMessage({ type: "success", text: `Task #${task.task_id} reassigned.` });
                                    router.refresh();
                                  } else {
                                    setMessage({ type: "error", text: res.error || "Failed to reassign task." });
                                  }
                                });
                              }}
                              className="mt-1.5 p-1 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-[11px] text-[#1E1D1B]"
                            >
                              <option value="" disabled>
                                Assign Technician...
                              </option>
                              {eligibleEmployees.map((emp) => (
                                <option key={emp.staff_id} value={emp.staff_id} disabled={emp.workforce_status === "absent"}>
                                  {emp.full_name} ({emp.active_tasks} tasks · {emp.workforce_status})
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="py-4 px-4 text-xs text-[#5C574F]">
                          {new Date(task.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => handleStartRepair(task.task_id, task.room_number)}
                            disabled={isPending}
                            className="px-3.5 py-1.5 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] disabled:opacity-50 text-[#F7F4EE] font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 ml-auto "
                          >
                            
                            Start Repair
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. In Progress Repairs */}
      {activeTab === "in_progress" && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
          <div className="p-4 border-b border-[#D6CEC0] bg-[#F7F4EE]">
            <h2 className="text-sm font-semibold text-[#1E1D1B]">
              Repairs Currently Under Work
            </h2>
            <p className="text-xs text-[#5C574F] mt-0.5">
              Technicians actively troubleshooting. Click &quot;Mark Repair Completed&quot; when the defect is resolved.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Technician</th>
                  <th className="py-3.5 px-4">Problem</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {data.inProgressRepairs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#5C574F] text-sm">
                      No repairs currently in progress.
                    </td>
                  </tr>
                ) : (
                  data.inProgressRepairs.map((task) => {
                    const isTarget = task.task_id === highlightTaskId;
                    return (
                      <tr
                        key={task.task_id}
                        ref={isTarget ? (highlightRef as any) : undefined}
                        className={`transition ${
                          isTarget
                            ? "bg-sky-950/40 ring-2 ring-sky-500"
                            : "hover:bg-[#E6DFD1]"
                        }`}
                      >
                        <td className="py-4 px-4 font-mono text-xs text-[#5C574F]">
                          #{task.task_id}
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-serif font-bold text-[#1E1D1B] text-base">
                            Room {task.room_number}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs">
                          <span className="px-2.5 py-1 rounded-full bg-[#E6DFD1] text-[#1E1D1B] font-medium inline-flex items-center gap-1.5">
                            
                            {task.assigned_to}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-xs text-[#1E1D1B]">
                          {task.issue_description}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => handleOpenCompleteModal(task.task_id, task.room_number)}
                            disabled={isPending}
                            className="px-3.5 py-1.5 rounded-[4px] bg-emerald-500 hover:bg-[#3F5E4D] text-[#F7F4EE] font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 ml-auto "
                          >
                            
                            Mark Repair Completed
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Serious Escalations (Section 2 B: Approval Workflow) */}
      {activeTab === "serious" && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
          <div className="p-4 border-b border-[#D6CEC0] bg-[#F7F4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#1E1D1B] flex items-center gap-2">
                
                Serious Problems Requiring Manager / Administrator Approval
              </h2>
              <p className="text-xs text-[#5C574F] mt-0.5">
                Complete Sequence: WAITING FOR APPROVAL &rarr; APPROVED &rarr; MAINTENANCE IN PROGRESS &rarr; COMPLETED.
              </p>
            </div>
            <button
              onClick={() => setSeriousModalOpen(true)}
              className="px-3.5 py-1.5 rounded-[4px] bg-[#8C3B2B] hover:bg-red-700 text-[#F7F4EE] font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              
              Report New Serious Issue
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3.5 px-4">Issue / Title</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Estimated Budget</th>
                  <th className="py-3.5 px-4">Status &amp; Authorization</th>
                  <th className="py-3.5 px-4">Technician / Progress</th>
                  <th className="py-3.5 px-4 text-right">Available Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {seriousIssues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5C574F] text-sm">
                      No serious issues currently escalated.
                    </td>
                  </tr>
                ) : (
                  seriousIssues.map((issue) => {
                    const isTarget = issue.id === highlightEscalationId;
                    return (
                      <tr
                        key={issue.id}
                        ref={isTarget ? (highlightRef as any) : undefined}
                        className={`transition ${
                          isTarget
                            ? "bg-red-950/30 ring-2 ring-red-500"
                            : "hover:bg-[#E6DFD1]"
                        }`}
                      >
                        <td className="py-4 px-4">
                          <div className="font-semibold text-[#1E1D1B] text-sm">{issue.title}</div>
                          <div className="text-xs text-[#5C574F] mt-1 max-w-sm">{issue.description}</div>
                        </td>

                        <td className="py-4 px-4 text-xs">
                          {issue.roomNumber ? (
                            <span className="font-serif font-bold text-[#745A36]">
                              Room {issue.roomNumber}
                            </span>
                          ) : (
                            <span className="text-[#5C574F] flex items-center gap-1">
                               Property-wide
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 font-mono text-xs text-[#1E1D1B]">
                          {issue.estimatedCost || "Not specified"}
                        </td>

                        <td className="py-4 px-4">
                          {issue.status === "pending_approval" && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40">
                                
                                WAITING FOR APPROVAL
                              </span>
                              <div className="text-[10px] text-[#5C574F] mt-1">
                                Needs Manager or Admin review
                              </div>
                            </div>
                          )}

                          {issue.status === "approved" && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35">
                                
                                APPROVED
                              </span>
                              <div className="text-[10px] text-[#3F5E4D] mt-1">
                                Authorized by {issue.reviewedBy}
                              </div>
                              {issue.reviewNotes && (
                                <div className="text-[10px] text-[#5C574F] italic">
                                  &quot;{issue.reviewNotes}&quot;
                                </div>
                              )}
                            </div>
                          )}

                          {issue.status === "in_progress" && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#14213D]/10 text-[#14213D] border border-[#14213D]/30">
                                
                                MAINTENANCE IN PROGRESS
                              </span>
                              <div className="text-[10px] text-[#14213D] mt-1">
                                Started by {issue.startedBy || "Technician"}
                              </div>
                            </div>
                          )}

                          {issue.status === "completed" && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35">
                                
                                COMPLETED
                              </span>
                              <div className="text-[10px] text-[#5C574F] mt-1">
                                Resolved by {issue.completedBy || "Technician"}
                              </div>
                            </div>
                          )}

                          {issue.status === "rejected" && (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#8C3B2B]/10 text-[#8C3B2B] border border-[#8C3B2B]/35">
                                
                                DECLINED
                              </span>
                              <div className="text-[10px] text-[#8C3B2B] mt-1">
                                {issue.reviewNotes || "Declined by management"}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 text-xs text-[#1E1D1B]">
                          {issue.status === "completed" && issue.completionNotes && (
                            <div className="text-[#3F5E4D]/90 text-xs">
                              Resolution: &quot;{issue.completionNotes}&quot;
                            </div>
                          )}
                          {issue.status === "in_progress" && issue.startedAt && (
                            <div className="text-[#5C574F] text-[11px]">
                              Active since {new Date(issue.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          )}
                          {issue.status === "pending_approval" && (
                            <div className="text-[#5C574F] text-[11px]">
                              Reported by {issue.reportedBy}
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 text-right">
                          {issue.status === "approved" && (
                            <button
                              onClick={() => handleStartSeriousMaintenance(issue.id)}
                              disabled={isPending}
                              className="px-3.5 py-1.5 rounded-[4px] bg-emerald-500 hover:bg-[#3F5E4D] text-[#F7F4EE] font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ml-auto "
                            >
                              
                              Start Maintenance
                            </button>
                          )}

                          {issue.status === "in_progress" && (
                            <button
                              onClick={() => handleOpenCompleteSeriousModal(issue)}
                              disabled={isPending}
                              className="px-3.5 py-1.5 rounded-[4px] bg-sky-500 hover:bg-[#14213D] text-[#F7F4EE] font-bold text-xs transition cursor-pointer flex items-center gap-1.5 ml-auto "
                            >
                              
                              Finish Maintenance
                            </button>
                          )}

                          {issue.status === "pending_approval" && (
                            <span className="text-xs text-[#745A36]/80 italic">
                              Awaiting Manager/Admin Approval
                            </span>
                          )}

                          {issue.status === "completed" && (
                            <span className="text-xs text-[#3F5E4D] font-semibold inline-flex items-center gap-1">
                              
                              Work Finished
                            </span>
                          )}

                          {issue.status === "rejected" && (
                            <span className="text-xs text-[#5C574F] italic">
                              Closed
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Rooms Under Maintenance */}
      {activeTab === "rooms" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {data.roomsUnderMaintenance.length === 0 ? (
            <div className="col-span-full py-12 text-center text-[#5C574F] text-sm">
              All hotel rooms are functional with zero technical defects.
            </div>
          ) : (
            data.roomsUnderMaintenance.map((r) => (
              <div
                key={r.room_id}
                className="p-5 rounded-[4px] bg-[#EFEAE0] border border-[#9A7B4F]/40 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-xl font-bold text-[#1E1D1B]">
                      Room {r.room_number}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/40">
                      Under Maintenance
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-[#5C574F]">
                    <div>Type: {r.room_type}</div>
                    <div>Floor: {r.floor}</div>
                  </div>
                  {r.notes && (
                    <div className="mt-3 p-2 rounded-[4px] bg-[#9A7B4F]/10 border border-[#9A7B4F]/40 text-[11px] text-[#745A36]">
                      {r.notes}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#D6CEC0] flex items-center justify-between">
                  <button
                    onClick={() => handleRequestCleaning(r.room_id, r.room_number)}
                    disabled={isPending}
                    className="w-full py-1.5 px-3 rounded-[4px] bg-[#9A7B4F]/10 hover:bg-[#9A7B4F]/10 text-[#745A36] border border-[#9A7B4F]/30 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    
                    Request Cleaning
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. Completed History */}
      {activeTab === "completed" && (
        <div className="rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] overflow-hidden ">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EE] text-[11px] font-semibold uppercase tracking-wider text-[#5C574F] border-b border-[#D6CEC0]">
                <tr>
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Room</th>
                  <th className="py-3.5 px-4">Technician</th>
                  <th className="py-3.5 px-4">Resolution Details</th>
                  <th className="py-3.5 px-4">Completed</th>
                  <th className="py-3.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6CEC0]">
                {data.completedRepairs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5C574F] text-sm">
                      No completed repairs on record yet.
                    </td>
                  </tr>
                ) : (
                  data.completedRepairs.map((task) => (
                    <tr key={task.task_id} className="hover:bg-[#E6DFD1] transition">
                      <td className="py-4 px-4 font-mono text-xs text-[#5C574F]">
                        #{task.task_id}
                      </td>
                      <td className="py-4 px-4 font-serif font-bold text-[#1E1D1B]">
                        Room {task.room_number}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#1E1D1B]">
                        {task.assigned_to}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#1E1D1B] max-w-xs">
                        {task.issue_description}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5C574F]">
                        {task.completed_at
                          ? new Date(task.completed_at).toLocaleDateString([], {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "-"}
                      </td>
                      <td className="py-4 px-4 text-right space-y-1.5">
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#3F5E4D]/10 text-[#3F5E4D] border border-[#3F5E4D]/35">
                            Resolved
                          </span>
                        </div>
                        {expenditureByTask.has(task.task_id) ? (
                          <div className="text-[11px] text-[#5C574F] font-mono">
                            Exp: PKR {expenditureByTask.get(task.task_id)!.totalExpenditure.toLocaleString()}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openExpenditureModal(task)}
                            className="px-2.5 py-1 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] text-[#F7F4EE] text-[11px] font-semibold cursor-pointer"
                          >
                            Submit Expenditure
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. Notifications */}
      {activeTab === "notifications" && (
        <div className="space-y-3">
          {data.notifications.length === 0 ? (
            <div className="p-8 text-center text-[#5C574F] text-sm rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0]">
              No new maintenance notifications.
            </div>
          ) : (
            data.notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => {
                  startTransition(async () => {
                    await markNotificationRead(notif.id);
                  });
                  if (notif.roomNumber) {
                    setActiveTab("pending");
                  }
                }}
                className="p-4 rounded-[4px] bg-[#EFEAE0] hover:bg-[#E6DFD1] cursor-pointer transition border border-[#D6CEC0] hover:border-[#9A7B4F]/40 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-[4px] bg-[#9A7B4F]/10 border border-[#9A7B4F]/40 flex items-center justify-center text-[#745A36] shrink-0 mt-0.5">
                    
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-[#1E1D1B]">{notif.title}</h4>
                      <span className="text-[10px] text-[#745A36] font-medium">Click to view task</span>
                    </div>
                    <p className="text-xs text-[#1E1D1B] mt-0.5">{notif.message}</p>
                    <span className="text-[10px] text-[#5C574F] mt-1 block">
                      {new Date(notif.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>

                {notif.roomNumber && (
                  <span className="px-2.5 py-1 rounded-[4px] bg-[#E6DFD1] font-mono text-xs font-semibold text-[#745A36]">
                    Room {notif.roomNumber}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Complete Repair Modal (Normal Repairs) */}
      {completeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 ">
          <div className="w-full max-w-md rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-6 ">
            <h3 className="text-lg font-bold text-[#1E1D1B] font-serif flex items-center gap-2">
              
              Complete Repair for Room {selectedRoomNumber}
            </h3>
            <p className="text-xs text-[#5C574F] mt-1">
              Add technical resolution notes. The system will verify if cleaning is also pending before making the room Available.
            </p>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-2">
                Resolution Notes
              </label>
              <textarea
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="e.g. Replaced AC capacitor and verified thermostat functionality. Room cooling verified."
                rows={3}
                className="w-full p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
              />
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                type="checkbox"
                id="reqCleaning"
                checked={requestCleaningAfterRepair}
                onChange={(e) => setRequestCleaningAfterRepair(e.target.checked)}
                className="w-4 h-4 rounded border-[#D6CEC0] bg-[#F7F4EE] text-emerald-500 focus:ring-emerald-500 cursor-pointer"
              />
              <label htmlFor="reqCleaning" className="text-xs text-[#1E1D1B] cursor-pointer">
                Dispatch post-repair turnover cleaning to Housekeeping (Recommended)
              </label>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => setCompleteModalOpen(false)}
                className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] hover:bg-[#D6CEC0] text-[#1E1D1B] text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmComplete}
                disabled={isPending}
                className="px-4 py-2 rounded-[4px] bg-emerald-500 hover:bg-[#3F5E4D] disabled:opacity-50 text-[#F7F4EE] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
              >
                {isPending ? "Completing..." : "Verify & Complete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Serious Escalation Modal */}
      {completeSeriousModalOpen && selectedSeriousIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 ">
          <div className="w-full max-w-md rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-6 ">
            <h3 className="text-lg font-bold text-[#1E1D1B] font-serif flex items-center gap-2">
              
              Finish Serious Maintenance: {selectedSeriousIssue.title}
            </h3>
            <p className="text-xs text-[#5C574F] mt-1">
              {selectedSeriousIssue.roomNumber && `Room ${selectedSeriousIssue.roomNumber} — `}
              Record technician completion notes. The system will recalculate room availability.
            </p>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-2">
                Technician Completion Notes
              </label>
              <textarea
                value={seriousCompletionNotes}
                onChange={(e) => setSeriousCompletionNotes(e.target.value)}
                placeholder="e.g. Compressor replaced by HVAC contractor. Temperature calibrated to 21°C. System running smoothly."
                rows={3}
                className="w-full p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-[#14213D]"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  setCompleteSeriousModalOpen(false);
                  setSelectedSeriousIssue(null);
                }}
                className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] hover:bg-[#D6CEC0] text-[#1E1D1B] text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCompleteSerious}
                disabled={isPending}
                className="px-4 py-2 rounded-[4px] bg-emerald-500 hover:bg-[#3F5E4D] disabled:opacity-50 text-[#F7F4EE] text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              >
                {isPending ? "Completing..." : "Record Completion & Restore"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section 2 B: Report Serious Issue Modal (Escalation to Manager/Admin) */}
      {seriousModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 ">
          <div className="w-full max-w-lg rounded-[4px] bg-[#EFEAE0] border border-[#8C3B2B]/35 p-6 ">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[4px] bg-[#8C3B2B]/10 border border-[#8C3B2B]/35 flex items-center justify-center text-[#8C3B2B] shrink-0">
                
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#1E1D1B] font-serif">
                  Report Serious Problem / Budget Escalation
                </h3>
                <p className="text-xs text-[#5C574F] mt-1">
                  For major issues requiring Manager or Administrator approval (e.g., major electrical defects, water pipe leakage, structural damage, or external contractor expense).
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitSeriousIssue} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Affected Room Number <span className="text-[#5C574F] text-[10px] lowercase">(leave blank if property-wide)</span>
                </label>
                <input
                  type="text"
                  value={seriousRoomNumber}
                  onChange={(e) => setSeriousRoomNumber(e.target.value)}
                  placeholder="e.g. 204 or Boiler Room"
                  className="w-full px-3.5 py-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-red-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Issue Title <span className="text-[#8C3B2B]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={seriousTitle}
                  onChange={(e) => setSeriousTitle(e.target.value)}
                  placeholder="e.g. HVAC Compressor Failure or Main Pipe Rupture"
                  className="w-full px-3.5 py-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Estimated Budget / Contractor Cost <span className="text-[#5C574F] text-[10px] lowercase">(optional)</span>
                </label>
                <input
                  type="text"
                  value={seriousEstimatedCost}
                  onChange={(e) => setSeriousEstimatedCost(e.target.value)}
                  placeholder="e.g. $850 (OEM part + contractor labor)"
                  className="w-full px-3.5 py-2.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-red-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                  Detailed Description &amp; Justification <span className="text-[#8C3B2B]">*</span>
                </label>
                <textarea
                  required
                  value={seriousDescription}
                  onChange={(e) => setSeriousDescription(e.target.value)}
                  placeholder="Describe the severity, damage assessment, risk to operations, and reasons why external authorization or replacement is necessary..."
                  rows={4}
                  className="w-full p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-sm text-[#1E1D1B] focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSeriousModalOpen(false)}
                  className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] hover:bg-[#D6CEC0] text-[#1E1D1B] text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-[4px] bg-[#8C3B2B] hover:bg-red-700 disabled:opacity-50 text-[#F7F4EE] text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 "
                >
                  
                  {isPending ? "Submitting..." : "Submit to Manager & Admin"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Maintenance Expenditure Report Modal (Issue 2B & 15) */}
      {expModalTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
          <div className="w-full max-w-2xl rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#D6CEC0]">
              <h3 className="text-lg font-bold text-[#1E1D1B] font-serif">
                Maintenance Expenditure Report — Room {expModalTask.room_number} (#{expModalTask.task_id})
              </h3>
              <button
                type="button"
                onClick={() => setExpModalTask(null)}
                className="text-xs px-2.5 py-1 rounded-[4px] bg-[#E6DFD1] text-[#1E1D1B] cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmitExpenditure} className="mt-4 space-y-4 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wider text-[#5C574F]">
                    Materials / Parts Purchased
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpMaterials((prev) => [...prev, { name: "", quantity: "1", unitPrice: "0" }])
                    }
                    className="px-2.5 py-1 rounded-[4px] bg-[#14213D] text-[#F7F4EE] font-semibold cursor-pointer"
                  >
                    + Add Material
                  </button>
                </div>
                {expMaterials.map((mat, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Material / Part name"
                      value={mat.name}
                      onChange={(e) => {
                        const next = [...expMaterials];
                        next[idx].name = e.target.value;
                        setExpMaterials(next);
                      }}
                      className="col-span-6 p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Qty"
                      value={mat.quantity}
                      onChange={(e) => {
                        const next = [...expMaterials];
                        next[idx].quantity = e.target.value;
                        setExpMaterials(next);
                      }}
                      className="col-span-2 p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Unit PKR"
                      value={mat.unitPrice}
                      onChange={(e) => {
                        const next = [...expMaterials];
                        next[idx].unitPrice = e.target.value;
                        setExpMaterials(next);
                      }}
                      className="col-span-3 p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                    />
                    <button
                      type="button"
                      onClick={() => setExpMaterials((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-[#8C3B2B] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Labour Cost (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expLabourCost}
                    onChange={(e) => setExpLabourCost(e.target.value)}
                    className="w-full p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    External Service (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expServiceCost}
                    onChange={(e) => setExpServiceCost(e.target.value)}
                    className="w-full p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Approved Budget (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={expApprovedBudget}
                    onChange={(e) => setExpApprovedBudget(e.target.value)}
                    className="w-full p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Receipt / Evidence Reference *
                  </label>
                  <input
                    type="text"
                    required
                    value={expReceiptRef}
                    onChange={(e) => setExpReceiptRef(e.target.value)}
                    placeholder="e.g. INV-8841 / Receipt #102"
                    className="w-full p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-[#5C574F] mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    placeholder="Additional details"
                    className="w-full p-2 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0]"
                  />
                </div>
              </div>

              {(() => {
                const matTotal = expMaterials.reduce(
                  (s, m) => s + (Number(m.quantity) || 0) * (Number(m.unitPrice) || 0),
                  0
                );
                const totalExp = matTotal + (Number(expLabourCost) || 0) + (Number(expServiceCost) || 0);
                const remBudget = (Number(expApprovedBudget) || 0) - totalExp;
                return (
                  <div className="p-3 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] flex flex-wrap justify-between gap-2 font-mono">
                    <span>Materials: PKR {matTotal.toLocaleString()}</span>
                    <span className="font-bold">Total: PKR {totalExp.toLocaleString()}</span>
                    <span className={remBudget < 0 ? "text-[#8C3B2B] font-bold" : "text-[#3F5E4D] font-bold"}>
                      Remaining Budget: PKR {remBudget.toLocaleString()}
                    </span>
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#D6CEC0]">
                <button
                  type="button"
                  onClick={() => setExpModalTask(null)}
                  className="px-4 py-2 rounded-[4px] bg-[#E6DFD1] text-[#1E1D1B] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-[4px] bg-[#14213D] text-[#F7F4EE] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isPending ? "Submitting..." : "Submit Expenditure Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
