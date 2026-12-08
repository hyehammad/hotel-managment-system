import "dotenv/config";
import argon2 from "argon2";
import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("Seeding staff accounts into Railway MySQL...\n");

  // 1. Fetch or create available roles
  const coreRoles = [
    { role_name: "Admin", description: "System Administrator with full access" },
    { role_name: "Manager", description: "Hotel Operations Manager" },
    { role_name: "Receptionist", description: "Front Desk & Reservations Receptionist" },
    { role_name: "Housekeeping", description: "Housekeeping and room cleaning team" },
    { role_name: "Maintenance", description: "Room repairs, technical fixes, and physical maintenance" },
    { role_name: "Chef", description: "Kitchen operations, KDS preparation, and recipe inventory" },
    { role_name: "DiningStaff", description: "Dining POS, table service, and room-service ordering" },
    { role_name: "Accountant", description: "Financial accounting, AP, reconciliation, and P&L statements" },
    { role_name: "InventoryStaff", description: "Central inventory, purchasing, and stock transfers" },
  ];
  for (const r of coreRoles) {
    await prisma.roles.upsert({
      where: { role_name: r.role_name },
      update: {},
      create: r,
    });
  }

  const roles = await prisma.roles.findMany();
  const roleMap = new Map(roles.map((r) => [r.role_name, r.role_id]));

  console.log("Found roles in database:");
  for (const r of roles) {
    console.log(`- Role ID ${r.role_id}: ${r.role_name}`);
  }
  console.log("");

  const adminRoleId = roleMap.get("Admin") || 1;
  const managerRoleId = roleMap.get("Manager") || 2;
  const receptionistRoleId = roleMap.get("Receptionist") || 3;
  const housekeepingRoleId = roleMap.get("Housekeeping") || 4;
  const maintenanceRoleId = roleMap.get("Maintenance") || 5;

  // 2. Hash default passwords using Argon2id
  console.log("Generating Argon2id password hashes...");
  const adminPassword = "Admin123!@#";
  const managerPassword = "Manager123!@#";
  const receptionistPassword = "Reception123!@#";
  const housekeeperPassword = "Housekeeper123!@#";
  const maintenancePassword = "Maintenance123!@#";

  const adminHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
  const managerHash = await argon2.hash(managerPassword, { type: argon2.argon2id });
  const receptionistHash = await argon2.hash(receptionistPassword, { type: argon2.argon2id });
  const housekeeperHash = await argon2.hash(housekeeperPassword, { type: argon2.argon2id });
  const maintenanceHash = await argon2.hash(maintenancePassword, { type: argon2.argon2id });

  // 3. Create or update the System staff account (for online payment processing)
  const systemAccount = await prisma.staff.upsert({
    where: { username: "system_gateway" },
    update: {},
    create: {
      role_id: adminRoleId,
      first_name: "System",
      last_name: "Gateway",
      username: "system_gateway",
      email: "system@hotel.internal",
      phone: "0000000000",
      password_hash: await argon2.hash("DISABLED_" + Math.random(), { type: argon2.argon2id }),
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ System Staff Account: ID ${systemAccount.staff_id} (used for automated online payments)`);

  // 4. Create primary Administrator account (preserve existing password if already set)
  const adminAccount = await prisma.staff.upsert({
    where: { username: "admin" },
    update: { is_active: true },
    create: {
      role_id: adminRoleId,
      first_name: "System",
      last_name: "Administrator",
      username: "admin",
      email: "admin@hotel.com",
      phone: "+923001234567",
      password_hash: adminHash,
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ Admin Account: ID ${adminAccount.staff_id} (Username: admin)`);

  // 5. Create sample Manager account
  const managerAccount = await prisma.staff.upsert({
    where: { username: "manager" },
    update: { password_hash: managerHash, is_active: true },
    create: {
      role_id: managerRoleId,
      first_name: "Hotel",
      last_name: "Manager",
      username: "manager",
      email: "manager@hotel.com",
      phone: "+923002345678",
      password_hash: managerHash,
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ Manager Account: ID ${managerAccount.staff_id} (Username: manager)`);

  // 6. Create sample Receptionist account
  const receptionistAccount = await prisma.staff.upsert({
    where: { username: "receptionist" },
    update: { password_hash: receptionistHash, is_active: true },
    create: {
      role_id: receptionistRoleId,
      first_name: "Frontdesk",
      last_name: "Receptionist",
      username: "receptionist",
      email: "reception@hotel.com",
      phone: "+923003456789",
      password_hash: receptionistHash,
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ Receptionist Account: ID ${receptionistAccount.staff_id} (Username: receptionist)`);

  // 7. Create sample Housekeeper account
  const housekeeperAccount = await prisma.staff.upsert({
    where: { username: "housekeeper" },
    update: { password_hash: housekeeperHash, is_active: true },
    create: {
      role_id: housekeepingRoleId,
      first_name: "Lead",
      last_name: "Housekeeper",
      username: "housekeeper",
      email: "housekeeping@hotel.com",
      phone: "+923004567890",
      password_hash: housekeeperHash,
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ Housekeeper Account: ID ${housekeeperAccount.staff_id} (Username: housekeeper)`);

  // 8. Create sample Maintenance account
  const maintenanceAccount = await prisma.staff.upsert({
    where: { username: "maintenance" },
    update: { password_hash: maintenanceHash, is_active: true },
    create: {
      role_id: maintenanceRoleId,
      first_name: "Chief",
      last_name: "Technician",
      username: "maintenance",
      email: "maintenance@hotel.com",
      phone: "+923005678901",
      password_hash: maintenanceHash,
      hire_date: new Date(),
      is_active: true,
    },
  });
  console.log(`✓ Maintenance Account: ID ${maintenanceAccount.staff_id} (Username: maintenance)`);

  // 9. Ensure Kitchen (Chef), DiningStaff, and Accountant roles exist
  const extraRoleDefs = [
    { role_name: "Chef", description: "Kitchen operations, KDS preparation, and recipe inventory" },
    { role_name: "DiningStaff", description: "Dining POS, table service, and room-service ordering" },
    { role_name: "Accountant", description: "Financial accounting, AP, reconciliation, and P&L statements" },
  ];
  for (const r of extraRoleDefs) {
    if (!roleMap.has(r.role_name)) {
      const created = await prisma.roles.create({ data: r });
      roleMap.set(r.role_name, created.role_id);
    }
  }

  // 10. Seed 5 genuine departmental accounts per operational department (Issue 12)
  const deptBatches: Array<{
    roleName: string;
    prefix: string;
    firstNames: string[];
    lastName: string;
  }> = [
    { roleName: "Housekeeping", prefix: "housekeeper", firstNames: ["Amina", "Bilal", "Farah", "Kamran", "Nadia"], lastName: "Housekeeping" },
    { roleName: "Maintenance", prefix: "maintenance", firstNames: ["Tariq", "Usman", "Waqas", "Zeeshan", "Imran"], lastName: "Technician" },
    { roleName: "Chef", prefix: "chef", firstNames: ["Hamza", "Sana", "Faisal", "Raza", "Zainab"], lastName: "Kitchen" },
    { roleName: "DiningStaff", prefix: "dining", firstNames: ["Ali", "Hina", "Omar", "Mariam", "Saad"], lastName: "Dining" },
    { roleName: "Accountant", prefix: "accountant", firstNames: ["Noman", "Ayesha", "Salman", "Kiran", "Fawad"], lastName: "Finance" },
  ];

  for (const batch of deptBatches) {
    const rId = roleMap.get(batch.roleName);
    if (!rId) continue;
    const toCreate: any[] = [];
    for (let i = 1; i <= 5; i++) {
      const uname = `${batch.prefix}${i}`;
      const pwd = `${batch.prefix.charAt(0).toUpperCase()}${batch.prefix.slice(1)}#${i}234!`;
      const hash = await argon2.hash(pwd, { type: argon2.argon2id });
      toCreate.push({
        role_id: rId,
        first_name: batch.firstNames[i - 1],
        last_name: batch.lastName,
        username: uname,
        email: `${uname}@hotel.com`,
        phone: `+92301${String(1000000 + rId * 100 + i).slice(0, 7)}`,
        password_hash: hash,
        hire_date: new Date(),
        is_active: true,
      });
    }
    await prisma.staff.createMany({ data: toCreate, skipDuplicates: true });
    console.log(`✓ Seeded 5 ${batch.roleName} demo accounts (${batch.prefix}1..${batch.prefix}5)`);
  }

  console.log("\n=======================================================");
  console.log("            STAFF CREDENTIALS SUMMARY                  ");
  console.log("=======================================================");
  console.log("Role         | Username      | Password");
  console.log("-------------+---------------+------------------------");
  console.log(`Admin        | admin         | ${adminPassword}`);
  console.log(`Manager      | manager       | ${managerPassword}`);
  console.log(`Receptionist | receptionist  | ${receptionistPassword}`);
  console.log(`Housekeeper  | housekeeper   | ${housekeeperPassword}`);
  console.log(`Maintenance  | maintenance   | ${maintenancePassword}`);
  console.log(`Dept Teams   | <dept>1..5    | <Dept>#<1-5>234! (e.g. Chef#1234!)`);
  console.log(`System Bot   | system_gateway| [Disabled for login]`);
  console.log("=======================================================\n");

  // 11. Seed Room Types & 20 Rooms (if empty)
  const roomTypesData = [
    { name: "Standard Room", description: "Comfortable standard room with modern amenities", base_price: 5000, max_adults: 2, max_children: 1, bed_type: "Single / Twin" },
    { name: "Deluxe Room", description: "Spacious deluxe room with balcony and luxury king bed", base_price: 8500, max_adults: 3, max_children: 2, bed_type: "King" },
    { name: "Executive Suite", description: "Executive suite with separate living room and panoramic city view", base_price: 15000, max_adults: 4, max_children: 2, bed_type: "King + Sofa" },
    { name: "Presidential Suite", description: "Ultimate luxury suite with private dining, jacuzzi, and dedicated lounge", base_price: 30000, max_adults: 6, max_children: 3, bed_type: "Master Suite" },
  ];
  for (const rt of roomTypesData) {
    await prisma.room_types.upsert({
      where: { name: rt.name },
      update: {},
      create: rt,
    });
  }
  const allRoomTypes = await prisma.room_types.findMany();
  const rtByName = new Map(allRoomTypes.map((r) => [r.name, r.room_type_id]));
  const roomDefs: Array<{ room_number: string; floor: number; typeName: string }> = [
    ...["101", "102", "103", "104", "105"].map((n) => ({ room_number: n, floor: 1, typeName: "Standard Room" })),
    ...["201", "202", "203", "204", "205"].map((n) => ({ room_number: n, floor: 2, typeName: "Deluxe Room" })),
    ...["301", "302", "303", "304", "305"].map((n) => ({ room_number: n, floor: 3, typeName: "Executive Suite" })),
    ...["401", "402", "403", "404", "405"].map((n) => ({ room_number: n, floor: 4, typeName: "Presidential Suite" })),
  ];
  await prisma.rooms.createMany({
    data: roomDefs
      .map((r) => ({
        room_number: r.room_number,
        floor: r.floor,
        room_type_id: rtByName.get(r.typeName)!,
        status: "available" as const,
      }))
      .filter((r) => Boolean(r.room_type_id)),
    skipDuplicates: true,
  });
  console.log("✓ Seeded 4 room types and 20 rooms (101-405)");

  // 12. Seed Central Inventory (UOM, Locations, Suppliers, Multi-Department Items) & Dining Menu (10 Items + Recipes)
  const uoms = [
    { code: "kg", name: "Kilogram", unit_family: "weight", base_factor: 1000 },
    { code: "g", name: "Gram", unit_family: "weight", base_factor: 1 },
    { code: "L", name: "Liter", unit_family: "volume", base_factor: 1000 },
    { code: "ml", name: "Milliliter", unit_family: "volume", base_factor: 1 },
    { code: "pcs", name: "Pieces", unit_family: "count", base_factor: 1 },
  ];
  for (const u of uoms) {
    await prisma.units_of_measure.upsert({ where: { code: u.code }, update: {}, create: u });
  }
  const uomMap = new Map((await prisma.units_of_measure.findMany()).map((u) => [u.code, u.unit_id]));

  const locs = [
    { code: "CENTRAL-STORE", name: "Central Hotel Store", location_type: "central_warehouse" },
    { code: "KITCHEN-ADD", name: "Main Kitchen Store", location_type: "kitchen" },
    { code: "KITCHEN-FC", name: "Food Court Kitchen", location_type: "kitchen" },
    { code: "BAR-CAFE", name: "Café & Lounge Bar", location_type: "bar" },
    { code: "HK-STORE", name: "Housekeeping Supply Room", location_type: "housekeeping" },
    { code: "MAINT-STORE", name: "Maintenance Workshop", location_type: "maintenance" },
  ];
  for (const l of locs) {
    await prisma.inventory_locations.upsert({ where: { code: l.code }, update: {}, create: l });
  }
  const locMap = new Map((await prisma.inventory_locations.findMany()).map((l) => [l.code, l.location_id]));

  await prisma.suppliers.upsert({
    where: { code: "SUP-PRIME" },
    update: {},
    create: { code: "SUP-PRIME", name: "Prime Hotel Suppliers Ltd.", contact_name: "Tariq Mahmood", phone: "+923001112233", email: "orders@primesuppliers.pk" },
  });

  const invItems: Array<{ sku: string; name: string; category: any; unit: string; reorder: number; qty: number; wac: number; loc: string }> = [
    { sku: "ING-CHICK", name: "Chicken Breast", category: "protein", unit: "kg", reorder: 5, qty: 40, wac: 850, loc: "KITCHEN-ADD" },
    { sku: "ING-BEEF", name: "Beef Tenderloin", category: "protein", unit: "kg", reorder: 4, qty: 25, wac: 2200, loc: "KITCHEN-ADD" },
    { sku: "ING-RICE", name: "Basmati Rice", category: "dry_goods", unit: "kg", reorder: 10, qty: 80, wac: 350, loc: "KITCHEN-ADD" },
    { sku: "ING-FLOUR", name: "All-Purpose Flour", category: "dry_goods", unit: "kg", reorder: 8, qty: 50, wac: 160, loc: "KITCHEN-ADD" },
    { sku: "ING-OIL", name: "Cooking Oil", category: "dry_goods", unit: "L", reorder: 5, qty: 45, wac: 520, loc: "KITCHEN-ADD" },
    { sku: "ING-MILK", name: "Fresh Whole Milk", category: "dairy", unit: "L", reorder: 6, qty: 30, wac: 220, loc: "KITCHEN-ADD" },
    { sku: "ING-VEG", name: "Seasonal Vegetables Mix", category: "produce", unit: "kg", reorder: 5, qty: 35, wac: 280, loc: "KITCHEN-ADD" },
    { sku: "ING-COFFEE", name: "Espresso Roast Beans", category: "beverage", unit: "kg", reorder: 2, qty: 15, wac: 3200, loc: "KITCHEN-ADD" },
    { sku: "DIN-WATER", name: "Mineral Water 500ml", category: "beverage", unit: "pcs", reorder: 24, qty: 200, wac: 45, loc: "KITCHEN-ADD" },
    { sku: "DIN-PACK", name: "Takeaway Meal Box", category: "packaging", unit: "pcs", reorder: 20, qty: 150, wac: 35, loc: "CENTRAL-STORE" },
    { sku: "HK-TISSUE", name: "Facial Tissue Box", category: "housekeeping_supply", unit: "pcs", reorder: 20, qty: 120, wac: 180, loc: "HK-STORE" },
    { sku: "HK-SOAP", name: "Artisan Bath Soap", category: "housekeeping_supply", unit: "pcs", reorder: 30, qty: 180, wac: 120, loc: "HK-STORE" },
    { sku: "HK-SHAMPOO", name: "Botanical Shampoo 50ml", category: "housekeeping_supply", unit: "pcs", reorder: 25, qty: 150, wac: 160, loc: "HK-STORE" },
    { sku: "HK-TOWEL", name: "Egyptian Cotton Bath Towel", category: "housekeeping_supply", unit: "pcs", reorder: 10, qty: 60, wac: 1400, loc: "HK-STORE" },
    { sku: "MAINT-BULB", name: "LED Warm Bulb 12W", category: "packaging", unit: "pcs", reorder: 10, qty: 50, wac: 450, loc: "MAINT-STORE" },
    { sku: "MAINT-VALVE", name: "Brass Plumbing Valve", category: "packaging", unit: "pcs", reorder: 4, qty: 20, wac: 950, loc: "MAINT-STORE" },
  ];

  await prisma.inventory_items.createMany({
    data: invItems
      .map((it) => ({
        sku: it.sku,
        name: it.name,
        category: it.category,
        base_unit_id: uomMap.get(it.unit)!,
        reorder_point: it.reorder,
      }))
      .filter((x) => Boolean(x.base_unit_id)),
    skipDuplicates: true,
  });
  const itemMap = new Map((await prisma.inventory_items.findMany()).map((i) => [i.sku, i.item_id]));
  await prisma.stock_balances.createMany({
    data: invItems
      .map((it) => ({
        item_id: itemMap.get(it.sku)!,
        location_id: locMap.get(it.loc)!,
        quantity_on_hand: it.qty,
        weighted_avg_cost: it.wac,
        total_value: it.qty * it.wac,
      }))
      .filter((x) => Boolean(x.item_id && x.location_id)),
    skipDuplicates: true,
  });

  const kitchenLocId = locMap.get("KITCHEN-ADD")!;
  const outlet = await prisma.dining_outlets.upsert({
    where: { code: "ALL-DAY" },
    update: {},
    create: { code: "ALL-DAY", name: "All-Day Dining", outlet_type: "all_day_dining", inventory_location_id: kitchenLocId, operating_hours: "06:30 - 23:30" },
  });
  await prisma.dining_outlets.upsert({
    where: { code: "ROOM-SVC" },
    update: {},
    create: { code: "ROOM-SVC", name: "In-Room Dining", outlet_type: "room_service", inventory_location_id: kitchenLocId, operating_hours: "24 Hours" },
  });
  const hotStation = await prisma.kitchen_stations.upsert({
    where: { code: "HOT-LINE" },
    update: {},
    create: { code: "HOT-LINE", name: "Hot Kitchen Line", outlet_id: outlet.outlet_id },
  });

  const existingCats = await prisma.menu_categories.findMany({ where: { outlet_id: outlet.outlet_id } });
  let mainCat = existingCats.find((c) => c.name === "Main Course");
  if (!mainCat) {
    mainCat = await prisma.menu_categories.create({ data: { outlet_id: outlet.outlet_id, name: "Main Course", sort_order: 1 } });
  }
  let bevCat = existingCats.find((c) => c.name === "Beverages");
  if (!bevCat) {
    bevCat = await prisma.menu_categories.create({ data: { outlet_id: outlet.outlet_id, name: "Beverages", sort_order: 2 } });
  }

  const demoDishes: Array<{ sku: string; name: string; price: number; isBev?: boolean; ingSku: string; ingQty: number; ingUnit: string }> = [
    { sku: "MENU-001", name: "Herb Roasted Chicken & Rice", price: 1850, ingSku: "ING-CHICK", ingQty: 0.25, ingUnit: "kg" },
    { sku: "MENU-002", name: "Grilled Beef Tenderloin Steak", price: 3400, ingSku: "ING-BEEF", ingQty: 0.3, ingUnit: "kg" },
    { sku: "MENU-003", name: "Aurelmont Signature Chicken Biryani", price: 1450, ingSku: "ING-RICE", ingQty: 0.25, ingUnit: "kg" },
    { sku: "MENU-004", name: "Garden Vegetable Stir-Fry", price: 1150, ingSku: "ING-VEG", ingQty: 0.3, ingUnit: "kg" },
    { sku: "MENU-005", name: "Artisan Flatbread & Herb Oil", price: 750, ingSku: "ING-FLOUR", ingQty: 0.2, ingUnit: "kg" },
    { sku: "MENU-006", name: "Creamy Chicken Alfredo", price: 1950, ingSku: "ING-MILK", ingQty: 0.2, ingUnit: "L" },
    { sku: "MENU-007", name: "Crispy Chicken Tenders", price: 1350, ingSku: "ING-OIL", ingQty: 0.1, ingUnit: "L" },
    { sku: "MENU-008", name: "Chef's Seasonal Roast Platter", price: 2900, ingSku: "ING-BEEF", ingQty: 0.25, ingUnit: "kg" },
    { sku: "MENU-009", name: "Single-Origin Cappuccino", price: 650, isBev: true, ingSku: "ING-COFFEE", ingQty: 0.02, ingUnit: "kg" },
    { sku: "MENU-010", name: "Chilled Mineral Water (500ml)", price: 150, isBev: true, ingSku: "DIN-WATER", ingQty: 1, ingUnit: "pcs" },
  ];

  const pcsUnitId = uomMap.get("pcs")!;
  for (const d of demoDishes) {
    const ingItemId = itemMap.get(d.ingSku);
    const ingUnitId = uomMap.get(d.ingUnit);
    if (!ingItemId || !ingUnitId) continue;
    const recipe = await prisma.recipes.upsert({
      where: { recipe_group_code_version: { recipe_group_code: `REC-${d.sku}`, version: 1 } },
      update: {},
      create: {
        recipe_group_code: `REC-${d.sku}`,
        version: 1,
        is_current: true,
        name: `${d.name} Recipe`,
        yield_quantity: 1,
        yield_unit_id: pcsUnitId,
        created_by: adminAccount.staff_id,
        ingredients: {
          create: [{ line_number: 1, item_id: ingItemId, quantity: d.ingQty, unit_id: ingUnitId }],
        },
      },
    });
    await prisma.menu_items.upsert({
      where: { sku: d.sku },
      update: {},
      create: {
        outlet_id: outlet.outlet_id,
        category_id: d.isBev ? bevCat.category_id : mainCat.category_id,
        sku: d.sku,
        name: d.name,
        base_price: d.price,
        recipe_id: recipe.recipe_id,
        station_id: hotStation.station_id,
        is_available: true,
      },
    });
  }
  console.log("✓ Seeded 16 central inventory items, 2 dining outlets, and 10 menu items with recipes");
}

main()
  .catch((e) => {
    console.error("Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
