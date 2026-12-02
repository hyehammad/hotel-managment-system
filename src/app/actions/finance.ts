"use server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/app/actions/staff";
import {
  recordAndPostVendorBill,
  payVendorBills,
  getApAging,
  importBankStatementCsv,
  matchBankStatementLine,
  finalizeBankReconciliation,
  type VendorBillLineInput,
} from "@/lib/ap-banking";
import {
  getTrialBalance,
  getProfitAndLoss,
  getBalanceSheet,
  getGeneralLedger,
  getCashFlowSummary,
  getArAging,
  getRoomProfitability,
} from "@/lib/reporting";
import {
  postJournalEntry,
  reverseJournalEntry,
  closeAccountingPeriod,
  lockAccountingPeriod,
} from "@/lib/accounting";
import type { payments_method, vendor_bill_type } from "@prisma/client";

export async function recordVendorBillAction(input: {
  supplierId: number;
  billNumber: string;
  billType?: vendor_bill_type;
  poId?: number | null;
  grnId?: number | null;
  parentBillId?: number | null;
  billDate: string;
  dueDate: string;
  taxAmount?: number;
  idempotencyKey: string;
  notes?: string | null;
  lines: VendorBillLineInput[];
}) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return recordAndPostVendorBill(tx, {
      ...input,
      billDate: new Date(input.billDate),
      dueDate: new Date(input.dueDate),
      createdBy: session.staff_id,
      approvedBy: session.staff_id,
    });
  });
}

export async function payVendorBillsAction(input: {
  supplierId: number;
  paymentDate: string;
  method: payments_method;
  referenceNo?: string | null;
  idempotencyKey: string;
  allocations: Array<{ billId: number; amount: number }>;
}) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return payVendorBills(tx, {
      ...input,
      paymentDate: new Date(input.paymentDate),
      paidBy: session.staff_id,
    });
  });
}

export async function importBankStatementAction(input: {
  bankAccountId: number;
  statementDate: string;
  openingBalance: number;
  closingBalance: number;
  csvContent: string;
}) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return importBankStatementCsv(tx, {
      ...input,
      statementDate: new Date(input.statementDate),
      importedBy: session.staff_id,
    });
  });
}

export async function matchBankLineAction(input: {
  lineId: number;
  matchStatus: "matched" | "partially_matched" | "adjusted";
  matchedPaymentId?: number | null;
  matchedVendorPaymentId?: number | null;
  matchedJournalEntryId?: number | null;
  adjustmentAccountCode?: string | null;
}) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return matchBankStatementLine(tx, { ...input, staffId: session.staff_id });
  });
}

export async function finalizeReconciliationAction(statementId: number) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return finalizeBankReconciliation(tx, statementId, session.staff_id);
  });
}

export async function getFinancialReportsAction(startDate: string, endDate: string, periodId?: number) {
  await requireRole(["Admin", "Manager", "Accountant"]);
  const start = new Date(startDate);
  const end = new Date(endDate);
  return prisma.$transaction(async (tx) => {
    const [trialBalance, pnl, balanceSheet, cashFlow, arAging, apAging, roomProfitability, glCount] =
      await Promise.all([
        getTrialBalance(tx, { startDate: start, endDate: end }),
        getProfitAndLoss(tx, { startDate: start, endDate: end }),
        getBalanceSheet(tx, end),
        getCashFlowSummary(tx, { startDate: start, endDate: end }),
        getArAging(tx, end),
        getApAging(tx, end),
        getRoomProfitability(tx, { startDate: start, endDate: end, periodId }),
        getGeneralLedger(tx, { startDate: start, endDate: end }).then((r) => r.length),
      ]);
    return { trialBalance, pnl, balanceSheet, cashFlow, arAging, apAging, roomProfitability, glLineCount: glCount };
  });
}

