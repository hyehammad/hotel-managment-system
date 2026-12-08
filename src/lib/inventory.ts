import { Prisma, stock_movement_type } from "@prisma/client";
import { postJournalEntry } from "./accounting";

export const DEFAULT_UOMS = [
  { code: "KG", name: "Kilogram", unit_family: "weight", base_factor: new Prisma.Decimal("1.000000") },
  { code: "G", name: "Gram", unit_family: "weight", base_factor: new Prisma.Decimal("0.001000") },
  { code: "L", name: "Liter", unit_family: "volume", base_factor: new Prisma.Decimal("1.000000") },
  { code: "ML", name: "Milliliter", unit_family: "volume", base_factor: new Prisma.Decimal("0.001000") },
  { code: "PCS", name: "Pieces", unit_family: "count", base_factor: new Prisma.Decimal("1.000000") },
] as const;

export const DEFAULT_LOCATIONS = [
  { code: "MAIN-DRY", name: "Main Dry Store", location_type: "warehouse" },
  { code: "COLD-ROOM", name: "Main Cold Room", location_type: "cold_storage" },
  { code: "KITCHEN-ADD", name: "All-Day Dining Kitchen", location_type: "kitchen" },
  { code: "KITCHEN-FC", name: "Food Court Prep", location_type: "kitchen" },
  { code: "BAR-CAFE", name: "Café & Lounge Bar", location_type: "bar" },
] as const;

export async function ensureInventorySetup(tx: Prisma.TransactionClient) {
  await tx.units_of_measure.createMany({
    data: DEFAULT_UOMS.map((u) => ({ ...u })),
    skipDuplicates: true,
  });
  await tx.inventory_locations.createMany({
    data: DEFAULT_LOCATIONS.map((l) => ({ ...l, is_active: true })),
    skipDuplicates: true,
  });
}

export interface StockMovementInput {
  itemId: number;
  locationId: number;
  movementType: stock_movement_type;
  quantityDelta: Prisma.Decimal | number | string;
  unitCost?: Prisma.Decimal | number | string;
  supplierId?: number | null;
  referenceNo?: string | null;
  sourceType: string;
  sourceId?: number | null;
  idempotencyKey: string;
  notes?: string | null;
  createdBy: number;
}

interface LockedBalanceRow {
  balance_id: number;
  quantity_on_hand: Prisma.Decimal;
  weighted_avg_cost: Prisma.Decimal;
  total_value: Prisma.Decimal;
}

/**
 * Core perpetual inventory movement engine.
 * Acquires InnoDB FOR UPDATE row lock on stock_balances, enforces fail-closed
 * negative-stock prevention, and maintains Moving Weighted-Average Cost (WAC).
 */
