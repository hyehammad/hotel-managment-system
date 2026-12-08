import {
  Prisma,
  dining_order_type,
  dining_settlement_mode,
  kds_priority,
  kds_status,
  payments_method,
} from "@prisma/client";
import { postJournalEntry } from "./accounting";
import { calculateFinancialSummary, lockInvoiceForReservation } from "./financial";
import { consumeRecipe } from "./inventory";

export async function ensureDiningSetup(tx: Prisma.TransactionClient) {
  const locs = await tx.inventory_locations.findMany();
  const locByCode = new Map(locs.map((l) => [l.code, l.location_id]));
  const fallbackLocId = locs[0]?.location_id;
  if (!fallbackLocId) {
    throw new Error("Inventory locations must be seeded before dining setup.");
  }

  const outlets = [
    {
      code: "ALL-DAY",
      name: "All-Day Dining",
      outlet_type: "all_day_dining" as const,
      inventory_location_id: locByCode.get("KITCHEN-ADD") ?? fallbackLocId,
      operating_hours: "06:30 - 23:30",
    },
    {
      code: "BREAKFAST",
      name: "Continental Breakfast",
      outlet_type: "breakfast" as const,
      inventory_location_id: locByCode.get("KITCHEN-ADD") ?? fallbackLocId,
      operating_hours: "06:30 - 10:30",
    },
    {
      code: "FOOD-COURT",
      name: "Aurelmont Food Court",
      outlet_type: "food_court" as const,
      inventory_location_id: locByCode.get("KITCHEN-FC") ?? fallbackLocId,
      operating_hours: "11:00 - 23:00",
    },
    {
      code: "ROOM-SVC",
      name: "In-Room Dining",
      outlet_type: "room_service" as const,
      inventory_location_id: locByCode.get("KITCHEN-ADD") ?? fallbackLocId,
      operating_hours: "24 Hours",
    },
    {
      code: "CAFE-LOUNGE",
      name: "Café & Lounge",
      outlet_type: "cafe_lounge" as const,
      inventory_location_id: locByCode.get("BAR-CAFE") ?? fallbackLocId,
      operating_hours: "08:00 - 00:00",
    },
  ];

  await tx.dining_outlets.createMany({
    data: outlets,
    skipDuplicates: true,
  });

  const stations = [
    { code: "HOT-LINE", name: "Hot Kitchen Line" },
    { code: "COLD-GARDE", name: "Cold & Salad Garde Manger" },
    { code: "PASTRY", name: "Pastry & Bakery" },
    { code: "BEVERAGE", name: "Espresso & Lounge Bar" },
    { code: "FC-GRILL", name: "Food Court Grill Counter" },
  ];

  await tx.kitchen_stations.createMany({
    data: stations,
    skipDuplicates: true,
  });
}

export interface CreateDiningOrderItemInput {
  menuItemId: number;
  variantId?: number | null;
  quantity: number;
  customizationNotes?: string | null;
  discountAmount?: Prisma.Decimal | number | string;
  isComplimentary?: boolean;
}

