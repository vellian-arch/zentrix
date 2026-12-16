import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import IndividualClientDashboard from "@/components/individual-client-dashboard";
import { Suspense } from "react";

export const instant = false;

export default async function IndividualClientPage() {
  await requireRole(["INDIVIDUAL_CLIENT"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7]">
      <WorkspaceHeader workspace="Individual client" links={[{ label: "Overview", href: "/individual-client" }, { label: "Projects", href: "/individual-client/jobs" }]} />

      <Suspense fallback={<div className="mx-auto max-w-7xl px-6 py-16"><div className="h-32 animate-pulse rounded-xl bg-slate-200" /></div>}>
        <IndividualClientDashboard />
      </Suspense>
    </main>
  );
}
