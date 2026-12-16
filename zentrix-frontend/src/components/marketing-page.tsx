import Link from "next/link";

type MarketingPageProps = {
  eyebrow: string;
  title: string;
  intro: string;
  bullets: string[];
  ctaLabel?: string;
  ctaHref?: string;
};

export default function MarketingPage({
  eyebrow,
  title,
  intro,
  bullets,
  ctaLabel = "Create your account",
  ctaHref = "/register",
}: MarketingPageProps) {
  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <header className="border-b border-[#E4E8E5] bg-[#F7F8F7]">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-6">
          <Link href="/" className="text-xl font-bold tracking-tight">ZENTRIX<span className="text-[#FF7138]">.</span></Link>
          <nav className="flex items-center gap-5 text-sm text-[#686B63]">
            <Link href="/jobs" className="hover:text-[#14A800]">Opportunities</Link>
            <Link href="/companies" className="hover:text-[#14A800]">For companies</Link>
            <Link href="/login" className="font-semibold text-[#1F2421]">Sign in</Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#14A800]">{eyebrow}</p>
          <h1 className="mt-5 max-w-3xl text-5xl font-semibold leading-[1.08] tracking-[-2px] sm:text-6xl">{title}</h1>
          <p className="mt-7 max-w-2xl text-base leading-8 text-[#686B63]">{intro}</p>
          <Link href={ctaHref} className="mt-9 inline-flex bg-[#14A800] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#108A00]">{ctaLabel} <span className="ml-4">↗</span></Link>
        </div>
        <div className="self-center border-y border-[#D8C8B7] py-3">
          {bullets.map((bullet, index) => (
            <div key={bullet} className="flex gap-5 border-b border-[#E4E8E5] py-6 last:border-0">
              <span className="pt-1 text-xs font-bold text-[#14A800]">0{index + 1}</span>
              <p className="text-base leading-7 text-[#45483F]">{bullet}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="border-t border-[#E4E8E5] px-6 py-7 text-xs text-[#68736C]">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4">
          <span>© 2026 ZENTRIX. All rights reserved.</span>
          <div className="flex gap-5"><Link href="/about">About</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
        </div>
      </footer>
    </main>
  );
}
