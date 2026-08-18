import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { analyzeWebsite } from "../../lib/audit.js";
import { crawlWebsite } from "../../lib/crawler.js";
import { getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { getPercentile, recordScan, saveTeamScan } from "../../lib/repository.js";
import { acquirePublicScanLease } from "../../lib/scanQueue.js";
import { isValidTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";

const requestSchema = z.object({
  url: z.string().trim().min(3).max(512),
  utmSource: z.string().trim().max(255).optional(),
  utmMedium: z.string().trim().max(255).optional(),
  utmCampaign: z.string().trim().max(255).optional(),
  referrer: z.string().trim().max(1024).optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;

  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return sendJson(res, 400, { error: "Ugyldig input.", details: parsed.error.flatten() });

  try {
    const sessionToken = getCookie(req, TEAM_SESSION_COOKIE);
    const isTeam = await isValidTeamSession(sessionToken);
    const lease = isTeam ? null : await acquirePublicScanLease();
    if (!isTeam && !lease) return sendJson(res, 429, { error: "Der er i øjeblikket mange der tester deres hjemmeside. Prøv igen om et øjeblik.", retryAfterMs: 2000 });

    try {
    const pages = await crawlWebsite(parsed.data.url);
    const auditResult = await analyzeWebsite(pages);

    await recordScan(auditResult.score, parsed.data.url, {
      source: isTeam ? "team" : "public",
      utmSource: parsed.data.utmSource,
      utmMedium: parsed.data.utmMedium,
      utmCampaign: parsed.data.utmCampaign,
      referrer: parsed.data.referrer,
    });

    const percentile = await getPercentile(auditResult.score);
    const savedScanId = isTeam && sessionToken
      ? await saveTeamScan(sessionToken, parsed.data.url, auditResult)
      : undefined;

    return sendJson(res, 200, {
      auditResult,
      percentile,
      scannedUrls: pages.map(page => page.url),
      savedScanId,
    });
    } finally {
      await lease?.release().catch(() => undefined);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scanning fejlede.";
    return sendJson(res, 500, { error: message.length < 200 ? message : "Scanning fejlede — prøv igen om et øjeblik." });
  }
}

export const config = { maxDuration: 60 };
