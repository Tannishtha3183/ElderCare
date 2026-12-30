"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Cpu, Database, Info } from "lucide-react";
import { useApp } from "@/components/AppContext";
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
  HourlyComparisonChart,
  RoomDistributionChart,
} from "@/components/Charts";
import type {
  ActivityCategory,
  DailyActivitySummary,
  PersonalBaseline,
} from "@/lib/types";
import {
  ACTIVITY_LABELS,
  formatMinutesToClock,
} from "@/lib/utils";

export default function BehaviouralIntelligencePage() {
  const { selectedResident, refreshKey } = useApp();
  const [baseline, setBaseline] = useState<PersonalBaseline | null>(null);
  const [targetDay, setTargetDay] = useState<DailyActivitySummary | null>(null);
  const [futureRoadmap, setFutureRoadmap] = useState<string[]>([]);
  const [layers, setLayers] = useState<{
    observedEvents: {
      totalEventsToday: number;
      wakeMinute: number | null;
      mealCount: number;
      nighttimeVisits: number;
      dataCompletenessPct: number;
    };
    computedDeviations: Array<{ id: string; type: string; robustZ: number; isIsolated: boolean }>;
    modelInterpretations: {
      lotarLabel: string;
      lotarConfidence: number;
      suppressedDeviationsCount: number;
      uncertaintyNote: string;
    };
    humanReviewedConclusions: Array<{ alertId: string; title: string; status: string; resolutionNote: string | null }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!selectedResident) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/residents/${selectedResident.id}/analysis`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setBaseline(data.analysis?.baseline ?? null);
      setTargetDay(data.analysis?.targetDay ?? null);
      setFutureRoadmap(data.analysis?.lotar?.futureModelRoadmap ?? []);
      setLayers(data.analysis?.interpretationLayers ?? null);
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (!selectedResident || loading || !baseline) return <LoadingState />;

  const sufficiencyTone =
    baseline.sufficiency === "established"
      ? "sage"
      : baseline.sufficiency === "emerging"
        ? "amber"
        : "coral";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Daily Rhythm"
        title="Usual Routine Summary"
        description={`Built strictly from ${selectedResident.name}'s own past days — never compared with strangers.`}
        actions={
          <>
            <Badge variant={sufficiencyTone} className="capitalize">
              <Database className="h-3 w-3" />
              {baseline.sufficiency === "established" ? "Ready" : "Learning"} ({baseline.daysAnalyzed} days)
            </Badge>
            <SimulatedBadge />
          </>
        }
      />

      <Card className="p-5 editorial-paper border-ec-sand flex items-start gap-3 text-sm text-ec-teak">
        <Info className="h-4.5 w-4.5 text-ec-tulsi-dark shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Learned from {baseline.daysAnalyzed} days of daily habits</p>
          <p className="text-ec-muted">
            Weekday and weekend mornings are tracked separately so rest days feel completely normal.
          </p>
        </div>
      </Card>

      {/* Core Personalized Baseline KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Typical wake-up"
          value={formatMinutesToClock(baseline.overall.wakeMinute.median)}
          subtext={`IQR ±${Math.round(baseline.overall.wakeMinute.iqr / 2)} min · MAD ${Math.round(baseline.overall.wakeMinute.mad)}m`}
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricTile
          label="Typical sleep cue"
          value={formatMinutesToClock(baseline.overall.sleepMinute.median)}
          subtext={`IQR ±${Math.round(baseline.overall.sleepMinute.iqr / 2)} min`}
        />
        <MetricTile
          label="Daily events median"
          value={baseline.overall.eventCount.median}
          subtext={`Fence ${Math.max(0, Math.round(baseline.overall.eventCount.lowerFence))}–${Math.round(baseline.overall.eventCount.upperFence)} /day`}
        />
        <MetricTile
          label="Typical max daytime gap"
          value={`${Math.round(baseline.overall.longestInactivityMinutes.median)} min`}
          subtext={`Upper fence ${Math.round(baseline.overall.longestInactivityMinutes.upperFence)} min`}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ec-forest">
              Learned 24-Hour Routine Envelope vs. Latest Day
            </h2>
            <p className="text-xs text-ec-muted">
              Median hourly event cadence across {baseline.daysAnalyzed} historical day(s).
            </p>
          </div>
          {targetDay ? (
            <HourlyComparisonChart
              baselineHourly={baseline.hourlyProfile}
              observedBuckets5Min={targetDay.buckets5Min}
              height={250}
            />
          ) : null}
        </Card>

        <Card className="lg:col-span-5 p-5 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ec-forest">
              Room Activity Distribution
            </h2>
            <p className="text-xs text-ec-muted">
              Share of normalized events recorded per hypothetical home zone.
            </p>
          </div>
          <RoomDistributionChart
            distributionPct={baseline.roomDistributionPct}
            height={250}
          />
        </Card>
      </div>

      {/* Weekday vs Weekend Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ec-border">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Weekday vs. Weekend Baseline Cohorts
          </h2>
          <p className="text-xs text-ec-muted">
            {baseline.weekdayDays} weekday(s) and {baseline.weekendDays} weekend day(s) analyzed separately.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ec-bg border-b border-ec-border text-ec-muted">
              <tr>
                <th className="py-2.5 px-4 font-medium">Routine dimension</th>
                <th className="py-2.5 px-4 font-medium">Weekday median</th>
                <th className="py-2.5 px-4 font-medium">Weekday IQR</th>
                <th className="py-2.5 px-4 font-medium">Weekend median</th>
                <th className="py-2.5 px-4 font-medium">Weekend IQR</th>
                <th className="py-2.5 px-4 font-medium">Overall MAD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ec-border">
              <tr>
                <td className="py-2.5 px-4 font-medium text-ec-forest">Wake-up time</td>
                <td className="py-2.5 px-4 tabular-nums">{formatMinutesToClock(baseline.weekday.wakeMinute.median)}</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekday.wakeMinute.iqr)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{formatMinutesToClock(baseline.weekend.wakeMinute.median)}</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekend.wakeMinute.iqr)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.overall.wakeMinute.mad)} min</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-ec-forest">Daily routine events</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekday.eventCount.median}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekday.eventCount.iqr}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekend.eventCount.median}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekend.eventCount.iqr}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.overall.eventCount.mad}</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-ec-forest">Meal preparation cues</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekday.mealCount.median}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekday.mealCount.iqr}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekend.mealCount.median}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.weekend.mealCount.iqr}</td>
                <td className="py-2.5 px-4 tabular-nums">{baseline.overall.mealCount.mad}</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-ec-forest">Longest daytime inactivity</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekday.longestInactivityMinutes.median)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekday.longestInactivityMinutes.iqr)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekend.longestInactivityMinutes.median)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.weekend.longestInactivityMinutes.iqr)} min</td>
                <td className="py-2.5 px-4 tabular-nums">{Math.round(baseline.overall.longestInactivityMinutes.mad)} min</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Activity category baseline grid */}
      <Card className="p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-ec-forest">
          Daily Median Frequency by Activity Category
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {(Object.entries(baseline.categoryDailyMedian) as Array<[ActivityCategory, number]>).map(
            ([cat, med]) => (
              <div key={cat} className="rounded-lg border border-ec-border bg-ec-bg p-3">
                <span className="text-[11px] text-ec-muted block truncate">
                  {ACTIVITY_LABELS[cat]}
                </span>
                <span className="font-display text-lg font-semibold text-ec-forest tabular-nums">
                  {med}
                </span>
                <span className="text-[10px] text-ec-muted ml-1">/day</span>
              </div>
            )
          )}
        </div>
      </Card>

      {/* Explicit 4-Layer Explainability Separation */}
      {layers ? (
        <Card className="p-5 space-y-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ec-forest">
              4-Layer Evidence Separation (Non-Diagnostic)
            </h2>
            <p className="text-xs text-ec-muted">
              Strictly separates raw observations, mathematical deviations, model interpretation, and human-reviewed conclusions.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-ec-border bg-ec-bg p-3.5 space-y-1">
              <p className="font-semibold text-ec-teal uppercase text-[10px] tracking-wider">1. Observed events</p>
              <p className="text-ec-ink font-medium">{layers.observedEvents.totalEventsToday} events today</p>
              <p className="text-ec-muted">Wake {formatMinutesToClock(layers.observedEvents.wakeMinute)} · {layers.observedEvents.mealCount} meals · {layers.observedEvents.nighttimeVisits} night visits</p>
            </div>
            <div className="rounded-lg border border-ec-border bg-ec-bg p-3.5 space-y-1">
              <p className="font-semibold text-ec-tulsi-dark uppercase text-[10px] tracking-wider">2. What changed</p>
              <p className="text-ec-ink font-medium">{layers.computedDeviations.length} notable note(s)</p>
              <p className="text-ec-muted">
                {layers.computedDeviations.length > 0
                  ? layers.computedDeviations.map((d) => d.type.replace(/_/g, " ")).join("; ")
                  : "Everything looks within their usual day"}
              </p>
            </div>
            <div className="rounded-lg border border-ec-border bg-ec-bg p-3.5 space-y-1">
              <p className="font-semibold text-ec-tulsi-dark uppercase text-[10px] tracking-wider">3. Plain summary</p>
              <p className="text-ec-ink font-medium">{layers.modelInterpretations.lotarLabel}</p>
              <p className="text-ec-muted">{layers.modelInterpretations.suppressedDeviationsCount} expected note(s) set aside</p>
            </div>
            <div className="rounded-lg border border-ec-border bg-ec-bg p-3.5 space-y-1">
              <p className="font-semibold text-ec-teal uppercase text-[10px] tracking-wider">4. Human conclusions</p>
              <p className="text-ec-ink font-medium">{layers.humanReviewedConclusions.length} caregiver review(s)</p>
              <p className="text-ec-muted">
                {layers.humanReviewedConclusions.length > 0
                  ? `${layers.humanReviewedConclusions[0].status}: ${layers.humanReviewedConclusions[0].resolutionNote ?? layers.humanReviewedConclusions[0].title}`
                  : "No human conclusions recorded yet"}
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Future AI Architecture Roadmap */}
      <Card className="p-5 space-y-3 bg-ec-sand-soft/50 border-ec-sand">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
            <Cpu className="h-4 w-4 text-ec-teal" />
            Research-Stage AI Architecture Roadmap
          </h2>
          <Badge variant="amber">Modular Interfaces Ready · Not Deployed</Badge>
        </div>
        <p className="text-xs text-ec-muted leading-relaxed">
          ElderCare intentionally uses explainable robust statistics (median, IQR, MAD, cosine regularity, linear slope, Cohen&apos;s d) until longitudinal real-world consented datasets justify higher-complexity models. Python interface stubs reside in <code className="bg-white px-1 rounded border border-ec-border">ai-service/</code>.
        </p>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-ec-ink">
          {futureRoadmap.map((item) => (
            <li key={item} className="flex items-start gap-2 bg-white rounded-lg border border-ec-border px-3 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ec-amber mt-1.5 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Card>

      <ClinicalCautionBanner />
    </div>
  );
}