export async function applyStockMovement(
  tx: Prisma.TransactionClient,
  input: StockMovementInput
) {
  const existing = await tx.stock_movements.findUnique({
    where: { idempotency_key: input.idempotencyKey },
  });
  if (existing) {
    return { movement: existing, deduplicated: true };
  }

  const delta = new Prisma.Decimal(input.quantityDelta);
  if (delta.eq(0)) {
    throw new Error("Stock movement quantityDelta cannot be zero.");
  }

  // Ensure balance row exists before locking
  await tx.stock_balances.upsert({
    where: { item_id_location_id: { item_id: input.itemId, location_id: input.locationId } },
    update: {},
    create: {
      item_id: input.itemId,
      location_id: input.locationId,
      quantity_on_hand: new Prisma.Decimal(0),
      weighted_avg_cost: new Prisma.Decimal(0),
      total_value: new Prisma.Decimal(0),
    },
  });

  const rows = await tx.$queryRaw<LockedBalanceRow[]>`
    SELECT balance_id, quantity_on_hand, weighted_avg_cost, total_value
    FROM stock_balances
    WHERE item_id = ${input.itemId} AND location_id = ${input.locationId}
    FOR UPDATE
  `;
  let bal: LockedBalanceRow | undefined = Array.isArray(rows) ? rows[0] : undefined;
  if (!bal) {
    const found = await tx.stock_balances.findUnique({
      where: { item_id_location_id: { item_id: input.itemId, location_id: input.locationId } },
    });
    if (!found) {
      throw new Error(
        `Stock balance row missing for item #${input.itemId} at location #${input.locationId}.`
      );
    }
    bal = {
      balance_id: found.balance_id,
      quantity_on_hand: found.quantity_on_hand,
      weighted_avg_cost: found.weighted_avg_cost,
      total_value: found.total_value,
    };
  }
  const oldQty = new Prisma.Decimal(bal.quantity_on_hand);
  const oldWac = new Prisma.Decimal(bal.weighted_avg_cost);
  const oldVal = new Prisma.Decimal(bal.total_value);

  const newQty = oldQty.plus(delta);
  if (newQty.lt(0)) {
    throw new Error(
      `Insufficient stock for item #${input.itemId} at location #${input.locationId}: on hand ${oldQty.toFixed(3)}, requested ${delta.abs().toFixed(3)}.`
    );
  }

  let effectiveUnitCost: Prisma.Decimal;
  let newVal: Prisma.Decimal;
  let newWac: Prisma.Decimal;

  if (delta.gt(0)) {
    effectiveUnitCost =
      input.unitCost !== undefined ? new Prisma.Decimal(input.unitCost) : oldWac;
    if (effectiveUnitCost.lt(0)) {
      throw new Error("Inward unit cost cannot be negative.");
    }
    const inwardVal = delta.times(effectiveUnitCost).toDecimalPlaces(2);
    newVal = oldVal.plus(inwardVal);
    newWac = newQty.gt(0)
      ? newVal.div(newQty).toDecimalPlaces(4)
      : new Prisma.Decimal(0);
  } else {
    effectiveUnitCost =
      input.unitCost !== undefined ? new Prisma.Decimal(input.unitCost) : oldWac;
    const outwardVal = delta.abs().times(effectiveUnitCost).toDecimalPlaces(2);
    newVal = oldVal.minus(outwardVal);
    if (newVal.lt(0) || newQty.eq(0)) {
      newVal = new Prisma.Decimal(0);
    }
    newWac = newQty.gt(0) ? oldWac : new Prisma.Decimal(0);
  }

  const movementTotalCost = delta.abs().times(effectiveUnitCost).toDecimalPlaces(2);

  await tx.stock_balances.update({
    where: { balance_id: bal.balance_id },
    data: {
      quantity_on_hand: newQty,
      weighted_avg_cost: newWac,
      total_value: newVal,
    },
  });

  const movement = await tx.stock_movements.create({
    data: {
      item_id: input.itemId,
      location_id: input.locationId,
      movement_type: input.movementType,
      quantity_delta: delta,
      unit_cost: effectiveUnitCost,
      total_cost: movementTotalCost,
      balance_after_qty: newQty,
      wac_after: newWac,
      supplier_id: input.supplierId ?? null,
      reference_no: input.referenceNo ?? null,
      source_type: input.sourceType,
      source_id: input.sourceId ?? null,
      idempotency_key: input.idempotencyKey,
      notes: input.notes ?? null,
      created_by: input.createdBy,
    },
  });

  return {
    movement: movement ?? ({ unit_cost: effectiveUnitCost, total_cost: movementTotalCost } as any),
    deduplicated: false,
  };
}

export interface GoodsReceiptLineInput {
  poItemId?: number | null;
  itemId: number;
  acceptedQty: Prisma.Decimal | number | string;
  rejectedQty?: Prisma.Decimal | number | string;
  unitCost: Prisma.Decimal | number | string;
}

/**
 * Receives goods (partial or complete PO, or direct GRN) into stock and posts DR 1300 / CR 2020 GRNI.
 */
