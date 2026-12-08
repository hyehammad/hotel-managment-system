import type { LateCheckoutConfig } from "./operations-store";

/**
 * Returns YYYY-MM-DD in Asia/Karachi (PKT, UTC+5).
 */
export function getPktDateString(date: Date = new Date()): string {
  const pktMs = date.getTime() + 5 * 60 * 60 * 1000;
  return new Date(pktMs).toISOString().slice(0, 10);
}

/**
 * Returns true when the reservation's entire booked period has passed
 * (current PKT date is strictly after check_out_date).
 */
export function isReservationExpired(
  checkOutDate: Date | string,
  now: Date = new Date()
): boolean {
  const coStr =
    typeof checkOutDate === "string"
      ? checkOutDate.slice(0, 10)
      : checkOutDate.toISOString().slice(0, 10);
  const todayPkt = getPktDateString(now);
  return todayPkt > coStr;
}

export interface LateCheckoutResult {
  isLate: boolean;
  minutesLate: number;
  chargeableHours: number;
  penaltyAmount: number;
  reason: string;
}

/**
 * Calculates late checkout penalty based on the configured hotel rule:
 * - Scheduled checkout time (e.g. 12:00 PKT) on scheduledCheckOutDate
 * - Grace period (e.g. 60 mins -> until 13:00 PKT free)
 * - Hourly rate (% of nightly rate per started hour after grace, up to maxHourlyHours)
 * - Full extra night (100% of nightly rate) after fullNightAfterHours chargeable hours
 */
export function calculateLateCheckoutPenalty(
  scheduledCheckOutDate: Date | string,
  actualCheckOutTime: Date,
  nightlyRate: number,
  config: LateCheckoutConfig
): LateCheckoutResult {
  const coStr =
    typeof scheduledCheckOutDate === "string"
      ? scheduledCheckOutDate.slice(0, 10)
      : scheduledCheckOutDate.toISOString().slice(0, 10);

  const [hhStr, mmStr] = (config.checkoutTime || "12:00").split(":");
  const hh = Number(hhStr) || 12;
  const mm = Number(mmStr) || 0;

  // Construct scheduled checkout instant in PKT (UTC+5)
  const scheduledUtcMs =
    Date.parse(`${coStr}T00:00:00.000Z`) + (hh * 60 + mm - 5 * 60) * 60 * 1000;
  const graceCutoffMs = scheduledUtcMs + config.gracePeriodMinutes * 60 * 1000;
  const actualMs = actualCheckOutTime.getTime();

  if (actualMs <= graceCutoffMs) {
    return {
      isLate: false,
      minutesLate: Math.max(0, Math.round((actualMs - scheduledUtcMs) / 60000)),
      chargeableHours: 0,
      penaltyAmount: 0,
      reason: "Checked out within permitted checkout window.",
    };
  }

  const minutesPastGrace = Math.ceil((actualMs - graceCutoffMs) / 60000);
  const chargeableHours = Math.max(1, Math.ceil(minutesPastGrace / 60));
  const rate = Math.max(0, Number(nightlyRate) || 0);

  let penaltyAmount = 0;
  let reason = "";

  if (chargeableHours > config.fullNightAfterHours) {
    penaltyAmount = Number(rate.toFixed(2));
    reason = `Late checkout penalty (> ${config.fullNightAfterHours}h past ${config.checkoutTime} + ${config.gracePeriodMinutes}m grace): full extra night (100% of PKR ${rate.toLocaleString()})`;
  } else {
    const pct = chargeableHours * config.hourlyRatePercent;
    penaltyAmount = Number(((rate * pct) / 100).toFixed(2));
    reason = `Late checkout penalty (${chargeableHours}h past grace @ ${config.hourlyRatePercent}%/hr = ${pct}% of PKR ${rate.toLocaleString()})`;
  }

  return {
    isLate: true,
    minutesLate: Math.round((actualMs - scheduledUtcMs) / 60000),
    chargeableHours,
    penaltyAmount,
    reason,
  };
}
