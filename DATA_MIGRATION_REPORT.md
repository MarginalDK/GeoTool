# GEO Tool Data Migration Record

**Migration date:** 2026-08-18

The GEO Tool’s Vercel Neon database was populated from the live Manus GEO Audit Tool database while the Manus deployment remained unchanged. Before replacement, the existing Vercel scan-related records were exported as a recoverable backup.

| Dataset | Manus source rows | Replaced Vercel rows | Imported Vercel rows | Reconciliation result |
|---|---:|---:|---:|---|
| Scan history | 757 | 4 | 757 | Exact canonical match |
| Saved scans | 38 | 0 | 38 | Exact canonical match |
| Lead history | 1 | 5 | 1 | Exact canonical match |

The original Manus session tokens were deliberately not migrated. Imported saved scans use a non-sensitive legacy ownership marker and are visible to any authenticated member of the shared Vercel team dashboard.

The temporary migration route was protected by a one-time token, used only to export the target backup and complete the atomic replacement import, and is removed after reconciliation. The prior Vercel scan-related records are retained as a task backup for rollback support.