export async function receiveGoods(
  tx: Prisma.TransactionClient,
  input: {
    grnNumber: string;
    poId?: number | null;
    supplierId: number;
    locationId: number;
    receivedBy: number;
    notes?: string | null;
    lines: GoodsReceiptLineInput[];
  }
) {
  const grn = await tx.goods_receipts.create({
    data: {
      grn_number: input.grnNumber,
      po_id: input.poId ?? null,
      supplier_id: input.supplierId,
      location_id: input.locationId,
      received_by: input.receivedBy,
      notes: input.notes ?? null,
    },
  });

  let totalAcceptedValue = new Prisma.Decimal(0);

  for (const line of input.lines) {
    const accQty = new Prisma.Decimal(line.acceptedQty);
    const rejQty = new Prisma.Decimal(line.rejectedQty ?? 0);
    const unitCost = new Prisma.Decimal(line.unitCost);

    const grnItem = await tx.goods_receipt_items.create({
      data: {
        grn_id: grn.grn_id,
        po_item_id: line.poItemId ?? null,
        item_id: line.itemId,
        accepted_qty: accQty,
        rejected_qty: rejQty,
        unit_cost: unitCost,
      },
    });

    if (accQty.gt(0)) {
      const res = await applyStockMovement(tx, {
        itemId: line.itemId,
        locationId: input.locationId,
        movementType: "receipt",
        quantityDelta: accQty,
        unitCost,
        supplierId: input.supplierId,
        referenceNo: input.grnNumber,
        sourceType: "goods_receipt_item",
        sourceId: grnItem.grn_item_id,
        idempotencyKey: `GRN-${grnItem.grn_item_id}`,
        createdBy: input.receivedBy,
      });
      totalAcceptedValue = totalAcceptedValue.plus(res.movement.total_cost);
    }

    if (line.poItemId && accQty.gt(0)) {
      await tx.purchase_order_items.update({
        where: { po_item_id: line.poItemId },
        data: { received_qty: { increment: accQty } },
      });
    }
  }

  if (input.poId) {
    const poItems = await tx.purchase_order_items.findMany({
      where: { po_id: input.poId },
    });
    const allReceived = poItems.every((i) =>
      new Prisma.Decimal(i.received_qty).gte(new Prisma.Decimal(i.ordered_qty))
    );
    await tx.purchase_orders.update({
      where: { po_id: input.poId },
      data: { status: allReceived ? "received" : "partially_received" },
    });
  }

  if (totalAcceptedValue.gt(0)) {
    await postJournalEntry(tx, {
      entryDate: new Date(),
      sourceType: "goods_receipt",
      sourceId: grn.grn_id,
      description: `Goods Receipt ${input.grnNumber}`,
      idempotencyKey: `JE-GRN-${grn.grn_id}`,
      postedBy: input.receivedBy,
      lines: [
        { accountCode: "1300", debit: totalAcceptedValue, description: `Inventory receipt ${input.grnNumber}` },
        { accountCode: "2020", credit: totalAcceptedValue, description: `GRNI accrual ${input.grnNumber}` },
      ],
    });
  }

  return grn;
}

/**
 * Dispatches an approved stock transfer, snapshotting source WAC and moving status to in_transit.
 */
