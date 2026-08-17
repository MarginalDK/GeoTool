import { neon } from "@neondatabase/serverless";

export type Row = Record<string, unknown>;

function connection() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL or NEON_DATABASE_URL is not configured for this deployment.");
  return neon(url);
}

export async function query<T extends Row = Row>(statement: string, params: unknown[] = []): Promise<T[]> {
  return connection().query(statement, params) as Promise<T[]>;
}

export async function execute(statement: string, params: unknown[] = []): Promise<void> {
  await connection().query(statement, params);
}
