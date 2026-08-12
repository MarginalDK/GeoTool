/**
 * Capture UTM parameters and referrer at page load and persist in sessionStorage.
 * This ensures tracking data is available even if the user navigates before scanning.
 */

const STORAGE_KEY = "geo_tracking";

export interface TrackingParams {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
}

/** Call once at app startup to capture and persist UTM params + referrer */
export function captureTrackingParams(): void {
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source") ?? undefined;
  const utmMedium = params.get("utm_medium") ?? undefined;
  const utmCampaign = params.get("utm_campaign") ?? undefined;
  const referrer = document.referrer || undefined;

  // Only overwrite if we have new UTM data (preserve existing if navigating internally)
  const existing = getTrackingParams();
  const updated: TrackingParams = {
    utmSource: utmSource ?? existing.utmSource,
    utmMedium: utmMedium ?? existing.utmMedium,
    utmCampaign: utmCampaign ?? existing.utmCampaign,
    // Referrer: only capture once (first entry point)
    referrer: existing.referrer ?? referrer,
  };

  // Trim long referrers to 512 chars
  if (updated.referrer && updated.referrer.length > 512) {
    updated.referrer = updated.referrer.slice(0, 512);
  }

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // sessionStorage unavailable (private browsing etc.) — ignore
  }
}

/** Retrieve the captured tracking params */
export function getTrackingParams(): TrackingParams {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as TrackingParams;
  } catch {
    // ignore
  }
  return {};
}