export async function dispatchTransfer(
  tx: Prisma.TransactionClient,
  transferId: number,
  staffId: number
) {
  const xfer = await tx.stock_transfers.findUnique({
    where: { transfer_id: transferId },
    include: { items: { orderBy: { item_id: "asc" } } },
  });
  if (!xfer) throw new Error("Stock transfer not found.");
  if (xfer.status !== "approved" && xfer.status !== "requested") {
    throw new Error(`Transfer #${transferId} cannot be dispatched from status ${xfer.status}.`);
  }

  for (const item of xfer.items) {
    const qty = new Prisma.Decimal(item.requested_qty);
    const { movement } = await applyStockMovement(tx, {
      itemId: item.item_id,
      locationId: xfer.from_location_id,
      movementType: "transfer_out",
      quantityDelta: qty.neg(),
      referenceNo: xfer.transfer_number,
      sourceType: "stock_transfer_item",
      sourceId: item.transfer_item_id,
      idempotencyKey: `XFER-OUT-${item.transfer_item_id}`,
      createdBy: staffId,
    });

    await tx.stock_transfer_items.update({
      where: { transfer_item_id: item.transfer_item_id },
      data: {
        dispatched_qty: qty,
        unit_cost_snapshot: movement.unit_cost,
      },
    });
  }

  return tx.stock_transfers.update({
    where: { transfer_id: transferId },
    data: {
      status: "in_transit",
      dispatched_by: staffId,
      dispatched_at: new Date(),
    },
  });
}

/**
 * Confirms receipt at destination, recalculates destination WAC using unit_cost_snapshot,
 * and posts wastage GL (DR 5020 / CR 1300) for any damaged_qty discrepancy.
 */
export async function receiveTransfer(
  tx: Prisma.TransactionClient,
  transferId: number,
  staffId: number,
  receipts: Array<{ transferItemId: number; receivedQty: Prisma.Decimal | number | string }>
) {
  const xfer = await tx.stock_transfers.findUnique({
    where: { transfer_id: transferId },
    include: { items: { orderBy: { item_id: "asc" } } },
  });
  if (!xfer) throw new Error("Stock transfer not found.");
  if (xfer.status !== "in_transit") {
    throw new Error(`Transfer #${transferId} must be in_transit before receipt.`);
  }

  const receiptMap = new Map(receipts.map((r) => [r.transferItemId, new Prisma.Decimal(r.receivedQty)]));
  let totalDamagedValue = new Prisma.Decimal(0);

  for (const item of xfer.items) {
    const dispatched = new Prisma.Decimal(item.dispatched_qty);
    const received = receiptMap.get(item.transfer_item_id) ?? dispatched;
    if (received.lt(0) || received.gt(dispatched)) {
      throw new Error(`Invalid received quantity for transfer item #${item.transfer_item_id}.`);
    }
    const damaged = dispatched.minus(received);
    const unitCost = new Prisma.Decimal(item.unit_cost_snapshot ?? 0);

    if (received.gt(0)) {
      await applyStockMovement(tx, {
        itemId: item.item_id,
        locationId: xfer.to_location_id,
        movementType: "transfer_in",
        quantityDelta: received,
        unitCost,
        referenceNo: xfer.transfer_number,
        sourceType: "stock_transfer_item",
        sourceId: item.transfer_item_id,
        idempotencyKey: `XFER-IN-${item.transfer_item_id}`,
        createdBy: staffId,
      });
    }

    if (damaged.gt(0)) {
      totalDamagedValue = totalDamagedValue.plus(damaged.times(unitCost).toDecimalPlaces(2));
    }

    await tx.stock_transfer_items.update({
      where: { transfer_item_id: item.transfer_item_id },
      data: {
        received_qty: received,
        damaged_qty: damaged,
      },
    });
  }

  if (totalDamagedValue.gt(0)) {
    await postJournalEntry(tx, {
      entryDate: new Date(),
      sourceType: "transfer_damage",
      sourceId: transferId,
      description: `Damaged in transit for Transfer ${xfer.transfer_number}`,
      idempotencyKey: `JE-XFER-DMG-${transferId}`,
      postedBy: staffId,
      lines: [
        { accountCode: "5020", debit: totalDamagedValue, description: "In-transit spoilage/damage" },
        { accountCode: "1300", credit: totalDamagedValue, description: "Inventory write-off" },
      ],
    });
  }

  return tx.stock_transfers.update({
    where: { transfer_id: transferId },
    data: {
      status: totalDamagedValue.gt(0) ? "discrepancy_resolved" : "received",
      received_by: staffId,
      received_at: new Date(),
    },
  });
}

