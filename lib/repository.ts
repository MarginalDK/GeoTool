import { createHash } from "node:crypto";
import { execute, query } from "./db.js";
import type { AuditResult, ScanSource, TrackingFields } from "./types.js";

export type PagedResult<T> = { rows: T[]; total: number; page: number; limit: number };
export type DashboardQuery = {
  page?: number;
  limit?: number;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  source?: ScanSource;
  channel?: string;
  campaign?: string;
};

// Legacy Manus session tokens are intentionally not migrated. This sentinel makes
// imported historic scans visible to any authenticated member of the shared team dashboard.
const migratedManusOwner = "manus-migrated-legacy";

function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

function sanitizePage(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value!)) : 1;
}

function sanitizeLimit(value: number | undefined): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(10, Math.floor(value!))) : 25;
}

export function scanChannelSql(): string {
  return `CASE
    WHEN LOWER(COALESCE(referrer, '')) LIKE '%instagram.com%' OR LOWER(COALESCE(utm_source, '')) LIKE '%instagram%' THEN 'instagram'
    WHEN LOWER(COALESCE(utm_medium, '')) LIKE '%email%' OR LOWER(COALESCE(utm_medium, '')) LIKE '%newsletter%' OR LOWER(COALESCE(utm_medium, '')) LIKE '%mail%' OR LOWER(COALESCE(utm_source, '')) LIKE '%activecampaign%' OR LOWER(COALESCE(utm_source, '')) LIKE 'ac-%' THEN 'activecampaign'
    WHEN LOWER(COALESCE(utm_source, '')) LIKE '%facebook%' OR LOWER(COALESCE(utm_source, '')) LIKE '%fb%' OR LOWER(COALESCE(referrer, '')) LIKE '%facebook.com%' THEN 'facebook'
    WHEN LOWER(COALESCE(utm_source, '')) LIKE '%google%' OR LOWER(COALESCE(referrer, '')) LIKE '%google.com%' THEN 'google'
    WHEN utm_source IS NULL AND utm_medium IS NULL AND referrer IS NULL THEN 'unknown'
    ELSE 'organic'
  END`;
}

