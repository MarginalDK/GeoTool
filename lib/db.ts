import { connect } from "@tidbcloud/serverless";

export type Row = Record<string, unknown>;

function connection() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured for this deployment.");
  return connect({ url });
}

export async function query<T extends Row = Row>(statement: string, params: unknown[] = []): Promise<T[]> {
  return connection().execute(statement, params) as Promise<T[]>;
}

export async function execute(statement: string, params: unknown[] = []): Promise<void> {
  await connection().execute(statement, params);
}
