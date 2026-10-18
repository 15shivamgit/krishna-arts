-- AlterTable
ALTER TABLE `order_items` ADD COLUMN `listPrice` INTEGER NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `couponCode` VARCHAR(30) NULL,
    ADD COLUMN `couponId` VARCHAR(191) NULL,
    ADD COLUMN `discount` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `paintings` ADD COLUMN `offerEndsAt` DATETIME(3) NULL,
    ADD COLUMN `offerPrice` INTEGER NULL,
    ADD COLUMN `offerStartsAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `coupons` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `note` VARCHAR(200) NULL,
    `kind` ENUM('PERCENT', 'FLAT') NOT NULL,
    `value` INTEGER NOT NULL,
    `maxDiscount` INTEGER NULL,
    `minOrder` INTEGER NULL,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `firstOrderOnly` BOOLEAN NOT NULL DEFAULT false,
    `usageLimit` INTEGER NULL,
    `perCustomerLimit` INTEGER NULL DEFAULT 1,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `coupons_code_key`(`code`),
    INDEX `coupons_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_couponId_status_idx` ON `orders`(`couponId`, `status`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_couponId_fkey` FOREIGN KEY (`couponId`) REFERENCES `coupons`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Guards the services also enforce (lib/pricing.ts, lib/coupons.ts): an offer is below the price,
-- a coupon discount never exceeds the paintings' value, and the order total includes it.
ALTER TABLE `paintings`
  ADD CONSTRAINT `chk_paintings_offer` CHECK (
    `offerPrice` IS NULL OR (`offerPrice` > 0 AND `offerPrice` < `price`)
  ),
  ADD CONSTRAINT `chk_paintings_offer_dates` CHECK (
    `offerStartsAt` IS NULL OR `offerEndsAt` IS NULL OR `offerStartsAt` < `offerEndsAt`
  );

ALTER TABLE `order_items`
  ADD CONSTRAINT `chk_order_items_list_price` CHECK (`listPrice` IS NULL OR `listPrice` > `unitPrice`);

ALTER TABLE `orders` DROP CHECK `chk_orders_amounts`;
ALTER TABLE `orders`
  ADD CONSTRAINT `chk_orders_amounts` CHECK (
    `subtotal` >= 0 AND `shippingCharge` >= 0 AND `discount` >= 0 AND `total` >= 0
    AND `discount` <= `subtotal`
    AND `total` = `subtotal` + `shippingCharge` - `discount`
  );

ALTER TABLE `coupons`
  ADD CONSTRAINT `chk_coupons_value` CHECK (
    (`kind` = 'PERCENT' AND `value` BETWEEN 1 AND 90) OR (`kind` = 'FLAT' AND `value` > 0)
  ),
  ADD CONSTRAINT `chk_coupons_limits` CHECK (
    (`maxDiscount` IS NULL OR `maxDiscount` > 0)
    AND (`minOrder` IS NULL OR `minOrder` > 0)
    AND (`usageLimit` IS NULL OR `usageLimit` > 0)
    AND (`perCustomerLimit` IS NULL OR `perCustomerLimit` > 0)
    AND (`startsAt` IS NULL OR `endsAt` IS NULL OR `startsAt` < `endsAt`)
  );
