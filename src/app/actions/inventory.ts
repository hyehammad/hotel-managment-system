"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/app/actions/staff";
import {
  applyStockMovement,
  receiveGoods,
  dispatchTransfer,
  receiveTransfer,
  calculateRecipeCost,
  syncMenuAvailabilityFromStock,
} from "@/lib/inventory";

export async function getInventoryOverviewDataAction() {
  await requireRole([
    "Admin",
    "Manager",
    "Chef",
    "DiningStaff",
    "Accountant",
    "InventoryManager",
    "InventoryStaff",
    "Housekeeping",
    "Maintenance",
  ]);

  const [locations, items, movements, suppliers, purchaseOrders, transfers, recipes] =
    await Promise.all([
      prisma.inventory_locations.findMany({
        where: { is_active: true },
        orderBy: { location_id: "asc" },
      }),
      prisma.inventory_items.findMany({
        where: { is_active: true },
        include: {
          base_unit: true,
          stock_balances: {
            include: { inventory_locations: true },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.stock_movements.findMany({
        take: 40,
        orderBy: { created_at: "desc" },
        include: {
          inventory_items: { include: { base_unit: true } },
          inventory_locations: true,
        },
      }),
      prisma.suppliers.findMany({
        where: { is_active: true },
        orderBy: { name: "asc" },
      }),
      prisma.purchase_orders.findMany({
        take: 30,
        orderBy: { created_at: "desc" },
        include: {
          suppliers: true,
          inventory_locations: true,
          items: { include: { inventory_items: { include: { base_unit: true } } } },
          goods_receipts: true,
        },
      }),
      prisma.stock_transfers.findMany({
        take: 30,
        orderBy: { created_at: "desc" },
        include: {
          from_location: true,
          to_location: true,
          items: { include: { inventory_items: { include: { base_unit: true } } } },
        },
      }),
      prisma.recipes.findMany({
        where: { is_active: true, is_current: true },
        include: {
          yield_unit: true,
          menu_items: { select: { menu_item_id: true, name: true, base_price: true } },
          ingredients: {
            include: {
              units: true,
              inventory_items: { include: { base_unit: true } },
              sub_recipe: { select: { recipe_id: true, name: true } },
            },
          },
          cost_snapshots: {
            take: 1,
            orderBy: { calculated_at: "desc" },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

  return {
    locations: locations.map((l) => ({
      location_id: l.location_id,
      code: l.code,
      name: l.name,
      location_type: l.location_type,
    })),
    items: items.map((it) => {
      const totalOnHand = it.stock_balances.reduce(
        (sum, b) => sum + Number(b.quantity_on_hand),
        0
      );
      const totalValue = it.stock_balances.reduce(
        (sum, b) => sum + Number(b.total_value),
        0
      );
      return {
        item_id: it.item_id,
        sku: it.sku,
        name: it.name,
        category: it.category,
        unit_code: it.base_unit.code,
        reorder_point: Number(it.reorder_point),
        total_on_hand: totalOnHand,
        total_value: totalValue,
        is_low_stock: totalOnHand <= Number(it.reorder_point),
        balances: it.stock_balances.map((b) => ({
          balance_id: b.balance_id,
          location_id: b.location_id,
          location_name: b.inventory_locations.name,
          quantity_on_hand: Number(b.quantity_on_hand),
          weighted_avg_cost: Number(b.weighted_avg_cost),
          total_value: Number(b.total_value),
        })),
      };
    }),
    movements: movements.map((m) => ({
      movement_id: m.movement_id,
      item_name: m.inventory_items.name,
      unit_code: m.inventory_items.base_unit.code,
      location_name: m.inventory_locations.name,
      movement_type: m.movement_type,
      quantity_delta: Number(m.quantity_delta),
      unit_cost: Number(m.unit_cost),
      total_cost: Number(m.total_cost),
      balance_after_qty: Number(m.balance_after_qty),
      reference_no: m.reference_no,
      notes: m.notes,
      created_at: m.created_at.toISOString(),
    })),
    suppliers: suppliers.map((s) => ({
      supplier_id: s.supplier_id,
      code: s.code,
      name: s.name,
      contact_name: s.contact_name,
      phone: s.phone,
      email: s.email,
      tax_id: s.tax_id,
    })),
    purchaseOrders: purchaseOrders.map((po) => ({
      po_id: po.po_id,
      po_number: po.po_number,
      supplier_id: po.supplier_id,
      supplier_name: po.suppliers.name,
      location_id: po.location_id,
      location_name: po.inventory_locations.name,
      status: po.status,
      notes: po.notes,
      created_at: po.created_at.toISOString(),
      grn_count: po.goods_receipts.length,
      items: po.items.map((pi) => ({
        po_item_id: pi.po_item_id,
        item_id: pi.item_id,
        item_name: pi.inventory_items.name,
        unit_code: pi.inventory_items.base_unit.code,
        ordered_qty: Number(pi.ordered_qty),
        received_qty: Number(pi.received_qty),
        unit_cost: Number(pi.unit_cost),
      })),
    })),
    transfers: transfers.map((t) => ({
      transfer_id: t.transfer_id,
      transfer_number: t.transfer_number,
      from_location_name: t.from_location.name,
      to_location_name: t.to_location.name,
      status: t.status,
      notes: t.notes,
      created_at: t.created_at.toISOString(),
      dispatched_at: t.dispatched_at?.toISOString() ?? null,
      received_at: t.received_at?.toISOString() ?? null,
      items: t.items.map((ti) => ({
        transfer_item_id: ti.transfer_item_id,
        item_name: ti.inventory_items.name,
        unit_code: ti.inventory_items.base_unit.code,
        requested_qty: Number(ti.requested_qty),
        dispatched_qty: Number(ti.dispatched_qty),
        received_qty: Number(ti.received_qty),
        damaged_qty: Number(ti.damaged_qty),
      })),
    })),
    recipes: recipes.map((r) => ({
      recipe_id: r.recipe_id,
      recipe_group_code: r.recipe_group_code,
      version: r.version,
      name: r.name,
      yield_quantity: Number(r.yield_quantity),
      yield_unit_code: r.yield_unit.code,
      notes: r.notes,
      linked_menu_items: r.menu_items.map((mi) => ({
        menu_item_id: mi.menu_item_id,
        name: mi.name,
        base_price: Number(mi.base_price),
      })),
      latest_portion_cost: r.cost_snapshots[0]
        ? Number(r.cost_snapshots[0].portion_cost)
        : null,
      ingredients: r.ingredients.map((ing) => ({
        ingredient_id: ing.ingredient_id,
        name:
          ing.inventory_items?.name ??
          ing.sub_recipe?.name ??
          "Ingredient",
        quantity: Number(ing.quantity),
        unit_code: ing.units.code,
        waste_factor_percent: Number(ing.waste_factor_percent),
      })),
    })),
  };
}

export async function adjustStockAction(input: {
  itemId: number;
  locationId: number;
  movementType: "adjustment_in" | "adjustment_out" | "wastage";
  quantity: number;
  unitCost?: number;
  notes?: string;
}) {
  const session = await requireRole([
    "Admin",
    "Manager",
    "Chef",
    "Housekeeping",
    "Maintenance",
  ]);
  const roleLower = session.role_name.toLowerCase();
  if (
    !["admin", "manager"].includes(roleLower) &&
    input.movementType === "adjustment_in"
  ) {
    throw new Error("Only Admin or Manager can perform positive stock adjustments.");
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Adjustment quantity must be greater than zero.");
  }

  const delta =
    input.movementType === "adjustment_in"
      ? new Prisma.Decimal(input.quantity)
      : new Prisma.Decimal(input.quantity).neg();

  const prismaMovementType =
    input.movementType === "wastage"
      ? "wastage"
      : ["housekeeping", "maintenance"].includes(roleLower)
      ? "consumption"
      : "adjustment";

  return prisma.$transaction(async (tx) => {
    const res = await applyStockMovement(tx, {
      itemId: input.itemId,
      locationId: input.locationId,
      movementType: prismaMovementType,
      quantityDelta: delta,
      unitCost: input.unitCost,
      sourceType: `dept_${roleLower}_adjustment`,
      idempotencyKey: `ADJ-${input.itemId}-${input.locationId}-${Date.now()}`,
      notes: input.notes
        ? `[${session.role_name}] ${input.notes}`
        : `Manual ${input.movementType} by ${session.full_name} (${session.role_name})`,
      createdBy: session.staff_id,
    });
    await syncMenuAvailabilityFromStock(tx, input.locationId);
    return res;
  });
}

export async function createPurchaseOrderAction(input: {
  supplierId: number;
  locationId: number;
  notes?: string;
  items: Array<{ itemId: number; orderedQty: number; unitCost: number }>;
}) {
  const session = await requireRole(["Admin", "Manager", "InventoryManager", "InventoryStaff"]);
  if (!input.items || input.items.length === 0) {
    throw new Error("Purchase order must contain at least one line item.");
  }

  return prisma.purchase_orders.create({
    data: {
      po_number: `PO-${Date.now()}`,
      supplier_id: input.supplierId,
      location_id: input.locationId,
      status: "draft",
      ordered_by: session.staff_id,
      notes: input.notes ?? null,
      items: {
        create: input.items.map((i) => ({
          item_id: i.itemId,
          ordered_qty: new Prisma.Decimal(i.orderedQty),
          unit_cost: new Prisma.Decimal(i.unitCost),
        })),
      },
    },
  });
}

export async function approvePurchaseOrderAction(poId: number) {
  const session = await requireRole(["Admin", "Manager"]);
  return prisma.purchase_orders.update({
    where: { po_id: poId },
    data: {
      status: "approved",
      approved_by: session.staff_id,
    },
  });
}

export async function receiveGoodsAction(input: {
  poId?: number | null;
  supplierId: number;
  locationId: number;
  notes?: string;
  lines: Array<{
    poItemId?: number | null;
    itemId: number;
    acceptedQty: number;
    rejectedQty?: number;
    unitCost: number;
  }>;
}) {
  const session = await requireRole([
    "Admin",
    "Manager",
    "InventoryManager",
    "InventoryStaff",
    "DiningStaff",
  ]);
  return prisma.$transaction(async (tx) => {
    const grn = await receiveGoods(tx, {
      grnNumber: `GRN-${Date.now()}`,
      poId: input.poId ?? null,
      supplierId: input.supplierId,
      locationId: input.locationId,
      receivedBy: session.staff_id,
      notes: input.notes ?? null,
      lines: input.lines,
    });
    await syncMenuAvailabilityFromStock(tx, input.locationId);
    return grn;
  });
}

export async function createStockTransferAction(input: {
  fromLocationId: number;
  toLocationId: number;
  notes?: string;
  items: Array<{ itemId: number; requestedQty: number }>;
}) {
  const session = await requireRole([
    "Admin",
    "Manager",
    "InventoryManager",
    "InventoryStaff",
    "Chef",
    "DiningStaff",
  ]);
  if (input.fromLocationId === input.toLocationId) {
    throw new Error("Source and destination locations must be different.");
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("Transfer must include at least one item.");
  }

  return prisma.stock_transfers.create({
    data: {
      transfer_number: `XFER-${Date.now()}`,
      from_location_id: input.fromLocationId,
      to_location_id: input.toLocationId,
      status: "requested",
      requested_by: session.staff_id,
      notes: input.notes ?? null,
      items: {
        create: input.items.map((i) => ({
          item_id: i.itemId,
          requested_qty: new Prisma.Decimal(i.requestedQty),
        })),
      },
    },
  });
}

export async function dispatchTransferAction(transferId: number) {
  const session = await requireRole(["Admin", "Manager", "InventoryManager", "InventoryStaff"]);
  return prisma.$transaction(async (tx) => {
    return dispatchTransfer(tx, transferId, session.staff_id);
  });
}

export async function receiveTransferAction(
  transferId: number,
  receipts: Array<{ transferItemId: number; receivedQty: number }>
) {
  const session = await requireRole([
    "Admin",
    "Manager",
    "Chef",
    "DiningStaff",
    "InventoryManager",
    "InventoryStaff",
  ]);
  return prisma.$transaction(async (tx) => {
    return receiveTransfer(tx, transferId, session.staff_id, receipts);
  });
}

export async function recalculateRecipeCostAction(
  recipeId: number,
  locationId: number
) {
  await requireRole(["Admin", "Manager", "Chef", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    const res = await calculateRecipeCost(tx, recipeId, locationId);
    return {
      totalCost: Number(res.totalCost),
      portionCost: Number(res.portionCost),
    };
  });
}
