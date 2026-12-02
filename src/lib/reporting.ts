import { Prisma } from "@prisma/client";

/**
 * Computes Trial Balance directly from posted/reversed journal_lines (accrual source of truth).
 */
export async function getTrialBalance(
  tx: Prisma.TransactionClient,
  params: { startDate?: Date; endDate: Date }
) {
  const whereEntry: Prisma.journal_entriesWhereInput = {
    status: { in: ["posted", "reversed"] },
    entry_date: {
      ...(params.startDate ? { gte: params.startDate } : {}),
      lte: params.endDate,
    },
  };

  const lines = await tx.journal_lines.findMany({
    where: { journal_entries: whereEntry },
    include: { chart_of_accounts: true },
  });

  const byAcc = new Map<
    string,
    { code: string; name: string; accountType: string; debit: number; credit: number; net: number }
  >();

  for (const l of lines) {
    const acc = l.chart_of_accounts;
    const prev = byAcc.get(acc.code) ?? {
      code: acc.code,
      name: acc.name,
      accountType: acc.account_type,
      debit: 0,
      credit: 0,
      net: 0,
    };
    const d = new Prisma.Decimal(l.debit).toNumber();
    const c = new Prisma.Decimal(l.credit).toNumber();
    prev.debit += d;
    prev.credit += c;
    prev.net = prev.debit - prev.credit;
    byAcc.set(acc.code, prev);
  }

  return Array.from(byAcc.values()).sort((a, b) => a.code.localeCompare(b.code));
}

export async function getProfitAndLoss(
  tx: Prisma.TransactionClient,
  params: { startDate: Date; endDate: Date }
) {
  const tb = await getTrialBalance(tx, params);
  const revenueRows = tb.filter((r) => r.accountType === "revenue");
  const expenseRows = tb.filter((r) => r.accountType === "expense");

  const totalRevenue = revenueRows.reduce((s, r) => s + (r.credit - r.debit), 0);
  const totalExpenses = expenseRows.reduce((s, r) => s + (r.debit - r.credit), 0);

  return {
    period: params,
    revenueBreakdown: revenueRows.map((r) => ({ code: r.code, name: r.name, amount: r.credit - r.debit })),
    expenseBreakdown: expenseRows.map((r) => ({ code: r.code, name: r.name, amount: r.debit - r.credit })),
    totalRevenue,
    totalExpenses,
    netIncome: totalRevenue - totalExpenses,
  };
}

export async function getBalanceSheet(tx: Prisma.TransactionClient, asOfDate: Date) {
  const tb = await getTrialBalance(tx, { endDate: asOfDate });
  const assets = tb.filter((r) => r.accountType === "asset").map((r) => ({ ...r, balance: r.debit - r.credit }));
  const liabilities = tb.filter((r) => r.accountType === "liability").map((r) => ({ ...r, balance: r.credit - r.debit }));
  const equity = tb.filter((r) => r.accountType === "equity").map((r) => ({ ...r, balance: r.credit - r.debit }));

  const netIncome =
    tb.filter((r) => r.accountType === "revenue").reduce((s, r) => s + (r.credit - r.debit), 0) -
    tb.filter((r) => r.accountType === "expense").reduce((s, r) => s + (r.debit - r.credit), 0);

  return {
    asOfDate,
    assets,
    liabilities,
    equity,
    currentEarnings: netIncome,
    totalAssets: assets.reduce((s, a) => s + a.balance, 0),
    totalLiabilitiesAndEquity:
      liabilities.reduce((s, l) => s + l.balance, 0) +
      equity.reduce((s, e) => s + e.balance, 0) +
      netIncome,
  };
}

export async function getGeneralLedger(
  tx: Prisma.TransactionClient,
  params: { accountCode?: string; startDate: Date; endDate: Date }
) {
  return tx.journal_lines.findMany({
    where: {
      ...(params.accountCode ? { chart_of_accounts: { code: params.accountCode } } : {}),
      journal_entries: {
        status: { in: ["posted", "reversed"] },
        entry_date: { gte: params.startDate, lte: params.endDate },
      },
    },
    include: {
      chart_of_accounts: true,
      journal_entries: true,
    },
    orderBy: [{ journal_entries: { entry_date: "asc" } }, { line_number: "asc" }],
  });
}

