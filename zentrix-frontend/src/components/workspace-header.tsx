import Link from "next/link";
import LogoutButton from "@/components/logout-button";

type WorkspaceHeaderProps = {
  workspace: "Freelancer" | "Company" | "Individual client";
  links: { label: string; href: string }[];
};

export default function WorkspaceHeader({ workspace, links }: WorkspaceHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E8E5] bg-white">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-[22px] font-bold tracking-tight text-[#1F2421]">ZENTRIX<span className="text-[#FF7138]">.</span></Link>
          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[#515B55] md:flex" aria-label={`${workspace} navigation`}>
            {links.map((link) => <Link key={link.href} href={link.href} className="transition hover:text-[#108A00]">{link.label}</Link>)}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden text-sm text-[#68736C] sm:block">{workspace} workspace</span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
