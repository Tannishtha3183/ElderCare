"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  FlaskConical,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  ClinicalCautionBanner,
  EmptyState,
  LoadingState,
  MetricTile,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import {
  ActivityHeatmapMatrix,
  LotarActivityChart,
} from "@/components/Charts";
import {
  ALERT_CATEGORY_LABELS,
  formatDateTime,
  formatMinutesToClock,
  SCENARIO_META,
  SEVERITY_STYLES,
} from "@/lib/utils";
import { SCENARIO_IDS, type LotarAnalysis, type DailyActivitySummary, type ScenarioId } from "@/lib/types";

interface AlertItem {
  id: string;
  residentId: string;
  category: keyof typeof ALERT_CATEGORY_LABELS;
  severity: keyof typeof SEVERITY_STYLES;
  status: string;
  title: string;
  timestamp: string;
  historicalComparison: string;
  confidence: number;
  suppressed: boolean;
  resident?: { name: string; code: string };
}

interface ResidentDetailResponse {
  analysis: {
    lotar: LotarAnalysis;
    summaries: DailyActivitySummary[];
    anomalies: Array<{ id: string; title: string; severity: string; suppressed: boolean }>;
    baseline: {
      daysAnalyzed: number;
      sufficiency: string;
      overall: { wakeMinute: { median: number }; eventCount: { median: number } };
    };
    targetDay: DailyActivitySummary | null;
  };
  consents: Array<{ scope: string; granted: boolean }>;
  careTeam: Array<{ relationship: string; accessRole: string; user: { name: string; role: string } }>;
}

