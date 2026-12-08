import { Prisma } from "@prisma/client";
import { calculateFinancialSummary } from "./financial";

export const SYSTEM_ACCOUNTS = [
  { code: "1010", name: "Cash on Hand", account_type: "asset", normal_balance: "debit" },
  { code: "1020", name: "Bank & Card Clearing", account_type: "asset", normal_balance: "debit" },
  { code: "1200", name: "Guest Folio Receivable (AR)", account_type: "asset", normal_balance: "debit" },
  { code: "2100", name: "Unearned Guest Deposits", account_type: "liability", normal_balance: "credit" },
  { code: "2200", name: "Hospitality Tax Payable", account_type: "liability", normal_balance: "credit" },
  { code: "4010", name: "Room Revenue", account_type: "revenue", normal_balance: "credit" },
  { code: "4020", name: "Dining & F&B Revenue", account_type: "revenue", normal_balance: "credit" },
  { code: "4030", name: "Fines & Penalty Revenue", account_type: "revenue", normal_balance: "credit" },
  { code: "4090", name: "Room & Dining Allowances / Refunds", account_type: "revenue", normal_balance: "debit" },
  { code: "1300", name: "Food & Beverage Inventory", account_type: "asset", normal_balance: "debit" },
  { code: "2010", name: "Accounts Payable — Trade", account_type: "liability", normal_balance: "credit" },
  { code: "2020", name: "Goods Received Not Invoiced (GRNI)", account_type: "liability", normal_balance: "credit" },
  { code: "5010", name: "F&B Cost of Goods Sold (COGS)", account_type: "expense", normal_balance: "debit" },
  { code: "5020", name: "Inventory Wastage & Spoilage", account_type: "expense", normal_balance: "debit" },
  { code: "5030", name: "Inventory Shrinkage / Count Variance", account_type: "expense", normal_balance: "debit" },
  { code: "5035", name: "Purchase Price Variance (PPV)", account_type: "expense", normal_balance: "debit" },
  { code: "5040", name: "Complimentary & Staff Meal Expense", account_type: "expense", normal_balance: "debit" },
  { code: "5100", name: "Maintenance & Repairs Expense", account_type: "expense", normal_balance: "debit" },
  { code: "5110", name: "Housekeeping & Operational Supplies Expense", account_type: "expense", normal_balance: "debit" },
] as const;

export interface JournalLineInput {
  accountCode: string;
  debit?: Prisma.Decimal | number | string;
  credit?: Prisma.Decimal | number | string;
  description?: string;
}

export interface PostJournalInput {
  entryDate: Date;
  sourceType: string;
  sourceId?: number | null;
  reversesEntryId?: number | null;
  description: string;
  idempotencyKey: string;
  postedBy: number;
  lines: JournalLineInput[];
}

/**
 * Ensures baseline system Chart of Accounts and an open period for the given date exist.
 */
export async function ensureAccountingSetup(
  tx: Prisma.TransactionClient,
  referenceDate: Date = new Date()
) {
  await tx.chart_of_accounts.createMany({
    data: SYSTEM_ACCOUNTS.map((acc) => ({
      code: acc.code,
      name: acc.name,
      account_type: acc.account_type,
      normal_balance: acc.normal_balance,
      is_system: true,
      is_active: true,
    })),
    skipDuplicates: true,
  });

  const y = referenceDate.getUTCFullYear();
  const m = referenceDate.getUTCMonth();
  const periodCode = `${y}-${String(m + 1).padStart(2, "0")}`;
  const startDate = new Date(Date.UTC(y, m, 1));
  const endDate = new Date(Date.UTC(y, m + 1, 0));

  const existingPeriod = await tx.accounting_periods.findUnique({
    where: { code: periodCode },
  });
  if (!existingPeriod) {
    await tx.accounting_periods.create({
      data: {
        code: periodCode,
        name: `${startDate.toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${y}`,
        start_date: startDate,
        end_date: endDate,
        status: "open",
      },
    });
  }
}

/**
 * Posts a balanced, idempotent, immutable double-entry journal entry.
 */
