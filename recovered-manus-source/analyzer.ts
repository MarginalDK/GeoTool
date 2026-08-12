import { load } from "cheerio";
import { invokeLLM } from "./_core/llm";
import type { CrawledPage } from "./crawler";

export interface CheckResult {
  id: string;
  category: string;
  title: string;
  passed: boolean;
  explanation: string;
  details?: string;
}

export interface AuditResult {
  score: number;
  checks: CheckResult[];
  websiteTitle: string;
  pagesScanned: number;
}

type CheerioEl = Parameters<ReturnType<typeof load>>[0];

function parseJsonLd(html: string): Record<string, unknown>[] {
  const $ = load(html);
  const results: Record<string, unknown>[] = [];

  const flattenItem = (item: unknown): void => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    // Push this item if it has a @type
    if (obj["@type"]) results.push(obj);
    // Recurse into @graph arrays
    if (Array.isArray(obj["@graph"])) {
      for (const child of obj["@graph"]) flattenItem(child);
    }
    // Recurse into all object-valued properties to catch nested types (e.g. provider, publisher)
    for (const key of Object.keys(obj)) {
      if (key === "@graph") continue;
      const val = obj[key];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        flattenItem(val);
      } else if (Array.isArray(val)) {
        for (const v of val) flattenItem(v);
      }
    }
  };

  $('script[type="application/ld+json"]').each((_: unknown, el: unknown) => {
    try {
      const text = $(el as CheerioEl).text();
      const data = JSON.parse(text);
      const topLevel = Array.isArray(data) ? data : [data];
      for (const item of topLevel) flattenItem(item);
    } catch {
      // ignore malformed JSON
    }
  });
  return results;
}

function checkSchemaOrganization(pages: CrawledPage[]): CheckResult {
  // Search ALL pages — org schema can appear on any page, not just the homepage
  const items: Record<string, unknown>[] = [];
  for (const page of pages) {
    items.push(...parseJsonLd(page.html));
  }
  let found = false;
  let hasRequiredFields = false;

  // All schema.org Organization subtypes — covers LocalBusiness, EducationalOrganization,
  // MedicalOrganization, NGO, GovernmentOrganization, SportsOrganization, etc.
  const orgTypes = [
    "Organization",
    "LocalBusiness",
    "Corporation",
    "EducationalOrganization",
    "School",
    "CollegeOrUniversity",
    "HighSchool",
    "ElementarySchool",
    "MiddleSchool",
    "Preschool",
    "MedicalOrganization",
    "Hospital",
    "Pharmacy",
    "Physician",
    "NGO",
    "GovernmentOrganization",
    "SportsOrganization",
    "SportsTeam",
    "NewsMediaOrganization",
    "OnlineBusiness",
    "Store",
    "FoodEstablishment",
    "Restaurant",
    "LodgingBusiness",
    "Hotel",
    "ProfessionalService",
    "FinancialService",
    "LegalService",
    "AccountingService",
    "AutoDealer",
    "HomeAndConstructionBusiness",
    "RealEstateAgent",
    "TravelAgency",
    "EntertainmentBusiness",
    "HealthAndBeautyBusiness",
    "Dentist",
    "Optician",
    "Electrician",
    "Plumber",
    "HVACBusiness",
    "MovingCompany",
    "CleaningService",
    "Consortium",
    "LibrarySystem",
    "Museum",
    "PerformingGroup",
    "MusicGroup",
    "TheaterGroup",
    "DanceGroup",
  ];

  for (const item of items) {
    const type = item["@type"];
    const typeStr = Array.isArray(type) ? type[0] : type;
    if (typeof typeStr === "string" && orgTypes.includes(typeStr)) {
      found = true;
      if (item.name && (item.url || item.logo)) {
        hasRequiredFields = true;
      }
    }
  }

  // Build technical details string
  const foundTypes: string[] = [];
  for (const item of items) {
    const type = item["@type"];
    const typeStr = Array.isArray(type) ? type[0] : type;
    if (typeof typeStr === "string") foundTypes.push(typeStr);
  }
  let orgDetails: string;
  if (!found) {
    orgDetails = foundTypes.length > 0
      ? `Ingen Organization-schema fundet. Fandt disse @type-værdier på forsiden: ${foundTypes.join(", ")}. Tilføj et JSON-LD script med @type: Organization (eller relevant undertype) inkl. name, url og logo.`
      : `Ingen JSON-LD strukturerede data fundet på forsiden. Tilføj et <script type="application/ld+json"> med Organization-schema.`;
  } else if (!hasRequiredFields) {
    orgDetails = `Organization-schema fundet (@type: ${foundTypes.join(", ")}), men mangler påkrævede felter. Tilføj mindst: name (virksomhedens navn) og url eller logo.`;
  } else {
    orgDetails = `Organization-schema korrekt konfigureret med @type: ${foundTypes.join(", ")}, name og url/logo.`;
  }

  return {
    id: "schema-organization",
    category: "Strukturerede Data",
    title: "Virksomhedsidentitet (Schema)",
    passed: found && hasRequiredFields,
    explanation:
      "AI-søgemaskiner som Google og Perplexity kan ikke tydeligt identificere din virksomhed, hvad du laver, eller hvem du er. Det betyder, at de er mindre tilbøjelige til at anbefale dig, når nogen søger efter en ydelse, du tilbyder.",
    details: orgDetails,
  };
}

