CREATE TABLE IF NOT EXISTS `podcast_shows` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(120) NOT NULL UNIQUE,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `coverImageUrl` VARCHAR(2048) NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Special',
  `creator` VARCHAR(255) NOT NULL,
  `status` ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `idx_podcast_shows_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `podcast_media` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `storageKey` VARCHAR(512) NOT NULL UNIQUE,
  `stableUrl` VARCHAR(2048) NOT NULL,
  `originalName` VARCHAR(255) NOT NULL,
  `mimeType` VARCHAR(100) NOT NULL,
  `sizeBytes` BIGINT UNSIGNED NOT NULL,
  `durationSeconds` INT UNSIGNED NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `idx_podcast_media_created` (`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `podcast_episodes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `showId` INT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `episodeNumber` INT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Special',
  `thumbnailUrl` VARCHAR(2048) NULL,
  `mediaId` INT UNSIGNED NOT NULL,
  `publishAt` DATETIME(3) NULL,
  `status` ENUM('draft','private','published','archived') NOT NULL DEFAULT 'draft',
  `playCount` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT `fk_podcast_episode_show` FOREIGN KEY (`showId`) REFERENCES `podcast_shows` (`id`),
  CONSTRAINT `fk_podcast_episode_media` FOREIGN KEY (`mediaId`) REFERENCES `podcast_media` (`id`),
  INDEX `idx_podcast_episode_public` (`showId`, `status`, `publishAt`),
  INDEX `idx_podcast_episode_updated` (`updatedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
