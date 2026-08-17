import { createHash } from "node:crypto";
import { execute, query } from "./db.js";
import type { AuditResult, ScanSource, TrackingFields } from "./types.js";

function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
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

export async function listLeads() {
  return query("SELECT * FROM leads ORDER BY created_at DESC LIMIT 100");
}

export async function saveTeamScan(token: string, websiteUrl: string, auditResult: AuditResult): Promise<number> {
  const rows = await query<{ id: number }>(
    `INSERT INTO saved_scans (session_token_hash, website_url, website_title, score, audit_results)
     VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id`,
    [hashSessionToken(token), websiteUrl, auditResult.websiteTitle, auditResult.score, JSON.stringify(auditResult)],
  );
  return rows[0]!.id;
}

export async function listTeamScans(token: string) {
  return query(
    "SELECT * FROM saved_scans WHERE session_token_hash = $1 ORDER BY created_at DESC LIMIT 100",
    [hashSessionToken(token)],
  );
}

export async function listAllScans(filters: { dateFrom?: Date; dateTo?: Date; source?: ScanSource; campaign?: string } = {}) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const parameter = (value: unknown) => { params.push(value); return `$${params.length}`; };
  if (filters.dateFrom) clauses.push(`created_at >= ${parameter(filters.dateFrom)}`);
  if (filters.dateTo) clauses.push(`created_at <= ${parameter(filters.dateTo)}`);
  if (filters.source) clauses.push(`source = ${parameter(filters.source)}`);
  if (filters.campaign) clauses.push(`utm_campaign = ${parameter(filters.campaign)}`);
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return query(`SELECT * FROM scans ${where} ORDER BY created_at DESC LIMIT 250`, params);
}
