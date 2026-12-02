-- AlterTable
ALTER TABLE `invoice_items` ADD COLUMN `dining_order_id` INTEGER NULL,
    ADD COLUMN `dining_order_item_id` INTEGER NULL,
    MODIFY `item_type` ENUM('room', 'service', 'penalty', 'other', 'dining') NOT NULL;

-- AlterTable
ALTER TABLE `invoices` ADD COLUMN `dining_order_id` INTEGER NULL,
    ADD COLUMN `invoice_source` ENUM('room_folio', 'dining_direct') NOT NULL DEFAULT 'room_folio',
    MODIFY `reservation_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `payments` ADD COLUMN `dining_order_id` INTEGER NULL,
    ADD COLUMN `idempotency_key` VARCHAR(64) NULL,
    ADD COLUMN `parent_payment_id` INTEGER NULL,
    ADD COLUMN `payment_type` ENUM('payment', 'refund', 'void') NOT NULL DEFAULT 'payment',
    ADD COLUMN `refund_reason` VARCHAR(255) NULL,
    MODIFY `reservation_id` INTEGER NULL;

-- CreateTable
CREATE TABLE `accounting_periods` (
    `period_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(64) NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `status` ENUM('open', 'closed', 'locked') NOT NULL DEFAULT 'open',
    `closed_by` INTEGER NULL,
    `closed_at` DATETIME(0) NULL,
    `locked_by` INTEGER NULL,
    `locked_at` DATETIME(0) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_ap_code`(`code`),
    INDEX `idx_ap_dates`(`start_date`, `end_date`),
    INDEX `idx_ap_status`(`status`),
    PRIMARY KEY (`period_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chart_of_accounts` (
    `account_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(20) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `account_type` ENUM('asset', 'liability', 'equity', 'revenue', 'expense') NOT NULL,
    `normal_balance` ENUM('debit', 'credit') NOT NULL,
    `parent_account_id` INTEGER NULL,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_coa_code`(`code`),
    INDEX `idx_coa_type`(`account_type`),
    INDEX `idx_coa_parent`(`parent_account_id`),
    PRIMARY KEY (`account_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `journal_entries` (
    `entry_id` INTEGER NOT NULL AUTO_INCREMENT,
    `entry_number` VARCHAR(40) NOT NULL,
    `entry_date` DATE NOT NULL,
    `period_id` INTEGER NOT NULL,
    `source_type` VARCHAR(40) NOT NULL,
    `source_id` INTEGER NULL,
    `description` VARCHAR(255) NOT NULL,
    `status` ENUM('posted', 'reversed') NOT NULL DEFAULT 'posted',
    `reverses_entry_id` INTEGER NULL,
    `reversed_by_entry_id` INTEGER NULL,
    `reversed_at` DATETIME(0) NULL,
    `idempotency_key` VARCHAR(64) NOT NULL,
    `posted_by` INTEGER NOT NULL,
    `posted_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_je_number`(`entry_number`),
    UNIQUE INDEX `uq_je_reverses`(`reverses_entry_id`),
    UNIQUE INDEX `uq_je_reversed_by`(`reversed_by_entry_id`),
    UNIQUE INDEX `uq_je_idempotency`(`idempotency_key`),
    INDEX `idx_je_period_date`(`period_id`, `entry_date`),
    INDEX `idx_je_source`(`source_type`, `source_id`),
    PRIMARY KEY (`entry_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `journal_lines` (
    `line_id` INTEGER NOT NULL AUTO_INCREMENT,
    `entry_id` INTEGER NOT NULL,
    `line_number` INTEGER NOT NULL,
    `account_id` INTEGER NOT NULL,
    `debit` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `credit` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `description` VARCHAR(255) NULL,

    INDEX `idx_jl_account`(`account_id`),
    UNIQUE INDEX `uq_jl_entry_line`(`entry_id`, `line_number`),
    PRIMARY KEY (`line_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_rates` (
    `tax_rate_id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `rate_percent` DECIMAL(5, 2) NOT NULL,
    `liability_account_id` INTEGER NOT NULL,
    `applies_to` VARCHAR(40) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_tr_code`(`code`),
    INDEX `idx_tr_account`(`liability_account_id`),
    PRIMARY KEY (`tax_rate_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `uq_ii_dining_order_item` ON `invoice_items`(`dining_order_item_id`);

-- CreateIndex
CREATE INDEX `idx_ii_dining_order` ON `invoice_items`(`dining_order_id`);

-- CreateIndex
CREATE UNIQUE INDEX `uq_invoices_dining_order` ON `invoices`(`dining_order_id`);

-- CreateIndex
CREATE UNIQUE INDEX `uq_pay_idempotency` ON `payments`(`idempotency_key`);

-- CreateIndex
CREATE INDEX `idx_pay_dining_order` ON `payments`(`dining_order_id`);

-- CreateIndex
CREATE INDEX `idx_pay_parent` ON `payments`(`parent_payment_id`);

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `fk_pay_parent` FOREIGN KEY (`parent_payment_id`) REFERENCES `payments`(`payment_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `accounting_periods` ADD CONSTRAINT `fk_ap_closed_by` FOREIGN KEY (`closed_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `accounting_periods` ADD CONSTRAINT `fk_ap_locked_by` FOREIGN KEY (`locked_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `chart_of_accounts` ADD CONSTRAINT `fk_coa_parent` FOREIGN KEY (`parent_account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `journal_entries` ADD CONSTRAINT `fk_je_period` FOREIGN KEY (`period_id`) REFERENCES `accounting_periods`(`period_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `journal_entries` ADD CONSTRAINT `fk_je_posted_by` FOREIGN KEY (`posted_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `journal_lines` ADD CONSTRAINT `fk_jl_entry` FOREIGN KEY (`entry_id`) REFERENCES `journal_entries`(`entry_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `journal_lines` ADD CONSTRAINT `fk_jl_account` FOREIGN KEY (`account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `tax_rates` ADD CONSTRAINT `fk_tr_account` FOREIGN KEY (`liability_account_id`) REFERENCES `chart_of_accounts`(`account_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

