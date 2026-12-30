"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, MapPin, ShieldCheck, Tag } from "lucide-react";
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
import {
  CONTEXT_TAG_LABELS,
  formatMinutesToClock,
  SCENARIO_META,
} from "@/lib/utils";
import { CONTEXT_TAGS, type ContextTag } from "@/lib/types";

export default function ResidentsPage() {
  const {
    user,
    residents,
    loadingResidents,
    setSelectedResidentId,
    refreshAll,
    notify,
  } = useApp();
  const { t } = useLanguage();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [prefEdits, setPrefEdits] = useState<
    Record<
      string,
      {
        notes: string;
        preferredWakeWindow: string;
        preferredSleepWindow: string;
        weekendWakeOffset: string;
      }
    >
  >({});

  useEffect(() => {
    const map: typeof prefEdits = {};
    for (const r of residents) {
      map[r.id] = {
        notes: r.notes,
        preferredWakeWindow: r.baselinePreferences?.preferredWakeWindow ?? "",
        preferredSleepWindow: r.baselinePreferences?.preferredSleepWindow ?? "",
        weekendWakeOffset: r.baselinePreferences?.weekendWakeOffset ?? "",
      };
    }
    setPrefEdits(map);
  }, [residents]);

  if (loadingResidents) return <LoadingState />;

  const toggleContextTag = async (residentId: string, currentTags: string[], tag: ContextTag) => {
    setUpdatingId(residentId);
    try {
      const nextTags = currentTags.includes(tag)
        ? currentTags.filter((t) => t !== tag)
        : [...currentTags, tag];
      const res = await fetch(`/api/residents/${residentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeContexts: nextTags }),
      });
      if (!res.ok) {
        const d = await res.json();
        notify(d.error ?? "Unable to update context flags.", "error");
        return;
      }
      await refreshAll();
      notify(`Context flag "${CONTEXT_TAG_LABELS[tag]}" ${currentTags.includes(tag) ? "removed" : "applied"} — false-positive mitigation re-evaluated.`);
    } finally {
      setUpdatingId(null);
    }
  };

  const savePreferences = async (residentId: string) => {
    setUpdatingId(residentId);
    const edit = prefEdits[residentId];
    if (!edit) return;
    try {
      const res = await fetch(`/api/residents/${residentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: edit.notes,
          baselinePreferences: {
            preferredWakeWindow: edit.preferredWakeWindow,
            preferredSleepWindow: edit.preferredSleepWindow,
            weekendWakeOffset: edit.weekendWakeOffset,
          },
        }),
      });
      const d = await res.json();
      if (res.ok) {
        await refreshAll();
        notify("Resident schedule preferences and note saved.");
      } else {
        notify(d.error ?? "Failed to save preferences.", "error");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.familyMembers")}
        title={t("page.residents.title")}
        description={t("page.residents.desc")}
        actions={<SimulatedBadge />}
      />

      <div className="grid grid-cols-1 gap-6">
        {residents.map((r) => (
          <Card key={r.id} className="p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-ec-border pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-semibold text-ec-forest">
                    {r.name}
                  </h2>
                  <Badge variant="outline">{r.code}</Badge>
                  <Badge variant="sage">Age {r.age}</Badge>
                  <Badge
                    variant={
                      r.clinicianSharingEnabled ? "teal" : "amber"
                    }
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {r.clinicianSharingEnabled
                      ? t("res.doctorOn")
                      : t("res.doctorOff")}
                  </Badge>
                </div>
                <p className="text-xs text-ec-muted flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {r.residenceType} · Timezone: {r.timezone} · Retention: {r.dataRetentionDays}d
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/app/timeline"
                  onClick={() => setSelectedResidentId(r.id)}
                >
                  <Button variant="outline" size="sm">
                    {t("res.viewTimeline")}
                  </Button>
                </Link>
                <Link
                  href="/app/trends"
                  onClick={() => setSelectedResidentId(r.id)}
                >
                  <Button variant="primary" size="sm">
                    {t("res.viewPattern")}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Schedule Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-lg bg-ec-bg p-3.5 border border-ec-border">
                <span className="text-[11px] text-ec-muted block">Preferred wake</span>
                <span className="text-sm font-semibold text-ec-forest">
                  {r.baselinePreferences?.preferredWakeWindow ?? "—"}
                </span>
                <span className="text-[10px] text-ec-muted block mt-0.5">
                  Weekend {r.baselinePreferences?.weekendWakeOffset ?? "+0m"}
                </span>
              </div>
              <div className="rounded-lg bg-ec-bg p-3.5 border border-ec-border">
                <span className="text-[11px] text-ec-muted block">Observed wake median</span>
                <span className="text-sm font-semibold text-ec-forest">
                  {formatMinutesToClock(r.summary?.baselineWakeMinute)}
                </span>
                <span className="text-[10px] text-ec-muted block mt-0.5">
                  Today: {formatMinutesToClock(r.summary?.latestWakeMinute)}
                </span>
              </div>
              <div className="rounded-lg bg-ec-bg p-3.5 border border-ec-border">
                <span className="text-[11px] text-ec-muted block">Active scenario</span>
                <span className="text-sm font-semibold text-ec-forest">
                  {SCENARIO_META[r.activeScenario]?.shortLabel}
                </span>
                <span className="text-[10px] text-ec-muted block mt-0.5">
                  {r.activeDeviceCount} simulated adapters on
                </span>
              </div>
              <div className="rounded-lg bg-ec-bg p-3.5 border border-ec-border">
                <span className="text-[11px] text-ec-muted block">Data sufficiency</span>
                <span className="text-sm font-semibold text-ec-teal capitalize">
                  {r.summary?.sufficiency ?? "—"} ({r.summary?.daysAnalyzed ?? 0}d)
                </span>
                <span className="text-[10px] text-ec-muted block mt-0.5">
                  Regularity {r.summary?.regularityIndexPct ?? 0}%
                </span>
              </div>
            </div>

            {/* False-positive mitigation context flags */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ec-forest flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-ec-teal" />
                Active Context Exceptions (False-Positive Mitigation)
              </p>
              <div className="flex flex-wrap gap-2">
                {CONTEXT_TAGS.map((tag) => {
                  const active = r.activeContexts.includes(tag);
                  return (
                    <button
                      key={tag}
                      disabled={user.role === "clinician" || updatingId === r.id}
                      onClick={() => toggleContextTag(r.id, r.activeContexts, tag)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? "bg-ec-amber-soft border-[#DFC798] text-[#785116]"
                          : "bg-white border-ec-border text-ec-muted hover:border-ec-teal hover:text-ec-forest"
                      }`}
                    >
                      {active ? <Check className="h-3 w-3" /> : null}
                      {CONTEXT_TAG_LABELS[tag]}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ec-muted">
                Toggle temporary exceptions like visitors, travel, meditation, or long showers to transparently contextualize deviations instead of triggering false alerts.
              </p>
            </div>

            {/* Editable Routine Preferences & Notes */}
            <div className="space-y-3 pt-2 border-t border-ec-border">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-ec-muted block">
                    Preferred wake window
                  </label>
                  <input
                    value={prefEdits[r.id]?.preferredWakeWindow ?? ""}
                    disabled={user.role === "clinician"}
                    onChange={(e) =>
                      setPrefEdits((prev) => ({
                        ...prev,
                        [r.id]: { ...prev[r.id], preferredWakeWindow: e.target.value },
                      }))
                    }
                    placeholder="06:30 – 07:15"
                    className="w-full h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs disabled:bg-ec-bg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-ec-muted block">
                    Preferred sleep window
                  </label>
                  <input
                    value={prefEdits[r.id]?.preferredSleepWindow ?? ""}
                    disabled={user.role === "clinician"}
                    onChange={(e) =>
                      setPrefEdits((prev) => ({
                        ...prev,
                        [r.id]: { ...prev[r.id], preferredSleepWindow: e.target.value },
                      }))
                    }
                    placeholder="22:00 – 22:45"
                    className="w-full h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs disabled:bg-ec-bg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-ec-muted block">
                    Weekend wake offset
                  </label>
                  <input
                    value={prefEdits[r.id]?.weekendWakeOffset ?? ""}
                    disabled={user.role === "clinician"}
                    onChange={(e) =>
                      setPrefEdits((prev) => ({
                        ...prev,
                        [r.id]: { ...prev[r.id], weekendWakeOffset: e.target.value },
                      }))
                    }
                    placeholder="+30 min"
                    className="w-full h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs disabled:bg-ec-bg"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ec-forest block">
                  Routine notes &amp; preferences
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={prefEdits[r.id]?.notes ?? ""}
                    disabled={user.role === "clinician"}
                    onChange={(e) =>
                      setPrefEdits((prev) => ({
                        ...prev,
                        [r.id]: { ...prev[r.id], notes: e.target.value },
                      }))
                    }
                    className="flex-1 h-9 rounded-lg border border-ec-border-strong bg-white px-3 text-xs disabled:bg-ec-bg"
                  />
                  {user.role !== "clinician" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updatingId === r.id}
                      onClick={() => savePreferences(r.id)}
                    >
                      Save preferences
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <ClinicalCautionBanner />
    </div>
  );
}
