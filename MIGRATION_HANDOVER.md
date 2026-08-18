# GEO Tool Parallel Migration Handover

**Status:** Parallel Vercel preview is operational and remains separate from the Manus-hosted system.

**Preview URL:** https://geo-tool-preview.vercel.app

**Source repository:** https://github.com/NikkieMarginal/GeoTool

**Active deployment branch:** `main`

**Preview database:** Dedicated Neon Postgres instance connected only to `geo-tool-preview`.

## Verified capabilities

| Capability | Validation result | Evidence |
|---|---|---|
| Public GEO Audit interface | Rebuilt from recovered Manus components and design system; deployed and visually checked. | `VISUAL_PARITY_NOTES.md` and rendered preview captures. |
| Website crawling | Successful live audit of `https://marginal.dk`. | Isolated Vercel audit response. |
| AI audit analysis | Successful after the customer-owned OpenAI account was funded. | Nine checks, including the AI writing and E-E-A-T checks, returned and persisted. |
| Isolated persistence | Successful; audit and leads are stored in the new Neon database. | `/api/geo/count` increased after authorized audit tests. |
| Team session infrastructure | Implemented and protected route returns the expected unauthenticated response. | `/api/team/me` validation. |
| ActiveCampaign sync | Successful on the final authorized submission after correcting endpoint normalization and reloading the Vercel environment. | Lead endpoint returned `activeCampaign: success`. |
| Email request handling | Vercel handler received successful provider-level responses for the lead and team email attempts. | Final lead endpoint response. |

> **Email caveat:** A successful provider-level API response does not prove inbox delivery. Production release must use the final, verified sender domain in Mandrill and include a real delivery test.

## Current secret configuration

The Vercel project has dedicated runtime configuration. The original Manus-managed Forge credentials and database were **not** copied.

| Vercel variable | State | Notes |
|---|---|---|
| `NEON_DATABASE_URL` | Connected | Managed Vercel/Neon database connection. |
| `BROWSERLESS_API_KEY` | Required | Used by live website crawl. |
| `OPENAI_API_KEY` | Required | Customer-owned replacement for Manus Forge. |
| `TEAM_USERNAME`, `TEAM_PASSWORD`, `SESSION_SECRET` | Required | Used only by the Vercel team area; `SESSION_SECRET` is newly generated. |
| `ACTIVECAMPAIGN_API_URL`, `ACTIVECAMPAIGN_API_KEY`, `ACTIVECAMPAIGN_LIST_ID` | Connected | The API URL must be the exact ActiveCampaign Developer API URL. |
| `MANDRILL_API_KEY` | Connected | Keep the sender-domain limitation in mind for preview. |
| `SCAN_API_KEY` | Optional | Not required for the public browser workflow. |
| `RESEND_API_KEY`, `VITE_FRONTEND_FORGE_API_URL` | Not used | Do not move to Vercel. |

## Parallel operation policy

The Manus site remains the authoritative live system. The Vercel preview uses its own database and therefore does not copy existing Manus scan history, leads, or user sessions. This is intentional: preview testing cannot alter the live Manus dataset.

Use the Vercel preview only for controlled testing until the release checklist below is accepted. Continue regular use of the Manus deployment for live traffic.

## Required checks before cutover

1. **Manual team-area test.** Sign in to the Vercel preview using the preview-only team credentials and confirm the dashboard can display scan and lead history.
2. **Verify sender domain.** Configure the final Vercel production domain in Mandrill, complete sender-domain verification, and send a real delivery test.
3. **Confirm ActiveCampaign record.** Verify that the final test contact `nikkie+test1@marginal.dk` is visible with the configured list membership and GEO tags.
4. **Choose data treatment.** Decide whether to leave historic Manus scan/lead data in Manus or export/import it into Neon before cutover. No live data was copied automatically.
5. **Add the final custom domain.** Attach it to Vercel only after the prior checks pass; do not remove or redirect the Manus domain yet.
6. **Run a short parallel observation period.** Compare several intentional GEO scans and a normal lead submission in both systems.

## Controlled cutover sequence

1. Create a Git tag of the known-good `main` release and note the matching Vercel deployment URL.
2. Complete the final-domain DNS and Mandrill verification without moving live traffic.
3. Assign the final domain to Vercel and use a low DNS TTL if practical.
4. Watch Vercel function logs, Neon connection health, ActiveCampaign contact creation, and Mandrill delivery for the first live requests.
5. Keep the Manus deployment untouched and accessible throughout the observation window.

## Rollback procedure

If a production issue appears, restore the DNS/domain assignment to Manus or remove the Vercel domain mapping. The original Manus deployment and database are unaffected by this preview migration. In addition, Vercel can immediately redeploy a previously successful deployment from its deployment history, and GitHub `main` retains the complete migration history.

## Explicit non-actions performed

No Manus-hosted source deployment, secrets, database records, traffic, or custom domain has been deleted, overwritten, or redirected. No production cutover has occurred.
