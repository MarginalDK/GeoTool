import { getDb } from "./db";
import { savedScans, scans } from "../drizzle/schema";
import { eq, desc, sql } from "drizzle-orm";
import type { AuditResult } from "./analyzer";

export async function saveScan(
  sessionToken: string,
  websiteUrl: string,
  websiteTitle: string,
  score: number,
  auditResult: AuditResult
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const [result] = await db.insert(savedScans).values({
    sessionToken,
    websiteUrl,
    websiteTitle,
    score: score.toString(),
    auditResults: auditResult as unknown as Record<string, unknown>,
  });
  return result.insertId;
}

export async function listSavedScans(sessionToken: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: savedScans.id,
      websiteUrl: savedScans.websiteUrl,
      websiteTitle: savedScans.websiteTitle,
      score: savedScans.score,
      createdAt: savedScans.createdAt,
    })
    .from(savedScans)
    .where(eq(savedScans.sessionToken, sessionToken))
    .orderBy(desc(savedScans.createdAt))
    .limit(100);
}

export async function listAllScans(
  page: number = 1,
  pageSize: number = 25,
  filters?: { dateFrom?: Date; dateTo?: Date; channel?: string; campaign?: string }
) {
  const db = await getDb();
  if (!db) return { rows: [], total: 0 };

  const offset = (page - 1) * pageSize;

  const dateFrom = filters?.dateFrom ?? null;
  const dateTo = filters?.dateTo ?? null;
  const channel = filters?.channel && filters.channel !== "all" ? filters.channel : null;
  const campaign = filters?.campaign && filters.campaign !== "all" ? filters.campaign : null;

  // Channel classification as a SQL CASE expression (same priority as frontend logic)
  // Instagram > ActiveCampaign > Facebook > Google > Organic > Unknown
  const channelExpr = sql`
    CASE
      WHEN (referrer LIKE '%instagram.com%' OR utmSource LIKE '%instagram%') THEN 'instagram'
      WHEN (utmMedium LIKE '%email%' OR utmMedium LIKE '%newsletter%' OR utmMedium LIKE '%mail%'
            OR utmSource LIKE '%activecampaign%' OR utmSource LIKE 'ac-%') THEN 'activecampaign'
      WHEN (utmSource LIKE '%facebook%' OR utmSource LIKE '%fb%' OR referrer LIKE '%facebook.com%') THEN 'facebook'
      WHEN (utmSource LIKE '%google%' OR referrer LIKE '%google.com%') THEN 'google'
      WHEN (utmSource IS NULL AND utmMedium IS NULL AND referrer IS NULL) THEN 'unknown'
      ELSE 'organic'
    END
  `;

  // For saved_scans (team), all UTM fields are NULL so channel is always 'unknown'
  const channelExprTeam = sql`
    CASE
      WHEN (NULL LIKE '%instagram.com%') THEN 'instagram'
      ELSE 'unknown'
    END
  `;

  // Build the full union query with channel filter and pagination applied at DB level
  const baseQuery = sql`
    SELECT * FROM (
      SELECT id, websiteUrl, websiteTitle, CAST(score AS DECIMAL(5,2)) as score, createdAt,
             'team' as source, NULL as utmSource, NULL as utmMedium, NULL as utmCampaign, NULL as referrer,
             'unknown' as channel
      FROM saved_scans
      WHERE (${dateFrom} IS NULL OR createdAt >= ${dateFrom})
        AND (${dateTo} IS NULL OR createdAt <= ${dateTo})
      UNION ALL
      SELECT id, websiteUrl, NULL as websiteTitle, CAST(score AS DECIMAL(5,2)) as score, createdAt,
             COALESCE(source, 'public') as source, utmSource, utmMedium, utmCampaign, referrer,
             ${channelExpr} as channel
      FROM scans
      WHERE (${dateFrom} IS NULL OR createdAt >= ${dateFrom})
        AND (${dateTo} IS NULL OR createdAt <= ${dateTo})
    ) AS combined
    WHERE (${channel} IS NULL OR channel = ${channel})
      AND (${campaign} IS NULL OR utmCampaign = ${campaign})
    ORDER BY createdAt DESC
  `;

  // Get total count for pagination
  const countResult = await db.execute(sql`SELECT COUNT(*) as cnt FROM (${baseQuery}) AS counted`);
  const total = Number((countResult[0] as unknown as Array<{ cnt: number }>)[0]?.cnt ?? 0);

  // Get paginated rows
  const rows = await db.execute(sql`${baseQuery} LIMIT ${pageSize} OFFSET ${offset}`);

  const allRows = (rows[0] as unknown) as Array<{
    id: number;
    websiteUrl: string | null;
    websiteTitle: string | null;
    score: string;
    createdAt: Date;
    source: string;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    referrer: string | null;
    channel: string;
  }>;

  return { rows: allRows, total };
}

export async function getDistinctCampaigns(): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.execute(sql`
    SELECT DISTINCT utmCampaign
    FROM scans
    WHERE utmCampaign IS NOT NULL AND utmCampaign != ''
    ORDER BY utmCampaign ASC
  `);
  const result = (rows[0] as unknown) as Array<{ utmCampaign: string }>;
  return result.map((r) => r.utmCampaign);
}

export async function getSavedScan(id: number, sessionToken: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(savedScans)
    .where(eq(savedScans.id, id))
    .limit(1);
  if (rows.length === 0) return null;
  // Ensure the session owns this scan
  if (rows[0].sessionToken !== sessionToken) return null;
  return rows[0];
}
