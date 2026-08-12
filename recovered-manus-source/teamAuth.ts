import { randomBytes, timingSafeEqual } from "crypto";
import { getDb } from "./db";
import { teamSessions } from "../drizzle/schema";
import { eq, lt } from "drizzle-orm";
import { ENV } from "./_core/env";

export const TEAM_SESSION_COOKIE = "geo_team_session";
const SESSION_TTL_DAYS = 30;

/** Generate a cryptographically random session token */
function generateToken(): string {
  return randomBytes(64).toString("hex");
}

/** Constant-time string comparison to prevent timing attacks */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  return timingSafeEqual(aBuf, bBuf);
}

/** Validate credentials against env-stored username + password */
export function validateCredentials(username: string, password: string): boolean {
  // Trim env values to guard against accidental trailing whitespace/newlines in secret storage
  const validUsername = (ENV.teamUsername ?? "").trim();
  const validPassword = (ENV.teamPassword ?? "").trim();
  if (!validUsername || !validPassword) return false;
  // Also trim the incoming values so copy-paste whitespace doesn't block login
  const inUser = username.trim();
  const inPass = password.trim();
  return safeEqual(inUser, validUsername) && safeEqual(inPass, validPassword);
}

/** Create a new session in the database and return the token */
export async function createSession(): Promise<string> {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(teamSessions).values({ token, expiresAt });
  return token;
}

/** Validate a session token — returns true if valid and not expired */
export async function validateSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const db = await getDb();
  if (!db) return false;
  const rows = await db
    .select()
    .from(teamSessions)
    .where(eq(teamSessions.token, token))
    .limit(1);
  if (rows.length === 0) return false;
  const session = rows[0];
  return session.expiresAt > new Date();
}

/** Delete a session (logout) */
export async function deleteSession(token: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(teamSessions).where(eq(teamSessions.token, token));
}

/** Prune expired sessions (call periodically) */
export async function pruneExpiredSessions(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(teamSessions).where(lt(teamSessions.expiresAt, new Date()));
}
