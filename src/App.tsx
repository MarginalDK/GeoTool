import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  FileText,
  Globe2,
  LayoutDashboard,
  LoaderCircle,
  LogIn,
  Mail,
  ShieldCheck,
  TrendingUp,
  Users,
  XCircle,
  Zap,
} from "lucide-react";

interface CheckResult {
  id: string;
  category: string;
  title: string;
  passed: boolean;
  explanation: string;
  details?: string;
}

interface AuditResult {
  score: number;
  checks: CheckResult[];
  websiteTitle: string;
  pagesScanned: number;
}

interface ScanResponse {
  auditResult: AuditResult;
  percentile: number;
  scannedUrls: string[];
}

type Screen = "landing" | "scanning" | "results" | "thankyou";

const ACCENT = "#ff8f65";
const FOREST = "#4d5d4d";
const CARD_GREEN = "#556655";
const SAGE = "#b5c4b5";
const MIN_SCAN_MS = 25_000;

const scanStages = [
  "Opretter forbindelse til hjemmesiden...",
  "Indlæser forsiden...",
  "Analyserer sidestruktur...",
  "Finder relevante undersider...",
  "Scanner strukturerede data (Schema)...",
  "Kontrollerer overskriftsstruktur...",
  "Evaluerer semantisk HTML...",
  "Søger efter downloadbare ressourcer...",
  "Analyserer E-E-A-T signaler med AI...",
  "Vurderer troværdighedssignaler...",
  "Beregner din GEO Readiness Score...",
  "Dine resultater er klar",
];

const scanTips = [
  "Hjemmesider med strukturerede data er 3× mere tilbøjelige til at blive citeret af AI-søgemaskiner.",
  "Google AI Overviews vises nu i over 40% af alle søgninger — er dit indhold med?",
  "Indhold skrevet af navngivne eksperter bliver markant oftere vist af generative AI-søgemaskiner.",
  "Perplexity, ChatGPT og Google AI foretrækker sider med tydelig kildehenvisning og troværdige data.",
  "Semantisk korrekt HTML hjælper AI med at forstå hierarkiet i dit indhold.",
];

function trackingParameters() {
  const parameters = new URLSearchParams(window.location.search);
  return {
    utmSource: parameters.get("utm_source") || undefined,
    utmMedium: parameters.get("utm_medium") || undefined,
    utmCampaign: parameters.get("utm_campaign") || undefined,
    referrer: document.referrer || undefined,
  };
}

function ScoreRing({ score }: { score: number }) {
  const status = score <= 40 ? "Kritisk" : score <= 70 ? "Middel" : "God";
  const color = score <= 40 ? "#ef4444" : score <= 70 ? "#f59e0b" : "#22c55e";
  return (
    <div className="score-ring-wrap">
      <div className="score-ring" style={{ background: `conic-gradient(from -90deg, ${color} ${score}%, #e6e8e5 ${score}% 100%)` }}>
        <div className="score-ring-center">
          <strong style={{ color }}>{score}%</strong>
          <span>{status}</span>
        </div>
      </div>
    </div>
  );
}

function MarginalFooter() {
  return (
    <footer className="marginal-footer">
      <div className="site-shell footer-grid">
        <div>
          <a className="footer-wordmark" href="https://marginal.dk" target="_blank" rel="noreferrer">Marginal</a>
          <p>Vi hjælper virksomheder med at blive synlige i fremtidens søgning — fra klassisk SEO til Generative Engine Optimization.</p>
        </div>
        <div>
          <h3>Links</h3>
          <a href="https://marginal.dk/ydelser" target="_blank" rel="noreferrer">Ydelser</a>
          <a href="https://marginal.dk/kontakt" target="_blank" rel="noreferrer">Kontakt</a>
          <a href="https://marginal.dk/cookie-og-privatlivspolitik/" target="_blank" rel="noreferrer">Privatlivspolitik</a>
        </div>
        <div>
          <h3>Kontakt</h3>
          <p>Vestergade 63, 5000 Odense C</p>
          <a href="tel:+4531205040">(+45) 31 20 50 40</a>
          <a href="mailto:info@marginal.dk">info@marginal.dk</a>
        </div>
      </div>
      <div className="site-shell footer-bottom">
        <span>CVR 17885170</span><span>© Alle rettigheder forbeholdes – marginal.dk</span><a href="https://marginal.dk/cookie-og-privatlivspolitik/" target="_blank" rel="noreferrer">Privatlivspolitik</a>
      </div>
    </footer>
  );
}

