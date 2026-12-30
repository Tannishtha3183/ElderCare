"use client";

import React from "react";
import { Globe } from "lucide-react";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/lib/i18n";
import { useLanguage } from "./LanguageContext";
import { cn } from "@/lib/utils";

export function LanguageSelector({ className }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <label
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border border-ec-border-strong bg-ec-surface-pure px-2.5 h-9 text-xs font-medium text-ec-teak shadow-[0_1px_2px_rgba(101,71,53,0.05)]",
        className
      )}
    >
      <Globe className="h-3.5 w-3.5 text-ec-tulsi-dark shrink-0" aria-hidden="true" />
      <span className="sr-only">{t("common.language")}</span>
      <select
        value={lang}
        aria-label={t("common.language")}
        onChange={(e) => setLang(e.target.value as LanguageCode)}
        className="bg-transparent text-xs font-semibold text-ec-teak focus:outline-none cursor-pointer pr-1 max-w-[120px]"
      >
        {SUPPORTED_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.nativeName}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LanguageGridPicker() {
  const { lang, setLang } = useLanguage();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
      {SUPPORTED_LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            aria-pressed={active}
            className={cn(
              "rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer space-y-0.5",
              active
                ? "bg-ec-teak text-ec-bg border-ec-teak shadow-xs"
                : "bg-ec-surface-pure text-ec-teak border-ec-border hover:border-ec-sand"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{item.nativeName}</span>
              <span
                className={cn(
                  "text-[10px] uppercase tracking-wider",
                  active ? "text-ec-sand" : "text-ec-muted"
                )}
              >
                {item.code}
              </span>
            </div>
            <p className={cn("text-xs", active ? "text-ec-bg/85" : "text-ec-muted")}>
              {item.englishName} · {item.sample}
            </p>
          </button>
        );
      })}
    </div>
  );
}
