import type { AuditResult, CheckResult } from "./types.js";

const mandrillUrl = "https://mandrillapp.com/api/1.0/messages/send.json";
const mandrillInfoUrl = "https://mandrillapp.com/api/1.0/users/info.json";
const adminRecipients = ["nikkie@marginal.dk", "nikkiebrandt@gmail.com", "henrik@marginal.dk"];
const fromEmail = "noreply@marginal.dk";
const fromName = "GEO Audit Tool";

type MandrillRecipientResult = { email?: string; status?: string; reject_reason?: string };

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;" })[character] ?? character);
}

function scoreColor(score: number): string {
  if (score <= 40) return "#ef4444";
  if (score <= 70) return "#f59e0b";
  return "#22c55e";
}

function statusLabel(passed: boolean): string {
  return passed ? "Bestået" : "Ikke bestået";
}

function checksHtml(checks: CheckResult[]): string {
  const groups = new Map<string, CheckResult[]>();
  for (const check of checks) groups.set(check.category, [...(groups.get(check.category) ?? []), check]);
  return Array.from(groups.entries()).map(([category, group]) => `
    <tr><td colspan="2" style="padding:15px 0 6px;border-top:1px solid #e7e7e7;color:#4d5d4d;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;">${escapeHtml(category)}</td></tr>
    ${group.map(check => `<tr><td style="padding:7px 0;color:#202020;font-size:14px;">${check.passed ? "✓" : "✕"} ${escapeHtml(check.title)}</td><td style="padding:7px 0;color:${check.passed ? "#278348" : "#c34a42"};font-size:12px;font-weight:700;text-align:right;">${statusLabel(check.passed)}</td></tr>${!check.passed ? `<tr><td colspan="2" style="padding:0 0 9px;color:#777;font-size:12px;line-height:1.5;">${escapeHtml(check.explanation)}</td></tr>` : ""}`).join("")}
  `).join("");
}

async function sendMandrill(to: string[], subject: string, html: string): Promise<void> {
  const key = process.env.MANDRILL_API_KEY;
  if (!key) throw new Error("MANDRILL_API_KEY is not configured.");
  const response = await fetch(mandrillUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      key,
      message: {
        subject,
        html,
        from_email: fromEmail,
        from_name: fromName,
        to: to.map(email => ({ email, type: "to" })),
        track_opens: true,
        track_clicks: true,
      },
    }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Mandrill failed with status ${response.status}: ${text.slice(0, 300)}`);
  let results: MandrillRecipientResult[] = [];
  try { results = JSON.parse(text) as MandrillRecipientResult[]; } catch { throw new Error("Mandrill returned an invalid response."); }
  const rejected = results.filter(result => result.status === "rejected" || result.status === "invalid");
  if (rejected.length) {
    throw new Error(`Mandrill rejected recipient(s): ${rejected.map(result => `${result.email ?? "unknown"}${result.reject_reason ? ` (${result.reject_reason})` : ""}`).join(", ")}`);
  }
}

function shell(title: string, subtitle: string, body: string): string {
  return `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#f5f4f0;font-family:Arial,sans-serif;color:#262626;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;background:#f5f4f0;"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;overflow:hidden;background:#fff;border-radius:14px;"><tr><td style="padding:28px 34px;background:#4d5d4d;color:#fff;"><div style="font-size:11px;font-weight:700;letter-spacing:.12em;color:#ffb59c;text-transform:uppercase;">Marginal · GEO Audit</div><h1 style="margin:10px 0 6px;font-family:Georgia,serif;font-size:25px;font-weight:500;">${escapeHtml(title)}</h1><p style="margin:0;color:#d2ded2;font-size:14px;line-height:1.5;">${escapeHtml(subtitle)}</p></td></tr><tr><td style="padding:30px 34px;">${body}</td></tr><tr><td style="padding:18px 34px;border-top:1px solid #ecece8;color:#92928c;font-size:11px;text-align:center;">GEO Audit Tool · Marginal</td></tr></table></td></tr></table></body></html>`;
}

