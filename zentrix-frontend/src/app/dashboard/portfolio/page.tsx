import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import FreelancerPortfolio from "@/components/freelancer-portfolio";

export const instant = false;

export default async function FreelancerPortfolioPage() {
  await requireRole(["FREELANCER"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <WorkspaceHeader workspace="Freelancer" links={[{ label: "Overview", href: "/dashboard" }, { label: "Find work", href: "/dashboard/jobs" }, { label: "Applications", href: "/dashboard/applications" }, { label: "Projects", href: "/dashboard/projects" }]} />

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-semibold text-[#14A800]">
            FREELANCER WORKSPACE
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Your portfolio
          </h1>
          <p className="mt-2 text-sm text-[#68736C]">
            Showcase your experience and the projects you have completed.
          </p>
        </div>

        <FreelancerPortfolio />
      </section>
    </main>
  );
}
