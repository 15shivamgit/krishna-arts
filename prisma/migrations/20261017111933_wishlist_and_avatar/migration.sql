-- AlterTable
ALTER TABLE `users` ADD COLUMN `image` VARCHAR(500) NULL;

-- CreateTable
CREATE TABLE `wishlist_items` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `paintingId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `wishlist_items_paintingId_idx`(`paintingId`),
    UNIQUE INDEX `wishlist_items_userId_paintingId_key`(`userId`, `paintingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `wishlist_items` ADD CONSTRAINT `wishlist_items_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishlist_items` ADD CONSTRAINT `wishlist_items_paintingId_fkey` FOREIGN KEY (`paintingId`) REFERENCES `paintings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
