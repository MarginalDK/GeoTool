import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireMethod, sendJson } from "../../lib/http.js";
import { getScanQueueStats } from "../../lib/scanQueue.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["GET"])) return;
  return sendJson(res, 200, { status: "ok", queue: await getScanQueueStats() });
}
