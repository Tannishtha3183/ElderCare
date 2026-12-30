"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-xl mx-auto py-16">
      <Card className="p-8 space-y-4 border-[#DFB6A5] bg-ec-coral-soft/40 text-center">
        <div className="h-11 w-11 rounded-full bg-ec-coral-soft text-[#7F3E28] mx-auto flex items-center justify-center">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold text-ec-forest">
            Something interrupted this view
          </h2>
          <p className="text-xs text-ec-muted leading-relaxed">
            {error.message || "An unexpected client error occurred while loading ElderCare data."}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <Button size="sm" variant="primary" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </Button>
          <Link href="/app">
            <Button size="sm" variant="outline">
              Back to overview
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
