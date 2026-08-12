import { Router, Request, Response } from "express";
import type { Express } from "express";
import { crawlWebsite } from "./crawler";
import { analyzeWebsite } from "./analyzer";
import { insertScan, getPercentile } from "./geoDb";
import { withSlot } from "./queue";

const SCAN_API_KEY = process.env.SCAN_API_KEY ?? "";

function validateApiKey(req: Request, res: Response): boolean {
  if (!SCAN_API_KEY) {
    // No key configured — deny all requests
    res.status(503).json({ error: "API access is not configured on this server." });
    return false;
  }
  const key =
    req.headers["x-api-key"] ??
    req.headers["authorization"]?.toString().replace(/^Bearer\s+/i, "");
  if (!key || key !== SCAN_API_KEY) {
    res.status(401).json({ error: "Invalid or missing API key. Pass it as X-Api-Key header." });
    return false;
  }
  return true;
}

export function registerRestApi(app: Express) {
  const api = Router();

  /**
   * POST /api/scan
   *
   * Headers:
   *   X-Api-Key: <your key>          (or Authorization: Bearer <your key>)
   *   Content-Type: application/json
   *
   * Body:
   *   { "url": "https://example.com" }
   *
   * Response 200:
   *   {
   *     "url": "https://example.com",
   *     "websiteTitle": "...",
   *     "score": 67,
   *     "percentile": 72,
   *     "pagesScanned": 3,
   *     "scannedPages": ["https://...", ...],
   *     "checks": [
   *       {
   *         "id": "schema-org",
   *         "category": "Strukturerede Data",
   *         "title": "Virksomhedsidentitet (Schema)",
   *         "passed": true,
   *         "explanation": "...",
   *         "details": "..."
   *       },
   *       ...
   *     ]
   *   }
   */
  api.post("/scan", async (req: Request, res: Response) => {
    if (!validateApiKey(req, res)) return;

    const { url, utm_source, utm_medium, utm_campaign, referrer } = req.body ?? {};
    if (!url || typeof url !== "string" || url.trim().length < 4) {
      res.status(400).json({ error: "Missing or invalid 'url' in request body." });
      return;
    }

    try {
      const result = await withSlot(async () => {
        const pages = await crawlWebsite(url.trim());
        if (!pages || pages.length === 0) {
          throw new Error("Kunne ikke hente indhold fra hjemmesiden. Kontrollér at URL'en er korrekt.");
        }
        const auditResult = await analyzeWebsite(pages);
        const scannedUrls = pages.map((p) => p.url);

        // Fire-and-forget DB insert with source=api and optional UTM fields
        insertScan(auditResult.score, url.trim(), {
          source: "api",
          utmSource: typeof utm_source === "string" ? utm_source : undefined,
          utmMedium: typeof utm_medium === "string" ? utm_medium : undefined,
          utmCampaign: typeof utm_campaign === "string" ? utm_campaign : undefined,
          referrer: typeof referrer === "string" ? referrer : undefined,
        }).catch((e) =>
          console.error("[REST /api/scan] insertScan failed:", e)
        );

        const percentile = await getPercentile(auditResult.score);

        return {
          url: url.trim(),
          websiteTitle: auditResult.websiteTitle,
          score: auditResult.score,
          percentile,
          pagesScanned: auditResult.pagesScanned,
          scannedPages: scannedUrls,
          checks: auditResult.checks,
        };
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[REST /api/scan] Error:", msg);

      if (msg.includes("Queue is full") || msg.includes("Timed out")) {
        res.status(503).json({ error: "Serveren er optaget. Prøv igen om et øjeblik." });
        return;
      }
      res.status(500).json({ error: msg.length < 300 ? msg : "Scanning fejlede — prøv igen." });
    }
  });

  /**
   * GET /api/scan/status
   * Returns queue stats and a simple health check — no auth required.
   */
  api.get("/scan/status", (_req: Request, res: Response) => {
    const { getQueueStats } = require("./queue") as typeof import("./queue");
    const stats = getQueueStats();
    res.json({ status: "ok", queue: stats });
  });

  app.use("/api", api);
}
