import type { AuditResult, ScanSource } from "./types.js";

export interface ScanRow {
  id: number;
  score: string;
  website_url: string | null;
  source: ScanSource;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer: string | null;
  created_at: string;
}

export interface LeadRow {
  id: number;
  name: string;
  company: string;
  email: string;
  phone: string | null;
  website_url: string;
  score: string;
  audit_results: AuditResult;
  created_at: string;
}
