# GEO Audit Tool — TODO

## Backend
- [x] Install playwright-core and resend npm packages
- [x] Set up secrets: BROWSERLESS_API_KEY, RESEND_API_KEY
- [x] DB schema: scans table (anonymous scores + timestamps)
- [x] DB schema: leads table (name, position, email, website, score_json)
- [x] Crawler service: connect to Browserless.io via WebSocket, crawl homepage + 2 internal pages
- [x] Programmatic checks: JSON-LD schema, heading hierarchy, semantic HTML, PDF links
- [x] LLM E-E-A-T analysis: author attribution, outbound citations, trust signals
- [x] Scan counter tRPC procedure (public)
- [x] Percentile calculation tRPC procedure
- [x] Run scan tRPC procedure (accepts URL, returns full audit result)
- [x] Submit lead tRPC procedure (saves lead, triggers emails)

## Email
- [x] Resend integration (free tier, test domain)
- [x] Admin HTML email (lead details + full audit results)
- [x] Lead confirmation HTML email (branded, Danish)

## Frontend
- [x] Global design tokens and CSS (professional B2B, neutral palette)
- [x] Landing page with URL input and live scan counter
- [x] Scanning screen: 20-30s minimum, staged Danish progress messages, rotating marketing tips
- [x] Results dashboard: two-column layout
- [x] Left column: animated Doughnut chart (color-coded), percentile comparison text
- [x] Right column: Pass/Fail checklist with expandable Danish explanations
- [x] "Cost of inaction" section (plain Danish, no jargon)
- [x] Lead capture form (Navn, Stilling, Email) with CTA "Få en gratis GEO-konsultation"
- [x] Thank-you state after form submission

## Data
- [x] Seed script: 150 anonymous scan scores for meaningful percentile distribution

## Testing
- [x] Vitest: scan counter procedure
- [x] Vitest: analyzer unit tests (9 checks, score range, titles)
- [x] Vitest: submit lead procedure

## Fixes
- [x] Fix cost-of-inaction descriptions: rich-resources (inverted logic fixed) and eeat-citations (rephrased from negative penalty framing to positive prioritization framing)
- [x] Add new LLM check: GEO writing style (inverted pyramid, semantic coverage, entity naming, machine readability) in Indhold category
- [x] Crawler: scan only the input URL (1 page, no sub-pages)
- [x] Remove eeat-citations check (down to 9 checks total)
- [x] Weighted scoring: schema-organization + schema-content = 15% each, remaining 7 checks split 70% equally
- [x] Mobile fix: CTA button text must be allowed to wrap to next line (no overflow)

## Team Login System
- [x] Store TEAM_USERNAME and TEAM_PASSWORD_HASH as secrets
- [x] DB schema: team_sessions table, scans table with session_id
- [x] Backend: login/logout tRPC procedures, session middleware
- [x] Backend: scan history procedures (save scan, list scans, get scan by id)
- [x] Frontend: login page
- [x] Frontend: protected route wrapper (redirect to login if no session)
- [x] Frontend: scan history page (list previous scans, click to view result)
- [x] Frontend: admin dashboard (all leads table)
- [x] Instant-mode: skip artificial buffer delay when team session is active
- [x] Add "Alle scans" tab to team dashboard showing all scans in the database

## ActiveCampaign Integration
- [x] Build AC helper: addContactToList(email, firstName, tags, status, extraFields)
- [x] Newsletter form: add contact to AC list 3, status=subscribed, tags: Uddannelse, Tool: GEO-analyse, GEO-analyse: Rapport sendt
- [x] Lead form: new fields (Navn, Virksomhed, Email, Telefonnummer, newsletter checkbox)
- [x] Lead form: add contact to AC list 3, tags: Uddannelse, Tool: GEO-analyse, Book: GEO-konsultation, Interesse: Ring mig op; status=subscribed if checkbox, unconfirmed if not
- [x] Notification email: also send to henrik@marginal.dk in addition to nikkie@marginal.dk

## Source + UTM + Referrer Tracking
- [x] DB migration: add source, utm_source, utm_medium, utm_campaign, referrer columns to scans table
- [x] Backend: accept and store tracking fields in runScan and REST API
- [x] Frontend: capture UTM params and referrer at page load, send with scan
- [x] Dashboard: source badge column + filter buttons (source + UTM source) in Alle scans tab
