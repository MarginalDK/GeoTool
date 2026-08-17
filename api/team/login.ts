import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { requireMethod, sendJson, setCookie } from "../../lib/http.js";
import { createTeamSession, TEAM_SESSION_COOKIE, validTeamCredentials } from "../../lib/session.js";

const inputSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;
  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success || !validTeamCredentials(parsed.data.username, parsed.data.password)) {
    return sendJson(res, 401, { error: "Forkert brugernavn eller adgangskode." });
  }

  const token = await createTeamSession();
  setCookie(res, TEAM_SESSION_COOKIE, token, 30 * 24 * 60 * 60);
  return sendJson(res, 200, { success: true });
}
