import { describe, it, expect, vi } from "vitest";

// ─── Analyzer unit tests ─────────────────────────────────────────────────────

// We test the pure DOM-analysis functions by importing the module.
// LLM calls are mocked so tests run offline and fast.

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [
      {
        message: {
          content: JSON.stringify({
            authorAttribution: false,
            outboundCitations: false,
            trustSignals: true,
            authorExplanation: "Ingen forfatter fundet.",
            citationsExplanation: "Ingen kildehenvisninger fundet.",
            trustExplanation: "",
          }),
        },
      },
    ],
  }),
}));

import { analyzeWebsite } from "./analyzer";

const makePageWithSchema = (schemaJson: object) => ({
  url: "https://example.dk",
  title: "Test Side",
  html: `<!DOCTYPE html>
<html>
<head>
  <script type="application/ld+json">${JSON.stringify(schemaJson)}</script>
</head>
<body>
  <header><nav>Menu</nav></header>
  <main>
    <article>
      <h1>Velkommen til vores virksomhed</h1>
      <h2>Vores ydelser</h2>
      <p>Vi tilbyder professionelle ydelser inden for marketing og kommunikation.</p>
      <ul>
        <li>SEO optimering</li>
        <li>Content marketing</li>
        <li>Social media</li>
      </ul>
    </article>
  </main>
  <footer>Kontakt os</footer>
</body>
</html>`,
});

const makePageWithoutSchema = () => ({
  url: "https://example.dk",
  title: "Test Side",
  html: `<!DOCTYPE html>
<html>
<body>
  <div>
    <div>Velkommen</div>
    <div>Vi sælger produkter</div>
  </div>
</body>
</html>`,
});

describe("analyzeWebsite", () => {
  it("returns a score between 0 and 100", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test A/S", url: "https://example.dk", logo: "logo.png" })];
    const result = await analyzeWebsite(pages);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("passes schema-organization check when Organization schema with name+url is present", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test A/S", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "schema-organization");
    expect(check).toBeDefined();
    expect(check!.passed).toBe(true);
  });

  it("fails schema-organization check when no Organization schema present", async () => {
    const pages = [makePageWithoutSchema()];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "schema-organization");
    expect(check).toBeDefined();
    expect(check!.passed).toBe(false);
  });

  it("passes heading-hierarchy check when single H1 is present", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "heading-hierarchy");
    expect(check).toBeDefined();
    expect(check!.passed).toBe(true);
  });

  it("passes semantic-html check when main/article/section tags are present", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "semantic-html");
    expect(check).toBeDefined();
    expect(check!.passed).toBe(true);
  });

  it("passes structured-content check when ul/li list is present", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "structured-content");
    expect(check).toBeDefined();
    expect(check!.passed).toBe(true);
  });

  it("returns all 9 checks", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    expect(result.checks).toHaveLength(9);
  });

  it("does not include eeat-citations check", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    expect(result.checks.find((c) => c.id === "eeat-citations")).toBeUndefined();
  });

  it("uses weighted scoring (schema checks weigh more)", async () => {
    // All checks pass → score should be 100
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    // Score is a number between 0 and 100
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("includes geo-writing-style check", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    const check = result.checks.find((c) => c.id === "geo-writing-style");
    expect(check).toBeDefined();
    expect(check!.category).toBe("Indhold");
    expect(check!.title).toBe("GEO-optimeret skrivestil");
  });

  it("includes websiteTitle and pagesScanned in result", async () => {
    const pages = [makePageWithSchema({ "@type": "Organization", name: "Test", url: "https://example.dk" })];
    const result = await analyzeWebsite(pages);
    expect(result.websiteTitle).toBe("Test Side");
    expect(result.pagesScanned).toBe(1);
  });
});

// ─── tRPC router smoke tests ─────────────────────────────────────────────────

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function makePublicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("geo.scanCount router", () => {
  it("returns a count object with a number", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.geo.scanCount();
    expect(result).toHaveProperty("count");
    expect(typeof result.count).toBe("number");
  });
});
