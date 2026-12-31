CREATE DATABASE IF NOT EXISTS publicfix_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE publicfix_ai;
CREATE TABLE IF NOT EXISTS reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference_id VARCHAR(32) NOT NULL UNIQUE,
  citizen_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(30) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  effects TEXT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  address TEXT NULL,
  area VARCHAR(180) NULL,
  district VARCHAR(120) NULL,
  municipality VARCHAR(180) NULL,
  photo_mime VARCHAR(100) NULL,
  photo_data LONGBLOB NULL,
  ai_result JSON NULL,
  priority_score INT NOT NULL DEFAULT 0,
  status ENUM('Submitted','Under Review','In Progress','Resolved','Rejected') NOT NULL DEFAULT 'Submitted',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_area_category (area(100), category),
  INDEX idx_status (status),
  INDEX idx_created (created_at)
);
