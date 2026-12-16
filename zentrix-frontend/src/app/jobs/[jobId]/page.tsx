import Link from "next/link";
import { notFound } from "next/navigation";
import { getBackendUrl } from "@/lib/backend";

export const instant = false;

type PublicJob = {
  id: string;
  title: string;
  summary: string | null;
  description: string;
  responsibilities: string | null;
  qualifications: string | null;
  benefits: string | null;
  applicationInstructions: string | null;
  applicationMethod: string | null;
  openings: number;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  countryCode: string | null;
  city: string | null;
  location: string | null;
  isRemote: boolean;
  compensationType: string;
  minimumBudget: string | number | null;
  maximumBudget: string | number | null;
  currency: string | null;
  salaryPeriod: string | null;
  applicationDeadline: string | null;
  requiredSkills: { id: string; name: string }[];
  organization: { name: string; slug: string };
};

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function budget(job: PublicJob) {
  if (!job.minimumBudget && !job.maximumBudget) return "Compensation not disclosed";
  const currency = job.currency || "USD";
  const format = (value: string | number) => new Intl.NumberFormat("en", {
    style: "currency", currency, maximumFractionDigits: 0,
  }).format(Number(value));
  const range = job.minimumBudget && job.maximumBudget
    ? `${format(job.minimumBudget)} – ${format(job.maximumBudget)}`
    : format((job.minimumBudget ?? job.maximumBudget) as string | number);
  return job.salaryPeriod ? `${range} / ${label(job.salaryPeriod).toLowerCase()}` : range;
}

async function getJob(jobId: string): Promise<PublicJob | null> {
  const backendUrl = getBackendUrl();
  if (!backendUrl) return null;

  try {
    const response = await fetch(`${backendUrl}/public/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Job service returned ${response.status}.`);
    const result = await response.json();
    return result.job ?? null;
  } catch {
    throw new Error("We couldn't reach the jobs service. Please try again shortly.");
  }
}

export default async function PublicJobDetailPage({ params }: PageProps<"/jobs/[jobId]">) {
  const { jobId } = await params;
  const job = await getJob(jobId);
  if (!job) notFound();

  const location = job.isRemote ? "Remote" : [job.city, job.countryCode, job.location].filter(Boolean).join(", ") || "Location not specified";
  const details: [string, string | null][] = [
    ["Responsibilities", job.responsibilities],
    ["Qualifications", job.qualifications],
    ["Benefits", job.benefits],
    ["Application instructions", job.applicationInstructions],
  ] as const;

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-bold tracking-tight">ZENTRIX<span className="text-[#FF7138]">.</span></Link>
          <Link href="/jobs" className="text-sm font-semibold text-slate-600 hover:text-[#1F2421]">All opportunities</Link>
        </div>
      </header>
      <article className="mx-auto max-w-5xl px-6 py-10 sm:py-14">
        <Link href="/jobs" className="text-sm font-medium text-[#14A800]">← Back to opportunities</Link>
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
          <p className="text-sm font-semibold text-[#14A800]">{job.organization.name}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{job.title}</h1>
          <p className="mt-4 text-sm text-slate-500">{location} · {label(job.employmentType)} · {label(job.experienceLevel)}</p>
          <p className="mt-6 text-lg font-semibold">{budget(job)}</p>
          {job.summary && <p className="mt-5 whitespace-pre-line leading-7 text-slate-600">{job.summary}</p>}
          <div className="mt-8 flex flex-wrap gap-2">
            {job.requiredSkills.map((skill) => <span key={skill.id} className="rounded-md bg-[#EAF6E9] px-3 py-1.5 text-xs font-medium text-[#285B27]">{skill.name}</span>)}
          </div>
          <Link href={`/login?next=${encodeURIComponent(`/dashboard/jobs?jobId=${job.id}&search=${job.title}`)}`} className="mt-8 inline-flex rounded-lg bg-[#14A800] px-6 py-3 text-sm font-semibold text-white hover:bg-[#108A00]">Sign in to apply</Link>
          {job.applicationDeadline && <p className="mt-3 text-xs text-slate-500">Applications close {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(job.applicationDeadline))}</p>}
        </section>
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
          <h2 className="text-xl font-semibold">About this opportunity</h2>
          <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">{job.description}</p>
          <dl className="mt-8 space-y-8">
            {details.filter((item) => Boolean(item[1])).map(([heading, content]) => (
              <div key={heading}><dt className="font-semibold">{heading}</dt><dd className="mt-2 whitespace-pre-line leading-7 text-slate-600">{content}</dd></div>
            ))}
          </dl>
        </section>
      </article>
    </main>
  );
}
