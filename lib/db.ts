import { neon } from "@neondatabase/serverless";

export type Row = Record<string, unknown>;

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS scans (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    score NUMERIC(5,2) NOT NULL,
    website_url VARCHAR(512),
    source VARCHAR(16) NOT NULL DEFAULT 'public' CHECK (source IN ('public', 'team', 'api')),
    utm_source VARCHAR(255),
    utm_medium VARCHAR(255),
    utm_campaign VARCHAR(255),
    referrer VARCHAR(1024),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS scans_created_at_idx ON scans (created_at DESC)",
  "CREATE INDEX IF NOT EXISTS scans_source_idx ON scans (source)",
  "CREATE INDEX IF NOT EXISTS scans_campaign_idx ON scans (utm_campaign)",
  `CREATE TABLE IF NOT EXISTS leads (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    company VARCHAR(255) NOT NULL,
    email VARCHAR(320) NOT NULL,
    phone VARCHAR(64),
    website_url VARCHAR(512) NOT NULL,
    score NUMERIC(5,2) NOT NULL,
    audit_results JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC)",
  `CREATE TABLE IF NOT EXISTS team_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS team_sessions_expiry_idx ON team_sessions (expires_at)",
  `CREATE TABLE IF NOT EXISTS saved_scans (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_token_hash VARCHAR(128) NOT NULL,
    website_url VARCHAR(512) NOT NULL,
    website_title TEXT,
    score NUMERIC(5,2) NOT NULL,
    audit_results JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS saved_scans_session_idx ON saved_scans (session_token_hash)",
  "CREATE INDEX IF NOT EXISTS saved_scans_created_at_idx ON saved_scans (created_at DESC)",
];

let schemaReady: Promise<void> | undefined;

function connection() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.NEON_DATABASE_DATABASE_URL;
  if (!url) throw new Error("No configured Neon or DATABASE_URL connection string is available for this deployment.");
  return neon(url);
}

async function ensureSchema(sql: ReturnType<typeof connection>): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const statement of schemaStatements) await sql.query(statement);
    })();
  }
  await schemaReady;
}

export async function query<T extends Row = Row>(statement: string, params: unknown[] = []): Promise<T[]> {
  const sql = connection();
  await ensureSchema(sql);
  return sql.query(statement, params) as Promise<T[]>;
}

export async function execute(statement: string, params: unknown[] = []): Promise<void> {
  const sql = connection();
  await ensureSchema(sql);
  await sql.query(statement, params);
}

export async function transaction(statements: Array<{ statement: string; params?: unknown[] }>): Promise<void> {
  const sql = connection();
  await ensureSchema(sql);
  await sql.transaction(statements.map(({ statement, params = [] }) => sql.query(statement, params)));
}
