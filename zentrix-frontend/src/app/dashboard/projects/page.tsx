import { requireRole } from "@/lib/auth";
import FreelancerActiveProjects from "@/components/freelancer-active-projects";

export const instant = false;

export default async function FreelancerProjectsPage() {
  await requireRole(["FREELANCER"]);

  return <FreelancerActiveProjects />;
}