export async function getCashFlowSummary(
  tx: Prisma.TransactionClient,
  params: { startDate: Date; endDate: Date }
) {
  const cashLines = await getGeneralLedger(tx, params);
  const cashAccounts = new Set(["1010", "1020"]);
  let inflows = 0;
  let outflows = 0;
  for (const l of cashLines) {
    if (cashAccounts.has(l.chart_of_accounts.code)) {
      inflows += new Prisma.Decimal(l.debit).toNumber();
      outflows += new Prisma.Decimal(l.credit).toNumber();
    }
  }
  return { inflows, outflows, netCashFlow: inflows - outflows };
}

export async function getArAging(tx: Prisma.TransactionClient, asOfDate: Date = new Date()) {
  const openInvoices = await tx.invoices.findMany({
    where: { status: "issued" },
    include: { reservations: { include: { payments: true, guests: true } } },
  });

  const buckets = { current: 0, days1_30: 0, days31_60: 0, days61_90: 0, over90: 0 };
  for (const inv of openInvoices) {
    const paid = (inv.reservations?.payments ?? []).reduce((s, p) => {
      const a = new Prisma.Decimal(p.amount).toNumber();
      return p.payment_type === "payment" ? s + a : s - a;
    }, 0);
    const bal = new Prisma.Decimal(inv.total_amount).toNumber() - paid;
    if (bal <= 0) continue;
    const age = Math.floor((asOfDate.getTime() - new Date(inv.issue_date).getTime()) / 86400000);
    if (age <= 0) buckets.current += bal;
    else if (age <= 30) buckets.days1_30 += bal;
    else if (age <= 60) buckets.days31_60 += bal;
    else if (age <= 90) buckets.days61_90 += bal;
    else buckets.over90 += bal;
  }
  return buckets;
}

/**
 * Room-level & Room-type profitability report:
 * Separates Direct Costs from Allocated Costs, computes Occupancy %, ADR, and RevPAR.
 */
export async function getRoomProfitability(
  tx: Prisma.TransactionClient,
  params: { startDate: Date; endDate: Date; periodId?: number }
) {
  const days = Math.max(1, Math.ceil((params.endDate.getTime() - params.startDate.getTime()) / 86400000));
  const rooms = await tx.rooms.findMany({ include: { room_types: true } });

  const stays = await tx.stays.findMany({
    where: {
      actual_check_in: { lte: params.endDate },
      OR: [{ actual_check_out: null }, { actual_check_out: { gte: params.startDate } }],
    },
    include: { reservation_rooms: true },
  });

  const directCosts = await tx.room_direct_costs.findMany({
    where: { cost_date: { gte: params.startDate, lte: params.endDate } },
  });
  const hkTasks = await tx.housekeeping_tasks.findMany({
    where: {
      completed_at: { gte: params.startDate, lte: params.endDate },
      labor_cost: { not: null },
    },
  });
  const allocatedCosts = params.periodId
    ? await tx.room_allocated_costs.findMany({ where: { period_id: params.periodId } })
    : [];

  return rooms.map((rm) => {
    const roomStays = stays.filter((s) => s.reservation_rooms.room_id === rm.room_id);
    let occupiedNights = 0;
    let roomRevenue = 0;
    for (const s of roomStays) {
      const start = new Date(Math.max(s.actual_check_in.getTime(), params.startDate.getTime()));
      const end = new Date(Math.min((s.actual_check_out ?? params.endDate).getTime(), params.endDate.getTime()));
      const n = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));
      occupiedNights += n;
      roomRevenue += n * new Prisma.Decimal(s.reservation_rooms.rate_per_night).toNumber();
    }

    const direct =
      directCosts
        .filter((d) => d.room_id === rm.room_id)
        .reduce((sum, d) => sum + new Prisma.Decimal(d.amount).toNumber(), 0) +
      hkTasks
        .filter((h) => h.room_id === rm.room_id)
        .reduce((sum, h) => sum + new Prisma.Decimal(h.labor_cost ?? 0).toNumber(), 0);

    const allocated = allocatedCosts
      .filter((a) => a.room_id === rm.room_id)
      .reduce((sum, a) => sum + new Prisma.Decimal(a.allocated_amount).toNumber(), 0);

    const directMargin = roomRevenue - direct;
    const netProfit = directMargin - allocated;

    return {
      roomId: rm.room_id,
      roomNumber: rm.room_number,
      roomType: rm.room_types.name,
      availableRoomNights: days,
      occupiedNights,
      occupancyPct: (occupiedNights / days) * 100,
      roomRevenue,
      adr: occupiedNights > 0 ? roomRevenue / occupiedNights : 0,
      revPar: roomRevenue / days,
      directCosts: direct,
      directContributionMargin: directMargin,
      allocatedOverhead: allocated,
      netRoomProfit: netProfit,
    };
  });
}