/**
 * Calculates recipe total and per-portion cost at a given location using UOM conversions and waste factors.
 */
export async function calculateRecipeCost(
  tx: Prisma.TransactionClient,
  recipeId: number,
  locationId: number
): Promise<{ totalCost: Prisma.Decimal; portionCost: Prisma.Decimal }> {
  const recipe = await tx.recipes.findUnique({
    where: { recipe_id: recipeId },
    include: {
      ingredients: {
        include: {
          units: true,
          inventory_items: { include: { base_unit: true } },
        },
      },
    },
  });
  if (!recipe) throw new Error(`Recipe #${recipeId} not found.`);

  let totalCost = new Prisma.Decimal(0);

  for (const ing of recipe.ingredients) {
    if (ing.item_id && ing.inventory_items) {
      const bal = await tx.stock_balances.findUnique({
        where: { item_id_location_id: { item_id: ing.item_id, location_id: locationId } },
      });
      const wac = new Prisma.Decimal(bal?.weighted_avg_cost ?? 0);
      const ingFactor = new Prisma.Decimal(ing.units.base_factor);
      const baseFactor = new Prisma.Decimal(ing.inventory_items.base_unit.base_factor);
      const conversion = ingFactor.div(baseFactor);
      const wasteMult = new Prisma.Decimal(1).plus(new Prisma.Decimal(ing.waste_factor_percent).div(100));
      const baseQty = new Prisma.Decimal(ing.quantity).times(conversion).times(wasteMult);
      totalCost = totalCost.plus(baseQty.times(wac));
    } else if (ing.sub_recipe_id) {
      const sub = await calculateRecipeCost(tx, ing.sub_recipe_id, locationId);
      totalCost = totalCost.plus(sub.portionCost.times(new Prisma.Decimal(ing.quantity)));
    }
  }

  const yieldQty = new Prisma.Decimal(recipe.yield_quantity);
  const portionCost = yieldQty.gt(0) ? totalCost.div(yieldQty).toDecimalPlaces(4) : totalCost;
  return { totalCost: totalCost.toDecimalPlaces(4), portionCost };
}

/**
 * Deducts recipe ingredients in sorted (item_id) order to prevent deadlocks,
 * and posts DR 5010 (or 5040 for complimentary/staff) / CR 1300 Inventory.
 */
export async function consumeRecipe(
  tx: Prisma.TransactionClient,
  input: {
    recipeId: number;
    locationId: number;
    portions: number;
    sourceType: string;
    sourceId: number;
    idempotencyPrefix: string;
    isComplimentaryOrStaff?: boolean;
    staffId: number;
  }
) {
  const recipe = await tx.recipes.findUnique({
    where: { recipe_id: input.recipeId },
    include: {
      ingredients: {
        orderBy: { item_id: "asc" },
        include: {
          units: true,
          inventory_items: { include: { base_unit: true } },
        },
      },
    },
  });
  if (!recipe) throw new Error(`Recipe #${input.recipeId} not found.`);

  const yieldQty = new Prisma.Decimal(recipe.yield_quantity);
  const scale = new Prisma.Decimal(input.portions).div(yieldQty.gt(0) ? yieldQty : 1);
  let totalCogs = new Prisma.Decimal(0);

  for (const ing of recipe.ingredients) {
    if (ing.item_id && ing.inventory_items) {
      const ingFactor = new Prisma.Decimal(ing.units.base_factor);
      const baseFactor = new Prisma.Decimal(ing.inventory_items.base_unit.base_factor);
      const conversion = ingFactor.div(baseFactor);
      const wasteMult = new Prisma.Decimal(1).plus(new Prisma.Decimal(ing.waste_factor_percent).div(100));
      const deductQty = new Prisma.Decimal(ing.quantity)
        .times(conversion)
        .times(wasteMult)
        .times(scale)
        .toDecimalPlaces(3);

      if (deductQty.gt(0)) {
        const { movement } = await applyStockMovement(tx, {
          itemId: ing.item_id,
          locationId: input.locationId,
          movementType: "consumption",
          quantityDelta: deductQty.neg(),
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          idempotencyKey: `${input.idempotencyPrefix}-L${ing.line_number}`,
          createdBy: input.staffId,
        });
        totalCogs = totalCogs.plus(movement.total_cost);
      }
    }
  }

  if (totalCogs.gt(0)) {
    const expenseCode = input.isComplimentaryOrStaff ? "5040" : "5010";
    await postJournalEntry(tx, {
      entryDate: new Date(),
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      description: `Recipe consumption: ${recipe.name} x${input.portions}`,
      idempotencyKey: `JE-${input.idempotencyPrefix}`,
      postedBy: input.staffId,
      lines: [
        { accountCode: expenseCode, debit: totalCogs, description: `COGS ${recipe.name}` },
        { accountCode: "1300", credit: totalCogs, description: `Inventory deduction ${recipe.name}` },
      ],
    });
  }

  // Sync menu item availability based on updated ingredient stock (Issue 4)
  await syncMenuAvailabilityFromStock(tx, input.locationId);

  return { totalCogs };
}

