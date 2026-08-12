import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireMethod, sendJson } from "../../lib/http";
import { getScanCount } from "../../lib/repository";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  try {
    return sendJson(res, 200, { count: await getScanCount() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunne ikke hente antal scans.";
    return sendJson(res, 500, { error: message });
  }
}
