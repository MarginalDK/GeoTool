declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

export function pushTrackingEvent(event: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(event);
}

export function trackScanStart(url: string): void {
  pushTrackingEvent({ event: "geo_scan_start", website_url: url });
}

export function trackScanComplete(input: { url: string; score: number; pagesScanned: number; passedChecks: number; totalChecks: number }): void {
  pushTrackingEvent({
    event: "geo_scan_complete",
    website_url: input.url,
    geo_score: input.score,
    pages_scanned: input.pagesScanned,
    checks_passed: input.passedChecks,
    checks_total: input.totalChecks,
  });
}

export function trackLeadSubmit(input: { url: string; score: number; position?: string }): void {
  pushTrackingEvent({ event: "geo_lead_submit", website_url: input.url, geo_score: input.score, lead_position: input.position || "" });
}

export function trackNewsletterSubmit(input: { url: string; score: number }): void {
  pushTrackingEvent({ event: "geo_newsletter_submit", website_url: input.url, geo_score: input.score });
}
