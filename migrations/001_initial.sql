CREATE TYPE scan_source AS ENUM ('public', 'team', 'api');

CREATE TABLE IF NOT EXISTS scans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  score NUMERIC(5,2) NOT NULL,
  website_url VARCHAR(512),
  source scan_source NOT NULL DEFAULT 'public',
  utm_source VARCHAR(255),
  utm_medium VARCHAR(255),
  utm_campaign VARCHAR(255),
  referrer VARCHAR(1024),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS scans_created_at_idx ON scans (created_at DESC);
CREATE INDEX IF NOT EXISTS scans_source_idx ON scans (source);
CREATE INDEX IF NOT EXISTS scans_campaign_idx ON scans (utm_campaign);

CREATE TABLE IF NOT EXISTS leads (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  company VARCHAR(255) NOT NULL,
  email VARCHAR(320) NOT NULL,
  phone VARCHAR(64),
  website_url VARCHAR(512) NOT NULL,
  score NUMERIC(5,2) NOT NULL,
  audit_results JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC);

CREATE TABLE IF NOT EXISTS team_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS team_sessions_expiry_idx ON team_sessions (expires_at);

CREATE TABLE IF NOT EXISTS saved_scans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_token_hash VARCHAR(128) NOT NULL,
  website_url VARCHAR(512) NOT NULL,
  website_title TEXT,
  score NUMERIC(5,2) NOT NULL,
  audit_results JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS saved_scans_session_idx ON saved_scans (session_token_hash);
CREATE INDEX IF NOT EXISTS saved_scans_created_at_idx ON saved_scans (created_at DESC);
