import { describe, expect, it } from "vitest";
import { checkMandrillConnection } from "./emailService";

describe("Mandrill email service", () => {
  it("can connect to Mandrill and validate credentials", async () => {
    const result = await checkMandrillConnection();
    expect(result.ok).toBe(true);
    expect(result.error).toBeUndefined();
    expect(result.username).toBeTypeOf("string");
  }, 15000);
});