export async function createDiningOrder(
  tx: Prisma.TransactionClient,
  input: {
    outletId: number;
    counterId?: number | null;
    orderType: dining_order_type;
    settlementMode: dining_settlement_mode;
    stayId?: number | null;
    guestId?: number | null;
    roomNumber?: string | null;
    tableNumber?: string | null;
    priority?: kds_priority;
    staffId: number;
    items: CreateDiningOrderItemInput[];
  }
) {
  if (!input.items || input.items.length === 0) {
    throw new Error("Dining order must contain at least one item.");
  }

  const outlet = await tx.dining_outlets.findUnique({
    where: { outlet_id: input.outletId },
    include: { tax_rates: true },
  });
  if (!outlet || !outlet.is_active) {
    throw new Error("Dining outlet not found or inactive.");
  }

  // Issue 3: Room-service / room-folio orders MUST be linked to a valid active stay & guest (never room number alone)
  let resolvedStayId = input.stayId ?? null;
  let resolvedGuestId = input.guestId ?? null;
  let resolvedRoomNumber = input.roomNumber ?? null;

  if (input.settlementMode === "room_folio" || input.orderType === "room_service") {
    if (!input.stayId) {
      throw new Error("Room service and room-folio orders must be linked to an active guest stay.");
    }
    const activeStay = await tx.stays.findUnique({
      where: { stay_id: input.stayId },
      include: {
        reservation_rooms: {
          include: {
            rooms: true,
            reservations: true,
          },
        },
      },
    });
    if (!activeStay || activeStay.actual_check_out !== null) {
      throw new Error("Selected stay is not active or has already checked out. Cannot post dining charge.");
    }
    resolvedStayId = activeStay.stay_id;
    resolvedGuestId = activeStay.reservation_rooms.reservations.guest_id;
    resolvedRoomNumber = activeStay.reservation_rooms.rooms.room_number;
  }

  let subtotal = new Prisma.Decimal(0);
  let totalDiscount = new Prisma.Decimal(0);

  const preparedItems: Array<{
    menu_item_id: number;
    variant_id: number | null;
    recipe_id_snapshot: number | null;
    station_id: number | null;
    quantity: number;
    unit_price: Prisma.Decimal;
    discount_amount: Prisma.Decimal;
    line_total: Prisma.Decimal;
    customization_notes: string | null;
    is_complimentary: boolean;
  }> = [];

  for (const reqItem of input.items) {
    const menuItem = await tx.menu_items.findUnique({
      where: { menu_item_id: reqItem.menuItemId },
    });
    if (!menuItem || !menuItem.is_active || !menuItem.is_available || menuItem.is_sold_out) {
      throw new Error(`Menu item #${reqItem.menuItemId} is unavailable or sold out.`);
    }

    let unitPrice = new Prisma.Decimal(menuItem.base_price);
    let recipeId = menuItem.recipe_id;

    if (reqItem.variantId) {
      const variant = await tx.menu_item_variants.findUnique({
        where: { variant_id: reqItem.variantId },
      });
      if (!variant || !variant.is_available || variant.menu_item_id !== menuItem.menu_item_id) {
        throw new Error(`Variant #${reqItem.variantId} is unavailable.`);
      }
      unitPrice = unitPrice.plus(new Prisma.Decimal(variant.price_delta));
      if (variant.recipe_id) recipeId = variant.recipe_id;
    }

    const isComp =
      Boolean(reqItem.isComplimentary) ||
      input.settlementMode === "complimentary" ||
      input.settlementMode === "breakfast_entitlement";

    const gross = unitPrice.times(reqItem.quantity);
    const disc = isComp ? gross : new Prisma.Decimal(reqItem.discountAmount ?? 0);
    const lineTotal = gross.minus(disc).lt(0) ? new Prisma.Decimal(0) : gross.minus(disc);

    subtotal = subtotal.plus(gross);
    totalDiscount = totalDiscount.plus(disc);

    preparedItems.push({
      menu_item_id: menuItem.menu_item_id,
      variant_id: reqItem.variantId ?? null,
      recipe_id_snapshot: recipeId ?? null,
      station_id: menuItem.station_id ?? null,
      quantity: reqItem.quantity,
      unit_price: unitPrice,
      discount_amount: disc,
      line_total: lineTotal,
      customization_notes: reqItem.customizationNotes ?? null,
      is_complimentary: isComp,
    });
  }

  const netSubtotal = subtotal.minus(totalDiscount);
  const serviceCharge = netSubtotal
    .times(new Prisma.Decimal(outlet.service_charge_pct))
    .div(100)
    .toDecimalPlaces(2);
  const taxPct = outlet.tax_rates?.is_active ? new Prisma.Decimal(outlet.tax_rates.rate_percent) : new Prisma.Decimal(0);
  const taxAmount = netSubtotal.times(taxPct).div(100).toDecimalPlaces(2);
  const totalAmount = netSubtotal.plus(serviceCharge).plus(taxAmount).toDecimalPlaces(2);

  const orderNumber = `DIN-${outlet.code}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const order = await tx.dining_orders.create({
    data: {
      order_number: orderNumber,
      outlet_id: input.outletId,
      counter_id: input.counterId ?? null,
      order_type: input.orderType,
      settlement_mode: input.settlementMode,
      status: "sent_to_kitchen",
      stay_id: resolvedStayId,
      guest_id: resolvedGuestId,
      room_number: resolvedRoomNumber,
      table_number: input.tableNumber ?? null,
      subtotal,
      discount_amount: totalDiscount,
      service_charge: serviceCharge,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      created_by: input.staffId,
      items: {
        create: preparedItems.map(({ station_id: _s, ...rest }) => rest),
      },
    },
    include: { items: true },
  });

  // Route to KDS stations
  const defaultStation = await tx.kitchen_stations.findFirst({ where: { is_active: true } });
  const stationBuckets = new Map<number, typeof order.items>();

  for (let i = 0; i < order.items.length; i++) {
    const stId = preparedItems[i].station_id ?? defaultStation?.station_id;
    if (!stId) continue;
    const list = stationBuckets.get(stId) ?? [];
    list.push(order.items[i]);
    stationBuckets.set(stId, list);
  }

  for (const [stationId, stationItems] of stationBuckets.entries()) {
    await tx.kitchen_tickets.create({
      data: {
        ticket_number: `KDS-${order.order_id}-${stationId}-${Date.now().toString().slice(-4)}`,
        order_id: order.order_id,
        station_id: stationId,
        priority: input.priority ?? "normal",
        status: "queued",
        items: {
          create: stationItems.map((si) => ({
            order_item_id: si.order_item_id,
            status: "queued",
            notes: si.customization_notes,
          })),
        },
      },
    });
  }

  return order;
}

/**
 * Verifies breakfast entitlement (reservation package or guest membership) and
 * logs redemption with UNIQUE(stay_id, redemption_date, guest_slot) duplicate guard.
 */
export async function redeemBreakfastEntitlement(
  tx: Prisma.TransactionClient,
  input: {
    stayId: number;
    redemptionDate: Date;
    guestSlot: number;
    diningOrderId?: number | null;
    staffId: number;
  }
) {
  const stay = await tx.stays.findUnique({
    where: { stay_id: input.stayId },
    include: {
      reservation_rooms: {
        include: {
          reservations: {
            include: { guests: { include: { guest_memberships: true } } },
          },
        },
      },
    },
  });
  if (!stay || stay.actual_check_out !== null) {
    throw new Error("Active stay not found for breakfast redemption.");
  }

  const reservation = stay.reservation_rooms.reservations;
  const membership = reservation.guests.guest_memberships;
  const maxPackageSlots = reservation.includes_breakfast
    ? reservation.breakfast_adults + reservation.breakfast_children
    : 0;
  const hasMembershipBreakfast = Boolean(membership?.is_active && membership.complimentary_breakfast);

  if (!hasMembershipBreakfast && input.guestSlot > maxPackageSlots) {
    throw new Error(
      `Guest slot #${input.guestSlot} is not covered by reservation breakfast entitlement (covered: ${maxPackageSlots}).`
    );
  }

  const dateOnly = new Date(
    Date.UTC(
      input.redemptionDate.getUTCFullYear(),
      input.redemptionDate.getUTCMonth(),
      input.redemptionDate.getUTCDate()
    )
  );

  return tx.breakfast_redemptions.create({
    data: {
      stay_id: input.stayId,
      redemption_date: dateOnly,
      guest_slot: input.guestSlot,
      dining_order_id: input.diningOrderId ?? null,
      redeemed_by: input.staffId,
    },
  });
}