function checkSchemaContent(pages: CrawledPage[]): CheckResult {
  // Extended list — covers educational, e-commerce, local business, and informational content
  const contentTypes = [
    "Article", "BlogPosting", "NewsArticle", "TechArticle",
    "Product", "Service", "Offer",
    "FAQPage", "HowTo", "QAPage",
    "WebPage", "AboutPage", "ContactPage",
    "Course", "CourseInstance", "EducationalOccupationalProgram",
    "Event", "SportsEvent",
    "Recipe", "Review", "JobPosting",
    "MedicalWebPage", "ProfilePage",
  ];
  let found = false;

  // Search ALL pages (including homepage) — content schema can appear anywhere
  for (const page of pages) {
    const items = parseJsonLd(page.html);
    for (const item of items) {
      const type = item["@type"];
      const typeStr = Array.isArray(type) ? type[0] : type;
      if (typeof typeStr === "string" && contentTypes.includes(typeStr)) {
        found = true;
        break;
      }
    }
    if (found) break;
  }

  // Collect all found types for details
  const foundContentTypes: string[] = [];
  for (const page of pages) {
    const pageItems = parseJsonLd(page.html);
    for (const item of pageItems) {
      const t = item["@type"] as string;
      if (t && !foundContentTypes.includes(t)) foundContentTypes.push(t);
    }
  }
  const contentDetails = found
    ? `Indholdsmarkering fundet på undersider: ${foundContentTypes.join(", ")}.`
    : foundContentTypes.length > 0
      ? `Ingen anerkendt indholdstype fundet på undersider. Fandt: ${foundContentTypes.join(", ")}. Tilføj @type: Article, BlogPosting, Product, Service, FAQPage eller HowTo.`
      : `Ingen JSON-LD strukturerede data fundet på de scannede undersider. Tilføj <script type="application/ld+json"> med relevant indholdstype (Article, Product, Service osv.).`;

  return {
    id: "schema-content",
    category: "Strukturerede Data",
    title: "Indholdsmarkering (Schema)",
    passed: found,
    explanation:
      "Dine undersider mangler strukturerede data, der fortæller AI-søgemaskiner præcist, hvad dit indhold handler om. Uden dette er det sværere for AI at vælge dit indhold, når den besvarer spørgsmål inden for dit felt.",
    details: contentDetails,
  };
}

