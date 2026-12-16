import type { Metadata } from "next";
import MarketingPage from "@/components/marketing-page";

export const metadata: Metadata = { title: "Technology community" };

export default function HackathonsPage() {
  return <MarketingPage eyebrow="Community" title="Make room for ideas worth building." intro="ZENTRIX is growing its technology community features. Create a professional profile, connect through your work, and keep an eye out as new collaborative programs become available." bullets={["Showcase practical work and the skills behind it.", "Find opportunities to collaborate with other professionals.", "Community programs and hackathon listings are being prepared."]} ctaLabel="Join the network" />;
}
