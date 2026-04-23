-- ============================================
-- SaaS Dashboard Builder - Database Schema
-- ============================================
-- You can either:
--   (A) Run this SQL file in phpMyAdmin, OR
--   (B) Just open http://localhost/sheetdemo/install.php
--       (install.php creates the DB, tables and the default admin for you)

CREATE DATABASE IF NOT EXISTS `sheetdemo`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `sheetdemo`;

-- --------------------------------------------
-- Table: users
-- --------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(191) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin','admin') NOT NULL DEFAULT 'super_admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- --------------------------------------------
-- Table: dashboards
-- --------------------------------------------
CREATE TABLE IF NOT EXISTS `dashboards` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `slug` VARCHAR(100) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `sheet_url` TEXT NOT NULL,
  `sheet_id` VARCHAR(100) NOT NULL,
  `sheet_name` VARCHAR(100) NOT NULL DEFAULT 'Sheet1',
  `columns` TEXT NULL,                -- JSON array of selected column names
  `chart_column` VARCHAR(150) NULL,   -- Column used for chart labels
  `chart_value` VARCHAR(150) NULL,    -- Column used for chart values (numeric)
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_dashboards_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;
