import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { trackScanStart, trackScanComplete, trackLeadSubmit, trackNewsletterSubmit } from "@/lib/dataLayer";
import { getTrackingParams } from "@/lib/trackingParams";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  CheckCircle2, XCircle, ChevronDown, ChevronUp, Globe, Zap, Brain,
  Shield, ArrowRight, Loader2, Mail, Users, TrendingUp, LogIn, LayoutDashboard,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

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

type Screen = "landing" | "scanning" | "results" | "thankyou";

const SCAN_STAGES = [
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
  "Dine resultater er klar ✓",
];

const MARKETING_TIPS = [
  "💡 Hjemmesider med strukturerede data er 3× mere tilbøjelige til at blive citeret af AI-søgemaskiner.",
  "💡 Google AI Overviews vises nu i over 40% af alle søgninger — er dit indhold med?",
  "💡 Indhold skrevet af navngivne eksperter bliver markant oftere vist af generative AI-søgemaskiner.",
  "💡 Virksomheder med klar E-E-A-T signalering oplever op til 60% mere synlighed i AI-drevne søgeresultater.",
  "💡 Perplexity, ChatGPT og Google AI foretrækker sider med tydelig kildehenvisning og troværdige data.",
  "💡 En FAQ-sektion med strukturerede data øger sandsynligheden for at blive vist i AI-svar markant.",
  "💡 Semantisk korrekt HTML hjælper AI med at forstå hierarkiet i dit indhold — og prioritere det højere.",
  "💡 Downloadbare guides og whitepapers signalerer ekspertise til AI-søgemaskiner og øger din autoritet.",
];

const MIN_SCAN_DURATION = 25000;

// ─── Marginal Footer ─────────────────────────────────────────────────────────
function MarginalFooter() {
  return (
    <footer style={{ backgroundColor: "#1a1f1a", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
      <div className="container py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Brand */}
          <div>
            <a href="https://marginal.dk" target="_blank" rel="noopener noreferrer" className="inline-block mb-4">
              <img
                src="https://marginal.dk/wp-content/uploads/2023/09/Marginal-Logo-Nyt-2024.svg"
                alt="Marginal"
                style={{ height: "32px", filter: "brightness(0) invert(1)" }}
              />
            </a>
            <p className="text-sm leading-relaxed" style={{ color: "rgba(181,196,181,0.65)" }}>
              Vi hjælper virksomheder med at blive synlige i fremtidens søgning — fra klassisk SEO til Generative Engine Optimization.
            </p>
          </div>

          {/* Links */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "rgba(181,196,181,0.45)" }}>Links</p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(181,196,181,0.75)" }}>
              <li><a href="https://marginal.dk/ydelser" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Ydelser</a></li>
              <li><a href="https://marginal.dk/kontakt" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Kontakt</a></li>
              <li><a href="https://marginal.dk/cookie-og-privatlivspolitik/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Privatlivspolitik</a></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "rgba(181,196,181,0.45)" }}>Kontakt</p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(181,196,181,0.75)" }}>
              <li>Vestergade 63, 5000 Odense C</li>
              <li><a href="tel:+4531205040" className="hover:text-white transition-colors">(+45) 31 20 50 40</a></li>
              <li><a href="mailto:info@marginal.dk" className="hover:text-white transition-colors">info@marginal.dk</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <p className="text-xs" style={{ color: "rgba(181,196,181,0.4)" }}>CVR 17885170</p>
          <p className="text-xs" style={{ color: "rgba(181,196,181,0.4)" }}>
            &copy; Alle rettigheder forbeholdes – marginal.dk
          </p>
          <a
            href="https://marginal.dk/cookie-og-privatlivspolitik/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs hover:text-white transition-colors"
            style={{ color: "rgba(181,196,181,0.4)" }}
          >
            Privatlivspolitik
          </a>
        </div>
      </div>
    </footer>
  );
}

// ─── Marginal brand colors ────────────────────────────────────────────────────
const CORAL = "#ff8f65";
const GREEN_DARK = "#4d5d4d";
const GREEN_CARD = "#556655";
const GREEN_MUTED = "#b5c4b5";

