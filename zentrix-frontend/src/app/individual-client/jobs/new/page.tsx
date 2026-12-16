import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import IndividualClientJobForm from "@/components/individual-client-job-form";

export const instant = false;

export default async function NewIndividualClientJobPage() {
  await requireRole(["INDIVIDUAL_CLIENT"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7]">
      <WorkspaceHeader workspace="Individual client" links={[{ label: "Overview", href: "/individual-client" }, { label: "My projects", href: "/individual-client/jobs" }, { label: "Post a project", href: "/individual-client/jobs/new" }]} />

      <IndividualClientJobForm />
    </main>
  );
}
