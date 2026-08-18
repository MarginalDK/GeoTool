import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { addContactToActiveCampaign } from "../../lib/activeCampaign.js";
import { notifyLead, notifyTeam } from "../../lib/email.js";
import { requireMethod, sendJson } from "../../lib/http.js";
import { recordLead } from "../../lib/repository.js";

const auditSchema = z.object({
  score: z.number(),
  checks: z.array(z.object({
    id: z.string(), category: z.string(), title: z.string(), passed: z.boolean(), explanation: z.string(), details: z.string().optional(),
  })),
  websiteTitle: z.string(),
  pagesScanned: z.number(),
});

const inputSchema = z.object({
  name: z.string().trim().min(1).max(255),
  company: z.string().trim().min(1).max(255),
  email: z.string().email().max(320),
  phone: z.string().trim().min(1).max(64),
  subscribeNewsletter: z.boolean().default(false),
  websiteUrl: z.string().url().max(512),
  auditResult: auditSchema,
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, ["POST"])) return;
  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return sendJson(res, 400, { error: "Ugyldig input.", details: parsed.error.flatten() });

  const input = parsed.data;
  try {
    await recordLead(input);

    const tags = ["Uddannelse", "Tool: GEO-analyse", "Book: GEO-konsultation", "Interesse: Ring mig op"];
    const outcomes = await Promise.allSettled([
      addContactToActiveCampaign({
        email: input.email,
        firstName: input.name.split(" ")[0],
        lastName: input.name.split(" ").slice(1).join(" ") || undefined,
        company: input.company,
        phone: input.phone,
        tags,
        status: input.subscribeNewsletter ? "subscribed" : "unconfirmed",
      }),
      notifyLead({ ...input, isNewsletterSignup: input.subscribeNewsletter }),
      notifyTeam(input),
    ]);
    const integrations = ["activeCampaign", "leadEmail", "teamEmail"].map((name, index) => {
      const outcome = outcomes[index]!;
      return outcome.status === "fulfilled"
        ? { name, success: true }
        : { name, success: false, error: outcome.reason instanceof Error ? outcome.reason.message : "Integration failed." };
    });
    const failures = integrations.filter(integration => !integration.success);
    if (failures.length) console.error("GEO lead integration failure", { failures, email: input.email, websiteUrl: input.websiteUrl });

    return sendJson(res, failures.length ? 207 : 200, { success: failures.length === 0, leadSaved: true, integrations });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunne ikke gemme leadet.";
    return sendJson(res, 500, { error: message });
  }
}
