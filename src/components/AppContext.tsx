"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SafeUser, ScenarioId } from "@/lib/types";

export interface ResidentListItem {
  id: string;
  code: string;
  name: string;
  age: number;
  pronouns: string;
  timezone: string;
  residenceType: string;
  notes: string;
  activeScenario: ScenarioId;
  activeContexts: string[];
  baselinePreferences: Record<string, string>;
  monitoringStatus: string;
  dataRetentionDays: number;
  lastSimulatedAt: string | null;
  openAlertCount: number;
  criticalAlertCount: number;
  positiveCheckInsToday: number;
  activeDeviceCount: number;
  futureAdapterCount: number;
  clinicianSharingEnabled: boolean;
  summary: {
    daysAnalyzed: number;
    sufficiency: "insufficient" | "emerging" | "established";
    regularityIndexPct: number;
    baselineRegularityPct: number;
    lotarClassification: string;
    lotarLabel: string;
    lotarSeverity: "low" | "medium" | "high";
    anomalyCount: number;
    suppressedCount: number;
    latestDate: string | null;
    latestWakeMinute: number | null;
    baselineWakeMinute: number;
    latestEventCount: number;
    baselineEventCount: number;
    latestMealCount: number;
    last7Days: Array<{
      localDate: string;
      eventCount: number;
      baselineMedian: number;
      iqrLow: number;
      iqrHigh: number;
      regularityScore: number;
      isOutsideIqr: boolean;
    }>;
    last15Days: Array<{
      localDate: string;
      eventCount: number;
      baselineMedian: number;
      iqrLow: number;
      iqrHigh: number;
      regularityScore: number;
      isOutsideIqr: boolean;
    }>;
  } | null;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "info" | "error";
}

interface AppContextValue {
  user: SafeUser;
  residents: ResidentListItem[];
  withheldByConsentCount: number;
  selectedResidentId: string;
  setSelectedResidentId: (id: string) => void;
  selectedResident: ResidentListItem | null;
  loadingResidents: boolean;
  refreshKey: number;
  refreshAll: () => Promise<void>;
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  applyScenario: (residentId: string, scenario: ScenarioId) => Promise<void>;
  switchingScenario: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  user,
  children,
}: {
  user: SafeUser;
  children: React.ReactNode;
}) {
  const [residents, setResidents] = useState<ResidentListItem[]>([]);
  const [withheldByConsentCount, setWithheldByConsentCount] = useState(0);
  const [selectedResidentId, setSelectedResidentId] = useState<string>("");
  const [loadingResidents, setLoadingResidents] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [switchingScenario, setSwitchingScenario] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const loadResidents = useCallback(async () => {
    try {
      const res = await fetch("/api/residents", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.residents ?? []) as ResidentListItem[];
      setResidents(list);
      setWithheldByConsentCount(data.withheldByConsentCount ?? 0);
      setSelectedResidentId((prev) => {
        if (prev && list.some((r) => r.id === prev)) return prev;
        return list[0]?.id ?? "";
      });
    } finally {
      setLoadingResidents(false);
    }
  }, []);

  useEffect(() => {
    loadResidents();
  }, [loadResidents]);

  // Restore saved user-preferred accessible text size across sessions & routes
  useEffect(() => {
    try {
      const savedSize = localStorage.getItem("eldercare_text_size");
      if (savedSize === "large" || savedSize === "xlarge" || savedSize === "normal") {
        document.documentElement.setAttribute("data-text-size", savedSize);
      }
    } catch {
      // ignore storage unavailability
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await loadResidents();
    setRefreshKey((k) => k + 1);
  }, [loadResidents]);

  const applyScenario = useCallback(
    async (residentId: string, scenario: ScenarioId) => {
      setSwitchingScenario(true);
      try {
        const res = await fetch("/api/simulation/scenario", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ residentId, scenario }),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error ?? "Failed to apply scenario.", "error");
          return;
        }
        await refreshAll();
        notify(`Scenario switched to "${scenario.replace(/_/g, " ")}" (simulated 30-day data regenerated).`, "success");
      } catch {
        notify("Network error applying simulation scenario.", "error");
      } finally {
        setSwitchingScenario(false);
      }
    },
    [notify, refreshAll]
  );

  const selectedResident =
    residents.find((r) => r.id === selectedResidentId) ?? residents[0] ?? null;

  return (
    <AppContext.Provider
      value={{
        user,
        residents,
        withheldByConsentCount,
        selectedResidentId: selectedResident?.id ?? "",
        setSelectedResidentId,
        selectedResident,
        loadingResidents,
        refreshKey,
        refreshAll,
        notify,
        applyScenario,
        switchingScenario,
      }}
    >
      {children}
      {/* Toast stack */}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm no-print"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium shadow-md ${
              t.tone === "error"
                ? "bg-ec-coral-soft border-[#DFB6A5] text-[#7F3E28]"
                : t.tone === "info"
                  ? "bg-white border-ec-border-strong text-ec-ink"
                  : "bg-ec-forest border-ec-forest text-white"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
