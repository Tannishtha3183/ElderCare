"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ShieldCheck, Stethoscope } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  ClinicalCautionBanner,
  EmptyState,
  LoadingState,
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import {
  LotarActivityChart,
  RegularityTrendChart,
} from "@/components/Charts";
import type { AnomalyFinding, LotarAnalysis } from "@/lib/types";
import { ACTIVITY_LABELS, formatDateTime, formatMinutesToClock } from "@/lib/utils";

interface EventMini {
  eventId: string;
  timestamp: string;
  activityCategory: keyof typeof ACTIVITY_LABELS;
  room: string | null;
  sourceDevice: string;
  confidence: number;
  provenance: string;
}

export default function ClinicianDashboardPage() {
  const router = useRouter();
  const {
    user,
    residents,
    withheldByConsentCount,
    selectedResident,
    setSelectedResidentId,
    refreshKey,
    notify,
  } = useApp();
  const { t } = useLanguage();
  const [lotar, setLotar] = useState<LotarAnalysis | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyFinding[]>([]);
  const [events, setEvents] = useState<EventMini[]>([]);
  const [generating, setGenerating] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!selectedResident) return;
    const [aRes, eRes] = await Promise.all([
      fetch(`/api/residents/${selectedResident.id}/analysis?windowDays=15`, {
        cache: "no-store",
      }),
      fetch(`/api/residents/${selectedResident.id}/events?limit=25`, {
        cache: "no-store",
      }),
    ]);
    if (aRes.ok) {
      const d = await aRes.json();
      setLotar(d.analysis?.lotar ?? null);
      setAnomalies(d.analysis?.anomalies ?? []);
    }
    if (eRes.ok) {
      const e = await eRes.json();
      setEvents(e.events ?? []);
    }
  }, [selectedResident]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, refreshKey]);

  const handleGenerateClinicianReport = async () => {
    if (!selectedResident) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: selectedResident.id,
          reportType: "clinician_review",
          windowDays: 15,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        notify(d.error ?? "Failed to create report.", "error");
        return;
      }
      notify("Structured non-diagnostic clinician review saved to Reports.");
      router.push("/app/reports");
    } finally {
      setGenerating(false);
    }
  };

  if (!selectedResident) {
    return (
      <EmptyState
        icon={<Stethoscope className="h-5 w-5 text-ec-teal" />}
        title="No consented resident summaries"
        description="Clinicians can view ONLY residents who have explicitly enabled clinician_sharing consent."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("common.doctorView")}
        title={t("page.clinician.title")}
        description={t("page.clinician.desc")}
        actions={
          <>
            <SimulatedBadge />
            <Button
              size="sm"
              variant="primary"
              disabled={generating}
              onClick={handleGenerateClinicianReport}
            >
              <FileText className="h-3.5 w-3.5" />
              {generating ? t("common.loading") : t("doc.createReport")}
            </Button>
          </>
        }
      />

      {user.role === "clinician" && withheldByConsentCount > 0 ? (
        <div className="rounded-xl border border-[#DFC798] bg-ec-amber-soft px-4 py-3 text-xs text-[#785116] flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Privacy setting active:</strong> {withheldByConsentCount} patient record is hidden because doctor sharing is currently turned off.
          </span>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ec-border">
          <h2 className="font-display text-base font-semibold text-ec-teak">
            {t("doc.tableTitle")}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ec-bg border-b border-ec-border text-ec-muted">
              <tr>
                <th className="py-2.5 px-4 font-medium">{t("doc.colName")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colHistory")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colWake")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colMatch")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colNotes")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colSummary")}</th>
                <th className="py-2.5 px-4 font-medium">{t("doc.colView")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ec-border">
              {residents.map((r) => (
                <tr
                  key={r.id}
                  className={
                    r.id === selectedResident.id ? "bg-ec-sage-soft/40" : "hover:bg-ec-bg/60"
                  }
                >
                  <td className="py-2.5 px-4 font-medium text-ec-forest whitespace-nowrap">
                    {r.name}{" "}
                    <span className="text-[11px] text-ec-muted font-normal">
                      ({r.code} · {r.age}y)
                    </span>
                  </td>
                  <td className="py-2.5 px-4 capitalize whitespace-nowrap">
                    {r.summary?.sufficiency} ({r.summary?.daysAnalyzed}d)
                  </td>
                  <td className="py-2.5 px-4 tabular-nums whitespace-nowrap">
                    {formatMinutesToClock(r.summary?.latestWakeMinute)} /{" "}
                    {formatMinutesToClock(r.summary?.baselineWakeMinute)}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums font-semibold">
                    {r.summary?.regularityIndexPct ?? 0}%
                  </td>
                  <td className="py-2.5 px-4">
                    {r.summary?.anomalyCount ?? 0} active
                  </td>
                  <td className="py-2.5 px-4">
                    <Badge
                      variant={
                        r.summary?.lotarSeverity === "high"
                          ? "coral"
                          : r.summary?.lotarSeverity === "medium"
                            ? "amber"
                            : "sage"
                      }
                    >
                      {r.summary?.lotarLabel ?? "—"}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4">
                    <Button
                      size="sm"
                      variant={r.id === selectedResident.id ? "primary" : "outline"}
                      onClick={() => setSelectedResidentId(r.id)}
                    >
                      {r.id === selectedResident.id ? "Inspecting" : "Inspect"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Analytical charts */}
      {lotar ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-display text-base font-semibold text-ec-forest">
                15-Day Activity Trend — {selectedResident.name}
              </h2>
              <Badge variant="outline">Confidence {lotar.confidence}%</Badge>
            </div>
            <LotarActivityChart series={lotar.dailySeries} height={260} />
          </Card>
          <Card className="lg:col-span-5 p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ec-forest">
              Routine Regularity Index
            </h2>
            <RegularityTrendChart series={lotar.dailySeries} height={260} />
          </Card>
        </div>
      ) : (
        <LoadingState />
      )}

      {/* IADL Deviation Matrix & Chronological Event Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-ec-teak">
            {t("doc.recentChanges")}
          </h2>
          {anomalies.length === 0 ? (
            <p className="text-xs text-ec-muted py-4">
              No short-term deviations flagged on the latest day.
            </p>
          ) : (
            <div className="space-y-2.5">
              {anomalies.map((a) => (
                <div key={a.id} className="rounded-lg border border-ec-border bg-ec-bg p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ec-forest">{a.title}</span>
                    <Badge variant={a.suppressed ? "neutral" : "amber"} className="text-[10px]">
                      z = {a.robustZ}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-ec-muted leading-relaxed">{a.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            Recent Chronological Evidence (25 events)
          </h2>
          <div className="max-h-72 overflow-y-auto divide-y divide-ec-border text-xs">
            {events.map((e) => (
              <div key={e.eventId} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium text-ec-forest">
                    {ACTIVITY_LABELS[e.activityCategory] ?? e.activityCategory}
                  </span>
                  <span className="block text-[10px] text-ec-muted">
                    {e.room ?? "—"} · {e.sourceDevice}
                  </span>
                </div>
                <span className="text-[11px] text-ec-muted tabular-nums shrink-0">
                  {formatDateTime(e.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <ClinicalCautionBanner />
    </div>
  );
}
