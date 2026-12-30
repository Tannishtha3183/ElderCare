"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Card,
  ClinicalCautionBanner,
  EmptyState,
  LoadingState,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import type { AnomalyFinding, SystemThresholds } from "@/lib/types";
import { ACTIVITY_LABELS, formatMinutesToClock, SEVERITY_STYLES } from "@/lib/utils";

export default function ShortTermAnomaliesPage() {
  const { selectedResident, refreshKey } = useApp();
  const { t } = useLanguage();
  const [anomalies, setAnomalies] = useState<AnomalyFinding[]>([]);
  const [thresholds, setThresholds] = useState<SystemThresholds | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "active" | "suppressed">("all");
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
      setAnomalies(data.analysis?.anomalies ?? []);
      setThresholds(data.analysis?.thresholds ?? null);
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (!selectedResident || loading) return <LoadingState />;

  const visible = anomalies.filter((a) => {
    if (filterMode === "active") return !a.suppressed;
    if (filterMode === "suppressed") return a.suppressed;
    return true;
  });

  const activeCount = anomalies.filter((a) => !a.suppressed).length;
  const suppressedCount = anomalies.filter((a) => a.suppressed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.patterns15")}
        title={t("page.anomalies.title")}
        description={t("page.anomalies.desc")}
        actions={<SimulatedBadge />}
      />

      {/* Threshold transparency strip */}
      {thresholds ? (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-ec-bg/80">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-ec-muted">
              Difference cutoff: <strong className="text-ec-teak">{thresholds.robustZThreshold}×</strong>
            </span>
            <span className="text-ec-muted">
              IQR multiplier: <strong className="text-ec-forest">{thresholds.iqrMultiplier}×</strong>
            </span>
            <span className="text-ec-muted">
              Delayed wake cutoff: <strong className="text-ec-forest">{thresholds.delayedWakeMinutes} min</strong>
            </span>
            <span className="text-ec-muted">
              Burst window: <strong className="text-ec-forest">{thresholds.repeatedBurstMinCount}+ in {thresholds.repeatedBurstWindowMin}m</strong>
            </span>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                ["all", `All (${anomalies.length})`],
                ["active", `Active (${activeCount})`],
                ["suppressed", `Context-filtered (${suppressedCount})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setFilterMode(k)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  filterMode === k
                    ? "bg-ec-forest text-white"
                    : "bg-white border border-ec-border text-ec-muted hover:text-ec-forest"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      {visible.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-ec-teal" />}
          title="No short-term anomalies in this view"
          description="Today's observed routine falls comfortably inside this resident's personalized weekday/weekend IQR bounds. Try switching the Scenario dropdown to 'Delayed', 'Repeated', or 'Inactivity' to inspect live statistical detection."
        />
      ) : (
        <div className="space-y-4">
          {visible.map((a) => {
            const st = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.low;
            return (
              <Card key={a.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.suppressed ? (
                        <Badge variant="neutral">
                          <Sparkles className="h-3 w-3 text-ec-teal" />
                          Context-filtered
                        </Badge>
                      ) : (
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.bg} ${st.text} ${st.border}`}>
                          {a.severity === "critical" ? (
                            <ShieldAlert className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {st.label}
                        </span>
                      )}
                      <Badge variant="outline">
                        {a.isIsolated ? "Isolated event" : `Repeated (${a.repeatCountInWindow}×)`}
                      </Badge>
                      <Badge variant={a.corroborated ? "teal" : "outline"}>
                        {a.corroborated ? "Multi-source corroborated" : "Single-source"}
                      </Badge>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-ec-forest pt-1">
                      {a.title}
                    </h2>
                    <p className="text-xs text-ec-muted">
                      Activity: {ACTIVITY_LABELS[a.activityCategory]} · Cohort: {a.windowLabel} · Confidence: {a.confidence}%
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 shrink-0 text-center">
                    <div className="rounded-lg bg-ec-bg border border-ec-border px-3 py-2">
                      <span className="text-[10px] text-ec-muted block">Observed</span>
                      <span className="text-xs font-semibold text-ec-forest tabular-nums">
                        {a.observedUnit === "min_of_day"
                          ? formatMinutesToClock(a.observedValue)
                          : `${a.observedValue} ${a.observedUnit === "events_in_window" ? "" : a.observedUnit}`}
                      </span>
                    </div>
                    <div className="rounded-lg bg-ec-bg border border-ec-border px-3 py-2">
                      <span className="text-[10px] text-ec-muted block">Median</span>
                      <span className="text-xs font-semibold text-ec-forest tabular-nums">
                        {a.observedUnit === "min_of_day"
                          ? formatMinutesToClock(a.baselineMedian)
                          : a.baselineMedian}
                      </span>
                    </div>
                    <div className="rounded-lg bg-ec-bg border border-ec-border px-3 py-2">
                      <span className="text-[10px] text-ec-muted block">Change</span>
                      <span className="text-xs font-semibold text-ec-forest tabular-nums">
                        {a.robustZ}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-ec-bg p-4 space-y-2 border border-ec-border">
                  <p className="text-xs font-semibold text-ec-forest">Why this was flagged</p>
                  <p className="text-xs text-ec-ink leading-relaxed">{a.explanation}</p>
                  <p className="text-[11px] font-mono text-ec-muted pt-1 border-t border-ec-border">
                    Formula: {a.formulaNote}
                  </p>
                </div>

                {a.suppressed && a.suppressionReason ? (
                  <div className="rounded-lg bg-ec-amber-soft/70 border border-[#DFC798] px-3.5 py-2.5 text-xs text-[#785116]">
                    <strong>False-positive mitigation:</strong> {a.suppressionReason}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-ec-muted">
                  <span className="font-medium text-ec-ink">Supporting adapters:</span>
                  {a.supportingSources.map((src) => (
                    <Badge key={src} variant="outline" className="text-[10px]">
                      {src}
                    </Badge>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ClinicalCautionBanner />
    </div>
  );
}