/**
 * Automatically marks menu items unavailable/sold out when required recipe ingredients
 * have insufficient stock at the outlet's inventory location, and restores availability
 * when sufficient stock is received. (Issue 4)
 */
export async function syncMenuAvailabilityFromStock(
  tx: Prisma.TransactionClient,
  locationId?: number
) {
  const menuItems = await tx.menu_items.findMany({
    where: { is_active: true, recipe_id: { not: null } },
    include: {
      dining_outlets: { select: { inventory_location_id: true } },
      recipes: {
        include: {
          ingredients: {
            include: {
              units: true,
              inventory_items: { include: { base_unit: true } },
            },
          },
        },
      },
    },
  });

  for (const mi of menuItems) {
    const locId = mi.dining_outlets?.inventory_location_id;
    if (locationId && locId && locId !== locationId) continue;
    if (!mi.recipes || !locId) continue;

    const yieldQty = new Prisma.Decimal(mi.recipes.yield_quantity);
    const scale = new Prisma.Decimal(1).div(yieldQty.gt(0) ? yieldQty : 1);
    let hasAllIngredients = true;

    for (const ing of mi.recipes.ingredients) {
      if (ing.is_optional || !ing.item_id || !ing.inventory_items) continue;
      const ingFactor = new Prisma.Decimal(ing.units.base_factor);
      const baseFactor = new Prisma.Decimal(ing.inventory_items.base_unit.base_factor);
      const conversion = ingFactor.div(baseFactor);
      const wasteMult = new Prisma.Decimal(1).plus(new Prisma.Decimal(ing.waste_factor_percent).div(100));
      const requiredQty = new Prisma.Decimal(ing.quantity)
        .times(conversion)
        .times(wasteMult)
        .times(scale)
        .toDecimalPlaces(3);

      const bal = await tx.stock_balances.findUnique({
        where: { item_id_location_id: { item_id: ing.item_id, location_id: locId } },
      });
      const onHand = new Prisma.Decimal(bal?.quantity_on_hand ?? 0);
      if (onHand.lt(requiredQty)) {
        hasAllIngredients = false;
        break;
      }
    }

    if (!hasAllIngredients && (mi.is_available || !mi.is_sold_out)) {
      await tx.menu_items.update({
        where: { menu_item_id: mi.menu_item_id },
        data: { is_available: false, is_sold_out: true },
      });
    } else if (hasAllIngredients && (!mi.is_available || mi.is_sold_out)) {
      await tx.menu_items.update({
        where: { menu_item_id: mi.menu_item_id },
        data: { is_available: true, is_sold_out: false },
      });
    }
  }
}
