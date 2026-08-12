import { createHash } from "node:crypto";
import { execute, query } from "./db";
import type { AuditResult, ScanSource, TrackingFields } from "./types";

function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

export async function recordScan(score: number, websiteUrl: string, tracking: TrackingFields = {}): Promise<void> {
  await execute(
    `INSERT INTO scans (score, website_url, source, utm_source, utm_medium, utm_campaign, referrer)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [score, websiteUrl, tracking.source ?? "public", tracking.utmSource ?? null, tracking.utmMedium ?? null, tracking.utmCampaign ?? null, tracking.referrer ?? null],
  );
}

export async function getScanCount(): Promise<number> {
  const rows = await query<{ count: number | string }>("SELECT COUNT(*) AS count FROM scans");
  return Number(rows[0]?.count ?? 0);
}

export async function getPercentile(score: number): Promise<number> {
  const rows = await query<{ count: number | string }>("SELECT COUNT(*) AS count FROM scans WHERE score <= ?", [score]);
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
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [input.name, input.company, input.email, input.phone ?? null, input.websiteUrl, input.auditResult.score, JSON.stringify(input.auditResult)],
  );
}

export async function listLeads() {
  return query("SELECT * FROM leads ORDER BY created_at DESC LIMIT 100");
}

export async function saveTeamScan(token: string, websiteUrl: string, auditResult: AuditResult): Promise<number> {
  await execute(
    `INSERT INTO saved_scans (session_token_hash, website_url, website_title, score, audit_results)
     VALUES (?, ?, ?, ?, ?)`,
    [hashSessionToken(token), websiteUrl, auditResult.websiteTitle, auditResult.score, JSON.stringify(auditResult)],
  );
  const rows = await query<{ id: number | string }>("SELECT LAST_INSERT_ID() AS id");
  return Number(rows[0]?.id ?? 0);
}

export async function listTeamScans(token: string) {
  return query(
    "SELECT * FROM saved_scans WHERE session_token_hash = ? ORDER BY created_at DESC LIMIT 100",
    [hashSessionToken(token)],
  );
}

export async function listAllScans(filters: { dateFrom?: Date; dateTo?: Date; source?: ScanSource; campaign?: string } = {}) {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filters.dateFrom) { clauses.push("created_at >= ?"); params.push(filters.dateFrom); }
  if (filters.dateTo) { clauses.push("created_at <= ?"); params.push(filters.dateTo); }
  if (filters.source) { clauses.push("source = ?"); params.push(filters.source); }
  if (filters.campaign) { clauses.push("utm_campaign = ?"); params.push(filters.campaign); }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return query(`SELECT * FROM scans ${where} ORDER BY created_at DESC LIMIT 250`, params);
}
