"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  Tag,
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
  PageHeader,
  SimulatedBadge,
} from "@/components/ui";
import {
  ALERT_CATEGORIES,
  CONTEXT_TAGS,
  type AlertCategory,
  type ContextTag,
} from "@/lib/types";
import {
  ALERT_CATEGORY_LABELS,
  CONTEXT_TAG_LABELS,
  formatDateTime,
  SEVERITY_STYLES,
} from "@/lib/utils";

interface AlertRecord {
  id: string;
  residentId: string;
  category: AlertCategory;
  severity: keyof typeof SEVERITY_STYLES;
  status: string;
  title: string;
  relevantActivity: string;
  timestamp: string;
  historicalComparison: string;
  confidence: number;
  reasonForDetection: string;
  supportingSensors: string[];
  recommendedAction: string;
  mitigationTags: string[];
  suppressed: boolean;
  mutedByPreference?: boolean;
  suppressionReason: string | null;
  snoozedUntil: string | null;
  contextLabel: string | null;
  resolutionNote: string | null;
  resident?: { id: string; name: string; code: string };
}

export default function AlertsPage() {
  const { user, residents, refreshKey, refreshAll, notify } = useApp();
  const { t } = useLanguage();
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [residentFilter, setResidentFilter] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [respectPrefs, setRespectPrefs] = useState<boolean>(false);
  const [includeSuppressed, setIncludeSuppressed] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [contextChoice, setContextChoice] = useState<ContextTag>("visitors");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        residentId: residentFilter,
        category,
        status,
        includeSuppressed: String(includeSuppressed),
        respectPreferences: String(respectPrefs),
      });
      const res = await fetch(`/api/alerts?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.alerts ?? []) as AlertRecord[];
      setAlerts(list);
      setSelectedId((prev) =>
        prev && list.some((a) => a.id === prev) ? prev : list[0]?.id ?? ""
      );
    } finally {
      setLoading(false);
    }
  }, [residentFilter, category, status, includeSuppressed, respectPrefs]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleAction = async (
    alertId: string,
    action: "acknowledge" | "resolve" | "snooze" | "expected" | "reopen"
  ) => {
    setBusyId(alertId);
    try {
      const res = await fetch(`/api/alerts/${alertId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          note: noteInput || undefined,
          snoozeMinutes: action === "snooze" ? 120 : undefined,
          contextTag: action === "expected" ? contextChoice : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? "Unable to update alert.", "error");
        return;
      }
      setNoteInput("");
      await load();
      await refreshAll();
      notify(`Alert marked as ${data.alert?.status ?? action}. Logged to audit history.`);
    } finally {
      setBusyId(null);
    }
  };

  const selected = alerts.find((a) => a.id === selectedId) ?? alerts[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.safetyAlerts")}
        title={t("page.alerts.title")}
        description={t("page.alerts.desc")}
        actions={<SimulatedBadge />}
      />

      <Card className="p-5 editorial-paper border-ec-sand space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ec-tulsi-dark">
          {t("al.bannerEyebrow")}
        </p>
        <h2 className="font-display text-xl font-semibold text-ec-teak">
          {t("al.bannerTitle")}
        </h2>
        <p className="text-sm text-ec-muted leading-relaxed max-w-3xl">
          {t("al.bannerBody")}
        </p>
      </Card>

      {/* Filter Bar */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        {residents.length > 1 ? (
          <select
            value={residentFilter}
            onChange={(e) => setResidentFilter(e.target.value)}
            aria-label="Filter alerts by resident"
            className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
          >
            <option value="all">All residents</option>
            {residents.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
        ) : null}
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter alerts by category"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
        >
          <option value="all">All categories</option>
          {ALERT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {ALERT_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter alerts by status"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
          <option value="snoozed">Snoozed</option>
          <option value="expected">Marked expected</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-ec-muted cursor-pointer">
          <input
            type="checkbox"
            checked={includeSuppressed}
            onChange={(e) => setIncludeSuppressed(e.target.checked)}
            className="rounded border-ec-border-strong accent-ec-forest"
          />
          Show context-filtered
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-ec-muted cursor-pointer">
          <input
            type="checkbox"
            checked={respectPrefs}
            onChange={(e) => setRespectPrefs(e.target.checked)}
            className="rounded border-ec-border-strong accent-ec-forest"
          />
          Apply my notification prefs
        </label>
        <span className="text-xs text-ec-muted ml-auto">
          Showing {alerts.length} alert(s)
        </span>
      </Card>

      {loading ? (
        <LoadingState />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5 text-ec-teal" />}
          title="No alerts match these filters"
          description="Adjust the category or status filter above to inspect other notifications."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Alert List */}
          <div className="lg:col-span-5 space-y-2.5">
            {alerts.map((a) => {
              const st = SEVERITY_STYLES[a.severity] ?? SEVERITY_STYLES.low;
              const isSelected = selected?.id === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? "bg-white border-ec-forest ring-1 ring-ec-forest/15 shadow-xs"
                      : "bg-white border-ec-border hover:border-ec-teal"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.bg} ${st.text} ${st.border}`}>
                      {a.category === "critical_event" ? (
                        <ShieldAlert className="h-2.5 w-2.5" />
                      ) : a.category === "positive_check_in" ? (
                        <Sparkles className="h-2.5 w-2.5" />
                      ) : null}
                      {ALERT_CATEGORY_LABELS[a.category]}
                    </span>
                    <Badge variant={a.status === "open" ? "amber" : "neutral"} className="capitalize text-[10px]">
                      {a.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-ec-forest leading-snug">
                    {a.title}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-ec-muted">
                    <span>{a.resident?.name} · {formatDateTime(a.timestamp)}</span>
                    <span>{a.confidence}%</span>
                  </div>
                  {a.suppressed ? (
                    <p className="text-[10px] text-[#785116] font-medium">
                      Context-filtered by false-positive mitigation
                    </p>
                  ) : null}
                  {a.mutedByPreference ? (
                    <p className="text-[10px] text-ec-muted font-medium">
                      Muted by your notification preferences
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Inspector Drawer */}
          {selected ? (
            <Card className="lg:col-span-7 p-6 space-y-5 lg:sticky lg:top-20">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ec-border pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={selected.severity === "critical" || selected.severity === "high" ? "coral" : selected.severity === "positive" ? "sage" : "amber"}>
                      {ALERT_CATEGORY_LABELS[selected.category]}
                    </Badge>
                    <Badge variant="outline" className="capitalize">
                      Status: {selected.status}
                    </Badge>
                    <Badge variant="neutral">Confidence: {selected.confidence}%</Badge>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-ec-forest pt-1">
                    {selected.title}
                  </h2>
                  <p className="text-xs text-ec-muted">
                    {selected.resident?.name} ({selected.resident?.code}) · {formatDateTime(selected.timestamp)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-lg bg-ec-bg border border-ec-border p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ec-teal block">
                    {t("al.layer1")}
                  </span>
                  <p className="text-ec-ink leading-relaxed">
                    {selected.relevantActivity.replace(/_/g, " ")} observed at {formatDateTime(selected.timestamp)}
                    {selected.supportingSensors.length > 0
                      ? ` via ${selected.supportingSensors.join(", ")}.`
                      : "."}
                  </p>
                </div>

                <div className="rounded-lg bg-ec-bg border border-ec-border p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ec-teal block">
                    {t("al.layer2")}
                  </span>
                  <p className="text-ec-ink leading-relaxed">{selected.historicalComparison}</p>
                </div>

                <div className="rounded-lg bg-ec-bg border border-ec-border p-3.5 space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ec-teal block">
                    {t("al.layer3")}
                  </span>
                  <p className="text-ec-ink leading-relaxed">{selected.reasonForDetection}</p>
                </div>

                {selected.suppressionReason ? (
                  <div className="rounded-lg bg-ec-amber-soft border border-[#DFC798] p-3.5 text-[#785116]">
                    <strong>Note:</strong> {selected.suppressionReason}
                  </div>
                ) : null}

                <div className={`rounded-lg border p-3.5 space-y-1 ${selected.category === "critical_event" ? "bg-ec-coral-soft border-[#DFB6A5]" : "bg-ec-sage-soft/60 border-[#C7D1BA]"}`}>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ec-forest block">
                    {t("al.layer4")}
                  </span>
                  <p className="text-ec-ink leading-relaxed">{selected.recommendedAction}</p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selected.mitigationTags.map((t) => (
                    <Badge key={t} variant="outline" className="text-[10px]">
                      {t}
                    </Badge>
                  ))}
                  {selected.supportingSensors.map((s) => (
                    <Badge key={s} variant="neutral" className="text-[10px]">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Action Controls */}
              {user.role !== "clinician" ? (
                <div className="border-t border-ec-border pt-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={t("al.notePlaceholder")}
                      className="h-9 rounded-lg border border-ec-border-strong bg-white px-3 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <Tag className="h-3.5 w-3.5 text-ec-muted shrink-0" />
                      <select
                        value={contextChoice}
                        onChange={(e) => setContextChoice(e.target.value as ContextTag)}
                        aria-label="Context tag for marking alert expected"
                        className="flex-1 h-9 rounded-lg border border-ec-border-strong bg-white px-2 text-xs"
                      >
                        {CONTEXT_TAGS.map((t) => (
                          <option key={t} value={t}>
                            {CONTEXT_TAG_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busyId === selected.id}
                      onClick={() => handleAction(selected.id, "acknowledge")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t("al.acknowledge")}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === selected.id}
                      onClick={() => handleAction(selected.id, "resolve")}
                    >
                      {t("al.resolve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === selected.id}
                      onClick={() => handleAction(selected.id, "snooze")}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {t("al.snooze")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === selected.id}
                      onClick={() => handleAction(selected.id, "expected")}
                    >
                      {t("al.markExpected")}
                    </Button>
                    {selected.status !== "open" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === selected.id}
                        onClick={() => handleAction(selected.id, "reopen")}
                      >
                        Reopen
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {selected.resolutionNote ? (
                <p className="text-[11px] text-ec-muted bg-ec-bg px-3 py-2 rounded-lg border border-ec-border">
                  Latest note: <span className="text-ec-ink">{selected.resolutionNote}</span>
                </p>
              ) : null}
            </Card>
          ) : null}
        </div>
      )}

      <ClinicalCautionBanner />
    </div>
  );
}
