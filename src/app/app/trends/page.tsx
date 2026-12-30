"use client";

import React, { useCallback, useEffect, useState } from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Card,
  ClinicalCautionBanner,
  LoadingState,
  MetricTile,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import {
  LotarActivityChart,
  RegularityTrendChart,
  WakeDriftChart,
} from "@/components/Charts";
import type { LotarAnalysis } from "@/lib/types";
import { formatShortDate } from "@/lib/utils";

const TIERS = [
  {
    id: "temporary_variation",
    label: "1. Normal day-to-day shift",
    desc: "Small harmless changes from one day to the next.",
  },
  {
    id: "repeated_short_term_anomaly",
    label: "2. A few unusual days",
    desc: "A handful of off-days without a long steady change.",
  },
  {
    id: "persistent_behavioural_deviation",
    label: "3. Steady change",
    desc: "A clear difference lasting several days in a row.",
  },
  {
    id: "potential_long_term_decline",
    label: "4. Worth a family call",
    desc: "A slow steady shift over 15 days — check in warmly.",
  },
] as const;

export default function LotarTrendsPage() {
  const { selectedResident, refreshKey } = useApp();
  const { t } = useLanguage();
  const [windowDays, setWindowDays] = useState<7 | 15 | 30>(15);
  const [lotar, setLotar] = useState<LotarAnalysis | null>(null);
  const [lotarConsentOn, setLotarConsentOn] = useState(true);
  const [routineConsentOn, setRoutineConsentOn] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!selectedResident) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/residents/${selectedResident.id}/analysis?windowDays=${windowDays}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setLotar(data.analysis?.lotar ?? null);
      setLotarConsentOn(data.analysis?.consentFlags?.lotar_trends !== false);
      setRoutineConsentOn(data.analysis?.consentFlags?.routine_monitoring !== false);
    } finally {
      setLoading(false);
    }
  }, [selectedResident, windowDays]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (!selectedResident || loading || !lotar) return <LoadingState />;

  if (!lotarConsentOn || !routineConsentOn) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Longer-Term Look"
          title="15-Day Patterns"
          description={`Pattern check for ${selectedResident.name} is currently paused in Privacy & Sharing.`}
        />
        <Card className="p-8 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold text-ec-forest">
            {!routineConsentOn ? "routine_monitoring" : "lotar_trends"} consent is paused
          </h2>
          <p className="text-xs text-ec-muted max-w-md mx-auto">
            Re-enable this scope in the Consent &amp; Privacy Centre to resume {windowDays}-day sliding-window trend analysis. No trends are computed while consent is off.
          </p>
        </Card>
      </div>
    );
  }

  const classTone =
    lotar.severity === "high"
      ? "coral"
      : lotar.severity === "medium"
        ? "amber"
        : "sage";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.patterns15")}
        title={t("page.trends.title")}
        description={`${t("page.trends.desc")} (${selectedResident.name}: ${formatShortDate(lotar.recentWindowRange.start)}–${formatShortDate(lotar.recentWindowRange.end)})`}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-ec-border bg-white p-0.5">
              {([7, 15, 30] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setWindowDays(w)}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    windowDays === w
                      ? "bg-ec-forest text-white"
                      : "text-ec-muted hover:text-ec-forest"
                  }`}
                >
                  {w}d window
                </button>
              ))}
            </div>
            <SimulatedBadge />
          </>
        }
      />

      {/* Classification Strip */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ec-muted">
              {t("tr.currentSummary")}
            </p>
            <h2 className="font-display text-xl font-semibold text-ec-forest">
              {lotar.classificationLabel}
            </h2>
          </div>
          <Badge variant={classTone}>Confidence: {lotar.confidence}%</Badge>
        </div>

        <p className="text-sm text-ec-ink leading-relaxed">
          {lotar.classificationSummary}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2">
          {TIERS.map((t) => {
            const active = lotar.classification === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-lg border p-3 text-xs ${
                  active
                    ? lotar.severity === "high"
                      ? "bg-ec-coral-soft border-[#DFB6A5] text-[#7F3E28]"
                      : lotar.severity === "medium"
                        ? "bg-ec-amber-soft border-[#DFC798] text-[#785116]"
                        : "bg-ec-sage-soft border-[#C7D1BA] text-ec-forest"
                    : "bg-ec-bg border-ec-border text-ec-muted opacity-75"
                }`}
              >
                <p className="font-semibold">{t.label}</p>
                <p className="text-[11px] mt-1 leading-snug opacity-90">{t.desc}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Metrics Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Routine regularity"
          value={`${lotar.regularityIndexPct}%`}
          subtext={`${lotar.regularityDeltaPct >= 0 ? "+" : ""}${lotar.regularityDeltaPct}% vs baseline (${lotar.baselineRegularityPct}%)`}
          tone={lotar.regularityDeltaPct <= -10 ? "coral" : lotar.regularityDeltaPct <= -4 ? "amber" : "positive"}
        />
        <MetricTile
          label="Days outside IQR"
          value={`${lotar.pctDaysOutsideIqr}%`}
          subtext={`Inside ${lotar.windowDays}-day sliding window`}
          tone={lotar.pctDaysOutsideIqr >= 40 ? "coral" : lotar.pctDaysOutsideIqr >= 20 ? "amber" : "positive"}
        />
        <MetricTile
          label="Max consecutive drift"
          value={`${lotar.persistentAnomalousDays}d`}
          subtext="Longest anomalous streak"
          tone={lotar.persistentAnomalousDays >= 4 ? "coral" : lotar.persistentAnomalousDays >= 2 ? "amber" : "positive"}
        />
        <MetricTile
          label="How sure we are"
          value={`${lotar.confidence}%`}
          subtext={lotar.confidenceFactors[0] ?? "Computed transparently"}
          tone="teal"
        />
      </div>

      {/* Charts */}
      <Card className="p-5 space-y-3">
        <div>
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Daily Activity Volume & Baseline IQR Envelope
          </h2>
          <p className="text-xs text-ec-muted">
            Compares recent {lotar.windowDays}-day trajectory against earlier personal baseline window.
          </p>
        </div>
        <LotarActivityChart series={lotar.dailySeries} height={280} />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Routine Regularity Index (%)
          </h2>
          <p className="text-xs text-ec-muted">
            Cosine similarity between each day&apos;s 24-hour rhythm vector and the baseline profile.
          </p>
          <RegularityTrendChart series={lotar.dailySeries} height={230} />
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Wake-Up Time Drift
          </h2>
          <p className="text-xs text-ec-muted">
            Observed morning bed-exit/wake cue versus personalized median.
          </p>
          <WakeDriftChart series={lotar.dailySeries} height={230} />
        </Card>
      </div>

      {/* Statistical Trend Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ec-border flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Longitudinal Metric Shift Breakdown
          </h2>
          <span className="text-[11px] text-ec-muted">
            Cohen&apos;s d effect size & OLS daily slope
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ec-bg border-b border-ec-border text-ec-muted">
              <tr>
                <th className="py-2.5 px-4 font-medium">Behavioural marker</th>
                <th className="py-2.5 px-4 font-medium">Baseline mean</th>
                <th className="py-2.5 px-4 font-medium">Recent mean</th>
                <th className="py-2.5 px-4 font-medium">Change (%)</th>
                <th className="py-2.5 px-4 font-medium">Slope / day</th>
                <th className="py-2.5 px-4 font-medium">Effect size (d)</th>
                <th className="py-2.5 px-4 font-medium">Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ec-border">
              {lotar.metrics.map((m) => (
                <tr key={m.metric} className="hover:bg-ec-bg/60">
                  <td className="py-2.5 px-4 font-medium text-ec-forest">
                    {m.label}
                    <span className="block text-[10px] text-ec-muted font-normal">{m.unit}</span>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">{m.baselineMean}</td>
                  <td className="py-2.5 px-4 tabular-nums font-medium">{m.recentMean}</td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      {m.direction === "increasing" ? (
                        <TrendingUp className="h-3 w-3 text-ec-teal" />
                      ) : m.direction === "decreasing" ? (
                        <TrendingDown className="h-3 w-3 text-ec-coral" />
                      ) : (
                        <Minus className="h-3 w-3 text-ec-muted" />
                      )}
                      {m.deltaPercent >= 0 ? "+" : ""}
                      {m.deltaPercent}%
                    </span>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">{m.slopePerDay}</td>
                  <td className="py-2.5 px-4 tabular-nums">{m.effectSize}</td>
                  <td className="py-2.5 px-4">
                    <Badge
                      variant={
                        m.concernLevel === "elevated"
                          ? "coral"
                          : m.concernLevel === "moderate"
                            ? "amber"
                            : m.concernLevel === "mild"
                              ? "neutral"
                              : "sage"
                      }
                      className="capitalize"
                    >
                      {m.concernLevel === "none" ? "Stable" : m.concernLevel}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Confidence Factors */}
      <Card className="p-5 space-y-2">
        <h3 className="text-xs font-semibold text-ec-forest uppercase tracking-wider">
          Transparent Confidence Breakdown
        </h3>
        <div className="flex flex-wrap gap-2">
          {lotar.confidenceFactors.map((f) => (
            <Badge key={f} variant="outline">
              {f}
            </Badge>
          ))}
        </div>
        <p className="text-[11px] text-ec-muted pt-1">{lotar.clinicalCautionNote}</p>
      </Card>

      <ClinicalCautionBanner />
    </div>
  );
}
