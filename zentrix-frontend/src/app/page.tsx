import Link from "next/link";

const disciplines = [
  "Software engineering",
  "Product design",
  "Data and AI",
  "Cloud infrastructure",
  "Cybersecurity",
  "Quality engineering",
];

const audiences = [
  {
    number: "01",
    title: "Find work that fits",
    description:
      "Discover technology opportunities, show clients what you can do, and manage applications in one place.",
    link: "Explore opportunities",
    href: "/jobs",
    tone: "bg-[#F1F6F1]",
  },
  {
    number: "02",
    title: "Build your team",
    description:
      "Companies can publish roles and review applications from professionals with relevant skills.",
    link: "Hire on ZENTRIX",
    href: "/companies",
    tone: "bg-[#F4F5F2]",
  },
  {
    number: "03",
    title: "Get expert help",
    description:
      "Individual clients can define a project, choose a professional, and agree on clear delivery terms.",
    link: "Start a project",
    href: "/individual-client",
    tone: "bg-[#F5F3ED]",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F7F8F6] text-[#17231D]">
      <header className="sticky top-0 z-40 border-b border-[#E5EAE5] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link href="/" className="text-[22px] font-bold tracking-[-1px]" aria-label="ZENTRIX home">
            ZENTRIX<span className="text-[#FF7138]">.</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-[#526057] md:flex" aria-label="Main navigation">
            <Link href="/jobs" className="transition hover:text-[#16834B]">Find work</Link>
            <Link href="/companies" className="transition hover:text-[#16834B]">Hire talent</Link>
            <Link href="/about" className="transition hover:text-[#16834B]">How it works</Link>
          </nav>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link href="/login" className="hidden text-sm font-semibold text-[#34443B] transition hover:text-[#16834B] sm:block">Sign in</Link>
            <Link href="/register" className="rounded-lg bg-[#16834B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#10683B] sm:px-5">Join ZENTRIX</Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-14 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.04fr_0.96fr] lg:px-12 lg:py-24">
          <div className="relative z-10">
            <p className="inline-flex items-center rounded-full border border-[#DCE9DF] bg-[#F2F8F3] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.15em] text-[#277347]">
              Technology talent marketplace
            </p>
            <h1 className="mt-6 max-w-[680px] text-[44px] font-semibold leading-[1.04] tracking-[-2.5px] sm:text-[58px] lg:text-[70px]">
              Find your people.
              <span className="mt-1 block text-[#16834B]">Make good work happen.</span>
            </h1>
            <p className="mt-6 max-w-[570px] text-base leading-7 text-[#637168] sm:text-[17px] sm:leading-8">
              ZENTRIX brings technology professionals, companies, and individual clients together to find opportunities, build teams, and deliver projects with clear terms.
            </p>

            <form action="/jobs" method="get" className="mt-8 flex max-w-[620px] flex-col gap-2 rounded-xl border border-[#DDE4DE] bg-white p-2 shadow-[0_18px_55px_-40px_rgba(23,35,29,0.45)] sm:flex-row sm:items-center">
              <label className="sr-only" htmlFor="home-job-search">Search technology work</label>
              <input
                id="home-job-search"
                name="search"
                type="search"
                placeholder="Try software, design, data..."
                className="h-12 min-w-0 flex-1 rounded-lg bg-transparent px-3 text-sm text-[#17231D] outline-none placeholder:text-[#89958D] focus-visible:ring-2 focus-visible:ring-[#16834B]"
              />
              <button type="submit" className="h-12 rounded-lg bg-[#6757C8] px-6 text-sm font-semibold text-white transition hover:bg-[#5143AE]">
                Search opportunities
              </button>
            </form>

            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#65736A]">
              <span>For freelancers</span>
              <span>For companies</span>
              <span>For individual clients</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[570px] lg:ml-auto">
            <div className="absolute -right-14 -top-16 h-52 w-52 rounded-full bg-[#DDEFE0] blur-2xl" />
            <div className="absolute -bottom-12 -left-10 h-48 w-48 rounded-full bg-[#E9EBDD] blur-2xl" />
            <div className="relative overflow-hidden rounded-[28px] bg-[#6757C8] p-5 text-white shadow-[0_32px_90px_-46px_rgba(77,66,168,0.4)] sm:p-7">
              <div className="absolute -right-14 -top-16 h-64 w-64 rounded-full border border-white/10" />
              <div className="absolute -right-4 -top-6 h-44 w-44 rounded-full border border-white/10" />
              <div className="relative">
                <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7D7C1]">A clearer project flow</p>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">From first hello to final handoff</h2>
                  </div>
                  <div className="hidden rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-right sm:block">
                    <p className="text-[10px] uppercase tracking-wider text-[#B7D7C1]">Built around</p>
                    <p className="mt-1 text-xs font-semibold">Clear agreements</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-5 sm:gap-3">
                  {[
                    ["01", "Discover"],
                    ["02", "Agree"],
                    ["03", "Deliver"],
                  ].map(([number, label], index) => (
                    <div key={number} className={`rounded-xl border p-3 sm:p-4 ${index === 1 ? "border-[#B9E0C3] bg-[#E2F1E4] text-[#173D2C]" : "border-white/15 bg-white/[0.06] text-white"}`}>
                      <p className={`text-[10px] font-bold ${index === 1 ? "text-[#39744D]" : "text-[#B7D7C1]"}`}>{number}</p>
                      <p className="mt-4 text-sm font-semibold">{label}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-white p-4 text-[#17231D] sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#758178]">Illustrative payment structure</p>
                      <p className="mt-1 text-sm font-semibold">Project milestones</p>
                    </div>
                    <p className="rounded-full bg-[#F0F6F0] px-3 py-1.5 text-[10px] font-semibold text-[#39744D]">Confirmation required</p>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E3E9E3] p-3.5">
                      <div className="flex items-baseline justify-between gap-2"><span className="text-xs font-medium text-[#647168]">Upfront</span><span className="text-2xl font-semibold tracking-tight">40%</span></div>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E9EEE9]"><div className="h-full w-2/5 rounded-full bg-[#16834B]" /></div>
                    </div>
                    <div className="rounded-xl border border-[#E3E9E3] p-3.5">
                      <div className="flex items-baseline justify-between gap-2"><span className="text-xs font-medium text-[#647168]">Completion</span><span className="text-2xl font-semibold tracking-tight">60%</span></div>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E9EEE9]"><div className="h-full w-3/5 rounded-full bg-[#B7D7C1]" /></div>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-[#758178]">Payment actions follow the agreement and required client confirmations.</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#D5E5D9]">A workspace for the whole project</p>
                  <Link href="/about" className="text-xs font-semibold text-white underline decoration-white/40 underline-offset-4">See how it works</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#E4E9E4] bg-[#F4F6F2]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-8 sm:px-8 lg:flex-row lg:items-center lg:gap-10 lg:px-12">
          <div className="shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#617067]">Explore by discipline</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {disciplines.map((discipline) => (
              <Link key={discipline} href={`/jobs?search=${encodeURIComponent(discipline)}`} className="rounded-full border border-[#DCE3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#405047] transition hover:border-[#16834B] hover:text-[#12673D]">
                {discipline}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#16834B]">One marketplace, three ways in</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-1.3px] sm:text-4xl">Make the next step work for you.</h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-[#637168]">Whether you are looking for work or looking for talent, start with a clear path.</p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {audiences.map((audience) => (
            <article key={audience.number} className={`flex min-h-[260px] flex-col rounded-2xl border border-[#E4E9E4] p-6 sm:p-7 ${audience.tone}`}>
              <p className="text-xs font-bold tracking-[0.14em] text-[#16834B]">{audience.number}</p>
              <h3 className="mt-7 text-xl font-semibold tracking-tight">{audience.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-[#637168]">{audience.description}</p>
              <Link href={audience.href} className="mt-7 inline-flex w-fit items-center rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#20352A] ring-1 ring-[#DCE4DC] transition hover:ring-[#16834B]">
                {audience.link}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#6757C8] text-white">
        <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#B7D7C1]">The process</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-1.2px] sm:text-4xl">Good work needs clear expectations.</h2>
            <p className="mt-4 text-sm leading-7 text-[#D3E2D7]">ZENTRIX keeps the important project steps visible, from choosing the right person through delivery review.</p>
          </div>
          <div className="mt-10 grid gap-0 border-y border-white/20 md:grid-cols-3">
            {[
              ["01", "Discover", "Explore opportunities or review professionals for your project."],
              ["02", "Agree", "Confirm the project amount, delivery deadline, and payment terms."],
              ["03", "Deliver", "Track submissions and review work before completion payment."],
            ].map(([number, title, copy]) => (
              <div key={number} className="border-b border-white/20 py-6 md:border-b-0 md:border-r md:px-6 md:first:pl-0 md:last:border-r-0 md:last:pr-0">
                <p className="text-xs font-bold text-[#B7D7C1]">{number}</p>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-[#D3E2D7]">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-8 rounded-[24px] bg-[#EAF3EA] p-7 sm:p-10 lg:flex-row lg:items-center lg:p-12">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#39744D]">Start with ZENTRIX</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-1.2px] sm:text-4xl">Bring your next project into focus.</h2>
            <p className="mt-4 text-sm leading-6 text-[#52665A]">Create an account as a freelancer, company, or individual client.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="rounded-lg bg-[#6757C8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5143AE]">Create an account</Link>
            <Link href="/about" className="rounded-lg border border-[#C8D9CA] bg-white px-5 py-3 text-sm font-semibold text-[#244431] transition hover:border-[#16834B]">How it works</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E4E9E4] bg-white">
        <div className="mx-auto grid max-w-[1440px] gap-9 px-5 py-10 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-12">
          <div>
            <Link href="/" className="text-xl font-bold tracking-tight">ZENTRIX<span className="text-[#FF7138]">.</span></Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-[#718078]">Technology work, thoughtfully connected.</p>
          </div>
          <div><h3 className="text-xs font-bold uppercase tracking-wider">Explore</h3><div className="mt-4 flex flex-col gap-3 text-sm text-[#718078]"><Link href="/jobs">Find work</Link><Link href="/companies">Hire talent</Link></div></div>
          <div><h3 className="text-xs font-bold uppercase tracking-wider">Community</h3><div className="mt-4 flex flex-col gap-3 text-sm text-[#718078]"><Link href="/repositories">Developer projects</Link><Link href="/hackathons">Hackathons</Link></div></div>
          <div><h3 className="text-xs font-bold uppercase tracking-wider">Company</h3><div className="mt-4 flex flex-col gap-3 text-sm text-[#718078]"><Link href="/about">About ZENTRIX</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div></div>
        </div>
        <div className="border-t border-[#E5EAE5] px-5 py-4 text-xs text-[#829087] sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-3"><span>© 2026 ZENTRIX. All rights reserved.</span><Link href="/login" className="font-medium hover:text-[#16834B]">Sign in</Link></div>
        </div>
      </footer>
    </main>
  );
}
