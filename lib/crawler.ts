import { chromium } from "playwright-core";
import type { CrawledPage } from "./types.js";

const STEALTH_HEADERS = {
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "da-DK,da;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
};

function browserlessWsUrl(): string {
  const token = process.env.BROWSERLESS_API_KEY;
  if (!token) throw new Error("BROWSERLESS_API_KEY is not configured.");
  return `wss://production-sfo.browserless.io/playwright/chromium?token=${encodeURIComponent(token)}`;
}

function normalizeUrl(input: string): string {
  const withScheme = /^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`;
  const parsed = new URL(withScheme);
  if (!parsed.hostname.includes(".")) {
    throw new Error("Indtast en gyldig hjemmesideadresse, for eksempel dinvirksomhed.dk.");
  }
  return parsed.toString();
}

export async function crawlWebsite(input: string): Promise<CrawledPage[]> {
  const url = normalizeUrl(input);
  const browser = await chromium.connect(browserlessWsUrl());

  try {
    const context = await browser.newContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      extraHTTPHeaders: STEALTH_HEADERS,
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 800 },
      locale: "da-DK",
    });

    try {
      await context.route("**/*.{png,jpg,jpeg,gif,webp,svg,ico,woff,woff2,ttf,eot,mp4,mp3,pdf}", route => route.abort());
      const page = await context.newPage();
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
      } catch {
        await page.goto(url, { waitUntil: "commit", timeout: 15_000 });
      }
      await page.waitForTimeout(1_000);
      return [{
        url,
        html: await page.content(),
        title: await page.title(),
        links: [],
      }];
    } finally {
      await context.close();
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
}
