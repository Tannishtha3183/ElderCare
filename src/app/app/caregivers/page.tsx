"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, Plus, Users } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { useLanguage } from "@/components/LanguageContext";
import {
  Badge,
  Button,
  Card,
  ClinicalCautionBanner,
  LoadingState,
  PageHeader,
} from "@/components/ui";

interface AssignmentRow {
  id: string;
  userId: string;
  residentId: string;
  relationship: string;
  accessRole: string;
  canAcknowledgeAlerts: boolean;
  canEditSchedule: boolean;
  receivePositiveCheckIns: boolean;
  receiveRoutineDeviations: boolean;
  receiveLongTermTrends: boolean;
  receiveCriticalEvents: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  notificationChannels: {
    inApp: boolean;
    emailDigestSimulated: boolean;
    smsCriticalSimulated: boolean;
  };
  user: {
    name: string;
    email: string;
    role: string;
    avatarInitials: string;
  };
  resident: { id: string; code: string; name: string };
}

interface InvitationRow {
  id: string;
  residentId: string;
  resident: { id: string; code: string; name: string };
  email: string;
  name: string;
  relationship: string;
  accessRole: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export default function CaregiversPage() {
  const { user, residents, selectedResident, refreshKey, notify } = useApp();
  const { t } = useLanguage();
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [lastCreatedLink, setLastCreatedLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  // Invite form state
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRel, setInvRel] = useState("");
  const [invRole, setInvRole] = useState<"secondary_caregiver" | "clinician">("secondary_caregiver");
  const [invResId, setInvResId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, iRes] = await Promise.all([
        fetch("/api/caregivers", { cache: "no-store" }),
        fetch("/api/invitations", { cache: "no-store" }),
      ]);
      if (aRes.ok) {
        const d = await aRes.json();
        setAssignments(d.assignments ?? []);
      }
      if (iRes.ok) {
        const idata = await iRes.json();
        setInvitations(idata.invitations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (selectedResident && !invResId) setInvResId(selectedResident.id);
  }, [selectedResident, invResId]);

  const togglePref = async (
    row: AssignmentRow,
    key:
      | "receivePositiveCheckIns"
      | "receiveRoutineDeviations"
      | "receiveLongTermTrends"
      | "receiveCriticalEvents"
  ) => {
    const res = await fetch("/api/caregivers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: row.id,
        [key]: !row[key],
      }),
    });
    if (res.ok) {
      await load();
      notify("Notification preference persisted.");
    } else {
      notify("Unable to update preference.", "error");
    }
  };

  const toggleChannel = async (
    row: AssignmentRow,
    channel: "inApp" | "emailDigestSimulated" | "smsCriticalSimulated"
  ) => {
    const nextChannels = {
      ...row.notificationChannels,
      [channel]: !row.notificationChannels[channel],
    };
    const res = await fetch("/api/caregivers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: row.id,
        notificationChannels: nextChannels,
      }),
    });
    if (res.ok) {
      await load();
      notify("Simulated delivery channel preference saved.");
    } else {
      const d = await res.json();
      notify(d.error ?? "Unable to update channel.", "error");
    }
  };

  const updateQuietHours = async (row: AssignmentRow, start: string, end: string) => {
    const res = await fetch("/api/caregivers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: row.id,
        quietHoursStart: start,
        quietHoursEnd: end,
      }),
    });
    if (res.ok) {
      await load();
      notify(`Quiet hours updated to ${start}–${end}.`);
    } else {
      const d = await res.json();
      notify(d.error ?? "Unable to update quiet hours.", "error");
    }
  };

  const removeMember = async (row: AssignmentRow) => {
    const res = await fetch(`/api/caregivers?assignmentId=${encodeURIComponent(row.id)}`, {
      method: "DELETE",
    });
    const d = await res.json();
    if (res.ok) {
      await load();
      notify(`Removed ${row.user.name} from ${row.resident.name}'s care circle.`);
    } else {
      notify(d.error ?? "Unable to remove member.", "error");
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        residentId: invResId || selectedResident?.id,
        name: invName,
        email: invEmail,
        relationship: invRel,
        accessRole: invRole,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(d.error ?? "Failed to create invitation.", "error");
      return;
    }
    setInvName("");
    setInvEmail("");
    setInvRel("");
    setShowInvite(false);
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${d.simulatedInvitePath}`
        : d.simulatedInvitePath;
    setLastCreatedLink(fullUrl);
    await load();
    notify("Single-use 48h invitation token created (email delivery simulated).");
  };

  const revokeInvite = async (invId: string) => {
    const res = await fetch(`/api/invitations/${encodeURIComponent(invId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await load();
      notify("Invitation revoked and logged to audit trail.");
    } else {
      const d = await res.json();
      notify(d.error ?? "Could not revoke invitation.", "error");
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("nav.careCircle")}
        title={t("page.caregivers.title")}
        description={t("page.caregivers.desc")}
        actions={
          user.role !== "clinician" ? (
            <Button size="sm" onClick={() => setShowInvite((v) => !v)}>
              <Plus className="h-3.5 w-3.5" />
              {t("cg.addMember")}
            </Button>
          ) : null
        }
      />

      <Card className="p-5 editorial-paper border-ec-sand space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ec-tulsi-dark">
          {t("cg.bannerEyebrow")}
        </p>
        <h2 className="font-display text-2xl font-semibold text-ec-teak leading-snug">
          {t("cg.bannerTitle")}
        </h2>
        <p className="text-sm text-ec-muted leading-relaxed max-w-2xl">
          {t("cg.bannerBody")}
        </p>
      </Card>

      {showInvite ? (
        <Card className="p-5 border-ec-teal bg-ec-teal-soft/30 space-y-4">
          <h2 className="font-display text-sm font-semibold text-ec-forest">
            Add family caregiver or consulting clinician (local demo directory)
          </h2>
          <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[11px] font-medium block">Resident</label>
              <select
                value={invResId}
                onChange={(e) => setInvResId(e.target.value)}
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              >
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium block">Full name</label>
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Anita Rao"
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium block">Email</label>
              <input
                required
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="anita@example.demo"
                className="w-full h-9 rounded-lg border border-ec-border-strong bg-white px-2.5 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium block">Relationship & role</label>
              <div className="flex gap-1.5">
                <input
                  required
                  value={invRel}
                  onChange={(e) => setInvRel(e.target.value)}
                  placeholder="Sister"
                  className="w-1/2 h-9 rounded-lg border border-ec-border-strong bg-white px-2 text-xs"
                />
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as "secondary_caregiver" | "clinician")}
                  className="w-1/2 h-9 rounded-lg border border-ec-border-strong bg-white px-1.5 text-xs"
                >
                  <option value="secondary_caregiver">Caregiver</option>
                  <option value="clinician">Clinician</option>
                </select>
              </div>
            </div>
            <Button type="submit" size="sm" className="h-9">
              Add member
            </Button>
          </form>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4">
        {assignments.map((row) => (
          <Card key={row.id} className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-ec-forest text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {row.user.avatarInitials}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-ec-forest">{row.user.name}</h2>
                    <Badge variant={row.accessRole === "clinician" ? "teal" : "sage"}>
                      {row.accessRole.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-ec-muted">
                    {row.relationship} for <strong className="text-ec-ink">{row.resident.name}</strong> · {row.user.email}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-ec-muted">
                <Users className="h-3.5 w-3.5" />
                <span>Quiet hours</span>
                <input
                  type="time"
                  aria-label={`Quiet hours start for ${row.user.name}`}
                  defaultValue={row.quietHoursStart}
                  onBlur={(e) => updateQuietHours(row, e.target.value, row.quietHoursEnd)}
                  className="h-7 rounded border border-ec-border-strong bg-ec-bg px-1.5 text-[11px] text-ec-forest"
                />
                <span>–</span>
                <input
                  type="time"
                  aria-label={`Quiet hours end for ${row.user.name}`}
                  defaultValue={row.quietHoursEnd}
                  onBlur={(e) => updateQuietHours(row, row.quietHoursStart, e.target.value)}
                  className="h-7 rounded border border-ec-border-strong bg-ec-bg px-1.5 text-[11px] text-ec-forest"
                />
                {row.accessRole !== "primary_caregiver" && user.role !== "clinician" ? (
                  <Button size="sm" variant="danger" onClick={() => removeMember(row)}>
                    Remove
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="pt-3 border-t border-ec-border space-y-2.5">
              <p className="text-[11px] font-medium text-ec-muted flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5" />
                Notification preferences &amp; simulated channels
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["receivePositiveCheckIns", "All-well notes"],
                    ["receiveRoutineDeviations", "Different days"],
                    ["receiveLongTermTrends", "15-day changes"],
                    ["receiveCriticalEvents", "Urgent check-ins"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => togglePref(row, key)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      row[key]
                        ? "bg-ec-sage-soft border-[#C7D1BA] text-ec-forest"
                        : "bg-white border-ec-border text-ec-muted"
                    }`}
                  >
                    {row[key] ? "✓ " : "○ "}
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(
                  [
                    ["inApp", "In-app (live)"],
                    ["emailDigestSimulated", "Email digest (sim)"],
                    ["smsCriticalSimulated", "SMS critical (sim)"],
                  ] as const
                ).map(([chKey, chLabel]) => (
                  <button
                    key={chKey}
                    onClick={() => toggleChannel(row, chKey)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
                      row.notificationChannels[chKey]
                        ? "bg-ec-teal-soft border-[#C7D1BA] text-[#4E5B42]"
                        : "bg-white border-ec-border text-ec-muted"
                    }`}
                  >
                    {row.notificationChannels[chKey] ? "● " : "○ "}
                    {chLabel}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {lastCreatedLink ? (
        <Card className="p-4 bg-ec-sage-soft/60 border-[#C7D1BA] space-y-2">
          <p className="text-xs font-semibold text-ec-forest">
            Simulated Single-Use Invitation Link (shown once — expires in 48 hours)
          </p>
          <p className="text-[11px] text-ec-muted">
            Email delivery is simulated in this prototype. Raw token is hashed (SHA-256) in the database and cannot be recovered after leaving this view.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 min-w-[200px] rounded-md bg-white border border-ec-border px-2.5 py-1.5 text-[11px] text-ec-forest break-all">
              {lastCreatedLink}
            </code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(lastCreatedLink);
                notify("Activation link copied.");
              }}
            >
              Copy link
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setLastCreatedLink(null)}>
              Dismiss
            </Button>
          </div>
        </Card>
      ) : null}

      {invitations.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-ec-border">
            <h2 className="font-display text-sm font-semibold text-ec-forest">
              Invitation Lifecycle ({invitations.length})
            </h2>
          </div>
          <div className="divide-y divide-ec-border text-xs">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <span className="font-medium text-ec-forest">{inv.name}</span>{" "}
                  <span className="text-ec-muted">
                    ({inv.email}) · {inv.relationship} for {inv.resident.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      inv.status === "accepted"
                        ? "sage"
                        : inv.status === "pending"
                          ? "amber"
                          : "outline"
                    }
                    className="capitalize text-[10px]"
                  >
                    {inv.status}
                  </Badge>
                  {inv.status === "pending" ? (
                    <Button size="sm" variant="danger" onClick={() => revokeInvite(inv.id)}>
                      Revoke
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <ClinicalCautionBanner />
    </div>
  );
}
