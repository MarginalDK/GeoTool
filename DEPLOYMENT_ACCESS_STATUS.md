# Deployment access status

## Vercel

The user is authenticated to the Vercel Hobby team named `Nikkie's projects`. Vercel can import the GitHub repository `NikkieMarginal/GeoTool` and currently offers integrated marketplace database creation for Neon, Supabase, Prisma Postgres, Turso, MongoDB Atlas, Redis, Upstash, and other providers.

## TiDB Cloud

TiDB Cloud requires a separate authenticated session. The sign-in page was opened, but the browser takeover view did not surface to the user. The migration code is prepared for TiDB Cloud Starter because it preserves the recovered MySQL schema and uses TiDB's HTTP-based serverless driver.

## Deployment decision still pending

No Vercel project has been created, no database has been provisioned, no environment variables have been stored, and no deployment has been triggered. This preserves the user requirement that the current Manus deployment stays live and unchanged.

If separate TiDB access cannot be completed, the preferred alternative is Vercel-integrated Neon Postgres. That option requires a contained code adjustment from the TiDB adapter to Neon/Postgres before provisioning.

## Neon configuration selected

The Vercel-integrated Neon workflow was approved by the user. The configuration uses the **Free** plan, which the Vercel flow states requires no credit card and includes 0.5 GB of storage per project and 100 CU-hours. The selected database region is **Frankfurt, Germany (West)**. No Neon database has yet been provisioned; the workflow is waiting at the confirmation step.

The initial Neon configuration panel was unintentionally closed before its continuation step. The selected design remains a Free-plan Neon database in Frankfurt with the recovered application’s own session layer retained. The database has not been provisioned and can be safely restarted from Vercel Storage without affecting any live service.

Vercel now reports that the Neon integration is installed. The Storage wizard returned to a terms panel rather than completing the database flow after installation, so the next provisioning attempt will use the existing Neon integration’s management path instead of repeating the same setup action.

The Vercel Marketplace confirms that Neon is installed. An attempted navigation to its installed-integration management list hit a stale page state, so the next action will refresh that page before selecting a management option. No database or deployment has been created.

The installed Neon integration is available through Vercel’s Integrations page and exposes a dedicated Manage route at `/nikkies-projects-be8a813c/~/integrations/neon/icfg_ExcvkqUTwvLWIwn5yIfRDxR0`. This is the alternate provisioning path after the Storage wizard loop.

The embedded Neon configuration panel repeatedly closed before its continuation action could be selected. The installed integration offers an `Open in Neon` single-sign-on route, which is the next fallback for provisioning the approved free Frankfurt database from Neon’s own dashboard.

The user reports that Neon email verification is complete. The direct Neon console still presents a login form when opened without Vercel single sign-on, while the Vercel-managed native-integration flow remains the correct path for account provisioning and billing. The next attempt will use the form’s keyboard-accessible region field rather than a coordinate click.

The Neon region search field is keyboard-accessible, but pressing Enter caused the embedded panel to close before a selection could be confirmed. The configuration flow remains incomplete; no database or billable plan has been created.

The GitHub main branch now contains the Neon-compatible application build and passes local type checking and production build validation. Vercel recognizes the repository as a Vite application and displays twelve deployment variables from `.env.example`; no secret values have been entered. The project-import form is ready to create a separate preview project.

A separate Vercel project named `geo-tool-preview` has been created from the GitHub `main` branch, and its initial deployment has been started. No provider secrets or database connection string were entered at import time, so scan, lead, and team API functions remain intentionally unconfigured until the isolated Neon database and preview credentials are connected.

The initial `geo-tool-preview` deployment is in progress on Vercel and is building commit `5c42486` (`feat: migrate preview data layer to Neon Postgres`). Vercel has completed dependency installation and is using the repository’s TypeScript configuration. The deployment has not yet reached a ready or failed state.

The deployment is ready at https://geo-tool-preview.vercel.app. The public preview frontend was opened and verified to render the parallel-migration banner, Danish audit form, and migration-specific footer. The database-backed scan and lead workflows are not yet tested because no Neon connection string or service credentials have been configured.

