import Link from "next/link";
import { BrandLogo, Button, Card } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-ec-bg flex items-center justify-center px-5">
      <Card className="max-w-md w-full p-8 text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ec-teal">
            404 · Page not found
          </p>
          <h1 className="font-display text-2xl font-semibold text-ec-forest">
            This page does not exist
          </h1>
          <p className="text-xs text-ec-muted leading-relaxed">
            The route you requested could not be located. Return to the public ElderCare overview or sign into your workspace.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5">
          <Link href="/">
            <Button variant="outline" size="sm">
              Public site
            </Button>
          </Link>
          <Link href="/app">
            <Button variant="primary" size="sm">
              Open workspace
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
