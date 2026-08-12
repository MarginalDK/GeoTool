import { readFile } from "node:fs/promises";
import { connect } from "@tidbcloud/serverless";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required to apply migrations.");

const connection = connect({ url });
const sql = await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8");
const statements = sql
  .split(/;\s*(?:\r?\n|$)/)
  .map(statement => statement.trim())
  .filter(Boolean);

for (const statement of statements) {
  await connection.execute(statement);
}

console.log(`Applied ${statements.length} schema statements.`);
