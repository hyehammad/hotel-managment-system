"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { reviewEscalatedIssue } from "@/app/actions/staff";
import type { SeriousIssueItem } from "@/lib/events";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

export default function SeriousIssuesReview({
  issues,
  userRole,
  highlightEscalationId,
}: {
  issues: SeriousIssueItem[];
  userRole: string;
  highlightEscalationId?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [selectedIssue, setSelectedIssue] = useState<SeriousIssueItem | null>(
    null
  );
  const [decision, setDecision] = useState<"approved" | "rejected">("approved");
  const [reviewNotes, setReviewNotes] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [viewTab, setViewTab] = useState<"pending" | "approved" | "history">(
    "pending"
  );

  const canReview =
    userRole?.toLowerCase() === "admin" ||
    userRole?.toLowerCase() === "manager";
  const highlightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (highlightEscalationId) {
      const target = issues.find((i) => i.id === highlightEscalationId);
      if (target) {
        if (target.status === "pending_approval") {
          setViewTab("pending");
        } else if (
          target.status === "approved" ||
          target.status === "in_progress"
        ) {
          setViewTab("approved");
        } else {
          setViewTab("history");
        }
        setTimeout(() => {
          highlightRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 150);
      }
    }
  }, [highlightEscalationId, issues]);

  const pendingIssues = issues.filter((i) => i.status === "pending_approval");
  const activeApprovedIssues = issues.filter(
    (i) => i.status === "approved" || i.status === "in_progress"
  );
  const historyIssues = issues.filter(
    (i) => i.status === "completed" || i.status === "rejected"
  );

  const visibleIssues =
    viewTab === "pending"
      ? pendingIssues
      : viewTab === "approved"
      ? activeApprovedIssues
      : historyIssues;

  const handleOpenDecisionModal = (
    issue: SeriousIssueItem,
    type: "approved" | "rejected"
  ) => {
    setSelectedIssue(issue);
    setDecision(type);
    setReviewNotes("");
    setFeedback(null);
  };

  const handleConfirmDecision = () => {
    if (!selectedIssue) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await reviewEscalatedIssue(
        selectedIssue.id,
        decision,
        reviewNotes
      );
      if (res.success) {
        setFeedback({
          type: "success",
          text: `Issue "${selectedIssue.title}" marked as ${decision}.`,
        });
        setSelectedIssue(null);
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Failed to submit review.",
        });
      }
    });
  };

  return (
    <BrandSurface tone="ivory" className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D6CEC0] pb-4">
        <div>
          <h3 className="font-serif text-xl text-[#1E1D1B]">
            Escalations Requiring Review
          </h3>
          <p className="text-xs text-[#5C574F] mt-0.5">
            Serious defects escalated for Manager or Administrator authorization.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["pending", `Pending (${pendingIssues.length})`],
              ["approved", `Active (${activeApprovedIssues.length})`],
              ["history", `History (${historyIssues.length})`],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setViewTab(tab)}
              className={`px-3 py-1.5 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
                viewTab === tab
                  ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                  : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <BrandAlert tone={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </BrandAlert>
      )}

      {visibleIssues.length === 0 ? (
        <BrandEmptyState
          title="No Escalations in This Queue"
          description="All escalated operational issues in this view have been addressed."
        />
      ) : (
        <div className="space-y-3">
          {visibleIssues.map((issue) => {
            const isHighlighted = issue.id === highlightEscalationId;
            return (
              <div
                key={issue.id}
                ref={isHighlighted ? highlightRef : undefined}
                className={`p-4 border rounded-[4px] bg-[#EFEAE0] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isHighlighted ? "border-[#9A7B4F] ring-1 ring-[#9A7B4F]" : "border-[#D6CEC0]"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BrandBadge
                      status={
                        issue.status === "pending_approval"
                          ? "cleaning"
                          : issue.status === "rejected"
                          ? "maintenance"
                          : "available"
                      }
                    >
                      {issue.status.replace("_", " ")}
                    </BrandBadge>
                    {issue.roomNumber && (
                      <span className="text-xs font-medium text-[#14213D] ah-tabular">
                        Room {issue.roomNumber}
                      </span>
                    )}
                    <span className="text-xs font-medium text-[#1E1D1B]">
                      {issue.title}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C574F]">{issue.description}</p>
                  <p className="text-[11px] text-[#5C574F] ah-tabular">
                    Reported by {issue.reportedBy}
                  </p>
                </div>

                {canReview && issue.status === "pending_approval" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <BrandButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handleOpenDecisionModal(issue, "approved")}
                    >
                      Approve
                    </BrandButton>
                    <BrandButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenDecisionModal(issue, "rejected")}
                    >
                      Decline
                    </BrandButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialog */}
      {selectedIssue && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm escalation review"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4">
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              {decision === "approved"
                ? "Approve Escalated Repair"
                : "Decline Escalation"}
            </h4>
            <p className="text-xs text-[#5C574F]">
              Issue: <strong className="text-[#1E1D1B]">{selectedIssue.title}</strong>
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="review-notes"
                className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F] block"
              >
                Review Notes
              </label>
              <textarea
                id="review-notes"
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Optional authorization or rejection notes..."
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedIssue(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="button"
                variant={decision === "approved" ? "primary" : "bronze"}
                size="sm"
                loading={isPending}
                onClick={handleConfirmDecision}
              >
                Confirm {decision === "approved" ? "Approval" : "Decline"}
              </BrandButton>
            </div>
          </div>
        </div>
      )}
    </BrandSurface>
  );
}
