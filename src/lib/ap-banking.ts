import crypto from "crypto";
import { Prisma, bank_match_status, payments_method, vendor_bill_type } from "@prisma/client";
import { postJournalEntry } from "./accounting";

export interface VendorBillLineInput {
  grnItemId?: number | null;
  accountCode: string;
  description: string;
  quantity: Prisma.Decimal | number | string;
  unitCost: Prisma.Decimal | number | string;
}

/**
 * Records, approves/posts a supplier invoice or credit note with duplicate prevention
 * and Phase 21B double-entry GL posting (clearing GRNI 2020 -> AP 2010).
 */
export async function recordAndPostVendorBill(
  tx: Prisma.TransactionClient,
  input: {
    supplierId: number;
    billNumber: string;
    billType?: vendor_bill_type;
    poId?: number | null;
    grnId?: number | null;
    parentBillId?: number | null;
    billDate: Date;
    dueDate: Date;
    taxAmount?: Prisma.Decimal | number | string;
    idempotencyKey: string;
    notes?: string | null;
    createdBy: number;
    approvedBy: number;
    lines: VendorBillLineInput[];
  }
) {
  const existing = await tx.vendor_bills.findUnique({
    where: { idempotency_key: input.idempotencyKey },
    include: { items: true },
  });
  if (existing) return { bill: existing, deduplicated: true };

  if (!input.lines || input.lines.length === 0) {
    throw new Error("Vendor bill must contain at least one line.");
  }

  const codes = Array.from(new Set(input.lines.map((l) => l.accountCode)));
  const accounts = await tx.chart_of_accounts.findMany({ where: { code: { in: codes } } });
  const accMap = new Map(accounts.map((a) => [a.code, a]));

  let subtotal = new Prisma.Decimal(0);
  const preparedLines: Array<{
    grn_item_id: number | null;
    account_id: number;
    account_code: string;
    description: string;
    quantity: Prisma.Decimal;
    unit_cost: Prisma.Decimal;
    line_total: Prisma.Decimal;
  }> = [];

  for (const l of input.lines) {
    const acc = accMap.get(l.accountCode);
    if (!acc || !acc.is_active) {
      throw new Error(`Account ${l.accountCode} not found or inactive.`);
    }
    const qty = new Prisma.Decimal(l.quantity);
    const cost = new Prisma.Decimal(l.unitCost);
    const lineTotal = qty.times(cost).toDecimalPlaces(2);
    subtotal = subtotal.plus(lineTotal);
    preparedLines.push({
      grn_item_id: l.grnItemId ?? null,
      account_id: acc.account_id,
      account_code: acc.code,
      description: l.description.slice(0, 255),
      quantity: qty,
      unit_cost: cost,
      line_total: lineTotal,
    });
  }

  const taxAmount = new Prisma.Decimal(input.taxAmount ?? 0);
  const totalAmount = subtotal.plus(taxAmount).toDecimalPlaces(2);
  const billType = input.billType ?? "invoice";

  const bill = await tx.vendor_bills.create({
    data: {
      supplier_id: input.supplierId,
      bill_number: input.billNumber,
      bill_type: billType,
      po_id: input.poId ?? null,
      grn_id: input.grnId ?? null,
      parent_bill_id: input.parentBillId ?? null,
      bill_date: input.billDate,
      due_date: input.dueDate,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      status: "posted",
      idempotency_key: input.idempotencyKey,
      notes: input.notes ?? null,
      created_by: input.createdBy,
      approved_by: input.approvedBy,
      items: {
        create: preparedLines.map(({ account_code: _c, ...rest }) => rest),
      },
    },
    include: { items: true },
  });

  const glLines: Array<{ accountCode: string; debit?: Prisma.Decimal; credit?: Prisma.Decimal; description: string }> = [];
  if (billType === "invoice") {
    for (const pl of preparedLines) {
      glLines.push({ accountCode: pl.account_code, debit: pl.line_total, description: pl.description });
    }
    if (taxAmount.gt(0)) {
      glLines.push({ accountCode: "2200", debit: taxAmount, description: `Input tax ${input.billNumber}` });
    }
    glLines.push({ accountCode: "2010", credit: totalAmount, description: `AP Bill ${input.billNumber}` });
  } else {
    glLines.push({ accountCode: "2010", debit: totalAmount, description: `AP Credit Note ${input.billNumber}` });
    for (const pl of preparedLines) {
      glLines.push({ accountCode: pl.account_code, credit: pl.line_total, description: pl.description });
    }
    if (taxAmount.gt(0)) {
      glLines.push({ accountCode: "2200", credit: taxAmount, description: `Tax reversal ${input.billNumber}` });
    }
  }

  await postJournalEntry(tx, {
    entryDate: input.billDate,
    sourceType: `vendor_${billType}`,
    sourceId: bill.bill_id,
    description: `Supplier ${billType.toUpperCase()} ${input.billNumber}`,
    idempotencyKey: `JE-VB-${bill.bill_id}`,
    postedBy: input.approvedBy,
    lines: glLines,
  });

  return { bill, deduplicated: false };
}