function checkHeadingHierarchy(pages: CrawledPage[]): CheckResult {
  let allGood = true;
  let details = "";

  for (const page of pages) {
    const $ = load(page.html);
    const h1s = $("h1").length;

    if (h1s === 0) {
      allGood = false;
      details = `URL: ${page.url} — Ingen H1-tag fundet. Siden har ingen primær overskrift. Tilføj ét <h1>-tag med sidens vigtigste emne.`;
      break;
    }
    if (h1s > 1) {
      allGood = false;
      details = `URL: ${page.url} — Fandt ${h1s} H1-tags (må kun være ét). Reducer til ét <h1>-tag og brug <h2>-tags til undersektioner.`;
      break;
    }

    const headings: number[] = [];
    const headingLabels: string[] = [];
    $("h1,h2,h3,h4,h5,h6").each((_: unknown, el: unknown) => {
      const tagName = (el as { tagName?: string })?.tagName || "";
      const level = parseInt(tagName.replace("h", ""), 10);
      if (!isNaN(level)) {
        headings.push(level);
        headingLabels.push(`H${level}`);
      }
    });

    for (let i = 1; i < headings.length; i++) {
      if ((headings[i] ?? 0) - (headings[i - 1] ?? 0) > 1) {
        allGood = false;
        details = `URL: ${page.url} — Overskriftsstrukturen springer niveauer over: ...${headingLabels.slice(Math.max(0, i-2), i+2).join(" → ")}... (${headingLabels[i-1] ?? ""} efterfølges af ${headingLabels[i] ?? ""}). Ret så hvert niveau kun stiger med ét ad gangen.`;
        break;
      }
    }
    if (allGood) {
      details = `URL: ${page.url} — Overskriftsstruktur OK. Fandt: ${Array.from(new Set(headingLabels)).join(", ")} (${headings.length} overskrifter i alt).`;
    }
    if (!allGood) break;
  }

  return {
    id: "heading-hierarchy",
    category: "Semantisk Struktur",
    title: "Overskriftsstruktur",
    passed: allGood,
    explanation:
      "AI-systemer læser din side ligesom et dokument — fra top til bund. Når overskrifterne ikke følger en logisk rækkefølge, er det sværere for AI at forstå, hvad der er vigtigst på din side, og det reducerer chancen for at blive citeret.",
    details,
  };
}

function checkSemanticHTML(pages: CrawledPage[]): CheckResult {
  const semanticTags = ["main", "article", "section", "nav", "aside", "header", "footer"];
  let score = 0;
  const foundTags: string[] = [];
  const missingTags: string[] = [];

  for (const page of pages) {
    const $ = load(page.html);
    for (const tag of semanticTags) {
      if ($(tag).length > 0) {
        score++;
        if (!foundTags.includes(tag)) foundTags.push(tag);
      } else {
        if (!missingTags.includes(tag)) missingTags.push(tag);
      }
    }
  }

  const semanticDetails = score >= 3
    ? `Semantiske HTML-tags fundet: <${foundTags.join(">, <")}>. Score: ${score}/${semanticTags.length * pages.length} mulige.`
    : `Kun ${score} semantiske tags fundet (kræver mindst 3). Fundet: ${foundTags.length > 0 ? `<${foundTags.join(">, <")}>` : "ingen"}. Mangler: <${missingTags.slice(0, 4).join(">, <")}>. Brug semantiske HTML5-elementer i stedet for generiske <div>-tags.`;

  return {
    id: "semantic-html",
    category: "Semantisk Struktur",
    title: "Semantisk HTML-opbygning",
    passed: score >= 3,
    explanation:
      "Din hjemmeside bruger ikke de HTML-byggesten, som AI-søgemaskiner bruger til at forstå, hvilke dele af siden der er vigtige. Det gør det sværere for AI at uddrage og bruge dit indhold korrekt.",
    details: semanticDetails,
  };
}

function checkStructuredContent(pages: CrawledPage[]): CheckResult {
  let hasStructured = false;
  let structuredDetails = "";

  for (const page of pages) {
    const $ = load(page.html);
    const tableCount = $("table").length;
    const listItemCount = $("ul li, ol li").length;
    if (tableCount > 0 || listItemCount >= 3) {
      hasStructured = true;
      structuredDetails = `URL: ${page.url} — Fandt ${tableCount} tabel(ler) og ${listItemCount} listepunkter (ul/ol). Struktureret indhold er til stede.`;
      break;
    } else {
      structuredDetails = `URL: ${page.url} — Fandt ${tableCount} tabeller og ${listItemCount} listepunkter. Tilføj mindst én <ul>/<ol> liste med 3+ punkter eller en <table> for at strukturere indholdet.`;
    }
  }

  return {
    id: "structured-content",
    category: "Semantisk Struktur",
    title: "Struktureret indhold (lister & tabeller)",
    passed: hasStructured,
    explanation:
      "AI-søgemaskiner foretrækker indhold, der er organiseret i lister og tabeller, fordi det er lettere at uddrage og præsentere som svar. Sider med lange tekstblokke uden struktur bliver sjældnere citeret.",
    details: structuredDetails,
  };
}

