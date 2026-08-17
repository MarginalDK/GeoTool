import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.NEON_DATABASE_DATABASE_URL;
if (!url) throw new Error("A Neon connection variable or DATABASE_URL is required to apply migrations.");

const sql = neon(url);
const migration = await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8");
const statements = migration
  .split(/;\s*(?:\r?\n|$)/)
  .map(statement => statement.trim())
  .filter(Boolean);

for (const statement of statements) {
  await sql.query(statement);
}

console.log(`Applied ${statements.length} schema statements.`);
