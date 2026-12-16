import { requireRole } from "@/lib/auth";
import Link from "next/link";
import LogoutButton from "@/components/logout-button";

export const instant = false;

const workspaceLinks = [
  { title: "Find work", description: "Browse roles and projects matched to your skills.", href: "/dashboard/jobs", label: "Browse opportunities" },
  { title: "My applications", description: "Follow your applications and client responses.", href: "/dashboard/applications", label: "View applications" },
  { title: "My projects", description: "Manage active work, delivery, and payment milestones.", href: "/dashboard/projects", label: "Open projects" },
  { title: "Profile & skills", description: "Help clients understand your experience and expertise.", href: "/dashboard/profile", label: "Edit profile" },
  { title: "Portfolio", description: "Showcase selected projects and completed work.", href: "/dashboard/portfolio", label: "Manage portfolio" },
  { title: "Payouts", description: "Connect the account where approved project earnings should be sent.", href: "/settings/payouts", label: "Manage payouts" },
];

export default async function FreelancerDashboard() {
  const user = await requireRole(["FREELANCER"]);
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <header className="sticky top-0 z-40 border-b border-[#E4E8E5] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-10">
            <Link href="/dashboard" className="text-[22px] font-bold tracking-tight text-[#1F2421]">ZENTRIX<span className="text-[#FF7138]">.</span></Link>
            <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#515B55] md:flex" aria-label="Freelancer navigation">
              <Link href="/dashboard/jobs" className="hover:text-[#108A00]">Find work</Link>
              <Link href="/dashboard/applications" className="hover:text-[#108A00]">My applications</Link>
              <Link href="/dashboard/projects" className="hover:text-[#108A00]">My projects</Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-[#68736C] sm:block">Freelancer workspace</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E7F5E6] text-xs font-bold text-[#108A00]" aria-label={`Account for ${user.firstName}`}>{initials}</span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:py-10">
        <aside className="hidden lg:block">
          <div className="sticky top-28 rounded-xl border border-[#E4E8E5] bg-white p-3">
            <p className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#87918B]">Workspace</p>
            {[
              ["Overview", "/dashboard"],
              ["Find work", "/dashboard/jobs"],
              ["My applications", "/dashboard/applications"],
              ["My projects", "/dashboard/projects"],
              ["Profile & skills", "/dashboard/profile"],
              ["Portfolio", "/dashboard/portfolio"],
              ["Payouts", "/settings/payouts"],
            ].map(([label, href]) => (
              <Link key={href} href={href} aria-current={href === "/dashboard" ? "page" : undefined} className={`mb-1 flex rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${href === "/dashboard" ? "bg-[#EAF6E9] text-[#108A00]" : "text-[#515B55] hover:bg-[#F5F7F5] hover:text-[#108A00]"}`}>
                {label}
              </Link>
            ))}
          </div>
        </aside>

        <section className="min-w-0">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-[#68736C]">Freelancer workspace</p>
              <h1 className="mt-2 text-[30px] font-semibold tracking-[-1px] sm:text-[34px]">Welcome back, {user.firstName}</h1>
              <p className="mt-2 text-sm text-[#68736C]">Your work, opportunities, and professional profile in one place.</p>
            </div>
            <Link href="/dashboard/jobs" className="inline-flex items-center justify-center rounded-md bg-[#FF7138] px-5 py-3 text-sm font-semibold text-[#1C2459] transition hover:bg-[#E85A22]">Find work</Link>
          </div>

          <div className="mt-7 grid gap-5 xl:grid-cols-[1.35fr_0.85fr]">
            <section className="rounded-xl border border-[#E4E8E5] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#68736C]">Your account</p><h2 className="mt-2 text-xl font-semibold">Account information</h2></div>
                <span className="rounded-full bg-[#EAF6E9] px-3 py-1.5 text-xs font-semibold text-[#108A00]">{user.status === "ACTIVE" ? "Active" : user.status}</span>
              </div>
              <dl className="mt-6 grid gap-5 border-t border-[#EDF0ED] pt-5 sm:grid-cols-2">
                <div><dt className="text-xs text-[#78827C]">Email address</dt><dd className="mt-1 break-all text-sm font-medium">{user.email}</dd></div>
                <div><dt className="text-xs text-[#78827C]">Email verification</dt><dd className="mt-1 text-sm font-medium">{user.emailVerified ? "Verified" : "Not verified"}</dd></div>
              </dl>
            </section>

            <section className="rounded-xl border border-[#DCEBDD] bg-[#F0F8EF] p-6 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#108A00]">Recommended next step</p>
              <h2 className="mt-2 text-xl font-semibold">Make your profile stand out</h2>
              <p className="mt-3 text-sm leading-6 text-[#58665C]">Add your skills and experience, then highlight your best work in your portfolio.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/dashboard/profile" className="rounded-md bg-[#14A800] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#108A00]">Complete profile</Link>
                <Link href="/dashboard/portfolio" className="rounded-md border border-[#BED8BE] bg-white px-4 py-2.5 text-sm font-semibold text-[#285B27] hover:bg-[#F8FCF7]">Add portfolio work</Link>
              </div>
            </section>
          </div>

          <div className="mb-4 mt-10">
            <h2 className="text-xl font-semibold">Your workspace</h2>
            <p className="mt-1 text-sm text-[#68736C]">Choose where you would like to continue.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {workspaceLinks.map((item) => (
              <Link key={item.href} href={item.href} className="group rounded-xl border border-[#E4E8E5] bg-white p-5 transition hover:border-[#A9D5A6] hover:shadow-[0_8px_24px_-20px_rgba(31,36,33,0.45)]">
                <h3 className="text-[16px] font-semibold group-hover:text-[#108A00]">{item.title}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-[#68736C]">{item.description}</p>
                <span className="mt-5 inline-block text-sm font-semibold text-[#108A00]">{item.label}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
