
CREATE DATABASE IF NOT EXISTS smart_complaint CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE smart_complaint;

CREATE TABLE IF NOT EXISTS users (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, 
 student_id VARCHAR(40) NOT NULL UNIQUE, 
 full_name VARCHAR(100) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE, 
 password_hash VARCHAR(255) NOT NULL, 
 role ENUM('USER','ADMIN','STAFF') NOT NULL DEFAULT 'USER',
 organization_type VARCHAR(50) DEFAULT 'College / University',
 organization_name VARCHAR(150) DEFAULT '',
 building_name VARCHAR(100) DEFAULT '',
 floor_name VARCHAR(80) DEFAULT '',
 department_name VARCHAR(100) DEFAULT '',
 location_name VARCHAR(150) DEFAULT '',
 room_number VARCHAR(40) DEFAULT '', 
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaints (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, 
 public_id VARCHAR(30) NOT NULL UNIQUE, 
 user_id BIGINT NOT NULL,
 student_id VARCHAR(40) NOT NULL, 
 organization_type VARCHAR(50) DEFAULT 'College / University',
 organization_name VARCHAR(150) DEFAULT '',
 building_name VARCHAR(100) DEFAULT '',
 floor_name VARCHAR(80) DEFAULT '',
 department_name VARCHAR(100) DEFAULT '',
 location_name VARCHAR(150) DEFAULT '',
 room_number VARCHAR(40) DEFAULT '',
 category VARCHAR(40) NOT NULL, 
 priority VARCHAR(20) NOT NULL, 
 description TEXT NOT NULL,
 predicted_category VARCHAR(40), 
 predicted_priority VARCHAR(20), 
 expected_days INT DEFAULT 3,
 status ENUM('Pending','Assigned','In Progress','Resolved','Rejected') NOT NULL DEFAULT 'Pending',
 assigned_staff_id BIGINT NULL, 
 resolution_note TEXT, 
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_complaint_user FOREIGN KEY(user_id) REFERENCES users(id),
 CONSTRAINT fk_complaint_staff FOREIGN KEY(assigned_staff_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS complaint_updates (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, 
 complaint_id BIGINT NOT NULL, 
 updated_by BIGINT NOT NULL,
 old_status VARCHAR(30), 
 new_status VARCHAR(30) NOT NULL, 
 note VARCHAR(500), 
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(complaint_id) REFERENCES complaints(id) ON DELETE CASCADE, 
 FOREIGN KEY(updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS feedback (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, 
 complaint_id BIGINT NOT NULL UNIQUE, 
 user_id BIGINT NOT NULL,
 rating INT NOT NULL, 
 comments VARCHAR(1000), 
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(complaint_id) REFERENCES complaints(id) ON DELETE CASCADE, 
 FOREIGN KEY(user_id) REFERENCES users(id)
);

-- OTP challenge storage. OTP values are stored as SHA-256 hashes, not plaintext.
CREATE TABLE IF NOT EXISTS email_otps (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 email VARCHAR(150) NOT NULL,
 purpose VARCHAR(20) NOT NULL,
 otp_hash CHAR(64) NOT NULL,
 expires_at TIMESTAMP NOT NULL,
 verified_at TIMESTAMP NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_email_otp (email, purpose, created_at)
);

-- Existing database migration (run once if tables already exist):
-- ALTER TABLE users ADD COLUMN organization_type VARCHAR(50) DEFAULT 'College / University', ADD COLUMN organization_name VARCHAR(150) DEFAULT '', ADD COLUMN building_name VARCHAR(100) DEFAULT '', ADD COLUMN department_name VARCHAR(100) DEFAULT '', ADD COLUMN location_name VARCHAR(150) DEFAULT '';
-- ALTER TABLE complaints ADD COLUMN organization_type VARCHAR(50) DEFAULT 'College / University', ADD COLUMN organization_name VARCHAR(150) DEFAULT '', ADD COLUMN building_name VARCHAR(100) DEFAULT '', ADD COLUMN department_name VARCHAR(100) DEFAULT '', ADD COLUMN location_name VARCHAR(150) DEFAULT '';