export async function checkMandrillConnection(): Promise<{ ok: boolean; username?: string; error?: string }> {
  const key = process.env.MANDRILL_API_KEY;
  if (!key) return { ok: false, error: "MANDRILL_API_KEY is not configured." };
  try {
    const response = await fetch(mandrillInfoUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
    const result = await response.json() as { username?: string; error?: string };
    return response.ok && !result.error ? { ok: true, username: result.username } : { ok: false, error: result.error ?? `HTTP ${response.status}` };
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Mandrill connection failed." }; }
}

export async function notifyLead(input: { name: string; email: string; websiteUrl: string; auditResult: AuditResult; isNewsletterSignup?: boolean }): Promise<void> {
  const { auditResult } = input;
  const failedChecks = auditResult.checks.filter(check => !check.passed);
  const headline = input.isNewsletterSignup ? "Tak for din tilmelding" : "Din GEO Readiness Score";
  const intro = input.isNewsletterSignup
    ? "Tak for din tilmelding til vores nyhedsbrev. Her er en kopi af din GEO-rapport."
    : "Tak for at have testet din hjemmeside. Her er en oversigt over dine GEO-resultater.";
  const body = `<p style="margin:0 0 18px;color:#4f4f4b;font-size:15px;line-height:1.6;">Hej ${escapeHtml(input.name)},<br>${intro}</p><div style="margin:20px 0;padding:20px;border-radius:12px;background:#f5f7f3;text-align:center;"><div style="color:${scoreColor(auditResult.score)};font-size:48px;font-weight:800;line-height:1;">${auditResult.score}%</div><div style="margin-top:7px;color:#697069;font-size:13px;">${escapeHtml(auditResult.websiteTitle || input.websiteUrl)} · ${auditResult.pagesScanned} sider scannet</div></div>${failedChecks.length ? `<h2 style="margin:26px 0 10px;font-family:Georgia,serif;font-size:19px;font-weight:500;">Hvad du kan forbedre</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${checksHtml(auditResult.checks)}</table>` : ""}<p style="margin:24px 0 0;color:#666;font-size:13px;line-height:1.6;">Har du spørgsmål til rapporten, er du velkommen til at svare på denne email.</p>`;
  await sendMandrill([input.email], `${headline}: ${auditResult.score}% — ${input.websiteUrl}`, shell(headline, `Resultater for ${input.websiteUrl}`, body));
}

export async function notifyTeam(input: { name: string; email: string; company: string; phone?: string; websiteUrl: string; auditResult: AuditResult }): Promise<void> {
  const { auditResult } = input;
  const contactRows = [["Navn", input.name], ["Virksomhed", input.company], ["Email", input.email], ["Telefon", input.phone || "—"], ["Hjemmeside", input.websiteUrl]]
    .map(([label, value]) => `<tr><td style="padding:7px 0;color:#85857e;font-size:12px;width:120px;">${escapeHtml(label)}</td><td style="padding:7px 0;color:#292929;font-size:13px;font-weight:600;">${escapeHtml(value)}</td></tr>`).join("");
  const body = `<h2 style="margin:0 0 12px;font-family:Georgia,serif;font-size:20px;font-weight:500;">Ny GEO-lead</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${contactRows}</table><div style="margin:24px 0 18px;padding:18px;border-radius:12px;background:#f5f7f3;"><strong style="display:block;color:${scoreColor(auditResult.score)};font-size:33px;">${auditResult.score}%</strong><span style="color:#697069;font-size:12px;">GEO Readiness Score · ${auditResult.pagesScanned} sider scannet</span></div><h3 style="margin:0 0 8px;font-size:14px;">Detaljerede resultater</h3><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${checksHtml(auditResult.checks)}</table>`;
  await sendMandrill(adminRecipients, `Ny GEO-lead: ${input.name} fra ${input.websiteUrl}`, shell("Ny GEO-lead", "En virksomhed har anmodet om en GEO-konsultation", body));
}