export async function getAccountingWorkspaceDataAction() {
  await requireRole(["Admin", "Manager", "Accountant"]);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  return prisma.$transaction(async (tx) => {
    const [
      accounts,
      trialBalance,
      pnlSummary,
      periods,
      journalEntries,
      suppliers,
      vendorBills,
      vendorPayments,
      apAging,
      bankAccounts,
      bankStatements,
    ] = await Promise.all([
      tx.chart_of_accounts.findMany({ orderBy: { code: "asc" } }),
      getTrialBalance(tx, { endDate: now }),
      getProfitAndLoss(tx, { startDate: monthStart, endDate: now }),
      tx.accounting_periods.findMany({ orderBy: { start_date: "desc" } }),
      tx.journal_entries.findMany({
        take: 50,
        orderBy: [{ entry_date: "desc" }, { entry_id: "desc" }],
        include: {
          journal_lines: {
            include: { chart_of_accounts: true },
            orderBy: { line_number: "asc" },
          },
        },
      }),
      tx.suppliers.findMany({
        where: { is_active: true },
        orderBy: { name: "asc" },
      }),
      tx.vendor_bills.findMany({
        take: 50,
        orderBy: [{ bill_date: "desc" }, { bill_id: "desc" }],
        include: {
          suppliers: true,
          items: { include: { chart_of_accounts: true } },
        },
      }),
      tx.vendor_payments.findMany({
        take: 30,
        orderBy: [{ payment_date: "desc" }, { vendor_payment_id: "desc" }],
        include: {
          suppliers: true,
          allocations: { include: { vendor_bills: true } },
        },
      }),
      getApAging(tx, now),
      tx.bank_accounts.findMany({
        where: { is_active: true },
        include: { chart_of_accounts: true },
        orderBy: { bank_account_id: "asc" },
      }),
      tx.bank_statements.findMany({
        take: 20,
        orderBy: { statement_date: "desc" },
        include: {
          bank_accounts: true,
          lines: { orderBy: { txn_date: "asc" } },
        },
      }),
    ]);

    const tbMap = new Map(trialBalance.map((t) => [t.code, t]));

    return {
      accounts: accounts.map((a) => {
        const tb = tbMap.get(a.code);
        return {
          account_id: a.account_id,
          code: a.code,
          name: a.name,
          account_type: a.account_type,
          normal_balance: a.normal_balance,
          is_system: a.is_system,
          is_active: a.is_active,
          debit: tb?.debit ?? 0,
          credit: tb?.credit ?? 0,
          net_balance: tb?.net ?? 0,
        };
      }),
      pnlSummary: {
        totalRevenue: pnlSummary.totalRevenue,
        totalExpenses: pnlSummary.totalExpenses,
        netIncome: pnlSummary.netIncome,
      },
      periods: periods.map((p) => ({
        period_id: p.period_id,
        name: p.name,
        start_date: p.start_date.toISOString().split("T")[0],
        end_date: p.end_date.toISOString().split("T")[0],
        status: p.status,
      })),
      journalEntries: journalEntries.map((je) => ({
        entry_id: je.entry_id,
        entry_number: je.entry_number,
        entry_date: je.entry_date.toISOString().split("T")[0],
        source_type: je.source_type,
        description: je.description,
        status: je.status,
        lines: je.journal_lines.map((l) => ({
          line_id: l.line_id,
          account_code: l.chart_of_accounts.code,
          account_name: l.chart_of_accounts.name,
          debit: Number(l.debit),
          credit: Number(l.credit),
          description: l.description,
        })),
      })),
      suppliers: suppliers.map((s) => ({
        supplier_id: s.supplier_id,
        code: s.code,
        name: s.name,
      })),
      vendorBills: vendorBills.map((b) => ({
        bill_id: b.bill_id,
        bill_number: b.bill_number,
        bill_type: b.bill_type,
        supplier_id: b.supplier_id,
        supplier_name: b.suppliers.name,
        bill_date: b.bill_date.toISOString().split("T")[0],
        due_date: b.due_date.toISOString().split("T")[0],
        total_amount: Number(b.total_amount),
        paid_amount: Number(b.paid_amount),
        outstanding: Number(b.total_amount) - Number(b.paid_amount),
        status: b.status,
        items: b.items.map((it) => ({
          bill_item_id: it.bill_item_id,
          account_code: it.chart_of_accounts.code,
          description: it.description,
          quantity: Number(it.quantity),
          unit_cost: Number(it.unit_cost),
          line_total: Number(it.line_total),
        })),
      })),
      vendorPayments: vendorPayments.map((vp) => ({
        vendor_payment_id: vp.vendor_payment_id,
        payment_number: `VP-${vp.vendor_payment_id}`,
        supplier_name: vp.suppliers.name,
        payment_date: vp.payment_date.toISOString().split("T")[0],
        method: vp.method,
        reference_no: vp.reference_no,
        total_amount: Number(vp.amount),
        allocations: vp.allocations.map((al) => ({
          bill_number: al.vendor_bills.bill_number,
          allocated_amount: Number(al.amount),
        })),
      })),
      apAging,
      bankAccounts: bankAccounts.map((ba) => ({
        bank_account_id: ba.bank_account_id,
        code: ba.code,
        name: ba.name,
        account_number_last4: ba.account_number_last4,
        gl_code: ba.chart_of_accounts.code,
      })),
      bankStatements: bankStatements.map((bs) => ({
        statement_id: bs.statement_id,
        bank_account_id: bs.bank_account_id,
        bank_account_name: bs.bank_accounts.name,
        statement_date: bs.statement_date.toISOString().split("T")[0],
        opening_balance: Number(bs.opening_balance),
        closing_balance: Number(bs.closing_balance),
        status: bs.status,
        lines: bs.lines.map((ln) => ({
          line_id: ln.line_id,
          line_date: ln.txn_date.toISOString().split("T")[0],
          description: ln.description,
          reference_no: ln.reference_no,
          amount: Number(ln.amount),
          match_status: ln.match_status,
        })),
      })),
    };
  });
}

