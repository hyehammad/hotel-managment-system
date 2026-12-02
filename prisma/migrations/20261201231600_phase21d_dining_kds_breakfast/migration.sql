-- AlterTable
ALTER TABLE `reservations` ADD COLUMN `breakfast_adults` TINYINT NOT NULL DEFAULT 0,
    ADD COLUMN `breakfast_children` TINYINT NOT NULL DEFAULT 0,
    ADD COLUMN `includes_breakfast` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `dining_outlets` (
    `outlet_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `outlet_type` ENUM('all_day_dining', 'breakfast', 'food_court', 'room_service', 'cafe_lounge', 'specialty') NOT NULL,
    `inventory_location_id` INTEGER NOT NULL,
    `service_charge_pct` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    `tax_rate_id` INTEGER NULL,
    `operating_hours` VARCHAR(100) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_do_code`(`code`),
    INDEX `idx_do_loc`(`inventory_location_id`),
    INDEX `idx_do_tax`(`tax_rate_id`),
    PRIMARY KEY (`outlet_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `food_court_counters` (
    `counter_id` INTEGER NOT NULL AUTO_INCREMENT,
    `outlet_id` INTEGER NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `inventory_location_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_fcc_code`(`code`),
    INDEX `idx_fcc_outlet`(`outlet_id`),
    INDEX `idx_fcc_loc`(`inventory_location_id`),
    PRIMARY KEY (`counter_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_categories` (
    `category_id` INTEGER NOT NULL AUTO_INCREMENT,
    `outlet_id` INTEGER NOT NULL,
    `counter_id` INTEGER NULL,
    `name` VARCHAR(80) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `idx_mc_outlet`(`outlet_id`),
    INDEX `idx_mc_counter`(`counter_id`),
    PRIMARY KEY (`category_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_items` (
    `menu_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `outlet_id` INTEGER NOT NULL,
    `counter_id` INTEGER NULL,
    `category_id` INTEGER NOT NULL,
    `sku` VARCHAR(40) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(255) NULL,
    `base_price` DECIMAL(10, 2) NOT NULL,
    `recipe_id` INTEGER NULL,
    `station_id` INTEGER NULL,
    `is_available` BOOLEAN NOT NULL DEFAULT true,
    `is_sold_out` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_mi_sku`(`sku`),
    INDEX `idx_mi_outlet`(`outlet_id`),
    INDEX `idx_mi_counter`(`counter_id`),
    INDEX `idx_mi_cat`(`category_id`),
    INDEX `idx_mi_recipe`(`recipe_id`),
    INDEX `idx_mi_station`(`station_id`),
    PRIMARY KEY (`menu_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_item_variants` (
    `variant_id` INTEGER NOT NULL AUTO_INCREMENT,
    `menu_item_id` INTEGER NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `price_delta` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `recipe_id` INTEGER NULL,
    `is_available` BOOLEAN NOT NULL DEFAULT true,

    INDEX `idx_miv_item`(`menu_item_id`),
    INDEX `idx_miv_recipe`(`recipe_id`),
    PRIMARY KEY (`variant_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dining_orders` (
    `order_id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_number` VARCHAR(40) NOT NULL,
    `outlet_id` INTEGER NOT NULL,
    `counter_id` INTEGER NULL,
    `order_type` ENUM('dine_in', 'takeaway', 'room_service', 'breakfast', 'food_court') NOT NULL,
    `settlement_mode` ENUM('direct_pay', 'room_folio', 'complimentary', 'breakfast_entitlement') NOT NULL,
    `status` ENUM('open', 'sent_to_kitchen', 'in_prep', 'ready', 'served', 'settled', 'cancelled') NOT NULL DEFAULT 'open',
    `stay_id` INTEGER NULL,
    `guest_id` INTEGER NULL,
    `room_number` VARCHAR(10) NULL,
    `table_number` VARCHAR(20) NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `service_charge` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `tax_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `folio_posted_at` DATETIME(0) NULL,
    `cancel_reason` VARCHAR(255) NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_dord_number`(`order_number`),
    INDEX `idx_dord_outlet`(`outlet_id`),
    INDEX `idx_dord_counter`(`counter_id`),
    INDEX `idx_dord_stay`(`stay_id`),
    INDEX `idx_dord_guest`(`guest_id`),
    INDEX `idx_dord_staff`(`created_by`),
    INDEX `idx_dord_status`(`status`),
    PRIMARY KEY (`order_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dining_order_items` (
    `order_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NOT NULL,
    `menu_item_id` INTEGER NOT NULL,
    `variant_id` INTEGER NULL,
    `recipe_id_snapshot` INTEGER NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `line_total` DECIMAL(10, 2) NOT NULL,
    `customization_notes` VARCHAR(255) NULL,
    `is_complimentary` BOOLEAN NOT NULL DEFAULT false,
    `inventory_deducted_at` DATETIME(0) NULL,
    `cogs_snapshot` DECIMAL(12, 4) NULL,

    INDEX `idx_doi_order`(`order_id`),
    INDEX `idx_doi_item`(`menu_item_id`),
    INDEX `idx_doi_var`(`variant_id`),
    PRIMARY KEY (`order_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `guest_memberships` (
    `membership_id` INTEGER NOT NULL AUTO_INCREMENT,
    `guest_id` INTEGER NOT NULL,
    `tier_code` VARCHAR(30) NOT NULL,
    `complimentary_breakfast` BOOLEAN NOT NULL DEFAULT false,
    `discount_percent` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `valid_until` DATE NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_gm_guest`(`guest_id`),
    PRIMARY KEY (`membership_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `breakfast_redemptions` (
    `redemption_id` INTEGER NOT NULL AUTO_INCREMENT,
    `stay_id` INTEGER NOT NULL,
    `redemption_date` DATE NOT NULL,
    `guest_slot` INTEGER NOT NULL,
    `dining_order_id` INTEGER NULL,
    `redeemed_by` INTEGER NOT NULL,
    `redeemed_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_br_order`(`dining_order_id`),
    INDEX `idx_br_staff`(`redeemed_by`),
    UNIQUE INDEX `uq_br_stay_date_slot`(`stay_id`, `redemption_date`, `guest_slot`),
    PRIMARY KEY (`redemption_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kitchen_stations` (
    `station_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `outlet_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `uq_ks_code`(`code`),
    INDEX `idx_ks_outlet`(`outlet_id`),
    PRIMARY KEY (`station_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kitchen_tickets` (
    `ticket_id` INTEGER NOT NULL AUTO_INCREMENT,
    `ticket_number` VARCHAR(40) NOT NULL,
    `order_id` INTEGER NOT NULL,
    `station_id` INTEGER NOT NULL,
    `priority` ENUM('normal', 'rush', 'vip') NOT NULL DEFAULT 'normal',
    `status` ENUM('queued', 'preparing', 'ready', 'served', 'cancelled') NOT NULL DEFAULT 'queued',
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `started_at` DATETIME(0) NULL,
    `ready_at` DATETIME(0) NULL,
    `served_at` DATETIME(0) NULL,

    UNIQUE INDEX `uq_kt_number`(`ticket_number`),
    INDEX `idx_kt_order`(`order_id`),
    INDEX `idx_kt_station_status`(`station_id`, `status`),
    PRIMARY KEY (`ticket_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kitchen_ticket_items` (
    `ticket_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `ticket_id` INTEGER NOT NULL,
    `order_item_id` INTEGER NOT NULL,
    `status` ENUM('queued', 'preparing', 'ready', 'served', 'cancelled') NOT NULL DEFAULT 'queued',
    `notes` VARCHAR(255) NULL,
    `started_at` DATETIME(0) NULL,
    `ready_at` DATETIME(0) NULL,

    UNIQUE INDEX `uq_kti_order_item`(`order_item_id`),
    INDEX `idx_kti_ticket`(`ticket_id`),
    PRIMARY KEY (`ticket_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `dining_outlets` ADD CONSTRAINT `fk_do_loc` FOREIGN KEY (`inventory_location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_outlets` ADD CONSTRAINT `fk_do_tax` FOREIGN KEY (`tax_rate_id`) REFERENCES `tax_rates`(`tax_rate_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `food_court_counters` ADD CONSTRAINT `fk_fcc_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `dining_outlets`(`outlet_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `food_court_counters` ADD CONSTRAINT `fk_fcc_loc` FOREIGN KEY (`inventory_location_id`) REFERENCES `inventory_locations`(`location_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_categories` ADD CONSTRAINT `fk_mc_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `dining_outlets`(`outlet_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_categories` ADD CONSTRAINT `fk_mc_counter` FOREIGN KEY (`counter_id`) REFERENCES `food_court_counters`(`counter_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `fk_mi_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `dining_outlets`(`outlet_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `fk_mi_counter` FOREIGN KEY (`counter_id`) REFERENCES `food_court_counters`(`counter_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `fk_mi_cat` FOREIGN KEY (`category_id`) REFERENCES `menu_categories`(`category_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `fk_mi_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`recipe_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `fk_mi_station` FOREIGN KEY (`station_id`) REFERENCES `kitchen_stations`(`station_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_item_variants` ADD CONSTRAINT `fk_miv_item` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`menu_item_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `menu_item_variants` ADD CONSTRAINT `fk_miv_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`recipe_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_orders` ADD CONSTRAINT `fk_dord_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `dining_outlets`(`outlet_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_orders` ADD CONSTRAINT `fk_dord_counter` FOREIGN KEY (`counter_id`) REFERENCES `food_court_counters`(`counter_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_orders` ADD CONSTRAINT `fk_dord_stay` FOREIGN KEY (`stay_id`) REFERENCES `stays`(`stay_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_orders` ADD CONSTRAINT `fk_dord_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests`(`guest_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_orders` ADD CONSTRAINT `fk_dord_staff` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_order_items` ADD CONSTRAINT `fk_doi_order` FOREIGN KEY (`order_id`) REFERENCES `dining_orders`(`order_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_order_items` ADD CONSTRAINT `fk_doi_item` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`menu_item_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `dining_order_items` ADD CONSTRAINT `fk_doi_var` FOREIGN KEY (`variant_id`) REFERENCES `menu_item_variants`(`variant_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `guest_memberships` ADD CONSTRAINT `fk_gm_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests`(`guest_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `breakfast_redemptions` ADD CONSTRAINT `fk_br_stay` FOREIGN KEY (`stay_id`) REFERENCES `stays`(`stay_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `breakfast_redemptions` ADD CONSTRAINT `fk_br_order` FOREIGN KEY (`dining_order_id`) REFERENCES `dining_orders`(`order_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `breakfast_redemptions` ADD CONSTRAINT `fk_br_staff` FOREIGN KEY (`redeemed_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `kitchen_stations` ADD CONSTRAINT `fk_ks_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `dining_outlets`(`outlet_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `kitchen_tickets` ADD CONSTRAINT `fk_kt_order` FOREIGN KEY (`order_id`) REFERENCES `dining_orders`(`order_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `kitchen_tickets` ADD CONSTRAINT `fk_kt_station` FOREIGN KEY (`station_id`) REFERENCES `kitchen_stations`(`station_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `kitchen_ticket_items` ADD CONSTRAINT `fk_kti_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `kitchen_tickets`(`ticket_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `kitchen_ticket_items` ADD CONSTRAINT `fk_kti_oi` FOREIGN KEY (`order_item_id`) REFERENCES `dining_order_items`(`order_item_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