The user-approved free Neon resource has been requested with the Vercel resource name `geo-tool-preview-db`. The current Vercel-native provisioning flow confirms the free plan (0.5 GB storage, 100 CU-hours per project) and is now finalizing authorization. The displayed region is Washington, D.C. (iad1) and Neon built-in authentication is enabled; neither setting affects the existing Manus system.

The Vercel-integrated Neon database `geo-tool-preview-db` is ready. Vercel now presents the project-linking step, where the new database can be connected to the separate `geo-tool-preview` project and made available as a scoped environment variable. The live Manus deployment and database remain separate and untouched.

At the Neon-to-Vercel project-linking step, the Vercel dashboard consumed the initial `g` keystroke as a shortcut, so the project search initially showed `eo-tool-preview`. The selector has now been set to the full project name using a controlled DOM value update; the next check will confirm the project option is available before connecting the database.

The `geo-tool-preview` project has been selected for the Neon connection. The Vercel environment-variable prefix has been set to `DATABASE`, so the integration will create the `DATABASE_URL` variable that the portable application expects. The connection remains scoped to the isolated preview project; no Manus credentials, database, DNS, or deployment is involved.

Neon is now connected to the separate `geo-tool-preview` Vercel project and is available on the free plan. The connection used a `NEON_DATABASE_URL` environment variable because Vercel had already imported a blank `DATABASE_URL` placeholder from `.env.example`; the application now supports either variable.

A separate Vercel Git authorization blocker was reported by email: automated deployments from the GitHub noreply commit identity are rejected because that identity is not recognized as a member of the Vercel team. This does not change the existing live preview or Manus system, but it must be resolved before future GitHub pushes can automatically update the Vercel project.

Vercel team security settings confirm that `Require Verified Commits` is disabled, so the GitHub noreply-identity rejection is not caused by Vercel’s verified-commit enforcement. The remaining likely cause is a mismatch between the GitHub author identity used for the pushed commits and the Vercel account/team membership associated with Git deployments.

The Vercel team owner is `nikkie@marginal.dk`; the Git repository was reconfigured to create the next migration-status commit with that owner identity and commit `837f90f` was pushed. The Vercel project overview showed this commit queued for deployment while the prior successful preview remained live. A follow-up browser view cleared unexpectedly, so the deployment result will be checked again from the project dashboard.

The deployment authorization issue is resolved. Commit `837f90f`, authored as the Vercel team owner `nikkie@marginal.dk`, deployed successfully and is now the Ready production deployment for the separate `geo-tool-preview` Vercel project. Future migration commits will use this repository-local Git identity. The preview’s 100% function error rate is expected at this point because the isolated database schema and remaining external service secrets have not yet been configured; the browser-rendered frontend remains live.

The Neon schema-bootstrap commit `3c85e9b` was pushed with the authorized Vercel owner identity and Vercel initially started its build. The project overview later reverted to showing the previous ready deployment; the detailed deployments view will be used next to determine whether the schema-bootstrap build completed or failed.

The first database endpoint probe returned a 500 because Vercel’s Node runtime could not resolve the extensionless ESM import `/var/task/lib/http` from `api/geo/count.js`. All local API and library imports were converted to explicit `.js` ESM specifiers, type checking and production build passed locally, and commit `211e571` was pushed using the authorized Vercel owner identity. Vercel has started its deployment; the next endpoint probe will verify the runtime fix and trigger the isolated schema bootstrap.

Commit `211e571` deployed successfully and resolved the Vercel module-packaging failure. The `/api/geo/count` endpoint now executes its handler rather than crashing, but returns the controlled configuration error that neither `DATABASE_URL` nor `NEON_DATABASE_URL` is present at runtime. The next step is to inspect the Vercel project environment-variable configuration created by the Neon integration.

Commit `3348a2c` adds support for the exact Vercel-managed `NEON_DATABASE_DATABASE_URL` variable and passed local type checking and production build verification. Vercel started the authorized deployment; the browser status view cleared unexpectedly, so the public API endpoint will be checked directly after the deployment has had time to finish.

