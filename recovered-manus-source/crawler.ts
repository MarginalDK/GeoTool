import { chromium } from "playwright-core";

export interface CrawledPage {
  url: string;
  html: string;
  title: string;
  links: string[];
}

// Browserless v2 uses the /playwright/chromium endpoint (NOT CDP)
function getBrowserlessWS(): string {
  const token = process.env.BROWSERLESS_API_KEY;
  return `wss://production-sfo.browserless.io/playwright/chromium?token=${token}`;
}

// Realistic browser headers to avoid bot detection
const STEALTH_HEADERS = {
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Language": "da-DK,da;q=0.9,en-US;q=0.8,en;q=0.7",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "no-cache",
  "Pragma": "no-cache",
  "Sec-Ch-Ua": '"Chromium";v="120", "Google Chrome";v="120", "Not-A.Brand";v="99"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
};

async function crawlPage(
  url: string,
  browser: Awaited<ReturnType<typeof chromium.connect>>
): Promise<CrawledPage> {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    extraHTTPHeaders: STEALTH_HEADERS,
    ignoreHTTPSErrors: true,
    // Bypass robots.txt — Playwright does not follow robots.txt by default,
    // so no special flag is needed. We simply navigate regardless.
    viewport: { width: 1280, height: 800 },
    locale: "da-DK",
  });

  // Block heavy resources to speed up crawl (images, fonts, media)
  await context.route("**/*.{png,jpg,jpeg,gif,webp,svg,ico,woff,woff2,ttf,eot,mp4,mp3,pdf}", (route) =>
    route.abort()
  );
  // Block analytics and tracking to avoid false positives
  await context.route("**/{analytics,gtm,ga,pixel,tracking}**", (route) =>
    route.abort().catch(() => {})
  );

  const page = await context.newPage();

  try {
    // Navigate — waitUntil "domcontentloaded" is faster and works on most sites
    // Falls back to "load" on timeout
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
    } catch {
      // If domcontentloaded times out, try with just "commit" (page started loading)
      await page.goto(url, { waitUntil: "commit", timeout: 15000 });
    }

    // Wait a moment for JS-rendered content
    await page.waitForTimeout(1500);

    const html = await page.content();
    const title = await page.title();

    // Extract all internal links
    const baseOrigin = new URL(url).origin;
    const links: string[] = await page.evaluate((origin) => {
      const anchors = Array.from(document.querySelectorAll("a[href]"));
      return anchors
        .map((a) => {
          try {
            const href = (a as HTMLAnchorElement).href;
            const u = new URL(href);
            if (
              u.origin === origin &&
              u.pathname !== "/" &&
              u.pathname !== "" &&
              !u.pathname.includes("#")
            ) {
              return u.origin + u.pathname;
            }
          } catch {
            // ignore
          }
          return null;
        })
        .filter((l): l is string => l !== null);
    }, baseOrigin);

    const uniqueLinks = Array.from(new Set(links));

    return { url, html, title, links: uniqueLinks };
  } finally {
    await context.close();
  }
}

function pickSubpages(homepageLinks: string[], baseUrl: string): string[] {
  const priority = [
    "about", "om-os", "om-", "/om", "services", "ydelser",
    "blog", "nyheder", "kontakt", "team", "cases", "produkter",
  ];
  const origin = new URL(baseUrl).origin;

  const scored = homepageLinks
    .filter((l) => l.startsWith(origin))
    .map((l) => {
      const path = l.replace(origin, "").toLowerCase();
      const score = priority.findIndex((p) => path.includes(p));
      return { url: l, score: score === -1 ? 999 : score };
    })
    .sort((a, b) => a.score - b.score);

  return scored.slice(0, 2).map((s) => s.url);
}

export async function crawlWebsite(inputUrl: string): Promise<CrawledPage[]> {
  // Normalize URL
  let url = inputUrl.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = "https://" + url;
  }

  // Validate URL — must be parseable and have a dot in the hostname (e.g. "marginal" alone is not a valid domain)
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Ugyldig URL: ${url}. Kontrollér at du har skrevet adressen korrekt, f.eks. dinvirksomhed.dk`);
  }
  if (!parsed.hostname.includes(".")) {
    throw new Error(`"${parsed.hostname}" ser ikke ud som et gyldigt domæne. Prøv f.eks. ${parsed.hostname}.dk`);
  }

  const browser = await chromium.connect(getBrowserlessWS());

  try {
    // Crawl only the input URL — no sub-pages
    const homepage = await crawlPage(url, browser);
    return [homepage];
  } finally {
    await browser.close().catch(() => {});
  }
}