function ScoreDonut({ score, animated }: { score: number; animated: boolean }) {
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    if (!animated) return;
    let start = 0;
    const duration = 1200;
    const step = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * score));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [score, animated]);

  const color = score <= 40 ? "#ef4444" : score <= 70 ? "#f59e0b" : "#22c55e";
  const label = score <= 40 ? "Kritisk" : score <= 70 ? "Middel" : "God";
  const data = [{ value: displayScore }, { value: 100 - displayScore }];

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative w-52 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={72} outerRadius={96} startAngle={90} endAngle={-270} dataKey="value" strokeWidth={0}>
              <Cell fill={color} />
              <Cell fill="#e5e7eb" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-4xl font-black" style={{ color, fontFamily: "'DM Sans', sans-serif" }}>{displayScore}%</span>
          <span className="text-sm font-semibold mt-1" style={{ color, fontFamily: "'DM Sans', sans-serif" }}>{label}</span>
        </div>
      </div>
    </div>
  );
}

function CheckItem({ check, index }: { check: CheckResult; index: number }) {
  const [open, setOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  return (
    <div
      className={`animate-fade-in-up rounded-xl border transition-all duration-200 stagger-${Math.min(index + 1, 9)} ${check.passed ? "border-green-200 bg-green-50/40" : "border-red-200 bg-red-50/40"}`}
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 ${!check.passed ? "cursor-pointer hover:bg-red-50/70 rounded-xl" : ""}`}
        onClick={() => !check.passed && setOpen((o) => !o)}
      >
        {check.passed
          ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
          : <XCircle className="w-5 h-5 text-red-500 shrink-0" />}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate" style={{ color: "#141414", fontFamily: "'DM Sans', sans-serif" }}>{check.title}</p>
          <p className="text-xs text-gray-400 mt-0.5">{check.category}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${check.passed ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
            {check.passed ? "Bestået" : "Ikke bestået"}
          </span>
          {!check.passed && (open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />)}
        </div>
      </div>
      {!check.passed && open && (
        <div className="px-4 pb-3 pt-0">
          {check.explanation && (
            <p className="text-sm text-gray-600 leading-relaxed border-t border-red-100 pt-3">{check.explanation}</p>
          )}
          {check.details && (
            <div className="mt-2">
              <button
                onClick={(e) => { e.stopPropagation(); setShowDetails((s) => !s); }}
                className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors"
                style={{ color: "#4d5d4d", borderColor: "#b5c4b5", backgroundColor: showDetails ? "#f0f4f0" : "transparent" }}
              >
                <span style={{ fontSize: "10px" }}>⚙️</span>
                {showDetails ? "Skjul teknisk info" : "Vis teknisk info"}
              </button>
              {showDetails && (
                <div className="mt-2 p-3 rounded-lg text-xs font-mono leading-relaxed break-words" style={{ backgroundColor: "#f8f9fa", color: "#4d5d4d", border: "1px solid #e2e8f0" }}>
                  {check.details}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {check.passed && check.details && (
        <div className="px-4 pb-3 pt-0">
          <button
            onClick={() => setShowDetails((s) => !s)}
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border transition-colors"
            style={{ color: "#4d5d4d", borderColor: "#b5c4b5", backgroundColor: showDetails ? "#f0f4f0" : "transparent" }}
          >
            <span style={{ fontSize: "10px" }}>⚙️</span>
            {showDetails ? "Skjul teknisk info" : "Vis teknisk info"}
          </button>
          {showDetails && (
            <div className="mt-2 p-3 rounded-lg text-xs font-mono leading-relaxed break-words" style={{ backgroundColor: "#f8f9fa", color: "#4d5d4d", border: "1px solid #e2e8f0" }}>
              {check.details}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CostOfInaction({ checks }: { checks: CheckResult[] }) {
  const failed = checks.filter((c) => !c.passed);
  if (failed.length === 0) return null;
  const consequences: Record<string, string> = {
    "schema-organization": "Når AI-søgemaskiner ikke kan identificere din virksomhed, vises dine konkurrenter i stedet for dig — selv når kunder søger specifikt efter det, du tilbyder.",
    "schema-content": "Uden indholdsmarkering kan AI ikke forstå, hvad dine sider handler om, og dit indhold bliver overset til fordel for konkurrenter med korrekt opmærket indhold.",
    "heading-hierarchy": "Ustruktureret indhold rangerer lavere i AI-søgeresultater, fordi AI-systemer ikke kan identificere, hvad der er vigtigst på din side.",
    "semantic-html": "Manglende semantisk struktur gør det sværere for AI at uddrage og præsentere dit indhold som svar på brugernes spørgsmål.",
    "structured-content": "Indhold uden lister og tabeller er sværere for AI at citere direkte, hvilket reducerer din synlighed i AI-genererede svar.",
    "rich-resources": "Vi fandt PDF-filer på din hjemmeside. AI-søgemaskiner som Google AI Overviews, Perplexity og ChatGPT kan ikke læse indholdet i PDF-filer — det betyder at værdifuld viden om din virksomhed er usynlig for AI, og du går glip af de brugere AI'en ellers ville have henvist til dig.",
    "geo-writing-style": "Teksten er skrevet til traditionel SEO — ikke til AI. AI-søgemaskiner citerer primært sider, der giver direkte svar, bruger specifikke navne og er struktureret i korte afsnit eller lister. Sider skrevet til GEO citeres markant oftere.",
    "eeat-author": "Anonymt indhold bliver konsekvent nedprioriteret af AI-søgemaskiner, der foretrækker indhold fra verificerbare eksperter med dokumenteret erfaring.",
    "eeat-citations": "AI-systemer som Perplexity og Google prioriterer aktivt indhold, der er understøttet af links til eksterne, autoritative kilder. Sider med troværdige kildehenvisninger citeres hyppigere — og du går glip af den fordel, dine konkurrenter med kildehenvisninger allerede har.",
    "eeat-trust": "Manglende tillidssignaler sender et negativt signal til AI-søgemaskiner, der vurderer din side som mindre pålidelig end konkurrenter med tydelig transparens.",
  };
  return (
    <div className="mt-10 animate-fade-in-up">
      <div className="rounded-2xl p-6 md:p-8" style={{ backgroundColor: "#f5f0eb", border: "1px solid #e8ddd4" }}>
        <h3 className="text-xl font-semibold mb-2" style={{ color: "#141414", fontFamily: "'Playfair Display', serif" }}>Hvad du potentielt går glip af</h3>
        <p className="text-gray-500 mb-6 text-sm leading-relaxed">Baseret på din scanning er her de konkrete konsekvenser af de checks, du ikke bestod — og hvad det betyder for din synlighed i AI-søgemaskiner som Google, Perplexity og ChatGPT.</p>
        <div className="space-y-4">
          {failed.map((check) => (
            <div key={check.id} className="flex gap-3">
              <div className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: CORAL }} />
              <div>
                <p className="font-semibold text-sm" style={{ color: "#141414", fontFamily: "'DM Sans', sans-serif" }}>{check.title}</p>
                <p className="text-gray-500 text-sm mt-1 leading-relaxed">{consequences[check.id] || check.explanation}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Newsletter soft-conversion ─────────────────────────────────────────────
function NewsletterBar({ websiteUrl, auditResult }: { websiteUrl: string; auditResult: AuditResult }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const subscribe = trpc.geo.subscribeNewsletter.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      toast.success("Rapporten er sendt til din indbakke — tak!");
      trackNewsletterSubmit({ url: websiteUrl, score: auditResult.score });
    },
    onError: () => {
      toast.error("Noget gik galt. Prøv igen.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    subscribe.mutate({ email, name: name.trim() || undefined, websiteUrl, auditResult });
  };

  if (submitted) {
    return (
      <div className="rounded-xl px-5 py-4 flex items-center gap-3 animate-fade-in" style={{ backgroundColor: GREEN_DARK, border: `1px solid ${GREEN_CARD}` }}>
        <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: GREEN_MUTED }} />
        <p className="text-sm font-medium" style={{ color: GREEN_MUTED }}>Rapporten er sendt til din indbakke. Du modtager fremover vores nyheder direkte i din indbakke.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl px-5 py-4 animate-fade-in-up" style={{ backgroundColor: GREEN_DARK }}>
      <div className="flex items-center gap-2 mb-3">
        <Mail className="w-4 h-4 shrink-0" style={{ color: GREEN_MUTED }} />
        <p className="text-sm font-semibold" style={{ color: GREEN_MUTED, fontFamily: "'DM Sans', sans-serif" }}>Få tilsendt rapporten og tilmeld dig vores nyhedsbrev</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {/* Row 1: name + email side by side */}
        <div className="flex gap-2">
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dit navn (valgfrit)"
            className="h-9 text-sm flex-1 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus-visible:ring-white/30"
          />
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="din@virksomhed.dk"
            required
            className="h-9 text-sm flex-1 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus-visible:ring-white/30"
          />
        </div>
        {/* Row 2: submit button full width */}
        <Button
          type="submit"
          disabled={subscribe.isPending}
          className="w-full h-9 px-4 text-sm font-medium disabled:opacity-60"
          style={{ backgroundColor: CORAL, color: "white" }}
        >
          {subscribe.isPending ? "Sender..." : "Send rapport"}
        </Button>
        <p className="text-xs" style={{ color: GREEN_MUTED + "99" }}>Ingen spam. Afmeld når som helst.</p>
      </form>
    </div>
  );
}

// ─── Lead form — two-column layout ──────────────────────────────────────────
function LeadForm({ websiteUrl, auditResult, onSuccess }: { websiteUrl: string; auditResult: AuditResult; onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [wantsNewsletter, setWantsNewsletter] = useState(false);
  const submitLead = trpc.geo.submitLead.useMutation({
    onSuccess: () => {
      trackLeadSubmit({ url: websiteUrl, score: auditResult.score, position: company });
      onSuccess();
    },
    onError: (err) => {
      const msg = err.message?.includes("Scanning fejlede") ? err.message : "Der opstod en fejl. Prøv venligst igen.";
      toast.error(msg);
    },
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !email.trim() || !phone.trim()) { toast.error("Udfyld venligst alle felter."); return; }
    submitLead.mutate({ name, company, email, phone, subscribeNewsletter: wantsNewsletter, websiteUrl, auditResult });
  };

  const failedCount = auditResult.checks.filter((c) => !c.passed).length;

  return (
    <div className="mt-10 animate-fade-in-up">
      <div className="rounded-2xl overflow-hidden shadow-sm" style={{ border: "1px solid #e8e8e8" }}>
        <div className="grid grid-cols-1 lg:grid-cols-2">
          {/* Left: Value proposition — dark green Marginal style */}
          <div className="p-8 flex flex-col justify-between" style={{ backgroundColor: GREEN_DARK }}>
            <div>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-6" style={{ backgroundColor: "rgba(255,255,255,0.1)" }}>
                <TrendingUp className="w-5 h-5" style={{ color: GREEN_MUTED }} />
              </div>
              <h3 className="text-lg font-semibold mb-3 leading-tight whitespace-nowrap" style={{ color: "white", fontFamily: "'Playfair Display', serif" }}>
                Lad os hjælpe dig med at rette de {failedCount} {failedCount === 1 ? "fejl" : "fejl"}
              </h3>
              <p className="text-sm leading-relaxed mb-8" style={{ color: GREEN_MUTED }}>
                Vores GEO-specialister gennemgår dine resultater og giver dig en konkret handlingsplan — uden forpligtelse.
              </p>
              <div className="space-y-4">
                {[
                  "Personlig gennemgang af dine resultater",
                  "Konkrete anbefalinger tilpasset din branche",
                  "Svar inden for 1 arbejdsdag",
                  "Ingen salgspres — kun reel rådgivning",
                ].map((text, i) => (
                  <div key={i} className="flex items-start gap-3 text-sm" style={{ color: GREEN_MUTED }}>
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: CORAL }} />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Form — white */}
          <div className="p-8 bg-white">
            <div className="mb-6">
              <h4 className="text-lg font-semibold" style={{ color: "#141414", fontFamily: "'Playfair Display', serif" }}>Book en uforpligtende konsultation</h4>
              <p className="text-gray-400 text-sm mt-1">Udfyld formularen, så kontakter vi dig inden for 1 arbejdsdag.</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="lead-name" className="text-sm font-medium text-gray-600 mb-1.5 block">Navn</Label>
                <Input id="lead-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dit fulde navn" className="h-11 rounded-xl" required />
              </div>
              <div>
                <Label htmlFor="lead-company" className="text-sm font-medium text-gray-600 mb-1.5 block">Virksomhed</Label>
                <Input id="lead-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Virksomhedens navn" className="h-11 rounded-xl" required />
              </div>
              <div>
                <Label htmlFor="lead-email" className="text-sm font-medium text-gray-600 mb-1.5 block">Email</Label>
                <Input id="lead-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="din@virksomhed.dk" className="h-11 rounded-xl" required />
              </div>
              <div>
                <Label htmlFor="lead-phone" className="text-sm font-medium text-gray-600 mb-1.5 block">Telefonnummer</Label>
                <Input id="lead-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+45 XX XX XX XX" className="h-11 rounded-xl" required />
              </div>
              <div className="flex items-start gap-3 pt-1">
                <input
                  id="lead-newsletter"
                  type="checkbox"
                  checked={wantsNewsletter}
                  onChange={(e) => setWantsNewsletter(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-[#ff8f65] cursor-pointer"
                />
                <Label htmlFor="lead-newsletter" className="text-sm text-gray-500 cursor-pointer leading-relaxed">
                  Ja tak, tilmeld mig nyhedsbrevet og hold mig opdateret om GEO og AI-søgning
                </Label>
              </div>
              <Button
                type="submit"
                disabled={submitLead.isPending}
                className="w-full min-h-12 h-auto py-3 text-base font-semibold text-white rounded-full transition-all duration-150 active:scale-[0.98] mt-2 whitespace-normal text-center leading-snug"
                style={{ backgroundColor: CORAL }}
              >
                {submitLead.isPending
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sender...</>
                  : <><ArrowRight className="w-4 h-4 mr-2" /> Få en uforpligtende GEO-konsultation</>
                }
              </Button>
              <p className="text-xs text-gray-400 text-center">Vi kontakter dig inden for 1 arbejdsdag. Ingen spam.</p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [url, setUrl] = useState("");
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [percentile, setPercentile] = useState<number>(50);
  const [scannedUrls, setScannedUrls] = useState<string[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [tipKey, setTipKey] = useState(0);
  const [chartAnimated, setChartAnimated] = useState(false);
  const scanStartTime = useRef<number>(0);

  const { data: scanCountData } = trpc.geo.scanCount.useQuery(undefined, { refetchInterval: 30000 });
  const scanCount = scanCountData?.count ?? 0;

  // Team session — if logged in, skip the artificial delay
  const { data: teamData } = trpc.team.me.useQuery();
  const isTeamMember = teamData?.isLoggedIn === true;

  const runScan = trpc.geo.runScan.useMutation({
    onSuccess: (data) => {
      const elapsed = Date.now() - scanStartTime.current;
      const remaining = isTeamMember ? 0 : Math.max(0, MIN_SCAN_DURATION - elapsed);
      setTimeout(() => {
        setAuditResult(data.auditResult);
        setPercentile(data.percentile);
        setScannedUrls(data.scannedUrls ?? []);
        setScreen("results");
        setTimeout(() => setChartAnimated(true), 300);
        trackScanComplete({
          url: url.trim(),
          score: data.auditResult.score,
          pagesScanned: data.auditResult.pagesScanned,
          passedChecks: data.auditResult.checks.filter((c: { passed: boolean }) => c.passed).length,
          totalChecks: data.auditResult.checks.length,
        });
      }, remaining);
    },
    onError: (err) => {
      const elapsed = Date.now() - scanStartTime.current;
      const remaining = isTeamMember ? 0 : Math.max(0, MIN_SCAN_DURATION - elapsed);
      setTimeout(() => {
        const msg = err.message?.includes("Scanning fejlede")
          ? err.message.replace("Scanning fejlede: ", "")
          : "Vi kunne desværre ikke scanne denne hjemmeside. Kontrollér at URL'en er korrekt og prøv igen.";
        setScanError(msg);
        setScreen("landing");
      }, remaining);
    },
  });

  useEffect(() => {
    if (screen !== "scanning") return;
    setStageIndex(0);
    const interval = setInterval(() => {
      setStageIndex((i) => { if (i < SCAN_STAGES.length - 2) return i + 1; clearInterval(interval); return i; });
    }, MIN_SCAN_DURATION / (SCAN_STAGES.length - 1));
    return () => clearInterval(interval);
  }, [screen]);

  useEffect(() => {
    if (screen !== "scanning") return;
    setTipIndex(0); setTipKey(0);
    const interval = setInterval(() => { setTipIndex((i) => (i + 1) % MARKETING_TIPS.length); setTipKey((k) => k + 1); }, 5000);
    return () => clearInterval(interval);
  }, [screen]);

  const handleStartScan = useCallback(() => {
    if (!url.trim()) { toast.error("Indtast venligst en URL."); return; }
    setScanError(null);
    scanStartTime.current = Date.now();
    setScreen("scanning");
    trackScanStart(url.trim());
    const tracking = getTrackingParams();
    runScan.mutate({
      url: url.trim(),
      utmSource: tracking.utmSource,
      utmMedium: tracking.utmMedium,
      utmCampaign: tracking.utmCampaign,
      referrer: tracking.referrer,
    });
  }, [url, runScan]);

  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === "Enter") handleStartScan(); };
  const handleNewScan = () => { setUrl(""); setAuditResult(null); setScannedUrls([]); setChartAnimated(false); setScanError(null); setScreen("landing"); };

  // ─── Landing screen ─────────────────────────────────────────────────────────
  if (screen === "landing") {
    return (
      <div className="min-h-screen" style={{ backgroundColor: "#f8f8f8" }}>
        {/* Nav — white, clean, Marginal style */}
        <nav className="sticky top-0 z-10 bg-white border-b" style={{ borderColor: "#e8e8e8" }}>
          <div className="container flex items-center justify-between h-16">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: CORAL }}>
                <Zap className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold" style={{ color: "#141414", fontFamily: "'DM Sans', sans-serif", fontSize: "15px" }}>GEO Audit</span>
            </div>
            <div className="flex items-center gap-4">
              {scanCount > 0 && (
                <div className="text-sm hidden sm:block" style={{ color: "#888" }}>
                  <span className="font-semibold" style={{ color: "#141414" }}>{scanCount.toLocaleString("da-DK")}</span> hjemmesider testet
                </div>
              )}
              {isTeamMember ? (
                <a
                  href="/team"
                  className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                  style={{ backgroundColor: "#f5f0eb", color: CORAL }}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard
                </a>
              ) : (
                <a
                  href="/team/login"
                  className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                  style={{ backgroundColor: "#f5f0eb", color: CORAL }}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Team login
                </a>
              )}
            </div>
          </div>
        </nav>

        {/* Hero */}
        <section className="container pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 text-sm font-medium px-4 py-1.5 rounded-full mb-8 animate-fade-in" style={{ backgroundColor: "#fff3ee", color: CORAL }}>
            <Brain className="w-4 h-4" />
            Generative Engine Optimization
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl leading-tight mb-6 animate-fade-in-up" style={{ color: "#141414", fontFamily: "'Playfair Display', serif", fontWeight: 400 }}>
            Er din hjemmeside klar til<br />
            <span style={{ color: CORAL }}>AI-søgemaskiner?</span>
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed animate-fade-in-up stagger-1" style={{ color: "#666", fontFamily: "'DM Sans', sans-serif" }}>
            Scan din hjemmeside og få en øjeblikkelig vurdering af, om du er optimeret til Google AI Overviews, Perplexity og ChatGPT — de søgemaskiner der definerer fremtidens synlighed.
          </p>
          <div className="max-w-xl mx-auto animate-fade-in-up stagger-2">
            <div className="flex gap-2 p-2 bg-white rounded-2xl shadow-md" style={{ border: "1px solid #e8e8e8" }}>
              <div className="flex items-center pl-3 shrink-0" style={{ color: "#aaa" }}>
                <Globe className="w-5 h-5" />
              </div>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="f.eks. dinvirksomhed.dk"
                className="border-0 shadow-none focus-visible:ring-0 text-base h-11 bg-transparent"
                style={{ fontFamily: "'DM Sans', sans-serif" }}
              />
              <Button
                onClick={handleStartScan}
                className="h-11 px-6 text-white font-semibold shrink-0"
                style={{ backgroundColor: CORAL }}
              >
                Scan nu
              </Button>
            </div>
            {scanError && <p className="text-red-500 text-sm mt-3 animate-fade-in">{scanError}</p>}
            <p className="text-xs mt-3" style={{ color: "#aaa" }}>Ingen registrering · Resultater på under 30 sekunder</p>
          </div>
        </section>

        {/* Social proof bar */}
        <section className="border-y py-5 animate-fade-in-up stagger-3" style={{ backgroundColor: "white", borderColor: "#e8e8e8" }}>
          <div className="container">
            <div className="flex flex-wrap items-center justify-center gap-8 text-sm" style={{ color: "#888" }}>
              {[
                { icon: <Users className="w-4 h-4" style={{ color: CORAL }} />, text: `${scanCount > 0 ? scanCount.toLocaleString("da-DK") : "150+"}  scanninger udført` },
                { icon: <Shield className="w-4 h-4" style={{ color: CORAL }} />, text: "9 GEO-checks pr. scanning" },
                { icon: <Brain className="w-4 h-4" style={{ color: CORAL }} />, text: "AI-drevet E-E-A-T analyse" },
                { icon: <TrendingUp className="w-4 h-4" style={{ color: CORAL }} />, text: "Percentil-sammenligning med andre sider" },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature cards — dark green Marginal style */}
        <section className="py-16" style={{ backgroundColor: GREEN_DARK }}>
          <div className="container">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl mx-auto">
              {[
                { icon: <Shield className="w-5 h-5" style={{ color: CORAL }} />, title: "Strukturerede Data", desc: "Vi tjekker om din hjemmeside har den Schema-markering, som AI-søgemaskiner bruger til at forstå din virksomhed." },
                { icon: <Brain className="w-5 h-5" style={{ color: CORAL }} />, title: "E-E-A-T Signaler", desc: "AI-analyse af dine troværdighedssignaler — forfatter-attribution, kildehenvisninger og transparens." },
                { icon: <Zap className="w-5 h-5" style={{ color: CORAL }} />, title: "Semantisk Struktur", desc: "Kontrol af din HTML-struktur, overskriftshierarki og indholdsorganisering for optimal AI-læsbarhed." },
              ].map((card, i) => (
                <div key={i} className={`rounded-2xl p-6 animate-fade-in-up stagger-${i + 3}`} style={{ backgroundColor: GREEN_CARD }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: "rgba(255,255,255,0.08)" }}>
                    {card.icon}
                  </div>
                  <h3 className="font-semibold mb-2" style={{ color: GREEN_MUTED, fontFamily: "'Playfair Display', serif" }}>{card.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(181,196,181,0.75)" }}>{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <MarginalFooter />
      </div>
    );
  }

  // ─── Scanning screen ─────────────────────────────────────────────────────────
  if (screen === "scanning") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ backgroundColor: GREEN_DARK }}>
        <div className="max-w-lg w-full text-center">
          <div className="relative w-20 h-20 mx-auto mb-8">
            <div className="absolute inset-0 rounded-full border-4" style={{ borderColor: "rgba(255,143,101,0.2)" }} />
            <div className="absolute inset-0 rounded-full border-4 border-transparent animate-spin" style={{ borderTopColor: CORAL }} />
            <div className="absolute inset-2 rounded-full border-4 border-transparent animate-spin" style={{ borderTopColor: "rgba(255,143,101,0.4)", animationDuration: "1.5s", animationDirection: "reverse" }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <Zap className="w-6 h-6" style={{ color: CORAL }} />
            </div>
          </div>
          <h2 className="text-2xl font-semibold mb-2" style={{ color: "white", fontFamily: "'Playfair Display', serif" }}>Analyserer din hjemmeside</h2>
          <p className="text-sm mb-8" style={{ color: GREEN_MUTED }}>{url}</p>
          <div className="rounded-2xl p-6 mb-6 text-left" style={{ backgroundColor: "rgba(0,0,0,0.15)", border: `1px solid ${GREEN_CARD}` }}>
            <div className="space-y-2">
              {SCAN_STAGES.slice(0, stageIndex + 1).map((stage, i) => (
                <div key={i} className={`flex items-center gap-3 text-sm transition-all duration-300`} style={{ color: i === stageIndex ? CORAL : i < stageIndex ? GREEN_MUTED : "rgba(181,196,181,0.4)", fontWeight: i === stageIndex ? 500 : 400 }}>
                  {i < stageIndex
                    ? <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "#22c55e" }} />
                    : i === stageIndex
                    ? <Loader2 className="w-4 h-4 shrink-0 animate-spin" style={{ color: CORAL }} />
                    : <div className="w-4 h-4 rounded-full border shrink-0" style={{ borderColor: "rgba(181,196,181,0.3)" }} />}
                  {stage}
                </div>
              ))}
            </div>
          </div>
          <div className="w-full rounded-full h-1.5 mb-6" style={{ backgroundColor: GREEN_CARD }}>
            <div className="h-1.5 rounded-full transition-all duration-1000" style={{ width: `${((stageIndex + 1) / SCAN_STAGES.length) * 100}%`, backgroundColor: CORAL }} />
          </div>
          <div className="h-14 flex items-center justify-center">
            <p key={tipKey} className="animate-tip-fade text-sm leading-relaxed text-center" style={{ color: GREEN_MUTED }}>{MARKETING_TIPS[tipIndex]}</p>
          </div>
        </div>
      </div>
    );
  }

  // ─── Thank you screen ─────────────────────────────────────────────────────────
  if (screen === "thankyou") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center" style={{ backgroundColor: "#f8f8f8" }}>
        <div className="max-w-md animate-fade-in-up">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: "#f0fdf4" }}>
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-3xl mb-4" style={{ color: "#141414", fontFamily: "'Playfair Display', serif" }}>Tak for din henvendelse!</h2>
          <p className="text-lg leading-relaxed mb-4" style={{ color: "#666" }}>Vi har modtaget dine oplysninger og kontakter dig inden for 1 arbejdsdag med en personlig gennemgang af dine GEO-resultater.</p>
          <p className="text-sm mb-8" style={{ color: "#aaa" }}>Du har også modtaget en kopi af dine resultater på din email.</p>
          <Button onClick={handleNewScan} variant="outline" className="h-11 px-6 font-semibold">Test en anden hjemmeside</Button>
        </div>
      </div>
    );
  }

  // ─── Results screen ───────────────────────────────────────────────────────────
  if (screen === "results" && auditResult) {
    const passedCount = auditResult.checks.filter((c) => c.passed).length;
    const totalCount = auditResult.checks.length;
    const grouped: Record<string, CheckResult[]> = {};
    for (const check of auditResult.checks) {
      if (!grouped[check.category]) grouped[check.category] = [];
      grouped[check.category]!.push(check);
    }
    return (
      <>
      <div className="min-h-screen" style={{ backgroundColor: "#f8f8f8" }}>
        {/* Nav */}
        <nav className="sticky top-0 z-10 bg-white border-b" style={{ borderColor: "#e8e8e8" }}>
          <div className="container flex items-center justify-between h-16">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: CORAL }}>
                <Zap className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold" style={{ color: "#141414", fontFamily: "'DM Sans', sans-serif", fontSize: "15px" }}>GEO Audit</span>
            </div>
            <Button onClick={handleNewScan} variant="outline" size="sm" className="rounded-full text-sm">Ny scanning</Button>
          </div>
        </nav>

        <div className="container py-10 max-w-5xl">
          {/* Header */}
          <div className="mb-8 animate-fade-in-up">
            <p className="text-sm mb-1" style={{ color: "#aaa" }}>Resultater for</p>
            <h1 className="text-2xl" style={{ color: "#141414", fontFamily: "'Playfair Display', serif" }}>{auditResult.websiteTitle || url}</h1>
            <p className="text-sm mt-1" style={{ color: "#aaa" }}>
              {url} ·{" "}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      className="cursor-help underline decoration-dotted"
                      style={{ color: "#aaa" }}
                    >
                      {auditResult.pagesScanned} sider scannet
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs p-3">
                    <p className="text-xs font-semibold mb-1.5">Scannede sider:</p>
                    <ul className="space-y-1">
                      {scannedUrls.length > 0
                        ? scannedUrls.map((u) => (
                            <li key={u} className="text-xs break-all" style={{ color: "#ccc" }}>{u}</li>
                          ))
                        : <li className="text-xs" style={{ color: "#ccc" }}>Ingen URL-data tilgængelig</li>
                      }
                    </ul>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </p>
          </div>

          {/* Two-column grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Left column: donut card + newsletter */}
            <div className="flex flex-col gap-3">
              <div className="bg-white rounded-2xl p-8 shadow-sm animate-fade-in-up stagger-1 flex flex-col items-center text-center" style={{ border: "1px solid #e8e8e8" }}>
                <ScoreDonut score={auditResult.score} animated={chartAnimated} />
                <div className="mt-6 space-y-1">
                  <p className="text-sm" style={{ color: "#666" }}>
                    <span className="font-semibold" style={{ color: "#141414" }}>{passedCount}</span> ud af <span className="font-semibold" style={{ color: "#141414" }}>{totalCount}</span> checks bestået
                  </p>
                  <p className="text-sm" style={{ color: "#666" }}>
                    Din hjemmeside klarer sig bedre end <span className="font-bold" style={{ color: CORAL }}>{percentile}%</span> af alle testede sider
                  </p>
                </div>
                <div className="mt-6 w-full space-y-2 text-left">
                  {[
                    { label: "0–40%", desc: "Kritisk — stor risiko for at blive overset", color: "#ef4444" },
                    { label: "41–70%", desc: "Middel — plads til forbedring", color: "#f59e0b" },
                    { label: "71–100%", desc: "God — stærk GEO-parathed", color: "#22c55e" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-3 text-xs" style={{ color: "#888" }}>
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="font-medium w-16" style={{ color: "#555" }}>{item.label}</span>
                      <span>{item.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Newsletter — separate box below donut */}
              <NewsletterBar websiteUrl={url} auditResult={auditResult} />
            </div>

            {/* Right column: check list */}
            <div className="space-y-3">
              {Object.entries(grouped).map(([category, items]) => (
                <div key={category}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2 px-1" style={{ color: "#aaa" }}>{category}</p>
                  <div className="space-y-2">
                    {items.map((check, i) => <CheckItem key={check.id} check={check} index={i} />)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <CostOfInaction checks={auditResult.checks} />
          <LeadForm websiteUrl={url} auditResult={auditResult} onSuccess={() => setScreen("thankyou")} />
        </div>
      </div>
      <MarginalFooter />
      </>
    );
  }

  return null;
}