function checkRichResources(pages: CrawledPage[]): CheckResult {
  const resourceExtensions = [".pdf", ".docx", ".xlsx", ".pptx", ".zip", ".csv"];
  const foundFiles: string[] = [];

  for (const page of pages) {
    const $ = load(page.html);
    $("a[href]").each((_: unknown, el: unknown) => {
      const href = $(el as CheerioEl).attr("href") || "";
      if (resourceExtensions.some((ext) => href.toLowerCase().includes(ext))) {
        if (!foundFiles.includes(href)) foundFiles.push(href);
      }
    });
  }

  const found = foundFiles.length > 0;
  const resourceDetails = found
    ? `Fandt ${foundFiles.length} downloadbar(e) fil(er): ${foundFiles.slice(0, 5).join(", ")}${foundFiles.length > 5 ? ` (+ ${foundFiles.length - 5} flere)` : ""}. Konverter indholdet til HTML-sider så AI-søgemaskiner kan læse det.`
    : `Ingen PDF-filer eller downloadbare dokumenter fundet på de scannede sider. Alt indhold er tilgængeligt for AI-søgemaskiner.`;

  return {
    id: "rich-resources",
    category: "Indhold",
    title: "Downloadbare ressourcer (PDF, guides)",
    passed: !found,
    explanation: found
      ? "Vi fandt PDF-filer eller andre downloadbare dokumenter på din hjemmeside. AI-søgemaskiner som Google AI Overviews, Perplexity og ChatGPT kan ikke læse indholdet i PDF-filer — det betyder at værdifuld viden om din virksomhed er usynlig for AI. Flyt indholdet fra dine PDF'er over på almindelige websider, så AI-søgemaskinerne kan finde og citere det."
      : "Godt — vi fandt ingen PDF-filer eller downloadbare dokumenter på din hjemmeside. Det betyder at alt dit indhold er tilgængeligt for AI-søgemaskiner som Google AI Overviews, Perplexity og ChatGPT, der ikke kan læse indholdet i PDF-filer.",
    details: resourceDetails,
  };
}

interface EEATResult {
  authorAttribution: boolean;
  trustSignals: boolean;
  authorExplanation: string;
  trustExplanation: string;
}

/**
 * Programmatic trust signal detection — does NOT rely on <footer> tag.
 * Scans the full raw HTML of the homepage for CVR, phone, email, and
 * privacy/cookie policy links using regex. This is the primary check;
 * the LLM is used as a secondary check for author and citations only.
 */