function CheckCard({ check }: { check: CheckResult }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  return (
    <article className={`audit-check ${check.passed ? "audit-check-pass" : "audit-check-fail"}`}>
      <button className="audit-check-summary" type="button" onClick={() => !check.passed && setOpen(value => !value)} disabled={check.passed}>
        {check.passed ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
        <span className="audit-check-copy"><strong>{check.title}</strong><small>{check.category}</small></span>
        <span className={`result-chip ${check.passed ? "chip-pass" : "chip-fail"}`}>{check.passed ? "Bestået" : "Ikke bestået"}</span>
        {!check.passed && (open ? <ChevronUp size={17} /> : <ChevronDown size={17} />)}
      </button>
      {(!check.passed && open) && <div className="audit-check-detail"><p>{check.explanation}</p>{check.details && <button className="technical-button" type="button" onClick={() => setDetails(value => !value)}>{details ? "Skjul teknisk info" : "Vis teknisk info"}</button>}{details && <pre>{check.details}</pre>}</div>}
      {check.passed && check.details && <div className="pass-detail"><button className="technical-button" type="button" onClick={() => setDetails(value => !value)}>{details ? "Skjul teknisk info" : "Vis teknisk info"}</button>{details && <pre>{check.details}</pre>}</div>}
    </article>
  );
}

function ConsequencePanel({ checks }: { checks: CheckResult[] }) {
  const failed = checks.filter(check => !check.passed);
  if (!failed.length) return null;
  return (
    <section className="consequence-panel">
      <h2>Hvad du potentielt går glip af</h2>
      <p>Baseret på din scanning er her de konkrete konsekvenser af de checks, du ikke bestod — og hvad det betyder for din synlighed i AI-søgemaskiner som Google, Perplexity og ChatGPT.</p>
      <div>{failed.map(check => <article key={check.id}><i /><div><h3>{check.title}</h3><p>{check.explanation}</p></div></article>)}</div>
    </section>
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [url, setUrl] = useState("");
  const [scan, setScan] = useState<ScanResponse | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [scanError, setScanError] = useState("");
  const [stage, setStage] = useState(0);
  const [tip, setTip] = useState(0);
  const [leadError, setLeadError] = useState("");
  const scanStartedAt = useRef(0);

  useEffect(() => {
    fetch("/api/geo/count").then(response => response.ok ? response.json() : null).then(data => setScanCount(Number(data?.count || 0))).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (screen !== "scanning") return;
    setStage(0); setTip(0);
    const stageTimer = window.setInterval(() => setStage(current => Math.min(current + 1, scanStages.length - 2)), MIN_SCAN_MS / (scanStages.length - 1));
    const tipTimer = window.setInterval(() => setTip(current => (current + 1) % scanTips.length), 5_000);
    return () => { window.clearInterval(stageTimer); window.clearInterval(tipTimer); };
  }, [screen]);

  const failedCount = useMemo(() => scan?.auditResult.checks.filter(check => !check.passed).length || 0, [scan]);

  async function startScan(event: FormEvent) {
    event.preventDefault();
    if (!url.trim()) { setScanError("Indtast venligst en URL."); return; }
    setScanError(""); setScan(null); setScreen("scanning"); scanStartedAt.current = Date.now();
    try {
      const response = await fetch("/api/geo/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, ...trackingParameters() }) });
      const data = await response.json() as ScanResponse & { error?: string };
      const wait = Math.max(0, MIN_SCAN_MS - (Date.now() - scanStartedAt.current));
      window.setTimeout(() => {
        if (!response.ok) { setScanError(data.error || "Vi kunne desværre ikke scanne denne hjemmeside. Kontrollér at URL'en er korrekt og prøv igen."); setScreen("landing"); return; }
        setScan(data); setScanCount(current => current + 1); setScreen("results"); window.scrollTo({ top: 0, behavior: "smooth" });
      }, wait);
    } catch {
      const wait = Math.max(0, MIN_SCAN_MS - (Date.now() - scanStartedAt.current));
      window.setTimeout(() => { setScanError("Vi kunne desværre ikke scanne denne hjemmeside. Kontrollér at URL'en er korrekt og prøv igen."); setScreen("landing"); }, wait);
    }
  }

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scan) return;
    setLeadError("");
    const values = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/geo/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: values.get("name"), company: values.get("company"), email: values.get("email"), phone: values.get("phone"), subscribeNewsletter: values.get("newsletter") === "on", websiteUrl: url.startsWith("http") ? url : `https://${url}`, auditResult: scan.auditResult }) });
      if (!response.ok) throw new Error();
      setScreen("thankyou"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setLeadError("Der opstod en fejl. Prøv venligst igen."); }
  }

  function resetScan() { setScan(null); setUrl(""); setScanError(""); setScreen("landing"); window.scrollTo({ top: 0, behavior: "smooth" }); }

  if (screen === "scanning") return (
    <main className="scanning-screen">
      <div className="scan-progress-card">
        <div className="orbit-loader"><span><Zap size={25} /></span></div>
        <h1>Analyserer din hjemmeside</h1><p className="scan-url">{url}</p>
        <section className="scan-stages">{scanStages.slice(0, stage + 1).map((item, index) => <p className={index === stage ? "active" : "complete"} key={item}>{index < stage ? <Check size={16} /> : <LoaderCircle size={16} className="spin" />}{item}</p>)}</section>
        <p className="scan-tip" key={tip}><span>Tip</span>{scanTips[tip]}</p>
      </div>
    </main>
  );

  if (screen === "thankyou") return (
    <main className="thankyou-screen"><section><div className="thankyou-icon"><CheckCircle2 /></div><p className="eyebrow">Tak for din henvendelse</p><h1>Vi har modtaget dine oplysninger.</h1><p>En GEO-specialist fra Marginal kontakter dig inden for 1 arbejdsdag med en konkret gennemgang af dine resultater.</p><button className="coral-button" onClick={resetScan}>Start en ny scanning</button></section></main>
  );

  if (screen === "results" && scan) return (
    <main className="results-page">
      <nav className="top-nav"><div className="site-shell"><button className="brand" onClick={resetScan}><span><Zap size={16} /></span>GEO Audit</button><button className="team-link" onClick={resetScan}>Ny scanning <ArrowRight size={15} /></button></div></nav>
      <section className="site-shell results-hero"><div><p className="eyebrow">DIN GEO READINESS SCORE</p><h1>{scan.auditResult.websiteTitle || url}</h1><p>Vi har analyseret {scan.auditResult.pagesScanned} {scan.auditResult.pagesScanned === 1 ? "side" : "sider"} og vurderet, hvor klar din hjemmeside er til AI-søgemaskiner.</p><div className="percentile"><TrendingUp size={17} /> Din score er bedre end <strong>{scan.percentile}%</strong> af tidligere scanninger</div></div><ScoreRing score={scan.auditResult.score} /></section>
      <section className="site-shell audit-section"><div className="section-heading"><div><p className="eyebrow">DETALJERET ANALYSE</p><h2>9 GEO-checks af din hjemmeside</h2></div><span>{scan.auditResult.checks.filter(check => check.passed).length} af {scan.auditResult.checks.length} bestået</span></div><div className="checks-list">{scan.auditResult.checks.map(check => <CheckCard key={check.id} check={check} />)}</div><ConsequencePanel checks={scan.auditResult.checks} /></section>
      <section className="site-shell scanned-pages"><div><FileText size={19} /><div><h2>Scannede sider</h2><p>Vi fandt og analyserede følgende sider.</p></div></div><ul>{scan.scannedUrls.map(item => <li key={item}><Globe2 size={16} />{item}</li>)}</ul></section>
      <section className="site-shell consultation-card"><div className="consultation-copy"><span><TrendingUp size={21} /></span><h2>Lad os hjælpe dig med at rette de {failedCount} {failedCount === 1 ? "fejl" : "fejl"}</h2><p>Vores GEO-specialister gennemgår dine resultater og giver dig en konkret handlingsplan — uden forpligtelse.</p><ul>{["Personlig gennemgang af dine resultater", "Konkrete anbefalinger tilpasset din branche", "Svar inden for 1 arbejdsdag", "Ingen salgspres — kun reel rådgivning"].map(item => <li key={item}><CheckCircle2 size={17} />{item}</li>)}</ul></div><div className="consultation-form"><h2>Book en uforpligtende konsultation</h2><p>Udfyld formularen, så kontakter vi dig inden for 1 arbejdsdag.</p><form onSubmit={submitLead}><label>Navn<input name="name" required placeholder="Dit fulde navn" /></label><label>Virksomhed<input name="company" required placeholder="Virksomhedens navn" /></label><label>Email<input name="email" type="email" required placeholder="din@virksomhed.dk" /></label><label>Telefonnummer<input name="phone" required placeholder="+45 XX XX XX XX" /></label><label className="newsletter"><input name="newsletter" type="checkbox" />Ja tak, tilmeld mig nyhedsbrevet og hold mig opdateret om GEO og AI-søgning</label>{leadError && <p className="form-error">{leadError}</p>}<button className="coral-button" type="submit"><ArrowRight size={17} />Få en uforpligtende GEO-konsultation</button><small>Vi kontakter dig inden for 1 arbejdsdag. Ingen spam.</small></form></div></section>
      <MarginalFooter />
    </main>
  );

  return (
    <main className="landing-page">
      <nav className="top-nav"><div className="site-shell"><button className="brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span><Zap size={16} /></span>GEO Audit</button><a className="team-link" href="#team"><LogIn size={15} />Team login</a></div></nav>
      <section className="site-shell landing-hero"><div className="hero-pill"><Brain size={16} />Generative Engine Optimization</div><h1>Er din hjemmeside klar til<br /><em>AI-søgemaskiner?</em></h1><p>Scan din hjemmeside og få en øjeblikkelig vurdering af, om du er optimeret til Google AI Overviews, Perplexity og ChatGPT — de søgemaskiner der definerer fremtidens synlighed.</p><form className="hero-scan-form" onSubmit={startScan}><Globe2 size={21} /><input aria-label="Din hjemmesides adresse" value={url} onChange={event => setUrl(event.target.value)} placeholder="f.eks. dinvirksomhed.dk" /><button type="submit">Scan nu</button></form>{scanError && <p className="scan-error"><CircleAlert size={16} />{scanError}</p>}<small>Ingen registrering · Resultater på under 30 sekunder</small></section>
      <section className="proof-strip"><div className="site-shell">{[{ icon: <Users />, text: `${scanCount > 0 ? scanCount.toLocaleString("da-DK") : "150+"} scanninger udført` }, { icon: <ShieldCheck />, text: "9 GEO-checks pr. scanning" }, { icon: <Brain />, text: "AI-drevet E-E-A-T analyse" }, { icon: <TrendingUp />, text: "Percentil-sammenligning med andre sider" }].map(item => <div key={item.text}>{item.icon}<span>{item.text}</span></div>)}</div></section>
      <section className="benefits"><div className="site-shell"><article><span><ShieldCheck size={22} /></span><h2>Strukturerede Data</h2><p>Vi tjekker om din hjemmeside har den Schema-markering, som AI-søgemaskiner bruger til at forstå din virksomhed.</p></article><article><span><Brain size={22} /></span><h2>E-E-A-T Signaler</h2><p>AI-analyse af dine troværdighedssignaler — forfatter-attribution, kildehenvisninger og transparens.</p></article><article><span><Zap size={22} /></span><h2>Semantisk Struktur</h2><p>Kontrol af din HTML-struktur, overskriftshierarki og indholdsorganisering for optimal AI-læsbarhed.</p></article></div></section>
      <MarginalFooter />
    </main>
  );
}
