import { FormEvent, useEffect, useMemo, useState } from "react";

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

function trackingParameters() {
  const parameters = new URLSearchParams(window.location.search);
  return {
    utmSource: parameters.get("utm_source") || undefined,
    utmMedium: parameters.get("utm_medium") || undefined,
    utmCampaign: parameters.get("utm_campaign") || undefined,
    referrer: document.referrer || undefined,
  };
}

export function App() {
  const [url, setUrl] = useState("");
  const [scanCount, setScanCount] = useState<number | null>(null);
  const [scan, setScan] = useState<ScanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [leadLoading, setLeadLoading] = useState(false);

  useEffect(() => {
    fetch("/api/geo/count")
      .then(response => response.ok ? response.json() : Promise.reject())
      .then((data: { count: number }) => setScanCount(data.count))
      .catch(() => setScanCount(null));
  }, []);

  const failedChecks = useMemo(
    () => scan?.auditResult.checks.filter(check => !check.passed) ?? [],
    [scan],
  );

  async function submitScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setScan(null);
    setLoading(true);
    try {
      const response = await fetch("/api/geo/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, ...trackingParameters() }),
      });
      const data = await response.json() as ScanResponse & { error?: string };
      if (!response.ok) throw new Error(data.error || "Scanningen kunne ikke gennemføres.");
      setScan(data);
      setScanCount(count => typeof count === "number" ? count + 1 : count);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Scanningen kunne ikke gennemføres.");
    } finally {
      setLoading(false);
    }
  }

  async function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scan) return;
    setLeadLoading(true);
    const values = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/geo/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          company: values.get("company"),
          email: values.get("email"),
          phone: values.get("phone"),
          subscribeNewsletter: values.get("subscribeNewsletter") === "on",
          websiteUrl: url.startsWith("http") ? url : `https://${url}`,
          auditResult: scan.auditResult,
        }),
      });
      if (!response.ok) throw new Error("Kunne ikke sende dine oplysninger.");
      setLeadSubmitted(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Kunne ikke sende dine oplysninger.");
    } finally {
      setLeadLoading(false);
    }
  }

  return (
    <main>
      <header className="hero">
        <div className="preview-badge">Parallel Vercel preview · Manus-systemet er fortsat aktivt</div>
        <p className="eyebrow">MARGINAL · GEO-ANALYSE</p>
        <h1>Se hvor godt AI-søgemaskiner forstår din hjemmeside.</h1>
        <p className="hero-copy">Få en konkret GEO-score og se, hvad der skal forbedres for at gøre dit indhold mere synligt i AI-drevne søgninger.</p>
        <form className="scan-form" onSubmit={submitScan}>
          <label htmlFor="website">Din hjemmeside</label>
          <div className="scan-input-row">
            <input id="website" value={url} onChange={event => setUrl(event.target.value)} placeholder="dinvirksomhed.dk" required />
            <button type="submit" disabled={loading}>{loading ? "Scanner…" : "Start gratis GEO-tjek"}</button>
          </div>
          <p className="form-note">Den parallelle version bruges kun til validering, indtil den er godkendt.</p>
        </form>
        {scanCount !== null && <p className="counter">{scanCount.toLocaleString("da-DK")} analyser er gennemført.</p>}
      </header>

      {error && <section className="message error"><strong>Der opstod en fejl.</strong> {error}</section>}

      {scan && <section className="results" aria-live="polite">
        <div className="result-overview">
          <div>
            <p className="eyebrow">DIT RESULTAT</p>
            <h2>{scan.auditResult.websiteTitle || url}</h2>
            <p>Analysen dækker {scan.auditResult.pagesScanned} side og placerer sitet over {scan.percentile}% af tidligere analyser.</p>
          </div>
          <div className="score" aria-label={`GEO-score ${scan.auditResult.score} ud af 100`}>
            <strong>{scan.auditResult.score}</strong><span>/100</span>
            <small>GEO-score</small>
          </div>
        </div>

        <div className="check-grid">
          {scan.auditResult.checks.map(check => (
            <article className={`check ${check.passed ? "passed" : "failed"}`} key={check.id}>
              <span>{check.passed ? "Godkendt" : "Prioritet"}</span>
              <h3>{check.title}</h3>
              <p>{check.details || check.explanation}</p>
            </article>
          ))}
        </div>

        {!leadSubmitted ? (
          <section className="lead-card">
            <div>
              <p className="eyebrow">NÆSTE SKRIDT</p>
              <h2>Få hjælp til dine vigtigste GEO-forbedringer.</h2>
              <p>{failedChecks.length} områder kræver opmærksomhed i denne analyse. Send dine oplysninger, så teamet kan følge op.</p>
            </div>
            <form onSubmit={submitLead} className="lead-form">
              <input name="name" placeholder="Navn" required />
              <input name="company" placeholder="Virksomhed" required />
              <input name="email" type="email" placeholder="E-mail" required />
              <input name="phone" placeholder="Telefonnummer" required />
              <label className="checkbox"><input name="subscribeNewsletter" type="checkbox" /> Jeg vil også modtage GEO-nyheder.</label>
              <button type="submit" disabled={leadLoading}>{leadLoading ? "Sender…" : "Bed om GEO-konsultation"}</button>
            </form>
          </section>
        ) : <section className="message success"><strong>Tak.</strong> Dine oplysninger er modtaget.</section>}
      </section>}

      <footer>GEO tjek · Parallelt migrationsmiljø</footer>
    </main>
  );
}
