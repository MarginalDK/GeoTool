import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.fn();
const execute = vi.fn();

vi.mock("./db.js", () => ({ query, execute }));

describe("scan queue leases", () => {
  beforeEach(() => {
    query.mockReset();
    execute.mockReset();
  });

  it("returns null when both public scan slots are occupied", async () => {
    query.mockResolvedValueOnce([]);
    const { acquirePublicScanLease } = await import("./scanQueue.js");

    await expect(acquirePublicScanLease()).resolves.toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("releases only the lease it acquired", async () => {
    query.mockResolvedValueOnce([{ slot: 1 }]);
    execute.mockResolvedValueOnce(undefined);
    const { acquirePublicScanLease } = await import("./scanQueue.js");

    const lease = await acquirePublicScanLease();
    expect(lease).not.toBeNull();
    await lease?.release();

    expect(execute).toHaveBeenCalledWith(
      "UPDATE scan_slots SET lease_token = NULL, expires_at = NULL WHERE lease_token = $1",
      [expect.any(String)],
    );
  });
});
