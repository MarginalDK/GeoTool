# GEO Tool source recovery status

This branch is an **isolated source-recovery snapshot** created for a parallel migration from Manus hosting to GitHub and Vercel. It does not change, publish, or disable the live Manus-hosted GEO Tool.

## Recovered from the referenced Manus task

The task named `GEO tjek tool` supplied the application-specific source artifacts listed in `recovered-manus-source/`. These include the audit engine, Browserless crawler, MySQL/Drizzle schema and migrations, tRPC/REST route logic, team session code, ActiveCampaign integration, Mandrill email integration, and the principal React pages.

The recovered source confirms the following architecture:

| Area | Recovered implementation | Portability result |
|---|---|---|
| Frontend | React + TypeScript, Wouter, tRPC React, Tailwind/shadcn-style components | Portable, but template UI files must be recreated. |
| Backend | Express + tRPC + REST endpoint | Must be converted from a persistent server to Vercel Function route handlers. |
| Database | Drizzle ORM using the MySQL dialect | Reimplemented on Neon Postgres with a compatible relational schema, JSON audit storage, and serverless query adapter. |
| Browser crawl | `playwright-core` connecting to Browserless over WebSocket | Compatible with Vercel when `BROWSERLESS_API_KEY` is supplied. |
| AI evaluation | Manus Forge-compatible LLM wrapper | Must be replaced with a customer-owned provider such as OpenAI. |
| Team access | Shared credential plus DB-backed session tokens | Portable; replace Manus-specific helpers and configure Vercel secrets. |
| CRM and email | ActiveCampaign and Mandrill API integrations | Portable; provider credentials must be added to the new deployment. |

## Not present in the task artifact set

The artifact set does **not** include the original package manifest, lockfile, standard Manus template files, or several modules referenced by the recovered source. The migration build must recreate or replace these components rather than assume they can be copied unchanged.

| Missing or Manus-coupled area | Migration treatment |
|---|---|
| `package.json`, lockfile, TypeScript/Vite configuration | Recreate a clean, reproducible Vercel-compatible package configuration. |
| `server/_core/*` helpers and `server/db.ts` | Replace with explicit Vercel request/context, cookie, database, and LLM adapters. |
| Manus OAuth, storage proxy, system router | Remove unless a confirmed user requirement exists; use the team-login system already recovered. |
| Full shadcn/UI component library and shared client helpers | Recreate only the components required by the recovered pages, using standard open-source packages. |
| Existing database rows | Export separately from the live environment before a production cutover. Do not point the new deployment at the live database. |

## Security note

No provider secret values were found in the recovered artifacts; only environment-variable names were found. The old diagnostic script `test_login.mjs` was intentionally excluded from this repository because it attempts to inspect another process's environment for a team password. It will not be run or migrated.

## Database decision

The user selected **Vercel-integrated Neon Postgres** for the isolated preview. The migrated application now uses Neon’s serverless Postgres driver and a dedicated Postgres migration. This database will remain separate from the current Manus database until an explicitly approved production cutover.

## Required deployment secrets

The eventual Vercel deployment will need independently controlled values for `DATABASE_URL`, `BROWSERLESS_API_KEY`, `OPENAI_API_KEY`, `ACTIVE_CAMPAIGN_API_URL`, `ACTIVE_CAMPAIGN_API_KEY`, `MANDRILL_API_KEY`, `TEAM_USERNAME`, `TEAM_PASSWORD`, `SESSION_SECRET`, and `SCAN_API_KEY`. Values must be supplied through Vercel environment settings, never committed to Git.

## Parallel rollout rule

The Manus-hosted GEO Tool remains the active production system. The GitHub/Vercel application will initially use separate preview credentials, a separate database, and a separate URL. Production data and DNS will not be changed until parity testing is complete and the owner explicitly approves a cutover.
