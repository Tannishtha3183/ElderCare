"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";
import { Button, Card, ClinicalCautionBanner } from "./ui";
import { useLanguage } from "./LanguageContext";
import type { UserRole } from "@/lib/types";

export function AuthFormCard({
  initialTab = "login",
  sectionId,
  demoAuthEnabled = true,
}: {
  initialTab?: "login" | "signup";
  sectionId?: string;
  demoAuthEnabled?: boolean;
}) {
  const router = useRouter();
  const { t } = useLanguage();

  const [tab, setTab] = useState<"login" | "signup">(initialTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"caregiver" | "resident" | "clinician">("caregiver");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sampleAccounts: Array<{
    role: UserRole;
    name: string;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      role: "caregiver",
      name: "Priya Nair",
      label: t("auth.sampleRoleCaregiver"),
      icon: <Users className="h-4 w-4" />,
    },
    {
      role: "clinician",
      name: "Dr. Ananya Sharma",
      label: t("auth.sampleRoleDoctor"),
      icon: <Stethoscope className="h-4 w-4" />,
    },
    {
      role: "resident",
      name: "Lakshmi Iyer",
      label: t("auth.sampleRoleResident"),
      icon: <UserCheck className="h-4 w-4" />,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy("form");
    try {
      const endpoint = tab === "signup" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        tab === "signup" ? { name, email, password, role } : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("auth.loginError"));
        setBusy(null);
        return;
      }
      router.push(data.user?.role === "clinician" ? "/app/clinician" : "/app");
      router.refresh();
    } catch {
      setError(t("auth.loginError"));
      setBusy(null);
    }
  };

  const handleSampleSignIn = async (sampleRole: UserRole) => {
    setError(null);
    setBusy(sampleRole);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: sampleRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("auth.loginError"));
        setBusy(null);
        return;
      }
      router.push(sampleRole === "clinician" ? "/app/clinician" : "/app");
      router.refresh();
    } catch {
      setError(t("auth.loginError"));
      setBusy(null);
    }
  };

  return (
    <section id={sectionId} className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left calm summary */}
        <div className="lg:col-span-5 space-y-5 lg:pt-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-ec-sand bg-ec-sand-soft px-3 py-1 text-xs font-medium text-ec-teak">
            <ShieldCheck className="h-3.5 w-3.5 text-ec-tulsi-dark" />
            {t("auth.badge")}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ec-teak leading-tight">
            {tab === "login" ? t("auth.welcomeBack") : t("auth.createHeading")}
          </h2>
          <p className="text-[16px] text-ec-muted leading-relaxed">
            {tab === "login" ? t("auth.loginDesc") : t("auth.signupDesc")}
          </p>
          <div className="rounded-2xl border border-ec-sand bg-ec-surface p-5 space-y-3 text-sm text-ec-muted">
            <p className="font-display text-base font-semibold text-ec-teak">
              {t("auth.insideTitle")}
            </p>
            <ul className="space-y-2 text-[14px]">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ec-tulsi mt-2 shrink-0" />
                <span>{t("auth.inside1")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ec-tulsi mt-2 shrink-0" />
                <span>{t("auth.inside2")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-ec-tulsi mt-2 shrink-0" />
                <span>{t("auth.inside3")}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right: Log in / Sign up form */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-6 sm:p-8 space-y-6">
            <div
              className="grid grid-cols-2 gap-1.5 bg-ec-sand-soft p-1.5 rounded-xl border border-ec-border"
              role="tablist"
              aria-label={t("common.login")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "login"}
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  tab === "login"
                    ? "bg-ec-surface-pure text-ec-teak border border-ec-sand shadow-xs"
                    : "text-ec-muted hover:text-ec-teak"
                }`}
              >
                {t("common.login")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "signup"}
                onClick={() => {
                  setTab("signup");
                  setError(null);
                }}
                className={`h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  tab === "signup"
                    ? "bg-ec-surface-pure text-ec-teak border border-ec-sand shadow-xs"
                    : "text-ec-muted hover:text-ec-teak"
                }`}
              >
                {t("common.signup")}
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-[#DDB09D] bg-ec-terracotta-soft px-4 py-3 text-sm text-[#7F3E28]"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === "signup" ? (
                <>
                  <div className="space-y-1.5">
                    <label htmlFor={`${sectionId ?? "p"}-name`} className="text-sm font-medium text-ec-ink block">
                      {t("auth.fullName")}
                    </label>
                    <input
                      id={`${sectionId ?? "p"}-name`}
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Meera Krishnan"
                      className="w-full h-11 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3.5 text-[15px] focus:border-ec-terracotta focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`${sectionId ?? "p"}-role`} className="text-sm font-medium text-ec-ink block">
                      {t("auth.joiningAs")}
                    </label>
                    <select
                      id={`${sectionId ?? "p"}-role`}
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as "caregiver" | "resident" | "clinician")
                      }
                      className="w-full h-11 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3.5 text-[15px] focus:border-ec-terracotta focus:outline-none"
                    >
                      <option value="caregiver">{t("role.caregiver")}</option>
                      <option value="resident">{t("role.resident")}</option>
                      <option value="clinician">{t("role.clinician")}</option>
                    </select>
                  </div>
                </>
              ) : null}

              <div className="space-y-1.5">
                <label htmlFor={`${sectionId ?? "p"}-email`} className="text-sm font-medium text-ec-ink block">
                  {t("auth.email")}
                </label>
                <input
                  id={`${sectionId ?? "p"}-email`}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya.caregiver@eldercare.demo"
                  className="w-full h-11 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-3.5 text-[15px] focus:border-ec-terracotta focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={`${sectionId ?? "p"}-pw`} className="text-sm font-medium text-ec-ink block">
                  {t("auth.password")}
                </label>
                <div className="relative">
                  <input
                    id={`${sectionId ?? "p"}-pw`}
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={tab === "signup" ? 10 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      tab === "signup" ? t("auth.pwRule") : t("auth.passwordPlaceholder")
                    }
                    className="w-full h-11 rounded-xl border border-ec-border-strong bg-ec-surface-pure ps-3.5 pe-11 text-[15px] focus:border-ec-terracotta focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1.5 text-ec-muted hover:text-ec-teak cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={busy !== null}
                className="w-full"
              >
                {busy === "form"
                  ? t("common.loading")
                  : tab === "login"
                    ? t("common.login")
                    : t("auth.createAccount")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="text-xs text-ec-muted flex items-center gap-1.5 pt-1">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              {t("auth.passwordSafe")}
            </p>
          </Card>

          {demoAuthEnabled ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-ec-border" />
                <span className="text-xs font-medium text-ec-muted">{t("auth.orSample")}</span>
                <div className="h-px flex-1 bg-ec-border" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {sampleAccounts.map((acct) => (
                  <button
                    key={acct.role}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => handleSampleSignIn(acct.role)}
                    className="rounded-xl border border-ec-border bg-ec-surface hover:border-ec-sand px-3.5 py-3 text-start transition-colors cursor-pointer disabled:opacity-60 space-y-1"
                  >
                    <div className="flex items-center gap-2 text-ec-tulsi-dark">
                      {acct.icon}
                      <span className="text-xs font-semibold text-ec-teak truncate">
                        {acct.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-ec-muted">
                      {busy === acct.role ? t("common.loading") : acct.label}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <ClinicalCautionBanner />
    </section>
  );
}
