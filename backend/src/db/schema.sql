-- GiveBlood MySQL schema (Shared Domain Doc §6)

CREATE TABLE IF NOT EXISTS blood_types (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10) NOT NULL,
  label VARCHAR(50) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uk_blood_types_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hospitals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  region VARCHAR(100) NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  operating_hours VARCHAR(100) NOT NULL DEFAULT '24/7',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS donors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  blood_type_id TINYINT UNSIGNED NOT NULL,
  age INT UNSIGNED NOT NULL,
  gender ENUM('male', 'female') NOT NULL,
  city VARCHAR(100) NOT NULL,
  latitude DECIMAL(10, 8) NULL,
  longitude DECIMAL(11, 8) NULL,
  is_verified TINYINT(1) NOT NULL DEFAULT 0,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  notification_pref ENUM('sms', 'whatsapp', 'both') NOT NULL DEFAULT 'both',
  last_donation_date DATE NULL,
  next_eligible_date DATE NULL,
  total_donations INT UNSIGNED NOT NULL DEFAULT 0,
  otp_code VARCHAR(6) NULL,
  otp_expires_at TIMESTAMP NULL,
  otp_attempts_remaining TINYINT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_donors_phone (phone),
  CONSTRAINT fk_donors_blood_type FOREIGN KEY (blood_type_id) REFERENCES blood_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hospital_staff (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  hospital_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_staff_email (email),
  CONSTRAINT fk_staff_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admins (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('super_admin', 'moh_viewer') NOT NULL DEFAULT 'super_admin',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blood_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  hospital_id BIGINT UNSIGNED NOT NULL,
  staff_id BIGINT UNSIGNED NOT NULL,
  blood_type_id TINYINT UNSIGNED NOT NULL,
  units_needed INT UNSIGNED NOT NULL,
  units_fulfilled INT UNSIGNED NOT NULL DEFAULT 0,
  urgency ENUM('critical', 'urgent', 'routine') NOT NULL,
  status ENUM('open', 'partially_fulfilled', 'fulfilled', 'cancelled', 'expired') NOT NULL DEFAULT 'open',
  patient_notes TEXT NULL,
  contact_name VARCHAR(255) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  current_wave INT UNSIGNED NOT NULL DEFAULT 1,
  wave_1_sent_at TIMESTAMP NULL,
  wave_2_sent_at TIMESTAMP NULL,
  wave_3_sent_at TIMESTAMP NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_requests_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id),
  CONSTRAINT fk_requests_staff FOREIGN KEY (staff_id) REFERENCES hospital_staff(id),
  CONSTRAINT fk_requests_blood_type FOREIGN KEY (blood_type_id) REFERENCES blood_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS donor_responses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  blood_request_id BIGINT UNSIGNED NOT NULL,
  donor_id BIGINT UNSIGNED NOT NULL,
  status ENUM('accepted', 'declined', 'no_response') NOT NULL DEFAULT 'no_response',
  responded_at TIMESTAMP NULL,
  arrived_at TIMESTAMP NULL,
  donated_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_response_request_donor (blood_request_id, donor_id),
  CONSTRAINT fk_responses_request FOREIGN KEY (blood_request_id) REFERENCES blood_requests(id),
  CONSTRAINT fk_responses_donor FOREIGN KEY (donor_id) REFERENCES donors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blood_inventory (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  hospital_id BIGINT UNSIGNED NOT NULL,
  blood_type_id TINYINT UNSIGNED NOT NULL,
  units_available INT UNSIGNED NOT NULL DEFAULT 0,
  threshold_low INT UNSIGNED NOT NULL DEFAULT 3,
  threshold_critical INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_inventory_hospital_type (hospital_id, blood_type_id),
  CONSTRAINT fk_inventory_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id),
  CONSTRAINT fk_inventory_blood_type FOREIGN KEY (blood_type_id) REFERENCES blood_types(id),
  CONSTRAINT fk_inventory_staff FOREIGN KEY (updated_by) REFERENCES hospital_staff(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  donor_id BIGINT UNSIGNED NULL,
  blood_request_id BIGINT UNSIGNED NULL,
  channel ENUM('sms', 'whatsapp', 'push') NOT NULL,
  type ENUM('emergency_alert', 'response_confirm', 'request_update', 'donation_confirm', 'eligibility_reminder', 'welcome', 'otp') NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  message_body TEXT NOT NULL,
  status ENUM('queued', 'sent', 'delivered', 'failed') NOT NULL DEFAULT 'queued',
  provider_message_id VARCHAR(255) NULL,
  sent_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_donor FOREIGN KEY (donor_id) REFERENCES donors(id),
  CONSTRAINT fk_notif_request FOREIGN KEY (blood_request_id) REFERENCES blood_requests(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alert_waves (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  blood_request_id BIGINT UNSIGNED NOT NULL,
  wave_number INT UNSIGNED NOT NULL,
  radius_km INT UNSIGNED NOT NULL,
  donors_alerted INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('pending', 'dispatched', 'cancelled') NOT NULL DEFAULT 'pending',
  scheduled_at DATETIME NOT NULL,
  dispatched_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_waves_request FOREIGN KEY (blood_request_id) REFERENCES blood_requests(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS donations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  donor_id BIGINT UNSIGNED NOT NULL,
  hospital_id BIGINT UNSIGNED NOT NULL,
  blood_request_id BIGINT UNSIGNED NULL,
  blood_type_id TINYINT UNSIGNED NOT NULL,
  donated_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_donations_donor FOREIGN KEY (donor_id) REFERENCES donors(id),
  CONSTRAINT fk_donations_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals(id),
  CONSTRAINT fk_donations_request FOREIGN KEY (blood_request_id) REFERENCES blood_requests(id),
  CONSTRAINT fk_donations_blood_type FOREIGN KEY (blood_type_id) REFERENCES blood_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