/**
 * Pays one or more posted supplier bills atomically with over-payment guard and GL settlement.
 */
export async function payVendorBills(
  tx: Prisma.TransactionClient,
  input: {
    supplierId: number;
    paymentDate: Date;
    method: payments_method;
    referenceNo?: string | null;
    idempotencyKey: string;
    paidBy: number;
    allocations: Array<{ billId: number; amount: Prisma.Decimal | number | string }>;
  }
) {
  const existing = await tx.vendor_payments.findUnique({
    where: { idempotency_key: input.idempotencyKey },
    include: { allocations: true },
  });
  if (existing) return { payment: existing, deduplicated: true };

  let totalPayment = new Prisma.Decimal(0);
  const sortedAllocs = [...input.allocations].sort((a, b) => a.billId - b.billId);

  for (const alloc of sortedAllocs) {
    const amt = new Prisma.Decimal(alloc.amount);
    if (amt.lte(0)) throw new Error("Allocation amount must be positive.");

    const rows = await tx.$queryRaw<Array<{ bill_id: number; total_amount: Prisma.Decimal; paid_amount: Prisma.Decimal }>>`
      SELECT bill_id, total_amount, paid_amount FROM vendor_bills WHERE bill_id = ${alloc.billId} FOR UPDATE
    `;
    const bill = rows[0];
    if (!bill) throw new Error(`Vendor bill #${alloc.billId} not found.`);
    const remaining = new Prisma.Decimal(bill.total_amount).minus(new Prisma.Decimal(bill.paid_amount));
    if (amt.gt(remaining)) {
      throw new Error(`Payment (${amt.toFixed(2)}) exceeds remaining bill balance (${remaining.toFixed(2)}).`);
    }
    totalPayment = totalPayment.plus(amt);
  }

  const vp = await tx.vendor_payments.create({
    data: {
      supplier_id: input.supplierId,
      payment_date: input.paymentDate,
      amount: totalPayment,
      method: input.method,
      reference_no: input.referenceNo ?? null,
      idempotency_key: input.idempotencyKey,
      paid_by: input.paidBy,
      allocations: {
        create: sortedAllocs.map((a) => ({
          bill_id: a.billId,
          amount: new Prisma.Decimal(a.amount),
        })),
      },
    },
    include: { allocations: true },
  });

  for (const alloc of sortedAllocs) {
    const bill = await tx.vendor_bills.findUnique({ where: { bill_id: alloc.billId } });
    if (bill) {
      const newPaid = new Prisma.Decimal(bill.paid_amount).plus(new Prisma.Decimal(alloc.amount));
      const fullyPaid = newPaid.gte(new Prisma.Decimal(bill.total_amount));
      await tx.vendor_bills.update({
        where: { bill_id: bill.bill_id },
        data: {
          paid_amount: newPaid,
          status: fullyPaid ? "paid" : "partially_paid",
        },
      });
    }
  }

  const cashAccount = input.method === "cash" ? "1010" : "1020";
  await postJournalEntry(tx, {
    entryDate: input.paymentDate,
    sourceType: "vendor_payment",
    sourceId: vp.vendor_payment_id,
    description: `Supplier Payment #${vp.vendor_payment_id}`,
    idempotencyKey: `JE-VP-${vp.vendor_payment_id}`,
    postedBy: input.paidBy,
    lines: [
      { accountCode: "2010", debit: totalPayment, description: `AP settlement #${vp.vendor_payment_id}` },
      { accountCode: cashAccount, credit: totalPayment, description: `Cash/Bank disbursement` },
    ],
  });

  return { payment: vp, deduplicated: false };
}

export async function getApAging(tx: Prisma.TransactionClient, asOfDate: Date = new Date()) {
  const openBills = await tx.vendor_bills.findMany({
    where: {
      bill_type: "invoice",
      status: { in: ["posted", "partially_paid"] },
    },
    include: { suppliers: true },
  });

  const buckets = { current: 0, days1_30: 0, days31_60: 0, days61_90: 0, over90: 0 };
  const bySupplier = new Map<number, { supplierId: number; name: string; totalDue: number }>();

  for (const b of openBills) {
    const due = new Prisma.Decimal(b.total_amount).minus(new Prisma.Decimal(b.paid_amount)).toNumber();
    if (due <= 0) continue;
    const daysPastDue = Math.floor((asOfDate.getTime() - new Date(b.due_date).getTime()) / 86400000);
    if (daysPastDue <= 0) buckets.current += due;
    else if (daysPastDue <= 30) buckets.days1_30 += due;
    else if (daysPastDue <= 60) buckets.days31_60 += due;
    else if (daysPastDue <= 90) buckets.days61_90 += due;
    else buckets.over90 += due;

    const prev = bySupplier.get(b.supplier_id) ?? {
      supplierId: b.supplier_id,
      name: b.suppliers.name,
      totalDue: 0,
    };
    prev.totalDue += due;
    bySupplier.set(b.supplier_id, prev);
  }

  return { buckets, supplierBalances: Array.from(bySupplier.values()) };
}

