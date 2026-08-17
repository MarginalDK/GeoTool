# GEO Tool visual-parity specification

The original Manus GEO Tool is a Danish-language, Marginal-branded multi-screen experience rather than a generic scan form. The Vercel preview must reproduce the following states before it can be judged equivalent.

| Screen | Required experience |
|---|---|
| Landing | White sticky navigation, compact GEO Audit icon/wordmark, team entry link, editorial hero, coral URL scan control, social-proof strip, forest-green benefits section, and Marginal footer. |
| Scan progress | Full-height forest-green transition screen with a dual-ring loader, staged Danish scan updates, rotating GEO tips, and the submitted domain. |
| Results | Animated circular readiness score, percentile context, passed/failed GEO checks with expandable explanations and technical details, scanned-page list, a consequence section, newsletter conversion, and a two-column consultation form. |
| Thank-you | Clear confirmation state after the consultation request. |
| Team area | Login, scan-history dashboard, and saved-scan detail views aligned with the same Marginal visual language. |

| Design element | Recovered specification |
|---|---|
| Headings | Playfair Display as the permitted substitute for the original Marginal serif font. |
| Body | DM Sans as the permitted substitute for the original Marginal sans-serif font. |
| Page background | `#f8f8f8` off-white. |
| Body text | `#141414` near-black. |
| Accent | `#ff8f65` coral; all primary calls to action are white text on coral, pill-shaped. |
| Dark section | `#4d5d4d` forest green. |
| Green cards | `#556655`. |
| Muted text on dark | `#b5c4b5`. |
| Layout style | Minimal editorial composition, generous whitespace, rounded cards, and restrained use of the coral accent. |

The current Vercel frontend is a functional shell and is not sufficient. The rebuild will retain the Vercel API endpoints and Neon data layer but replace the present UI with the recovered original flow and content. External CRM and email effects will remain no-op in the preview until explicitly configured.

## Landing-page verification

A 1440 px rendered preview was reviewed after the rebuild. The new Vercel landing page now follows the recovered original composition: compact white navigation, centered editorial serif hero with coral highlight, rounded scan control, social-proof bar, three forest-green benefit cards, and the dark Marginal footer. The prior generic migration-shell layout has been removed. Remaining parity work is to exercise and visually inspect the scan-progress and data-driven result states once preview credentials are available.
