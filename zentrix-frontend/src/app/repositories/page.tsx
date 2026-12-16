import type { Metadata } from "next";
import MarketingPage from "@/components/marketing-page";

export const metadata: Metadata = { title: "Developer projects" };

export default function RepositoriesPage() {
  return <MarketingPage eyebrow="Developer network" title="Let your work tell the story." intro="A strong professional presence helps people understand how you think, what you build, and where you can contribute. Start by creating your profile and adding portfolio projects." bullets={["Present selected projects and technical skills.", "Give clients context about your experience and approach.", "Keep your public professional profile current."]} ctaLabel="Build your profile" />;
}
