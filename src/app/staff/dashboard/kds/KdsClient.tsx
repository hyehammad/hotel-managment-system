"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateKdsItemStatusAction } from "@/app/actions/dining";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";
import type { kds_status } from "@prisma/client";

interface KdsData {
  stations: Array<{
    station_id: number;
    code: string;
    name: string;
  }>;
  tickets: Array<{
    ticket_id: number;
    ticket_number: string;
    station_id: number;
    station_name: string;
    priority: string;
    status: string;
    order_number: string;
    order_type: string;
    outlet_name: string;
    counter_name: string | null;
    room_number: string | null;
    table_number: string | null;
    created_at: string;
    started_at: string | null;
    ready_at: string | null;
    served_at: string | null;
    items: Array<{
      ticket_item_id: number;
      status: string;
      quantity: number;
      item_name: string;
      variant_name: string | null;
      notes: string | null;
    }>;
  }>;
}

export default function KdsClient({
  initialData,
  userRole,
}: {
  initialData: KdsData;
  userRole: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedStationId, setSelectedStationId] = useState<number | "all">(
    "all"
  );
  const [viewMode, setViewMode] = useState<"active" | "served">("active");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const visibleTickets = useMemo(() => {
    return initialData.tickets.filter((t) => {
      if (
        selectedStationId !== "all" &&
        t.station_id !== selectedStationId
      ) {
        return false;
      }
      const isDone = t.status === "served" || t.status === "cancelled";
      return viewMode === "active" ? !isDone : isDone;
    });
  }, [initialData.tickets, selectedStationId, viewMode]);

  const handleStatusUpdate = (ticketItemId: number, nextStatus: kds_status) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await updateKdsItemStatusAction(ticketItemId, nextStatus);
        setFeedback({
          type: "success",
          text: `Ticket item #${ticketItemId} updated to ${nextStatus.toUpperCase()}.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to update KDS item status.",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#745A36] font-medium">
            Kitchen Display System · {userRole}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Live Kitchen Stations &amp; Ticket Queue
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("active")}
            className={`px-3.5 py-2 text-xs uppercase tracking-[0.1em] rounded-[4px] border cursor-pointer ${
              viewMode === "active"
                ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0]"
            }`}
          >
            Active Queue
          </button>
          <button
            type="button"
            onClick={() => setViewMode("served")}
            className={`px-3.5 py-2 text-xs uppercase tracking-[0.1em] rounded-[4px] border cursor-pointer ${
              viewMode === "served"
                ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0]"
            }`}
          >
            Served / History
          </button>
          <BrandButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => router.refresh()}
          >
            Refresh Queue
          </BrandButton>
        </div>
      </div>

      {/* Station Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedStationId("all")}
          className={`px-3.5 py-1.5 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
            selectedStationId === "all"
              ? "bg-[#9A7B4F] text-[#F7F4EE] border-[#9A7B4F]"
              : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B]"
          }`}
        >
          All Stations
        </button>
        {initialData.stations.map((st) => (
          <button
            key={st.station_id}
            type="button"
            onClick={() => setSelectedStationId(st.station_id)}
            className={`px-3.5 py-1.5 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
              selectedStationId === st.station_id
                ? "bg-[#9A7B4F] text-[#F7F4EE] border-[#9A7B4F]"
                : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B]"
            }`}
          >
            {st.name}
          </button>
        ))}
      </div>

      {feedback && (
        <BrandAlert tone={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </BrandAlert>
      )}

      {/* Ticket Grid */}
      {visibleTickets.length === 0 ? (
        <BrandEmptyState
          title="No Kitchen Tickets in This Queue"
          description="New dining orders routed to kitchen stations will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleTickets.map((ticket) => (
            <BrandSurface
              key={ticket.ticket_id}
              tone="stone"
              className="p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2 border-b border-[#D6CEC0] pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg text-[#14213D] ah-tabular">
                    {ticket.ticket_number}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ticket.priority !== "normal" && (
                      <BrandBadge status="maintenance">
                        {ticket.priority}
                      </BrandBadge>
                    )}
                    <BrandBadge
                      status={
                        ticket.status === "ready" || ticket.status === "served"
                          ? "available"
                          : "cleaning"
                      }
                    >
                      {ticket.status}
                    </BrandBadge>
                  </div>
                </div>

                <div className="text-xs text-[#5C574F] flex flex-wrap items-center justify-between gap-2 ah-tabular">
                  <span>
                    {ticket.station_name} · {ticket.outlet_name}
                    {ticket.counter_name ? ` (${ticket.counter_name})` : ""}
                  </span>
                  <span>
                    {new Date(ticket.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <div className="text-xs font-medium text-[#1E1D1B]">
                  {ticket.room_number
                    ? `Room ${ticket.room_number}`
                    : ticket.table_number
                    ? `Table ${ticket.table_number}`
                    : ticket.order_type.replace(/_/g, " ")}{" "}
                  · <span className="text-[#5C574F]">{ticket.order_number}</span>
                </div>
              </div>

              {/* Ticket Items */}
              <div className="space-y-3 flex-1">
                {ticket.items.map((item) => (
                  <div
                    key={item.ticket_item_id}
                    className="p-3 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-medium text-[#1E1D1B] ah-tabular">
                          {item.quantity}× {item.item_name}
                        </span>
                        {item.variant_name && (
                          <span className="text-[#5C574F] block text-[11px]">
                            {item.variant_name}
                          </span>
                        )}
                        {item.notes && (
                          <span className="text-[#8C3B2B] block text-[11px] mt-0.5">
                            Note: {item.notes}
                          </span>
                        )}
                      </div>
                      <BrandBadge
                        status={
                          item.status === "ready" || item.status === "served"
                            ? "available"
                            : item.status === "cancelled"
                            ? "maintenance"
                            : "cleaning"
                        }
                      >
                        {item.status}
                      </BrandBadge>
                    </div>

                    {item.status !== "served" &&
                      item.status !== "cancelled" && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.status === "queued" && (
                            <BrandButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusUpdate(
                                  item.ticket_item_id,
                                  "preparing"
                                )
                              }
                            >
                              Start Prep
                            </BrandButton>
                          )}
                          {(item.status === "queued" ||
                            item.status === "preparing") && (
                            <BrandButton
                              type="button"
                              variant="bronze"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusUpdate(item.ticket_item_id, "ready")
                              }
                            >
                              Mark Ready
                            </BrandButton>
                          )}
                          {item.status === "ready" && (
                            <BrandButton
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusUpdate(
                                  item.ticket_item_id,
                                  "served"
                                )
                              }
                            >
                              Serve / Bump
                            </BrandButton>
                          )}
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </BrandSurface>
          ))}
        </div>
      )}
    </div>
  );
}
