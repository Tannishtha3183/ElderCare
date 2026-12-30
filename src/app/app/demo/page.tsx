"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  GitCompareArrows,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  ClinicalCautionBanner,
  LoadingState,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import { LotarActivityChart } from "@/components/Charts";
import {
  SCENARIO_IDS,
  type AnomalyFinding,
  type LotarAnalysis,
  type PersonalBaseline,
  type ScenarioId,
} from "@/lib/types";
import {
  ALERT_CATEGORY_LABELS,
  formatMinutesToClock,
  SCENARIO_META,
} from "@/lib/utils";

interface AnalysisPayload {
  residentName: string;
  residentCode: string;
  activeScenario: ScenarioId;
  baseline: PersonalBaseline;
  anomalies: AnomalyFinding[];
  lotar: LotarAnalysis;
  interpretationLayers: {
    observedEvents: {
      totalEventsToday: number;
      wakeMinute: number | null;
      mealCount: number;
      nighttimeVisits: number;
    };
    computedDeviations: Array<{ id: string; type: string; robustZ: number }>;
    modelInterpretations: {
      lotarLabel: string;
      lotarConfidence: number;
      suppressedDeviationsCount: number;
    };
    humanReviewedConclusions: Array<{ alertId: string; status: string; title: string }>;
  };
}

interface AlertMini {
  id: string;
  category: keyof typeof ALERT_CATEGORY_LABELS;
  severity: string;
  status: string;
  title: string;
  confidence: number;
  reasonForDetection: string;
  recommendedAction: string;
}

const JOURNEY_STEPS = [
  { step: "1", label: "Usual routine", href: "/app/intelligence" },
  { step: "2", label: "Daily moments", href: "/app/timeline" },
  { step: "3", label: "Normal pattern", href: "/app/intelligence" },
  { step: "4", label: "Unusual day", href: "/app/anomalies" },
  { step: "5", label: "15-day change", href: "/app/trends" },
  { step: "6", label: "Calm update", href: "/app/alerts" },
  { step: "7", label: "Family review", href: "/app/alerts" },
  { step: "8", label: "Doctor sharing", href: "/app/clinician" },
];

