import { useLocation, useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Zap } from "lucide-react";

const CORAL = "#E8694A";

// Re-use the AuditResult type shape from Home.tsx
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

function scoreColor(score: number) {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function ScoreRing({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88">
      <circle cx="44" cy="44" r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />
      <circle
        cx="44" cy="44" r={r} fill="none"
        stroke={scoreColor(score)} strokeWidth="6"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 44 44)"
      />
      <text x="44" y="50" textAnchor="middle" fontSize="18" fontWeight="700" fill={scoreColor(score)}>
        {score}
      </text>
    </svg>
  );
}

export default function TeamScanDetail() {
  const [match, params] = useRoute<{ id: string }>("/team/scan/:id");
  const [, navigate] = useLocation();
  const id = parseInt(params?.id ?? "0", 10);

  const { data, isLoading, error } = trpc.team.getScan.useQuery(
    { id },
    { enabled: id > 0 }
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#f5f4f0" }}>
        <Skeleton className="w-64 h-8" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#f5f4f0" }}>
        <div className="text-center">
          <p className="text-gray-500 mb-4">Scan ikke fundet.</p>
          <Button variant="outline" onClick={() => navigate("/team")}>← Tilbage</Button>
        </div>
      </div>
    );
  }

  const auditResult = data.auditResults as unknown as AuditResult;
  const score = Math.round(Number(data.score));

  // Group checks by category
  const categories = auditResult.checks.reduce<Record<string, CheckResult[]>>((acc, c) => {
    if (!acc[c.category]) acc[c.category] = [];
    acc[c.category].push(c);
    return acc;
  }, {});

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#f5f4f0" }}>
      {/* Header */}
      <header className="border-b px-6 py-4 flex items-center gap-3" style={{ backgroundColor: "white", borderColor: "#e8e8e8" }}>
        <button
          onClick={() => navigate("/team")}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Tilbage
        </button>
        <span className="text-gray-300">|</span>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded flex items-center justify-center" style={{ backgroundColor: CORAL }}>
            <Zap className="w-3 h-3 text-white" />
          </div>
          <span className="font-semibold text-sm truncate max-w-[200px]" style={{ fontFamily: "'Playfair Display', serif" }}>
            {data.websiteTitle || data.websiteUrl}
          </span>
        </div>
      </header>

      <div className="container max-w-3xl py-8">
        {/* Score card */}
        <div className="flex items-center gap-6 mb-8 p-6 rounded-2xl shadow-sm" style={{ backgroundColor: "white" }}>
          <ScoreRing score={score} />
          <div>
            <p className="text-2xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
              {score}% GEO-score
            </p>
            <p className="text-sm text-gray-500 mt-1">{data.websiteUrl}</p>
            <p className="text-xs text-gray-400 mt-1">
              Scannet {new Date(data.createdAt).toLocaleString("da-DK", {
                day: "numeric", month: "long", year: "numeric",
                hour: "2-digit", minute: "2-digit",
              })}
            </p>
          </div>
        </div>

        {/* Checks by category */}
        {Object.entries(categories).map(([category, checks]) => (
          <div key={category} className="mb-6">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">{category}</h3>
            <div className="flex flex-col gap-2">
              {checks.map((check) => (
                <div
                  key={check.id}
                  className="p-4 rounded-xl shadow-sm"
                  style={{ backgroundColor: "white" }}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold text-white"
                      style={{ backgroundColor: check.passed ? "#22c55e" : "#ef4444" }}
                    >
                      {check.passed ? "✓" : "✗"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{check.title}</p>
                      {!check.passed && check.explanation && (
                        <p className="text-xs text-gray-500 mt-1">{check.explanation}</p>
                      )}
                      {check.details && (
                        <p className="text-xs text-gray-400 mt-1 italic">{check.details}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
