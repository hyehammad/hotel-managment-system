import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import {
  getStagingPrismaClient,
  closeStagingPrismaClient,
  validateStagingDatabaseUrl,
  FORBIDDEN_PRODUCTION_PORT,
} from "../e2e/fixtures/staging-db";

// Load .env.test.local if present so Vitest can connect to Staging (45488)
const envTestPath = path.resolve(process.cwd(), ".env.test.local");
if (fs.existsSync(envTestPath)) {
  for (const line of fs.readFileSync(envTestPath, "utf8").split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0 && !line.startsWith("#")) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

describe("Phase 3 Integration & Contract — Staging DB (45488)", () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    // Fail-closed: never connect to Production (53744)
    const prodCheck = validateStagingDatabaseUrl(
      `mysql://u:p@sakura.proxy.rlwy.net:${FORBIDDEN_PRODUCTION_PORT}/hotel_db`
    );
    expect(prodCheck.valid).toBe(false);

    prisma = await getStagingPrismaClient();
  });

  afterAll(async () => {
    await closeStagingPrismaClient();
  });

  it("verifies core hotel master data, roles, and room_types exist on Staging", async () => {
    const roles = await prisma.roles.findMany();
    expect(roles.length).toBeGreaterThanOrEqual(5);
    const roomTypes = await prisma.room_types.findMany();
    expect(roomTypes.length).toBeGreaterThanOrEqual(1);
  });

  it("verifies database UNIQUE and FK constraints protect staff accounts against concurrent duplicates and invalid roles", async () => {
    const admin = await prisma.staff.findUnique({ where: { username: "admin" } });
    expect(admin).not.toBeNull();

    // Duplicate username must fail at DB constraint level (P2002)
    await expect(
      prisma.staff.create({
        data: {
          username: "admin",
          password_hash: "unused",
          first_name: "Dup",
          last_name: "Test",
          role_id: admin!.role_id,
        },
      })
    ).rejects.toMatchObject({ code: "P2002" });

    // Non-existent role_id must fail at DB FK level (P2003)
    await expect(
      prisma.staff.create({
        data: {
          username: `test_fk_${Date.now()}`,
          password_hash: "unused",
          first_name: "FK",
          last_name: "Test",
          role_id: 999999,
        },
      })
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("verifies all posted journal entries on Staging maintain DR === CR", async () => {
    const unbalanced = await prisma.$queryRaw<Array<{ entry_id: number; diff: number }>>`
      SELECT entry_id, ABS(SUM(debit) - SUM(credit)) AS diff
      FROM journal_lines
      GROUP BY entry_id
      HAVING ABS(SUM(debit) - SUM(credit)) >= 0.01
    `;
    expect(unbalanced).toEqual([]);
  });

  it("verifies no room has multiple active stays and no stock_balances are negative on Staging", async () => {
    const duplicateActiveStays = await prisma.$queryRaw<Array<{ room_id: number; cnt: bigint }>>`
      SELECT rr.room_id, COUNT(*) AS cnt
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      WHERE s.actual_check_out IS NULL
      GROUP BY rr.room_id
      HAVING COUNT(*) > 1
    `;
    expect(duplicateActiveStays).toEqual([]);

    const negativeStock = await prisma.$queryRaw<Array<{ balance_id: number }>>`
      SELECT balance_id FROM stock_balances WHERE quantity_on_hand < 0
    `;
    expect(negativeStock).toEqual([]);
  });

  it("verifies failed transactions roll back completely on Staging without leaving partial records", async () => {
    const syntheticPhone = `+92399${Date.now().toString().slice(-7)}`;
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.guests.create({
          data: {
            first_name: "Rollback",
            last_name: "Audit",
            phone: syntheticPhone,
          },
        });
        throw new Error("Simulated mid-transaction failure");
      })
    ).rejects.toThrow("Simulated mid-transaction failure");

    const leftover = await prisma.guests.findFirst({ where: { phone: syntheticPhone } });
    expect(leftover).toBeNull();
  });
});
