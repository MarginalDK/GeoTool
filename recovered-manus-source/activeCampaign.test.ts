import { describe, expect, it } from "vitest";
import { checkActiveCampaignConnection, subscribeToNewsletter } from "./activeCampaign";

describe("ActiveCampaign integration", () => {
  it("can connect to ActiveCampaign and validate credentials", async () => {
    const result = await checkActiveCampaignConnection();
    expect(result.ok).toBe(true);
    expect(result.error).toBeUndefined();
  }, 15000);

  it("can subscribe a test email to the newsletter list", async () => {
    const testEmail = `geo-test-${Date.now()}@example.com`;
    const result = await subscribeToNewsletter(testEmail);
    expect(result.success).toBe(true);
    expect(result.contactId).toBeTypeOf("number");
  }, 15000);
});