export async function postJournalEntry(
  tx: Prisma.TransactionClient,
  input: PostJournalInput
) {
  const existing = await tx.journal_entries.findUnique({
    where: { idempotency_key: input.idempotencyKey },
    include: { journal_lines: true },
  });
  if (existing) {
    return existing;
  }

  if (!input.lines || input.lines.length < 2) {
    throw new Error("Journal entry must contain at least two lines.");
  }

  const entryDateOnly = new Date(
    Date.UTC(
      input.entryDate.getUTCFullYear(),
      input.entryDate.getUTCMonth(),
      input.entryDate.getUTCDate()
    )
  );

  const period = await tx.accounting_periods.findFirst({
    where: {
      start_date: { lte: entryDateOnly },
      end_date: { gte: entryDateOnly },
    },
  });

  if (!period) {
    throw new Error(`No accounting period defined for date ${entryDateOnly.toISOString().slice(0, 10)}.`);
  }
  if (period.status !== "open") {
    throw new Error(
      `Accounting period ${period.code} is ${period.status}. Postings to closed or locked periods are prohibited.`
    );
  }

  let totalDebit = new Prisma.Decimal(0);
  let totalCredit = new Prisma.Decimal(0);
  const resolvedLines: Array<{
    line_number: number;
    account_id: number;
    debit: Prisma.Decimal;
    credit: Prisma.Decimal;
    description: string | null;
  }> = [];

  const accountCodes = Array.from(new Set(input.lines.map((l) => l.accountCode)));
  const accounts = await tx.chart_of_accounts.findMany({
    where: { code: { in: accountCodes } },
  });
  const accountMap = new Map(accounts.map((a) => [a.code, a]));

  for (let i = 0; i < input.lines.length; i++) {
    const line = input.lines[i];
    const debit = new Prisma.Decimal(line.debit ?? 0);
    const credit = new Prisma.Decimal(line.credit ?? 0);

    if (debit.lt(0) || credit.lt(0)) {
      throw new Error("Journal line amounts cannot be negative.");
    }
    if (debit.gt(0) && credit.gt(0)) {
      throw new Error("A single journal line cannot carry both debit and credit.");
    }
    if (debit.eq(0) && credit.eq(0)) {
      throw new Error("Journal line must have a non-zero debit or credit.");
    }

    const account = accountMap.get(line.accountCode);
    if (!account || !account.is_active) {
      throw new Error(`Account ${line.accountCode} is missing or inactive.`);
    }

    totalDebit = totalDebit.plus(debit);
    totalCredit = totalCredit.plus(credit);

    resolvedLines.push({
      line_number: i + 1,
      account_id: account.account_id,
      debit,
      credit,
      description: line.description ?? null,
    });
  }

  if (!totalDebit.equals(totalCredit)) {
    throw new Error(
      `Unbalanced journal entry rejected: debits (${totalDebit.toFixed(2)}) !== credits (${totalCredit.toFixed(2)}).`
    );
  }

  const entryNumber = `JE-${period.code.replace("-", "")}-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  return tx.journal_entries.create({
    data: {
      entry_number: entryNumber,
      entry_date: entryDateOnly,
      period_id: period.period_id,
      source_type: input.sourceType,
      source_id: input.sourceId ?? null,
      description: input.description.slice(0, 255),
      status: "posted",
      reverses_entry_id: input.reversesEntryId ?? null,
      idempotency_key: input.idempotencyKey,
      posted_by: input.postedBy,
      journal_lines: {
        create: resolvedLines,
      },
    },
    include: { journal_lines: true },
  });
}

/**
 * Reverses a posted journal entry by creating a counter-entry in the earliest open period.
 * Posted journal_lines are never modified or deleted.
 */
export async function reverseJournalEntry(
  tx: Prisma.TransactionClient,
  originalEntryId: number,
  staffId: number,
  reason: string
) {
  const original = await tx.journal_entries.findUnique({
    where: { entry_id: originalEntryId },
    include: { journal_lines: { include: { chart_of_accounts: true } } },
  });

  if (!original) {
    throw new Error(`Journal entry #${originalEntryId} not found.`);
  }
  if (original.status === "reversed" || original.reversed_by_entry_id !== null) {
    throw new Error(`Journal entry #${originalEntryId} is already reversed.`);
  }

  const openPeriod = await tx.accounting_periods.findFirst({
    where: { status: "open" },
    orderBy: { start_date: "asc" },
  });
  if (!openPeriod) {
    throw new Error("No open accounting period available for reversal.");
  }

  const reversalEntry = await postJournalEntry(tx, {
    entryDate: new Date(),
    sourceType: "reversal",
    sourceId: originalEntryId,
    reversesEntryId: originalEntryId,
    description: `Reversal of ${original.entry_number}: ${reason}`.slice(0, 255),
    idempotencyKey: `REV-${originalEntryId}`,
    postedBy: staffId,
    lines: original.journal_lines.map((l) => ({
      accountCode: l.chart_of_accounts.code,
      debit: l.credit,
      credit: l.debit,
      description: l.description ?? `Reversal line ${l.line_number}`,
    })),
  });

  await tx.journal_entries.update({
    where: { entry_id: originalEntryId },
    data: {
      status: "reversed",
      reversed_by_entry_id: reversalEntry.entry_id,
      reversed_at: new Date(),
    },
  });

  return reversalEntry;
}

