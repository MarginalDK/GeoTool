import { sql } from "drizzle-orm";
import { getDb } from "./db";
import { leads, scans } from "../drizzle/schema";
import type { AuditResult } from "./analyzer";

export async function insertScan(
  score: number,
  websiteUrl?: string,
  tracking?: {
    source?: "public" | "team" | "api";
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    referrer?: string;
  }
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(scans).values({
    score: score.toString(),
    websiteUrl,
    source: tracking?.source ?? "public",
    utmSource: tracking?.utmSource,
    utmMedium: tracking?.utmMedium,
    utmCampaign: tracking?.utmCampaign,
    referrer: tracking?.referrer,
  });
}

export async function getScanCount(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ count: sql<number>`COUNT(*)` }).from(scans);
  return Number(result[0]?.count ?? 0);
}

export async function getPercentile(score: number): Promise<number> {
  const db = await getDb();
  if (!db) return 50;

  const totalResult = await db.select({ count: sql<number>`COUNT(*)` }).from(scans);
  const total = Number(totalResult[0]?.count ?? 0);
  if (total === 0) return 50;

  const belowResult = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(scans)
    .where(sql`${scans.score} < ${score}`);
  const below = Number(belowResult[0]?.count ?? 0);

  return Math.round((below / total) * 100);
}

export async function getLeads() {
  const db = await getDb();
  if (!db) return [];
  const { desc } = await import("drizzle-orm");
  return db
    .select({
      id: leads.id,
      name: leads.name,
      position: leads.position,
      email: leads.email,
      websiteUrl: leads.websiteUrl,
      score: leads.score,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .orderBy(desc(leads.createdAt))
    .limit(500);
}

export async function insertLead(params: {
  name: string;
  position: string;
  email: string;
  websiteUrl: string;
  auditResult: AuditResult;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.insert(leads).values({
    name: params.name,
    position: params.position,
    email: params.email,
    websiteUrl: params.websiteUrl,
    score: params.auditResult.score.toString(),
    auditResults: params.auditResult as unknown as Record<string, unknown>,
  });
}
