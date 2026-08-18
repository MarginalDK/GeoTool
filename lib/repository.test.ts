import { describe, expect, it } from "vitest";
import { scanChannelSql } from "./repository.js";

describe("scanChannelSql", () => {
  it("prioritizes an Instagram referrer before Facebook source hints", () => {
    const sql = scanChannelSql();

    expect(sql.indexOf("instagram.com")).toBeGreaterThan(-1);
    expect(sql.indexOf("facebook.com")).toBeGreaterThan(-1);
    expect(sql.indexOf("instagram.com")).toBeLessThan(sql.indexOf("facebook.com"));
  });

  it("retains the original score of channel priority categories", () => {
    const sql = scanChannelSql();

    expect(sql).toContain("'activecampaign'");
    expect(sql).toContain("'google'");
    expect(sql).toContain("'organic'");
    expect(sql).toContain("'unknown'");
  });
});
