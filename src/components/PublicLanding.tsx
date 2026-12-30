"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo, Button, EditorialIllustration } from "./ui";
import { useLanguage } from "./LanguageContext";
import { LanguageSelector } from "./LanguageSelector";
import { AuthFormCard } from "./AuthFormCard";

export function PublicLanding({
  demoAuthEnabled = true,
}: {
  demoAuthEnabled?: boolean;
}) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-ec-bg text-ec-ink">
      {/* Clean Minimal Header */}
      <header className="sticky top-0 z-40 bg-ec-bg/92 backdrop-blur-md border-b border-ec-border">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-3">
          <Link href="/" className="shrink-0">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-2.5">
            <LanguageSelector />
            <a href="#login" className="hidden sm:inline-flex">
              <Button variant="outline" size="sm">
                {t("common.login")}
              </Button>
            </a>
            <Link href="/login?tab=signup">
              <Button variant="primary" size="sm">
                {t("common.signup")}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Part 1: Hero Split-Screen with Arched Couple Illustration */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-14 lg:pb-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6 animate-gentle-in">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ec-tulsi-dark">
              {t("landing.heroEyebrow")}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight text-ec-teak leading-[1.12]">
              {t("landing.heroTitle")}
            </h1>
            <p className="text-lg text-ec-muted leading-relaxed max-w-xl">
              {t("landing.heroBody")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a href="#login">
                <Button variant="primary" size="lg">
                  {t("common.login")} / {t("common.signup")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </a>
            </div>
            <div className="grid grid-cols-3 gap-5 pt-6 border-t border-ec-border max-w-lg">
              <div>
                <p className="font-display text-xl font-semibold text-ec-teak">{t("landing.stat1Title")}</p>
                <p className="text-xs sm:text-[13px] text-ec-muted">{t("landing.stat1Desc")}</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-ec-teak">{t("landing.stat2Title")}</p>
                <p className="text-xs sm:text-[13px] text-ec-muted">{t("landing.stat2Desc")}</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-ec-teak">{t("landing.stat3Title")}</p>
                <p className="text-xs sm:text-[13px] text-ec-muted">{t("landing.stat3Desc")}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="w-full max-w-[420px] p-3 rounded-[9999px_9999px_1.5rem_1.5rem] border border-ec-sand bg-ec-surface shadow-[0_14px_40px_rgba(101,71,53,0.08)]">
              <EditorialIllustration
                src="/illustrations/hero-couple.jpg"
                alt="Elderly Indian couple sharing morning tea peacefully on a cane sofa beside a sunlit window and tulsi plants"
                aspect="4/5"
                arch
                className="border-0 bg-ec-bg"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Directly to Log in / Sign up */}
      <div className="bg-ec-surface border-t border-ec-border py-14 sm:py-18">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <AuthFormCard sectionId="login" demoAuthEnabled={demoAuthEnabled} />
        </div>
      </div>

      <footer className="border-t border-ec-border bg-ec-bg py-6">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-ec-muted">
          <BrandLogo size="sm" />
          <p className="text-xs">{t("common.footerNote")}</p>
        </div>
      </footer>
    </div>
  );
}
