"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  PageHeader,
} from "@/components/ui";
import type { ConsentScope } from "@/lib/types";

interface ConsentRow {
  id: string;
  scope: ConsentScope;
  label: string;
  description: string;
  granted: boolean;
  updatedAt: string;
}

interface ResidentPrivacyBundle {
  id: string;
  code: string;
  name: string;
  dataRetentionDays: number;
  canManage?: boolean;
  consents: ConsentRow[];
  sharedWith: Array<{
    name: string;
    role: string;
    relationship: string;
    accessRole: string;
    effectiveAccess: string;
  }>;
  deletionRequests: Array<{
    id: string;
    scope: string;
    status: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export default function PrivacyCentrePage() {
  const { user, selectedResident, refreshKey, refreshAll, notify } = useApp();
  const { t } = useLanguage();
  const [bundle, setBundle] = useState<ResidentPrivacyBundle | null>(null);
  const [retentionDays, setRetentionDays] = useState(90);
  const [deletionScope, setDeletionScope] = useState<
    "events_older_than_retention" | "clinician_shared_snapshots" | "all_synthetic_data"
  >("events_older_than_retention");
  const [loading, setLoading] = useState(true);
  const [busyScope, setBusyScope] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedResident) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/privacy/consents?residentId=${selectedResident.id}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const d = await res.json();
        const r = (d.residents ?? [])[0] as ResidentPrivacyBundle | undefined;
        setBundle(r ?? null);
        if (r) setRetentionDays(r.dataRetentionDays);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedResident]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const toggleConsent = async (row: ConsentRow) => {
    if (!bundle) return;
    setBusyScope(row.scope);
    try {
      const res = await fetch("/api/privacy/consents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          residentId: bundle.id,
          scope: row.scope,
          granted: !row.granted,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error ?? "Could not update sharing setting.", "error");
        return;
      }
      await load();
      await refreshAll();
      notify(`${row.label} is now ${!row.granted ? "turned on" : "turned off"}.`);
    } finally {
      setBusyScope(null);
    }
  };

  const saveRetention = async () => {
    if (!bundle) return;
    const res = await fetch(`/api/residents/${bundle.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataRetentionDays: retentionDays }),
    });
    if (res.ok) {
      await load();
      notify(`Records will be kept for ${retentionDays} days.`);
    }
  };

  const handleDeletion = async () => {
    if (!bundle) return;
    const res = await fetch("/api/privacy/deletion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        residentId: bundle.id,
        scope: deletionScope,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(d.error ?? "Could not submit delete request.", "error");
      return;
    }
    await load();
    notify(d.message ?? "Your request has been saved.");
  };

  if (loading) return <LoadingState label="Loading privacy settings…" />;
  if (!selectedResident || !bundle) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-5 w-5" />}
        title="No family profile connected yet"
        description="Once a family member is connected to your account, you can manage privacy and downloads here."
      />
    );
  }
  const canEdit = bundle.canManage ?? user.role !== "clinician";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.privacySharing")}
        title={t("page.privacy.title")}
        description={t("page.privacy.desc")}
      />

      <div className="rounded-xl border border-[#DFC798] bg-ec-amber-soft px-4 py-3 text-sm text-[#785116] flex items-start gap-2.5">
        <ShieldCheck className="h-4.5 w-4.5 shrink-0 mt-0.5" />
        <p>{t("priv.sampleNotice")}</p>
      </div>

      {/* Simple Consent Toggles */}
      <Card className="divide-y divide-ec-border overflow-hidden">
        <div className="px-5 py-4 bg-ec-bg/60">
          <h2 className="font-display text-lg font-semibold text-ec-teak">
            {t("priv.togglesTitle")}
          </h2>
          <p className="text-sm text-ec-muted">
            {t("priv.togglesDesc")}
          </p>
        </div>
        {bundle.consents.map((c) => (
          <div
            key={c.id}
            className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-0.5 max-w-2xl">
              <p className="text-[15px] font-semibold text-ec-teak">
                {t(`consent.${c.scope}.label` as "consent.routine_monitoring.label")}
              </p>
              <p className="text-sm text-ec-muted leading-relaxed">
                {t(`consent.${c.scope}.desc` as "consent.routine_monitoring.desc")}
              </p>
            </div>
            <button
              role="switch"
              aria-checked={c.granted}
              aria-label={`Turn ${c.label} ${c.granted ? "off" : "on"}`}
              disabled={!canEdit || busyScope === c.scope}
              onClick={() => toggleConsent(c)}
              className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                c.granted
                  ? "bg-ec-teak border-ec-teak"
                  : "bg-ec-sand border-ec-border-strong"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  c.granted ? "translate-x-7" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        ))}
      </Card>

      {/* Who can see */}
      <Card className="p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-ec-teak">
          {t("priv.whoTitle")}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {bundle.sharedWith.map((m, i) => (
            <div key={i} className="rounded-xl border border-ec-border bg-ec-bg p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ec-teak">{m.name}</span>
                <Badge variant="outline" className="text-[11px]">
                  {m.role === "clinician" ? t("role.clinician") : m.role === "resident" ? t("role.resident") : t("role.caregiver")}
                </Badge>
              </div>
              <p className="text-xs text-ec-muted">{m.relationship}</p>
              <Badge
                variant={m.effectiveAccess.startsWith("Blocked") ? "coral" : "sage"}
                className="text-[11px]"
              >
                {m.effectiveAccess.startsWith("Blocked") ? t("priv.paused") : t("priv.allowed")}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Keep time, PDF/CSV Export & Delete */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ec-teak">
            {t("priv.retentionTitle")}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="retention-select" className="text-sm text-ec-muted">
              {t("priv.keepFor")}
            </label>
            <select
              id="retention-select"
              value={retentionDays}
              disabled={!canEdit}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="h-9.5 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
            >
              {[30, 90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {d} {t("priv.days")}
                </option>
              ))}
            </select>
            {canEdit ? (
              <Button size="sm" variant="outline" onClick={saveRetention}>
                {t("common.save")}
              </Button>
            ) : null}
          </div>

          <div className="pt-3 border-t border-ec-border flex flex-wrap gap-2.5">
            <a
              href={`/api/privacy/export?residentId=${bundle.id}&format=pdf`}
              download
            >
              <Button size="sm" variant="primary">
                <Download className="h-3.5 w-3.5" />
                {t("common.downloadPdf")}
              </Button>
            </a>
            <a
              href={`/api/privacy/export?residentId=${bundle.id}&format=csv`}
              download
            >
              <Button size="sm" variant="outline">
                <Download className="h-3.5 w-3.5" />
                {t("common.downloadCsv")}
              </Button>
            </a>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ec-teak flex items-center gap-2">
            <Trash2 className="h-4.5 w-4.5 text-ec-terracotta" />
            {t("priv.deleteTitle")}
          </h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={deletionScope}
              disabled={!canEdit}
              onChange={(e) =>
                setDeletionScope(e.target.value as typeof deletionScope)
              }
              aria-label={t("priv.deleteTitle")}
              className="flex-1 h-9.5 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3 text-sm"
            >
              <option value="events_older_than_retention">
                {t("priv.delOlder", { days: retentionDays })}
              </option>
              <option value="clinician_shared_snapshots">
                {t("priv.delSnapshots")}
              </option>
              <option value="all_synthetic_data">
                {t("priv.delAll")}
              </option>
            </select>
            {canEdit ? (
              <Button size="sm" variant="danger" onClick={handleDeletion}>
                {t("priv.requestRemoval")}
              </Button>
            ) : null}
          </div>
          {bundle.deletionRequests.length > 0 ? (
            <div className="space-y-1.5 pt-2 border-t border-ec-border">
              <p className="text-xs font-medium text-ec-muted">{t("priv.pastRequests")}</p>
              {bundle.deletionRequests.slice(0, 3).map((dr) => (
                <div key={dr.id} className="flex items-center justify-between text-xs bg-ec-bg px-3 py-2 rounded-lg">
                  <span className="text-ec-ink">{dr.scope.replace(/_/g, " ")}</span>
                  <Badge variant={dr.status === "completed" ? "sage" : "amber"} className="text-[11px]">
                    {dr.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
