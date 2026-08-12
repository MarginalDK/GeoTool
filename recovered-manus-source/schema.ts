import { decimal, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// GEO Audit: anonymous scan scores for percentile calculation and counter
export const scans = mysqlTable("scans", {
  id: int("id").autoincrement().primaryKey(),
  score: decimal("score", { precision: 5, scale: 2 }).notNull(),
  websiteUrl: varchar("websiteUrl", { length: 512 }),
  // Source tracking
  source: mysqlEnum("source", ["public", "team", "api"]).default("public"),
  utmSource: varchar("utmSource", { length: 255 }),
  utmMedium: varchar("utmMedium", { length: 255 }),
  utmCampaign: varchar("utmCampaign", { length: 255 }),
  referrer: varchar("referrer", { length: 1024 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Scan = typeof scans.$inferSelect;
export type InsertScan = typeof scans.$inferInsert;

// GEO Audit: lead capture form submissions
export const leads = mysqlTable("leads", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  websiteUrl: varchar("websiteUrl", { length: 512 }).notNull(),
  score: decimal("score", { precision: 5, scale: 2 }).notNull(),
  auditResults: json("auditResults").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Lead = typeof leads.$inferSelect;
export type InsertLead = typeof leads.$inferInsert;

// Team login: server-side sessions for the shared team account
export const teamSessions = mysqlTable("team_sessions", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
});

export type TeamSession = typeof teamSessions.$inferSelect;
export type InsertTeamSession = typeof teamSessions.$inferInsert;

// Saved scans for logged-in team members
export const savedScans = mysqlTable("saved_scans", {
  id: int("id").autoincrement().primaryKey(),
  sessionToken: varchar("sessionToken", { length: 128 }).notNull(),
  websiteUrl: varchar("websiteUrl", { length: 512 }).notNull(),
  websiteTitle: text("websiteTitle"),
  score: decimal("score", { precision: 5, scale: 2 }).notNull(),
  auditResults: json("auditResults").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SavedScan = typeof savedScans.$inferSelect;
export type InsertSavedScan = typeof savedScans.$inferInsert;