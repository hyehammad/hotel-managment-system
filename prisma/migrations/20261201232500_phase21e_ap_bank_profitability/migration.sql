-- AlterTable
ALTER TABLE `housekeeping_tasks` ADD COLUMN `estimated_minutes` INTEGER NULL,
    ADD COLUMN `labor_cost` DECIMAL(10, 2) NULL,
    ADD COLUMN `task_category` VARCHAR(30) NOT NULL DEFAULT 'turnover';

-- CreateTable
CREATE TABLE `vendor_bills` (
    `bill_id` INTEGER NOT NULL AUTO_INCREMENT,
    `supplier_id` INTEGER NOT NULL,
    `bill_number` VARCHAR(60) NOT NULL,
    `bill_type` ENUM('invoice', 'credit_note') NOT NULL DEFAULT 'invoice',
    `po_id` INTEGER NULL,
    `grn_id` INTEGER NULL,
    `bill_date` DATE NOT NULL,
    `due_date` DATE NOT NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL,
    `tax_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12, 2) NOT NULL,
    `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `status` ENUM('draft', 'approved', 'posted', 'partially_paid', 'paid', 'void') NOT NULL DEFAULT 'draft',
    `parent_bill_id` INTEGER NULL,
    `idempotency_key` VARCHAR(64) NOT NULL,
    `notes` VARCHAR(255) NULL,
    `created_by` INTEGER NOT NULL,
    `approved_by` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_vb_idempotency`(`idempotency_key`),
    INDEX `idx_vb_due_status`(`due_date`, `status`),
    INDEX `idx_vb_created`(`created_by`),
    INDEX `idx_vb_approved`(`approved_by`),
    UNIQUE INDEX `uq_vb_sup_num`(`supplier_id`, `bill_number`),
    PRIMARY KEY (`bill_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_bill_items` (
    `bill_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `bill_id` INTEGER NOT NULL,
    `grn_item_id` INTEGER NULL,
    `account_id` INTEGER NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `quantity` DECIMAL(12, 3) NOT NULL,
    `unit_cost` DECIMAL(12, 4) NOT NULL,
    `line_total` DECIMAL(12, 2) NOT NULL,

    INDEX `idx_vbi_bill`(`bill_id`),
    INDEX `idx_vbi_acc`(`account_id`),
    PRIMARY KEY (`bill_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_payments` (
    `vendor_payment_id` INTEGER NOT NULL AUTO_INCREMENT,
    `supplier_id` INTEGER NOT NULL,
    `payment_date` DATE NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `method` ENUM('cash', 'card', 'bank_transfer', 'online', 'cheque') NOT NULL,
    `reference_no` VARCHAR(80) NULL,
    `idempotency_key` VARCHAR(64) NOT NULL,
    `paid_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_vp_idempotency`(`idempotency_key`),
    INDEX `idx_vp_sup`(`supplier_id`),
    INDEX `idx_vp_staff`(`paid_by`),
    PRIMARY KEY (`vendor_payment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vendor_payment_allocations` (
    `allocation_id` INTEGER NOT NULL AUTO_INCREMENT,
    `vendor_payment_id` INTEGER NOT NULL,
    `bill_id` INTEGER NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,

    INDEX `idx_vpa_bill`(`bill_id`),
    UNIQUE INDEX `uq_vpa_vp_bill`(`vendor_payment_id`, `bill_id`),
    PRIMARY KEY (`allocation_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_accounts` (
    `bank_account_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `account_number_last4` VARCHAR(4) NOT NULL,
    `gl_account_id` INTEGER NOT NULL,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'PKR',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_ba_code`(`code`),
    INDEX `idx_ba_gl`(`gl_account_id`),
    PRIMARY KEY (`bank_account_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_statements` (
    `statement_id` INTEGER NOT NULL AUTO_INCREMENT,
    `bank_account_id` INTEGER NOT NULL,
    `statement_date` DATE NOT NULL,
    `opening_balance` DECIMAL(12, 2) NOT NULL,
    `closing_balance` DECIMAL(12, 2) NOT NULL,
    `format` VARCHAR(20) NOT NULL DEFAULT 'csv',
    `import_hash` VARCHAR(64) NOT NULL,
    `status` ENUM('imported', 'in_progress', 'reconciled') NOT NULL DEFAULT 'imported',
    `imported_by` INTEGER NOT NULL,
    `reconciled_by` INTEGER NULL,
    `reconciled_at` DATETIME(0) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_bs_hash`(`import_hash`),
    INDEX `idx_bs_ba`(`bank_account_id`),
    INDEX `idx_bs_imp`(`imported_by`),
    INDEX `idx_bs_rec`(`reconciled_by`),
    PRIMARY KEY (`statement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bank_statement_lines` (
    `line_id` INTEGER NOT NULL AUTO_INCREMENT,
    `statement_id` INTEGER NOT NULL,
    `txn_date` DATE NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `reference_no` VARCHAR(80) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `external_txn_id` VARCHAR(80) NULL,
    `match_status` ENUM('unmatched', 'matched', 'partially_matched', 'adjusted') NOT NULL DEFAULT 'unmatched',
    `matched_payment_id` INTEGER NULL,
    `matched_vendor_payment_id` INTEGER NULL,
    `matched_journal_entry_id` INTEGER NULL,
    `adjustment_journal_entry_id` INTEGER NULL,

    INDEX `idx_bsl_status`(`statement_id`, `match_status`),
    UNIQUE INDEX `uq_bsl_stmt_ext`(`statement_id`, `external_txn_id`),
    PRIMARY KEY (`line_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `room_direct_costs` (
    `cost_id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_id` INTEGER NOT NULL,
    `stay_id` INTEGER NULL,
    `cost_date` DATE NOT NULL,
    `source_type` VARCHAR(40) NOT NULL,
    `source_id` INTEGER NULL,
    `description` VARCHAR(255) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_rdc_room_date`(`room_id`, `cost_date`),
    INDEX `idx_rdc_staff`(`created_by`),
    PRIMARY KEY (`cost_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cost_allocation_rules` (
    `rule_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `cost_pool_account_id` INTEGER NOT NULL,
    `allocation_basis` ENUM('per_occupied_night', 'equal_room_share', 'per_floor') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `uq_car_code`(`code`),
    INDEX `idx_car_acc`(`cost_pool_account_id`),
    PRIMARY KEY (`rule_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `room_allocated_costs` (
    `allocated_id` INTEGER NOT NULL AUTO_INCREMENT,
    `period_id` INTEGER NOT NULL,
    `room_id` INTEGER NOT NULL,
    `rule_id` INTEGER NOT NULL,
    `allocated_amount` DECIMAL(12, 2) NOT NULL,
    `basis_units` DECIMAL(12, 4) NOT NULL,
    `computed_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_rac_room`(`room_id`),
    INDEX `idx_rac_rule`(`rule_id`),
    UNIQUE INDEX `uq_rac_period_room_rule`(`period_id`, `room_id`, `rule_id`),
    PRIMARY KEY (`allocated_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vendor_bills` ADD CONSTRAINT `fk_vb_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`supplier_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_bills` ADD CONSTRAINT `fk_vb_created` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_bills` ADD CONSTRAINT `fk_vb_approved` FOREIGN KEY (`approved_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_bill_items` ADD CONSTRAINT `fk_vbi_bill` FOREIGN KEY (`bill_id`) REFERENCES `vendor_bills`(`bill_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_bill_items` ADD CONSTRAINT `fk_vbi_acc` FOREIGN KEY (`account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_payments` ADD CONSTRAINT `fk_vp_sup` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`supplier_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_payments` ADD CONSTRAINT `fk_vp_staff` FOREIGN KEY (`paid_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_payment_allocations` ADD CONSTRAINT `fk_vpa_vp` FOREIGN KEY (`vendor_payment_id`) REFERENCES `vendor_payments`(`vendor_payment_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `vendor_payment_allocations` ADD CONSTRAINT `fk_vpa_bill` FOREIGN KEY (`bill_id`) REFERENCES `vendor_bills`(`bill_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bank_accounts` ADD CONSTRAINT `fk_ba_gl` FOREIGN KEY (`gl_account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bank_statements` ADD CONSTRAINT `fk_bs_ba` FOREIGN KEY (`bank_account_id`) REFERENCES `bank_accounts`(`bank_account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bank_statements` ADD CONSTRAINT `fk_bs_imp` FOREIGN KEY (`imported_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bank_statements` ADD CONSTRAINT `fk_bs_rec` FOREIGN KEY (`reconciled_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `bank_statement_lines` ADD CONSTRAINT `fk_bsl_stmt` FOREIGN KEY (`statement_id`) REFERENCES `bank_statements`(`statement_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_direct_costs` ADD CONSTRAINT `fk_rdc_room` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_direct_costs` ADD CONSTRAINT `fk_rdc_staff` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `cost_allocation_rules` ADD CONSTRAINT `fk_car_acc` FOREIGN KEY (`cost_pool_account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_allocated_costs` ADD CONSTRAINT `fk_rac_period` FOREIGN KEY (`period_id`) REFERENCES `accounting_periods`(`period_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_allocated_costs` ADD CONSTRAINT `fk_rac_room` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_allocated_costs` ADD CONSTRAINT `fk_rac_rule` FOREIGN KEY (`rule_id`) REFERENCES `cost_allocation_rules`(`rule_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