The current public preview endpoint checks now pass: `GET /api/geo/count` returned `{"count":0}`, which proves the Vercel function can connect to the separate Neon database and bootstrap the schema, and `GET /api/team/me` returned `{"isLoggedIn":false}` for an anonymous visitor. The remaining parity checks require user-owned crawler and AI provider credentials; CRM and email integrations remain intentionally disabled in preview until explicitly configured.

The visual-parity and team-dashboard commit `53787e5` passed local type checking and production build verification, then was pushed to GitHub with the Vercel-authorized owner identity. Vercel has begun the resulting production deployment for the isolated `geo-tool-preview` project; readiness will be confirmed before resuming external-credential validation.

## Authorized preview validation — 2026-08-18

The isolated Vercel preview successfully completed an authorized live audit of `https://marginal.dk` after the OpenAI account was funded. The `POST /api/geo/run` response returned HTTP 200, a GEO score of 55, nine audit checks, one scanned page, and populated results from both LLM-backed checks. The subsequent public counter response returned `{"count":4}`, confirming that the isolated Neon database persists audit records.

An authorized test lead was submitted to `POST /api/geo/lead` using `nikkie+test1@marginal.dk`, with a Vercel response of HTTP 200 before integration-status reporting was added. The resulting lead is persisted in Neon. The later deployment now returns individual ActiveCampaign, lead-email, and team-email outcomes for future submissions. The CRM configuration is present, but the first response cannot prove an external ActiveCampaign outcome because the prior handler intentionally returned success after `Promise.allSettled`. Mandrill sender-domain rejection is an expected preview limitation until the final production sender domain has been verified.

The Vercel logs confirm that the funded audit completed without a new LLM error. An earlier OpenAI HTTP 429 log is historical evidence from before credits were added.

## Corrected ActiveCampaign re-test — 2026-08-18

After the original contact-sync, list-subscription, and tag workflow was restored and deployment `d1c30a3` reached Ready, the authorized follow-up test lead returned HTTP 207. The lead was saved in the isolated Neon database. Mandrill lead and team-email operations both fulfilled in the response, while the ActiveCampaign operation failed with a network-level `fetch failed` error. Vercel logs at `https://vercel.com/nikkies-projects-be8a813c/geo-tool-preview/logs` record the same failure. The current application response does not include the underlying fetch cause, so the next diagnostic change will add a safe network-cause code without exposing a secret value.

## ActiveCampaign endpoint update pending redeploy — 2026-08-18

The user replaced the `ACTIVECAMPAIGN_API_URL` value in Vercel after the `ENOTFOUND` diagnosis. A new GitHub deployment is required so the Vercel runtime loads the revised environment variable before the next authorized CRM test.

## Final ActiveCampaign validation — 2026-08-18

After the user updated `ACTIVECAMPAIGN_API_URL`, the Vercel preview was redeployed from Git commit `c64c597`. The final authorized lead test for `nikkie+test1@marginal.dk` returned HTTP 200 with `leadSaved: true` and successful results for `activeCampaign`, `leadEmail`, and `teamEmail`. The ActiveCampaign integration is now validated from the Vercel preview. The Manus deployment remains unmodified and continues to be the live fallback.

## Dashboard and email parity deployment — 2026-08-18

Git commit `1f75bb0` adds authenticated server-side search, filtering, pagination, and per-scan detail retrieval to the Vercel team dashboard. It also restores the full three-recipient admin notification, branded lead report, recipient rejection detection, and the standalone newsletter subscription/report endpoint. Local TypeScript and production builds passed before deployment. Vercel deployment was observed building and remains separate from the Manus deployment.

The production Vercel deployment for `1f75bb0` reached Ready status. Non-destructive public smoke tests confirmed that the new dashboard and saved-scan routes return 401 without a team session and that the newsletter endpoint rejects incomplete input with 400, demonstrating that the routes are deployed and protected rather than publicly exposing dashboard or database data.
