import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { listAllScans, listCampaigns, listLeads, listTeamScans } from "../../lib/repository.js";
import { isValidTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";
import type { ScanSource } from "../../lib/types.js";

function queryValue(value: string | string[] | undefined, maxLength = 120): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  const trimmed = candidate?.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function positiveInteger(value: string | string[] | undefined, fallback: number): number {
  const parsed = Number(queryValue(value, 12));
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 1000) : fallback;
}

function isoDate(value: string | string[] | undefined): string | undefined {
  const candidate = queryValue(value, 10);
  return candidate && /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : undefined;
}

function scanSource(value: string | string[] | undefined): ScanSource | undefined {
  const candidate = queryValue(value, 12);
  return candidate === "public" || candidate === "team" || candidate === "api" ? candidate : undefined;
}

function channel(value: string | string[] | undefined): string | undefined {
  const candidate = queryValue(value, 32)?.toLowerCase();
  return ["activecampaign", "facebook", "google", "instagram", "organic", "unknown"].includes(candidate ?? "") ? candidate : undefined;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  const token = getCookie(req, TEAM_SESSION_COOKIE);
  if (!token || !(await isValidTeamSession(token))) return sendJson(res, 401, { error: "Log ind for at se dashboardet." });

  const limit = Math.min(100, positiveInteger(req.query.limit, 25));
  const [scans, leads, allScans, campaigns] = await Promise.all([
    listTeamScans(token, {
      page: positiveInteger(req.query.scanPage, 1),
      limit,
      search: queryValue(req.query.scanSearch),
    }),
    listLeads({
      page: positiveInteger(req.query.leadPage, 1),
      limit,
      search: queryValue(req.query.leadSearch),
    }),
    listAllScans({
      page: positiveInteger(req.query.allPage, 1),
      limit,
      search: queryValue(req.query.allSearch),
      dateFrom: isoDate(req.query.dateFrom),
      dateTo: isoDate(req.query.dateTo),
      source: scanSource(req.query.source),
      channel: channel(req.query.channel),
      campaign: queryValue(req.query.campaign),
    }),
    listCampaigns(),
  ]);

  return sendJson(res, 200, { scans, leads, allScans, campaigns });
}