function scanClauses(filters: DashboardQuery) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const parameter = (value: unknown) => { params.push(value); return `$${params.length}`; };
  const search = filters.search?.trim();
  const channel = filters.channel?.trim().toLowerCase();
  const campaign = filters.campaign?.trim();

  if (filters.dateFrom) clauses.push(`created_at >= ${parameter(`${filters.dateFrom}T00:00:00.000Z`)}`);
  if (filters.dateTo) clauses.push(`created_at <= ${parameter(`${filters.dateTo}T23:59:59.999Z`)}`);
  if (filters.source) clauses.push(`source = ${parameter(filters.source)}`);
  if (campaign) clauses.push(`utm_campaign = ${parameter(campaign)}`);
  if (channel && channel !== "all") clauses.push(`${scanChannelSql()} = ${parameter(channel)}`);
  if (search) {
    const term = `%${search}%`;
    const expression = ["website_url", "COALESCE(utm_source, '')", "COALESCE(utm_medium, '')", "COALESCE(utm_campaign, '')", "COALESCE(referrer, '')"]
      .map(column => `${column} ILIKE ${parameter(term)}`)
      .join(" OR ");
    clauses.push(`(${expression})`);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

export async function recordScan(score: number, websiteUrl: string, tracking: TrackingFields = {}): Promise<void> {
  await execute(
    `INSERT INTO scans (score, website_url, source, utm_source, utm_medium, utm_campaign, referrer)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [score, websiteUrl, tracking.source ?? "public", tracking.utmSource ?? null, tracking.utmMedium ?? null, tracking.utmCampaign ?? null, tracking.referrer ?? null],
  );
}

export async function getScanCount(): Promise<number> {
  const rows = await query<{ count: number | string }>("SELECT COUNT(*)::int AS count FROM scans");
  return Number(rows[0]?.count ?? 0);
}

export async function getPercentile(score: number): Promise<number> {
  const rows = await query<{ count: number | string }>("SELECT COUNT(*)::int AS count FROM scans WHERE score <= $1", [score]);
  const total = await getScanCount();
  return total ? Math.round((Number(rows[0]?.count ?? 0) / total) * 100) : 0;
}

export async function recordLead(input: {
  name: string;
  company: string;
  email: string;
  phone?: string;
  websiteUrl: string;
  auditResult: AuditResult;
}): Promise<void> {
  await execute(
    `INSERT INTO leads (name, company, email, phone, website_url, score, audit_results)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [input.name, input.company, input.email, input.phone ?? null, input.websiteUrl, input.auditResult.score, JSON.stringify(input.auditResult)],
  );
}

export async function listLeads(filters: Pick<DashboardQuery, "page" | "limit" | "search"> = {}): Promise<PagedResult<Record<string, unknown>>> {
  const page = sanitizePage(filters.page);
  const limit = sanitizeLimit(filters.limit);
  const search = filters.search?.trim();
  const params: unknown[] = [];
  const parameter = (value: unknown) => { params.push(value); return `$${params.length}`; };
  let where = "";
  if (search) {
    const term = `%${search}%`;
    where = `WHERE name ILIKE ${parameter(term)} OR company ILIKE ${parameter(term)} OR email ILIKE ${parameter(term)} OR website_url ILIKE ${parameter(term)}`;
  }
  const countRows = await query<{ count: number | string }>(`SELECT COUNT(*)::int AS count FROM leads ${where}`, params);
  const pageParams = [...params, limit, (page - 1) * limit];
  const rows = await query<Record<string, unknown>>(`SELECT * FROM leads ${where} ORDER BY created_at DESC LIMIT $${pageParams.length - 1} OFFSET $${pageParams.length}`, pageParams);
  return { rows, total: Number(countRows[0]?.count ?? 0), page, limit };
}

export async function saveTeamScan(token: string, websiteUrl: string, auditResult: AuditResult): Promise<number> {
  const rows = await query<{ id: number }>(
    `INSERT INTO saved_scans (session_token_hash, website_url, website_title, score, audit_results)
     VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id`,
    [hashSessionToken(token), websiteUrl, auditResult.websiteTitle, auditResult.score, JSON.stringify(auditResult)],
  );
  return rows[0]!.id;
}

export async function listTeamScans(token: string, filters: Pick<DashboardQuery, "page" | "limit" | "search"> = {}): Promise<PagedResult<Record<string, unknown>>> {
  const page = sanitizePage(filters.page);
  const limit = sanitizeLimit(filters.limit);
  const params: unknown[] = [hashSessionToken(token), migratedManusOwner];
  const search = filters.search?.trim();
  let where = "WHERE (session_token_hash = $1 OR session_token_hash = $2)";
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (website_url ILIKE $${params.length} OR COALESCE(website_title, '') ILIKE $${params.length})`;
  }
  const countRows = await query<{ count: number | string }>(`SELECT COUNT(*)::int AS count FROM saved_scans ${where}`, params);
  const pageParams = [...params, limit, (page - 1) * limit];
  const rows = await query<Record<string, unknown>>(`SELECT * FROM saved_scans ${where} ORDER BY created_at DESC LIMIT $${pageParams.length - 1} OFFSET $${pageParams.length}`, pageParams);
  return { rows, total: Number(countRows[0]?.count ?? 0), page, limit };
}

export async function getTeamScan(token: string, id: number): Promise<Record<string, unknown> | null> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM saved_scans WHERE id = $1 AND (session_token_hash = $2 OR session_token_hash = $3) LIMIT 1", [id, hashSessionToken(token), migratedManusOwner]);
  return rows[0] ?? null;
}

export async function listAllScans(filters: DashboardQuery = {}): Promise<PagedResult<Record<string, unknown>>> {
  const page = sanitizePage(filters.page);
  const limit = sanitizeLimit(filters.limit);
  const { where, params } = scanClauses(filters);
  const countRows = await query<{ count: number | string }>(`SELECT COUNT(*)::int AS count FROM scans ${where}`, params);
  const pageParams = [...params, limit, (page - 1) * limit];
  const rows = await query<Record<string, unknown>>(
    `SELECT *, ${scanChannelSql()} AS channel FROM scans ${where} ORDER BY created_at DESC LIMIT $${pageParams.length - 1} OFFSET $${pageParams.length}`,
    pageParams,
  );
  return { rows, total: Number(countRows[0]?.count ?? 0), page, limit };
}

export async function listCampaigns(): Promise<string[]> {
  const rows = await query<{ utm_campaign: string }>("SELECT DISTINCT utm_campaign FROM scans WHERE utm_campaign IS NOT NULL AND TRIM(utm_campaign) <> '' ORDER BY utm_campaign ASC");
  return rows.map(row => row.utm_campaign);
}
