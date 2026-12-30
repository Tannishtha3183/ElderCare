"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import { LanguageGridPicker } from "@/components/LanguageSelector";
import {
  Badge,
  Button,
  Card,
  LoadingState,
  PageHeader,
} from "@/components/ui";
import type { SystemThresholds } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

interface AuditLogRow {
  id: string;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export default function SettingsAndAuditPage() {
  const { user, selectedResident, refreshKey, refreshAll, notify } = useApp();
  const { t } = useLanguage();
  const [config, setConfig] = useState<SystemThresholds | null>(null);
  const [canEditConfig, setCanEditConfig] = useState(false);
  const [configScope, setConfigScope] = useState<string>("resident_isolated");
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [outcomeFilter, setOutcomeFilter] = useState("all");
  const [textSize, setTextSize] = useState<"normal" | "large" | "xlarge">("normal");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("eldercare_text_size");
      if (saved === "large" || saved === "xlarge" || saved === "normal") {
        setTextSize(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  const applyTextSize = (size: "normal" | "large" | "xlarge") => {
    setTextSize(size);
    document.documentElement.setAttribute("data-text-size", size);
    try {
      localStorage.setItem("eldercare_text_size", size);
    } catch {
      // ignore
    }
    notify(`Text size set to ${size === "xlarge" ? "Extra Large" : size === "large" ? "Large" : "Standard"}.`);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = selectedResident
        ? `/api/settings?residentId=${encodeURIComponent(selectedResident.id)}`
        : "/api/settings";
      const [cRes, aRes] = await Promise.all([
        fetch(qs, { cache: "no-store" }),
        fetch(`/api/audit?outcome=${outcomeFilter}&limit=80`, { cache: "no-store" }),
      ]);
      if (cRes.ok) {
        const c = await cRes.json();
        setConfig(c.config);
        setCanEditConfig(Boolean(c.canEdit));
        setConfigScope(c.scope ?? "resident_isolated");
      }
      if (aRes.ok) {
        const a = await aRes.json();
        setLogs(a.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [outcomeFilter, selectedResident]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || !selectedResident) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...config, residentId: selectedResident.id }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Failed to update thresholds.", "error");
        return;
      }
      await refreshAll();
      await load();
      notify(`Thresholds saved exclusively for ${selectedResident.name} (other households unaffected).`);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("common.language")}
        title={t("page.settings.title")}
        description={t("page.settings.desc")}
      />

      {/* 12-Language Picker */}
      <Card className="p-6 editorial-paper border-ec-sand space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-ec-teak">
            {t("page.settings.langTitle")}
          </h2>
          <p className="text-sm text-ec-muted">
            {t("page.settings.langDesc")} (12 languages including English, हिन्दी, বাংলা, मराठी, తెలుగు, தமிழ், ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ, اردو, Español.)
          </p>
        </div>
        <LanguageGridPicker />
      </Card>

      {/* Reading Comfort & Accessibility Controls */}
      <Card className="p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-ec-teak">
            {t("page.settings.textTitle")}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["normal", t("page.settings.sizeStandard")],
                ["large", t("page.settings.sizeLarge")],
                ["xlarge", t("page.settings.sizeXLarge")],
              ] as const
            ).map(([k, lbl]) => (
              <Button
                key={k}
                type="button"
                size="sm"
                variant={textSize === k ? "primary" : "outline"}
                onClick={() => applyTextSize(k)}
              >
                {lbl}
              </Button>
            ))}
          </div>

          <div className="rounded-xl bg-ec-bg border border-ec-border p-4 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ec-tulsi-dark">
              {t("page.settings.previewLabel")}
            </p>
            <p className="font-display text-lg font-semibold text-ec-teak">
              {t("page.settings.previewHead")}
            </p>
            <p className="text-sm text-ec-muted leading-relaxed">
              {t("page.settings.previewBody")}
            </p>
          </div>
        </div>
      </Card>

      {/* Configurable Engine Thresholds */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-ec-teal" />
              {t("set.sensitivityTitle")}
              {selectedResident ? ` — ${selectedResident.name}` : ""}
            </h2>
            <p className="text-xs text-ec-muted mt-0.5">
              {t("set.sensitivityDesc")}
            </p>
          </div>
          {!canEditConfig ? (
            <Badge variant="outline">Read-only (primary caregiver or resident required)</Badge>
          ) : null}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Sensitivity level
              </label>
              <input
                type="number"
                step="0.1"
                min="1.5"
                max="5.0"
                disabled={!canEditConfig}
                value={config.robustZThreshold}
                onChange={(e) =>
                  setConfig({ ...config, robustZThreshold: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                IQR multiplier (k)
              </label>
              <input
                type="number"
                step="0.1"
                min="1.0"
                max="3.0"
                disabled={!canEditConfig}
                value={config.iqrMultiplier}
                onChange={(e) =>
                  setConfig({ ...config, iqrMultiplier: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Delayed wake cutoff (min)
              </label>
              <input
                type="number"
                min="20"
                max="180"
                disabled={!canEditConfig}
                value={config.delayedWakeMinutes}
                onChange={(e) =>
                  setConfig({ ...config, delayedWakeMinutes: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Look-back days
              </label>
              <select
                disabled={!canEditConfig}
                value={config.lotarWindowDays}
                onChange={(e) =>
                  setConfig({ ...config, lotarWindowDays: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              >
                <option value={7}>7 days</option>
                <option value={15}>15 days (default)</option>
                <option value={30}>30 days</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Burst window (min)
              </label>
              <input
                type="number"
                min="30"
                max="240"
                disabled={!canEditConfig}
                value={config.repeatedBurstWindowMin}
                onChange={(e) =>
                  setConfig({ ...config, repeatedBurstWindowMin: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Burst min events
              </label>
              <input
                type="number"
                min="2"
                max="12"
                disabled={!canEditConfig}
                value={config.repeatedBurstMinCount}
                onChange={(e) =>
                  setConfig({ ...config, repeatedBurstMinCount: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Min corroboration sources
              </label>
              <input
                type="number"
                min="1"
                max="5"
                disabled={!canEditConfig}
                value={config.minCorroborationSources}
                onChange={(e) =>
                  setConfig({ ...config, minCorroborationSources: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ec-ink block">
                Aggregation bucket (min)
              </label>
              <select
                disabled={!canEditConfig}
                value={config.aggregationIntervalMin}
                onChange={(e) =>
                  setConfig({ ...config, aggregationIntervalMin: Number(e.target.value) })
                }
                className="w-full h-9.5 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
              >
                <option value={5}>5 min (default)</option>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
              </select>
            </div>
          </div>

          {canEditConfig ? (
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? t("common.loading") : t("set.saveThresholds")}
              </Button>
            </div>
          ) : null}
        </form>
      </Card>

      {/* Immutable Audit History */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ec-border flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-ec-teal" />
            {t("set.auditTitle")} ({logs.length})
          </h2>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            aria-label={t("set.auditTitle")}
            className="h-8 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
          >
            <option value="all">{t("set.allOutcomes")}</option>
            <option value="success">Success</option>
            <option value="denied">Denied</option>
            <option value="error">Error</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ec-bg border-b border-ec-border text-ec-muted">
              <tr>
                <th className="py-2.5 px-4 font-medium">{t("set.colTime")}</th>
                <th className="py-2.5 px-4 font-medium">{t("set.colActor")}</th>
                <th className="py-2.5 px-4 font-medium">{t("set.colAction")}</th>
                <th className="py-2.5 px-4 font-medium">Resource</th>
                <th className="py-2.5 px-4 font-medium">{t("set.colOutcome")}</th>
                <th className="py-2.5 px-4 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ec-border">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-ec-bg/50">
                  <td className="py-2.5 px-4 whitespace-nowrap tabular-nums text-ec-muted">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="font-medium text-ec-forest">
                      {l.actorName ?? "System"}
                    </span>
                    <span className="block text-[10px] text-ec-muted capitalize">
                      {l.actorRole ?? "system"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-ec-ink">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-4 text-ec-muted">{l.resourceType}</td>
                  <td className="py-2.5 px-4">
                    <Badge
                      variant={
                        l.outcome === "denied" || l.outcome === "error"
                          ? "coral"
                          : "sage"
                      }
                      className="text-[10px]"
                    >
                      {l.outcome}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-4 text-[11px] text-ec-muted max-w-xs truncate">
                    {JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
