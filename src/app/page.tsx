import { PublicLanding } from "@/components/PublicLanding";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <PublicLanding demoAuthEnabled={process.env.ENABLE_DEMO_AUTH !== "false"} />;
}
