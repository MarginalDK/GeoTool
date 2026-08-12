/**
 * dataLayer helper — pushes events to Google Tag Manager's dataLayer.
 * Safe to call even if GTM hasn't loaded yet (dataLayer is pre-initialised).
 */

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

// Ensure dataLayer exists before GTM loads
if (typeof window !== "undefined") {
  window.dataLayer = window.dataLayer || [];
}

/** Push any event object to the dataLayer */
export function pushEvent(event: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(event);
}

// ─── Typed event helpers ──────────────────────────────────────────────────────

/** Fired when the user clicks "Scan nu" */
export function trackScanStart(url: string): void {
  pushEvent({
    event: "geo_scan_start",
    website_url: url,
  });
}

/** Fired when the scan completes successfully */
export function trackScanComplete(params: {
  url: string;
  score: number;
  pagesScanned: number;
  passedChecks: number;
  totalChecks: number;
}): void {
  pushEvent({
    event: "geo_scan_complete",
    website_url: params.url,
    geo_score: params.score,
    pages_scanned: params.pagesScanned,
    checks_passed: params.passedChecks,
    checks_total: params.totalChecks,
  });
}

/** Fired when the lead form is submitted (consultation request) */
export function trackLeadSubmit(params: {
  url: string;
  score: number;
  position?: string;
}): void {
  pushEvent({
    event: "geo_lead_submit",
    website_url: params.url,
    geo_score: params.score,
    lead_position: params.position ?? "",
  });
}

/** Fired when the newsletter / rapport form is submitted */
export function trackNewsletterSubmit(params: {
  url: string;
  score: number;
}): void {
  pushEvent({
    event: "geo_newsletter_submit",
    website_url: params.url,
    geo_score: params.score,
  });
}
