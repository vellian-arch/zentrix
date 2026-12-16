import { requireRole } from "@/lib/auth";
import FreelancerApplications from "@/components/freelancer-applications";

export const instant = false;

export default async function FreelancerApplicationsPage() {
  await requireRole(["FREELANCER"]);

  return <FreelancerApplications />;
}
