import { describe, it, expect } from "vitest";
import {
  isReservationExpired,
  calculateLateCheckoutPenalty,
} from "@/lib/reservation-rules";
import {
  getFineCategories,
  getLateCheckoutConfig,
} from "@/lib/operations-store";

describe("HMS 19 Issues — Business Rules & Verification", () => {
  describe("Issue 18: Reservation Expiration & No-Show Policy", () => {
    it("remains valid during the booked period (including checkout day)", () => {
      // 2026-12-10 10:00 PKT = 05:00 UTC
      const duringStay = new Date("2026-12-10T05:00:00.000Z");
      expect(isReservationExpired("2026-12-12", duringStay)).toBe(false);

      // On checkout day 2026-12-12 18:00 PKT = 13:00 UTC
      const onCheckoutDay = new Date("2026-12-12T13:00:00.000Z");
      expect(isReservationExpired("2026-12-12", onCheckoutDay)).toBe(false);
    });

    it("expires automatically after the entire booked period has passed", () => {
      // 2026-12-13 00:05 PKT = 2026-12-12T19:05:00Z
      const afterPeriod = new Date("2026-12-12T19:05:00.000Z");
      expect(isReservationExpired("2026-12-12", afterPeriod)).toBe(true);

      // 12 days later
      const daysLater = new Date("2026-12-24T08:00:00.000Z");
      expect(isReservationExpired("2026-12-12", daysLater)).toBe(true);
    });
  });

  describe("Issue 19: Late Checkout Penalties (1h grace, 10%/hr up to 4h, 100% after)", () => {
    const config = getLateCheckoutConfig();
    const nightlyRate = 20000;

    it("charges 0 within the 12:00-13:00 PKT grace period", () => {
      // 12:45 PKT = 07:45 UTC
      const res = calculateLateCheckoutPenalty(
        "2026-12-10",
        new Date("2026-12-10T07:45:00.000Z"),
        nightlyRate,
        config
      );
      expect(res.isLate).toBe(false);
      expect(res.penaltyAmount).toBe(0);
    });

    it("charges 10% per hour up to 4 hours after grace period", () => {
      // 13:30 PKT = 08:30 UTC (1 chargeable hour -> 10% = 2,000)
      const h1 = calculateLateCheckoutPenalty(
        "2026-12-10",
        new Date("2026-12-10T08:30:00.000Z"),
        nightlyRate,
        config
      );
      expect(h1.isLate).toBe(true);
      expect(h1.chargeableHours).toBe(1);
      expect(h1.penaltyAmount).toBe(2000);

      // 16:30 PKT = 11:30 UTC (4 chargeable hours -> 40% = 8,000)
      const h4 = calculateLateCheckoutPenalty(
        "2026-12-10",
        new Date("2026-12-10T11:30:00.000Z"),
        nightlyRate,
        config
      );
      expect(h4.isLate).toBe(true);
      expect(h4.chargeableHours).toBe(4);
      expect(h4.penaltyAmount).toBe(8000);
    });

    it("charges a full extra night (100%) after 4 chargeable hours", () => {
      // 17:30 PKT = 12:30 UTC (5 chargeable hours -> 100% = 20,000)
      const fullNight = calculateLateCheckoutPenalty(
        "2026-12-10",
        new Date("2026-12-10T12:30:00.000Z"),
        nightlyRate,
        config
      );
      expect(fullNight.isLate).toBe(true);
      expect(fullNight.penaltyAmount).toBe(20000);
    });
  });

  describe("Issue 8: Predefined Demo Fine Categories", () => {
    it("provides all 6 required fine categories with positive default amounts", () => {
      const cats = getFineCategories();
      const labels = cats.map((c) => c.label);
      expect(labels).toContain("Late checkout");
      expect(labels).toContain("Room damage");
      expect(labels).toContain("Lost key");
      expect(labels).toContain("Missing hotel property");
      expect(labels).toContain("Excessive cleaning");
      expect(labels).toContain("Other penalties");
      expect(cats.every((c) => c.defaultAmount > 0)).toBe(true);
    });
  });
});
