import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { execute, query } from "./db.js";

export const TEAM_SESSION_COOKIE = "geo_team_session";

function hash(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  return createHash("sha256").update(`${secret}:${value}`).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function validTeamCredentials(username: string, password: string): boolean {
  const expectedUsername = process.env.TEAM_USERNAME?.trim();
  const expectedPassword = process.env.TEAM_PASSWORD?.trim();
  if (!expectedUsername || !expectedPassword) return false;
  return safeEqual(username.trim(), expectedUsername) && safeEqual(password.trim(), expectedPassword);
}

export async function createTeamSession(): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await execute("INSERT INTO team_sessions (token_hash, expires_at) VALUES ($1, $2)", [hash(token), expiresAt]);
  return token;
}

export async function isValidTeamSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const rows = await query<{ count: number | string }>(
    "SELECT COUNT(*)::int AS count FROM team_sessions WHERE token_hash = $1 AND expires_at > NOW()",
    [hash(token)],
  );
  return Number(rows[0]?.count ?? 0) === 1;
}

export async function deleteTeamSession(token: string | undefined): Promise<void> {
  if (token) await execute("DELETE FROM team_sessions WHERE token_hash = $1", [hash(token)]);
}

export async function pruneExpiredTeamSessions(): Promise<void> {
  await execute("DELETE FROM team_sessions WHERE expires_at <= NOW()");
}
