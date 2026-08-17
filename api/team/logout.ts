import type { VercelRequest, VercelResponse } from "@vercel/node";
import { clearCookie, getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { deleteTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;
  await deleteTeamSession(getCookie(req, TEAM_SESSION_COOKIE));
  clearCookie(res, TEAM_SESSION_COOKIE);
  return sendJson(res, 200, { success: true });
}
