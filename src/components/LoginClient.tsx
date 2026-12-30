"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { useLanguage } from "@/components/LanguageContext";
import { LanguageSelector } from "@/components/LanguageSelector";
import { AuthFormCard } from "@/components/AuthFormCard";

function LoginContent({ demoAuthEnabled }: { demoAuthEnabled: boolean }) {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const initialTab = searchParams.get("tab") === "signup" ? "signup" : "login";

  return (
    <div className="min-h-screen bg-ec-bg flex flex-col">
      <header className="border-b border-ec-border bg-ec-surface/85 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <Link
              href="/"
              className="text-sm font-medium text-ec-muted hover:text-ec-teak inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("common.home")}
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl mx-auto w-full px-5 py-10 sm:py-14">
        <AuthFormCard
          initialTab={initialTab}
          sectionId="auth"
          demoAuthEnabled={demoAuthEnabled}
        />
      </main>
    </div>
  );
}

export function LoginClient({ demoAuthEnabled }: { demoAuthEnabled: boolean }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ec-bg" />}>
      <LoginContent demoAuthEnabled={demoAuthEnabled} />
    </Suspense>
  );
}