export default function DemoStudioPage() {
  const {
    residents,
    selectedResident,
    setSelectedResidentId,
    refreshKey,
    refreshAll,
    notify,
  } = useApp();
  const { t } = useLanguage();

  const [primaryAnalysis, setPrimaryAnalysis] = useState<AnalysisPayload | null>(null);
  const [primaryAlerts, setPrimaryAlerts] = useState<AlertMini[]>([]);
  const [compareIdA, setCompareIdA] = useState<string>("");
  const [compareIdB, setCompareIdB] = useState<string>("");
  const [analysisA, setAnalysisA] = useState<AnalysisPayload | null>(null);
  const [analysisB, setAnalysisB] = useState<AnalysisPayload | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (residents.length > 0 && !compareIdA) setCompareIdA(residents[0].id);
    if (residents.length > 1 && !compareIdB) {
      setCompareIdB(residents[Math.min(2, residents.length - 1)].id);
    }
  }, [residents, compareIdA, compareIdB]);

  const loadPrimary = useCallback(async () => {
    if (!selectedResident) return;
    setLoading(true);
    try {
      const [aRes, alRes] = await Promise.all([
        fetch(`/api/residents/${selectedResident.id}/analysis?windowDays=15`, {
          cache: "no-store",
        }),
        fetch(`/api/alerts?residentId=${selectedResident.id}`, {
          cache: "no-store",
        }),
      ]);
      if (aRes.ok) {
        const d = await aRes.json();
        setPrimaryAnalysis(d.analysis ?? null);
      }
      if (alRes.ok) {
        const al = await alRes.json();
        setPrimaryAlerts((al.alerts ?? []).slice(0, 4));
      }
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  const loadComparison = useCallback(async () => {
    const [rA, rB] = await Promise.all([
      compareIdA
        ? fetch(`/api/residents/${compareIdA}/analysis?windowDays=15`, { cache: "no-store" })
        : Promise.resolve(null),
      compareIdB
        ? fetch(`/api/residents/${compareIdB}/analysis?windowDays=15`, { cache: "no-store" })
        : Promise.resolve(null),
    ]);
    if (rA?.ok) setAnalysisA((await rA.json()).analysis ?? null);
    if (rB?.ok) setAnalysisB((await rB.json()).analysis ?? null);
  }, [compareIdA, compareIdB]);

  useEffect(() => {
    loadPrimary();
  }, [loadPrimary, refreshKey]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison, refreshKey]);

  const runAction = async (
    action: "apply_scenario" | "reset_scenario" | "generate_sample_burst" | "recalculate",
    scenario?: ScenarioId
  ) => {
    if (!selectedResident) return;
    setBusyAction(scenario ?? action);
    try {
      const res = await fetch("/api/simulation/demo-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: selectedResident.id,
          action,
          scenario,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Demo action failed.", "error");
        return;
      }
      await refreshAll();
      await loadPrimary();
      await loadComparison();
      notify(d.message ?? "Demo pipeline updated.");
    } finally {
      setBusyAction(null);
    }
  };

  if (!selectedResident || loading) return <LoadingState label="Preparing Demonstration Mode…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.tryScenarios")}
        title={t("page.demo.title")}
        description={t("page.demo.desc")}
        actions={<SimulatedBadge />}
      />

      {/* Explicit Demo Isolation Banner */}
      <div className="rounded-xl border border-[#DFC798] bg-ec-amber-soft px-4 py-3 text-xs text-[#785116] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 max-w-3xl">
          <FlaskConical className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{t("demo.sampleNote")}</p>
        </div>
        <Badge variant="outline" className="bg-white/70">
          No live sensors
        </Badge>
      </div>

      {/* Controls Toolbar */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="demo-resident-pick" className="text-xs font-medium text-ec-muted">
              Active resident
            </label>
            <select
              id="demo-resident-pick"
              value={selectedResident.id}
              onChange={(e) => setSelectedResidentId(e.target.value)}
              className="h-9 rounded-lg border border-ec-border-strong bg-ec-bg px-3 text-xs font-semibold text-ec-forest"
            >
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={busyAction !== null}
              onClick={() => runAction("apply_scenario", "gradual_decline")}
            >
              <Play className="h-3.5 w-3.5" />
              {t("demo.run15")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busyAction !== null}
              onClick={() => runAction("generate_sample_burst")}
            >
              <Zap className="h-3.5 w-3.5" />
              Add 4 synthetic events
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busyAction !== null}
              onClick={() => runAction("recalculate")}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Recalculate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => runAction("reset_scenario")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset default
            </Button>
          </div>
        </div>

        {/* 5-Scenario Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {SCENARIO_IDS.map((sc) => {
            const active = selectedResident.activeScenario === sc;
            return (
              <button
                key={sc}
                disabled={busyAction !== null}
                onClick={() => runAction("apply_scenario", sc)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer disabled:opacity-50 space-y-1.5 ${
                  active
                    ? "bg-ec-forest text-white border-ec-forest shadow-xs"
                    : "bg-ec-bg text-ec-ink border-ec-border hover:border-ec-teal hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold">
                    {SCENARIO_META[sc].shortLabel}
                  </span>
                  {active ? <CheckCircle2 className="h-3.5 w-3.5 text-ec-sage shrink-0" /> : null}
                </div>
                <p
                  className={`text-[11px] leading-snug ${
                    active ? "text-white/80" : "text-ec-muted"
                  }`}
                >
                  {SCENARIO_META[sc].highlight}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Live Output: Chart + 4-Layer Explainability + Alerts */}
      {primaryAnalysis ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
                  <Activity className="h-4 w-4 text-ec-teal" />
                  {primaryAnalysis.residentName} — Live Pipeline Output
                </h2>
                <p className="text-xs text-ec-muted">
                  Scenario: {SCENARIO_META[primaryAnalysis.activeScenario].label} · Regularity{" "}
                  {primaryAnalysis.lotar.regularityIndexPct}%
                </p>
              </div>
              <Badge
                variant={
                  primaryAnalysis.lotar.severity === "high"
                    ? "coral"
                    : primaryAnalysis.lotar.severity === "medium"
                      ? "amber"
                      : "sage"
                }
              >
                {primaryAnalysis.lotar.classificationLabel}
              </Badge>
            </div>
            <LotarActivityChart series={primaryAnalysis.lotar.dailySeries} height={250} />
          </Card>

          <Card className="lg:col-span-5 p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ec-teal" />
              Clear 4-Part Explanation
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg bg-ec-bg border border-ec-border p-3">
                <span className="font-semibold text-ec-teal uppercase text-[10px] tracking-wider block">
                  1. Observed events
                </span>
                <p className="text-ec-ink mt-0.5">
                  {primaryAnalysis.interpretationLayers.observedEvents.totalEventsToday} events today · Wake{" "}
                  {formatMinutesToClock(primaryAnalysis.interpretationLayers.observedEvents.wakeMinute)} ·{" "}
                  {primaryAnalysis.interpretationLayers.observedEvents.mealCount} meals ·{" "}
                  {primaryAnalysis.interpretationLayers.observedEvents.nighttimeVisits} night visits
                </p>
              </div>
              <div className="rounded-lg bg-ec-bg border border-ec-border p-3">
                <span className="font-semibold text-ec-teal uppercase text-[10px] tracking-wider block">
                  2. Computed deviation
                </span>
                <p className="text-ec-ink mt-0.5">
                  {primaryAnalysis.anomalies.length > 0
                    ? primaryAnalysis.anomalies
                        .slice(0, 2)
                        .map((a) => a.title)
                        .join(" · ")
                    : "Today looks comfortably inside their usual routine."}
                </p>
              </div>
              <div className="rounded-lg bg-ec-bg border border-ec-border p-3">
                <span className="font-semibold text-ec-teal uppercase text-[10px] tracking-wider block">
                  3. Model interpretation (non-diagnostic)
                </span>
                <p className="text-ec-ink mt-0.5">
                  {primaryAnalysis.lotar.classificationLabel} ({primaryAnalysis.lotar.confidence}% confidence).{" "}
                  {primaryAnalysis.lotar.classificationSummary}
                </p>
              </div>
              <div className="rounded-lg bg-ec-sage-soft/60 border border-[#C7D1BA] p-3">
                <span className="font-semibold text-ec-forest uppercase text-[10px] tracking-wider block">
                  4. Generated alerts &amp; caregiver response
                </span>
                {primaryAlerts.length > 0 ? (
                  <p className="text-ec-forest mt-0.5">
                    {primaryAlerts.length} alert(s):{" "}
                    {primaryAlerts[0].title} ({primaryAlerts[0].status}).{" "}
                    <Link href="/app/alerts" className="underline font-medium">
                      Review in Alert Centre
                    </Link>
                  </p>
                ) : (
                  <p className="text-ec-muted mt-0.5">No open alerts pending.</p>
                )}
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Dual-Resident Personalized Baseline Comparison */}
      {residents.length >= 2 ? (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
                <GitCompareArrows className="h-4.5 w-4.5 text-ec-teal" />
                Side-by-Side Resident Routine Comparison
              </h2>
              <p className="text-xs text-ec-muted">
                Proves ElderCare learns each individual&apos;s own baseline rather than imposing one rigid global threshold.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={compareIdA}
                onChange={(e) => setCompareIdA(e.target.value)}
                aria-label="First resident for comparison"
                className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs font-medium text-ec-forest"
              >
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    A: {r.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-ec-muted">vs</span>
              <select
                value={compareIdB}
                onChange={(e) => setCompareIdB(e.target.value)}
                aria-label="Second resident for comparison"
                className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs font-medium text-ec-forest"
              >
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    B: {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[analysisA, analysisB].map((an, idx) =>
              an ? (
                <div
                  key={`${an.residentCode}-${idx}`}
                  className="rounded-xl border border-ec-border bg-ec-bg/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ec-forest">
                        {an.residentName} ({an.residentCode})
                      </p>
                      <p className="text-[11px] text-ec-muted">
                        Scenario: {SCENARIO_META[an.activeScenario].label}
                      </p>
                    </div>
                    <Badge
                      variant={
                        an.lotar.severity === "high"
                          ? "coral"
                          : an.lotar.severity === "medium"
                            ? "amber"
                            : "sage"
                      }
                    >
                      {an.lotar.regularityIndexPct}% reg
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-white rounded-lg border border-ec-border p-2.5">
                      <span className="text-[10px] text-ec-muted block">Wake median</span>
                      <span className="font-semibold text-ec-forest">
                        {formatMinutesToClock(an.baseline.overall.wakeMinute.median)}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-ec-border p-2.5">
                      <span className="text-[10px] text-ec-muted block">Daily events</span>
                      <span className="font-semibold text-ec-forest">
                        {an.baseline.overall.eventCount.median}/day
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-ec-border p-2.5">
                      <span className="text-[10px] text-ec-muted block">Anomalies</span>
                      <span className="font-semibold text-ec-forest">
                        {an.anomalies.filter((a) => !a.suppressed).length} active
                      </span>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg border border-ec-border p-2">
                    <LotarActivityChart series={an.lotar.dailySeries} height={190} />
                  </div>
                </div>
              ) : null
            )}
          </div>
        </Card>
      ) : null}

      {/* End-to-End Judge Walkthrough Strip */}
      <Card className="p-5 space-y-3">
        <h2 className="font-display text-sm font-semibold text-ec-forest">
          Complete End-to-End Product Journey
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {JOURNEY_STEPS.map((s) => (
            <Link
              key={s.step}
              href={s.href}
              className="rounded-lg border border-ec-border bg-ec-bg px-3 py-2.5 hover:border-ec-teal hover:bg-white transition-colors flex flex-col justify-between gap-1.5"
            >
              <span className="text-[10px] font-semibold text-ec-teal">
                STEP {s.step}
              </span>
              <span className="text-[11px] font-medium text-ec-forest leading-tight flex items-center justify-between gap-1">
                {s.label}
                <ArrowRight className="h-3 w-3 shrink-0 text-ec-muted" />
              </span>
            </Link>
          ))}
        </div>
      </Card>

      <ClinicalCautionBanner />
    </div>
  );
}
