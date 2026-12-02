"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatPKR } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";

type ReportsData = Awaited<
  ReturnType<
    typeof import("@/app/actions/finance").getDetailedReportsWorkspaceAction
  >
>;

export default function ReportsClient({
  initialData,
  userRole,
  filters,
}: {
  initialData: ReportsData;
  userRole: string;
  filters: {
    startDate: string;
    endDate: string;
    periodId?: number;
    accountCode: string;
  };
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "pnl" | "bs" | "tb" | "cash" | "rooms" | "departments"
  >("rooms");

  const [startDate, setStartDate] = useState(filters.startDate);
  const [endDate, setEndDate] = useState(filters.endDate);
  const [periodId, setPeriodId] = useState<string>(
    filters.periodId ? String(filters.periodId) : ""
  );
  const [accountCode, setAccountCode] = useState(filters.accountCode);
  const [roomTypeFilter, setRoomTypeFilter] = useState("all");

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    if (periodId) qs.set("periodId", periodId);
    if (accountCode) qs.set("accountCode", accountCode);
    router.push(`/staff/dashboard/reports?${qs.toString()}`);
  };

  const handlePeriodSelect = (val: string) => {
    setPeriodId(val);
    const p = initialData.periods.find((x) => String(x.period_id) === val);
    if (p) {
      setStartDate(p.start_date);
      setEndDate(p.end_date);
    }
  };

  // Room Profitability Aggregates
  const roomTypesList = useMemo(
    () => [
      "all",
      ...Array.from(new Set(initialData.roomProfitability.map((r) => r.roomType))),
    ],
    [initialData.roomProfitability]
  );

  const filteredRooms = useMemo(
    () =>
      roomTypeFilter === "all"
        ? initialData.roomProfitability
        : initialData.roomProfitability.filter(
            (r) => r.roomType === roomTypeFilter
          ),
    [initialData.roomProfitability, roomTypeFilter]
  );

  const roomTypeSummary = useMemo(() => {
    const byType = new Map<
      string,
      {
        roomType: string;
        rooms: number;
        occupiedNights: number;
        availableNights: number;
        revenue: number;
        directCosts: number;
        allocatedOverhead: number;
        netProfit: number;
      }
    >();
    for (const r of initialData.roomProfitability) {
      const prev = byType.get(r.roomType) ?? {
        roomType: r.roomType,
        rooms: 0,
        occupiedNights: 0,
        availableNights: 0,
        revenue: 0,
        directCosts: 0,
        allocatedOverhead: 0,
        netProfit: 0,
      };
      prev.rooms += 1;
      prev.occupiedNights += r.occupiedNights;
      prev.availableNights += r.availableRoomNights;
      prev.revenue += r.roomRevenue;
      prev.directCosts += r.directCosts;
      prev.allocatedOverhead += r.allocatedOverhead;
      prev.netProfit += r.netRoomProfit;
      byType.set(r.roomType, prev);
    }
    return Array.from(byType.values());
  }, [initialData.roomProfitability]);

  const totalRoomRevenue = initialData.roomProfitability.reduce(
    (s, r) => s + r.roomRevenue,
    0
  );
  const totalAvailNights = initialData.roomProfitability.reduce(
    (s, r) => s + r.availableRoomNights,
    0
  );
  const portfolioRevPar =
    totalAvailNights > 0 ? totalRoomRevenue / totalAvailNights : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A7B4F] font-medium">
            Phase 21E Financial Statements &amp; Profitability · {userRole}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Financial Reports &amp; Room Profitability Analytics
          </h2>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <BrandButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
          >
            Print Statement
          </BrandButton>
        </div>
      </div>

      {/* Filter Bar */}
      <BrandSurface tone="stone" className="p-4 print:hidden">
        <form
          onSubmit={applyFilters}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
        >
          <div>
            <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
              Accounting Period
            </label>
            <select
              value={periodId}
              onChange={(e) => handlePeriodSelect(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
            >
              <option value="">Custom Date Range</option>
              {initialData.periods.map((p) => (
                <option key={p.period_id} value={p.period_id}>
                  {p.name} ({p.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
            />
          </div>
          <div>
            <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
              GL Account Filter
            </label>
            <select
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
              className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
            >
              <option value="">All Accounts</option>
              {initialData.accounts.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
          </div>
          <BrandButton type="submit" variant="primary" size="sm">
            Apply Filters
          </BrandButton>
        </form>
      </BrandSurface>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y lg:divide-y-0 lg:divide-x divide-[#D6CEC0] ah-tabular">
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Total Revenue
          </p>
          <p className="font-serif text-xl text-[#3F5E4D] mt-1">
            {formatPKR(initialData.pnl.totalRevenue)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Total Expenses
          </p>
          <p className="font-serif text-xl text-[#8C3B2B] mt-1">
            {formatPKR(initialData.pnl.totalExpenses)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Net Income
          </p>
          <p className="font-serif text-xl text-[#14213D] mt-1">
            {formatPKR(initialData.pnl.netIncome)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Total Assets
          </p>
          <p className="font-serif text-xl text-[#1E1D1B] mt-1">
            {formatPKR(initialData.balanceSheet.totalAssets)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Net Cash Movement
          </p>
          <p className="font-serif text-xl text-[#9A7B4F] mt-1">
            {formatPKR(initialData.cashFlow.netCashFlow)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
            Portfolio RevPAR
          </p>
          <p className="font-serif text-xl text-[#1E1D1B] mt-1">
            {formatPKR(portfolioRevPar)}
          </p>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {(
          [
            ["rooms", "Room Profitability"],
            ["pnl", "Profit & Loss"],
            ["bs", "Balance Sheet"],
            ["tb", "Trial Balance & GL"],
            ["cash", "Cash Flow & Aging"],
            ["departments", "Departmental Analytics"],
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

      {/* TAB 1: ROOM PROFITABILITY & COST ALLOCATION */}
      {activeTab === "rooms" && (
        <div className="space-y-6">
          <BrandAlert
            tone={filters.periodId ? "info" : "warning"}
            title="Cost Allocation Methodology"
          >
            Direct room costs combine recorded <code>room_direct_costs</code> and
            completed <code>housekeeping_tasks</code> labor costs. Allocated
            shared overhead is read from <code>room_allocated_costs</code> for the
            selected Accounting Period
            {!filters.periodId &&
              " (no Accounting Period selected — allocated overhead shows PKR 0 until a period is selected)"}
            . Active rules:{" "}
            {initialData.allocationRules.length === 0
              ? "None configured"
              : initialData.allocationRules
                  .map((r) => `${r.name} (${r.basis})`)
                  .join(", ")}
            .
          </BrandAlert>

          {/* Room-Type Rollup */}
          <BrandSurface tone="ivory" className="p-5 space-y-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Profitability by Room Type
            </h3>
            <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
              <table className="w-full text-left text-xs ah-tabular">
                <thead className="bg-[#EFEAE0] text-[10px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Room Type</th>
                    <th className="py-2.5 px-4 text-right font-medium">Rooms</th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      Occ Nights
                    </th>
                    <th className="py-2.5 px-4 text-right font-medium">Occ %</th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      Room Revenue
                    </th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      Direct Costs
                    </th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      Allocated Overhead
                    </th>
                    <th className="py-2.5 px-4 text-right font-medium">
                      Net Profit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                  {roomTypeSummary.map((rt) => (
                    <tr key={rt.roomType}>
                      <td className="py-2.5 px-4 font-medium text-[#1E1D1B]">
                        {rt.roomType}
                      </td>
                      <td className="py-2.5 px-4 text-right">{rt.rooms}</td>
                      <td className="py-2.5 px-4 text-right">
                        {rt.occupiedNights}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {rt.availableNights > 0
                          ? ((rt.occupiedNights / rt.availableNights) * 100).toFixed(1)
                          : "0.0"}
                        %
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#3F5E4D]">
                        {formatPKR(rt.revenue)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#8C3B2B]">
                        {formatPKR(rt.directCosts)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#5C574F]">
                        {formatPKR(rt.allocatedOverhead)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-[#14213D]">
                        {formatPKR(rt.netProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrandSurface>

          {/* Individual Room Performance */}
          <BrandSurface tone="ivory" className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-serif text-xl text-[#1E1D1B]">
                Room-Level Contribution Ledger
              </h3>
              <select
                value={roomTypeFilter}
                onChange={(e) => setRoomTypeFilter(e.target.value)}
                className="px-3 py-1.5 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs"
              >
                {roomTypesList.map((t) => (
                  <option key={t} value={t}>
                    {t === "all" ? "All Room Types" : t}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
              <table className="w-full text-left text-xs ah-tabular">
                <thead className="bg-[#EFEAE0] text-[10px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Room</th>
                    <th className="py-2.5 px-3 font-medium">Type</th>
                    <th className="py-2.5 px-3 text-right font-medium">Occ %</th>
                    <th className="py-2.5 px-3 text-right font-medium">ADR</th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      RevPAR
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Revenue
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Direct Cost
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Direct Margin
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Allocated
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium">
                      Net Profit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                  {filteredRooms.map((r) => (
                    <tr key={r.roomId} className="hover:bg-[#EFEAE0]/60">
                      <td className="py-2.5 px-3 font-medium text-[#14213D]">
                        {r.roomNumber}
                      </td>
                      <td className="py-2.5 px-3 text-[#5C574F]">
                        {r.roomType}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {r.occupancyPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatPKR(r.adr)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatPKR(r.revPar)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#3F5E4D]">
                        {formatPKR(r.roomRevenue)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#8C3B2B]">
                        {formatPKR(r.directCosts)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatPKR(r.directContributionMargin)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#5C574F]">
                        {formatPKR(r.allocatedOverhead)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#14213D]">
                        {formatPKR(r.netRoomProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrandSurface>
        </div>
      )}

      {/* TAB 2: PROFIT & LOSS */}
      {activeTab === "pnl" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BrandSurface tone="ivory" className="p-6 space-y-4">
            <h3 className="font-serif text-xl text-[#1E1D1B] border-b border-[#D6CEC0] pb-2">
              Operating Revenue
            </h3>
            {initialData.pnl.revenueBreakdown.length === 0 ? (
              <BrandEmptyState title="No Posted Revenue" />
            ) : (
              <div className="space-y-2 text-xs ah-tabular">
                {initialData.pnl.revenueBreakdown.map((r) => (
                  <div
                    key={r.code}
                    className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60"
                  >
                    <span className="text-[#1E1D1B]">
                      {r.code} — {r.name}
                    </span>
                    <span className="font-medium text-[#3F5E4D]">
                      {formatPKR(r.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-medium text-sm text-[#1E1D1B]">
                  <span>Total Revenue</span>
                  <span>{formatPKR(initialData.pnl.totalRevenue)}</span>
                </div>
              </div>
            )}
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 space-y-4">
            <h3 className="font-serif text-xl text-[#1E1D1B] border-b border-[#D6CEC0] pb-2">
              COGS &amp; Operating Expenses
            </h3>
            {initialData.pnl.expenseBreakdown.length === 0 ? (
              <BrandEmptyState title="No Posted Expenses" />
            ) : (
              <div className="space-y-2 text-xs ah-tabular">
                {initialData.pnl.expenseBreakdown.map((e) => (
                  <div
                    key={e.code}
                    className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60"
                  >
                    <span className="text-[#1E1D1B]">
                      {e.code} — {e.name}
                    </span>
                    <span className="font-medium text-[#8C3B2B]">
                      {formatPKR(e.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-medium text-sm text-[#1E1D1B]">
                  <span>Total Expenses</span>
                  <span>{formatPKR(initialData.pnl.totalExpenses)}</span>
                </div>
              </div>
            )}
          </BrandSurface>
        </div>
      )}

      {/* TAB 3: BALANCE SHEET */}
      {activeTab === "bs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BrandSurface tone="ivory" className="p-6 space-y-3 text-xs ah-tabular">
            <h3 className="font-serif text-xl text-[#1E1D1B] border-b border-[#D6CEC0] pb-2">
              Assets (As of {filters.endDate})
            </h3>
            {initialData.balanceSheet.assets.map((a) => (
              <div
                key={a.code}
                className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60"
              >
                <span>
                  {a.code} — {a.name}
                </span>
                <span className="font-medium">{formatPKR(a.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 text-sm font-medium text-[#14213D]">
              <span>Total Assets</span>
              <span>{formatPKR(initialData.balanceSheet.totalAssets)}</span>
            </div>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-6 space-y-3 text-xs ah-tabular">
            <h3 className="font-serif text-xl text-[#1E1D1B] border-b border-[#D6CEC0] pb-2">
              Liabilities &amp; Equity (As of {filters.endDate})
            </h3>
            {initialData.balanceSheet.liabilities.map((l) => (
              <div
                key={l.code}
                className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60"
              >
                <span>
                  {l.code} — {l.name}
                </span>
                <span className="font-medium">{formatPKR(l.balance)}</span>
              </div>
            ))}
            {initialData.balanceSheet.equity.map((eq) => (
              <div
                key={eq.code}
                className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60"
              >
                <span>
                  {eq.code} — {eq.name}
                </span>
                <span className="font-medium">{formatPKR(eq.balance)}</span>
              </div>
            ))}
            <div className="flex justify-between py-1.5 border-b border-[#D6CEC0]/60 text-[#9A7B4F]">
              <span>Current Period Earnings</span>
              <span className="font-medium">
                {formatPKR(initialData.balanceSheet.currentEarnings)}
              </span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-medium text-[#14213D]">
              <span>Total Liabilities &amp; Equity</span>
              <span>
                {formatPKR(initialData.balanceSheet.totalLiabilitiesAndEquity)}
              </span>
            </div>
          </BrandSurface>
        </div>
      )}

      {/* TAB 4: TRIAL BALANCE & GENERAL LEDGER */}
      {activeTab === "tb" && (
        <div className="space-y-6">
          <BrandSurface tone="ivory" className="p-5 space-y-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Trial Balance ({filters.startDate} → {filters.endDate})
            </h3>
            <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
              <table className="w-full text-left text-xs ah-tabular">
                <thead className="bg-[#EFEAE0] text-[10px] uppercase text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4 text-right">Period Debit</th>
                    <th className="py-2.5 px-4 text-right">Period Credit</th>
                    <th className="py-2.5 px-4 text-right">Net (Dr - Cr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                  {initialData.trialBalance.map((t) => (
                    <tr key={t.code}>
                      <td className="py-2.5 px-4 font-medium text-[#14213D]">
                        {t.code}
                      </td>
                      <td className="py-2.5 px-4">{t.name}</td>
                      <td className="py-2.5 px-4 capitalize text-[#5C574F]">
                        {t.accountType}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {formatPKR(t.debit)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {formatPKR(t.credit)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium">
                        {formatPKR(t.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrandSurface>

          <BrandSurface tone="ivory" className="p-5 space-y-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              General Ledger Lines (Latest 200)
            </h3>
            <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
              <table className="w-full text-left text-xs ah-tabular">
                <thead className="bg-[#EFEAE0] text-[10px] uppercase text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Entry #</th>
                    <th className="py-2.5 px-3">Account</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Debit</th>
                    <th className="py-2.5 px-3 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                  {initialData.glLines.map((l) => (
                    <tr key={l.line_id}>
                      <td className="py-2 px-3 text-[#5C574F]">
                        {l.entry_date}
                      </td>
                      <td className="py-2 px-3 text-[#14213D]">
                        {l.entry_number}
                      </td>
                      <td className="py-2 px-3">
                        {l.account_code} — {l.account_name}
                      </td>
                      <td className="py-2 px-3 text-[#5C574F]">
                        {l.description}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {l.debit > 0 ? formatPKR(l.debit) : "—"}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {l.credit > 0 ? formatPKR(l.credit) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrandSurface>
        </div>
      )}

      {/* TAB 5: CASH FLOW & AR/AP AGING */}
      {activeTab === "cash" && (
        <div className="space-y-6">
          <BrandAlert tone="info" title="Cash Flow Scope Note">
            <code>getCashFlowSummary</code> computes net cash inflows and outflows
            directly from posted journal lines on Cash &amp; Bank accounts (
            <code>1010</code>, <code>1020</code>). Operating / Investing /
            Financing sub-classifications and separate opening/closing rollforwards
            are not independently tagged in the current backend schema.
          </BrandAlert>

          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y sm:divide-y-0 sm:divide-x divide-[#D6CEC0] ah-tabular">
            <div className="p-5">
              <p className="text-[11px] uppercase text-[#3F5E4D]">
                Cash Inflows (1010 / 1020)
              </p>
              <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
                {formatPKR(initialData.cashFlow.inflows)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] uppercase text-[#8C3B2B]">
                Cash Outflows (1010 / 1020)
              </p>
              <p className="font-serif text-2xl text-[#1E1D1B] mt-1">
                {formatPKR(initialData.cashFlow.outflows)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[11px] uppercase text-[#14213D]">
                Net Cash Movement
              </p>
              <p className="font-serif text-2xl text-[#14213D] mt-1">
                {formatPKR(initialData.cashFlow.netCashFlow)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs ah-tabular">
            <BrandSurface tone="ivory" className="p-5 space-y-3">
              <h3 className="font-serif text-xl text-[#1E1D1B]">
                Accounts Receivable Aging (Aggregate)
              </h3>
              {(
                [
                  ["Current", initialData.arAging.current],
                  ["1–30 Days Overdue", initialData.arAging.days1_30],
                  ["31–60 Days Overdue", initialData.arAging.days31_60],
                  ["61–90 Days Overdue", initialData.arAging.days61_90],
                  ["Over 90 Days", initialData.arAging.over90],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="flex justify-between py-2 border-b border-[#D6CEC0]/60"
                >
                  <span>{label}</span>
                  <span className="font-medium">{formatPKR(val)}</span>
                </div>
              ))}
            </BrandSurface>

            <BrandSurface tone="ivory" className="p-5 space-y-3">
              <h3 className="font-serif text-xl text-[#1E1D1B]">
                Accounts Payable Aging
              </h3>
              {(
                [
                  ["Current", initialData.apAging.buckets.current],
                  ["1–30 Days Overdue", initialData.apAging.buckets.days1_30],
                  ["31–60 Days Overdue", initialData.apAging.buckets.days31_60],
                  ["61–90 Days Overdue", initialData.apAging.buckets.days61_90],
                  ["Over 90 Days", initialData.apAging.buckets.over90],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="flex justify-between py-2 border-b border-[#D6CEC0]/60"
                >
                  <span>{label}</span>
                  <span className="font-medium">{formatPKR(val)}</span>
                </div>
              ))}
            </BrandSurface>
          </div>
        </div>
      )}

      {/* TAB 6: DEPARTMENTAL ANALYTICS */}
      {activeTab === "departments" && (
        <div className="space-y-6">
          <BrandSurface tone="ivory" className="p-5 space-y-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Dining &amp; Food Court Outlet Performance (Operational Orders)
            </h3>
            {initialData.diningOutletSummary.length === 0 ? (
              <BrandEmptyState
                title="No Dining Orders in Period"
                description="Completed or billed dining orders in the selected date range will appear here."
              />
            ) : (
              <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
                <table className="w-full text-left text-xs ah-tabular">
                  <thead className="bg-[#EFEAE0] text-[10px] uppercase text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-2.5 px-4">Outlet / Counter</th>
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4 text-right">Orders</th>
                      <th className="py-2.5 px-4 text-right">
                        Gross Order Value
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                    {initialData.diningOutletSummary.map((d) => (
                      <tr key={d.outletName}>
                        <td className="py-2.5 px-4 font-medium text-[#1E1D1B]">
                          {d.outletName}
                        </td>
                        <td className="py-2.5 px-4 capitalize text-[#5C574F]">
                          {d.outletType.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {d.orderCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium text-[#3F5E4D]">
                          {formatPKR(d.netRevenue)}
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
    </div>
  );
}
