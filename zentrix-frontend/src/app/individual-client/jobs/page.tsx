import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import IndividualClientJobs from "@/components/individual-client-jobs";
import { Suspense } from "react";

export const instant = false;

export default async function IndividualClientJobsPage() {
  await requireRole(["INDIVIDUAL_CLIENT"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7]">
      <WorkspaceHeader workspace="Individual client" links={[{ label: "Overview", href: "/individual-client" }, { label: "My projects", href: "/individual-client/jobs" }, { label: "Post a project", href: "/individual-client/jobs/new" }]} />

      <Suspense fallback={<div className="mx-auto max-w-7xl px-6 py-16"><div className="h-32 animate-pulse rounded-xl bg-slate-200" /></div>}>
        <IndividualClientJobs />
      </Suspense>
    </main>
  );
}
