import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import "./dashboard-badges.css";
import { trackLeadSubmit, trackNewsletterSubmit, trackScanComplete, trackScanStart } from "./lib/dataLayer";
import {
  ArrowRight,
  BarChart3,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ChevronUp,
  CalendarDays,
  Filter,
  Search,
  CircleAlert,
  ExternalLink,
  FileText,
  Globe2,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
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

interface SavedScanRow {
  id: number;
  website_url: string;
  website_title?: string;
  score: number | string;
  created_at: string;
  audit_results?: AuditResult | string;
}

interface LeadRow {
  id: number;
  name: string;
  company: string;
  email: string;
  phone?: string;
  website_url: string;
  score: number | string;
  created_at: string;
}

interface PageResult<T> {
  rows: T[];
  total: number;
  page: number;
  limit: number;
}

interface AllScanRow {
  id: number;
  website_url: string;
  score: number | string;
  source: string;
  created_at: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  channel?: string;
}

interface DashboardFilters {
  scanPage: number;
  scanSearch: string;
  allPage: number;
  allSearch: string;
  leadPage: number;
  leadSearch: string;
  dateFrom: string;
  dateTo: string;
  source: string;
  channel: string;
  campaign: string;
}

interface DashboardData {
  scans: PageResult<SavedScanRow>;
  leads: PageResult<LeadRow>;
  allScans: PageResult<AllScanRow>;
  campaigns: string[];
}

type Screen = "landing" | "scanning" | "results" | "thankyou" | "teamLogin" | "teamDashboard" | "teamScanDetail";

function scoreColor(score: number): string {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function channelBadge(channel: unknown): { label: string; color: string } {
  const value = String(channel || "unknown").toLowerCase();
  if (value === "instagram") return { label: "Instagram", color: "#E1306C" };
  if (value === "activecampaign") return { label: "ActiveCampaign", color: "#356AE6" };
  if (value === "facebook") return { label: "Facebook", color: "#1877F2" };
  if (value === "google") return { label: "Google", color: "#4285F4" };
  if (value === "organic") return { label: "Organisk", color: "#22c55e" };
  return { label: "Ukendt", color: "#9ca3af" };
}

const ACCENT = "#ff8f65";
const FOREST = "#4d5d4d";
const CARD_GREEN = "#556655";
const SAGE = "#b5c4b5";
const PUBLIC_MIN_SCAN_MS = 9_000;
const SCAN_RETRY_MS = 2_000;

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
  const [teamUsername, setTeamUsername] = useState("");
  const [teamPassword, setTeamPassword] = useState("");
  const [teamError, setTeamError] = useState("");
  const [teamLoading, setTeamLoading] = useState(false);
  const [isTeamMember, setIsTeamMember] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [teamTab, setTeamTab] = useState<"scans" | "all" | "leads">("scans");
  const [selectedTeamScan, setSelectedTeamScan] = useState<SavedScanRow | null>(null);
  const [dashboardFilters, setDashboardFilters] = useState<DashboardFilters>({
    scanPage: 1, scanSearch: "", allPage: 1, allSearch: "", leadPage: 1, leadSearch: "",
    dateFrom: "", dateTo: "", source: "", channel: "", campaign: "",
  });
  const scanStartedAt = useRef(0);

  useEffect(() => {
    fetch("/api/geo/count").then(response => response.ok ? response.json() : null).then(data => setScanCount(Number(data?.count || 0))).catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch("/api/team/me").then(response => response.ok ? response.json() : null).then(data => setIsTeamMember(Boolean(data?.isLoggedIn))).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (screen !== "scanning") return;
    setStage(0); setTip(0);
    const stageTimer = window.setInterval(() => setStage(current => Math.min(current + 1, scanStages.length - 2)), PUBLIC_MIN_SCAN_MS / (scanStages.length - 1));
    const tipTimer = window.setInterval(() => setTip(current => (current + 1) % scanTips.length), 5_000);
    return () => { window.clearInterval(stageTimer); window.clearInterval(tipTimer); };
  }, [screen]);

  const failedCount = useMemo(() => scan?.auditResult.checks.filter(check => !check.passed).length || 0, [scan]);

  async function startScan(event: FormEvent) {
    event.preventDefault();
    if (!url.trim()) { setScanError("Indtast venligst en URL."); return; }
    setScanError(""); setScan(null); setScreen("scanning"); scanStartedAt.current = Date.now();
    trackScanStart(url.trim());
    try {
      let response: Response;
      let data: ScanResponse & { error?: string; retryAfterMs?: number };
      const deadline = Date.now() + 120_000;
      do {
        response = await fetch("/api/geo/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, ...trackingParameters() }) });
        data = await response.json() as ScanResponse & { error?: string; retryAfterMs?: number };
        if (response.status !== 429 || isTeamMember || Date.now() >= deadline) break;
        await new Promise(resolve => window.setTimeout(resolve, Number(data.retryAfterMs) || SCAN_RETRY_MS));
      } while (true);
      const wait = isTeamMember ? 0 : Math.max(0, PUBLIC_MIN_SCAN_MS - (Date.now() - scanStartedAt.current));
      window.setTimeout(() => {
        if (!response.ok) { setScanError(data.error || "Vi kunne desværre ikke scanne denne hjemmeside. Kontrollér at URL'en er korrekt og prøv igen."); setScreen("landing"); return; }
        setScan(data); setScanCount(current => current + 1); setScreen("results"); window.scrollTo({ top: 0, behavior: "smooth" });
        trackScanComplete({ url: url.trim(), score: data.auditResult.score, pagesScanned: data.auditResult.pagesScanned, passedChecks: data.auditResult.checks.filter(check => check.passed).length, totalChecks: data.auditResult.checks.length });
      }, wait);
    } catch {
      const wait = isTeamMember ? 0 : Math.max(0, PUBLIC_MIN_SCAN_MS - (Date.now() - scanStartedAt.current));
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
      const websiteUrl = url.startsWith("http") ? url : `https://${url}`;
      trackLeadSubmit({ url: websiteUrl, score: scan.auditResult.score, position: String(values.get("company") || "") });
      if (values.get("newsletter") === "on") trackNewsletterSubmit({ url: websiteUrl, score: scan.auditResult.score });
      setScreen("thankyou"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setLeadError("Der opstod en fejl. Prøv venligst igen."); }
  }

  async function loadDashboard(filters: DashboardFilters = dashboardFilters, openDashboard = false) {
    setDashboardLoading(true);
    try {
      const query = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => { if (value !== "" && value !== 1) query.set(key, String(value)); });
      const response = await fetch(`/api/team/dashboard?${query.toString()}`);
      const data = await response.json() as DashboardData & { error?: string };
      if (!response.ok) throw new Error(data.error || "Kunne ikke hente dashboardet.");
      setDashboard(data);
      if (openDashboard) {
        setScreen("teamDashboard");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : "Kunne ikke hente dashboardet.");
      if (openDashboard) setScreen("teamLogin");
    } finally { setDashboardLoading(false); }
  }

  function updateDashboardFilters(change: Partial<DashboardFilters>) {
    const next = { ...dashboardFilters, ...change };
    setDashboardFilters(next);
    void loadDashboard(next);
  }

  async function loadTeamScan(id: number) {
    setDashboardLoading(true);
    try {
      const response = await fetch(`/api/team/scan?id=${id}`);
      const data = await response.json() as { scan?: SavedScanRow; error?: string };
      if (!response.ok || !data.scan) throw new Error(data.error || "Kunne ikke hente denne scan.");
      setSelectedTeamScan(data.scan);
      setScreen("teamScanDetail");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : "Kunne ikke hente denne scan.");
    } finally { setDashboardLoading(false); }
  }

  async function loginTeam(event: FormEvent) {
    event.preventDefault();
    setTeamError(""); setTeamLoading(true);
    try {
      const response = await fetch("/api/team/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: teamUsername, password: teamPassword }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Forkert brugernavn eller adgangskode.");
      setIsTeamMember(true);
      await loadDashboard(dashboardFilters, true);
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : "Forkert brugernavn eller adgangskode.");
    } finally { setTeamLoading(false); }
  }

  async function logoutTeam() {
    await fetch("/api/team/logout", { method: "POST" }).catch(() => undefined);
    setDashboard(null); setSelectedTeamScan(null); setTeamPassword(""); setTeamError(""); setIsTeamMember(false); setScreen("landing");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetScan() { setScan(null); setUrl(""); setScanError(""); setScreen("landing"); window.scrollTo({ top: 0, behavior: "smooth" }); }

  if (screen === "teamLogin") return (
    <main className="team-login-page">
      <section className="team-login-panel">
        <button className="team-brand" onClick={resetScan}><span><Zap size={17} /></span>GEO Audit</button>
        <div className="team-login-card"><h1>Team login</h1><p>Log ind for at tilgå scan-historik og admin-dashboard.</p>
          <form onSubmit={loginTeam}><label>Brugernavn<input autoComplete="username" value={teamUsername} onChange={event => setTeamUsername(event.target.value)} placeholder="din@email.dk" required /></label><label>Adgangskode<input type="password" autoComplete="current-password" value={teamPassword} onChange={event => setTeamPassword(event.target.value)} placeholder="••••••••" required /></label>{teamError && <p className="team-error">{teamError}</p>}<button className="coral-button" disabled={teamLoading} type="submit">{teamLoading ? <><LoaderCircle size={16} className="spin" />Logger ind...</> : <><LogIn size={16} />Log ind</>}</button></form>
        </div><button className="back-home" onClick={resetScan}>← Tilbage til forsiden</button>
      </section>
    </main>
  );

  if (screen === "teamScanDetail" && selectedTeamScan) {
    let auditResult: AuditResult | null = null;
    try { auditResult = typeof selectedTeamScan.audit_results === "string" ? JSON.parse(selectedTeamScan.audit_results) as AuditResult : selectedTeamScan.audit_results ?? null; } catch { auditResult = null; }
    return <main className="team-dashboard-page"><header className="team-dashboard-header"><div className="team-dashboard-shell"><button className="dashboard-home" onClick={() => setScreen("teamDashboard")}>← Scan-historik</button><span className="dashboard-rule" /><div className="dashboard-title"><span><Zap size={14} /></span>Scan-detaljer</div><button className="dashboard-logout" onClick={logoutTeam}><LogOut size={15} />Log ud</button></div></header><section className="team-dashboard-shell team-scan-detail"><p className="eyebrow">GEMT GEO-ANALYSE</p><h1>{selectedTeamScan.website_title || selectedTeamScan.website_url}</h1><a href={selectedTeamScan.website_url} target="_blank" rel="noreferrer">{selectedTeamScan.website_url}<ExternalLink size={15} /></a><div className="team-scan-score"><ScoreRing score={Math.round(Number(selectedTeamScan.score))} /><p>Gemte {new Date(selectedTeamScan.created_at).toLocaleString("da-DK", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p></div>{auditResult ? <><div className="section-heading"><div><p className="eyebrow">DETALJERET ANALYSE</p><h2>{auditResult.checks.length} GEO-checks</h2></div><span>{auditResult.checks.filter(check => check.passed).length} af {auditResult.checks.length} bestået</span></div><div className="checks-list">{auditResult.checks.map(check => <CheckCard key={check.id} check={check} />)}</div></> : <div className="dashboard-empty"><FileText size={31} /><p>Detaljeret analyseresultat er ikke tilgængeligt for denne ældre scan.</p></div>}</section></main>;
  }

  if (screen === "teamDashboard") {
    const pageControl = (page: number, total: number, limit: number, onPage: (next: number) => void) => {
      const lastPage = Math.max(1, Math.ceil(total / limit));
      return <nav className="dashboard-pagination" aria-label="Sideskift"><span>Side {page} af {lastPage}</span><div><button type="button" disabled={page <= 1 || dashboardLoading} onClick={() => onPage(page - 1)}><ChevronLeft size={15} />Forrige</button><button type="button" disabled={page >= lastPage || dashboardLoading} onClick={() => onPage(page + 1)}>Næste<ChevronRight size={15} /></button></div></nav>;
    };

    return (
      <main className="team-dashboard-page">
        <header className="team-dashboard-header"><div className="team-dashboard-shell"><button className="dashboard-home" onClick={resetScan}>← Forsiden</button><span className="dashboard-rule" /><div className="dashboard-title"><span><Zap size={14} /></span>Team Dashboard</div><button className="dashboard-logout" onClick={logoutTeam}><LogOut size={15} />Log ud</button></div></header>
        <section className="team-dashboard-shell dashboard-content">
          <div className="dashboard-tabs"><button className={teamTab === "scans" ? "active" : ""} onClick={() => setTeamTab("scans")}><BarChart3 size={16} />Mine scans</button><button className={teamTab === "all" ? "active" : ""} onClick={() => setTeamTab("all")}><Globe2 size={16} />Alle scans</button><button className={teamTab === "leads" ? "active" : ""} onClick={() => setTeamTab("leads")}><Users size={16} />Leads</button></div>
          {dashboardLoading && <p className="dashboard-loading" role="status"><LoaderCircle size={16} className="spin" />Opdaterer resultater...</p>}
          {dashboard && <>
            {teamTab === "scans" && <section><div className="dashboard-section-header"><div><p className="eyebrow">TEAMOVERSIGT</p><h1>Scan-historik</h1></div><button className="coral-button compact" onClick={resetScan}><Zap size={15} />Ny scanning</button></div>
              <label className="dashboard-search"><Search size={16} /><input value={dashboardFilters.scanSearch} onChange={event => updateDashboardFilters({ scanSearch: event.target.value, scanPage: 1 })} placeholder="Søg i mine scans" aria-label="Søg i mine scans" /></label>
              {dashboard.scans.rows.length ? <><div className="dashboard-list">{dashboard.scans.rows.map(item => <article key={item.id} className="team-scan-row" role="button" tabIndex={0} onClick={() => void loadTeamScan(item.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void loadTeamScan(item.id); } }}><div className="mini-score" style={{ "--score-color": Number(item.score) >= 70 ? "#22c55e" : Number(item.score) >= 40 ? "#f59e0b" : "#ef4444" } as React.CSSProperties}><strong>{Math.round(Number(item.score))}</strong></div><div><h2>{item.website_title || item.website_url}</h2><a href={item.website_url} target="_blank" rel="noreferrer">{item.website_url}<ExternalLink size={13} /></a><p><Clock3 size={13} />{new Date(item.created_at).toLocaleString("da-DK", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p></div><ChevronDown size={17} /></article>)}</div>{pageControl(dashboard.scans.page, dashboard.scans.total, dashboard.scans.limit, scanPage => updateDashboardFilters({ scanPage }))}</> : <div className="dashboard-empty"><BarChart3 size={31} /><p>Ingen scans matcher din søgning.</p></div>}</section>}
            {teamTab === "all" && <section><div className="dashboard-section-header"><div><p className="eyebrow">ADMINOVERSIGT</p><h1>Alle scans</h1></div><span className="dashboard-total">{dashboard.allScans.total} scans i alt</span></div>
              <div className="dashboard-filter-panel"><div className="dashboard-search"><Search size={16} /><input value={dashboardFilters.allSearch} onChange={event => updateDashboardFilters({ allSearch: event.target.value, allPage: 1 })} placeholder="Søg hjemmeside, kampagne eller kilde" aria-label="Søg alle scans" /></div><div className="dashboard-filter-row"><Filter size={16} /><select value={dashboardFilters.source} onChange={event => updateDashboardFilters({ source: event.target.value, allPage: 1 })}><option value="">Alle kilder</option><option value="public">Offentlig</option><option value="team">Team</option><option value="api">API</option></select><select value={dashboardFilters.channel} onChange={event => updateDashboardFilters({ channel: event.target.value, allPage: 1 })}><option value="">Alle kanaler</option><option value="activecampaign">ActiveCampaign</option><option value="facebook">Facebook</option><option value="google">Google</option><option value="instagram">Instagram</option><option value="organic">Organisk</option><option value="unknown">Ukendt</option></select><select value={dashboardFilters.campaign} onChange={event => updateDashboardFilters({ campaign: event.target.value, allPage: 1 })}><option value="">Alle kampagner</option>{dashboard.campaigns.map(campaign => <option value={campaign} key={campaign}>{campaign}</option>)}</select><label><CalendarDays size={15} />Fra<input type="date" value={dashboardFilters.dateFrom} onChange={event => updateDashboardFilters({ dateFrom: event.target.value, allPage: 1 })} /></label><label><CalendarDays size={15} />Til<input type="date" value={dashboardFilters.dateTo} onChange={event => updateDashboardFilters({ dateTo: event.target.value, allPage: 1 })} /></label></div></div>
              {dashboard.allScans.rows.length ? <><div className="dashboard-table-wrap"><table><thead><tr><th>Hjemmeside</th><th>Score</th><th>Kanal</th><th>Kampagne</th><th>Dato</th></tr></thead><tbody>{dashboard.allScans.rows.map(item => { const score = Math.round(Number(item.score)); const platform = channelBadge(item.channel || item.source); return <tr key={`${item.source}-${item.id}`}><td>{item.website_url.replace(/^https?:\/\//, "")}</td><td><span className="score-pill" style={{ backgroundColor: scoreColor(score) }}>{score}%</span></td><td><span className="channel-pill" style={{ backgroundColor: platform.color }}>{platform.label}</span></td><td>{item.utm_campaign || "—"}</td><td>{new Date(item.created_at).toLocaleDateString("da-DK")}</td></tr>; })}</tbody></table></div>{pageControl(dashboard.allScans.page, dashboard.allScans.total, dashboard.allScans.limit, allPage => updateDashboardFilters({ allPage }))}</> : <div className="dashboard-empty"><Globe2 size={31} /><p>Ingen scans matcher de valgte filtre.</p></div>}</section>}
            {teamTab === "leads" && <section><div className="dashboard-section-header"><div><p className="eyebrow">KONTAKTER</p><h1>Indkomne leads</h1></div><span className="dashboard-total">{dashboard.leads.total} i alt</span></div><label className="dashboard-search"><Search size={16} /><input value={dashboardFilters.leadSearch} onChange={event => updateDashboardFilters({ leadSearch: event.target.value, leadPage: 1 })} placeholder="Søg navn, virksomhed, email eller hjemmeside" aria-label="Søg i leads" /></label>
              {dashboard.leads.rows.length ? <><div className="dashboard-table-wrap"><table><thead><tr><th>Navn</th><th>Virksomhed</th><th>Email</th><th>Hjemmeside</th><th>Score</th><th>Dato</th></tr></thead><tbody>{dashboard.leads.rows.map(item => { const score = Math.round(Number(item.score)); return <tr key={item.id}><td>{item.name}</td><td>{item.company}</td><td><a className="lead-email" href={`mailto:${item.email}`}>{item.email}</a></td><td>{item.website_url.replace(/^https?:\/\//, "")}</td><td><span className="score-pill" style={{ backgroundColor: scoreColor(score) }}>{score}%</span></td><td>{new Date(item.created_at).toLocaleDateString("da-DK")}</td></tr>; })}</tbody></table></div>{pageControl(dashboard.leads.page, dashboard.leads.total, dashboard.leads.limit, leadPage => updateDashboardFilters({ leadPage }))}</> : <div className="dashboard-empty"><Users size={31} /><p>Ingen leads matcher din søgning.</p></div>}</section>}
          </>}
        </section>
      </main>
    );
  }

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
      <nav className="top-nav"><div className="site-shell"><button className="brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span><Zap size={16} /></span>GEO Audit</button><button className="team-link" onClick={() => { setTeamError(""); setScreen("teamLogin"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><LogIn size={15} />Team login</button></div></nav>
      <section className="site-shell landing-hero"><div className="hero-pill"><Brain size={16} />Generative Engine Optimization</div><h1>Er din hjemmeside klar til<br /><em>AI-søgemaskiner?</em></h1><p>Scan din hjemmeside og få en øjeblikkelig vurdering af, om du er optimeret til Google AI Overviews, Perplexity og ChatGPT — de søgemaskiner der definerer fremtidens synlighed.</p><form className="hero-scan-form" onSubmit={startScan}><Globe2 size={21} /><input aria-label="Din hjemmesides adresse" value={url} onChange={event => setUrl(event.target.value)} placeholder="f.eks. dinvirksomhed.dk" /><button type="submit">Scan nu</button></form>{scanError && <p className="scan-error"><CircleAlert size={16} />{scanError}</p>}<small>Ingen registrering · Resultater på under 30 sekunder</small></section>
      <section className="proof-strip"><div className="site-shell">{[{ icon: <Users />, text: `${scanCount > 0 ? scanCount.toLocaleString("da-DK") : "150+"} scanninger udført` }, { icon: <ShieldCheck />, text: "9 GEO-checks pr. scanning" }, { icon: <Brain />, text: "AI-drevet E-E-A-T analyse" }, { icon: <TrendingUp />, text: "Percentil-sammenligning med andre sider" }].map(item => <div key={item.text}>{item.icon}<span>{item.text}</span></div>)}</div></section>
      <section className="benefits"><div className="site-shell"><article><span><ShieldCheck size={22} /></span><h2>Strukturerede Data</h2><p>Vi tjekker om din hjemmeside har den Schema-markering, som AI-søgemaskiner bruger til at forstå din virksomhed.</p></article><article><span><Brain size={22} /></span><h2>E-E-A-T Signaler</h2><p>AI-analyse af dine troværdighedssignaler — forfatter-attribution, kildehenvisninger og transparens.</p></article><article><span><Zap size={22} /></span><h2>Semantisk Struktur</h2><p>Kontrol af din HTML-struktur, overskriftshierarki og indholdsorganisering for optimal AI-læsbarhed.</p></article></div></section>
      <MarginalFooter />
    </main>
  );
}
