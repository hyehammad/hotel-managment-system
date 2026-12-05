import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { formatPKR, resolveRoomMediaSlug } from "@/lib/brand";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Phase 1 Foundation — Brand & Rate-Limit Unit + Property Tests", () => {
  it("formatPKR formats finite numbers with PKR prefix and handles non-finite inputs", () => {
    expect(formatPKR(14000)).toBe("PKR 14,000");
    expect(formatPKR("NaN")).toBe("PKR 0");

    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (amount) => {
        const formatted = formatPKR(amount);
        expect(formatted.startsWith("PKR ")).toBe(true);
      })
    );
  });

  it("resolveRoomMediaSlug always maps any room name to one of the 4 valid media slugs", () => {
    const validSlugs = new Set(["standard", "deluxe", "executive", "presidential"]);

    expect(resolveRoomMediaSlug("Single")).toBe("standard");
    expect(resolveRoomMediaSlug("Double")).toBe("deluxe");
    expect(resolveRoomMediaSlug("Deluxe")).toBe("deluxe");
    expect(resolveRoomMediaSlug("Suite")).toBe("executive");
    expect(resolveRoomMediaSlug("Presidential Suite")).toBe("presidential");

    fc.assert(
      fc.property(fc.string(), (arbitraryName) => {
        expect(validSlugs.has(resolveRoomMediaSlug(arbitraryName))).toBe(true);
      })
    );
  });

  it("checkRateLimit enforces sliding-window limits and computes positive retryAfterSec", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10 }), (limit) => {
        const key = `fc-rl-${limit}-${Math.random()}`;
        for (let i = 0; i < limit; i++) {
          expect(checkRateLimit(key, limit, 60_000).allowed).toBe(true);
        }
        const blocked = checkRateLimit(key, limit, 60_000);
        expect(blocked.allowed).toBe(false);
        expect(blocked.retryAfterSec).toBeGreaterThan(0);
      })
    );
  });
});
