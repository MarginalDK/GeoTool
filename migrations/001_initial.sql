CREATE TABLE IF NOT EXISTS scans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  score DECIMAL(5,2) NOT NULL,
  website_url VARCHAR(512) NULL,
  source ENUM('public', 'team', 'api') NOT NULL DEFAULT 'public',
  utm_source VARCHAR(255) NULL,
  utm_medium VARCHAR(255) NULL,
  utm_campaign VARCHAR(255) NULL,
  referrer VARCHAR(1024) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX scans_created_at_idx (created_at),
  INDEX scans_source_idx (source),
  INDEX scans_campaign_idx (utm_campaign)
);

CREATE TABLE IF NOT EXISTS leads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  company VARCHAR(255) NOT NULL,
  email VARCHAR(320) NOT NULL,
  phone VARCHAR(64) NULL,
  website_url VARCHAR(512) NOT NULL,
  score DECIMAL(5,2) NOT NULL,
  audit_results JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX leads_created_at_idx (created_at)
);

CREATE TABLE IF NOT EXISTS team_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  INDEX team_sessions_expiry_idx (expires_at)
);

CREATE TABLE IF NOT EXISTS saved_scans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  session_token_hash VARCHAR(128) NOT NULL,
  website_url VARCHAR(512) NOT NULL,
  website_title TEXT NULL,
  score DECIMAL(5,2) NOT NULL,
  audit_results JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX saved_scans_session_idx (session_token_hash),
  INDEX saved_scans_created_at_idx (created_at)
);
