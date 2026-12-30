"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { Badge, BrandLogo, Button, Card, LoadingState } from "@/components/ui";

interface InviteMeta {
  valid: boolean;
  name: string;
  emailHint: string;
  relationship: string;
  accessRole: string;
  residentName: string;
  expiresAt: string;
  existingAccount: boolean;
}

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? "";

  const [meta, setMeta] = useState<InviteMeta | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/invitations/accept?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const d = await res.json();
        if (!res.ok) {
          setLoadError(d.error ?? "Invitation link is invalid.");
        } else {
          setMeta(d);
        }
      })
      .catch(() => setLoadError("Unable to verify invitation token."));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          confirmOwnershipEmail: email,
          password,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setSubmitError(d.error ?? "Activation failed.");
        setSubmitting(false);
        return;
      }
      router.push(d.user?.role === "clinician" ? "/app/clinician" : "/app");
      router.refresh();
    } catch {
      setSubmitError("Network error while activating account.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ec-bg flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <Link href="/">
            <BrandLogo />
          </Link>
        </div>

        {loadError ? (
          <Card className="p-7 text-center space-y-4">
            <h1 className="font-display text-xl font-semibold text-ec-forest">
              Invitation unavailable
            </h1>
            <p className="text-xs text-ec-muted">{loadError}</p>
            <Link href="/login">
              <Button variant="primary" size="sm">
                Return to sign in
              </Button>
            </Link>
          </Card>
        ) : !meta ? (
          <LoadingState label="Verifying single-use invitation token…" />
        ) : (
          <Card className="p-7 space-y-5">
            <div className="space-y-2">
              <Badge variant="teal">
                <ShieldCheck className="h-3 w-3" />
                Single-Use Invitation
              </Badge>
              <h1 className="font-display text-2xl font-semibold text-ec-forest">
                Join {meta.residentName}&apos;s care circle
              </h1>
              <p className="text-xs text-ec-muted leading-relaxed">
                Hello <strong>{meta.name}</strong> ({meta.relationship}). Confirm your invited email ({meta.emailHint}) and{" "}
                {meta.existingAccount
                  ? "enter your existing account password"
                  : "create a strong password (10+ chars, upper/lower/number)"}{" "}
                to activate access as{" "}
                <strong className="text-ec-forest">
                  {meta.accessRole.replace(/_/g, " ")}
                </strong>
                .
              </p>
            </div>

            {submitError ? (
              <div
                role="alert"
                className="rounded-lg border border-[#DFB6A5] bg-ec-coral-soft px-3.5 py-2.5 text-xs text-[#7F3E28]"
              >
                {submitError}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="invite-email" className="text-xs font-medium text-ec-ink block">
                  Confirm invited email address
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 rounded-lg border border-ec-border-strong bg-white px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="invite-password" className="text-xs font-medium text-ec-ink block">
                  {meta.existingAccount ? "Your existing password" : "Create password"}
                </label>
                <input
                  id="invite-password"
                  type="password"
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 10 chars, A-Z, a-z, 0-9"
                  className="w-full h-10 rounded-lg border border-ec-border-strong bg-white px-3 text-sm"
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full h-10.5">
                {submitting ? (
                  "Activating…"
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Activate &amp; Enter ElderCare
                  </>
                )}
              </Button>
            </form>

            <p className="text-[11px] text-ec-muted flex items-center gap-1.5 border-t border-ec-border pt-3">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              This private link works once and expires{" "}
              {new Date(meta.expiresAt).toLocaleString()}.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
