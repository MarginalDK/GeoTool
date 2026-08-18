import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { subscribeToNewsletter } from "../../lib/activeCampaign.js";
import { notifyLead } from "../../lib/email.js";
import { requireMethod, sendJson } from "../../lib/http.js";

const checkSchema = z.object({
  id: z.string(), category: z.string(), title: z.string(), passed: z.boolean(), explanation: z.string(), details: z.string().optional(),
});
const auditSchema = z.object({ score: z.number(), checks: z.array(checkSchema), websiteTitle: z.string(), pagesScanned: z.number() });
const inputSchema = z.object({
  email: z.string().email().max(320),
  name: z.string().trim().max(255).optional(),
  websiteUrl: z.string().url().max(512).optional(),
  auditResult: auditSchema.optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;
  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return sendJson(res, 400, { error: "Ugyldig input." });

  const input = parsed.data;
  try {
    await subscribeToNewsletter({ email: input.email, name: input.name });
    let reportSent = false;
    if (input.auditResult && input.websiteUrl) {
      await notifyLead({
        name: input.name || "der",
        email: input.email,
        websiteUrl: input.websiteUrl,
        auditResult: input.auditResult,
        isNewsletterSignup: true,
      });
      reportSent = true;
    }
    return sendJson(res, 200, { success: true, reportSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunne ikke tilmelde nyhedsbrevet.";
    return sendJson(res, 502, { error: message });
  }
}
