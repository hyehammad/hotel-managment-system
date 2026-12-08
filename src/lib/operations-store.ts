import fs from "fs";
import path from "path";

export type WorkforceStatus = "available" | "busy" | "absent" | "assigned";

export interface FineCategoryConfig {
  code: string;
  label: string;
  defaultAmount: number;
  isActive: boolean;
}

export interface LateCheckoutConfig {
  checkoutTime: string; // "12:00" PKT
  gracePeriodMinutes: number; // 60
  hourlyRatePercent: number; // 10 (% of nightly rate per hour)
  maxHourlyHours: number; // 4
  fullNightAfterHours: number; // 4
}

export interface MaintenanceMaterialLine {
  name: string;
  quantity: number;
  unitPrice: number;
  inventoryItemId?: number | null;
  locationId?: number | null;
}

export interface MaintenanceExpenditureReport {
  reportId: string;
  taskId: number;
  roomId: number;
  roomNumber: string;
  submittedByStaffId: number;
  submittedByName: string;
  materials: MaintenanceMaterialLine[];
  materialsTotal: number;
  labourCost: number;
  serviceCost: number;
  totalExpenditure: number;
  approvedBudget: number;
  remainingBudget: number;
  receiptRef: string;
  notes?: string;
  journalEntryId?: number | null;
  submittedAt: string;
}

export interface ReservationExtensionRecord {
  extensionId: string;
  reservationId: number;
  previousCheckOutDate: string;
  newCheckOutDate: string;
  addedNights: number;
  additionalCharge: number;
  extendedByStaffId: number;
  extendedByName: string;
  reason?: string;
  extendedAt: string;
}

interface OperationsStoreData {
  workforceStatus: Record<string, WorkforceStatus>;
  fineCategories: FineCategoryConfig[];
  lateCheckoutConfig: LateCheckoutConfig;
  maintenanceExpenditures: MaintenanceExpenditureReport[];
  reservationExtensions: ReservationExtensionRecord[];
}

const DEFAULT_FINE_CATEGORIES: FineCategoryConfig[] = [
  { code: "late_checkout", label: "Late checkout", defaultAmount: 2500, isActive: true },
  { code: "room_damage", label: "Room damage", defaultAmount: 10000, isActive: true },
  { code: "lost_key", label: "Lost key", defaultAmount: 1500, isActive: true },
  { code: "missing_property", label: "Missing hotel property", defaultAmount: 8000, isActive: true },
  { code: "excessive_cleaning", label: "Excessive cleaning", defaultAmount: 5000, isActive: true },
  { code: "other_penalties", label: "Other penalties", defaultAmount: 3000, isActive: true },
];

const DEFAULT_LATE_CHECKOUT_CONFIG: LateCheckoutConfig = {
  checkoutTime: "12:00",
  gracePeriodMinutes: 60,
  hourlyRatePercent: 10,
  maxHourlyHours: 4,
  fullNightAfterHours: 4,
};

function getStorePath(): string {
  const dir = path.join(process.cwd(), "src", "data");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, "operations_store.json");
}

function readStore(): OperationsStoreData {
  const filePath = getStorePath();
  if (!fs.existsSync(filePath)) {
    return {
      workforceStatus: {},
      fineCategories: [...DEFAULT_FINE_CATEGORIES],
      lateCheckoutConfig: { ...DEFAULT_LATE_CHECKOUT_CONFIG },
      maintenanceExpenditures: [],
      reservationExtensions: [],
    };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<OperationsStoreData>;
    return {
      workforceStatus: parsed.workforceStatus ?? {},
      fineCategories:
        Array.isArray(parsed.fineCategories) && parsed.fineCategories.length > 0
          ? parsed.fineCategories
          : [...DEFAULT_FINE_CATEGORIES],
      lateCheckoutConfig: parsed.lateCheckoutConfig ?? { ...DEFAULT_LATE_CHECKOUT_CONFIG },
      maintenanceExpenditures: parsed.maintenanceExpenditures ?? [],
      reservationExtensions: parsed.reservationExtensions ?? [],
    };
  } catch {
    return {
      workforceStatus: {},
      fineCategories: [...DEFAULT_FINE_CATEGORIES],
      lateCheckoutConfig: { ...DEFAULT_LATE_CHECKOUT_CONFIG },
      maintenanceExpenditures: [],
      reservationExtensions: [],
    };
  }
}

function writeStore(data: OperationsStoreData): void {
  const filePath = getStorePath();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

export function getWorkforceStatusMap(): Record<number, WorkforceStatus> {
  const store = readStore();
  const res: Record<number, WorkforceStatus> = {};
  for (const [k, v] of Object.entries(store.workforceStatus)) {
    const id = Number(k);
    if (Number.isInteger(id) && id > 0) {
      res[id] = v;
    }
  }
  return res;
}

export function setWorkforceStatus(staffId: number, status: WorkforceStatus): void {
  const store = readStore();
  store.workforceStatus[String(staffId)] = status;
  writeStore(store);
}

export function getFineCategories(): FineCategoryConfig[] {
  return readStore().fineCategories;
}

export function updateFineCategoryAmount(code: string, defaultAmount: number, isActive = true): FineCategoryConfig[] {
  const store = readStore();
  const idx = store.fineCategories.findIndex((c) => c.code === code);
  if (idx >= 0) {
    store.fineCategories[idx] = {
      ...store.fineCategories[idx],
      defaultAmount,
      isActive,
    };
  }
  writeStore(store);
  return store.fineCategories;
}

export function getLateCheckoutConfig(): LateCheckoutConfig {
  return readStore().lateCheckoutConfig;
}

export function updateLateCheckoutConfig(next: Partial<LateCheckoutConfig>): LateCheckoutConfig {
  const store = readStore();
  store.lateCheckoutConfig = {
    ...store.lateCheckoutConfig,
    ...next,
  };
  writeStore(store);
  return store.lateCheckoutConfig;
}

export function getMaintenanceExpenditures(): MaintenanceExpenditureReport[] {
  return readStore().maintenanceExpenditures;
}

export function getMaintenanceExpenditureByTaskId(taskId: number): MaintenanceExpenditureReport | undefined {
  return readStore().maintenanceExpenditures.find((r) => r.taskId === taskId);
}

export function saveMaintenanceExpenditure(report: MaintenanceExpenditureReport): void {
  const store = readStore();
  const existingIdx = store.maintenanceExpenditures.findIndex((r) => r.taskId === report.taskId);
  if (existingIdx >= 0) {
    throw new Error(`Expenditure report already submitted for maintenance task #${report.taskId}.`);
  }
  store.maintenanceExpenditures.unshift(report);
  writeStore(store);
}

export function getReservationExtensions(reservationId?: number): ReservationExtensionRecord[] {
  const all = readStore().reservationExtensions;
  return reservationId ? all.filter((e) => e.reservationId === reservationId) : all;
}

export function addReservationExtension(record: ReservationExtensionRecord): void {
  const store = readStore();
  store.reservationExtensions.unshift(record);
  writeStore(store);
}