export async function postManualJournalAction(input: {
  entryDate: string;
  description: string;
  lines: Array<{
    accountCode: string;
    debit?: number;
    credit?: number;
    description?: string;
  }>;
}) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return postJournalEntry(tx, {
      entryDate: new Date(input.entryDate),
      sourceType: "manual_journal",
      description: input.description,
      idempotencyKey: `MAN-JE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      postedBy: session.staff_id,
      lines: input.lines,
    });
  });
}

export async function reverseJournalEntryAction(entryId: number, reason: string) {
  const session = await requireRole(["Admin", "Manager", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return reverseJournalEntry(tx, entryId, session.staff_id, reason);
  });
}

export async function closeAccountingPeriodAction(periodId: number) {
  const session = await requireRole(["Admin", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return closeAccountingPeriod(tx, periodId, session.staff_id);
  });
}

export async function lockAccountingPeriodAction(periodId: number) {
  const session = await requireRole(["Admin", "Accountant"]);
  return prisma.$transaction(async (tx) => {
    return lockAccountingPeriod(tx, periodId, session.staff_id);
  });
}

export async function getDetailedReportsWorkspaceAction(params: {
  startDate: string;
  endDate: string;
  periodId?: number;
  accountCode?: string;
}) {
  await requireRole(["Admin", "Manager", "Accountant"]);
  const start = new Date(params.startDate);
  const end = new Date(params.endDate);

  return prisma.$transaction(async (tx) => {
    const [
      trialBalance,
      pnl,
      balanceSheet,
      cashFlow,
      arAging,
      apAging,
      roomProfitability,
      glLines,
      periods,
      accounts,
      allocationRules,
      diningOrders,
    ] = await Promise.all([
      getTrialBalance(tx, { startDate: start, endDate: end }),
      getProfitAndLoss(tx, { startDate: start, endDate: end }),
      getBalanceSheet(tx, end),
      getCashFlowSummary(tx, { startDate: start, endDate: end }),
      getArAging(tx, end),
      getApAging(tx, end),
      getRoomProfitability(tx, {
        startDate: start,
        endDate: end,
        periodId: params.periodId,
      }),
      getGeneralLedger(tx, {
        accountCode: params.accountCode || undefined,
        startDate: start,
        endDate: end,
      }),
      tx.accounting_periods.findMany({ orderBy: { start_date: "desc" } }),
      tx.chart_of_accounts.findMany({ orderBy: { code: "asc" } }),
      tx.cost_allocation_rules.findMany({
        where: { is_active: true },
        orderBy: { rule_id: "asc" },
      }),
      tx.dining_orders.findMany({
        where: {
          status: { in: ["settled", "served", "ready"] },
          created_at: { gte: start, lte: end },
        },
        include: { dining_outlets: true, food_court_counters: true },
      }),
    ]);

    const outletMap = new Map<
      string,
      { outletName: string; outletType: string; orderCount: number; netRevenue: number }
    >();
    for (const ord of diningOrders) {
      const key = ord.food_court_counters
        ? `${ord.dining_outlets.name} — ${ord.food_court_counters.name}`
        : ord.dining_outlets.name;
      const prev = outletMap.get(key) ?? {
        outletName: key,
        outletType: ord.dining_outlets.outlet_type,
        orderCount: 0,
        netRevenue: 0,
      };
      prev.orderCount += 1;
      prev.netRevenue += Number(ord.total_amount);
      outletMap.set(key, prev);
    }

    return {
      trialBalance,
      pnl: {
        revenueBreakdown: pnl.revenueBreakdown,
        expenseBreakdown: pnl.expenseBreakdown,
        totalRevenue: pnl.totalRevenue,
        totalExpenses: pnl.totalExpenses,
        netIncome: pnl.netIncome,
      },
      balanceSheet: {
        assets: balanceSheet.assets,
        liabilities: balanceSheet.liabilities,
        equity: balanceSheet.equity,
        currentEarnings: balanceSheet.currentEarnings,
        totalAssets: balanceSheet.totalAssets,
        totalLiabilitiesAndEquity: balanceSheet.totalLiabilitiesAndEquity,
      },
      cashFlow,
      arAging,
      apAging,
      roomProfitability,
      glLines: glLines.slice(0, 200).map((l) => ({
        line_id: l.line_id,
        entry_id: l.entry_id,
        entry_number: l.journal_entries.entry_number,
        entry_date: l.journal_entries.entry_date.toISOString().split("T")[0],
        source_type: l.journal_entries.source_type,
        account_code: l.chart_of_accounts.code,
        account_name: l.chart_of_accounts.name,
        description: l.description || l.journal_entries.description,
        debit: Number(l.debit),
        credit: Number(l.credit),
      })),
      periods: periods.map((p) => ({
        period_id: p.period_id,
        name: p.name,
        start_date: p.start_date.toISOString().split("T")[0],
        end_date: p.end_date.toISOString().split("T")[0],
        status: p.status,
      })),
      accounts: accounts.map((a) => ({
        code: a.code,
        name: a.name,
        account_type: a.account_type,
      })),
      allocationRules: allocationRules.map((r) => ({
        rule_id: r.rule_id,
        name: r.name,
        basis: r.allocation_basis,
      })),
      diningOutletSummary: Array.from(outletMap.values()),
    };
  });
}
