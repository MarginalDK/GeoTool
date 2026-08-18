import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { trackLeadSubmit, trackNewsletterSubmit, trackScanComplete, trackScanStart } from "./dataLayer.js";

let originalWindow: PropertyDescriptor | undefined;

beforeEach(() => {
  originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { dataLayer: [] } });
});

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("GTM data-layer events", () => {
  it("emits the original GEO scan conversion event set", () => {
    trackScanStart("https://example.com");
    trackScanComplete({ url: "https://example.com", score: 73, pagesScanned: 3, passedChecks: 7, totalChecks: 9 });

    expect(window.dataLayer).toEqual([
      { event: "geo_scan_start", website_url: "https://example.com" },
      { event: "geo_scan_complete", website_url: "https://example.com", geo_score: 73, pages_scanned: 3, checks_passed: 7, checks_total: 9 },
    ]);
  });

  it("emits lead and newsletter conversion events", () => {
    trackLeadSubmit({ url: "https://example.com", score: 48, position: "Marginal" });
    trackNewsletterSubmit({ url: "https://example.com", score: 48 });

    expect(window.dataLayer).toEqual([
      { event: "geo_lead_submit", website_url: "https://example.com", geo_score: 48, lead_position: "Marginal" },
      { event: "geo_newsletter_submit", website_url: "https://example.com", geo_score: 48 },
    ]);
  });
});
