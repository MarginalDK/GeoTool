import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { analyzeWebsite } from "../lib/audit.js";
import { crawlWebsite } from "../lib/crawler.js";
import { requireMethod, sendJson, validScanApiKey } from "../lib/http.js";
import { getPercentile, recordScan } from "../lib/repository.js";
import { acquirePublicScanLease } from "../lib/scanQueue.js";

const inputSchema = z.object({
  url: z.string().trim().min(4).max(512),
  utm_source: z.string().max(255).optional(),
  utm_medium: z.string().max(255).optional(),
  utm_campaign: z.string().max(255).optional(),
  referrer: z.string().max(1024).optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;
  if (!process.env.SCAN_API_KEY) return sendJson(res, 503, { error: "API access is not configured on this server." });
  if (!validScanApiKey(req)) return sendJson(res, 401, { error: "Invalid or missing API key. Pass it as X-Api-Key header." });

  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return sendJson(res, 400, { error: "Missing or invalid 'url' in request body." });

  const lease = await acquirePublicScanLease();
  if (!lease) return sendJson(res, 503, { error: "Serveren er optaget. Prøv igen om et øjeblik." });

  try {
    const pages = await crawlWebsite(parsed.data.url);
    if (!pages.length) throw new Error("Kunne ikke hente indhold fra hjemmesiden. Kontrollér at URL'en er korrekt.");
    const auditResult = await analyzeWebsite(pages);
    await recordScan(auditResult.score, parsed.data.url, {
      source: "api",
      utmSource: parsed.data.utm_source,
      utmMedium: parsed.data.utm_medium,
      utmCampaign: parsed.data.utm_campaign,
      referrer: parsed.data.referrer,
    });
    const percentile = await getPercentile(auditResult.score);
    return sendJson(res, 200, {
      url: parsed.data.url,
      websiteTitle: auditResult.websiteTitle,
      score: auditResult.score,
      percentile,
      pagesScanned: auditResult.pagesScanned,
      scannedPages: pages.map((page) => page.url),
      checks: auditResult.checks,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scanning fejlede — prøv igen.";
    return sendJson(res, 500, { error: message.length < 300 ? message : "Scanning fejlede — prøv igen." });
  } finally {
    await lease.release().catch(() => undefined);
  }
}

export const config = { maxDuration: 60 };