export default function AppOverviewPage() {
  const {
    user,
    residents,
    selectedResident,
    setSelectedResidentId,
    withheldByConsentCount,
    loadingResidents,
    refreshKey,
    applyScenario,
    switchingScenario,
    notify,
    refreshAll,
  } = useApp();
  const { t } = useLanguage();

  const [detail, setDetail] = useState<ResidentDetailResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [checkingIn, setCheckingIn] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedResident) return;
    const [dRes, aRes] = await Promise.all([
      fetch(`/api/residents/${selectedResident.id}`, { cache: "no-store" }),
      fetch(`/api/alerts?residentId=all&status=open`, { cache: "no-store" }),
    ]);
    if (dRes.ok) {
      setDetail(await dRes.json());
    }
    if (aRes.ok) {
      const aData = await aRes.json();
      setAlerts(aData.alerts ?? []);
    }
  }, [selectedResident]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  if (loadingResidents) return <LoadingState />;

  if (!selectedResident) {
    return (
      <EmptyState
        title="No residents shared with your account"
        description={
          user.role === "clinician"
            ? "Residents must enable clinician_sharing consent before their summaries appear here."
            : "No resident profiles are assigned to your account yet."
        }
      />
    );
  }

  // ===== RESIDENT (OLDER ADULT) CALM, SIMPLE DASHBOARD =====
  if (user.role === "resident") {
    const today = detail?.analysis.targetDay;
    const baseline = detail?.analysis.baseline;
    const positiveNotes = alerts.filter((a) => a.category === "positive_check_in");
    const activeConsents = (detail?.consents ?? []).filter((c) => c.granted).length;
    const totalConsents = (detail?.consents ?? []).length;

    const handleSelfCheckIn = async () => {
      setCheckingIn(true);
      try {
        const res = await fetch("/api/events/ingest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: `CHECKIN-${selectedResident.code}-${Date.now()}`,
            residentId: selectedResident.id,
            timestamp: new Date().toISOString(),
            eventType: "resident_positive_check_in",
            activityCategory: "daily_movement",
            sourceDevice: "Resident Check-In Button",
            sourceType: "check_in_button",
            room: "Living Room",
            confidence: 1,
            provenance: "manual_entry",
            consentScope: "routine_monitoring",
            metadata: { note: "Explicitly tapped by resident" },
          }),
        });
        if (!res.ok) {
          notify("Could not record check-in.", "error");
        } else {
          notify("Your positive check-in has been shared gently with your care circle.");
          await refreshAll();
        }
      } finally {
        setCheckingIn(false);
      }
    };

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <PageHeader
          eyebrow={t("home.myCalmEyebrow")}
          title={t("home.myCalmTitle", { name: selectedResident.name.split(" ")[0] })}
          description={t("home.myCalmSub")}
          actions={<SimulatedBadge />}
        />

        <Card className="p-6 sm:p-8 editorial-paper border-ec-sand space-y-3">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ec-teak leading-snug">
            {t("home.welcomeDay", { name: selectedResident.name.split(" ")[0] })}
          </h2>
          <p className="text-base text-ec-muted max-w-xl leading-relaxed">
            {t("home.checkInHint")}
          </p>
          <div className="pt-1">
            <Button
              size="lg"
              variant="primary"
              disabled={checkingIn}
              onClick={handleSelfCheckIn}
              className="h-12 px-6 text-base"
            >
              <HeartHandshake className="h-5 w-5" />
              {checkingIn ? t("common.loading") : t("home.imDoingWell")}
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <Card className="p-5 space-y-1.5">
            <p className="text-[15px] font-medium text-ec-muted">{t("home.morningStart")}</p>
            <p className="font-display text-3xl font-semibold text-ec-teak">
              {formatMinutesToClock(today?.wakeMinute)}
            </p>
            <p className="text-sm text-ec-muted">
              {formatMinutesToClock(baseline?.overall.wakeMinute.median)}
            </p>
          </Card>
          <Card className="p-5 space-y-1.5">
            <p className="text-[15px] font-medium text-ec-muted">{t("home.teaMeals")}</p>
            <p className="font-display text-3xl font-semibold text-ec-teak">
              {today?.mealCount ?? 0}
            </p>
            <p className="text-sm text-ec-muted">{t("common.sampleData")}</p>
          </Card>
          <Card className="p-5 space-y-1.5">
            <p className="text-[15px] font-medium text-ec-muted">{t("home.likeUsual")}</p>
            <p className="font-display text-3xl font-semibold text-ec-tulsi-dark">
              {selectedResident.summary?.regularityIndexPct ?? 0}%
            </p>
            <p className="text-sm text-ec-muted">{selectedResident.name}</p>
          </Card>
        </div>

        {/* Positive check-ins & Trusted care circle */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-ec-forest flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-ec-teal" />
              {t("home.recentCheckIns")}
            </h3>
            {positiveNotes.length === 0 ? (
              <p className="text-sm text-ec-muted">
                {t("home.noCheckIns")}
              </p>
            ) : (
              <div className="space-y-2.5">
                {positiveNotes.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-lg bg-ec-sage-soft/70 border border-[#C7D1BA] p-3.5 text-sm text-ec-forest"
                  >
                    <p className="font-medium">{n.title}</p>
                    <p className="text-xs text-ec-muted mt-1">{n.historicalComparison}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ec-forest flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-ec-teal" />
                {t("home.privacyCircle")}
              </h3>
              <Link href="/app/privacy">
                <Button size="sm" variant="outline">
                  {t("home.managePrivacy")}
                </Button>
              </Link>
            </div>
            <p className="text-sm text-ec-muted">
              <strong className="text-ec-forest">{activeConsents} / {totalConsents}</strong> {t("home.optionalSharing")}
            </p>
            <div className="space-y-2">
              {(detail?.careTeam ?? []).map((member, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg bg-ec-bg px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-ec-forest">{member.user.name}</p>
                    <p className="text-xs text-ec-muted">{member.relationship}</p>
                  </div>
                  <Badge variant="outline">
                    {member.user.role === "clinician" ? "Doctor" : "Family"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <ClinicalCautionBanner />
      </div>
    );
  }

  // ===== CAREGIVER & CLINICIAN OVERVIEW DASHBOARD =====
  const totalOpen = alerts.filter(
    (a) => a.category !== "positive_check_in" && !a.suppressed
  ).length;
  const criticalCount = alerts.filter(
    (a) =>
      !a.suppressed &&
      (a.category === "critical_event" || a.severity === "critical")
  ).length;
  const positiveCount = alerts.filter((a) => a.category === "positive_check_in").length;
  const recentOpenAlerts = alerts
    .filter((a) => !a.suppressed)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          user.role === "clinician" ? t("home.doctorEyebrow") : t("home.familyEyebrow")
        }
        title={t("home.title")}
        description={t("home.subtitle")}
        actions={
          <>
            <Link href="/app/reports">
              <Button variant="outline" size="sm">
                {t("home.viewReports")}
              </Button>
            </Link>
            <Link href={user.role === "clinician" ? "/app/clinician" : "/app/alerts"}>
              <Button variant="primary" size="sm">
                {t("home.viewAlerts")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </>
        }
      />

      {user.role === "clinician" && withheldByConsentCount > 0 ? (
        <div className="rounded-xl border border-[#DFC798] bg-ec-amber-soft px-4 py-3 text-xs text-[#785116] flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Privacy note:</strong> {withheldByConsentCount} family member profile is hidden because doctor sharing is turned off.
          </span>
        </div>
      ) : null}

      <Card className="p-5 sm:p-6 editorial-paper border-ec-sand space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ec-tulsi-dark">
          {t("home.welcome", { name: user.name })}
        </p>
        <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-ec-teak leading-snug">
          {t("home.bannerTitle")}
        </h2>
        <p className="text-[15px] text-ec-muted leading-relaxed max-w-2xl">
          {t("home.bannerBody")}
        </p>
      </Card>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label={t("home.kpiFamily")}
          value={residents.length}
          subtext={t("common.sampleData")}
          icon={<Users className="h-4 w-4" />}
        />
        <MetricTile
          label={t("home.kpiMatch")}
          value={`${selectedResident.summary?.regularityIndexPct ?? 0}%`}
          subtext={selectedResident.name}
          tone={
            (selectedResident.summary?.regularityIndexPct ?? 100) < 70
              ? "coral"
              : (selectedResident.summary?.regularityIndexPct ?? 100) < 82
                ? "amber"
                : "positive"
          }
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricTile
          label={t("home.kpiReview")}
          value={totalOpen}
          subtext={
            criticalCount > 0 ? `${criticalCount}` : t("home.yourFamily")
          }
          tone={criticalCount > 0 ? "coral" : totalOpen > 0 ? "amber" : "positive"}
          icon={<Bell className="h-4 w-4" />}
        />
        <MetricTile
          label={t("home.kpiAllWell")}
          value={positiveCount}
          subtext={t("common.sampleData")}
          tone="teal"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Connected Residents Switcher Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-ec-teak uppercase tracking-wider">
            {t("home.yourFamily")}
          </h2>
          <Link
            href="/app/residents"
            className="text-xs font-medium text-ec-tulsi-dark hover:text-ec-teak"
          >
            {t("home.seeAll")}
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {residents.map((r) => {
            const isSelected = r.id === selectedResident.id;
            const statusTone =
              r.criticalAlertCount > 0
                ? "coral"
                : r.summary?.lotarSeverity === "high"
                  ? "coral"
                  : r.openAlertCount > 0
                    ? "amber"
                    : "sage";
            return (
              <button
                key={r.id}
                onClick={() => setSelectedResidentId(r.id)}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-ec-surface-pure border-ec-teak ring-1 ring-ec-teak/15 shadow-xs"
                    : "bg-ec-surface border-ec-border hover:border-ec-sand"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div>
                    <p className="text-sm font-semibold text-ec-teak">{r.name}</p>
                    <p className="text-[11px] text-ec-muted">
                      {t("home.age")} {r.age} · {t(`scen.${r.activeScenario}` as `scen.${ScenarioId}`)}
                    </p>
                  </div>
                  <Badge variant={statusTone}>
                    {r.criticalAlertCount > 0
                      ? t("home.statusCheckIn")
                      : r.summary?.lotarSeverity === "high"
                        ? t("home.statusChange15")
                        : r.openAlertCount > 0
                          ? `${r.openAlertCount} ${t("home.statusNote")}`
                          : t("home.statusAllWell")}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-ec-border text-xs">
                  <div>
                    <span className="text-[10px] text-ec-muted block">{t("home.match")}</span>
                    <span className="font-semibold text-ec-teak">
                      {r.summary?.regularityIndexPct ?? 0}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-ec-muted block">{t("home.wokeUp")}</span>
                    <span className="font-semibold text-ec-teak">
                      {formatMinutesToClock(r.summary?.latestWakeMinute)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-ec-muted block">{t("home.history")}</span>
                    <span className="font-semibold text-ec-tulsi-dark">
                      {r.summary?.sufficiency === "established" ? t("home.ready") : t("home.learning")}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {user.role === "caregiver" ? (
        <Card className="p-4 sm:p-5 bg-ec-sand-soft/55 border-ec-sand space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-ec-tulsi-dark" />
              <p className="text-xs font-semibold text-ec-teak">
                {t("home.trySampleDay", { name: selectedResident.name })}
              </p>
            </div>
            <SimulatedBadge />
          </div>
          <div className="flex flex-wrap gap-2">
            {SCENARIO_IDS.map((sc: ScenarioId) => {
              const active = selectedResident.activeScenario === sc;
              return (
                <button
                  key={sc}
                  disabled={switchingScenario}
                  onClick={() => applyScenario(selectedResident.id, sc)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? "bg-ec-teak text-white border-ec-teak"
                      : "bg-ec-surface-pure text-ec-ink border-ec-border hover:border-ec-sand"
                  }`}
                >
                  {t(`scen.${sc}` as `scen.${ScenarioId}`)}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-ec-muted">
            {SCENARIO_META[selectedResident.activeScenario]?.description}
          </p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ec-teak flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-ec-tulsi-dark" />
                {t("home.chart30Title")}
              </h2>
              <p className="text-xs text-ec-muted">
                {t("home.dotsExplain")}
              </p>
            </div>
            {detail?.analysis.lotar ? (
              <Badge
                variant={
                  detail.analysis.lotar.severity === "high"
                    ? "coral"
                    : detail.analysis.lotar.severity === "medium"
                      ? "amber"
                      : "sage"
                }
              >
                {detail.analysis.lotar.classificationLabel}
              </Badge>
            ) : null}
          </div>
          {detail?.analysis.lotar ? (
            <LotarActivityChart series={detail.analysis.lotar.dailySeries} height={270} />
          ) : (
            <LoadingState label="Computing routine trajectory…" />
          )}
        </Card>

        <Card className="lg:col-span-4 p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-ec-amber" />
              {t("home.recentFeed")}
            </h2>
            <Link
              href="/app/alerts"
              className="text-xs font-medium text-ec-teal hover:text-ec-forest"
            >
              {t("home.manageAll")}
            </Link>
          </div>
          <div className="space-y-2.5 flex-1">
            {recentOpenAlerts.length === 0 ? (
              <p className="text-xs text-ec-muted py-6 text-center">
                {t("home.allReviewed")}
              </p>
            ) : (
              recentOpenAlerts.map((a) => {
                const st = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.low;
                return (
                  <div
                    key={a.id}
                    className={`rounded-lg border p-3 space-y-1 ${st.bg} ${st.border}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-semibold uppercase tracking-wide ${st.text}`}>
                        {ALERT_CATEGORY_LABELS[a.category]}
                      </span>
                      <span className="text-[10px] text-ec-muted">
                        {a.confidence}% conf
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-ec-forest leading-snug">
                      {a.title}
                    </p>
                    <p className="text-[11px] text-ec-muted">
                      {a.resident?.name} · {formatDateTime(a.timestamp)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Days × Time-Interval Matrix Preview */}
      {detail?.analysis.summaries ? (
        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ec-teak">
                {t("home.last15Title")} ({selectedResident.name})
              </h2>
              <p className="text-xs text-ec-muted">
                {t("home.darkerSquares")}
              </p>
            </div>
            <Link href="/app/timeline">
              <Button variant="outline" size="sm">
                {t("home.fullTimeline")}
              </Button>
            </Link>
          </div>
          <ActivityHeatmapMatrix summaries={detail.analysis.summaries} maxDays={15} />
        </Card>
      ) : null}

      <ClinicalCautionBanner />
    </div>
  );
}
