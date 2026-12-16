import WorkspaceHeader from "@/components/workspace-header";
import { requireRole } from "@/lib/auth";
import CompanyDashboard from "@/components/company-dashboard";

export const instant = false;

export default async function CompanyDashboardPage() {
  const user = await requireRole(["COMPANY"]);

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <WorkspaceHeader workspace="Company" links={[{ label: "Overview", href: "/company" }, { label: "Projects", href: "/company" }]} />

      <section className="mx-auto max-w-7xl px-6 pt-8">
        <p className="text-sm text-[#68736C]">
          Welcome back, {user.firstName}.
        </p>
      </section>

      <CompanyDashboard />
    </main>
  );
}
