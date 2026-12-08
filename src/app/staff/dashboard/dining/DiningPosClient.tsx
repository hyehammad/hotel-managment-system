"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createDiningOrderAction,
  postDiningToFolioAction,
  settleDirectDiningAction,
  redeemBreakfastAction,
  cancelDiningOrderAction,
} from "@/app/actions/dining";
import { formatPKR } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";
import type {
  dining_order_type,
  dining_settlement_mode,
  payments_method,
} from "@prisma/client";

interface DiningPosData {
  outlets: Array<{
    outlet_id: number;
    code: string;
    name: string;
    outlet_type: string;
    operating_hours: string | null;
    service_charge_pct: number;
    tax_rate_pct: number;
    counters: Array<{
      counter_id: number;
      code: string;
      name: string;
    }>;
  }>;
  categories: Array<{
    category_id: number;
    outlet_id: number;
    name: string;
  }>;
  menuItems: Array<{
    menu_item_id: number;
    outlet_id: number;
    counter_id: number | null;
    category_id: number;
    station_name: string | null;
    sku: string;
    name: string;
    description: string | null;
    base_price: number;
    is_available: boolean;
    is_sold_out: boolean;
    variants: Array<{
      variant_id: number;
      name: string;
      price_delta: number;
      is_available: boolean;
    }>;
  }>;
  orders: Array<{
    order_id: number;
    order_number: string;
    outlet_name: string;
    counter_name: string | null;
    order_type: string;
    settlement_mode: string;
    status: string;
    stay_id: number | null;
    room_number: string | null;
    table_number: string | null;
    subtotal: number;
    discount_amount: number;
    service_charge: number;
    tax_amount: number;
    total_amount: number;
    created_at: string;
    items: Array<{
      order_item_id: number;
      name: string;
      variant_name: string | null;
      quantity: number;
      unit_price: number;
      line_total: number;
      customization_notes: string | null;
    }>;
  }>;
  activeStays: Array<{
    stay_id: number;
    room_number: string;
    guest_id: number;
    guest_name: string;
    includes_breakfast: boolean;
    package_slots: number;
    has_membership_breakfast: boolean;
    today_redemptions: Array<{
      redemption_id: number;
      guest_slot: number;
      redeemed_at: string;
    }>;
  }>;
}

interface CartItem {
  key: string;
  menuItemId: number;
  variantId: number | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  notes: string;
}

