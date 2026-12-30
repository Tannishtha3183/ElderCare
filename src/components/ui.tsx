"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Info, FlaskConical } from "lucide-react";
import { useLanguage } from "./LanguageContext";

export function BrandLogo({
  size = "md",
  light = false,
}: {
  size?: "sm" | "md" | "lg";
  light?: boolean;
}) {
  const iconBox =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textCls =
    size === "sm"
      ? "text-[17px]"
      : size === "lg"
        ? "text-2xl"
        : "text-xl";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={cn(
          iconBox,
          "rounded-xl flex items-center justify-center shrink-0 border",
          light
            ? "bg-ec-bg/15 border-ec-sand/40 text-ec-bg"
            : "bg-ec-teak border-ec-teak text-ec-bg"
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M4.5 19V11.8C4.5 7.5 7.86 4 12 4s7.5 3.5 7.5 7.8V19"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M7 14.8h2l1.5-3.8 2.1 5.6 1.6-3.1h2.8"
            stroke="#D8C2A0"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        className={cn(
          "font-display font-semibold tracking-tight",
          textCls,
          light ? "text-ec-bg" : "text-ec-teak"
        )}
      >
        ElderCare
      </span>
    </span>
  );
}

/**
 * Reusable editorial illustration wrapper enforcing ONE consistent Minimal Indian Heritage
 * presentation: warm sandalwood paper blend, soft rounded/arch frame, zero cropping of subjects.
 */
export function EditorialIllustration({
  src,
  alt,
  aspect = "4/3",
  arch = false,
  fit = "cover",
  objectPosition = "object-center",
  className,
}: {
  src: string;
  alt: string;
  aspect?: "4/3" | "4/5" | "16/9" | "1/1";
  arch?: boolean;
  fit?: "cover" | "contain";
  objectPosition?: string;
  className?: string;
  priority?: boolean;
}) {
  const aspectCls = {
    "4/3": "aspect-[4/3]",
    "4/5": "aspect-[4/5]",
    "16/9": "aspect-[16/9]",
    "1/1": "aspect-square",
  }[aspect];

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-ec-bg border border-ec-border",
        arch ? "heritage-arch" : "rounded-2xl",
        aspectCls,
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="eager"
        className={cn(
          "h-full w-full mix-blend-multiply",
          objectPosition,
          fit === "contain" ? "object-contain p-1" : "object-cover"
        )}
      />
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "bg-ec-surface border border-ec-border rounded-2xl shadow-[0_2px_10px_rgba(101,71,53,0.04)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: "neutral" | "forest" | "teal" | "sage" | "amber" | "coral" | "outline";
  className?: string;
}) {
  const variants = {
    neutral: "bg-ec-sand-soft text-ec-ink border-ec-border",
    forest: "bg-ec-teak text-ec-bg border-ec-teak",
    teal: "bg-ec-tulsi-soft text-ec-tulsi-dark border-[#C9D2BC]",
    sage: "bg-ec-tulsi-soft text-ec-tulsi-dark border-[#C9D2BC]",
    amber: "bg-ec-amber-soft text-[#785116] border-[#DFC798]",
    coral: "bg-ec-terracotta-soft text-[#7F3E28] border-[#DFB6A5]",
    outline: "bg-ec-surface-pure/60 text-ec-muted border-ec-border-strong",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function SimulatedBadge({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <Badge variant="neutral" className={cn("text-[11px] font-medium", className)}>
      <FlaskConical className="h-3 w-3 text-ec-tulsi-dark shrink-0" aria-hidden="true" />
      {t("common.sampleData")}
    </Badge>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary:
      "bg-ec-terracotta text-ec-bg hover:bg-ec-terracotta-hover border border-ec-terracotta disabled:opacity-50",
    secondary:
      "bg-ec-tulsi text-ec-bg hover:bg-ec-tulsi-dark border border-ec-tulsi disabled:opacity-50",
    outline:
      "bg-ec-surface-pure text-ec-teak hover:bg-ec-sand-soft border border-ec-border-strong disabled:opacity-50",
    ghost:
      "bg-transparent text-ec-teak hover:bg-ec-sand-soft border border-transparent disabled:opacity-50",
    danger:
      "bg-ec-terracotta-soft text-[#7F3E28] hover:bg-[#EBD2C6] border border-[#DDB09D] disabled:opacity-50",
  };
  const sizes = {
    sm: "h-9 px-3.5 text-xs rounded-xl gap-1.5",
    md: "h-10.5 px-4.5 text-sm rounded-xl gap-2",
    lg: "h-12 px-6 text-[15px] rounded-xl gap-2.5",
  };
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-[0_1px_2px_rgba(101,71,53,0.06)]",
        variants[variant],
        sizes[size],
        className
      )}
    />
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-ec-border">
      <div className="space-y-1.5 max-w-3xl">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ec-tulsi-dark">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-2xl sm:text-[30px] font-semibold tracking-tight text-ec-teak leading-tight">
          {title}
        </h1>
        {description ? (
          <p className="text-[15px] text-ec-muted leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      ) : null}
    </div>
  );
}

export function ClinicalCautionBanner({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border border-ec-border bg-ec-sand-soft/75 text-ec-ink",
        compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3.5 text-xs sm:text-[13px] leading-relaxed",
        className
      )}
      role="note"
    >
      <Info className="h-4 w-4 text-ec-tulsi-dark shrink-0 mt-0.5" aria-hidden="true" />
      <p>
        <span className="font-semibold text-ec-teak">{t("common.cautionTitle")}</span>{" "}
        {t("common.cautionBody")}
      </p>
    </div>
  );
}

export function MetricTile({
  label,
  value,
  subtext,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: "neutral" | "positive" | "amber" | "coral" | "teal";
  icon?: React.ReactNode;
}) {
  const accent = {
    neutral: "text-ec-teak",
    positive: "text-ec-tulsi-dark",
    amber: "text-[#7E5517]",
    coral: "text-[#8F472E]",
    teal: "text-ec-tulsi-dark",
  }[tone];

  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ec-muted">{label}</span>
        {icon ? <span className="text-ec-tulsi-dark">{icon}</span> : null}
      </div>
      <div className={cn("font-display text-2xl sm:text-[28px] font-semibold tracking-tight", accent)}>
        {value}
      </div>
      {subtext ? <p className="text-xs text-ec-muted leading-snug">{subtext}</p> : null}
    </Card>
  );
}

export function LoadingState({ label = "Preparing your ElderCare view…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-ec-muted">
      <div
        className="h-7 w-7 rounded-full border-2 border-ec-sand border-t-ec-terracotta animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="p-6 border-[#DDB09D] bg-ec-terracotta-soft/60">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#7F3E28]">Unable to load data</h3>
          <p className="text-xs text-[#6B3B2B]">{message}</p>
        </div>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  illustration = null,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  illustration?: string | null;
}) {
  return (
    <Card className="p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4">
      {illustration ? (
        <EditorialIllustration
          src={illustration}
          alt={title}
          aspect="4/3"
          className="w-44 sm:w-52 border-ec-border/60"
        />
      ) : icon ? (
        <div className="h-11 w-11 rounded-full bg-ec-tulsi-soft text-ec-tulsi-dark flex items-center justify-center">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1.5 max-w-md">
        <h3 className="font-display text-lg font-semibold text-ec-teak">{title}</h3>
        <p className="text-sm text-ec-muted leading-relaxed">{description}</p>
      </div>
      {action}
    </Card>
  );
}
