import type { Metadata } from "next";
import MarketingPage from "@/components/marketing-page";

export const metadata: Metadata = { title: "Hire technology talent" };

export default function CompaniesPage() {
  return <MarketingPage eyebrow="For organisations" title="Build a team that moves your work forward." intro="Publish technology opportunities, review relevant applications, and bring skilled professionals into the work your business needs done." bullets={["Share roles with a focused network of technology professionals.", "Review applications and manage candidate conversations in one place.", "Agree on project terms and payment milestones before work begins."]} ctaLabel="Create a company account" />;
}
