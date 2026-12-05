import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  validatePersonName,
  validateNationality,
  validatePhoneNumber,
  validateEmail,
  validateStaffUsername,
  validateStaffPassword,
  sanitizeFreeText,
  GuestBookingValidationSchema,
} from "@/lib/validation";

describe("Phase 2 — Validation & Property-Based Tests", () => {
  describe("1. Person Name & Nationality", () => {
    it("rejects empty, numeric, symbolic, and HTML-injected names", () => {
      for (const bad of ["", "   ", "John123", "Test@User", "<script>alert(1)</script>", "123456"]) {
        expect(validatePersonName(bad, "First name").isValid).toBe(false);
      }
      expect(validatePersonName("O'Connor-Smith", "Last name").isValid).toBe(true);
    });

    it("rejects empty (when required), numeric, or invalid nationalities", () => {
      for (const bad of ["", "123", "US4", "<img src=x>"]) {
        expect(validateNationality(bad, "Nationality", true).isValid).toBe(false);
      }
      expect(validateNationality("Pakistani").isValid).toBe(true);
    });
  });

  describe("2. Email & Phone Number", () => {
    it("rejects malformed emails and accepts valid ones", () => {
      for (const bad of ["", "not-an-email", "user@", "@domain.com", "a b@c.com", "user@localhost"]) {
        expect(validateEmail(bad, "Email", true).isValid).toBe(false);
      }
      const ok = validateEmail("Guest.Name@Example.COM", "Email", true);
      expect(ok.isValid).toBe(true);
      expect(ok.sanitized).toBe("guest.name@example.com");
    });

    it("rejects invalid phone numbers and normalizes valid E.164/PK numbers", () => {
      for (const bad of ["", "123", "abcdefg", "+999000111222333444"]) {
        expect(validatePhoneNumber(bad, "Phone", true).isValid).toBe(false);
      }
      const pk = validatePhoneNumber("+923001234567", "Phone", true);
      expect(pk.isValid).toBe(true);
      expect(pk.canonical).toBe("+923001234567");
    });
  });

  describe("3. Staff Username & Password", () => {
    it("rejects invalid staff usernames and short/overlong passwords", () => {
      for (const badUser of ["", "ab", "bad user", "admin!", "12345678901234567890123456789012345"]) {
        expect(validateStaffUsername(badUser).isValid).toBe(false);
      }
      expect(validateStaffUsername("chef_01").isValid).toBe(true);

      for (const badPass of ["", "short", "1234567", "a".repeat(101)]) {
        expect(validateStaffPassword(badPass).isValid).toBe(false);
      }
      expect(validateStaffPassword("12345678").isValid).toBe(true);
      expect(validateStaffPassword("a".repeat(100)).isValid).toBe(true);
      expect(validateStaffPassword("StrongPass1!").isValid).toBe(true);
    });
  });

  describe("4. GuestBookingValidationSchema — Missing, Manipulated & Direct Payloads", () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    const dayAfter = new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0];

    const validBase = {
      roomTypeId: 1,
      checkInDate: tomorrow,
      checkOutDate: dayAfter,
      adults: 2,
      children: 0,
      firstName: "Amina",
      lastName: "Khan",
      phone: "+923001234567",
      email: "amina.khan@example.com",
      nationality: "Pakistani",
      specialRequests: "Late check-in",
      paymentOption: "pay_on_arrival" as const,
    };

    it("accepts a valid guest booking payload", () => {
      expect(GuestBookingValidationSchema.safeParse(validBase).success).toBe(true);
    });

    it("rejects missing required fields, bad date formats, and manipulated roomTypeId/adults/paymentOption", () => {
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, firstName: "" }).success).toBe(false);
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, roomTypeId: -1 }).success).toBe(false);
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, adults: 0 }).success).toBe(false);
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, checkOutDate: "not-a-date" }).success).toBe(false);
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, checkOutDate: tomorrow }).success).toBe(false);
      expect(GuestBookingValidationSchema.safeParse({ ...validBase, paymentOption: "free_stay" }).success).toBe(false);
    });
  });

  describe("5. fast-check Property-Based Boundary Fuzzing", () => {
    it("sanitizeFreeText never throws and caps sanitized output at maxLen", () => {
      fc.assert(
        fc.property(fc.string(), fc.integer({ min: 10, max: 500 }), (raw, maxLen) => {
          const out = sanitizeFreeText(raw, maxLen, "Notes");
          expect(typeof out.isValid).toBe("boolean");
          expect(out.sanitized.length).toBeLessThanOrEqual(maxLen);
        })
      );
    });

    it("validateEmail never accepts strings without @", () => {
      fc.assert(
        fc.property(
          fc.string().filter((s) => !s.includes("@") && s.trim().length > 0),
          (noAt) => {
            expect(validateEmail(noAt, "Email", true).isValid).toBe(false);
          }
        )
      );
    });
  });
});
