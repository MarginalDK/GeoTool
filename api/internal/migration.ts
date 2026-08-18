import { createHash, timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { query, transaction } from "../../lib/db.js";
import { requireMethod, sendJson } from "../../lib/http.js";

const tokenVerifier = "15248042dfbd386c9624519e4791854442e02a67d1bc3588de09917b83c79c6f";
const migratedOwner = "manus-migrated-legacy";
const requiredConfirmation = "REPLACE_SCAN_DATA";

type SourceScan = { id: number; score: number; websiteUrl: string | null; createdAt: string; source?: "public" | "team" | "api"; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; referrer?: string | null };
type SourceSavedScan = { id: number; websiteUrl: string; websiteTitle?: string | null; score: number; auditResults: unknown; createdAt: string };
type SourceLead = { id: number; name: string; position?: string | null; email: string; websiteUrl: string; score: number; auditResults: unknown; createdAt: string };

function authorized(req: VercelRequest): boolean {
  const supplied = req.headers["x-geo-migration-token"];
  const value = Array.isArray(supplied) ? supplied[0] : supplied;
  if (!value) return false;
  const hash = createHash("sha256").update(value).digest("hex");
  return timingSafeEqual(Buffer.from(hash), Buffer.from(tokenVerifier));
}

function isArray(value: unknown): value is unknown[] { return Array.isArray(value); }

function validScan(row: unknown): row is SourceScan {
  const record = row as Partial<SourceScan>;
  return !!record && Number.isInteger(record.id) && typeof record.score === "number" && typeof record.createdAt === "string";
}
function validSavedScan(row: unknown): row is SourceSavedScan {
  const record = row as Partial<SourceSavedScan>;
  return !!record && Number.isInteger(record.id) && typeof record.websiteUrl === "string" && typeof record.score === "number" && typeof record.createdAt === "string" && record.auditResults !== undefined;
}
function validLead(row: unknown): row is SourceLead {
  const record = row as Partial<SourceLead>;
  return !!record && Number.isInteger(record.id) && typeof record.name === "string" && typeof record.email === "string" && typeof record.websiteUrl === "string" && typeof record.score === "number" && typeof record.createdAt === "string" && record.auditResults !== undefined;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET", "POST"])) return;
  res.setHeader("Cache-Control", "no-store");
  if (!authorized(req)) return sendJson(res, 401, { error: "Unauthorized migration request." });

  if (req.method === "GET") {
    const [scans, savedScans, leads] = await Promise.all([
      query("SELECT id, score, website_url, source, utm_source, utm_medium, utm_campaign, referrer, created_at FROM scans ORDER BY id"),
      query("SELECT id, session_token_hash, website_url, website_title, score, audit_results, created_at FROM saved_scans ORDER BY id"),
      query("SELECT id, name, company, email, phone, website_url, score, audit_results, created_at FROM leads ORDER BY id"),
    ]);
    return sendJson(res, 200, { format: "geo-audit-neon-backup-v1", exportedAt: new Date().toISOString(), tables: { scans: scans.length, savedScans: savedScans.length, leads: leads.length }, data: { scans, savedScans, leads } });
  }

  if (req.headers["x-geo-migration-confirm"] !== requiredConfirmation) return sendJson(res, 400, { error: "Explicit replacement confirmation is required." });
  const body = req.body as { data?: { scans?: unknown; savedScans?: unknown; leads?: unknown } };
  const scans = body?.data?.scans;
  const savedScans = body?.data?.savedScans;
  const leads = body?.data?.leads;
  if (!isArray(scans) || !isArray(savedScans) || !isArray(leads) || !scans.every(validScan) || !savedScans.every(validSavedScan) || !leads.every(validLead)) return sendJson(res, 400, { error: "Migration payload failed validation." });

  const sourceScans = scans.map(row => ({ id: row.id, score: row.score, website_url: row.websiteUrl, source: row.source ?? "public", utm_source: row.utmSource ?? null, utm_medium: row.utmMedium ?? null, utm_campaign: row.utmCampaign ?? null, referrer: row.referrer ?? null, created_at: row.createdAt }));
  const sourceSavedScans = savedScans.map(row => ({ id: row.id, session_token_hash: migratedOwner, website_url: row.websiteUrl, website_title: row.websiteTitle ?? null, score: row.score, audit_results: row.auditResults, created_at: row.createdAt }));
  const sourceLeads = leads.map(row => ({ id: row.id, name: row.name, company: row.position?.trim() || "Ikke oplyst", email: row.email, phone: null, website_url: row.websiteUrl, score: row.score, audit_results: row.auditResults, created_at: row.createdAt }));

  const statements: Array<{ statement: string; params?: unknown[] }> = [
    { statement: "DELETE FROM leads" },
    { statement: "DELETE FROM saved_scans" },
    { statement: "DELETE FROM scans" },
  ];
  if (sourceScans.length) statements.push({ statement: `INSERT INTO scans (id, score, website_url, source, utm_source, utm_medium, utm_campaign, referrer, created_at) OVERRIDING SYSTEM VALUE SELECT id, score, website_url, source, utm_source, utm_medium, utm_campaign, referrer, created_at FROM jsonb_to_recordset($1::jsonb) AS row(id BIGINT, score NUMERIC, website_url TEXT, source TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, referrer TEXT, created_at TIMESTAMPTZ)`, params: [JSON.stringify(sourceScans)] });
  if (sourceSavedScans.length) statements.push({ statement: `INSERT INTO saved_scans (id, session_token_hash, website_url, website_title, score, audit_results, created_at) OVERRIDING SYSTEM VALUE SELECT id, session_token_hash, website_url, website_title, score, audit_results, created_at FROM jsonb_to_recordset($1::jsonb) AS row(id BIGINT, session_token_hash TEXT, website_url TEXT, website_title TEXT, score NUMERIC, audit_results JSONB, created_at TIMESTAMPTZ)`, params: [JSON.stringify(sourceSavedScans)] });
  if (sourceLeads.length) statements.push({ statement: `INSERT INTO leads (id, name, company, email, phone, website_url, score, audit_results, created_at) OVERRIDING SYSTEM VALUE SELECT id, name, company, email, phone, website_url, score, audit_results, created_at FROM jsonb_to_recordset($1::jsonb) AS row(id BIGINT, name TEXT, company TEXT, email TEXT, phone TEXT, website_url TEXT, score NUMERIC, audit_results JSONB, created_at TIMESTAMPTZ)`, params: [JSON.stringify(sourceLeads)] });
  statements.push(
    { statement: "SELECT setval(pg_get_serial_sequence('scans', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM scans), 1), 1), true)" },
    { statement: "SELECT setval(pg_get_serial_sequence('saved_scans', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM saved_scans), 1), 1), true)" },
    { statement: "SELECT setval(pg_get_serial_sequence('leads', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM leads), 1), 1), true)" },
  );
  await transaction(statements);

  return sendJson(res, 200, { success: true, tables: { scans: sourceScans.length, savedScans: sourceSavedScans.length, leads: sourceLeads.length }, migratedSavedScanOwner: migratedOwner });
}
