"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Clock,
  Cpu,
  FileText,
  FlaskConical,
  Home,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useLanguage } from "./LanguageContext";
import { LanguageSelector } from "./LanguageSelector";
import { Badge, BrandLogo, SimulatedBadge } from "./ui";
import { cn } from "@/lib/utils";
import { SCENARIO_IDS, type ScenarioId, type UserRole } from "@/lib/types";
import type { TranslationKey } from "@/lib/i18n";

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  residentLabelKey?: TranslationKey;
  icon: React.ReactNode;
  roles: UserRole[];
  group: "Menu" | "More";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/app", labelKey: "nav.home", residentLabelKey: "nav.myDay", icon: <Home className="h-4 w-4" />, roles: ["caregiver", "resident"], group: "Menu" },
  { href: "/app/clinician", labelKey: "nav.patients", icon: <Stethoscope className="h-4 w-4" />, roles: ["clinician"], group: "Menu" },
  { href: "/app/residents", labelKey: "nav.familyMembers", icon: <UserCheck className="h-4 w-4" />, roles: ["caregiver"], group: "Menu" },
  { href: "/app/timeline", labelKey: "nav.dailyRoutine", icon: <Clock className="h-4 w-4" />, roles: ["caregiver", "clinician", "resident"], group: "Menu" },
  { href: "/app/trends", labelKey: "nav.patterns15", icon: <TrendingUp className="h-4 w-4" />, roles: ["caregiver", "clinician"], group: "Menu" },
  { href: "/app/alerts", labelKey: "nav.safetyAlerts", residentLabelKey: "nav.safetyNotes", icon: <Bell className="h-4 w-4" />, roles: ["caregiver", "resident"], group: "Menu" },
  { href: "/app/caregivers", labelKey: "nav.careCircle", residentLabelKey: "nav.myFamily", icon: <Users className="h-4 w-4" />, roles: ["caregiver", "resident"], group: "Menu" },
  { href: "/app/reports", labelKey: "nav.reports", icon: <FileText className="h-4 w-4" />, roles: ["caregiver", "clinician"], group: "Menu" },
  { href: "/app/privacy", labelKey: "nav.privacySharing", residentLabelKey: "nav.privacy", icon: <ShieldCheck className="h-4 w-4" />, roles: ["caregiver", "clinician", "resident"], group: "More" },
  { href: "/app/settings", labelKey: "nav.settingsText", icon: <Settings className="h-4 w-4" />, roles: ["caregiver", "clinician", "resident"], group: "More" },
  { href: "/app/devices", labelKey: "nav.homeSensors", icon: <Cpu className="h-4 w-4" />, roles: ["caregiver"], group: "More" },
  { href: "/app/demo", labelKey: "nav.tryScenarios", icon: <FlaskConical className="h-4 w-4" />, roles: ["caregiver"], group: "More" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const {
    user,
    residents,
    selectedResident,
    selectedResidentId,
    setSelectedResidentId,
    applyScenario,
    switchingScenario,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const groups = ["Menu", "More"] as const;
  const totalOpenAlerts = residents.reduce((sum, r) => sum + r.openAlertCount, 0);

  const roleLabel =
    user.role === "clinician"
      ? t("role.clinician")
      : user.role === "resident"
        ? t("role.resident")
        : t("role.caregiver");

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-ec-border shrink-0">
        <Link href="/" onClick={onNavigate}>
          <BrandLogo size="sm" />
        </Link>
        {onNavigate ? (
          <button
            onClick={onNavigate}
            className="p-1.5 rounded-lg text-ec-muted hover:text-ec-teak lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main menu">
        {groups.map((grp) => {
          const items = visibleItems.filter((i) => i.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-ec-muted mb-1.5">
                {grp === "Menu" ? t("nav.menu") : t("nav.more")}
              </p>
              {items.map((item) => {
                const isActive =
                  item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
                const label =
                  user.role === "resident" && item.residentLabelKey
                    ? t(item.residentLabelKey)
                    : t(item.labelKey);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors",
                      isActive
                        ? "bg-ec-teak text-ec-bg"
                        : "text-ec-ink hover:bg-ec-sand-soft hover:text-ec-teak"
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span className={isActive ? "text-ec-sand" : "text-ec-tulsi-dark"}>
                        {item.icon}
                      </span>
                      <span className="truncate">{label}</span>
                    </span>
                    {item.href === "/app/alerts" && totalOpenAlerts > 0 ? (
                      <span
                        className={cn(
                          "text-[10px] font-semibold rounded-full px-1.5 py-0.5 leading-none",
                          isActive ? "bg-white/20 text-white" : "bg-ec-coral-soft text-[#7F3E28]"
                        )}
                      >
                        {totalOpenAlerts}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-ec-border shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-ec-bg">
          <div className="h-8 w-8 rounded-full bg-ec-teak text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user.avatarInitials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-ec-teak truncate">{user.name}</p>
            <p className="text-[11px] text-ec-muted truncate">{roleLabel}</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-medium text-ec-muted hover:text-ec-teak hover:bg-ec-sand-soft transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          {t("common.logout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ec-bg flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[60] focus:rounded-lg focus:bg-ec-teak focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        {t("common.skipToContent")}
      </a>

      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:start-0 bg-ec-surface border-e border-ec-border z-30">
        {renderNavContent()}
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ec-teak/30 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-ec-surface h-full shadow-xl z-10">
            {renderNavContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 lg:ps-64 flex flex-col min-w-0">
        <header
          data-app-topbar="true"
          className="sticky top-0 z-20 min-h-16 bg-ec-surface/95 backdrop-blur-sm border-b border-ec-border px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ms-2 rounded-lg text-ec-teak hover:bg-ec-sand-soft"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {residents.length > 0 && user.role !== "resident" ? (
              <div className="flex items-center gap-2 min-w-0">
                <label
                  htmlFor="global-resident-select"
                  className="text-xs font-medium text-ec-muted hidden sm:inline whitespace-nowrap"
                >
                  {t("common.person")}
                </label>
                <select
                  id="global-resident-select"
                  value={selectedResidentId}
                  onChange={(e) => setSelectedResidentId(e.target.value)}
                  className="h-8.5 rounded-lg border border-ec-border-strong bg-ec-bg px-2.5 pe-7 text-xs font-medium text-ec-teak focus:border-ec-tulsi focus:outline-none max-w-[190px]"
                >
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : selectedResident ? (
              <Badge variant="sage">{selectedResident.name}</Badge>
            ) : null}

            <SimulatedBadge className="hidden md:inline-flex" />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <LanguageSelector />

            {selectedResident && user.role === "caregiver" ? (
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-ec-border bg-ec-bg px-2 py-1">
                <FlaskConical className="h-3.5 w-3.5 text-ec-tulsi-dark shrink-0" />
                <label
                  htmlFor="scenario-switcher"
                  className="text-[11px] text-ec-muted hidden xl:inline"
                >
                  {t("common.tryDay")}
                </label>
                <select
                  id="scenario-switcher"
                  disabled={switchingScenario}
                  value={selectedResident.activeScenario}
                  onChange={(e) =>
                    applyScenario(selectedResident.id, e.target.value as ScenarioId)
                  }
                  className="bg-transparent text-xs font-medium text-ec-teak focus:outline-none cursor-pointer disabled:opacity-60"
                >
                  {SCENARIO_IDS.map((sc) => (
                    <option key={sc} value={sc}>
                      {t(`scen.${sc}` as `scen.${ScenarioId}`)}
                    </option>
                  ))}
                </select>
              </div>
            ) : user.role === "clinician" ? (
              <Badge variant="teal" className="hidden sm:inline-flex">
                {t("common.doctorView")}
              </Badge>
            ) : (
              <Badge variant="sage" className="hidden sm:inline-flex">
                <ShieldCheck className="h-3 w-3" />
                {t("common.privateView")}
              </Badge>
            )}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
