"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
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
import { formatDateTime } from "@/lib/utils";

interface ReportItem {
  id: string;
  residentId: string;
  reportType: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
  resident: { code: string; name: string };
  summary: {
    disclaimer?: string;
    regularityIndexPct?: number;
    baselineRegularityPct?: number;
    lotarLabel?: string;
    lotarConfidence?: number;
    daysAnalyzed?: number;
    metrics?: Array<{
      label: string;
      baselineMean: number;
      recentMean: number;
      deltaPercent: number;
      concernLevel: string;
    }>;
    anomaliesSummary?: Array<{
      title: string;
      severity: string;
      explanation: string;
    }>;
  };
}

const REPORT_TYPE_LABEL: Record<string, string> = {
  weekly_caregiver: "7-day family summary",
  lotar_15_day: "15-day routine report",
  clinician_review: "Doctor summary",
  data_export: "Saved export",
};

export default function ReportsPage() {
  const { selectedResident, refreshKey, notify } = useApp();
  const { t } = useLanguage();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [reportType, setReportType] = useState<
    "weekly_caregiver" | "lotar_15_day" | "clinician_review"
  >("lotar_15_day");
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const list = (d.reports ?? []) as ReportItem[];
        setReports(list);
        setSelectedId((prev) =>
          prev && list.some((r) => r.id === prev) ? prev : list[0]?.id ?? ""
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleGenerate = async () => {
    if (!selectedResident) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: selectedResident.id,
          reportType,
          windowDays: reportType === "weekly_caregiver" ? 7 : 15,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Could not create report.", "error");
        return;
      }
      await load();
      setSelectedId(d.report.id);
      notify("Your new report is ready to download as PDF or CSV.");
    } finally {
      setGenerating(false);
    }
  };

  const selected = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.reports")}
        title={t("page.reports.title")}
        description={t("page.reports.desc")}
        actions={<SimulatedBadge />}
      />

      <Card className="p-5 flex flex-col sm:flex-row sm:items-end gap-3 no-print">
        <div className="flex-1 space-y-1">
          <label htmlFor="report-type" className="text-xs font-medium text-ec-ink block">
            {t("rep.chooseFor")} {selectedResident?.name ?? ""}
          </label>
          <select
            id="report-type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as typeof reportType)}
            className="w-full h-10 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
          >
            <option value="weekly_caregiver">{t("rep.opt7")}</option>
            <option value="lotar_15_day">{t("rep.opt15")}</option>
            <option value="clinician_review">{t("rep.optDoctor")}</option>
          </select>
        </div>
        <Button
          size="md"
          disabled={!selectedResident || generating}
          onClick={handleGenerate}
        >
          <FileText className="h-4 w-4" />
          {generating ? t("common.loading") : t("page.reports.create")}
        </Button>
      </Card>

      {loading ? (
        <LoadingState label="Loading saved reports…" />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title={t("rep.emptyTitle")}
          description={t("rep.emptyDesc")}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2 no-print">
            {reports.map((rep) => (
              <button
                key={rep.id}
                onClick={() => setSelectedId(rep.id)}
                className={`w-full text-left rounded-xl border p-4 cursor-pointer transition-colors space-y-1 ${
                  selected?.id === rep.id
                    ? "bg-ec-surface-pure border-ec-teak shadow-xs"
                    : "bg-ec-surface border-ec-border hover:border-ec-sand"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[11px]">
                    {rep.reportType === "weekly_caregiver"
                      ? t("rep.opt7")
                      : rep.reportType === "lotar_15_day"
                        ? t("rep.opt15")
                        : rep.reportType === "clinician_review"
                          ? t("rep.optDoctor")
                          : REPORT_TYPE_LABEL[rep.reportType] ?? "Summary"}
                  </Badge>
                  <span className="text-[11px] text-ec-muted">{rep.resident.name}</span>
                </div>
                <p className="text-sm font-semibold text-ec-teak leading-snug">
                  {rep.title}
                </p>
                <p className="text-xs text-ec-muted">
                  {formatDateTime(rep.createdAt)}
                </p>
              </button>
            ))}
          </div>

          {selected ? (
            <Card className="lg:col-span-8 p-6 space-y-5 bg-ec-surface-pure">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ec-border pb-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ec-tulsi-dark">
                    ElderCare Routine Summary
                  </p>
                  <h2 className="font-display text-xl font-semibold text-ec-teak">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-ec-muted">
                    Dates: {selected.periodStart} to {selected.periodEnd} · Created {formatDateTime(selected.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 no-print">
                  <a
                    href={`/api/reports/${selected.id}/export?format=csv`}
                    download
                  >
                    <Button size="sm" variant="outline">
                      <Download className="h-3.5 w-3.5" />
                      {t("common.downloadCsv")}
                    </Button>
                  </a>
                  <a
                    href={`/api/reports/${selected.id}/export?format=pdf`}
                    download
                  >
                    <Button size="sm" variant="primary">
                      <Download className="h-3.5 w-3.5" />
                      {t("common.downloadPdf")}
                    </Button>
                  </a>
                </div>
              </div>

              {selected.summary.regularityIndexPct !== undefined ? (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-ec-bg p-3.5 border border-ec-border">
                    <span className="text-xs text-ec-muted block">{t("rep.dailyMatch")}</span>
                    <span className="font-display text-2xl font-semibold text-ec-teak">
                      {selected.summary.regularityIndexPct}%
                    </span>
                  </div>
                  <div className="rounded-xl bg-ec-bg p-3.5 border border-ec-border">
                    <span className="text-xs text-ec-muted block">{t("rep.daysChecked")}</span>
                    <span className="font-display text-2xl font-semibold text-ec-teak">
                      {selected.summary.daysAnalyzed ?? "—"}
                    </span>
                  </div>
                  <div className="rounded-xl bg-ec-bg p-3.5 border border-ec-border">
                    <span className="text-xs text-ec-muted block">{t("rep.patternNote")}</span>
                    <span className="font-display text-base font-semibold text-ec-tulsi-dark leading-tight block mt-1">
                      {selected.summary.lotarLabel ?? "Steady"}
                    </span>
                  </div>
                </div>
              ) : null}

              {selected.summary.metrics && selected.summary.metrics.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-ec-border rounded-xl overflow-hidden">
                    <thead className="bg-ec-bg text-ec-muted border-b border-ec-border">
                      <tr>
                        <th className="py-2.5 px-3">{t("rep.colActivity")}</th>
                        <th className="py-2.5 px-3">{t("rep.colUsual")}</th>
                        <th className="py-2.5 px-3">{t("rep.colRecent")}</th>
                        <th className="py-2.5 px-3">{t("rep.colChange")}</th>
                        <th className="py-2.5 px-3">{t("rep.colStatus")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ec-border">
                      {selected.summary.metrics.map((m) => (
                        <tr key={m.label}>
                          <td className="py-2.5 px-3 font-medium text-ec-teak">{m.label}</td>
                          <td className="py-2.5 px-3 tabular-nums">{m.baselineMean}</td>
                          <td className="py-2.5 px-3 tabular-nums">{m.recentMean}</td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {m.deltaPercent >= 0 ? "+" : ""}{m.deltaPercent}%
                          </td>
                          <td className="py-2.5 px-3 capitalize">{m.concernLevel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {selected.summary.anomaliesSummary && selected.summary.anomaliesSummary.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-ec-teak">{t("rep.notableChanges")}</h3>
                  {selected.summary.anomaliesSummary.map((a, i) => (
                    <div key={i} className="rounded-xl bg-ec-bg border border-ec-border p-3.5 text-xs space-y-1">
                      <p className="font-semibold text-ec-teak">{a.title}</p>
                      <p className="text-ec-muted leading-relaxed">{a.explanation}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              <ClinicalCautionBanner compact />
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