/**
 * Updates KDS item status and triggers idempotent Phase 21C recipe consumption when ready/served.
 */
export async function updateKitchenItemStatus(
  tx: Prisma.TransactionClient,
  ticketItemId: number,
  nextStatus: kds_status,
  staffId: number
) {
  const kti = await tx.kitchen_ticket_items.findUnique({
    where: { ticket_item_id: ticketItemId },
    include: {
      kitchen_tickets: { include: { dining_orders: { include: { dining_outlets: true, food_court_counters: true } } } },
      dining_order_items: true,
    },
  });
  if (!kti) throw new Error("Kitchen ticket item not found.");

  const now = new Date();
  await tx.kitchen_ticket_items.update({
    where: { ticket_item_id: ticketItemId },
    data: {
      status: nextStatus,
      started_at: nextStatus === "preparing" && !kti.started_at ? now : kti.started_at,
      ready_at: (nextStatus === "ready" || nextStatus === "served") && !kti.ready_at ? now : kti.ready_at,
    },
  });

  // Trigger Phase 21C recipe consumption once when item is ready/served
  const oi = kti.dining_order_items;
  const order = kti.kitchen_tickets.dining_orders;
  if (
    (nextStatus === "ready" || nextStatus === "served") &&
    oi.recipe_id_snapshot &&
    !oi.inventory_deducted_at
  ) {
    const locationId =
      order.food_court_counters?.inventory_location_id ??
      order.dining_outlets.inventory_location_id;

    const { totalCogs } = await consumeRecipe(tx, {
      recipeId: oi.recipe_id_snapshot,
      locationId,
      portions: oi.quantity,
      sourceType: "dining_order_item",
      sourceId: oi.order_item_id,
      idempotencyPrefix: `CONS-DOI-${oi.order_item_id}`,
      isComplimentaryOrStaff:
        oi.is_complimentary ||
        order.settlement_mode === "complimentary" ||
        order.settlement_mode === "breakfast_entitlement",
      staffId,
    });

    await tx.dining_order_items.update({
      where: { order_item_id: oi.order_item_id },
      data: {
        inventory_deducted_at: now,
        cogs_snapshot: totalCogs,
      },
    });
  }

  // Roll up ticket status
  const siblings = await tx.kitchen_ticket_items.findMany({
    where: { ticket_id: kti.ticket_id },
  });
  const allReady = siblings.every((s) => s.status === "ready" || s.status === "served" || s.status === "cancelled");
  const allServed = siblings.every((s) => s.status === "served" || s.status === "cancelled");
  const anyPrep = siblings.some((s) => s.status === "preparing");

  const ticketStatus: kds_status = allServed
    ? "served"
    : allReady
    ? "ready"
    : anyPrep
    ? "preparing"
    : "queued";

  await tx.kitchen_tickets.update({
    where: { ticket_id: kti.ticket_id },
    data: {
      status: ticketStatus,
      started_at: anyPrep && !kti.kitchen_tickets.started_at ? now : kti.kitchen_tickets.started_at,
      ready_at: allReady && !kti.kitchen_tickets.ready_at ? now : kti.kitchen_tickets.ready_at,
      served_at: allServed && !kti.kitchen_tickets.served_at ? now : kti.kitchen_tickets.served_at,
    },
  });

  if (ticketStatus === "ready" || ticketStatus === "served" || ticketStatus === "preparing") {
    await tx.dining_orders.update({
      where: { order_id: order.order_id },
      data: { status: ticketStatus === "preparing" ? "in_prep" : ticketStatus },
    });
  }
}

