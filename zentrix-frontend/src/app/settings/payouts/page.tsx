import { requireRole } from "@/lib/auth";
import WorkspaceHeader from "@/components/workspace-header";
import FreelancerPayoutSettings from "@/components/freelancer-payout-settings";

export const instant = false;

export default async function FreelancerPayoutSettingsPage() {
  const user = await requireRole(["FREELANCER"]);
  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <WorkspaceHeader workspace="Freelancer" links={[{ label: "Overview", href: "/dashboard" }, { label: "Find work", href: "/dashboard/jobs" }, { label: "Applications", href: "/dashboard/applications" }, { label: "Projects", href: "/dashboard/projects" }, { label: "Payouts", href: "/settings/payouts" }]} />
      <FreelancerPayoutSettings email={user.email} />
    </main>
  );
}
