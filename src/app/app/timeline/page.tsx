"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Filter, Clock, FlaskConical, UserCheck } from "lucide-react";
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
  ActivityHeatmapMatrix,
  HourlyComparisonChart,
} from "@/components/Charts";
import {
  ACTIVITY_CATEGORIES,
  ROOMS,
  type ActivityCategory,
  type DailyActivitySummary,
  type PersonalBaseline,
} from "@/lib/types";
import {
  ACTIVITY_LABELS,
  formatMinutesToClock,
  formatShortDate,
} from "@/lib/utils";

interface EventRow {
  eventId: string;
  timestamp: string;
  localDate: string;
  minuteOfDay: number;
  eventType: string;
  activityCategory: ActivityCategory;
  sourceDevice: string;
  sourceType: string;
  room: string | null;
  durationSeconds: number | null;
  confidence: number;
  provenance: "simulated" | "manual_entry" | "consented_integration";
  consentScope: string;
}

export default function TimelinePage() {
  const { user, selectedResident, refreshKey, refreshAll, notify } = useApp();
  const { t } = useLanguage();
  const [summaries, setSummaries] = useState<DailyActivitySummary[]>([]);
  const [baseline, setBaseline] = useState<PersonalBaseline | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [provenanceFilter, setProvenanceFilter] = useState<string>("all");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showManualForm, setShowManualForm] = useState(false);

  // Manual event form state
  const [manualCategory, setManualCategory] = useState<ActivityCategory>("meal_preparation");
  const [manualRoom, setManualRoom] = useState<string>("Kitchen");
  const [manualNote, setManualNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const loadAnalysis = useCallback(async () => {
    if (!selectedResident) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/residents/${selectedResident.id}/analysis`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const sums = (data.analysis?.summaries ?? []) as DailyActivitySummary[];
      setSummaries(sums);
      setBaseline(data.analysis?.baseline ?? null);
      setSelectedDate((prev) =>
        prev && sums.some((s) => s.localDate === prev)
          ? prev
          : sums[sums.length - 1]?.localDate ?? ""
      );
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  const loadEvents = useCallback(async () => {
    if (!selectedResident || !selectedDate) return;
    const qs = new URLSearchParams({
      date: selectedDate,
      category: categoryFilter,
      room: roomFilter,
      provenance: provenanceFilter,
      limit: "200",
    });
    const res = await fetch(
      `/api/residents/${selectedResident.id}/events?${qs.toString()}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events ?? []);
    }
  }, [selectedResident, selectedDate, categoryFilter, roomFilter, provenanceFilter]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis, refreshKey]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents, refreshKey]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;
    setSubmitting(true);
    try {
      const dateStr = selectedDate || "2026-12-30";
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const iso = `${dateStr}T${hh}:${mm}:00+05:30`;
      const res = await fetch("/api/events/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: `MANUAL-${selectedResident.code}-${Date.now()}`,
          residentId: selectedResident.id,
          timestamp: iso,
          eventType: `manual_${manualCategory}`,
          activityCategory: manualCategory,
          sourceDevice: "Explicit Manual Entry Form",
          sourceType: "manual_form",
          room: manualRoom,
          durationSeconds: 300,
          confidence: 1.0,
          provenance: "manual_entry",
          consentScope:
            manualCategory === "medication_routine"
              ? "medication_log"
              : "routine_monitoring",
          metadata: { note: manualNote || "Entered explicitly by user" },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.rejected?.[0]?.errors?.[0] ?? data.error ?? "Event rejected.", "error");
        return;
      }
      setManualNote("");
      setShowManualForm(false);
      await refreshAll();
      await loadEvents();
      notify("Manual routine event ingested, aligned to 5-min bucket, and re-analyzed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!selectedResident || loading) return <LoadingState />;

  const activeSummary = summaries.find((s) => s.localDate === selectedDate) ?? summaries[summaries.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.dailyRoutine")}
        title={t("page.timeline.title")}
        description={t("page.timeline.desc")}
        actions={
          <>
            <SimulatedBadge />
            {user.role !== "clinician" ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => setShowManualForm((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("page.timeline.addNote")}
              </Button>
            ) : null}
          </>
        }
      />

      {/* Explicit consented manual event form */}
      {showManualForm ? (
        <Card className="p-5 border-ec-teal bg-ec-teal-soft/35 space-y-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-ec-forest">
              Add explicitly consented routine event
            </h2>
            <p className="text-xs text-ec-muted">
              Adds a simple personal note to {selectedResident.name}&apos;s day.
            </p>
          </div>
          <form onSubmit={handleManualSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-ec-ink block">Activity category</label>
              <select
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value as ActivityCategory)}
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              >
                {ACTIVITY_CATEGORIES.filter((c) => c !== "inactivity_alert").map((c) => (
                  <option key={c} value={c}>
                    {ACTIVITY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-ec-ink block">Room / zone</label>
              <select
                value={manualRoom}
                onChange={(e) => setManualRoom(e.target.value)}
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              >
                {ROOMS.map((rm) => (
                  <option key={rm} value={rm}>
                    {rm}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-ec-ink block">Optional note</label>
              <input
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="e.g., Tea with neighbour"
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={submitting} className="flex-1 h-9">
                {submitting ? "Ingesting…" : "Ingest event"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setShowManualForm(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Filters bar */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ec-muted">
          <Filter className="h-3.5 w-3.5" />
          Filters
        </div>
        <select
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Filter by date"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-ec-bg px-2.5 text-xs text-ec-forest"
        >
          {[...summaries].reverse().map((s) => (
            <option key={s.localDate} value={s.localDate}>
              {formatShortDate(s.localDate)} ({s.localDate}) · {s.eventCount} events
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by activity category"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
        >
          <option value="all">All categories</option>
          {ACTIVITY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {ACTIVITY_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          aria-label="Filter by room"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
        >
          <option value="all">{t("tl.allRooms")}</option>
          {ROOMS.map((rm) => (
            <option key={rm} value={rm}>
              {rm}
            </option>
          ))}
        </select>
        <select
          value={provenanceFilter}
          onChange={(e) => setProvenanceFilter(e.target.value)}
          aria-label="Filter by source"
          className="h-8.5 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
        >
          <option value="all">{t("tl.allSources")}</option>
          <option value="simulated">{t("tl.sourceSample")}</option>
          <option value="manual_entry">{t("tl.sourceManual")}</option>
          <option value="consented_integration">{t("tl.sourceSensor")}</option>
        </select>
      </Card>

      {/* Clean Morning / Afternoon / Evening / Night Rhythm Summary */}
      {activeSummary ? (
        <Card className="p-5 sm:p-6 space-y-5 editorial-paper">
          <div>
            <h2 className="font-display text-xl font-semibold text-ec-teak">
              {t("page.timeline.partsTitle")} ({formatShortDate(activeSummary.localDate)})
            </h2>
            <p className="text-sm text-ec-muted">
              {t("tl.groupedDesc")}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                period: "Morning",
                window: "5 AM – 12 PM",
                minStart: 300,
                minEnd: 719,
                hint: `Woke up at ${formatMinutesToClock(activeSummary.wakeMinute)}`,
              },
              {
                period: "Afternoon",
                window: "12 PM – 5 PM",
                minStart: 720,
                minEnd: 1019,
                hint: `${activeSummary.mealCount} tea / meal time(s)`,
              },
              {
                period: "Evening",
                window: "5 PM – 9 PM",
                minStart: 1020,
                minEnd: 1259,
                hint: `${activeSummary.movementCount} movement note(s)`,
              },
              {
                period: "Night",
                window: "9 PM – 5 AM",
                minStart: 1260,
                minEnd: 1439,
                hint: `${activeSummary.nighttimeVisits} night visit(s)`,
              },
            ].map((slot) => {
              const slotEvents = events.filter((e) =>
                slot.period === "Night"
                  ? e.minuteOfDay >= 1260 || e.minuteOfDay < 300
                  : e.minuteOfDay >= slot.minStart && e.minuteOfDay <= slot.minEnd
              );
              return (
                <div
                  key={slot.period}
                  className="rounded-2xl bg-ec-surface border border-ec-border p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-ec-teak">
                      {slot.period === "Morning"
                        ? t("page.timeline.morning")
                        : slot.period === "Afternoon"
                          ? t("page.timeline.afternoon")
                          : slot.period === "Evening"
                            ? t("page.timeline.evening")
                            : t("page.timeline.night")}
                    </h3>
                    <Badge variant="outline" className="text-[10px]">
                      {slot.window}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-ec-tulsi-dark">{slot.hint}</p>
                  <p className="text-xs text-ec-muted">
                    {slotEvents.length} recorded moment(s)
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      {/* Day summary & Hourly comparison */}
      {activeSummary && baseline ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 p-5 space-y-3">
            <div>
              <h2 className="font-display text-base font-semibold text-ec-forest">
                {t("tl.hourlyChart")} ({formatShortDate(activeSummary.localDate)})
              </h2>
              <p className="text-xs text-ec-muted">
                Aggregated from 288 five-minute buckets per day.
              </p>
            </div>
            <HourlyComparisonChart
              baselineHourly={baseline.hourlyProfile}
              observedBuckets5Min={activeSummary.buckets5Min}
              height={240}
            />
          </Card>

          <Card className="lg:col-span-4 p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ec-forest flex items-center gap-2">
              <Clock className="h-4 w-4 text-ec-teal" />
              {t("tl.dayMetrics")}
            </h2>
            <div className="space-y-2.5 text-xs">
              {[
                [t("tl.wakeTime"), formatMinutesToClock(activeSummary.wakeMinute)],
                [t("tl.sleepTime"), formatMinutesToClock(activeSummary.sleepMinute)],
                [t("tl.totalEvents"), String(activeSummary.eventCount)],
                [t("tl.meals"), String(activeSummary.mealCount)],
                [t("tl.bathroom"), String(activeSummary.bathroomCount)],
                [t("tl.longestGap"), `${activeSummary.longestInactivityMinutes} min`],
                [t("tl.nightVisits"), String(activeSummary.nighttimeVisits)],
                [t("tl.completeness"), `${activeSummary.dataCompletenessPct}%`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-ec-border pb-2 last:border-b-0">
                  <span className="text-ec-muted">{k}</span>
                  <span className="font-semibold text-ec-forest tabular-nums">{v}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* Full 30-day matrix */}
      <Card className="p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-ec-forest">
          {t("tl.matrix21")}
        </h2>
        <ActivityHeatmapMatrix summaries={summaries} maxDays={21} />
      </Card>

      {/* Normalized Event Log Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ec-border flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ec-forest">
            {t("tl.eventStream")} ({events.length})
          </h2>
          <span className="text-xs text-ec-muted">{selectedDate}</span>
        </div>
        {events.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No matching events"
              description="Try changing the activity, room, or source filters for this day."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-ec-bg text-ec-muted border-b border-ec-border">
                <tr>
                  <th className="py-2.5 px-4 font-medium">{t("tl.colTime")}</th>
                  <th className="py-2.5 px-4 font-medium">{t("tl.colActivity")}</th>
                  <th className="py-2.5 px-4 font-medium">{t("tl.colRoom")}</th>
                  <th className="py-2.5 px-4 font-medium">Source adapter</th>
                  <th className="py-2.5 px-4 font-medium">Confidence</th>
                  <th className="py-2.5 px-4 font-medium">{t("tl.colSource")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ec-border">
                {events.map((e) => (
                  <tr key={e.eventId} className="hover:bg-ec-bg/60">
                    <td className="py-2.5 px-4 font-medium text-ec-forest tabular-nums whitespace-nowrap">
                      {formatMinutesToClock(e.minuteOfDay)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-medium text-ec-ink">
                        {ACTIVITY_LABELS[e.activityCategory] ?? e.activityCategory}
                      </span>
                      <span className="block text-[10px] text-ec-muted">
                        {e.eventType}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-ec-muted">{e.room ?? "—"}</td>
                    <td className="py-2.5 px-4 text-ec-muted">{e.sourceDevice}</td>
                    <td className="py-2.5 px-4 tabular-nums">
                      {Math.round(e.confidence * 100)}%
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge
                        variant={
                          e.provenance === "manual_entry" ? "teal" : "neutral"
                        }
                      >
                        {e.provenance === "manual_entry" ? (
                          <UserCheck className="h-3 w-3" />
                        ) : (
                          <FlaskConical className="h-3 w-3" />
                        )}
                        {e.provenance.replace(/_/g, " ")}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ClinicalCautionBanner />
    </div>
  );
}
