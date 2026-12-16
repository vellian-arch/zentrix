import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import FreelancerJobDiscovery from "@/components/freelancer-job-discovery";

export const instant = false;

export default async function FreelancerJobsPage() {
  await requireRole(["FREELANCER"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <WorkspaceHeader workspace="Freelancer" links={[{ label: "Overview", href: "/dashboard" }, { label: "Find work", href: "/dashboard/jobs" }, { label: "Applications", href: "/dashboard/applications" }, { label: "Projects", href: "/dashboard/projects" }]} />

      <section className="mx-auto max-w-7xl px-6 py-12">
        <p className="text-sm font-semibold text-[#14A800]">
          OPPORTUNITIES
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          Find projects
        </h1>
        <p className="mt-2 text-sm text-[#68736C]">
          Discover technology projects from companies and individual clients,
          matched to your skills and experience.
        </p>

        <div className="mt-8">
          <FreelancerJobDiscovery />
        </div>
      </section>
    </main>
  );
}
