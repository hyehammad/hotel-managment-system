"use server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/app/actions/staff";
import {
  createDiningOrder,
  updateKitchenItemStatus,
  postDiningOrderToRoomFolio,
  settleDirectDiningOrder,
  redeemBreakfastEntitlement,
  cancelDiningOrder,
  type CreateDiningOrderItemInput,
} from "@/lib/dining";
import type { dining_order_type, dining_settlement_mode, kds_status, payments_method } from "@prisma/client";

export async function createDiningOrderAction(input: {
  outletId: number;
  counterId?: number | null;
  orderType: dining_order_type;
  settlementMode: dining_settlement_mode;
  stayId?: number | null;
  guestId?: number | null;
  roomNumber?: string | null;
  tableNumber?: string | null;
  items: CreateDiningOrderItemInput[];
}) {
  const session = await requireRole(["Admin", "Manager", "DiningStaff", "Receptionist", "Chef"]);
  return prisma.$transaction(async (tx) => {
    return createDiningOrder(tx, { ...input, staffId: session.staff_id });
  });
}

export async function updateKdsItemStatusAction(ticketItemId: number, nextStatus: kds_status) {
  const session = await requireRole(["Admin", "Manager", "Chef", "DiningStaff"]);
  return prisma.$transaction(async (tx) => {
    return updateKitchenItemStatus(tx, ticketItemId, nextStatus, session.staff_id);
  });
}

export async function postDiningToFolioAction(orderId: number) {
  const session = await requireRole(["Admin", "Manager", "Receptionist", "DiningStaff"]);
  return prisma.$transaction(async (tx) => {
    return postDiningOrderToRoomFolio(tx, orderId, session.staff_id);
  });
}

export async function settleDirectDiningAction(
  orderId: number,
  method: payments_method,
  idempotencyKey: string
) {
  const session = await requireRole(["Admin", "Manager", "DiningStaff", "Receptionist", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return settleDirectDiningOrder(tx, { orderId, method, idempotencyKey, staffId: session.staff_id });
  });
}

export async function redeemBreakfastAction(input: {
  stayId: number;
  redemptionDate: string;
  guestSlot: number;
  diningOrderId?: number | null;
}) {
  const session = await requireRole(["Admin", "Manager", "DiningStaff", "Receptionist"]);
  return prisma.$transaction(async (tx) => {
    return redeemBreakfastEntitlement(tx, {
      stayId: input.stayId,
      redemptionDate: new Date(input.redemptionDate),
      guestSlot: input.guestSlot,
      diningOrderId: input.diningOrderId ?? null,
      staffId: session.staff_id,
    });
  });
}

export async function cancelDiningOrderAction(orderId: number, reason: string) {
  await requireRole(["Admin", "Manager", "Chef", "DiningStaff"]);
  return prisma.$transaction(async (tx) => {
    return cancelDiningOrder(tx, orderId, reason);
  });
}

