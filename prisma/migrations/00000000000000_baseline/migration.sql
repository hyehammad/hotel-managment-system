-- CreateTable
CREATE TABLE `amenities` (
    `amenity_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,

    UNIQUE INDEX `uq_amenities_name`(`name`),
    PRIMARY KEY (`amenity_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `feedback` (
    `feedback_id` INTEGER NOT NULL AUTO_INCREMENT,
    `stay_id` INTEGER NOT NULL,
    `rating` TINYINT NOT NULL,
    `comments` TEXT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_feedback_stay`(`stay_id`),
    PRIMARY KEY (`feedback_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `guests` (
    `guest_id` INTEGER NOT NULL AUTO_INCREMENT,
    `first_name` VARCHAR(50) NOT NULL,
    `last_name` VARCHAR(50) NOT NULL,
    `gender` ENUM('M', 'F', 'Other') NULL,
    `date_of_birth` DATE NULL,
    `email` VARCHAR(100) NULL,
    `phone` VARCHAR(20) NOT NULL,
    `nationality` VARCHAR(50) NULL,
    `address` VARCHAR(255) NULL,
    `city` VARCHAR(50) NULL,
    `id_type` ENUM('CNIC', 'Passport', 'License', 'Other') NULL,
    `id_number` VARCHAR(50) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_guests_email`(`email`),
    INDEX `idx_guests_phone`(`phone`),
    UNIQUE INDEX `uq_guests_id`(`id_type`, `id_number`),
    PRIMARY KEY (`guest_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `housekeeping_tasks` (
    `task_id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_id` INTEGER NOT NULL,
    `assigned_to` INTEGER NULL,
    `status` ENUM('pending', 'in_progress', 'done') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `completed_at` DATETIME(0) NULL,
    `notes` VARCHAR(255) NULL,

    INDEX `fk_hk_assigned_to`(`assigned_to`),
    INDEX `fk_hk_room`(`room_id`),
    INDEX `idx_hk_status`(`status`),
    PRIMARY KEY (`task_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_items` (
    `item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoice_id` INTEGER NOT NULL,
    `item_type` ENUM('room', 'service', 'penalty', 'other') NOT NULL,
    `stay_id` INTEGER NULL,
    `order_id` INTEGER NULL,
    `description` VARCHAR(255) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unit_price` DECIMAL(10, 2) NOT NULL,

    UNIQUE INDEX `uq_ii_stay`(`stay_id`),
    UNIQUE INDEX `uq_ii_order`(`order_id`),
    INDEX `fk_ii_invoice`(`invoice_id`),
    PRIMARY KEY (`item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `invoice_id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `issue_date` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `subtotal` DECIMAL(10, 2) NOT NULL,
    `tax_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('issued', 'paid') NOT NULL DEFAULT 'issued',
    `generated_by` INTEGER NOT NULL,

    UNIQUE INDEX `uq_invoices_reservation`(`reservation_id`),
    INDEX `fk_inv_generated_by`(`generated_by`),
    PRIMARY KEY (`invoice_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `payment_id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `method` ENUM('cash', 'card', 'bank_transfer', 'online', 'cheque') NOT NULL,
    `transaction_ref` VARCHAR(100) NULL,
    `processed_by` INTEGER NOT NULL,
    `paid_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `fk_pay_processed_by`(`processed_by`),
    INDEX `idx_pay_res_paid`(`reservation_id`, `paid_at`),
    PRIMARY KEY (`payment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservation_rooms` (
    `reservation_room_id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_id` INTEGER NOT NULL,
    `room_id` INTEGER NOT NULL,
    `rate_per_night` DECIMAL(10, 2) NOT NULL,

    INDEX `fk_rr_room`(`room_id`),
    UNIQUE INDEX `uq_rr_reservation_room`(`reservation_id`, `room_id`),
    PRIMARY KEY (`reservation_room_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reservations` (
    `reservation_id` INTEGER NOT NULL AUTO_INCREMENT,
    `guest_id` INTEGER NOT NULL,
    `created_by` INTEGER NULL,
    `source` ENUM('walk_in', 'phone', 'online') NOT NULL DEFAULT 'walk_in',
    `check_in_date` DATE NOT NULL,
    `check_out_date` DATE NOT NULL,
    `adults` TINYINT NOT NULL,
    `children` TINYINT NOT NULL DEFAULT 0,
    `status` ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show') NOT NULL DEFAULT 'pending',
    `special_requests` TEXT NULL,
    `cancel_reason` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `fk_res_created_by`(`created_by`),
    INDEX `fk_res_guest`(`guest_id`),
    INDEX `idx_res_dates`(`check_in_date`, `check_out_date`),
    INDEX `idx_res_status`(`status`),
    PRIMARY KEY (`reservation_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `role_id` INTEGER NOT NULL AUTO_INCREMENT,
    `role_name` VARCHAR(50) NOT NULL,
    `description` VARCHAR(255) NULL,

    UNIQUE INDEX `uq_roles_name`(`role_name`),
    PRIMARY KEY (`role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `room_type_amenities` (
    `room_type_id` INTEGER NOT NULL,
    `amenity_id` INTEGER NOT NULL,

    INDEX `fk_rta_amenity`(`amenity_id`),
    PRIMARY KEY (`room_type_id`, `amenity_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `room_types` (
    `room_type_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `description` TEXT NULL,
    `base_price` DECIMAL(10, 2) NOT NULL,
    `max_adults` TINYINT NOT NULL,
    `max_children` TINYINT NOT NULL DEFAULT 0,
    `bed_type` VARCHAR(30) NULL,

    UNIQUE INDEX `uq_room_types_name`(`name`),
    PRIMARY KEY (`room_type_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rooms` (
    `room_id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_number` VARCHAR(10) NOT NULL,
    `floor` TINYINT NULL,
    `room_type_id` INTEGER NOT NULL,
    `status` ENUM('available', 'occupied', 'cleaning', 'maintenance') NOT NULL DEFAULT 'available',
    `notes` VARCHAR(255) NULL,

    UNIQUE INDEX `uq_rooms_number`(`room_number`),
    INDEX `fk_rooms_type`(`room_type_id`),
    INDEX `idx_rooms_status`(`status`),
    PRIMARY KEY (`room_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_orders` (
    `order_id` INTEGER NOT NULL AUTO_INCREMENT,
    `stay_id` INTEGER NOT NULL,
    `service_id` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('ordered', 'delivered', 'cancelled') NOT NULL DEFAULT 'ordered',
    `ordered_by` INTEGER NOT NULL,
    `ordered_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `fk_so_ordered_by`(`ordered_by`),
    INDEX `fk_so_service`(`service_id`),
    INDEX `fk_so_stay`(`stay_id`),
    PRIMARY KEY (`order_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `service_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `category` ENUM('restaurant', 'laundry', 'spa', 'transport', 'minibar', 'other') NOT NULL DEFAULT 'other',
    `price` DECIMAL(10, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `uq_services_name`(`name`),
    PRIMARY KEY (`service_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff` (
    `staff_id` INTEGER NOT NULL AUTO_INCREMENT,
    `role_id` INTEGER NOT NULL,
    `first_name` VARCHAR(50) NOT NULL,
    `last_name` VARCHAR(50) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `email` VARCHAR(100) NULL,
    `phone` VARCHAR(20) NULL,
    `hire_date` DATE NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_staff_username`(`username`),
    UNIQUE INDEX `uq_staff_email`(`email`),
    INDEX `fk_staff_role`(`role_id`),
    PRIMARY KEY (`staff_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stays` (
    `stay_id` INTEGER NOT NULL AUTO_INCREMENT,
    `reservation_room_id` INTEGER NOT NULL,
    `actual_check_in` DATETIME(0) NOT NULL,
    `actual_check_out` DATETIME(0) NULL,
    `checked_in_by` INTEGER NOT NULL,
    `checked_out_by` INTEGER NULL,

    UNIQUE INDEX `uq_stays_rr`(`reservation_room_id`),
    INDEX `fk_stays_in_by`(`checked_in_by`),
    INDEX `fk_stays_out_by`(`checked_out_by`),
    PRIMARY KEY (`stay_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `feedback` ADD CONSTRAINT `fk_fb_stay` FOREIGN KEY (`stay_id`) REFERENCES `stays`(`stay_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `housekeeping_tasks` ADD CONSTRAINT `fk_hk_assigned_to` FOREIGN KEY (`assigned_to`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `housekeeping_tasks` ADD CONSTRAINT `fk_hk_room` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `fk_ii_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`invoice_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `fk_ii_order` FOREIGN KEY (`order_id`) REFERENCES `service_orders`(`order_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `fk_ii_stay` FOREIGN KEY (`stay_id`) REFERENCES `stays`(`stay_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `fk_inv_generated_by` FOREIGN KEY (`generated_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `fk_inv_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`reservation_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `fk_pay_processed_by` FOREIGN KEY (`processed_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `fk_pay_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`reservation_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `reservation_rooms` ADD CONSTRAINT `fk_rr_reservation` FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`reservation_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `reservation_rooms` ADD CONSTRAINT `fk_rr_room` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `fk_res_created_by` FOREIGN KEY (`created_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `reservations` ADD CONSTRAINT `fk_res_guest` FOREIGN KEY (`guest_id`) REFERENCES `guests`(`guest_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_type_amenities` ADD CONSTRAINT `fk_rta_amenity` FOREIGN KEY (`amenity_id`) REFERENCES `amenities`(`amenity_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `room_type_amenities` ADD CONSTRAINT `fk_rta_room_type` FOREIGN KEY (`room_type_id`) REFERENCES `room_types`(`room_type_id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `rooms` ADD CONSTRAINT `fk_rooms_type` FOREIGN KEY (`room_type_id`) REFERENCES `room_types`(`room_type_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `fk_so_ordered_by` FOREIGN KEY (`ordered_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `fk_so_service` FOREIGN KEY (`service_id`) REFERENCES `services`(`service_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `service_orders` ADD CONSTRAINT `fk_so_stay` FOREIGN KEY (`stay_id`) REFERENCES `stays`(`stay_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `staff` ADD CONSTRAINT `fk_staff_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`role_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stays` ADD CONSTRAINT `fk_stays_in_by` FOREIGN KEY (`checked_in_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stays` ADD CONSTRAINT `fk_stays_out_by` FOREIGN KEY (`checked_out_by`) REFERENCES `staff`(`staff_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `stays` ADD CONSTRAINT `fk_stays_rr` FOREIGN KEY (`reservation_room_id`) REFERENCES `reservation_rooms`(`reservation_room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