/**
 * Posts itemized dining_order_items onto the resident's room folio invoice
 * using Phase 21B InnoDB row locking and GL accrual posting.
 */
export async function postDiningOrderToRoomFolio(
  tx: Prisma.TransactionClient,
  orderId: number,
  staffId: number
) {
  const order = await tx.dining_orders.findUnique({
    where: { order_id: orderId },
    include: {
      items: { include: { menu_items: true } },
      stays: { include: { reservation_rooms: true } },
    },
  });
  if (!order) throw new Error("Dining order not found.");
  if (order.folio_posted_at) {
    return { alreadyPosted: true };
  }
  if (!order.stay_id || !order.stays) {
    throw new Error("Room-folio charging requires an active stay.");
  }

  const reservationId = order.stays.reservation_rooms.reservation_id;
  const lockedInv = await lockInvoiceForReservation(tx, reservationId, staffId);

  // Post itemized lines (non-unique dining_order_id + unique dining_order_item_id)
  for (const item of order.items) {
    await tx.invoice_items.create({
      data: {
        invoice_id: lockedInv.invoice_id,
        item_type: "dining",
        dining_order_id: order.order_id,
        dining_order_item_id: item.order_item_id,
        description: `${order.order_number}: ${item.menu_items.name}`,
        quantity: item.quantity,
        unit_price: item.unit_price,
      },
    });
  }

  const newTotal = lockedInv.total_amount.plus(order.total_amount);
  const allPayments = await tx.payments.findMany({ where: { reservation_id: reservationId } });
  const summary = calculateFinancialSummary(newTotal, allPayments);

  await tx.invoices.update({
    where: { invoice_id: lockedInv.invoice_id },
    data: {
      subtotal: lockedInv.subtotal.plus(order.subtotal.minus(order.discount_amount)),
      tax_amount: { increment: order.tax_amount },
      total_amount: newTotal,
      status: summary.dbStatus,
    },
  });

  await tx.dining_orders.update({
    where: { order_id: order.order_id },
    data: { folio_posted_at: new Date(), status: "settled" },
  });

  const netRev = order.total_amount.minus(order.tax_amount);
  const glLines: Array<{ accountCode: string; debit?: Prisma.Decimal; credit?: Prisma.Decimal; description: string }> = [
    { accountCode: "1200", debit: order.total_amount, description: `Folio charge ${order.order_number}` },
  ];
  if (netRev.gt(0)) {
    glLines.push({ accountCode: "4020", credit: netRev, description: `Dining revenue ${order.order_number}` });
  }
  if (order.tax_amount.gt(0)) {
    glLines.push({ accountCode: "2200", credit: order.tax_amount, description: `Dining tax ${order.order_number}` });
  }

  if (order.total_amount.gt(0)) {
    await postJournalEntry(tx, {
      entryDate: new Date(),
      sourceType: "dining_folio_post",
      sourceId: order.order_id,
      description: `Room Folio Posting: ${order.order_number}`,
      idempotencyKey: `JE-DFOLIO-${order.order_id}`,
      postedBy: staffId,
      lines: glLines,
    });
  }

  return { alreadyPosted: false, invoiceId: lockedInv.invoice_id };
}

