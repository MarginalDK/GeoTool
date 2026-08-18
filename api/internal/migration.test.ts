import { beforeEach, describe, expect, it, vi } from "vitest";

const { query, transaction } = vi.hoisted(() => ({ query: vi.fn(), transaction: vi.fn() }));
vi.mock("../../lib/db.js", () => ({ query, transaction }));

import handler from "./migration.js";

const token = "b0f2cc5bcc292652fe35200fa925d803834a9603a135803accd783a09e69a988";

function responseCapture() {
  const captured: { status?: number; body?: unknown } = {};
  const res = {
    setHeader: vi.fn(),
    status: vi.fn((status: number) => {
      captured.status = status;
      return res;
    }),
    json: vi.fn((body: unknown) => {
      captured.body = body;
      return res;
    }),
  };
  return { res: res as never, captured };
}

describe("temporary migration route", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the current target tables only for a valid migration token", async () => {
    query
      .mockResolvedValueOnce([{ id: 1 }])
      .mockResolvedValueOnce([{ id: 2 }])
      .mockResolvedValueOnce([{ id: 3 }]);
    const { res, captured } = responseCapture();

    await handler({ method: "GET", headers: { "x-geo-migration-token": token } } as never, res);

    expect(captured.status).toBe(200);
    expect(captured.body).toMatchObject({ tables: { scans: 1, savedScans: 1, leads: 1 } });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("rejects a malformed replacement payload before any database transaction", async () => {
    const { res, captured } = responseCapture();

    await handler({
      method: "POST",
      headers: { "x-geo-migration-token": token, "x-geo-migration-confirm": "REPLACE_SCAN_DATA" },
      body: { data: { scans: [{ id: 1, score: "not-a-number" }], savedScans: [], leads: [] } },
    } as never, res);

    expect(captured.status).toBe(400);
    expect(captured.body).toEqual({ error: "Migration payload failed validation." });
    expect(transaction).not.toHaveBeenCalled();
  });
});
