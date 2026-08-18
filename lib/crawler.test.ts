import { describe, expect, it, vi } from "vitest";
import { captureStableDocument } from "./crawler.js";

describe("stable Browserless document capture", () => {
  it("retries when a client-side navigation replaces the page document", async () => {
    const content = vi.fn()
      .mockRejectedValueOnce(new Error("page.content: Unable to retrieve content because the page is navigating and changing the content."))
      .mockResolvedValueOnce("<html><title>FUS</title></html>");
    const page = {
      content,
      title: vi.fn().mockResolvedValue("FUS"),
      url: vi.fn().mockReturnValue("https://fus.dk/"),
      waitForTimeout: vi.fn().mockResolvedValue(undefined),
      waitForLoadState: vi.fn().mockResolvedValue(undefined),
    };

    await expect(captureStableDocument(page)).resolves.toEqual({
      url: "https://fus.dk/",
      html: "<html><title>FUS</title></html>",
      title: "FUS",
    });
    expect(content).toHaveBeenCalledTimes(2);
  });
});
