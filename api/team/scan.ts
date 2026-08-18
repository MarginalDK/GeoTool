import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { getTeamScan } from "../../lib/repository.js";
import { isValidTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  const token = getCookie(req, TEAM_SESSION_COOKIE);
  if (!token || !(await isValidTeamSession(token))) return sendJson(res, 401, { error: "Log ind for at se denne scan." });
  const id = Number(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id);
  if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: "Ugyldigt scan-id." });
  const scan = await getTeamScan(token, id);
  if (!scan) return sendJson(res, 404, { error: "Scan ikke fundet." });
  return sendJson(res, 200, { scan });
}