export async function closeAccountingPeriod(
  tx: Prisma.TransactionClient,
  periodId: number,
  staffId: number
) {
  const period = await tx.accounting_periods.findUnique({ where: { period_id: periodId } });
  if (!period) throw new Error("Accounting period not found.");
  if (period.status === "locked") throw new Error("Locked accounting period cannot be modified.");
  if (period.status === "closed") return period;

  return tx.accounting_periods.update({
    where: { period_id: periodId },
    data: { status: "closed", closed_by: staffId, closed_at: new Date() },
  });
}

export async function lockAccountingPeriod(
  tx: Prisma.TransactionClient,
  periodId: number,
  staffId: number
) {
  const period = await tx.accounting_periods.findUnique({ where: { period_id: periodId } });
  if (!period) throw new Error("Accounting period not found.");
  if (period.status === "locked") return period;

  return tx.accounting_periods.update({
    where: { period_id: periodId },
    data: {
      status: "locked",
      closed_by: period.closed_by ?? staffId,
      closed_at: period.closed_at ?? new Date(),
      locked_by: staffId,
      locked_at: new Date(),
    },
  });
}

export interface RefundOrVoidInput {
  parentPaymentId: number;
  type: "refund" | "void";
  amount: Prisma.Decimal | number | string;
  reason: string;
  idempotencyKey: string;
  processedBy: number;
  isPreArrivalDeposit?: boolean;
}

/**
 * Atomically records a partial or full refund/void linked to parent_payment_id,
 * enforces over-refund guards, updates invoice status, and posts a balanced GL entry.
 */
export async function processPaymentRefundOrVoid(
  tx: Prisma.TransactionClient,
  input: RefundOrVoidInput
) {
  const existingIdem = await tx.payments.findUnique({
    where: { idempotency_key: input.idempotencyKey },
  });
  if (existingIdem) {
    return { payment: existingIdem, deduplicated: true };
  }

  const parent = await tx.payments.findUnique({
    where: { payment_id: input.parentPaymentId },
    include: { child_reversals: true },
  });
  if (!parent) throw new Error("Original payment not found.");
  if (parent.payment_type !== "payment") {
    throw new Error("Only settled original payments can be refunded or voided.");
  }

  const reqAmount = new Prisma.Decimal(input.amount);
  if (reqAmount.lte(0)) {
    throw new Error("Refund or void amount must be positive.");
  }

  const alreadyReversed = parent.child_reversals.reduce(
    (sum, r) => sum.plus(new Prisma.Decimal(r.amount)),
    new Prisma.Decimal(0)
  );
  const remainingReversible = new Prisma.Decimal(parent.amount).minus(alreadyReversed);

  if (reqAmount.gt(remainingReversible)) {
    throw new Error(
      `Requested ${input.type} (${reqAmount.toFixed(2)}) exceeds remaining reversible amount (${remainingReversible.toFixed(2)}).`
    );
  }

  // Lock parent reservation invoice if present
  if (parent.reservation_id) {
    await tx.$queryRaw`
      SELECT invoice_id FROM invoices WHERE reservation_id = ${parent.reservation_id} FOR UPDATE
    `;
  }

  const reversalPayment = await tx.payments.create({
    data: {
      reservation_id: parent.reservation_id,
      dining_order_id: parent.dining_order_id,
      payment_type: input.type,
      parent_payment_id: parent.payment_id,
      refund_reason: input.reason.slice(0, 255),
      idempotency_key: input.idempotencyKey,
      amount: reqAmount,
      method: parent.method,
      transaction_ref: `${input.type.toUpperCase()}-${parent.payment_id}-${Date.now()}`,
      processed_by: input.processedBy,
    },
  });

  if (parent.reservation_id) {
    const invoice = await tx.invoices.findUnique({
      where: { reservation_id: parent.reservation_id },
    });
    if (invoice) {
      const allPayments = await tx.payments.findMany({
        where: { reservation_id: parent.reservation_id },
      });
      const summary = calculateFinancialSummary(invoice.total_amount, allPayments);
      await tx.invoices.update({
        where: { invoice_id: invoice.invoice_id },
        data: { status: summary.dbStatus },
      });
    }
  }

  const cashAccount = parent.method === "cash" ? "1010" : "1020";
  const debitAccount = input.isPreArrivalDeposit ? "2100" : "4090";

  const journalEntry = await postJournalEntry(tx, {
    entryDate: new Date(),
    sourceType: `payment_${input.type}`,
    sourceId: reversalPayment.payment_id,
    description: `${input.type.toUpperCase()} for Payment #${parent.payment_id}: ${input.reason}`,
    idempotencyKey: `JE-${input.idempotencyKey}`,
    postedBy: input.processedBy,
    lines: [
      { accountCode: debitAccount, debit: reqAmount, description: `${input.type} debit` },
      { accountCode: cashAccount, credit: reqAmount, description: `${input.type} credit` },
    ],
  });

  return { payment: reversalPayment, journalEntry, deduplicated: false };
}
