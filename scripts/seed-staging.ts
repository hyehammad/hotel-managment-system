import argon2 from "argon2";
import mariadb from "mariadb";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const stagingDbUrl = process.env.STAGING_DATABASE_URL;
if (!stagingDbUrl) {
  throw new Error("FATAL: STAGING_DATABASE_URL is not set.");
}

console.log("Connecting to Staging Database at:", stagingDbUrl.replace(/:[^:]*@/, ":****@"));

const url = new URL(stagingDbUrl);
const pool = mariadb.createPool({
  host: url.hostname,
  port: parseInt(url.port || "3306", 10),
  user: url.username,
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectTimeout: 30000,
});

const adapter = new PrismaMariaDb(pool);
const prisma = new PrismaClient({ adapter });

async function seedStaging() {
  console.log("\n--- 1. Seeding Roles ---");
  const rolesData = [
    { role_id: 1, role_name: "Admin", description: "System Administrator with full access" },
    { role_id: 2, role_name: "Manager", description: "Hotel Operations Manager" },
    { role_id: 3, role_name: "Receptionist", description: "Front Desk & Reservations Receptionist" },
    { role_id: 4, role_name: "Housekeeping", description: "Housekeeping and room cleaning team" },
    { role_id: 5, role_name: "Maintenance", description: "Physical repairs and technical fixes" },
  ];

  for (const r of rolesData) {
    await prisma.roles.upsert({
      where: { role_name: r.role_name },
      update: { description: r.description },
      create: r,
    });
    console.log(`✓ Role: ${r.role_name} (ID: ${r.role_id})`);
  }

  console.log("\n--- 2. Seeding Staff Accounts (Argon2id Hashed) ---");
  const staffData = [
    { username: "admin", first_name: "System", last_name: "Admin", role_id: 1, email: "admin@staging.hotel.internal", phone: "+923001234567", pwd: "AdminPass123!@#" },
    { username: "manager", first_name: "Hotel", last_name: "Manager", role_id: 2, email: "manager@staging.hotel.internal", phone: "+923002345678", pwd: "ManagerPass123!@#" },
    { username: "receptionist", first_name: "Frontdesk", last_name: "Receptionist", role_id: 3, email: "receptionist@staging.hotel.internal", phone: "+923003456789", pwd: "ReceptionPass123!@#" },
    { username: "housekeeper", first_name: "Lead", last_name: "Housekeeper", role_id: 4, email: "housekeeper@staging.hotel.internal", phone: "+923004567890", pwd: "HousekeeperPass123!@#" },
    { username: "maintenance", first_name: "Chief", last_name: "Technician", role_id: 5, email: "maintenance@staging.hotel.internal", phone: "+923005678901", pwd: "MaintenancePass123!@#" },
    { username: "system_gateway", first_name: "System", last_name: "Gateway", role_id: 1, email: "system@staging.hotel.internal", phone: "+923000000000", pwd: "SystemGatewayPass123!@#" },
  ];

  for (const s of staffData) {
    const hash = await argon2.hash(s.pwd, { type: argon2.argon2id });
    const staff = await prisma.staff.upsert({
      where: { username: s.username },
      update: { password_hash: hash, is_active: true },
      create: {
        role_id: s.role_id,
        first_name: s.first_name,
        last_name: s.last_name,
        username: s.username,
        email: s.email,
        phone: s.phone,
        password_hash: hash,
        hire_date: new Date(),
        is_active: true,
      },
    });
    console.log(`✓ Staff Account: ${s.username} (Role ID ${s.role_id}, Staff ID ${staff.staff_id})`);
  }

  console.log("\n--- 3. Seeding Room Types ---");
  const roomTypesData = [
    { room_type_id: 1, name: "Standard Room", description: "Comfortable standard room with modern amenities", base_price: "5000.00", max_adults: 2, max_children: 1, bed_type: "Single / Twin" },
    { room_type_id: 2, name: "Deluxe Room", description: "Spacious deluxe room with balcony and luxury king bed", base_price: "8500.00", max_adults: 3, max_children: 2, bed_type: "King" },
    { room_type_id: 3, name: "Executive Suite", description: "Executive suite with separate living room and panoramic city view", base_price: "15000.00", max_adults: 4, max_children: 2, bed_type: "King + Sofa" },
    { room_type_id: 4, name: "Presidential Suite", description: "Ultimate luxury suite with private dining, jacuzzi, and dedicated lounge", base_price: "30000.00", max_adults: 6, max_children: 3, bed_type: "Master Suite" },
  ];

  for (const rt of roomTypesData) {
    await prisma.room_types.upsert({
      where: { room_type_id: rt.room_type_id },
      update: { name: rt.name, base_price: rt.base_price, max_adults: rt.max_adults, max_children: rt.max_children, bed_type: rt.bed_type },
      create: rt,
    });
    console.log(`✓ Room Type: ${rt.name} - PKR ${rt.base_price}/night (ID: ${rt.room_type_id})`);
  }

  console.log("\n--- 4. Seeding Rooms (20 Rooms Across Floors 1-4) ---");
  const roomsData = [
    // Floor 1 (Standard Rooms)
    { room_id: 101, room_number: "101", floor: 1, room_type_id: 1, status: "available" },
    { room_id: 102, room_number: "102", floor: 1, room_type_id: 1, status: "available" },
    { room_id: 103, room_number: "103", floor: 1, room_type_id: 1, status: "available" },
    { room_id: 104, room_number: "104", floor: 1, room_type_id: 1, status: "available" },
    { room_id: 105, room_number: "105", floor: 1, room_type_id: 1, status: "available" },
    // Floor 2 (Deluxe Rooms)
    { room_id: 201, room_number: "201", floor: 2, room_type_id: 2, status: "available" },
    { room_id: 202, room_number: "202", floor: 2, room_type_id: 2, status: "available" },
    { room_id: 203, room_number: "203", floor: 2, room_type_id: 2, status: "available" },
    { room_id: 204, room_number: "204", floor: 2, room_type_id: 2, status: "available" },
    { room_id: 205, room_number: "205", floor: 2, room_type_id: 2, status: "available" },
    // Floor 3 (Executive Suites)
    { room_id: 301, room_number: "301", floor: 3, room_type_id: 3, status: "available" },
    { room_id: 302, room_number: "302", floor: 3, room_type_id: 3, status: "available" },
    { room_id: 303, room_number: "303", floor: 3, room_type_id: 3, status: "available" },
    { room_id: 304, room_number: "304", floor: 3, room_type_id: 3, status: "available" },
    { room_id: 305, room_number: "305", floor: 3, room_type_id: 3, status: "available" },
    // Floor 4 (Presidential Suites)
    { room_id: 401, room_number: "401", floor: 4, room_type_id: 4, status: "available" },
    { room_id: 402, room_number: "402", floor: 4, room_type_id: 4, status: "available" },
    { room_id: 403, room_number: "403", floor: 4, room_type_id: 4, status: "available" },
    { room_id: 404, room_number: "404", floor: 4, room_type_id: 4, status: "available" },
    { room_id: 405, room_number: "405", floor: 4, room_type_id: 4, status: "available" },
  ];

  for (const rm of roomsData) {
    await prisma.rooms.upsert({
      where: { room_id: rm.room_id },
      update: { room_number: rm.room_number, floor: rm.floor, room_type_id: rm.room_type_id },
      create: rm as any,
    });
  }
  console.log(`✓ Seeded ${roomsData.length} rooms (101-105, 201-205, 301-305, 401-405) with status 'available'`);

  console.log("\n--- 5. Seeding Synthetic Test Guests ---");
  const syntheticGuests = [
    { guest_id: 1, first_name: "Tariq", last_name: "Khan", email: "tkhan@staging.hotel.internal", phone: "+923001234567", gender: "M", nationality: "Pakistani" },
    { guest_id: 2, first_name: "Ayesha", last_name: "Ahmed", email: "aahmed@staging.hotel.internal", phone: "+923007654321", gender: "F", nationality: "Pakistani" },
    { guest_id: 3, first_name: "John", last_name: "Smith", email: "jsmith@staging.hotel.internal", phone: "+14155552671", gender: "M", nationality: "American" },
  ];

  for (const g of syntheticGuests) {
    await prisma.guests.upsert({
      where: { guest_id: g.guest_id },
      update: { first_name: g.first_name, last_name: g.last_name, email: g.email, phone: g.phone },
      create: g as any,
    });
    console.log(`✓ Guest: ${g.first_name} ${g.last_name} (${g.phone})`);
  }

  // Verify database table summary
  const tableCounts = await Promise.all([
    prisma.roles.count(),
    prisma.staff.count(),
    prisma.room_types.count(),
    prisma.rooms.count(),
    prisma.guests.count(),
  ]);
  console.log("\n=======================================================");
  console.log("STAGING DATABASE SEEDING COMPLETE");
  console.log(`Roles: ${tableCounts[0]} | Staff: ${tableCounts[1]} | Room Types: ${tableCounts[2]} | Rooms: ${tableCounts[3]} | Guests: ${tableCounts[4]}`);
  console.log("=======================================================");
}

seedStaging()
  .catch((err) => {
    console.error("Seeding failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
