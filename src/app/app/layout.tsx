import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return (
    <AppProvider user={user}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
