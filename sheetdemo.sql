-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Apr 22, 2026 at 06:10 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `sheetdemo`
--

-- --------------------------------------------------------

--
-- Table structure for table `dashboards`
--

CREATE TABLE `dashboards` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `name` varchar(150) NOT NULL,
  `sheet_url` text NOT NULL,
  `sheet_id` varchar(100) NOT NULL,
  `sheet_name` varchar(100) NOT NULL DEFAULT 'Sheet1',
  `columns` text DEFAULT NULL,
  `chart_column` varchar(150) DEFAULT NULL,
  `chart_value` varchar(150) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `dashboards`
--

INSERT INTO `dashboards` (`id`, `user_id`, `slug`, `name`, `sheet_url`, `sheet_id`, `sheet_name`, `columns`, `chart_column`, `chart_value`, `created_at`) VALUES
(1, 1, 'jivika-shhet', 'jivika shhet', 'https://docs.google.com/spreadsheets/d/1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ/edit?gid=0#gid=0', '1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ', 'Sheet1', '[\"Name\",\"Folder Link\",\"Video Link\",\"Length\",\"File Size\",\"Data Type\"]', '', '', '2026-04-22 14:33:44'),
(2, 1, 'my-reports', 'my reports', 'https://docs.google.com/spreadsheets/d/1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ/edit?gid=0#gid=0', '1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ', 'Sheet1', '[\"Sr. No.\",\"Date\",\"Data From\",\"Name\",\"Folder Link\",\"Video Link\",\"Length\",\"File Size\",\"Data Type\"]', '', '', '2026-04-22 14:42:12'),
(3, 1, 'abc', 'abc', 'https://docs.google.com/spreadsheets/d/1qq8_z4qFYI0VSpOe9GEYE3-bsOKAdHJTVagpTBHa-P0/edit?usp=sharing', '1qq8_z4qFYI0VSpOe9GEYE3-bsOKAdHJTVagpTBHa-P0', 'Sheet1', '[\"\",\"Title\",\"Descripition\",\"youtube_url\",\"template_url\",\"Updated Drive Link\",\"Assign to\",\"Status\"]', '', '', '2026-04-22 14:54:49'),
(4, 1, 'rahul-sir-sheet', 'rahul sir sheet', 'https://docs.google.com/spreadsheets/d/1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ/edit?gid=0#gid=0', '1jOwHvm3DFfcx5WWjvbV2mTvWds2YFj0prpfgvvU77aQ', 'Sheet1', '[\"Date\",\"Data From\",\"Name\",\"Folder Link\",\"Video Link\",\"Length\",\"File Size\",\"Data Type\"]', '', '', '2026-04-22 14:58:57'),
(5, 1, 'dummy', 'dummy', 'https://docs.google.com/spreadsheets/d/1pKqswjckGVEu_YPKc_4Bj5CSTtlBO7H_e7xdtbPqK1Y/edit?usp=sharing', '1pKqswjckGVEu_YPKc_4Bj5CSTtlBO7H_e7xdtbPqK1Y', 'Sheet1', '[\"Name\",\"Contact \",\"Email \",\"Website \",\"Address\",\"Pricing \",\"Status\"]', '', '', '2026-04-22 15:03:38'),
(6, 1, 'arvind-kadekar', 'arvind kadekar', 'https://docs.google.com/spreadsheets/d/1pKqswjckGVEu_YPKc_4Bj5CSTtlBO7H_e7xdtbPqK1Y/edit?usp=sharing', '1pKqswjckGVEu_YPKc_4Bj5CSTtlBO7H_e7xdtbPqK1Y', 'Sheet1', '[\"Name\",\"Contact \",\"Email \",\"Website \",\"Address\",\"Pricing \",\"Status\"]', '', '', '2026-04-22 15:52:19'),
(7, 1, 'anal-gore', 'anal gore', 'https://docs.google.com/spreadsheets/d/14YdmPw30vF4m9wQNFClcVMwL7ITT2OpkRnn-XfMdXfY/edit?usp=sharing', '14YdmPw30vF4m9wQNFClcVMwL7ITT2OpkRnn-XfMdXfY', 'Sheet1', '[\"Name of Company \",\"Contact\",\"Website\",\"E-Mail Id\",\"Address\",\"City\",\"Status\"]', '', '', '2026-04-22 16:08:40');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `email` varchar(191) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('super_admin','admin') NOT NULL DEFAULT 'super_admin',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `email`, `password`, `role`, `created_at`) VALUES
(1, 'admin@demo.com', '$2y$10$TlVscP46Pgv9.Wq3AsZeWe4UfJXe0QGHznHKkrs1.WflRzwFJaqPe', 'super_admin', '2026-04-22 14:32:55');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `dashboards`
--
ALTER TABLE `dashboards`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `slug` (`slug`),
  ADD KEY `fk_dashboards_user` (`user_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `dashboards`
--
ALTER TABLE `dashboards`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `dashboards`
--
ALTER TABLE `dashboards`
  ADD CONSTRAINT `fk_dashboards_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
