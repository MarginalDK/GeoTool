import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { listAllScans, listLeads, listTeamScans } from "../../lib/repository.js";
import { isValidTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  const token = getCookie(req, TEAM_SESSION_COOKIE);
  if (!token || !(await isValidTeamSession(token))) return sendJson(res, 401, { error: "Log ind for at se dashboardet." });

  const [scans, leads, allScans] = await Promise.all([
    listTeamScans(token),
    listLeads(),
    listAllScans(),
  ]);
  return sendJson(res, 200, { scans, leads, allScans });
}