export default function DiningPosClient({
  initialData,
  userRole,
}: {
  initialData: DiningPosData;
  userRole: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<"pos" | "orders" | "breakfast">(
    "pos"
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // POS Selection State
  const [selectedOutletId, setSelectedOutletId] = useState<number>(
    initialData.outlets[0]?.outlet_id ?? 0
  );
  const [selectedCounterId, setSelectedCounterId] = useState<number | null>(
    null
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | "all">(
    "all"
  );
  const [quickItemNumber, setQuickItemNumber] = useState("");
  const [quickItemQty, setQuickItemQty] = useState("1");
  const [selectedVariants, setSelectedVariants] = useState<
    Record<number, number | null>
  >({});

  // Cart & Order Metadata
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<dining_order_type>("dine_in");
  const [settlementMode, setSettlementMode] =
    useState<dining_settlement_mode>("direct_pay");
  const [selectedStayId, setSelectedStayId] = useState<number | "">("");
  const [tableNumber, setTableNumber] = useState("");

  // Order Settlement / Cancel Dialog State
  const [directMethod, setDirectMethod] = useState<
    Record<number, payments_method>
  >({});
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Breakfast Redemption State
  const [breakfastSlotByStay, setBreakfastSlotByStay] = useState<
    Record<number, number>
  >({});

  const selectedOutlet = useMemo(
    () =>
      initialData.outlets.find((o) => o.outlet_id === selectedOutletId) ??
      initialData.outlets[0],
    [initialData.outlets, selectedOutletId]
  );

  const outletCategories = useMemo(
    () =>
      initialData.categories.filter((c) => c.outlet_id === selectedOutletId),
    [initialData.categories, selectedOutletId]
  );

  const filteredMenuItems = useMemo(() => {
    return initialData.menuItems.filter((item) => {
      if (item.outlet_id !== selectedOutletId) return false;
      if (selectedCounterId && item.counter_id !== selectedCounterId) {
        return false;
      }
      if (
        selectedCategoryId !== "all" &&
        item.category_id !== selectedCategoryId
      ) {
        return false;
      }
      return true;
    });
  }, [
    initialData.menuItems,
    selectedOutletId,
    selectedCounterId,
    selectedCategoryId,
  ]);

  const handleOutletChange = (outletId: number) => {
    setSelectedOutletId(outletId);
    setSelectedCounterId(null);
    setSelectedCategoryId("all");
    const outlet = initialData.outlets.find((o) => o.outlet_id === outletId);
    if (outlet?.outlet_type === "food_court") {
      setOrderType("food_court");
    } else if (outlet?.outlet_type === "room_service") {
      setOrderType("room_service");
      setSettlementMode("room_folio");
    } else {
      setOrderType("dine_in");
    }
  };

  const addToCart = (item: DiningPosData["menuItems"][number]) => {
    const variantId =
      selectedVariants[item.menu_item_id] ??
      item.variants.find((v) => v.is_available)?.variant_id ??
      null;
    const variant = item.variants.find((v) => v.variant_id === variantId);
    const unitPrice = item.base_price + (variant?.price_delta ?? 0);
    const key = `${item.menu_item_id}-${variantId ?? "base"}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.menu_item_id,
          variantId,
          name: item.name,
          variantName: variant?.name ?? null,
          unitPrice,
          quantity: 1,
          notes: "",
        },
      ];
    });
  };

  const cartSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const isCompOrBreakfast =
    settlementMode === "complimentary" ||
    settlementMode === "breakfast_entitlement";
  const netSubtotal = isCompOrBreakfast ? 0 : cartSubtotal;
  const serviceCharge = selectedOutlet
    ? (netSubtotal * selectedOutlet.service_charge_pct) / 100
    : 0;
  const taxAmount = selectedOutlet
    ? (netSubtotal * selectedOutlet.tax_rate_pct) / 100
    : 0;
  const grandTotal = netSubtotal + serviceCharge + taxAmount;

  const handleCreateOrder = () => {
    if (!selectedOutlet || cart.length === 0) return;
    setFeedback(null);

    const stayObj = initialData.activeStays.find(
      (s) => s.stay_id === Number(selectedStayId)
    );

    if (settlementMode === "room_folio" && !stayObj) {
      setFeedback({
        type: "error",
        text: "Select an active checked-in stay to charge to a room folio.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const order = await createDiningOrderAction({
          outletId: selectedOutlet.outlet_id,
          counterId: selectedCounterId,
          orderType,
          settlementMode,
          stayId: stayObj?.stay_id ?? null,
          guestId: stayObj?.guest_id ?? null,
          roomNumber: stayObj?.room_number ?? null,
          tableNumber: tableNumber.trim() || null,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            variantId: c.variantId,
            quantity: c.quantity,
            customizationNotes: c.notes.trim() || null,
          })),
        });
        setCart([]);
        setTableNumber("");
        setFeedback({
          type: "success",
          text: `Order ${order.order_number} created and routed to Kitchen Display (KDS).`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to create dining order.",
        });
      }
    });
  };

  const handlePostToFolio = (orderId: number) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await postDiningToFolioAction(orderId);
        setFeedback({
          type: "success",
          text: `Order #${orderId} posted to guest room folio.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to post order to room folio.",
        });
      }
    });
  };

  const handleSettleDirect = (orderId: number) => {
    setFeedback(null);
    const method = directMethod[orderId] ?? "cash";
    startTransition(async () => {
      try {
        await settleDirectDiningAction(
          orderId,
          method,
          `POS-${orderId}-${Date.now()}`
        );
        setFeedback({
          type: "success",
          text: `Order #${orderId} settled directly (${method.toUpperCase()}).`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to settle dining order.",
        });
      }
    });
  };

  const handleConfirmCancel = () => {
    if (!cancelTargetId || !cancelReason.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await cancelDiningOrderAction(cancelTargetId, cancelReason.trim());
        setCancelTargetId(null);
        setCancelReason("");
        setFeedback({
          type: "success",
          text: `Order #${cancelTargetId} cancelled.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to cancel dining order.",
        });
      }
    });
  };

  const handleRedeemBreakfast = (stayId: number) => {
    setFeedback(null);
    const slot = breakfastSlotByStay[stayId] ?? 1;
    const todayIso = new Date().toISOString().split("T")[0];

    startTransition(async () => {
      try {
        await redeemBreakfastAction({
          stayId,
          redemptionDate: todayIso,
          guestSlot: slot,
        });
        setFeedback({
          type: "success",
          text: `Breakfast slot #${slot} redeemed for Stay #${stayId}.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Breakfast redemption failed or duplicate slot.",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Navigation Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#745A36] font-medium">
            Multi-Outlet Dining · {userRole}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Dining POS, Food Court &amp; Breakfast
          </h2>
          <div className="flex flex-wrap gap-3 mt-1 text-xs">
            <a
              href="/staff/dashboard/kds"
              className="text-[#14213D] hover:text-[#9A7B4F] underline underline-offset-4"
            >
              Open Kitchen Display (KDS) →
            </a>
            <a
              href="/staff/dashboard/reservations"
              className="text-[#5C574F] hover:text-[#1E1D1B] underline underline-offset-4"
            >
              View Guest Folios →
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["pos", "POS & Food Court"],
              ["orders", `Orders & Settlement (${initialData.orders.length})`],
              ["breakfast", `Breakfast (${initialData.activeStays.length} Stays)`],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium rounded-[4px] border cursor-pointer ${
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

      {feedback && (
        <BrandAlert tone={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </BrandAlert>
      )}

      {/* TAB 1: POS & FOOD COURT */}
      {activeTab === "pos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Outlets, Counters, Categories, Menu */}
          <div className="lg:col-span-8 space-y-5">
            {initialData.outlets.length === 0 ? (
              <BrandEmptyState
                title="No Active Dining Outlets"
                description="Seed or activate dining outlets in Phase 21D setup before creating POS orders."
              />
            ) : (
              <>
                {/* Outlet Selector */}
                <div className="flex flex-wrap gap-2">
                  {initialData.outlets.map((o) => (
                    <button
                      key={o.outlet_id}
                      type="button"
                      onClick={() => handleOutletChange(o.outlet_id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-[4px] border cursor-pointer ${
                        selectedOutletId === o.outlet_id
                          ? "bg-[#9A7B4F] text-[#F7F4EE] border-[#9A7B4F]"
                          : "bg-[#EFEAE0] text-[#1E1D1B] border-[#D6CEC0] hover:bg-[#E6DFD1]"
                      }`}
                    >
                      {o.name}
                    </button>
                  ))}
                </div>

                {/* Food Court Counter Selector */}
                {selectedOutlet && selectedOutlet.counters.length > 0 && (
                  <div className="p-3 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] flex flex-wrap items-center gap-2">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#5C574F] mr-2">
                      Food Court Counter:
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCounterId(null)}
                      className={`px-3 py-1 text-xs rounded-[4px] border cursor-pointer ${
                        selectedCounterId === null
                          ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                          : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0]"
                      }`}
                    >
                      All Counters
                    </button>
                    {selectedOutlet.counters.map((c) => (
                      <button
                        key={c.counter_id}
                        type="button"
                        onClick={() => setSelectedCounterId(c.counter_id)}
                        className={`px-3 py-1 text-xs rounded-[4px] border cursor-pointer ${
                          selectedCounterId === c.counter_id
                            ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                            : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0]"
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Category Tabs */}
                {outletCategories.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId("all")}
                      className={`px-3 py-1 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
                        selectedCategoryId === "all"
                          ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                          : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0]"
                      }`}
                    >
                      All Categories
                    </button>
                    {outletCategories.map((cat) => (
                      <button
                        key={cat.category_id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.category_id)}
                        className={`px-3 py-1 text-xs uppercase tracking-[0.08em] rounded-[4px] border cursor-pointer ${
                          selectedCategoryId === cat.category_id
                            ? "bg-[#14213D] text-[#F7F4EE] border-[#14213D]"
                            : "bg-[#F7F4EE] text-[#5C574F] border-[#D6CEC0]"
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Add by Item Number (Issue 3) */}
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0]">
                  <label htmlFor="dining-item-number" className="text-[11px] font-semibold uppercase tracking-wider text-[#5C574F]">
                    Quick Add by Item #
                  </label>
                  <input
                    id="dining-item-number"
                    type="text"
                    value={quickItemNumber}
                    onChange={(e) => setQuickItemNumber(e.target.value)}
                    placeholder="Enter Item # or SKU (e.g. MENU-001)"
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-xs font-mono text-[#1E1D1B]"
                  />
                  <input
                    aria-label="Quantity"
                    type="number"
                    min="1"
                    max="50"
                    value={quickItemQty}
                    onChange={(e) => setQuickItemQty(e.target.value)}
                    className="w-16 px-2.5 py-1.5 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] text-xs font-mono text-[#1E1D1B]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const q = quickItemNumber.trim().toLowerCase();
                      if (!q) return;
                      const match = initialData.menuItems.find(
                        (mi) =>
                          mi.sku.toLowerCase() === q ||
                          String(mi.menu_item_id) === q ||
                          mi.name.toLowerCase().includes(q)
                      );
                      if (!match) {
                        setFeedback({ type: "error", text: `Menu item "${quickItemNumber.trim()}" not found.` });
                        return;
                      }
                      if (!match.is_available || match.is_sold_out) {
                        setFeedback({ type: "error", text: `${match.name} (#${match.sku}) is currently unavailable / sold out.` });
                        return;
                      }
                      const qty = Math.max(1, Math.min(50, parseInt(quickItemQty, 10) || 1));
                      for (let i = 0; i < qty; i++) {
                        addToCart(match);
                      }
                      setFeedback(null);
                      setQuickItemNumber("");
                      setQuickItemQty("1");
                    }}
                    className="px-3 py-1.5 rounded-[4px] bg-[#14213D] hover:bg-[#1C2D52] text-[#F7F4EE] text-xs font-semibold cursor-pointer"
                  >
                    Add Item
                  </button>
                </div>

                {/* Menu Grid */}
                {filteredMenuItems.length === 0 ? (
                  <BrandEmptyState
                    title="No Menu Items Available"
                    description="No active menu items match the selected outlet, counter, and category."
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredMenuItems.map((item) => {
                      const soldOut = !item.is_available || item.is_sold_out;
                      const chosenVariantId =
                        selectedVariants[item.menu_item_id] ??
                        item.variants.find((v) => v.is_available)?.variant_id ??
                        null;
                      const chosenVariant = item.variants.find(
                        (v) => v.variant_id === chosenVariantId
                      );
                      const displayPrice =
                        item.base_price + (chosenVariant?.price_delta ?? 0);

                      return (
                        <BrandSurface
                          key={item.menu_item_id}
                          tone="stone"
                          className="p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-[10px] font-mono uppercase tracking-wider text-[#745A36] block">
                                  #{item.sku} · ID {item.menu_item_id}
                                </span>
                                <h3 className="font-serif text-lg text-[#1E1D1B]">
                                  {item.name}
                                </h3>
                              </div>
                              <span className="text-xs font-medium text-[#745A36] ah-tabular shrink-0">
                                {formatPKR(displayPrice)}
                              </span>
                            </div>
                            {item.description && (
                              <p className="text-xs text-[#5C574F] line-clamp-2">
                                {item.description}
                              </p>
                            )}
                            {item.station_name && (
                              <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
                                Station: {item.station_name}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2 pt-2 border-t border-[#D6CEC0]">
                            {item.variants.length > 0 && (
                              <select
                                aria-label={`Variant for ${item.name}`}
                                value={chosenVariantId ?? ""}
                                onChange={(e) =>
                                  setSelectedVariants((prev) => ({
                                    ...prev,
                                    [item.menu_item_id]: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
                              >
                                {item.variants.map((v) => (
                                  <option
                                    key={v.variant_id}
                                    value={v.variant_id}
                                    disabled={!v.is_available}
                                  >
                                    {v.name}{" "}
                                    {v.price_delta !== 0
                                      ? `(${v.price_delta > 0 ? "+" : ""}${formatPKR(v.price_delta)})`
                                      : ""}
                                  </option>
                                ))}
                              </select>
                            )}

                            <BrandButton
                              type="button"
                              variant={soldOut ? "secondary" : "primary"}
                              size="sm"
                              disabled={soldOut}
                              onClick={() => addToCart(item)}
                              className="w-full"
                            >
                              {soldOut ? "Sold Out" : "+ Add to Ticket"}
                            </BrandButton>
                          </div>
                        </BrandSurface>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right: Order Ticket Cart */}
          <aside className="lg:col-span-4 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] p-5 space-y-4 lg:sticky lg:top-6">
            <div className="border-b border-[#D6CEC0] pb-3">
              <h3 className="font-serif text-xl text-[#1E1D1B]">
                Current Order Ticket
              </h3>
              <p className="text-xs text-[#5C574F]">
                {selectedOutlet?.name ?? "No Outlet Selected"}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F] block mb-1">
                  Order Type
                </label>
                <select
                  value={orderType}
                  onChange={(e) =>
                    setOrderType(e.target.value as dining_order_type)
                  }
                  className="w-full px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
                >
                  <option value="dine_in">Dine-In</option>
                  <option value="food_court">Food Court</option>
                  <option value="room_service">Room Service</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="takeaway">Takeaway</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F] block mb-1">
                  Settlement Mode
                </label>
                <select
                  value={settlementMode}
                  onChange={(e) =>
                    setSettlementMode(e.target.value as dining_settlement_mode)
                  }
                  className="w-full px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
                >
                  <option value="direct_pay">Direct Payment</option>
                  <option value="room_folio">Room Folio</option>
                  <option value="breakfast_entitlement">Breakfast Pkg</option>
                  <option value="complimentary">Complimentary</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F] block mb-1">
                  Active Stay / Room
                </label>
                <select
                  value={selectedStayId}
                  onChange={(e) =>
                    setSelectedStayId(
                      e.target.value ? Number(e.target.value) : ""
                    )
                  }
                  className="w-full px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
                >
                  <option value="">Non-Resident / Walk-In</option>
                  {initialData.activeStays.map((s) => (
                    <option key={s.stay_id} value={s.stay_id}>
                      Rm {s.room_number} — {s.guest_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F] block mb-1">
                  Table #
                </label>
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="e.g. T-04"
                  className="w-full px-2.5 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
                />
              </div>
            </div>

            {/* Cart Items */}
            <div className="space-y-2.5 max-h-64 overflow-y-auto border-y border-[#D6CEC0] py-3">
              {cart.length === 0 ? (
                <p className="text-xs text-[#5C574F] text-center py-4">
                  Select menu items to build an order.
                </p>
              ) : (
                cart.map((c) => (
                  <div
                    key={c.key}
                    className="p-2.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#1E1D1B]">{c.name}</p>
                        {c.variantName && (
                          <p className="text-[11px] text-[#5C574F]">
                            {c.variantName}
                          </p>
                        )}
                      </div>
                      <span className="font-medium text-[#745A36] ah-tabular">
                        {formatPKR(c.unitPrice * c.quantity)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((it) =>
                                  it.key === c.key
                                    ? { ...it, quantity: it.quantity - 1 }
                                    : it
                                )
                                .filter((it) => it.quantity > 0)
                            )
                          }
                          className="w-6 h-6 border border-[#D6CEC0] bg-[#EFEAE0] rounded-[2px] cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-6 text-center ah-tabular">
                          {c.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((it) =>
                                it.key === c.key
                                  ? { ...it, quantity: it.quantity + 1 }
                                  : it
                              )
                            )
                          }
                          className="w-6 h-6 border border-[#D6CEC0] bg-[#EFEAE0] rounded-[2px] cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <input
                        type="text"
                        placeholder="Prep note..."
                        value={c.notes}
                        onChange={(e) =>
                          setCart((prev) =>
                            prev.map((it) =>
                              it.key === c.key
                                ? { ...it, notes: e.target.value }
                                : it
                            )
                          )
                        }
                        className="flex-1 px-2 py-1 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[2px] text-[11px]"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Totals */}
            <dl className="space-y-1.5 text-xs ah-tabular">
              <div className="flex justify-between text-[#5C574F]">
                <dt>Subtotal</dt>
                <dd>{formatPKR(netSubtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#5C574F]">
                <dt>Service ({selectedOutlet?.service_charge_pct ?? 0}%)</dt>
                <dd>{formatPKR(serviceCharge)}</dd>
              </div>
              <div className="flex justify-between text-[#5C574F]">
                <dt>Tax ({selectedOutlet?.tax_rate_pct ?? 0}%)</dt>
                <dd>{formatPKR(taxAmount)}</dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#D6CEC0] text-sm font-medium text-[#1E1D1B]">
                <dt>Total</dt>
                <dd className="font-serif text-lg text-[#745A36]">
                  {formatPKR(grandTotal)}
                </dd>
              </div>
            </dl>

            <BrandButton
              type="button"
              variant="primary"
              size="lg"
              disabled={cart.length === 0}
              loading={isPending}
              onClick={handleCreateOrder}
              className="w-full"
            >
              Send Order to Kitchen
            </BrandButton>
          </aside>
        </div>
      )}

      {/* TAB 2: ACTIVE ORDERS & SETTLEMENT */}
      {activeTab === "orders" && (
        <BrandSurface tone="ivory" className="overflow-hidden">
          {initialData.orders.length === 0 ? (
            <div className="p-6">
              <BrandEmptyState
                title="No Dining Orders Recorded"
                description="Orders created in the POS will appear here for folio posting or direct settlement."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Order #</th>
                    <th className="py-3 px-4 font-medium">Outlet / Location</th>
                    <th className="py-3 px-4 font-medium">Items</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Total</th>
                    <th className="py-3 px-4 text-right font-medium">
                      Settlement &amp; Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0]">
                  {initialData.orders.map((ord) => {
                    const isSettled =
                      ord.status === "settled" || ord.status === "cancelled";

                    return (
                      <tr key={ord.order_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3.5 px-4 ah-tabular">
                          <div className="font-medium text-[#14213D]">
                            {ord.order_number}
                          </div>
                          <div className="text-[11px] text-[#5C574F]">
                            {new Date(ord.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-[#1E1D1B]">
                            {ord.outlet_name}
                            {ord.counter_name ? ` · ${ord.counter_name}` : ""}
                          </div>
                          <div className="text-[11px] text-[#5C574F]">
                            {ord.room_number
                              ? `Room ${ord.room_number}`
                              : ord.table_number
                              ? `Table ${ord.table_number}`
                              : ord.order_type.replace("_", " ")}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#5C574F]">
                          {ord.items
                            .map(
                              (i) =>
                                `${i.quantity}× ${i.name}${
                                  i.variant_name ? ` (${i.variant_name})` : ""
                                }`
                            )
                            .join(", ")}
                        </td>
                        <td className="py-3.5 px-4">
                          <BrandBadge
                            status={
                              ord.status === "cancelled"
                                ? "maintenance"
                                : ord.status === "settled" ||
                                  ord.status === "ready" ||
                                  ord.status === "served"
                                ? "available"
                                : "cleaning"
                            }
                          >
                            {ord.status.replace(/_/g, " ")}
                          </BrandBadge>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#1E1D1B] ah-tabular">
                          {formatPKR(ord.total_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!isSettled && (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {ord.settlement_mode === "room_folio" &&
                                ord.stay_id && (
                                  <BrandButton
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    loading={isPending}
                                    onClick={() =>
                                      handlePostToFolio(ord.order_id)
                                    }
                                  >
                                    Post to Folio
                                  </BrandButton>
                                )}

                              {ord.settlement_mode === "direct_pay" && (
                                <>
                                  <select
                                    value={directMethod[ord.order_id] ?? "cash"}
                                    onChange={(e) =>
                                      setDirectMethod((prev) => ({
                                        ...prev,
                                        [ord.order_id]: e.target
                                          .value as payments_method,
                                      }))
                                    }
                                    className="px-2 py-1 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-[11px]"
                                  >
                                    <option value="cash">Cash</option>
                                    <option value="card">Card</option>
                                  </select>
                                  <BrandButton
                                    type="button"
                                    variant="bronze"
                                    size="sm"
                                    loading={isPending}
                                    onClick={() =>
                                      handleSettleDirect(ord.order_id)
                                    }
                                  >
                                    Settle Direct
                                  </BrandButton>
                                </>
                              )}

                              <BrandButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setCancelTargetId(ord.order_id);
                                  setCancelReason("");
                                }}
                              >
                                Cancel
                              </BrandButton>
                            </div>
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
      )}

      {/* TAB 3: BREAKFAST REDEMPTION */}
      {activeTab === "breakfast" && (
        <BrandSurface tone="ivory" className="overflow-hidden">
          {initialData.activeStays.length === 0 ? (
            <div className="p-6">
              <BrandEmptyState
                title="No Active Checked-In Stays"
                description="Breakfast entitlement redemption is available for currently checked-in guests."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Room &amp; Guest</th>
                    <th className="py-3 px-4 font-medium">Entitlement</th>
                    <th className="py-3 px-4 font-medium">
                      Today&apos;s Redemptions
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Redeem Slot
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0]">
                  {initialData.activeStays.map((s) => {
                    const eligible =
                      s.package_slots > 0 || s.has_membership_breakfast;
                    const maxSlots = s.has_membership_breakfast
                      ? Math.max(s.package_slots, 2)
                      : s.package_slots;

                    return (
                      <tr key={s.stay_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3.5 px-4">
                          <div className="font-serif text-sm text-[#1E1D1B]">
                            Room {s.room_number}
                          </div>
                          <div className="text-[#5C574F]">{s.guest_name}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          {eligible ? (
                            <BrandBadge status="available">
                              {s.has_membership_breakfast
                                ? "Membership Breakfast"
                                : `Package (${s.package_slots} Guests)`}
                            </BrandBadge>
                          ) : (
                            <BrandBadge status="neutral">
                              Room Only (No Package)
                            </BrandBadge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 ah-tabular text-[#5C574F]">
                          {s.today_redemptions.length === 0
                            ? "None redeemed today"
                            : s.today_redemptions
                                .map((r) => `Slot #${r.guest_slot}`)
                                .join(", ")}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={breakfastSlotByStay[s.stay_id] ?? 1}
                              onChange={(e) =>
                                setBreakfastSlotByStay((prev) => ({
                                  ...prev,
                                  [s.stay_id]: Number(e.target.value),
                                }))
                              }
                              className="px-2 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs"
                            >
                              {Array.from(
                                { length: Math.max(1, maxSlots) },
                                (_, i) => i + 1
                              ).map((slot) => (
                                <option key={slot} value={slot}>
                                  Guest Slot #{slot}
                                </option>
                              ))}
                            </select>
                            <BrandButton
                              type="button"
                              variant={eligible ? "primary" : "secondary"}
                              size="sm"
                              disabled={!eligible}
                              loading={isPending}
                              onClick={() => handleRedeemBreakfast(s.stay_id)}
                            >
                              Redeem
                            </BrandButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </BrandSurface>
      )}

      {/* Cancel Order Confirmation Dialog */}
      {cancelTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cancel Dining Order"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4">
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Cancel Dining Order #{cancelTargetId}
            </h4>
            <input
              type="text"
              placeholder="Reason for cancellation (required)..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
            />
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCancelTargetId(null)}
              >
                Close
              </BrandButton>
              <BrandButton
                type="button"
                variant="bronze"
                size="sm"
                disabled={!cancelReason.trim()}
                loading={isPending}
                onClick={handleConfirmCancel}
              >
                Confirm Cancellation
              </BrandButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
