"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  postManualJournalAction,
  reverseJournalEntryAction,
  closeAccountingPeriodAction,
  lockAccountingPeriodAction,
  recordVendorBillAction,
  payVendorBillsAction,
  importBankStatementAction,
  matchBankLineAction,
  finalizeReconciliationAction,
} from "@/app/actions/finance";
import { formatPKR } from "@/lib/brand";
import {
  BrandAlert,
  BrandBadge,
  BrandButton,
  BrandEmptyState,
  BrandSurface,
} from "@/components/ui/BrandPrimitives";
import type { payments_method, vendor_bill_type } from "@prisma/client";

type AccountingData = Awaited<
  ReturnType<
    typeof import("@/app/actions/finance").getAccountingWorkspaceDataAction
  >
>;

export default function AccountingClient({
  initialData,
  userRole,
}: {
  initialData: AccountingData;
  userRole: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const roleLower = userRole.toLowerCase();
  const canManagePeriods = roleLower === "admin" || roleLower === "accountant";

  const [activeTab, setActiveTab] = useState<
    "overview" | "coa" | "gl" | "ap" | "banking"
  >("overview");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // COA Filters
  const [coaSearch, setCoaSearch] = useState("");
  const [coaType, setCoaType] = useState("all");

  // Manual Journal Form
  const [showNewJe, setShowNewJe] = useState(false);
  const [jeDate, setJeDate] = useState(new Date().toISOString().split("T")[0]);
  const [jeDesc, setJeDesc] = useState("");
  const [jeLines, setJeLines] = useState<
    Array<{
      accountCode: string;
      debit: string;
      credit: string;
      description: string;
    }>
  >([
    { accountCode: "1010", debit: "1000", credit: "0", description: "" },
    { accountCode: "4000", debit: "0", credit: "1000", description: "" },
  ]);

  // Reverse JE Dialog
  const [reverseJeId, setReverseJeId] = useState<number | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  // Vendor Bill Form
  const [showNewBill, setShowNewBill] = useState(false);
  const [billSupplierId, setBillSupplierId] = useState<number>(
    initialData.suppliers[0]?.supplier_id ?? 0
  );
  const [billNumber, setBillNumber] = useState("");
  const [billType, setBillType] = useState<vendor_bill_type>("invoice");
  const [billDate, setBillDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0]
  );
  const [billAccountCode, setBillAccountCode] = useState("5000");
  const [billLineDesc, setBillLineDesc] = useState("");
  const [billQty, setBillQty] = useState("1");
  const [billUnitCost, setBillUnitCost] = useState("1000");

  // Pay Bill Modal
  const [payBillId, setPayBillId] = useState<number | null>(null);
  const [payMethod, setPayMethod] = useState<payments_method>("bank_transfer");
  const [payAmount, setPayAmount] = useState("");
  const [payRef, setPayRef] = useState("");

  // Bank Statement Import Form
  const [showImportBank, setShowImportBank] = useState(false);
  const [bankAccId, setBankAccId] = useState<number>(
    initialData.bankAccounts[0]?.bank_account_id ?? 0
  );
  const [stmtDate, setStmtDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [openBal, setOpenBal] = useState("0");
  const [closeBal, setCloseBal] = useState("0");
  const [csvContent, setCsvContent] = useState(
    `${new Date().toISOString().split("T")[0]},Deposit,REF-001,5000`
  );

  // Match Line Modal
  const [matchLineId, setMatchLineId] = useState<number | null>(null);
  const [matchStatus, setMatchStatus] = useState<
    "matched" | "partially_matched" | "adjusted"
  >("matched");
  const [adjAccCode, setAdjAccCode] = useState("5030");

  const totalPendingAp = useMemo(
    () =>
      initialData.vendorBills
        .filter((b) => b.outstanding > 0 && b.status !== "void")
        .reduce((s, b) => s + b.outstanding, 0),
    [initialData.vendorBills]
  );

  const unmatchedBankLinesCount = useMemo(
    () =>
      initialData.bankStatements.reduce(
        (s, st) =>
          s + st.lines.filter((l) => l.match_status === "unmatched").length,
        0
      ),
    [initialData.bankStatements]
  );

  const filteredAccounts = useMemo(() => {
    const q = coaSearch.toLowerCase();
    return initialData.accounts.filter((a) => {
      if (coaType !== "all" && a.account_type !== coaType) return false;
      if (
        q &&
        !a.code.toLowerCase().includes(q) &&
        !a.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [initialData.accounts, coaSearch, coaType]);

  const handlePostManualJe = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        await postManualJournalAction({
          entryDate: jeDate,
          description: jeDesc,
          lines: jeLines.map((l) => ({
            accountCode: l.accountCode,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
            description: l.description || undefined,
          })),
        });
        setShowNewJe(false);
        setJeDesc("");
        setFeedback({
          type: "success",
          text: "Manual journal entry posted to General Ledger.",
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to post journal entry.",
        });
      }
    });
  };

  const handleReverseJe = () => {
    if (!reverseJeId || !reverseReason.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await reverseJournalEntryAction(reverseJeId, reverseReason.trim());
        setReverseJeId(null);
        setReverseReason("");
        setFeedback({
          type: "success",
          text: `Journal Entry #${reverseJeId} reversed with offsetting entry.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Journal reversal failed.",
        });
      }
    });
  };

  const handlePeriodAction = (periodId: number, action: "close" | "lock") => {
    setFeedback(null);
    startTransition(async () => {
      try {
        if (action === "close") await closeAccountingPeriodAction(periodId);
        else await lockAccountingPeriodAction(periodId);
        setFeedback({
          type: "success",
          text: `Accounting period #${periodId} ${
            action === "close" ? "closed" : "locked"
          }.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Period status update failed.",
        });
      }
    });
  };

  const handleRecordBill = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        await recordVendorBillAction({
          supplierId: billSupplierId,
          billNumber: billNumber.trim(),
          billType,
          billDate,
          dueDate,
          idempotencyKey: `VB-${billSupplierId}-${billNumber.trim()}-${Date.now()}`,
          lines: [
            {
              accountCode: billAccountCode,
              description: billLineDesc.trim() || `Vendor Bill ${billNumber}`,
              quantity: Number(billQty),
              unitCost: Number(billUnitCost),
            },
          ],
        });
        setShowNewBill(false);
        setBillNumber("");
        setBillLineDesc("");
        setFeedback({
          type: "success",
          text: "Vendor bill recorded and posted to AP / General Ledger.",
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to record vendor bill.",
        });
      }
    });
  };

  const handlePayBill = (e: React.FormEvent) => {
    e.preventDefault();
    const bill = initialData.vendorBills.find((b) => b.bill_id === payBillId);
    if (!bill) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await payVendorBillsAction({
          supplierId: bill.supplier_id,
          paymentDate: new Date().toISOString().split("T")[0],
          method: payMethod,
          referenceNo: payRef.trim() || undefined,
          idempotencyKey: `VP-${bill.bill_id}-${Date.now()}`,
          allocations: [
            {
              billId: bill.bill_id,
              amount: Number(payAmount || bill.outstanding),
            },
          ],
        });
        setPayBillId(null);
        setPayRef("");
        setFeedback({
          type: "success",
          text: `Payment allocated to Bill ${bill.bill_number} and posted to GL.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Vendor payment failed.",
        });
      }
    });
  };

  const handleImportStatement = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        await importBankStatementAction({
          bankAccountId: bankAccId,
          statementDate: stmtDate,
          openingBalance: Number(openBal),
          closingBalance: Number(closeBal),
          csvContent,
        });
        setShowImportBank(false);
        setFeedback({
          type: "success",
          text: "Bank statement CSV imported for reconciliation.",
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Bank statement import failed.",
        });
      }
    });
  };

  const handleMatchLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchLineId) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        await matchBankLineAction({
          lineId: matchLineId,
          matchStatus,
          adjustmentAccountCode:
            matchStatus === "adjusted" ? adjAccCode : undefined,
        });
        setMatchLineId(null);
        setFeedback({
          type: "success",
          text: `Statement line #${matchLineId} marked ${matchStatus}.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Statement line match failed.",
        });
      }
    });
  };

  const handleFinalizeRec = (statementId: number) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await finalizeReconciliationAction(statementId);
        setFeedback({
          type: "success",
          text: `Bank Statement #${statementId} reconciliation finalized.`,
        });
        router.refresh();
      } catch (err: unknown) {
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to finalize reconciliation.",
        });
      }
    });
  };

  const payBill = initialData.vendorBills.find((b) => b.bill_id === payBillId);

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D6CEC0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A7B4F] font-medium">
            Phases 21B &amp; 21E Financial Operations · {userRole}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#1E1D1B]">
            Accounting GL, Accounts Payable &amp; Bank Reconciliation
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["overview", "Overview & Periods"],
              ["coa", `Chart of Accounts (${initialData.accounts.length})`],
              ["gl", `General Ledger (${initialData.journalEntries.length})`],
              ["ap", `Accounts Payable (${initialData.vendorBills.length})`],
              ["banking", `Bank Rec (${initialData.bankStatements.length})`],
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
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y lg:divide-y-0 lg:divide-x divide-[#D6CEC0] ah-tabular">
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F]">
            MTD Revenue
          </p>
          <p className="font-serif text-xl text-[#3F5E4D] mt-1">
            {formatPKR(initialData.pnlSummary.totalRevenue)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F]">
            MTD Expenses
          </p>
          <p className="font-serif text-xl text-[#8C3B2B] mt-1">
            {formatPKR(initialData.pnlSummary.totalExpenses)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F]">
            MTD Net Income
          </p>
          <p className="font-serif text-xl text-[#14213D] mt-1">
            {formatPKR(initialData.pnlSummary.netIncome)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#9A7B4F]">
            Pending AP Liabilities
          </p>
          <p className="font-serif text-xl text-[#1E1D1B] mt-1">
            {formatPKR(totalPendingAp)}
          </p>
        </div>
        <div className="p-4 col-span-2 lg:col-span-1">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#5C574F]">
            Unmatched Bank Lines
          </p>
          <p className="font-serif text-xl text-[#9A6B2F] mt-1">
            {unmatchedBankLinesCount}
          </p>
        </div>
      </div>

      {feedback && (
        <BrandAlert tone={feedback.type === "success" ? "success" : "error"}>
          {feedback.text}
        </BrandAlert>
      )}

      {/* TAB 1: OVERVIEW & ACCOUNTING PERIODS */}
      {activeTab === "overview" && (
        <BrandSurface tone="ivory" className="p-6 space-y-4">
          <h3 className="font-serif text-xl text-[#1E1D1B]">
            Accounting Periods &amp; Posting Controls
          </h3>
          {initialData.periods.length === 0 ? (
            <BrandEmptyState
              title="No Accounting Periods"
              description="Open accounting periods will appear here."
            />
          ) : (
            <div className="overflow-x-auto border border-[#D6CEC0] rounded-[4px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Period</th>
                    <th className="py-3 px-4 font-medium">Date Range</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    {canManagePeriods && (
                      <th className="py-3 px-4 text-right font-medium">
                        Period Governance
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] bg-[#F7F4EE]">
                  {initialData.periods.map((p) => (
                    <tr key={p.period_id}>
                      <td className="py-3 px-4 font-medium text-[#1E1D1B]">
                        {p.name}
                      </td>
                      <td className="py-3 px-4 text-[#5C574F] ah-tabular">
                        {p.start_date} → {p.end_date}
                      </td>
                      <td className="py-3 px-4">
                        <BrandBadge
                          status={
                            p.status === "open"
                              ? "available"
                              : p.status === "closed"
                              ? "cleaning"
                              : "maintenance"
                          }
                        >
                          {p.status}
                        </BrandBadge>
                      </td>
                      {canManagePeriods && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex gap-2">
                            {p.status === "open" && (
                              <BrandButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                loading={isPending}
                                onClick={() =>
                                  handlePeriodAction(p.period_id, "close")
                                }
                              >
                                Close Period
                              </BrandButton>
                            )}
                            {p.status === "closed" && (
                              <BrandButton
                                type="button"
                                variant="bronze"
                                size="sm"
                                loading={isPending}
                                onClick={() =>
                                  handlePeriodAction(p.period_id, "lock")
                                }
                              >
                                Lock Period
                              </BrandButton>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </BrandSurface>
      )}

      {/* TAB 2: CHART OF ACCOUNTS */}
      {activeTab === "coa" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Search account code or name..."
              value={coaSearch}
              onChange={(e) => setCoaSearch(e.target.value)}
              className="flex-1 px-3.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs text-[#1E1D1B]"
            />
            <select
              value={coaType}
              onChange={(e) => setCoaType(e.target.value)}
              className="px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-xs"
            >
              <option value="all">All Classifications</option>
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity</option>
              <option value="revenue">Revenue</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <BrandSurface tone="ivory" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Code</th>
                    <th className="py-3 px-4 font-medium">Account Name</th>
                    <th className="py-3 px-4 font-medium">Type</th>
                    <th className="py-3 px-4 text-right font-medium">
                      Total Debit
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Total Credit
                    </th>
                    <th className="py-3 px-4 text-right font-medium">
                      Net (Dr - Cr)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6CEC0] ah-tabular">
                  {filteredAccounts.map((a) => (
                    <tr key={a.account_id} className="hover:bg-[#EFEAE0]/60">
                      <td className="py-3 px-4 font-medium text-[#14213D]">
                        {a.code}
                      </td>
                      <td className="py-3 px-4 text-[#1E1D1B]">{a.name}</td>
                      <td className="py-3 px-4 capitalize text-[#5C574F]">
                        {a.account_type}
                      </td>
                      <td className="py-3 px-4 text-right text-[#1E1D1B]">
                        {formatPKR(a.debit)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#1E1D1B]">
                        {formatPKR(a.credit)}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#9A7B4F]">
                        {formatPKR(a.net_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrandSurface>
        </div>
      )}

      {/* TAB 3: GENERAL LEDGER & JOURNAL ENTRIES */}
      {activeTab === "gl" && (
        <div className="space-y-5">
          <div className="flex justify-between items-center">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Journal Entries &amp; Double-Entry Ledger
            </h3>
            <BrandButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowNewJe(!showNewJe)}
            >
              {showNewJe ? "Close Journal Form" : "+ Post Manual Journal"}
            </BrandButton>
          </div>

          {showNewJe && (
            <BrandSurface tone="stone" className="p-5">
              <form onSubmit={handlePostManualJe} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Entry Date
                    </label>
                    <input
                      type="date"
                      required
                      value={jeDate}
                      onChange={(e) => setJeDate(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Journal Description
                    </label>
                    <input
                      type="text"
                      required
                      value={jeDesc}
                      onChange={(e) => setJeDesc(e.target.value)}
                      placeholder="e.g. Month-end accrual adjustment"
                      className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    />
                  </div>
                </div>

                {jeLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
                  >
                    <div>
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Account
                      </label>
                      <select
                        value={line.accountCode}
                        onChange={(e) =>
                          setJeLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? { ...l, accountCode: e.target.value }
                                : l
                            )
                          )
                        }
                        className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                      >
                        {initialData.accounts.map((a) => (
                          <option key={a.code} value={a.code}>
                            {a.code} — {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Debit (PKR)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.debit}
                        onChange={(e) =>
                          setJeLines((prev) =>
                            prev.map((l, i) =>
                              i === idx ? { ...l, debit: e.target.value } : l
                            )
                          )
                        }
                        className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                        Credit (PKR)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.credit}
                        onChange={(e) =>
                          setJeLines((prev) =>
                            prev.map((l, i) =>
                              i === idx ? { ...l, credit: e.target.value } : l
                            )
                          )
                        }
                        className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Line memo..."
                      value={line.description}
                      onChange={(e) =>
                        setJeLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? { ...l, description: e.target.value }
                              : l
                          )
                        )
                      }
                      className="px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    />
                  </div>
                ))}

                <div className="flex justify-between pt-2">
                  <BrandButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setJeLines((prev) => [
                        ...prev,
                        {
                          accountCode: "1010",
                          debit: "0",
                          credit: "0",
                          description: "",
                        },
                      ])
                    }
                  >
                    + Add Line
                  </BrandButton>
                  <BrandButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={isPending}
                  >
                    Post Balanced Entry
                  </BrandButton>
                </div>
              </form>
            </BrandSurface>
          )}

          <div className="space-y-3">
            {initialData.journalEntries.map((je) => (
              <BrandSurface
                key={je.entry_id}
                tone="ivory"
                className="p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEC0] pb-2">
                  <div>
                    <span className="font-medium text-[#14213D] ah-tabular mr-3">
                      {je.entry_number}
                    </span>
                    <span className="text-[#5C574F] ah-tabular mr-3">
                      {je.entry_date}
                    </span>
                    <span className="text-[#1E1D1B] font-medium">
                      {je.description}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BrandBadge
                      status={
                        je.status === "posted"
                          ? "available"
                          : je.status === "reversed"
                          ? "maintenance"
                          : "neutral"
                      }
                    >
                      {je.status}
                    </BrandBadge>
                    {je.status === "posted" && (
                      <BrandButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setReverseJeId(je.entry_id);
                          setReverseReason("");
                        }}
                      >
                        Reverse
                      </BrandButton>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] ah-tabular">
                    <thead>
                      <tr className="text-[#5C574F]">
                        <th className="py-1">Account</th>
                        <th className="py-1">Memo</th>
                        <th className="py-1 text-right">Debit</th>
                        <th className="py-1 text-right">Credit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D6CEC0]/50">
                      {je.lines.map((l) => (
                        <tr key={l.line_id}>
                          <td className="py-1 text-[#1E1D1B]">
                            {l.account_code} — {l.account_name}
                          </td>
                          <td className="py-1 text-[#5C574F]">
                            {l.description || "—"}
                          </td>
                          <td className="py-1 text-right text-[#1E1D1B]">
                            {l.debit > 0 ? formatPKR(l.debit) : "—"}
                          </td>
                          <td className="py-1 text-right text-[#1E1D1B]">
                            {l.credit > 0 ? formatPKR(l.credit) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </BrandSurface>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ACCOUNTS PAYABLE */}
      {activeTab === "ap" && (
        <div className="space-y-6">
          {/* AP Aging Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-5 border border-[#D6CEC0] rounded-[4px] bg-[#EFEAE0] divide-y sm:divide-y-0 sm:divide-x divide-[#D6CEC0] ah-tabular text-xs">
            {(
              [
                ["Current", initialData.apAging.buckets.current],
                ["1–30 Days", initialData.apAging.buckets.days1_30],
                ["31–60 Days", initialData.apAging.buckets.days31_60],
                ["61–90 Days", initialData.apAging.buckets.days61_90],
                ["Over 90 Days", initialData.apAging.buckets.over90],
              ] as const
            ).map(([label, val]) => (
              <div key={label} className="p-4">
                <p className="text-[10px] uppercase tracking-[0.1em] text-[#5C574F]">
                  AP Aging · {label}
                </p>
                <p className="font-serif text-lg text-[#1E1D1B] mt-1">
                  {formatPKR(val)}
                </p>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Vendor Bills &amp; Credit Notes
            </h3>
            <BrandButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowNewBill(!showNewBill)}
            >
              {showNewBill ? "Close Bill Form" : "+ Record Vendor Bill"}
            </BrandButton>
          </div>

          {showNewBill && (
            <BrandSurface tone="stone" className="p-5">
              <form
                onSubmit={handleRecordBill}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end"
              >
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Supplier
                  </label>
                  <select
                    value={billSupplierId}
                    onChange={(e) => setBillSupplierId(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    {initialData.suppliers.map((s) => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Bill #
                  </label>
                  <input
                    type="text"
                    required
                    value={billNumber}
                    onChange={(e) => setBillNumber(e.target.value)}
                    placeholder="INV-2026-001"
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Type
                  </label>
                  <select
                    value={billType}
                    onChange={(e) =>
                      setBillType(e.target.value as vendor_bill_type)
                    }
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    <option value="invoice">Invoice</option>
                    <option value="credit_note">Credit Note</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Expense / GRNI Account
                  </label>
                  <select
                    value={billAccountCode}
                    onChange={(e) => setBillAccountCode(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  >
                    {initialData.accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Bill Date
                  </label>
                  <input
                    type="date"
                    required
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    Amount (PKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={billUnitCost}
                    onChange={(e) => {
                      setBillQty("1");
                      setBillUnitCost(e.target.value);
                    }}
                    className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                  />
                </div>
                <BrandButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={isPending}
                >
                  Post Vendor Bill
                </BrandButton>
              </form>
            </BrandSurface>
          )}

          <BrandSurface tone="ivory" className="overflow-hidden">
            {initialData.vendorBills.length === 0 ? (
              <div className="p-6">
                <BrandEmptyState
                  title="No Vendor Bills"
                  description="Recorded supplier invoices and credit notes appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[11px] uppercase tracking-[0.1em] text-[#5C574F] border-b border-[#D6CEC0]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Bill #</th>
                      <th className="py-3 px-4 font-medium">Supplier</th>
                      <th className="py-3 px-4 font-medium">Dates</th>
                      <th className="py-3 px-4 font-medium">Total</th>
                      <th className="py-3 px-4 font-medium">Outstanding</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 text-right font-medium">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0] ah-tabular">
                    {initialData.vendorBills.map((b) => (
                      <tr key={b.bill_id} className="hover:bg-[#EFEAE0]/60">
                        <td className="py-3 px-4 font-medium text-[#14213D]">
                          {b.bill_number}
                        </td>
                        <td className="py-3 px-4 text-[#1E1D1B]">
                          {b.supplier_name}
                        </td>
                        <td className="py-3 px-4 text-[#5C574F]">
                          {b.bill_date} · Due {b.due_date}
                        </td>
                        <td className="py-3 px-4 text-[#1E1D1B]">
                          {formatPKR(b.total_amount)}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#8C3B2B]">
                          {formatPKR(b.outstanding)}
                        </td>
                        <td className="py-3 px-4">
                          <BrandBadge
                            status={
                              b.status === "paid"
                                ? "available"
                                : b.status === "void"
                                ? "maintenance"
                                : "cleaning"
                            }
                          >
                            {b.status.replace(/_/g, " ")}
                          </BrandBadge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {b.outstanding > 0 && b.status !== "void" && (
                            <BrandButton
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setPayBillId(b.bill_id);
                                setPayAmount(String(b.outstanding));
                              }}
                            >
                              Pay Bill
                            </BrandButton>
                          )}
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

      {/* TAB 5: BANK RECONCILIATION */}
      {activeTab === "banking" && (
        <div className="space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h3 className="font-serif text-xl text-[#1E1D1B]">
              Bank Accounts &amp; Statement Reconciliation
            </h3>
            <BrandButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowImportBank(!showImportBank)}
            >
              {showImportBank ? "Close Import" : "+ Import Statement (CSV)"}
            </BrandButton>
          </div>

          {showImportBank && (
            <BrandSurface tone="stone" className="p-5">
              <form
                onSubmit={handleImportStatement}
                className="space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Bank Account
                    </label>
                    <select
                      value={bankAccId}
                      onChange={(e) => setBankAccId(Number(e.target.value))}
                      className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    >
                      {initialData.bankAccounts.map((ba) => (
                        <option
                          key={ba.bank_account_id}
                          value={ba.bank_account_id}
                        >
                          {ba.name} ({ba.gl_code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Statement Date
                    </label>
                    <input
                      type="date"
                      required
                      value={stmtDate}
                      onChange={(e) => setStmtDate(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Opening (PKR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={openBal}
                      onChange={(e) => setOpenBal(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                      Closing (PKR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={closeBal}
                      onChange={(e) => setCloseBal(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] ah-tabular"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                    CSV Lines (YYYY-MM-DD,Description,Reference,Amount)
                  </label>
                  <textarea
                    rows={3}
                    value={csvContent}
                    onChange={(e) => setCsvContent(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] font-mono text-[11px]"
                  />
                </div>
                <BrandButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={isPending}
                >
                  Import Bank Statement
                </BrandButton>
              </form>
            </BrandSurface>
          )}

          {initialData.bankStatements.length === 0 ? (
            <BrandEmptyState
              title="No Imported Bank Statements"
              description="Import a CSV bank statement to match and reconcile bank transactions."
            />
          ) : (
            <div className="space-y-4">
              {initialData.bankStatements.map((bs) => (
                <BrandSurface
                  key={bs.statement_id}
                  tone="ivory"
                  className="p-5 space-y-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEC0] pb-3">
                    <div>
                      <span className="font-serif text-lg text-[#1E1D1B] mr-3">
                        {bs.bank_account_name}
                      </span>
                      <span className="text-[#5C574F] ah-tabular">
                        {bs.statement_date} · Open{" "}
                        {formatPKR(bs.opening_balance)} → Close{" "}
                        {formatPKR(bs.closing_balance)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <BrandBadge
                        status={
                          bs.status === "reconciled" ? "available" : "cleaning"
                        }
                      >
                        {bs.status}
                      </BrandBadge>
                      {bs.status !== "reconciled" && (
                        <BrandButton
                          type="button"
                          variant="bronze"
                          size="sm"
                          loading={isPending}
                          onClick={() => handleFinalizeRec(bs.statement_id)}
                        >
                          Finalize Reconciliation
                        </BrandButton>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs ah-tabular">
                      <thead className="text-[10px] uppercase text-[#5C574F] border-b border-[#D6CEC0]">
                        <tr>
                          <th className="py-2">Date</th>
                          <th className="py-2">Description</th>
                          <th className="py-2">Ref</th>
                          <th className="py-2 text-right">Amount</th>
                          <th className="py-2">Match Status</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6CEC0]/60">
                        {bs.lines.map((ln) => (
                          <tr key={ln.line_id}>
                            <td className="py-2 text-[#5C574F]">
                              {ln.line_date}
                            </td>
                            <td className="py-2 text-[#1E1D1B]">
                              {ln.description}
                            </td>
                            <td className="py-2 text-[#5C574F]">
                              {ln.reference_no || "—"}
                            </td>
                            <td className="py-2 text-right font-medium text-[#1E1D1B]">
                              {formatPKR(ln.amount)}
                            </td>
                            <td className="py-2">
                              <BrandBadge
                                status={
                                  ln.match_status === "matched"
                                    ? "available"
                                    : ln.match_status === "unmatched"
                                    ? "maintenance"
                                    : "cleaning"
                                }
                              >
                                {ln.match_status.replace(/_/g, " ")}
                              </BrandBadge>
                            </td>
                            <td className="py-2 text-right">
                              {ln.match_status === "unmatched" && (
                                <BrandButton
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setMatchLineId(ln.line_id)}
                                >
                                  Match
                                </BrandButton>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </BrandSurface>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reverse Journal Dialog */}
      {reverseJeId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reverse Journal Entry"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs">
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Reverse Journal Entry #{reverseJeId}
            </h4>
            <input
              type="text"
              placeholder="Audit reason for reversal (required)..."
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
            />
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setReverseJeId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="button"
                variant="bronze"
                size="sm"
                disabled={!reverseReason.trim()}
                loading={isPending}
                onClick={handleReverseJe}
              >
                Confirm Reversal
              </BrandButton>
            </div>
          </div>
        </div>
      )}

      {/* Pay Bill Modal */}
      {payBill && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pay Vendor Bill"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handlePayBill}
            className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs"
          >
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Pay Bill {payBill.bill_number}
            </h4>
            <p className="text-[#5C574F] ah-tabular">
              Supplier: {payBill.supplier_name} · Outstanding:{" "}
              {formatPKR(payBill.outstanding)}
            </p>
            <div>
              <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                Payment Method
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as payments_method)}
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase text-[#5C574F] block mb-1">
                Amount (PKR)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={payBill.outstanding}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] ah-tabular"
              />
            </div>
            <input
              type="text"
              placeholder="Bank / Cheque Reference..."
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
            />
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPayBillId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="submit"
                variant="primary"
                size="sm"
                loading={isPending}
              >
                Post Payment
              </BrandButton>
            </div>
          </form>
        </div>
      )}

      {/* Match Bank Line Modal */}
      {matchLineId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match Bank Statement Line"
          className="fixed inset-0 z-50 bg-[#1E1D1B]/60 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleMatchLine}
            className="w-full max-w-md bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] p-6 space-y-4 text-xs"
          >
            <h4 className="font-serif text-xl text-[#1E1D1B]">
              Reconcile Bank Line #{matchLineId}
            </h4>
            <select
              value={matchStatus}
              onChange={(e) =>
                setMatchStatus(
                  e.target.value as "matched" | "partially_matched" | "adjusted"
                )
              }
              className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
            >
              <option value="matched">Matched</option>
              <option value="partially_matched">Partially Matched</option>
              <option value="adjusted">Bank Fee / Adjustment</option>
            </select>
            {matchStatus === "adjusted" && (
              <select
                value={adjAccCode}
                onChange={(e) => setAdjAccCode(e.target.value)}
                className="w-full px-3 py-2 bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px]"
              >
                {initialData.accounts.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2">
              <BrandButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setMatchLineId(null)}
              >
                Cancel
              </BrandButton>
              <BrandButton
                type="submit"
                variant="primary"
                size="sm"
                loading={isPending}
              >
                Save Match
              </BrandButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