function detectTrustSignalsProgrammatically(homepageHtml: string): boolean {
  const $ = load(homepageHtml);

  // Extract ALL visible text from the entire page (no tag filtering)
  const fullText = $.text().replace(/\s+/g, " ").toLowerCase();

  // Extract ALL href links from the entire page
  const allHrefs: string[] = [];
  $("a[href]").each((_: unknown, el: unknown) => {
    const href = $(el as CheerioEl).attr("href") || "";
    allHrefs.push(href.toLowerCase());
  });
  const allHrefsStr = allHrefs.join(" ");

  // 1. CVR number (Danish company registration: 8 digits, often prefixed with "cvr")
  const hasCVR = /cvr[\s\-.:]*\d{8}|\d{8}[\s\-]*cvr/.test(fullText);

  // 2. Danish phone number patterns (8 digits, various formats)
  const hasPhone = /(?:tlf|telefon|phone|tel)[\s.:]*[\d\s\-+]{8,}|\+45[\s\-]?[\d\s\-]{8,}|\b\d{2}[\s\-]\d{2}[\s\-]\d{2}[\s\-]\d{2}\b/.test(fullText);

  // 3. Email address anywhere on the page
  const hasEmail = /[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/.test(fullText);

  // 4. Privacy/cookie policy link (href or link text)
  const hasPrivacyLink =
    /privatlivspolitik|cookiepolitik|persondatapolitik|privacy.policy|cookie.policy|gdpr|databeskyttelse/.test(fullText) ||
    /privatlivs|cookie|privacy|gdpr/.test(allHrefsStr);

  // 5. Physical address indicators
  const hasAddress = /\b\d{4}\s+[a-zæøå]{2,}/.test(fullText); // Danish postal code pattern

  return hasCVR || hasPhone || hasEmail || hasPrivacyLink || hasAddress;
}

async function runEEATAnalysis(pages: CrawledPage[]): Promise<EEATResult> {
  // --- Trust signals: programmatic check on full homepage HTML ---
  // We do NOT rely on <footer> tags since many sites use <div class="footer"> etc.
  // Instead we scan the entire raw HTML of the homepage.
  const homepageTrustPassed = detectTrustSignalsProgrammatically(pages[0]?.html || "");

  // --- Build snippets for LLM (author + citations analysis) ---
  // Homepage: send ALL text (no removal) so nothing is missed
  // Subpages: send body text focused on content structure
  const snippets = pages.map((page, idx) => {
    const $ = load(page.html);
    $("script, style").remove(); // only remove non-content tags

    const fullPageText = $("body").text().replace(/\s+/g, " ").trim();

    // For homepage send full text; for subpages limit to 2000 chars
    const text = idx === 0 ? fullPageText.slice(0, 4000) : fullPageText.slice(0, 2000);

    // Collect all external links from the full page
    const allLinks: string[] = [];
    $("a[href]").each((_: unknown, el: unknown) => {
      const href = $(el as CheerioEl).attr("href") || "";
      try {
        if (href.startsWith("http") && !href.includes(new URL(page.url).hostname)) {
          allLinks.push(href);
        }
      } catch {
        // ignore
      }
    });

    return {
      url: page.url,
      isHomepage: idx === 0,
      text,
      externalLinks: allLinks.slice(0, 20),
    };
  });

  const prompt = `Du er en ekspert i GEO (Generative Engine Optimization) og E-E-A-T.

Analyser følgende tekststykker fra en hjemmeside og vurder ét signal. Returner KUN valid JSON.

Sider:
${JSON.stringify(snippets, null, 2)}

JSON-format:
{
  "authorAttribution": true/false,
  "authorExplanation": "Kort dansk forklaring hvis false, ellers tom streng"
}

Regler:
- authorAttribution: true KUN hvis der er tydelig forfatter/ekspert med navn og/eller titel i brødteksten
- Forklaringen skal være på dansk, max 2 sætninger, ikke-teknisk`;

  try {
    const response = await invokeLLM({
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0]?.message?.content;
    const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
    if (!content) throw new Error("No LLM response");
    const parsed = JSON.parse(content) as Partial<EEATResult>;
    // trustSignals comes from programmatic check — not the LLM
    return {
      authorAttribution: parsed.authorAttribution === true,
      trustSignals: homepageTrustPassed,
      authorExplanation: parsed.authorExplanation || "",
      trustExplanation: "",
    };
  } catch {
    // Even if LLM fails, trust signals result is still available from programmatic check
    return {
      authorAttribution: false,
      trustSignals: homepageTrustPassed,
      authorExplanation: "Vi kunne ikke verificere, om der er tydelig forfatter-attribution på siderne.",
      trustExplanation: "",
    };
  }
}

async function checkGeoWritingStyle(pages: CrawledPage[]): Promise<CheckResult> {
  // Extract clean body text — strip all UI chrome, cookie banners, and boilerplate
  const $ = load(pages[0]?.html || "");
  // Remove non-content elements aggressively
  $(
    "script, style, nav, header, footer, noscript, " +
    "[class*='cookie'], [class*='consent'], [class*='banner'], [class*='popup'], " +
    "[id*='cookie'], [id*='consent'], [id*='banner'], [id*='popup'], " +
    "[class*='menu'], [class*='sidebar'], [class*='widget'], [class*='modal']"
  ).remove();
  // Prefer main/article content if available, otherwise fall back to body
  const contentEl = $("main, article, [role='main'], .content, #content, .entry-content");
  const rawText = (contentEl.length > 0 ? contentEl.text() : $("body").text())
    .replace(/\s+/g, " ")
    .trim();
  // Remove lines that look like cookie/GDPR boilerplate (short repeated UI strings)
  const bodyText = rawText
    .replace(/\b(accepter|afvis|cookies?|samtykke|gdpr|privatlivs|cookiepolitik)[^.]{0,120}/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 2500);

  if (bodyText.length < 100) {
    return {
      id: "geo-writing-style",
      category: "Indhold",
      title: "GEO-optimeret skrivestil",
      passed: false,
      explanation: "Vi kunne ikke udtrække tilstrækkeligt tekstindhold fra hjemmesiden til at vurdere skrivestilen.",
      details: "For lidt tekstindhold tilgængeligt på forsiden.",
    };
  }

  const prompt = `Du er ekspert i Generative Engine Optimization (GEO). Vurder følgende tekstudsnit fra en hjemmeside ud fra fire GEO-skrivekriterier.

Tekstudsnit:
"""${bodyText}"""

Kriterier:
1. DIREKTE SVAR: Starter sektioner med et præcist, direkte svar — ingen lang introduktion.
2. SEMANTISK DYBDE: Forklarer koncepter i dybden (hvordan, komponenter, afvejninger) frem for at gentage nøgleord.
3. ENTYDIGE NAVNE: Bruger specifikke navne konsekvent frem for pronominer som "vi", "det", "virksomheden".
4. MASKINLÆSBAR STRUKTUR: Lister, korte afsnit (max 2-3 sætninger) eller tabeller frem for lange tekstblokke.

Returner KUN valid JSON:
{
  "passed": true/false,
  "score": 0-4,
  "explanation": "Max 2 korte sætninger på dansk — kun hvad der konkret mangler. Ingen generelle råd.",
  "details": "Skriv KUN hvilke kriterier der mangler, i et kort faktisk udsagn. Eksempel: 'Teksten starter ikke med direkte svar — indledningen er generel. Lange afsnit uden lister.' Max 2 korte sætninger."
}

Regler:
- passed=true KUN hvis mindst 3 af 4 kriterier er opfyldt
- Vær kritisk — de fleste hjemmesider er skrevet til SEO, ikke GEO
- details må IKKE indeholde score, tal, cookie-tekst, navigation eller andet UI-indhold fra siden
- details skal være kort og faktuel — max 2 sætninger`;

  try {
    const response = await invokeLLM({
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });
    const rawContent = response.choices[0]?.message?.content;
    const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
    const parsed = JSON.parse(content) as { passed: boolean; score: number; explanation: string; details: string };
    return {
      id: "geo-writing-style",
      category: "Indhold",
      title: "GEO-optimeret skrivestil",
      passed: parsed.passed === true,
      explanation: parsed.passed
        ? ""
        : parsed.explanation ||
          "Teksten er primært skrevet til traditionel SEO — med fokus på nøgleord og generelle beskrivelser. AI-søgemaskiner prioriterer indhold, der giver direkte, præcise svar med semantisk dybde.",
      details: parsed.details || "Teksten mangler direkte svar, semantisk dybde eller maskinlæsbar struktur.",
    };
  } catch {
    return {
      id: "geo-writing-style",
      category: "Indhold",
      title: "GEO-optimeret skrivestil",
      passed: false,
      explanation: "Teksten er primært skrevet til traditionel SEO — med fokus på nøgleord og generelle beskrivelser. AI-søgemaskiner prioriterer indhold, der giver direkte, præcise svar med semantisk dybde.",
      details: "LLM-analyse kunne ikke gennemføres.",
    };
  }
}

export async function analyzeWebsite(pages: CrawledPage[]): Promise<AuditResult> {
  const [programmaticChecks, eeat, geoWriting] = await Promise.all([
    Promise.resolve([
      checkSchemaOrganization(pages),
      checkSchemaContent(pages),
      checkHeadingHierarchy(pages),
      checkSemanticHTML(pages),
      checkStructuredContent(pages),
      checkRichResources(pages),
    ]),
    runEEATAnalysis(pages),
    checkGeoWritingStyle(pages),
  ]);

  // Build trust signals technical details from programmatic detection
  const homepage = pages[0]?.html || "";
  const $ = (await import("cheerio")).load(homepage);
  const fullText = $.text().replace(/\s+/g, " ").toLowerCase();
  const hasCVR = /cvr[\s\-.:]*(\d{8})|\d{8}[\s\-]*cvr/.exec(fullText);
  const hasPhone = /(?:tlf|telefon|phone|tel)[\s.:]*(\+?[\d\s\-]{8,})|\+45[\s\-]?[\d\s\-]{8,}|\b(\d{2}[\s\-]\d{2}[\s\-]\d{2}[\s\-]\d{2})\b/.exec(fullText);
  const hasEmail = /([a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,})/.exec(fullText);
  const allHrefs: string[] = [];
  $("a[href]").each((_: unknown, el: unknown) => { allHrefs.push(($(el as Parameters<ReturnType<typeof $.load>>[0]).attr("href") || "").toLowerCase()); });
  const hasPrivacy = /privatlivspolitik|cookiepolitik|persondatapolitik|privacy.policy|cookie.policy|gdpr|databeskyttelse/.test(fullText) || /privatlivs|cookie|privacy|gdpr/.test(allHrefs.join(" "));
  const hasAddress = /\b\d{4}\s+[a-zæøå]{2,}/.exec(fullText);

  const trustFound: string[] = [];
  const trustMissing: string[] = [];
  if (hasCVR) trustFound.push(`CVR: ${hasCVR[1] ?? hasCVR[0]}`); else trustMissing.push("CVR-nummer");
  if (hasPhone) trustFound.push(`Telefon fundet`); else trustMissing.push("Telefonnummer");
  if (hasEmail) trustFound.push(`Email: ${hasEmail[1]}`); else trustMissing.push("Email-adresse");
  if (hasPrivacy) trustFound.push("Privatlivspolitik/cookie-link"); else trustMissing.push("Privatlivspolitik-link");
  if (hasAddress) trustFound.push(`Adresse/postnummer fundet`); else trustMissing.push("Fysisk adresse");

  const trustDetails = eeat.trustSignals
    ? `Tillidssignaler fundet på forsiden: ${trustFound.join(", ")}.`
    : `Ingen tillidssignaler fundet. Mangler: ${trustMissing.join(", ")}. Tilføj kontaktoplysninger, CVR-nummer og privatlivspolitik-link på forsiden.`;

  const eeatChecks: CheckResult[] = [
    {
      id: "eeat-author",
      category: "E-E-A-T Signaler",
      title: "Forfatter & ekspert-attribution",
      passed: eeat.authorAttribution,
      explanation: eeat.authorAttribution
        ? ""
        : eeat.authorExplanation ||
          "Siderne viser ikke tydeligt, hvem der har skrevet indholdet, eller hvorfor de er kvalificerede. AI-søgemaskiner foretrækker indhold fra identificerbare, troværdige personer.",
      details: eeat.authorAttribution
        ? "AI-analysen bekræftede tydelig forfatter-attribution med navn og/eller titel på siderne."
        : `AI-analysen fandt ingen tydelig forfatter-attribution. Tilføj forfatternavne, titler og evt. en kort bio til artikler og indholdssider.`,
    },
    {
      id: "eeat-trust",
      category: "E-E-A-T Signaler",
      title: "Tillidssignaler & transparens",
      passed: eeat.trustSignals,
      explanation: eeat.trustSignals
        ? ""
        : eeat.trustExplanation ||
          "Siden mangler grundlæggende tillidssignaler som kontaktoplysninger, privatlivspolitik eller CVR-nummer. Disse signaler er afgørende for, at AI-søgemaskiner betragter din virksomhed som troværdig.",
      details: trustDetails,
    },
  ];

  // Insert geoWriting after the programmatic Indhold checks (rich-resources is last in that group)
  const allChecks = [...programmaticChecks, geoWriting, ...eeatChecks];

  // Weighted scoring:
  // - schema-organization: 15%
  // - schema-content:      15%
  // - remaining 7 checks: 70% split equally = 10% each
  const SCHEMA_WEIGHT = 15;
  const OTHER_WEIGHT = 10; // 70% / 7 = 10% each
  const weightMap: Record<string, number> = {
    "schema-organization": SCHEMA_WEIGHT,
    "schema-content": SCHEMA_WEIGHT,
  };
  let totalWeight = 0;
  let earnedWeight = 0;
  for (const check of allChecks) {
    const w = weightMap[check.id] ?? OTHER_WEIGHT;
    totalWeight += w;
    if (check.passed) earnedWeight += w;
  }
  const score = Math.round((earnedWeight / totalWeight) * 100);

  return {
    score,
    checks: allChecks,
    websiteTitle: pages[0]?.title || "",
    pagesScanned: pages.length,
  };
}
