-- CreateTable
CREATE TABLE `blog_posts` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `type` ENUM('STORY', 'PHOTOS', 'VIDEO', 'NEWSPAPER') NOT NULL DEFAULT 'STORY',
    `titleEn` VARCHAR(200) NOT NULL,
    `titleHi` VARCHAR(200) NULL,
    `excerptEn` VARCHAR(300) NULL,
    `excerptHi` VARCHAR(300) NULL,
    `bodyEn` TEXT NULL,
    `bodyHi` TEXT NULL,
    `videoUrl` VARCHAR(500) NULL,
    `sourceName` VARCHAR(120) NULL,
    `sourceUrl` VARCHAR(500) NULL,
    `publishedAt` DATE NOT NULL,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `metaTitle` VARCHAR(70) NULL,
    `metaDescription` VARCHAR(160) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `blog_posts_slug_key`(`slug`),
    INDEX `blog_posts_isPublished_publishedAt_idx`(`isPublished`, `publishedAt`),
    INDEX `blog_posts_isPublished_type_publishedAt_idx`(`isPublished`, `type`, `publishedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_images` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `publicId` VARCHAR(255) NULL,
    `alt` VARCHAR(200) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `blog_images_postId_sortOrder_idx`(`postId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `blog_images` ADD CONSTRAINT `blog_images_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `blog_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
