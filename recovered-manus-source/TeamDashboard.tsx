import { useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LogOut, Zap, ExternalLink, Clock, BarChart2, Users, ChevronRight, ArrowLeft, Globe, CalendarDays, X,
} from "lucide-react";

const CORAL = "#E8694A";
const DARK_GREEN = "#2d3b2d";

function scoreColor(score: number) {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function ScoreRing({ score }: { score: number }) {
  const r = 20;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <svg width="52" height="52" viewBox="0 0 52 52">
      <circle cx="26" cy="26" r={r} fill="none" stroke="#e5e7eb" strokeWidth="4" />
      <circle
        cx="26" cy="26" r={r} fill="none"
        stroke={scoreColor(score)} strokeWidth="4"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 26 26)"
      />
      <text x="26" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill={scoreColor(score)}>
        {score}
      </text>
    </svg>
  );
}

export default function TeamDashboard() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const teamMe = trpc.team.me.useQuery();
  const logout = trpc.team.logout.useMutation({
    onSuccess: () => { window.location.href = "/team/login"; },
  });

  const scans = trpc.team.listScans.useQuery(undefined, {
    enabled: teamMe.data?.isLoggedIn === true,
  });

  const leads = trpc.geo.listLeads.useQuery(undefined, {
    enabled: teamMe.data?.isLoggedIn === true,
  });

  const [allScansPage, setAllScansPage] = useState(1);
  const [utmFilter, setUtmFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");

  // Fetch distinct campaign names for the dropdown
  const campaigns = trpc.team.listCampaigns.useQuery(undefined, {
    enabled: teamMe.data?.isLoggedIn === true,
  });

  const allScans = trpc.team.listAllScans.useQuery(
    {
      page: allScansPage,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      channel: utmFilter !== "all" ? utmFilter : undefined,
      campaign: campaignFilter !== "all" ? campaignFilter : undefined,
    },
    { enabled: teamMe.data?.isLoggedIn === true }
  );

  // Redirect if not logged in
  useEffect(() => {
    if (teamMe.isSuccess && !teamMe.data.isLoggedIn) {
      window.location.href = "/team/login";
    }
  }, [teamMe.isSuccess, teamMe.data?.isLoggedIn]);

  if (teamMe.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#f5f4f0" }}>
        <Skeleton className="w-64 h-8" />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#f5f4f0" }}>
      {/* Header */}
      <header className="border-b px-6 py-4 flex items-center justify-between" style={{ backgroundColor: "white", borderColor: "#e8e8e8" }}>
        <div className="flex items-center gap-3">
          <a href="/" className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Forsiden</span>
          </a>
          <span className="text-gray-300">|</span>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded flex items-center justify-center" style={{ backgroundColor: CORAL }}>
              <Zap className="w-3 h-3 text-white" />
            </div>
            <span className="font-semibold text-sm" style={{ fontFamily: "'Playfair Display', serif" }}>
              Team Dashboard
            </span>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="text-sm gap-2"
        >
          <LogOut className="w-3.5 h-3.5" />
          Log ud
        </Button>
      </header>

      <div className="container max-w-5xl py-8">
        <Tabs defaultValue="scans">
          <TabsList className="mb-6">
            <TabsTrigger value="scans" className="gap-2">
              <BarChart2 className="w-4 h-4" />
              Mine scans
            </TabsTrigger>
            <TabsTrigger value="all-scans" className="gap-2">
              <Globe className="w-4 h-4" />
              Alle scans
            </TabsTrigger>
            <TabsTrigger value="leads" className="gap-2">
              <Users className="w-4 h-4" />
              Leads
            </TabsTrigger>
          </TabsList>

          {/* ── Scan History ── */}
          <TabsContent value="scans">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold" style={{ fontFamily: "'Playfair Display', serif" }}>
                Scan-historik
              </h2>
              <Button
                size="sm"
                className="text-white gap-2"
                style={{ backgroundColor: CORAL }}
                onClick={() => navigate("/")}
              >
                <Zap className="w-3.5 h-3.5" />
                Ny scanning
              </Button>
            </div>

            {scans.isLoading && (
              <div className="flex flex-col gap-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
              </div>
            )}

            {scans.isSuccess && scans.data.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-12 text-center text-gray-400">
                  <BarChart2 className="w-8 h-8 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Ingen scans endnu. Kør din første scanning fra forsiden.</p>
                </CardContent>
              </Card>
            )}

            {scans.isSuccess && scans.data.length > 0 && (
              <div className="flex flex-col gap-3">
                {scans.data.map((scan) => (
                  <Card
                    key={scan.id}
                    className="border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => navigate(`/team/scan/${scan.id}`)}
                  >
                    <CardContent className="py-4 px-5 flex items-center gap-4">
                      <ScoreRing score={Math.round(Number(scan.score))} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{scan.websiteTitle || scan.websiteUrl}</p>
                        <p className="text-xs text-gray-400 truncate">{scan.websiteUrl}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Clock className="w-3 h-3 text-gray-300" />
                          <span className="text-xs text-gray-400">
                            {new Date(scan.createdAt).toLocaleString("da-DK", {
                              day: "numeric", month: "short", year: "numeric",
                              hour: "2-digit", minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── All Scans ── */}
          <TabsContent value="all-scans">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold" style={{ fontFamily: "'Playfair Display', serif" }}>
                Alle scans
              </h2>
              <span className="text-sm text-gray-400">
                {allScans.data ? `${allScans.data.total} scans i alt` : ""}
              </span>
            </div>

            {/* Filter row */}
            <div className="flex flex-col gap-3 mb-4">
              {/* Date range row */}
              <div className="flex flex-wrap items-center gap-2">
                <CalendarDays className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex items-center gap-1.5">
                  <label className="text-xs text-gray-500 shrink-0">Fra</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => { setDateFrom(e.target.value); setAllScansPage(1); }}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none focus:border-gray-400 transition-colors"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="text-xs text-gray-500 shrink-0">Til</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => { setDateTo(e.target.value); setAllScansPage(1); }}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none focus:border-gray-400 transition-colors"
                  />
                </div>
                {(dateFrom || dateTo) && (
                  <button
                    onClick={() => { setDateFrom(""); setDateTo(""); setAllScansPage(1); }}
                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-3 h-3" />
                    Nulstil dato
                  </button>
                )}
                {/* Quick presets */}
                {[
                  { label: "7 dage", days: 7 },
                  { label: "30 dage", days: 30 },
                  { label: "90 dage", days: 90 },
                ].map(({ label, days }) => {
                  const from = new Date();
                  from.setDate(from.getDate() - days);
                  const fromStr = from.toISOString().slice(0, 10);
                  const todayStr = new Date().toISOString().slice(0, 10);
                  const isActive = dateFrom === fromStr && dateTo === todayStr;
                  return (
                    <button
                      key={label}
                      onClick={() => { setDateFrom(fromStr); setDateTo(todayStr); setAllScansPage(1); }}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        isActive ? "text-white border-transparent" : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
                      }`}
                      style={isActive ? { backgroundColor: CORAL, borderColor: CORAL } : {}}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {/* Channel filter row */}
              <div className="flex flex-wrap gap-1">
              {["all", "activecampaign", "facebook", "google", "instagram", "organic", "unknown"].map((u) => (
                <button
                  key={u}
                  onClick={() => { setUtmFilter(u); setAllScansPage(1); }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    utmFilter === u
                      ? "text-white border-transparent"
                      : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
                  }`}
                  style={utmFilter === u ? { backgroundColor: DARK_GREEN, borderColor: DARK_GREEN } : {}}
                >
                  {u === "all" ? "Alle kanaler" : u === "activecampaign" ? "ActiveCampaign" : u === "facebook" ? "Facebook" : u === "google" ? "Google" : u === "instagram" ? "Instagram" : u === "organic" ? "Organisk" : "Ukendt"}
                </button>
              ))}
              </div>
              {/* Campaign dropdown — only shown when campaigns exist */}
              {campaigns.data && campaigns.data.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-500 shrink-0">Kampagne</label>
                  <div className="relative">
                    <select
                      value={campaignFilter}
                      onChange={(e) => { setCampaignFilter(e.target.value); setAllScansPage(1); }}
                      className="text-xs border border-gray-200 rounded-lg pl-3 pr-7 py-1.5 bg-white text-gray-700 focus:outline-none focus:border-gray-400 transition-colors appearance-none cursor-pointer"
                      style={campaignFilter !== "all" ? { borderColor: DARK_GREEN, color: DARK_GREEN, fontWeight: 500 } : {}}
                    >
                      <option value="all">Alle kampagner</option>
                      {campaigns.data.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">▾</span>
                  </div>
                  {campaignFilter !== "all" && (
                    <button
                      onClick={() => { setCampaignFilter("all"); setAllScansPage(1); }}
                      className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {allScans.isLoading && (
              <div className="flex flex-col gap-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
              </div>
            )}

            {allScans.isSuccess && allScans.data.rows.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-12 text-center text-gray-400">
                  <Globe className="w-8 h-8 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Ingen scans i databasen endnu.</p>
                </CardContent>
              </Card>
            )}

            {allScans.isSuccess && allScans.data.rows.length > 0 && (() => {
              type ScanRow = { id: number; websiteUrl: string | null; websiteTitle: string | null; score: string; createdAt: Date; source: string; utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; referrer: string | null; channel: string; };
              return (
                <div className={`overflow-x-auto rounded-xl shadow-sm transition-opacity ${allScans.isFetching ? "opacity-60" : "opacity-100"}`}>
                  <table className="w-full text-sm bg-white">
                    <thead>
                      <tr className="border-b" style={{ borderColor: "#f0f0f0" }}>
                        <th className="text-left px-4 py-3 font-medium text-gray-500">Hjemmeside</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-500">Score</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Kanal</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Kampagne</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-500 hidden lg:table-cell">Dato</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allScans.data!.rows.map((scan: ScanRow) => {
                        const ch = scan.channel;
                        const channelLabel = ch === "instagram" ? "Instagram" : ch === "activecampaign" ? "ActiveCampaign" : ch === "facebook" ? "Facebook" : ch === "google" ? "Google" : ch === "organic" ? "Organisk" : "Ukendt";
                        const channelColor = ch === "instagram" ? "#E1306C" : ch === "activecampaign" ? "#356AE6" : ch === "facebook" ? "#1877F2" : ch === "google" ? "#4285F4" : ch === "organic" ? "#22c55e" : "#9ca3af";
                        const tooltip = [scan.utmSource && `utm_source: ${scan.utmSource}`, scan.utmMedium && `utm_medium: ${scan.utmMedium}`, scan.utmCampaign && `utm_campaign: ${scan.utmCampaign}`, scan.referrer && `referrer: ${scan.referrer}`].filter(Boolean).join(" · ") || undefined;
                        return (
                          <tr
                            key={scan.id}
                            className="border-b last:border-0 hover:bg-gray-50 transition-colors cursor-pointer"
                            style={{ borderColor: "#f5f5f5" }}
                            onClick={() => scan.source === 'team' ? navigate(`/team/scan/${scan.id}`) : undefined}
                            title={tooltip}
                          >
                            <td className="px-4 py-3">
                              <span className="text-gray-700 truncate block max-w-[180px]">
                                {(scan.websiteUrl ?? "").replace(/^https?:\/\//, "")}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge className="text-white border-0 text-xs" style={{ backgroundColor: scoreColor(Math.round(Number(scan.score))) }}>
                                {Math.round(Number(scan.score))}%
                              </Badge>
                            </td>
                            <td className="px-4 py-3 hidden sm:table-cell">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-white" style={{ backgroundColor: channelColor }}>
                                {channelLabel}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs hidden md:table-cell">
                              {scan.utmCampaign || "—"}
                            </td>
                            <td className="px-4 py-3 text-gray-400 text-xs hidden lg:table-cell">
                              {new Date(scan.createdAt).toLocaleString("da-DK", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            {/* Pagination */}
            {allScans.isSuccess && allScans.data.total > 25 && (
              <div className="flex items-center justify-between mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={allScansPage === 1}
                  onClick={() => setAllScansPage(p => Math.max(1, p - 1))}
                >
                  ← Forrige
                </Button>
                <span className="text-sm text-gray-500">
                  Side {allScansPage} / {Math.ceil(allScans.data.total / 25)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={allScansPage >= Math.ceil(allScans.data.total / 25)}
                  onClick={() => setAllScansPage(p => p + 1)}
                >
                  Næste →
                </Button>
              </div>
            )}
          </TabsContent>

          {/* ── Leads ── */}
          <TabsContent value="leads">
            <h2 className="text-lg font-semibold mb-4" style={{ fontFamily: "'Playfair Display', serif" }}>
              Indkomne leads
            </h2>

            {leads.isLoading && (
              <div className="flex flex-col gap-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
              </div>
            )}

            {leads.isSuccess && leads.data.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-12 text-center text-gray-400">
                  <Users className="w-8 h-8 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Ingen leads endnu.</p>
                </CardContent>
              </Card>
            )}

            {leads.isSuccess && leads.data.length > 0 && (
              <div className="overflow-x-auto rounded-xl shadow-sm">
                <table className="w-full text-sm bg-white">
                  <thead>
                    <tr className="border-b" style={{ borderColor: "#f0f0f0" }}>
                      <th className="text-left px-4 py-3 font-medium text-gray-500">Navn</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Virksomhed</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-500">Email</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Hjemmeside</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-500">Score</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-500 hidden lg:table-cell">Dato</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.data.map((lead) => (
                      <tr
                        key={lead.id}
                        className="border-b last:border-0 hover:bg-gray-50 transition-colors"
                        style={{ borderColor: "#f5f5f5" }}
                      >
                        <td className="px-4 py-3 font-medium">{lead.name}</td>
                        <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{lead.position /* stores company name */}</td>
                        <td className="px-4 py-3">
                          <a href={`mailto:${lead.email}`} className="hover:underline" style={{ color: CORAL }}>
                            {lead.email}
                          </a>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <a
                            href={lead.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-gray-500 hover:text-gray-700"
                          >
                            <span className="truncate max-w-[160px]">{lead.websiteUrl.replace(/^https?:\/\//, "")}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className="text-white border-0 text-xs"
                            style={{ backgroundColor: scoreColor(Math.round(Number(lead.score))) }}
                          >
                            {Math.round(Number(lead.score))}%
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs hidden lg:table-cell">
                          {new Date(lead.createdAt).toLocaleString("da-DK", {
                            day: "numeric", month: "short", year: "numeric",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
