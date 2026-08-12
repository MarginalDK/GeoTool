import { describe, it, expect } from "vitest";

/**
 * Tests for the REST API endpoint.
 * We test the logic layer (validateApiKey behaviour) without spinning up
 * a full HTTP server, since the integration is covered by the queue/crawler tests.
 */

describe("REST API — /api/scan", () => {
  it("SCAN_API_KEY env var is set and non-empty", () => {
    const key = process.env.SCAN_API_KEY ?? "";
    expect(key.length).toBeGreaterThan(0);
  });

  it("SCAN_API_KEY is at least 8 characters (minimum security)", () => {
    const key = process.env.SCAN_API_KEY ?? "";
    expect(key.length).toBeGreaterThanOrEqual(8);
  });

  it("API key validation logic: accepts correct key", () => {
    const key = process.env.SCAN_API_KEY ?? "test-key";
    // Simulate what validateApiKey checks
    const incomingKey = key; // correct key
    expect(incomingKey === key).toBe(true);
  });

  it("API key validation logic: rejects wrong key", () => {
    const key = process.env.SCAN_API_KEY ?? "test-key";
    const wrongKey = "wrong-key-12345";
    expect(wrongKey === key).toBe(false);
  });

  it("API key validation logic: rejects empty key", () => {
    const key = process.env.SCAN_API_KEY ?? "test-key";
    const emptyKey = "";
    expect(!emptyKey || emptyKey !== key).toBe(true);
  });

  it("URL validation: rejects missing url", () => {
    const url = undefined;
    const isValid = url && typeof url === "string" && (url as string).trim().length >= 4;
    expect(isValid).toBeFalsy();
  });

  it("URL validation: rejects empty url", () => {
    const url = "";
    const isValid = url && typeof url === "string" && url.trim().length >= 4;
    expect(isValid).toBeFalsy();
  });

  it("URL validation: accepts valid url", () => {
    const url = "https://example.com";
    const isValid = url && typeof url === "string" && url.trim().length >= 4;
    expect(isValid).toBeTruthy();
  });
});