/**
 * Imports a CSV bank statement with SHA-256 duplicate import protection.
 * Expected CSV header: txn_date,description,reference_no,amount,external_txn_id
 */
export async function importBankStatementCsv(
  tx: Prisma.TransactionClient,
  input: {
    bankAccountId: number;
    statementDate: Date;
    openingBalance: Prisma.Decimal | number | string;
    closingBalance: Prisma.Decimal | number | string;
    csvContent: string;
    importedBy: number;
  }
) {
  const importHash = crypto.createHash("sha256").update(input.csvContent.trim()).digest("hex");
  const existing = await tx.bank_statements.findUnique({
    where: { import_hash: importHash },
    include: { lines: true },
  });
  if (existing) return { statement: existing, deduplicated: true };

  const rows = input.csvContent
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0);

  const dataRows = rows[0]?.toLowerCase().startsWith("txn_date") ? rows.slice(1) : rows;
  const parsedLines = dataRows.map((line, idx) => {
    const [txnDate, description, referenceNo, amountStr, externalId] = line.split(",").map((c) => c.trim());
    return {
      txn_date: new Date(txnDate),
      description: (description || "Statement transaction").slice(0, 255),
      reference_no: referenceNo || null,
      amount: new Prisma.Decimal(amountStr),
      external_txn_id: externalId || `ROW-${idx + 1}`,
      match_status: "unmatched" as bank_match_status,
    };
  });

  const statement = await tx.bank_statements.create({
    data: {
      bank_account_id: input.bankAccountId,
      statement_date: input.statementDate,
      opening_balance: new Prisma.Decimal(input.openingBalance),
      closing_balance: new Prisma.Decimal(input.closingBalance),
      format: "csv",
      import_hash: importHash,
      status: "imported",
      imported_by: input.importedBy,
      lines: { create: parsedLines },
    },
    include: { lines: true },
  });

  return { statement, deduplicated: false };
}

/**
 * Matches a bank statement line to an existing payment, vendor_payment, or journal entry
 * without creating duplicate payments/GL entries.
 */
export async function matchBankStatementLine(
  tx: Prisma.TransactionClient,
  input: {
    lineId: number;
    matchStatus: "matched" | "partially_matched" | "adjusted";
    matchedPaymentId?: number | null;
    matchedVendorPaymentId?: number | null;
    matchedJournalEntryId?: number | null;
    adjustmentAccountCode?: string | null;
    staffId: number;
  }
) {
  const line = await tx.bank_statement_lines.findUnique({
    where: { line_id: input.lineId },
    include: { bank_statements: { include: { bank_accounts: { include: { chart_of_accounts: true } } } } },
  });
  if (!line) throw new Error("Bank statement line not found.");

  let adjJeId: number | null = line.adjustment_journal_entry_id;
  if (input.matchStatus === "adjusted" && input.adjustmentAccountCode && !adjJeId) {
    const amt = new Prisma.Decimal(line.amount).abs();
    const bankGlCode = line.bank_statements.bank_accounts.chart_of_accounts.code;
    const isInflow = new Prisma.Decimal(line.amount).gt(0);
    const je = await postJournalEntry(tx, {
      entryDate: line.txn_date,
      sourceType: "bank_reconciliation_adj",
      sourceId: line.line_id,
      description: `Bank Rec Adjustment: ${line.description}`,
      idempotencyKey: `JE-BREC-${line.line_id}`,
      postedBy: input.staffId,
      lines: isInflow
        ? [
            { accountCode: bankGlCode, debit: amt, description: line.description },
            { accountCode: input.adjustmentAccountCode, credit: amt, description: line.description },
          ]
        : [
            { accountCode: input.adjustmentAccountCode, debit: amt, description: line.description },
            { accountCode: bankGlCode, credit: amt, description: line.description },
          ],
    });
    adjJeId = je.entry_id;
  }

  return tx.bank_statement_lines.update({
    where: { line_id: input.lineId },
    data: {
      match_status: input.matchStatus,
      matched_payment_id: input.matchedPaymentId ?? null,
      matched_vendor_payment_id: input.matchedVendorPaymentId ?? null,
      matched_journal_entry_id: input.matchedJournalEntryId ?? null,
      adjustment_journal_entry_id: adjJeId,
    },
  });
}

export async function finalizeBankReconciliation(
  tx: Prisma.TransactionClient,
  statementId: number,
  staffId: number
) {
  const unmatchedCount = await tx.bank_statement_lines.count({
    where: { statement_id: statementId, match_status: "unmatched" },
  });
  if (unmatchedCount > 0) {
    throw new Error(`Cannot finalize reconciliation: ${unmatchedCount} unmatched statement line(s) remain.`);
  }
  return tx.bank_statements.update({
    where: { statement_id: statementId },
    data: { status: "reconciled", reconciled_by: staffId, reconciled_at: new Date() },
  });
}
