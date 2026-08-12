export interface CheckResult {
  id: string;
  category: string;
  title: string;
  passed: boolean;
  explanation: string;
  details?: string;
}

export interface AuditResult {
  score: number;
  checks: CheckResult[];
  websiteTitle: string;
  pagesScanned: number;
}

export interface CrawledPage {
  url: string;
  html: string;
  title: string;
  links: string[];
}

export type ScanSource = "public" | "team" | "api";

export interface TrackingFields {
  source?: ScanSource;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
}