/**
 * Settles a direct-pay dining order with standalone invoice + payment + GL entry.
 */
export async function settleDirectDiningOrder(
  tx: Prisma.TransactionClient,
  input: {
    orderId: number;
    method: payments_method;
    idempotencyKey: string;
    staffId: number;
  }
) {
  const existingPay = await tx.payments.findUnique({
    where: { idempotency_key: input.idempotencyKey },
  });
  if (existingPay) {
    return { payment: existingPay, deduplicated: true };
  }

  const order = await tx.dining_orders.findUnique({
    where: { order_id: input.orderId },
    include: { items: { include: { menu_items: true } } },
  });
  if (!order) throw new Error("Dining order not found.");

  const invoice = await tx.invoices.create({
    data: {
      reservation_id: null,
      dining_order_id: order.order_id,
      invoice_source: "dining_direct",
      subtotal: order.subtotal,
      discount_amount: order.discount_amount,
      tax_amount: order.tax_amount,
      total_amount: order.total_amount,
      status: "paid",
      generated_by: input.staffId,
      invoice_items: {
        create: order.items.map((i) => ({
          item_type: "dining",
          dining_order_id: order.order_id,
          dining_order_item_id: i.order_item_id,
          description: `${order.order_number}: ${i.menu_items.name}`,
          quantity: i.quantity,
          unit_price: i.unit_price,
        })),
      },
    },
  });

  const payment = await tx.payments.create({
    data: {
      reservation_id: null,
      dining_order_id: order.order_id,
      payment_type: "payment",
      idempotency_key: input.idempotencyKey,
      amount: order.total_amount,
      method: input.method,
      transaction_ref: `DIN-${order.order_id}-${Date.now()}`,
      processed_by: input.staffId,
    },
  });

  await tx.dining_orders.update({
    where: { order_id: order.order_id },
    data: { status: "settled" },
  });

  const cashAccount = input.method === "cash" ? "1010" : "1020";
  const netRev = order.total_amount.minus(order.tax_amount);
  const lines: Array<{ accountCode: string; debit?: Prisma.Decimal; credit?: Prisma.Decimal; description: string }> = [
    { accountCode: cashAccount, debit: order.total_amount, description: `Direct dining payment ${order.order_number}` },
  ];
  if (netRev.gt(0)) {
    lines.push({ accountCode: "4020", credit: netRev, description: `Dining revenue ${order.order_number}` });
  }
  if (order.tax_amount.gt(0)) {
    lines.push({ accountCode: "2200", credit: order.tax_amount, description: `Dining tax ${order.order_number}` });
  }

  if (order.total_amount.gt(0)) {
    await postJournalEntry(tx, {
      entryDate: new Date(),
      sourceType: "dining_direct_pay",
      sourceId: order.order_id,
      description: `Direct Dining Settlement: ${order.order_number}`,
      idempotencyKey: `JE-DPAY-${input.idempotencyKey}`,
      postedBy: input.staffId,
      lines,
    });
  }

  return { invoice, payment, deduplicated: false };
}

export async function cancelDiningOrder(
  tx: Prisma.TransactionClient,
  orderId: number,
  reason: string
) {
  const existing = await tx.dining_orders.findUnique({
    where: { order_id: orderId },
  });
  if (!existing) throw new Error("Dining order not found.");
  if (existing.status === "settled" || existing.folio_posted_at) {
    throw new Error("Settled or folio-posted dining orders cannot be cancelled.");
  }

  await tx.kitchen_ticket_items.updateMany({
    where: { kitchen_tickets: { order_id: orderId }, status: { in: ["queued", "preparing"] } },
    data: { status: "cancelled" },
  });
  await tx.kitchen_tickets.updateMany({
    where: { order_id: orderId, status: { in: ["queued", "preparing"] } },
    data: { status: "cancelled" },
  });
  return tx.dining_orders.update({
    where: { order_id: orderId },
    data: { status: "cancelled", cancel_reason: reason.slice(0, 255) },
  });
}
