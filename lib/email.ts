import type { AuditResult } from "./types.js";

const mandrillUrl = "https://mandrillapp.com/api/1.0/messages/send.json";

async function sendMandrill(to: string, subject: string, html: string): Promise<void> {
  const key = process.env.MANDRILL_API_KEY;
  if (!key) return;
  const response = await fetch(mandrillUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      key,
      message: {
        subject,
        html,
        from_email: "noreply@marginal.dk",
        from_name: "Marginal GEO",
        to: [{ email: to, type: "to" }],
      },
    }),
  });
  if (!response.ok) throw new Error(`Mandrill failed with status ${response.status}.`);
}

function summary(audit: AuditResult): string {
  const failed = audit.checks.filter(check => !check.passed).map(check => check.title).join(", ");
  return `<p>GEO-score: <strong>${audit.score}/100</strong></p><p>Manglende områder: ${failed || "Ingen"}</p>`;
}

export async function notifyLead(input: {
  name: string;
  email: string;
  websiteUrl: string;
  auditResult: AuditResult;
}): Promise<void> {
  await sendMandrill(
    input.email,
    "Din GEO-analyse",
    `<h1>Tak for din GEO-analyse, ${input.name}</h1><p>Vi har analyseret <a href="${input.websiteUrl}">${input.websiteUrl}</a>.</p>${summary(input.auditResult)}`,
  );
}

export async function notifyTeam(input: {
  name: string;
  email: string;
  company: string;
  websiteUrl: string;
  auditResult: AuditResult;
}): Promise<void> {
  const recipients = ["nikkie@marginal.dk", "henrik@marginal.dk"];
  await Promise.all(recipients.map(recipient => sendMandrill(
    recipient,
    `Ny GEO-lead: ${input.name}`,
    `<h1>Ny GEO-lead</h1><p><strong>${input.name}</strong> fra ${input.company} (${input.email}) har analyseret ${input.websiteUrl}.</p>${summary(input.auditResult)}`,
  )));
}
