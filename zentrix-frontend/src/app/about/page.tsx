import type { Metadata } from "next";
import MarketingPage from "@/components/marketing-page";

export const metadata: Metadata = { title: "About ZENTRIX" };

export default function AboutPage() {
  return <MarketingPage eyebrow="About ZENTRIX" title="Better work begins with better connections." intro="ZENTRIX brings technology professionals, companies, and individual clients together in one marketplace. Our goal is to make it easier to find the right people, agree on clear terms, and deliver meaningful work." bullets={["A place for independent technology professionals to discover work.", "Tools for organisations and individuals to hire with clarity.", "Structured project agreements with visible milestones and confirmations."]} ctaLabel="Explore opportunities" ctaHref="/jobs" />;
}
