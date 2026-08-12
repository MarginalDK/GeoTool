/**
 * Email service using Mandrill (Mailchimp Transactional) API.
 * Sends admin notification emails and lead confirmation emails.
 */
import type { AuditResult, CheckResult } from "./analyzer";

const MANDRILL_API_KEY = process.env.MANDRILL_API_KEY;
const MANDRILL_API_URL = "https://mandrillapp.com/api/1.0";

const ADMIN_EMAILS = ["nikkie@marginal.dk", "nikkiebrandt@gmail.com", "henrik@marginal.dk"];
const FROM_EMAIL = "noreply@marginal.dk";
const FROM_NAME = "GEO Audit Tool";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score <= 40) return "#ef4444";
  if (score <= 70) return "#f59e0b";
  return "#22c55e";
}

function checkIcon(passed: boolean): string {
  return passed
    ? `<span style="color:#22c55e;font-size:16px;">✅</span>`
    : `<span style="color:#ef4444;font-size:16px;">❌</span>`;
}

function buildChecksHtml(checks: CheckResult[]): string {
  const grouped: Record<string, CheckResult[]> = {};
  for (const check of checks) {
    if (!grouped[check.category]) grouped[check.category] = [];
    grouped[check.category]!.push(check);
  }

  return Object.entries(grouped)
    .map(
      ([category, items]) => `
      <tr><td colspan="2" style="padding:12px 0 4px;font-weight:700;color:#374151;font-size:13px;text-transform:uppercase;letter-spacing:0.05em;border-top:1px solid #e5e7eb;">${category}</td></tr>
      ${items
        .map(
          (c) => `
        <tr>
          <td style="padding:6px 0;color:#111827;font-size:14px;">${checkIcon(c.passed)} ${c.title}</td>
          <td style="padding:6px 0;color:${c.passed ? "#22c55e" : "#ef4444"};font-size:13px;font-weight:600;text-align:right;">${c.passed ? "Bestået" : "Ikke bestået"}</td>
        </tr>
        ${!c.passed && c.explanation ? `<tr><td colspan="2" style="padding:2px 0 8px 24px;color:#6b7280;font-size:13px;font-style:italic;">${c.explanation}</td></tr>` : ""}
      `
        )
        .join("")}
    `
    )
    .join("");
}

/**
 * Send a single email via Mandrill API.
 */
async function sendViaMandrill(params: {
  to: string[];
  subject: string;
  html: string;
}): Promise<void> {
  if (!MANDRILL_API_KEY) {
    throw new Error("MANDRILL_API_KEY is not configured");
  }

  const body = {
    key: MANDRILL_API_KEY,
    message: {
      html: params.html,
      subject: params.subject,
      from_email: FROM_EMAIL,
      from_name: FROM_NAME,
      to: params.to.map((email) => ({ email, type: "to" })),
      track_opens: true,
      track_clicks: true,
    },
  };

  const res = await fetch(`${MANDRILL_API_URL}/messages/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mandrill API error ${res.status}: ${text}`);
  }

  const data = await res.json() as Array<{ status: string; email: string; reject_reason?: string }>;
  const failed = data.filter((r) => r.status === "rejected" || r.status === "invalid");
  if (failed.length > 0) {
    console.warn("[Mandrill] Some recipients failed:", failed);
  }
}

/**
 * Validate Mandrill credentials by calling the /users/info endpoint.
 */
