-- Complete schema. Existing tables and their data are left untouched.
CREATE TABLE IF NOT EXISTS `category_category` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `image_name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `category_subcategory` (
  `id` int NOT NULL AUTO_INCREMENT,
  `subname` varchar(255) NOT NULL,
  `category` int NOT NULL,
  `image_name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `category` (`category`),
  CONSTRAINT `category_subcategory_ibfk_1` FOREIGN KEY (`category`) REFERENCES `category_category` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `category_unit` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(30) NOT NULL,
  `short_name` varchar(5) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  UNIQUE KEY `short_name` (`short_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dish` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `duration` int NOT NULL,
  `short_description` varchar(255) NOT NULL,
  `image_name` varchar(255) DEFAULT NULL,
  `preparation` text NOT NULL,
  `creation_date` bigint NOT NULL,
  `creator` varchar(30) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dish_category` (
  `id` int NOT NULL AUTO_INCREMENT,
  `category_id` int DEFAULT NULL,
  `subcategory_id` int DEFAULT NULL,
  `dish_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `dish_category_category_category_id_fk` (`category_id`),
  KEY `dish_category_category_subcategory_id_fk` (`subcategory_id`),
  KEY `dish_category_dish_id_fk_2` (`dish_id`),
  CONSTRAINT `dish_category_category_category_id_fk` FOREIGN KEY (`category_id`) REFERENCES `category_category` (`id`),
  CONSTRAINT `dish_category_category_subcategory_id_fk` FOREIGN KEY (`subcategory_id`) REFERENCES `category_subcategory` (`id`),
  CONSTRAINT `dish_category_dish_id_fk_2` FOREIGN KEY (`dish_id`) REFERENCES `dish` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ingredient` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dish_ingredients` (
  `id` int NOT NULL AUTO_INCREMENT,
  `count` varchar(255) NOT NULL,
  `dish_id` int NOT NULL,
  `ingredient_id` int NOT NULL,
  `count_unit` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `dish_id` (`dish_id`),
  KEY `ingredient_id` (`ingredient_id`),
  KEY `count_unit` (`count_unit`),
  CONSTRAINT `dish_ingredients_ibfk_1` FOREIGN KEY (`dish_id`) REFERENCES `dish` (`id`),
  CONSTRAINT `dish_ingredients_ibfk_2` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredient` (`id`),
  CONSTRAINT `dish_ingredients_ibfk_3` FOREIGN KEY (`count_unit`) REFERENCES `category_unit` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Local user accounts, dish.creator refers to user.username
CREATE TABLE IF NOT EXISTS `user` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(30) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `given_name` varchar(255) DEFAULT NULL,
  `family_name` varchar(255) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `password_changed` bigint NOT NULL,
  `role` enum('user','admin') NOT NULL DEFAULT 'user',
  `creation_date` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sessions of logged in users, see lib/session.js. id_hash is the SHA-256 of the session id.
CREATE TABLE IF NOT EXISTS `session` (
  `id_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` int DEFAULT NULL,
  `data` text NOT NULL,
  `creation_date` bigint NOT NULL,
  `expires_at` bigint NOT NULL,
  PRIMARY KEY (`id_hash`),
  KEY `user_id` (`user_id`),
  KEY `expires_at` (`expires_at`),
  CONSTRAINT `session_user_fk` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Units are only added to an empty table
INSERT INTO `category_unit` (`name`, `short_name`)
SELECT * FROM (
  SELECT 'Gramm' AS `name`, 'g' AS `short_name`
  UNION ALL SELECT 'Kilogramm', 'kg'
  UNION ALL SELECT 'Milliliter', 'ml'
  UNION ALL SELECT 'Liter', 'l'
  UNION ALL SELECT 'Teelöffel', 'TL'
  UNION ALL SELECT 'Esslöffel', 'EL'
  UNION ALL SELECT 'Stück', 'st'
  UNION ALL SELECT 'Messerspitze', 'Msp'
  UNION ALL SELECT 'Prise', 'Pr'
  UNION ALL SELECT 'Päckchen', 'Pck'
  UNION ALL SELECT 'Pfund', 'Pf'
  UNION ALL SELECT 'Tasse', 'Tasse'
  UNION ALL SELECT 'Dose', 'Dose'
) AS `defaults`
WHERE NOT EXISTS (SELECT 1 FROM `category_unit`);