export async function getDiningPosDataAction() {
  await requireRole(["Admin", "Manager", "DiningStaff", "Receptionist", "Chef"]);

  const today = new Date();
  const todayUtc = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );

  const [outlets, categories, menuItems, orders, activeStays] =
    await Promise.all([
      prisma.dining_outlets.findMany({
        where: { is_active: true },
        include: {
          tax_rates: true,
          counters: { where: { is_active: true }, orderBy: { name: "asc" } },
        },
        orderBy: { outlet_id: "asc" },
      }),
      prisma.menu_categories.findMany({
        where: { is_active: true },
        orderBy: [{ sort_order: "asc" }, { name: "asc" }],
      }),
      prisma.menu_items.findMany({
        where: { is_active: true },
        include: {
          variants: { orderBy: { variant_id: "asc" } },
          kitchen_stations: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.dining_orders.findMany({
        take: 40,
        orderBy: { created_at: "desc" },
        include: {
          dining_outlets: true,
          food_court_counters: true,
          items: {
            include: {
              menu_items: true,
              menu_item_variants: true,
            },
          },
        },
      }),
      prisma.stays.findMany({
        where: { actual_check_out: null },
        include: {
          reservation_rooms: {
            include: {
              rooms: true,
              reservations: {
                include: {
                  guests: { include: { guest_memberships: true } },
                },
              },
            },
          },
          breakfast_redemptions: {
            where: { redemption_date: todayUtc },
            orderBy: { guest_slot: "asc" },
          },
        },
        orderBy: { stay_id: "desc" },
      }),
    ]);

  return {
    outlets: outlets.map((o) => ({
      outlet_id: o.outlet_id,
      code: o.code,
      name: o.name,
      outlet_type: o.outlet_type,
      operating_hours: o.operating_hours,
      service_charge_pct: Number(o.service_charge_pct),
      tax_rate_pct: o.tax_rates?.is_active ? Number(o.tax_rates.rate_percent) : 0,
      counters: o.counters.map((c) => ({
        counter_id: c.counter_id,
        code: c.code,
        name: c.name,
      })),
    })),
    categories: categories.map((c) => ({
      category_id: c.category_id,
      outlet_id: c.outlet_id,
      name: c.name,
    })),
    menuItems: menuItems.map((m) => ({
      menu_item_id: m.menu_item_id,
      outlet_id: m.outlet_id,
      counter_id: m.counter_id,
      category_id: m.category_id,
      station_name: m.kitchen_stations?.name ?? null,
      sku: m.sku,
      name: m.name,
      description: m.description,
      base_price: Number(m.base_price),
      is_available: m.is_available,
      is_sold_out: m.is_sold_out,
      variants: m.variants.map((v) => ({
        variant_id: v.variant_id,
        name: v.name,
        price_delta: Number(v.price_delta),
        is_available: v.is_available,
      })),
    })),
    orders: orders.map((ord) => ({
      order_id: ord.order_id,
      order_number: ord.order_number,
      outlet_name: ord.dining_outlets.name,
      counter_name: ord.food_court_counters?.name ?? null,
      order_type: ord.order_type,
      settlement_mode: ord.settlement_mode,
      status: ord.status,
      stay_id: ord.stay_id,
      room_number: ord.room_number,
      table_number: ord.table_number,
      subtotal: Number(ord.subtotal),
      discount_amount: Number(ord.discount_amount),
      service_charge: Number(ord.service_charge),
      tax_amount: Number(ord.tax_amount),
      total_amount: Number(ord.total_amount),
      created_at: ord.created_at.toISOString(),
      items: ord.items.map((it) => ({
        order_item_id: it.order_item_id,
        name: it.menu_items.name,
        variant_name: it.menu_item_variants?.name ?? null,
        quantity: it.quantity,
        unit_price: Number(it.unit_price),
        line_total: Number(it.line_total),
        customization_notes: it.customization_notes,
      })),
    })),
    activeStays: activeStays.map((s) => {
      const res = s.reservation_rooms.reservations;
      const guest = res.guests;
      const membership = guest.guest_memberships;
      const packageSlots = res.includes_breakfast
        ? res.breakfast_adults + res.breakfast_children
        : 0;
      const hasMembershipBreakfast = Boolean(
        membership?.is_active && membership.complimentary_breakfast
      );
      return {
        stay_id: s.stay_id,
        room_number: s.reservation_rooms.rooms.room_number,
        guest_id: guest.guest_id,
        guest_name: `${guest.first_name} ${guest.last_name}`,
        includes_breakfast: res.includes_breakfast,
        package_slots: packageSlots,
        has_membership_breakfast: hasMembershipBreakfast,
        today_redemptions: s.breakfast_redemptions.map((br) => ({
          redemption_id: br.redemption_id,
          guest_slot: br.guest_slot,
          redeemed_at: br.redeemed_at.toISOString(),
        })),
      };
    }),
  };
}

export async function getKdsQueueAction() {
  await requireRole(["Admin", "Manager", "Chef", "DiningStaff"]);

  const [stations, tickets] = await Promise.all([
    prisma.kitchen_stations.findMany({
      where: { is_active: true },
      orderBy: { station_id: "asc" },
    }),
    prisma.kitchen_tickets.findMany({
      take: 60,
      orderBy: [{ created_at: "desc" }],
      include: {
        kitchen_stations: true,
        dining_orders: {
          include: {
            dining_outlets: true,
            food_court_counters: true,
          },
        },
        items: {
          include: {
            dining_order_items: {
              include: {
                menu_items: true,
                menu_item_variants: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    stations: stations.map((st) => ({
      station_id: st.station_id,
      code: st.code,
      name: st.name,
    })),
    tickets: tickets.map((t) => ({
      ticket_id: t.ticket_id,
      ticket_number: t.ticket_number,
      station_id: t.station_id,
      station_name: t.kitchen_stations.name,
      priority: t.priority,
      status: t.status,
      order_number: t.dining_orders.order_number,
      order_type: t.dining_orders.order_type,
      outlet_name: t.dining_orders.dining_outlets.name,
      counter_name: t.dining_orders.food_court_counters?.name ?? null,
      room_number: t.dining_orders.room_number,
      table_number: t.dining_orders.table_number,
      created_at: t.created_at.toISOString(),
      started_at: t.started_at?.toISOString() ?? null,
      ready_at: t.ready_at?.toISOString() ?? null,
      served_at: t.served_at?.toISOString() ?? null,
      items: t.items.map((ti) => ({
        ticket_item_id: ti.ticket_item_id,
        status: ti.status,
        quantity: ti.dining_order_items.quantity,
        item_name: ti.dining_order_items.menu_items.name,
        variant_name: ti.dining_order_items.menu_item_variants?.name ?? null,
        notes: ti.notes,
      })),
    })),
  };
}
