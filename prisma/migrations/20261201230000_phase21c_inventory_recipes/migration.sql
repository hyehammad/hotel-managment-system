-- CreateTable
CREATE TABLE `units_of_measure` (
    `unit_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(50) NOT NULL,
    `unit_family` VARCHAR(20) NOT NULL,
    `base_factor` DECIMAL(14, 6) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_uom_code`(`code`),
    PRIMARY KEY (`unit_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_locations` (
    `location_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `location_type` VARCHAR(30) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_inv_loc_code`(`code`),
    PRIMARY KEY (`location_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `suppliers` (
    `supplier_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `contact_name` VARCHAR(80) NULL,
    `phone` VARCHAR(25) NULL,
    `email` VARCHAR(100) NULL,
    `tax_id` VARCHAR(40) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_sup_code`(`code`),
    PRIMARY KEY (`supplier_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_items` (
    `item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `sku` VARCHAR(40) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `category` ENUM('produce', 'protein', 'dairy', 'dry_goods', 'beverage', 'packaging', 'housekeeping_supply', 'prep_batch') NOT NULL,
    `base_unit_id` INTEGER NOT NULL,
    `reorder_point` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_inv_item_sku`(`sku`),
    INDEX `idx_ii_base_unit`(`base_unit_id`),
    INDEX `idx_ii_category`(`category`),
    PRIMARY KEY (`item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_balances` (
    `balance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `quantity_on_hand` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `weighted_avg_cost` DECIMAL(12, 4) NOT NULL DEFAULT 0.0000,
    `total_value` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_sb_loc`(`location_id`),
    UNIQUE INDEX `uq_sb_item_loc`(`item_id`, `location_id`),
    PRIMARY KEY (`balance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_movements` (
    `movement_id` INTEGER NOT NULL AUTO_INCREMENT,
    `item_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `movement_type` ENUM('opening_stock', 'receipt', 'transfer_out', 'transfer_in', 'consumption', 'wastage', 'adjustment', 'return_to_vendor', 'count_variance', 'production_in') NOT NULL,
    `quantity_delta` DECIMAL(12, 3) NOT NULL,
    `unit_cost` DECIMAL(12, 4) NOT NULL,
    `total_cost` DECIMAL(12, 2) NOT NULL,
    `balance_after_qty` DECIMAL(12, 3) NOT NULL,
    `wac_after` DECIMAL(12, 4) NOT NULL,
    `supplier_id` INTEGER NULL,
    `reference_no` VARCHAR(60) NULL,
    `source_type` VARCHAR(40) NOT NULL,
    `source_id` INTEGER NULL,
    `idempotency_key` VARCHAR(64) NOT NULL,
    `notes` VARCHAR(255) NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_sm_idempotency`(`idempotency_key`),
    INDEX `idx_sm_item_loc_date`(`item_id`, `location_id`, `created_at`),
    INDEX `idx_sm_source`(`source_type`, `source_id`),
    INDEX `idx_sm_sup`(`supplier_id`),
    INDEX `idx_sm_staff`(`created_by`),
    PRIMARY KEY (`movement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_counts` (
    `count_id` INTEGER NOT NULL AUTO_INCREMENT,
    `count_number` VARCHAR(40) NOT NULL,
    `location_id` INTEGER NOT NULL,
    `status` ENUM('draft', 'submitted', 'approved', 'cancelled') NOT NULL DEFAULT 'draft',
    `counted_by` INTEGER NOT NULL,
    `approved_by` INTEGER NULL,
    `counted_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `approved_at` DATETIME(0) NULL,

    UNIQUE INDEX `uq_sc_number`(`count_number`),
    INDEX `idx_sc_loc`(`location_id`),
    INDEX `idx_sc_counted`(`counted_by`),
    INDEX `idx_sc_approved`(`approved_by`),
    PRIMARY KEY (`count_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_count_items` (
    `count_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `count_id` INTEGER NOT NULL,
    `item_id` INTEGER NOT NULL,
    `system_qty` DECIMAL(12, 3) NOT NULL,
    `counted_qty` DECIMAL(12, 3) NOT NULL,
    `variance_qty` DECIMAL(12, 3) NOT NULL,

    INDEX `idx_sci_item`(`item_id`),
    UNIQUE INDEX `uq_sci_count_item`(`count_id`, `item_id`),
    PRIMARY KEY (`count_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_orders` (
    `po_id` INTEGER NOT NULL AUTO_INCREMENT,
    `po_number` VARCHAR(40) NOT NULL,
    `supplier_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `status` ENUM('draft', 'approved', 'partially_received', 'received', 'cancelled') NOT NULL DEFAULT 'draft',
    `ordered_by` INTEGER NOT NULL,
    `approved_by` INTEGER NULL,
    `notes` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_po_number`(`po_number`),
    INDEX `idx_po_sup`(`supplier_id`),
    INDEX `idx_po_loc`(`location_id`),
    INDEX `idx_po_ordered`(`ordered_by`),
    INDEX `idx_po_approved`(`approved_by`),
    PRIMARY KEY (`po_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_order_items` (
    `po_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `po_id` INTEGER NOT NULL,
    `item_id` INTEGER NOT NULL,
    `ordered_qty` DECIMAL(12, 3) NOT NULL,
    `received_qty` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `unit_cost` DECIMAL(12, 4) NOT NULL,

    INDEX `idx_poi_po`(`po_id`),
    INDEX `idx_poi_item`(`item_id`),
    PRIMARY KEY (`po_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `goods_receipts` (
    `grn_id` INTEGER NOT NULL AUTO_INCREMENT,
    `grn_number` VARCHAR(40) NOT NULL,
    `po_id` INTEGER NULL,
    `supplier_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `received_by` INTEGER NOT NULL,
    `received_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `notes` VARCHAR(255) NULL,

    UNIQUE INDEX `uq_grn_number`(`grn_number`),
    INDEX `idx_grn_po`(`po_id`),
    INDEX `idx_grn_sup`(`supplier_id`),
    INDEX `idx_grn_loc`(`location_id`),
    INDEX `idx_grn_staff`(`received_by`),
    PRIMARY KEY (`grn_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `goods_receipt_items` (
    `grn_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `grn_id` INTEGER NOT NULL,
    `po_item_id` INTEGER NULL,
    `item_id` INTEGER NOT NULL,
    `accepted_qty` DECIMAL(12, 3) NOT NULL,
    `rejected_qty` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `unit_cost` DECIMAL(12, 4) NOT NULL,

    INDEX `idx_grni_grn`(`grn_id`),
    INDEX `idx_grni_poi`(`po_item_id`),
    INDEX `idx_grni_item`(`item_id`),
    PRIMARY KEY (`grn_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_transfers` (
    `transfer_id` INTEGER NOT NULL AUTO_INCREMENT,
    `transfer_number` VARCHAR(40) NOT NULL,
    `from_location_id` INTEGER NOT NULL,
    `to_location_id` INTEGER NOT NULL,
    `status` ENUM('requested', 'approved', 'in_transit', 'received', 'discrepancy_resolved', 'cancelled') NOT NULL DEFAULT 'requested',
    `requested_by` INTEGER NOT NULL,
    `approved_by` INTEGER NULL,
    `dispatched_by` INTEGER NULL,
    `received_by` INTEGER NULL,
    `dispatched_at` DATETIME(0) NULL,
    `received_at` DATETIME(0) NULL,
    `notes` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_st_number`(`transfer_number`),
    INDEX `idx_st_from`(`from_location_id`),
    INDEX `idx_st_to`(`to_location_id`),
    INDEX `idx_st_req`(`requested_by`),
    INDEX `idx_st_app`(`approved_by`),
    INDEX `idx_st_disp`(`dispatched_by`),
    INDEX `idx_st_rec`(`received_by`),
    PRIMARY KEY (`transfer_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_transfer_items` (
    `transfer_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `transfer_id` INTEGER NOT NULL,
    `item_id` INTEGER NOT NULL,
    `requested_qty` DECIMAL(12, 3) NOT NULL,
    `dispatched_qty` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `received_qty` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `damaged_qty` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
    `unit_cost_snapshot` DECIMAL(12, 4) NULL,

    INDEX `idx_sti_xfer`(`transfer_id`),
    INDEX `idx_sti_item`(`item_id`),
    PRIMARY KEY (`transfer_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recipes` (
    `recipe_id` INTEGER NOT NULL AUTO_INCREMENT,
    `recipe_group_code` VARCHAR(40) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `is_current` BOOLEAN NOT NULL DEFAULT true,
    `name` VARCHAR(120) NOT NULL,
    `yield_quantity` DECIMAL(10, 3) NOT NULL DEFAULT 1.000,
    `yield_unit_id` INTEGER NOT NULL,
    `produces_item_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `notes` VARCHAR(255) NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_rec_yield_unit`(`yield_unit_id`),
    INDEX `idx_rec_produces`(`produces_item_id`),
    INDEX `idx_rec_staff`(`created_by`),
    UNIQUE INDEX `uq_rec_group_ver`(`recipe_group_code`, `version`),
    PRIMARY KEY (`recipe_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recipe_ingredients` (
    `ingredient_id` INTEGER NOT NULL AUTO_INCREMENT,
    `recipe_id` INTEGER NOT NULL,
    `line_number` INTEGER NOT NULL,
    `item_id` INTEGER NULL,
    `sub_recipe_id` INTEGER NULL,
    `quantity` DECIMAL(12, 4) NOT NULL,
    `unit_id` INTEGER NOT NULL,
    `waste_factor_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    `substitution_group` VARCHAR(40) NULL,
    `is_optional` BOOLEAN NOT NULL DEFAULT false,

    INDEX `idx_ri_item`(`item_id`),
    INDEX `idx_ri_subrec`(`sub_recipe_id`),
    INDEX `idx_ri_unit`(`unit_id`),
    UNIQUE INDEX `uq_ri_rec_line`(`recipe_id`, `line_number`),
    PRIMARY KEY (`ingredient_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recipe_cost_snapshots` (
    `snapshot_id` INTEGER NOT NULL AUTO_INCREMENT,
    `recipe_id` INTEGER NOT NULL,
    `location_id` INTEGER NOT NULL,
    `total_cost` DECIMAL(12, 4) NOT NULL,
    `portion_cost` DECIMAL(12, 4) NOT NULL,
    `calculated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_rcs_rec_loc_date`(`recipe_id`, `location_id`, `calculated_at`),
    INDEX `idx_rcs_loc`(`location_id`),
    PRIMARY KEY (`snapshot_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inventory_items` ADD CONSTRAINT `fk_ii_base_unit` FOREIGN KEY (`base_unit_id`) REFERENCES `units_of_measure`(`unit_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `fk_sb_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `fk_sb_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_sm_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_sm_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_sm_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`supplier_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `fk_sm_staff` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_counts` ADD CONSTRAINT `fk_sc_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_counts` ADD CONSTRAINT `fk_sc_counted` FOREIGN KEY (`counted_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_counts` ADD CONSTRAINT `fk_sc_approved` FOREIGN KEY (`approved_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_count_items` ADD CONSTRAINT `fk_sci_count` FOREIGN KEY (`count_id`) REFERENCES `stock_counts`(`count_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_count_items` ADD CONSTRAINT `fk_sci_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `fk_po_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`supplier_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `fk_po_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `fk_po_ordered` FOREIGN KEY (`ordered_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_orders` ADD CONSTRAINT `fk_po_approved` FOREIGN KEY (`approved_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_order_items` ADD CONSTRAINT `fk_poi_po` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders`(`po_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `purchase_order_items` ADD CONSTRAINT `fk_poi_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipts` ADD CONSTRAINT `fk_grn_po` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders`(`po_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipts` ADD CONSTRAINT `fk_grn_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`supplier_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipts` ADD CONSTRAINT `fk_grn_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipts` ADD CONSTRAINT `fk_grn_staff` FOREIGN KEY (`received_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipt_items` ADD CONSTRAINT `fk_grni_grn` FOREIGN KEY (`grn_id`) REFERENCES `goods_receipts`(`grn_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipt_items` ADD CONSTRAINT `fk_grni_poi` FOREIGN KEY (`po_item_id`) REFERENCES `purchase_order_items`(`po_item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `goods_receipt_items` ADD CONSTRAINT `fk_grni_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_from` FOREIGN KEY (`from_location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_to` FOREIGN KEY (`to_location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_req` FOREIGN KEY (`requested_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_app` FOREIGN KEY (`approved_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_disp` FOREIGN KEY (`dispatched_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfers` ADD CONSTRAINT `fk_st_rec` FOREIGN KEY (`received_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfer_items` ADD CONSTRAINT `fk_sti_xfer` FOREIGN KEY (`transfer_id`) REFERENCES `stock_transfers`(`transfer_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stock_transfer_items` ADD CONSTRAINT `fk_sti_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipes` ADD CONSTRAINT `fk_rec_yield_unit` FOREIGN KEY (`yield_unit_id`) REFERENCES `units_of_measure`(`unit_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipes` ADD CONSTRAINT `fk_rec_produces` FOREIGN KEY (`produces_item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipes` ADD CONSTRAINT `fk_rec_staff` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_ingredients` ADD CONSTRAINT `fk_ri_rec` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`recipe_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_ingredients` ADD CONSTRAINT `fk_ri_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_ingredients` ADD CONSTRAINT `fk_ri_subrec` FOREIGN KEY (`sub_recipe_id`) REFERENCES `recipes`(`recipe_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_ingredients` ADD CONSTRAINT `fk_ri_unit` FOREIGN KEY (`unit_id`) REFERENCES `units_of_measure`(`unit_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_cost_snapshots` ADD CONSTRAINT `fk_rcs_rec` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`recipe_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `recipe_cost_snapshots` ADD CONSTRAINT `fk_rcs_loc` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

