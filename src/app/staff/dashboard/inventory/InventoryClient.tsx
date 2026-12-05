"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  adjustStockAction,
  createPurchaseOrderAction,
  approvePurchaseOrderAction,
  receiveGoodsAction,
  createStockTransferAction,
  dispatchTransferAction,
  receiveTransferAction,
  recalculateRecipeCostAction,
} from "@/app/actions/inventory";
import { formatPKR } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

type InventoryData = Awaited<
  ReturnType<
    typeof import("@/app/actions/inventory").getInventoryOverviewDataAction
  >
>;

export default function InventoryClient({
  initialData,
  userRole,
}: {
  initialData: InventoryData;
  userRole: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const roleLower = userRole.toLowerCase();
  const canApproveOrAdjust = roleLower === "admin" || roleLower === "manager";

  const [activeTab, setActiveTab] = useState<
    "stock" | "purchasing" | "recipes" | "transfers"
  >("stock");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Stock Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Stock Adjustment Modal
  const [adjustItemId, setAdjustItemId] = useState<number | null>(null);
  const [adjustLocationId, setAdjustLocationId] = useState<number>(
    initialData.locations[0]?.location_id ?? 0
  );
  const [adjustType, setAdjustType] = useState<
    "adjustment_in" | "adjustment_out" | "wastage"
  >("adjustment_in");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustCost, setAdjustCost] = useState("");
  const [adjustNotes, setAdjustNotes] = useState("");

  // New PO Form
  const [showNewPo, setShowNewPo] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState<number>(
    initialData.suppliers[0]?.supplier_id ?? 0
  );
  const [poLocationId, setPoLocationId] = useState<number>(
    initialData.locations[0]?.location_id ?? 0
  );
  const [poNotes, setPoNotes] = useState("");
  const [poLines, setPoLines] = useState<
    Array<{ itemId: number; orderedQty: string; unitCost: string }>
  >([
    {
      itemId: initialData.items[0]?.item_id ?? 0,
      orderedQty: "10",
      unitCost: "100",
    },
  ]);

  // Receive GRN Modal
  const [grnPoId, setGrnPoId] = useState<number | null>(null);
  const [grnQuantities, setGrnQuantities] = useState<Record<number, string>>(
    {}
  );

  // Recipe Costing
  const [recipeLocationId, setRecipeLocationId] = useState<number>(
    initialData.locations[0]?.location_id ?? 0
  );
  const [liveRecipeCosts, setLiveRecipeCosts] = useState<
    Record<number, { totalCost: number; portionCost: number }>
  >({});

  // New Transfer Form
  const [showNewTransfer, setShowNewTransfer] = useState(false);
  const [fromLocId, setFromLocId] = useState<number>(
    initialData.locations[0]?.location_id ?? 0
  );
  const [toLocId, setToLocId] = useState<number>(
    initialData.locations[1]?.location_id ??
      initialData.locations[0]?.location_id ??
      0
  );
  const [xferItemId, setXferItemId] = useState<number>(
    initialData.items[0]?.item_id ?? 0
  );
  const [xferQty, setXferQty] = useState("5");
  const [xferNotes, setXferNotes] = useState("");

  // Receive Transfer Modal
  const [receiveXferId, setReceiveXferId] = useState<number | null>(null);
  const [receiveXferQtys, setReceiveXferQtys] = useState<
    Record<number, string>
  >({});

  const totalInventoryValue = useMemo(
    () => initialData.items.reduce((s, it) => s + it.total_value, 0),
    [initialData.items]
  );
  const lowStockCount = useMemo(
    () => initialData.items.filter((it) => it.is_low_stock).length,
    [initialData.items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return initialData.items.filter((it) => {
      if (categoryFilter !== "all" && it.category !== categoryFilter) {
        return false;
      }
      if (lowStockOnly && !it.is_low_stock) return false;
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !it.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [initialData.items, searchQuery, categoryFilter, lowStockOnly]);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(initialData.items.map((i) => i.category)))],
    [initialData.items]
  );

  const handleAdjustStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItemId) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await adjustStockAction({
          itemId: adjustItemId,
          locationId: adjustLocationId,
          movementType: adjustType,
          quantity: Number(adjustQty),
          unitCost: adjustCost ? Number(adjustCost) : undefined,
          notes: adjustNotes.trim() || undefined,
        });
        setAdjustItemId(null);
        setAdjustNotes("");
        setFeedback({
          type: "success",
          text: "Stock adjustment recorded in perpetual inventory ledger.",
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Stock adjustment failed.",
        });
      }
    });
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        const po = await createPurchaseOrderAction({
          supplierId: poSupplierId,
          locationId: poLocationId,
          notes: poNotes.trim() || undefined,
          items: poLines.map((l) => ({
            itemId: l.itemId,
            orderedQty: Number(l.orderedQty),
            unitCost: Number(l.unitCost),
          })),
        });
        setShowNewPo(false);
        setPoNotes("");
        setFeedback({
          type: "success",
          text: `Purchase Order ${po.po_number} created in draft status.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to create PO.",
        });
      }
    });
  };

  const handleApprovePo = (poId: number) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await approvePurchaseOrderAction(poId);
        setFeedback({
          type: "success",
          text: `Purchase Order #${poId} approved for receiving.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to approve PO.",
        });
      }
    });
  };

  const handleReceiveGrn = () => {
    const po = initialData.purchaseOrders.find((p) => p.po_id === grnPoId);
    if (!po) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        const lines = po.items
          .map((pi) => {
            const remaining = Math.max(0, pi.ordered_qty - pi.received_qty);
            const qty = Number(grnQuantities[pi.po_item_id] ?? remaining);
            return {
              poItemId: pi.po_item_id,
              itemId: pi.item_id,
              acceptedQty: qty,
              unitCost: pi.unit_cost,
            };
          })
          .filter((l) => l.acceptedQty > 0);

        if (lines.length === 0) {
          throw new Error("Enter at least one positive quantity to receive.");
        }

        const grn = await receiveGoodsAction({
          poId: po.po_id,
          supplierId: po.supplier_id,
          locationId: po.location_id,
          lines,
        });
        setGrnPoId(null);
        setFeedback({
          type: "success",
          text: `Goods Receipt ${grn.grn_number} posted (Inventory & GRNI updated).`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Goods receipt failed.",
        });
      }
    });
  };

  const handleRecalcRecipe = (recipeId: number) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const cost = await recalculateRecipeCostAction(
          recipeId,
          recipeLocationId
        );
        setLiveRecipeCosts((prev) => ({ ...prev, [recipeId]: cost }));
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Recipe calculation failed.",
        });
      }
    });
  };

  const handleCreateTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        const xfer = await createStockTransferAction({
          fromLocationId: fromLocId,
          toLocationId: toLocId,
          notes: xferNotes.trim() || undefined,
          items: [{ itemId: xferItemId, requestedQty: Number(xferQty) }],
        });
        setShowNewTransfer(false);
        setXferNotes("");
        setFeedback({
          type: "success",
          text: `Stock Transfer ${xfer.transfer_number} requested.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Transfer creation failed.",
        });
      }
    });
  };

  const handleDispatchTransfer = (transferId: number) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await dispatchTransferAction(transferId);
        setFeedback({
          type: "success",
          text: `Transfer #${transferId} dispatched (in transit).`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Transfer dispatch failed.",
        });
      }
    });
  };

  const handleReceiveTransfer = () => {
    const xfer = initialData.transfers.find(
      (t) => t.transfer_id === receiveXferId
    );
    if (!xfer) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await receiveTransferAction(
          xfer.transfer_id,
          xfer.items.map((ti) => ({
            transferItemId: ti.transfer_item_id,
            receivedQty: Number(
              receiveXferQtys[ti.transfer_item_id] ?? ti.dispatched_qty
            ),
          }))
        );
        setReceiveXferId(null);
        setFeedback({
          type: "success",
          text: `Transfer ${xfer.transfer_number} received at destination.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Transfer receipt failed.",
        });
      }
    });
  };

  const grnPo = initialData.purchaseOrders.find((p) => p.po_id === grnPoId);
  const receiveXfer = initialData.transfers.find(
    (t) => t.transfer_id === receiveXferId
  );

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#745A36] font-medium">
            Phase 21C Perpetual Inventory · {userRole}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Inventory, Purchasing, Recipes &amp; Transfers
          </h2>
          <div className="flex flex-wrap gap-3 mt-1 text-xs">
            <a
              href="/staff/dashboard/accounting"
              className="text-[#14213D] hover:text-[#9A7B4F] underline underline-offset-4"
            >
              Open AP &amp; General Ledger →
            </a>
            <a
              href="/staff/dashboard/dining"
              className="text-[#5C574F] hover:text-[#1E1D1B] underline underline-offset-4"
            >
              Open Dining POS →
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["stock", `Stock (${initialData.items.length})`],
              ["purchasing", `Purchasing (${initialData.purchaseOrders.length})`],
              ["recipes", `Recipes (${initialData.recipes.length})`],
              ["transfers", `Transfers (${initialData.transfers.length})`],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 text-xs uppercase tracking-[0.08em] font-medium rounded-[4px] border cursor-pointer ${
                activeTab === tab
                  ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                  : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0] hover:text-[#1E1D1B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y lg:divide-y-0 lg:divide-x divide-[#D6CEC0] ah-tabular">
        <div className="p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F]">
            Active SKUs
          </p>
          <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
            {initialData.items.length}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#8C3B2B]">
            Low-Stock Alerts
          </p>
          <p className="font-serif text-2xl text-[#8C3B2B] mt-1">
            {lowStockCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#745A36]">
            Total Stock Valuation
          </p>
          <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
            {formatPKR(totalInventoryValue)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F]">
            Storage Locations
          </p>
          <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
            {initialData.locations.length}
          </p>
        </div>
      </div>

      {feedback && (
        <BrandAlert tone={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </BrandAlert>
      )}

      {/* TAB 1: STOCK BALANCES & MOVEMENTS */}
      {activeTab === "stock" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Search SKU or item name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 px-3.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "all" ? "All Categories" : c.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setLowStockOnly(!lowStockOnly)}
              className={`px-3.5 py-2 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
                lowStockOnly
                  ? "bg-[#8C3B2B] text-[#F7F4EE] border-[#8C3B2B]"
                  : "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0]"
              }`}
            >
              Low Stock Only
            </button>
          </div>

          <BrandSurface tone="ivory" className="overflow-hidden">
            {filteredItems.length === 0 ? (
              <div className="p-6">
                <BrandEmptyState
                  title="No Inventory Items Match"
                  description="Adjust search or category filters, or seed inventory items."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-3 px-4 font-medium">SKU / Item</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">
                        Location Balances
                      </th>
                      <th className="py-3 px-4 font-medium">On Hand</th>
                      <th className="py-3 px-4 font-medium">Valuation</th>
                      <th className="py-3 px-4 font-medium">Par Status</th>
                      {canApproveOrAdjust && (
                        <th className="py-3 px-4 text-right font-medium">
                          Action
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0]">
                    {filteredItems.map((it) => (
                      <tr key={it.item_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1E1D1B]">
                            {it.name}
                          </div>
                          <div className="text-[11px] text-[#5C574F] ah-tabular">
                            {it.sku}
                          </div>
                        </td>
                        <td className="py-3 px-4 capitalize text-[#5C574F]">
                          {it.category.replace(/_/g, " ")}
                        </td>
                        <td className="py-3 px-4 text-[#5C574F] ah-tabular">
                          {it.balances.length === 0
                            ? "No location balance"
                            : it.balances
                                .map(
                                  (b) =>
                                    `${b.location_name}: ${b.quantity_on_hand.toFixed(2)} ${it.unit_code} (${formatPKR(b.weighted_avg_cost)} WAC)`
                                )
                                .join(" · ")}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#1E1D1B] ah-tabular">
                          {it.total_on_hand.toFixed(2)} {it.unit_code}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#745A36] ah-tabular">
                          {formatPKR(it.total_value)}
                        </td>
                        <td className="py-3 px-4">
                          <BrandBadge
                            status={
                              it.is_low_stock ? "maintenance" : "available"
                            }
                          >
                            {it.is_low_stock
                              ? `Low (Par ${it.reorder_point})`
                              : "Healthy"}
                          </BrandBadge>
                        </td>
                        {canApproveOrAdjust && (
                          <td className="py-3 px-4 text-right">
                            <BrandButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setAdjustItemId(it.item_id)}
                            >
                              Adjust
                            </BrandButton>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BrandSurface>

          {/* Stock Movements */}
          <BrandSurface tone="stone" className="p-5 space-y-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Recent Stock Movements
            </h3>
            {initialData.movements.length === 0 ? (
              <p className="text-xs text-[#5C574F]">
                No stock movements recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px] bg-[#F7F4EE]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium">Item</th>
                      <th className="py-2.5 px-4 font-medium">Location</th>
                      <th className="py-2.5 px-4 font-medium">Type</th>
                      <th className="py-2.5 px-4 font-medium">Delta</th>
                      <th className="py-2.5 px-4 font-medium">Total Cost</th>
                      <th className="py-2.5 px-4 font-medium">Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0] ah-tabular">
                    {initialData.movements.map((m) => (
                      <tr key={m.movement_id}>
                        <td className="py-2.5 px-4 text-[#5C574F]">
                          {new Date(m.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#1E1D1B]">
                          {m.item_name}
                        </td>
                        <td className="py-2.5 px-4 text-[#5C574F]">
                          {m.location_name}
                        </td>
                        <td className="py-2.5 px-4 uppercase text-[10px]">
                          {m.movement_type.replace(/_/g, " ")}
                        </td>
                        <td
                          className={`py-2.5 px-4 font-medium ${
                            m.quantity_delta >= 0
                              ? "text-[#3F5E4D]"
                              : "text-[#8C3B2B]"
                          }`}
                        >
                          {m.quantity_delta >= 0 ? "+" : ""}
                          {m.quantity_delta.toFixed(2)} {m.unit_code}
                        </td>
                        <td className="py-2.5 px-4 text-[#1E1D1B]">
                          {formatPKR(m.total_cost)}
                        </td>
                        <td className="py-2.5 px-4 text-[#5C574F]">
                          {m.reference_no || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BrandSurface>
        </div>
      )}

      {/* TAB 2: PURCHASING, SUPPLIERS & GRN */}
      {activeTab === "purchasing" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Purchase Orders &amp; Goods Receipts (GRN)
            </h3>
            <BrandButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowNewPo(!showNewPo)}
            >
              {showNewPo ? "Close PO Form" : "+ Create Purchase Order"}
            </BrandButton>
          </div>

          {showNewPo && (
            <BrandSurface tone="stone" className="p-5">
              <form onSubmit={handleCreatePo} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[11px] uppercase tracking-[0.1em] text-[#5C574F] block mb-1">
                      Supplier
                    </label>
                    <select
                      value={poSupplierId}
                      onChange={(e) => setPoSupplierId(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    >
                      {initialData.suppliers.map((s) => (
                        <option key={s.supplier_id} value={s.supplier_id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-[0.1em] text-[#5C574F] block mb-1">
                      Destination Location
                    </label>
                    <select
                      value={poLocationId}
                      onChange={(e) => setPoLocationId(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    >
                      {initialData.locations.map((l) => (
                        <option key={l.location_id} value={l.location_id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-[0.1em] text-[#5C574F] block mb-1">
                      Notes
                    </label>
                    <input
                      type="text"
                      value={poNotes}
                      onChange={(e) => setPoNotes(e.target.value)}
                      placeholder="Optional PO notes..."
                      className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    />
                  </div>
                </div>

                {poLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                  >
                    <div className="sm:col-span-2">
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Item
                      </label>
                      <select
                        value={line.itemId}
                        onChange={(e) =>
                          setPoLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? { ...l, itemId: Number(e.target.value) }
                                : l
                            )
                          )
                        }
                        className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                      >
                        {initialData.items.map((it) => (
                          <option key={it.item_id} value={it.item_id}>
                            {it.name} ({it.unit_code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Ordered Qty
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={line.orderedQty}
                        onChange={(e) =>
                          setPoLines((prev) =>
                            prev.map((l, i) =>
                              i === idx ? { ...l, orderedQty: e.target.value } : l
                            )
                          )
                        }
                        className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Unit Cost (PKR)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.unitCost}
                        onChange={(e) =>
                          setPoLines((prev) =>
                            prev.map((l, i) =>
                              i === idx ? { ...l, unitCost: e.target.value } : l
                            )
                          )
                        }
                        className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                      />
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap justify-between gap-2 pt-2">
                  <BrandButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setPoLines((prev) => [
                        ...prev,
                        {
                          itemId: initialData.items[0]?.item_id ?? 0,
                          orderedQty: "5",
                          unitCost: "100",
                        },
                      ])
                    }
                  >
                    + Add Line Item
                  </BrandButton>
                  <BrandButton type="submit" variant="primary" size="sm" loading={isPending}>
                    Save Draft PO
                  </BrandButton>
                </div>
              </form>
            </BrandSurface>
          )}

          <BrandSurface tone="ivory" className="overflow-hidden">
            {initialData.purchaseOrders.length === 0 ? (
              <div className="p-6">
                <BrandEmptyState
                  title="No Purchase Orders"
                  description="Create a draft purchase order to procure inventory from approved suppliers."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-3 px-4 font-medium">PO #</th>
                      <th className="py-3 px-4 font-medium">Supplier</th>
                      <th className="py-3 px-4 font-medium">Location</th>
                      <th className="py-3 px-4 font-medium">Items</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0]">
                    {initialData.purchaseOrders.map((po) => (
                      <tr key={po.po_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3.5 px-4 font-medium text-[#14213D] ah-tabular">
                          {po.po_number}
                        </td>
                        <td className="py-3.5 px-4 text-[#1E1D1B]">
                          {po.supplier_name}
                        </td>
                        <td className="py-3.5 px-4 text-[#5C574F]">
                          {po.location_name}
                        </td>
                        <td className="py-3.5 px-4 text-[#5C574F] ah-tabular">
                          {po.items
                            .map(
                              (i) =>
                                `${i.item_name} (${i.received_qty}/${i.ordered_qty} ${i.unit_code})`
                            )
                            .join(", ")}
                        </td>
                        <td className="py-3.5 px-4">
                          <BrandBadge
                            status={
                              po.status === "received"
                                ? "available"
                                : po.status === "cancelled"
                                ? "maintenance"
                                : "cleaning"
                            }
                          >
                            {po.status.replace(/_/g, " ")}
                          </BrandBadge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex gap-2">
                            {po.status === "draft" && canApproveOrAdjust && (
                              <BrandButton
                                type="button"
                                variant="bronze"
                                size="sm"
                                loading={isPending}
                                onClick={() => handleApprovePo(po.po_id)}
                              >
                                Approve PO
                              </BrandButton>
                            )}
                            {(po.status === "approved" ||
                              po.status === "partially_received") && (
                              <BrandButton
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setGrnPoId(po.po_id);
                                  setGrnQuantities({});
                                }}
                              >
                                Receive GRN
                              </BrandButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BrandSurface>
        </div>
      )}

      {/* TAB 3: RECIPES & COSTING */}
      {activeTab === "recipes" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Culinary Recipes &amp; Portion Costing
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#5C574F]">Costing Location:</span>
              <select
                value={recipeLocationId}
                onChange={(e) => setRecipeLocationId(Number(e.target.value))}
                className="px-3 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
              >
                {initialData.locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {initialData.recipes.length === 0 ? (
            <BrandEmptyState
              title="No Active Recipes"
              description="Recipes linked to menu items will display ingredient composition and WAC costing here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {initialData.recipes.map((r) => {
                const live = liveRecipeCosts[r.recipe_id];
                const portionCost =
                  live?.portionCost ?? r.latest_portion_cost;

                return (
                  <BrandSurface
                    key={r.recipe_id}
                    tone="stone"
                    className="p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#D6CEC0] pb-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#745A36]">
                          {r.recipe_group_code} · v{r.version}
                        </p>
                        <h4 className="font-serif text-xl text-[#1E1D1B]">
                          {r.name}
                        </h4>
                        <p className="text-xs text-[#5C574F] ah-tabular">
                          Yield: {r.yield_quantity} {r.yield_unit_code}
                        </p>
                      </div>
                      <div className="text-right ah-tabular">
                        <span className="text-[10px] uppercase text-[#5C574F] block">
                          Portion Cost
                        </span>
                        <span className="font-serif text-lg text-[#14213D]">
                          {portionCost !== null
                            ? formatPKR(portionCost)
                            : "Not calculated"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F]">
                        Ingredients
                      </p>
                      {r.ingredients.map((ing) => (
                        <div
                          key={ing.ingredient_id}
                          className="flex justify-between py-1 border-b border-[#D6CEC0]/60 ah-tabular"
                        >
                          <span className="text-[#1E1D1B]">{ing.name}</span>
                          <span className="text-[#5C574F]">
                            {ing.quantity} {ing.unit_code} (Waste{" "}
                            {ing.waste_factor_percent}%)
                          </span>
                        </div>
                      ))}
                    </div>

                    {r.linked_menu_items.length > 0 && (
                      <div className="text-xs text-[#5C574F] ah-tabular">
                        Linked Menu:{" "}
                        {r.linked_menu_items
                          .map((m) => `${m.name} (${formatPKR(m.base_price)})`)
                          .join(", ")}
                      </div>
                    )}

                    <BrandButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={isPending}
                      onClick={() => handleRecalcRecipe(r.recipe_id)}
                    >
                      Recalculate Live WAC Cost
                    </BrandButton>
                  </BrandSurface>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STOCK TRANSFERS */}
      {activeTab === "transfers" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Inter-Location Stock Transfers
            </h3>
            <BrandButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowNewTransfer(!showNewTransfer)}
            >
              {showNewTransfer ? "Close Transfer Form" : "+ New Stock Transfer"}
            </BrandButton>
          </div>

          {showNewTransfer && (
            <BrandSurface tone="stone" className="p-5">
              <form
                onSubmit={handleCreateTransfer}
                className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
              >
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    From Location
                  </label>
                  <select
                    value={fromLocId}
                    onChange={(e) => setFromLocId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    {initialData.locations.map((l) => (
                      <option key={l.location_id} value={l.location_id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    To Location
                  </label>
                  <select
                    value={toLocId}
                    onChange={(e) => setToLocId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    {initialData.locations.map((l) => (
                      <option key={l.location_id} value={l.location_id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Item
                  </label>
                  <select
                    value={xferItemId}
                    onChange={(e) => setXferItemId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    {initialData.items.map((it) => (
                      <option key={it.item_id} value={it.item_id}>
                        {it.name} ({it.unit_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={xferQty}
                    onChange={(e) => setXferQty(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                  />
                </div>
                <BrandButton type="submit" variant="primary" size="sm" loading={isPending}>
                  Request Transfer
                </BrandButton>
              </form>
            </BrandSurface>
          )}

          <BrandSurface tone="ivory" className="overflow-hidden">
            {initialData.transfers.length === 0 ? (
              <div className="p-6">
                <BrandEmptyState
                  title="No Stock Transfers"
                  description="Inter-location transfers between warehouses, kitchens, and bars appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Transfer #</th>
                      <th className="py-3 px-4 font-medium">Route</th>
                      <th className="py-3 px-4 font-medium">Items</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 text-right font-medium">
                        Workflow
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0]">
                    {initialData.transfers.map((t) => (
                      <tr key={t.transfer_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3.5 px-4 font-medium text-[#14213D] ah-tabular">
                          {t.transfer_number}
                        </td>
                        <td className="py-3.5 px-4 text-[#1E1D1B]">
                          {t.from_location_name} → {t.to_location_name}
                        </td>
                        <td className="py-3.5 px-4 text-[#5C574F] ah-tabular">
                          {t.items
                            .map(
                              (i) =>
                                `${i.item_name} (${i.requested_qty} ${i.unit_code})`
                            )
                            .join(", ")}
                        </td>
                        <td className="py-3.5 px-4">
                          <BrandBadge
                            status={
                              t.status === "received"
                                ? "available"
                                : t.status === "discrepancy_resolved"
                                ? "maintenance"
                                : "cleaning"
                            }
                          >
                            {t.status.replace(/_/g, " ")}
                          </BrandBadge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex gap-2">
                            {(t.status === "requested" ||
                              t.status === "approved") && (
                              <BrandButton
                                type="button"
                                variant="bronze"
                                size="sm"
                                loading={isPending}
                                onClick={() =>
                                  handleDispatchTransfer(t.transfer_id)
                                }
                              >
                                Dispatch
                              </BrandButton>
                            )}
                            {t.status === "in_transit" && (
                              <BrandButton
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setReceiveXferId(t.transfer_id);
                                  setReceiveXferQtys({});
                                }}
                              >
                                Receive
                              </BrandButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BrandSurface>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustItemId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Adjust Stock"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAdjustStock}
            className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs"
          >
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Manual Stock Adjustment (Item #{adjustItemId})
            </h4>
            <div>
              <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                Location
              </label>
              <select
                value={adjustLocationId}
                onChange={(e) => setAdjustLocationId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
              >
                {initialData.locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                Movement Type
              </label>
              <select
                value={adjustType}
                onChange={(e) =>
                  setAdjustType(
                    e.target.value as
                      | "adjustment_in"
                      | "adjustment_out"
                      | "wastage"
                  )
                }
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
              >
                <option value="adjustment_in">Adjustment In (+)</option>
                <option value="adjustment_out">Adjustment Out (-)</option>
                <option value="wastage">Wastage / Spoilage (-)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                  Unit Cost (PKR, optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={adjustCost}
                  onChange={(e) => setAdjustCost(e.target.value)}
                  className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Audit reason / notes..."
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
            />
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAdjustItemId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton type="submit" variant="primary" size="sm" loading={isPending}>
                Apply Adjustment
              </BrandButton>
            </div>
          </form>
        </div>
      )}

      {/* Receive GRN Modal */}
      {grnPo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receive Goods"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs">
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Receive Goods (GRN) — {grnPo.po_number}
            </h4>
            <div className="space-y-2">
              {grnPo.items.map((pi) => {
                const remaining = Math.max(0, pi.ordered_qty - pi.received_qty);
                return (
                  <div
                    key={pi.po_item_id}
                    className="flex items-center justify-between gap-3 p-2.5 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
                  >
                    <div>
                      <p className="font-medium text-[#1E1D1B]">{pi.item_name}</p>
                      <p className="text-[11px] text-[#5C574F] ah-tabular">
                        Remaining: {remaining} {pi.unit_code} @{" "}
                        {formatPKR(pi.unit_cost)}
                      </p>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={remaining}
                      value={grnQuantities[pi.po_item_id] ?? String(remaining)}
                      onChange={(e) =>
                        setGrnQuantities((prev) => ({
                          ...prev,
                          [pi.po_item_id]: e.target.value,
                        }))
                      }
                      className="w-24 px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setGrnPoId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="button"
                variant="primary"
                size="sm"
                loading={isPending}
                onClick={handleReceiveGrn}
              >
                Post GRN &amp; GRNI
              </BrandButton>
            </div>
          </div>
        </div>
      )}

      {/* Receive Transfer Modal */}
      {receiveXfer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receive Transfer"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs">
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Receive Transfer — {receiveXfer.transfer_number}
            </h4>
            <div className="space-y-2">
              {receiveXfer.items.map((ti) => (
                <div
                  key={ti.transfer_item_id}
                  className="flex items-center justify-between gap-3 p-2.5 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
                >
                  <div>
                    <p className="font-medium text-[#1E1D1B]">{ti.item_name}</p>
                    <p className="text-[11px] text-[#5C574F] ah-tabular">
                      Dispatched: {ti.dispatched_qty} {ti.unit_code}
                    </p>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={ti.dispatched_qty}
                    value={
                      receiveXferQtys[ti.transfer_item_id] ??
                      String(ti.dispatched_qty)
                    }
                    onChange={(e) =>
                      setReceiveXferQtys((prev) => ({
                        ...prev,
                        [ti.transfer_item_id]: e.target.value,
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setReceiveXferId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="button"
                variant="primary"
                size="sm"
                loading={isPending}
                onClick={handleReceiveTransfer}
              >
                Confirm Receipt
              </BrandButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
