import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCookie, requireMethod, sendJson } from "../../lib/http.js";
import { isValidTeamSession, TEAM_SESSION_COOKIE } from "../../lib/session.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  const token = getCookie(req, TEAM_SESSION_COOKIE);
  return sendJson(res, 200, { isLoggedIn: await isValidTeamSession(token) });
}
