import { randomUUID } from "node:crypto";
import { execute, query } from "./db.js";

const MAX_CONCURRENT = 2;
const LEASE_MS = 90_000;

export type ScanLease = { release: () => Promise<void> };

export async function acquirePublicScanLease(): Promise<ScanLease | null> {
  const token = randomUUID();
  const rows = await query<{ slot: number }>(
    `UPDATE scan_slots AS target
     SET lease_token = $1, expires_at = NOW() + ($2 * INTERVAL '1 millisecond')
     WHERE target.slot = (
       SELECT slot FROM scan_slots
       WHERE expires_at IS NULL OR expires_at < NOW()
       ORDER BY slot
       LIMIT 1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING target.slot`,
    [token, LEASE_MS],
  );
  if (!rows[0]) return null;

  return {
    release: async () => {
      await execute("UPDATE scan_slots SET lease_token = NULL, expires_at = NULL WHERE lease_token = $1", [token]);
    },
  };
}

export async function getScanQueueStats(): Promise<{ active: number; queued: number; maxConcurrent: number }> {
  const rows = await query<{ active: number | string }>(
    "SELECT COUNT(*)::int AS active FROM scan_slots WHERE expires_at IS NOT NULL AND expires_at >= NOW()",
  );
  return { active: Number(rows[0]?.active ?? 0), queued: 0, maxConcurrent: MAX_CONCURRENT };
}