export async function checkMandrillConnection(): Promise<{ ok: boolean; username?: string; error?: string }> {
  if (!MANDRILL_API_KEY) {
    return { ok: false, error: "MANDRILL_API_KEY not set" };
  }

  try {
    const res = await fetch(`${MANDRILL_API_URL}/users/info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: MANDRILL_API_KEY }),
    });

    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }

    const data = await res.json() as { username?: string; error?: string };
    if (data.error) {
      return { ok: false, error: data.error };
    }

    return { ok: true, username: data.username };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ─── Admin email ──────────────────────────────────────────────────────────────

export async function sendAdminEmail(params: {
  leadName: string;
  leadPosition: string;
  leadEmail: string;
  leadPhone?: string;
  websiteUrl: string;
  auditResult: AuditResult;
}): Promise<void> {
  const { leadName, leadPosition, leadEmail, leadPhone, websiteUrl, auditResult } = params;
  const color = scoreColor(auditResult.score);

  const html = `
<!DOCTYPE html>
<html lang="da">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">

        <!-- Header -->
        <tr><td style="background:#111827;padding:32px 40px;">
          <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">🎯 Nyt GEO-lead</h1>
          <p style="margin:8px 0 0;color:#9ca3af;font-size:14px;">En ny virksomhed har testet sin hjemmeside</p>
        </td></tr>

        <!-- Lead info -->
        <tr><td style="padding:32px 40px 0;">
          <h2 style="margin:0 0 16px;color:#111827;font-size:16px;font-weight:700;">Kontaktoplysninger</h2>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="padding:8px 0;color:#6b7280;font-size:14px;width:120px;">Navn</td>
              <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600;">${leadName}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#6b7280;font-size:14px;">Stilling</td>
              <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600;">${leadPosition}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#6b7280;font-size:14px;">Email</td>
              <td style="padding:8px 0;font-size:14px;"><a href="mailto:${leadEmail}" style="color:#6366f1;font-weight:600;">${leadEmail}</a></td>
            </tr>
            ${leadPhone ? `<tr>
              <td style="padding:8px 0;color:#6b7280;font-size:14px;width:120px;">Telefon</td>
              <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600;"><a href="tel:${leadPhone}" style="color:#6366f1;">${leadPhone}</a></td>
            </tr>` : ""}
            <tr>
              <td style="padding:8px 0;color:#6b7280;font-size:14px;">Hjemmeside</td>
              <td style="padding:8px 0;font-size:14px;"><a href="${websiteUrl}" style="color:#6366f1;font-weight:600;">${websiteUrl}</a></td>
            </tr>
          </table>
        </td></tr>

        <!-- Score -->
        <tr><td style="padding:24px 40px 0;">
          <h2 style="margin:0 0 16px;color:#111827;font-size:16px;font-weight:700;">GEO Readiness Score</h2>
          <div style="background:#f9fafb;border-radius:8px;padding:20px;text-align:center;">
            <div style="font-size:48px;font-weight:800;color:${color};">${auditResult.score}%</div>
            <div style="color:#6b7280;font-size:14px;margin-top:4px;">${auditResult.pagesScanned} sider scannet · ${auditResult.websiteTitle || websiteUrl}</div>
          </div>
        </td></tr>

        <!-- Checks -->
        <tr><td style="padding:24px 40px 32px;">
          <h2 style="margin:0 0 16px;color:#111827;font-size:16px;font-weight:700;">Detaljerede resultater</h2>
          <table width="100%" cellpadding="0" cellspacing="0">
            ${buildChecksHtml(auditResult.checks)}
          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
          <p style="margin:0;color:#9ca3af;font-size:12px;text-align:center;">GEO Audit Tool · Automatisk notifikation</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await sendViaMandrill({
    to: ADMIN_EMAILS,
    subject: `🎯 Nyt GEO-lead: ${leadName} fra ${websiteUrl}`,
    html,
  });
}

// ─── Lead confirmation email ──────────────────────────────────────────────────

export async function sendLeadEmail(params: {
  leadName: string;
  leadEmail: string;
  websiteUrl: string;
  auditResult: AuditResult;
  isNewsletterSignup?: boolean;
}): Promise<void> {
  const { leadName, leadEmail, websiteUrl, auditResult, isNewsletterSignup } = params;
  const color = scoreColor(auditResult.score);
  const failedChecks = auditResult.checks.filter((c) => !c.passed);

  const html = `
<!DOCTYPE html>
<html lang="da">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">

        <!-- Header -->
        <tr><td style="background:#111827;padding:32px 40px;">
          <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Din GEO Readiness Score</h1>
          <p style="margin:8px 0 0;color:#9ca3af;font-size:14px;">Resultater for ${websiteUrl}</p>
        </td></tr>

        <!-- Greeting -->
        <tr><td style="padding:32px 40px 0;">
          <p style="margin:0;color:#374151;font-size:16px;line-height:1.6;">Hej ${leadName !== 'der' ? leadName : ''},</p>
          <p style="margin:16px 0 0;color:#374151;font-size:15px;line-height:1.6;">
            ${isNewsletterSignup
              ? 'Tak for din tilmelding til vores nyhedsbrev! Som lovet sender vi dig her en kopi af din GEO-rapport.'
              : 'Tak for at have testet din hjemmeside med vores GEO Audit Tool. Her er en opsummering af dine resultater.'}
          </p>
        </td></tr>

        <!-- Score -->
        <tr><td style="padding:24px 40px 0;">
          <div style="background:#f9fafb;border-radius:8px;padding:24px;text-align:center;">
            <div style="font-size:56px;font-weight:800;color:${color};">${auditResult.score}%</div>
            <div style="color:#6b7280;font-size:15px;margin-top:8px;">GEO Readiness Score</div>
          </div>
        </td></tr>

        ${
          failedChecks.length > 0
            ? `
        <!-- What's missing -->
        <tr><td style="padding:24px 40px 0;">
          <h2 style="margin:0 0 12px;color:#111827;font-size:16px;font-weight:700;">Hvad du potentielt går glip af</h2>
          ${failedChecks
            .map(
              (c) => `
            <div style="background:#fef2f2;border-left:4px solid #ef4444;border-radius:0 8px 8px 0;padding:12px 16px;margin-bottom:12px;">
              <div style="color:#991b1b;font-weight:600;font-size:14px;margin-bottom:4px;">❌ ${c.title}</div>
              <div style="color:#374151;font-size:13px;line-height:1.5;">${c.explanation}</div>
            </div>
          `
            )
            .join("")}
        </td></tr>`
            : ""
        }

        <!-- CTA -->
        <tr><td style="padding:24px 40px 32px;">
          <div style="background:#f0f0ff;border-radius:8px;padding:24px;text-align:center;">
            ${isNewsletterSignup
              ? `<p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6;">Du modtager fremover vores nyheder direkte i din indbakke. Ønsker du en personlig gennemgang af dine resultater, er du altid velkommen til at svare på denne email.</p>`
              : `<p style="margin:0 0 16px;color:#374151;font-size:15px;line-height:1.6;">Vi kontakter dig snarest for at gennemgå dine resultater og fortælle dig, hvordan vi kan hjælpe dig med at optimere din hjemmeside til AI-søgemaskiner.</p>`}
            <p style="margin:0;color:#6b7280;font-size:13px;">Har du spørgsmål? Svar blot på denne email.</p>
          </div>
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
          <p style="margin:0;color:#9ca3af;font-size:12px;text-align:center;">${isNewsletterSignup ? 'GEO Audit Tool · Du modtager denne email, fordi du tilmeldte dig vores nyhedsbrev.' : 'GEO Audit Tool · Du modtager denne email, fordi du har anmodet om en uforpligtende GEO-konsultation.'}</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await sendViaMandrill({
    to: [leadEmail],
    subject: `Din GEO Readiness Score: ${auditResult.score}% — ${websiteUrl}`,
    html,
  });
}
