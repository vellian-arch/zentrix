"use client";

import Link from "next/link";

import { useEffect, useState } from "react";

type Job = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  countryCode: string | null;
  city: string | null;
  location: string | null;
  isRemote: boolean;
  compensationType: string | null;
  minimumBudget: number | string | null;
  maximumBudget: number | string | null;
  currency: string | null;
  salaryPeriod: string | null;
  publishedAt: string | null;
  createdAt: string;
  requiredSkills: {
    id?: string;
    name: string;
  }[];
  organization: {
    id: string;
    name: string;
    slug: string;
  };
};

type JobsResponse = {
  message: string;
  data: Job[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

const employmentTypes = [
  { value: "", label: "All employment types" },
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "FREELANCE", label: "Freelance" },
  { value: "INTERNSHIP", label: "Internship" },
  { value: "VOLUNTEER", label: "Volunteer" },
];

const arrangements = [
  { value: "", label: "All locations" },
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "ONSITE", label: "On-site" },
];

function readableLabel(value?: string | null) {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatCompensation(job: Job) {
  const minimum =
    job.minimumBudget !== null ? Number(job.minimumBudget) : null;
  const maximum =
    job.maximumBudget !== null ? Number(job.maximumBudget) : null;

  if (
    (minimum === null || !Number.isFinite(minimum)) &&
    (maximum === null || !Number.isFinite(maximum))
  ) {
    return null;
  }

  const currency = job.currency || "USD";
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  });

  let amount = "";

  if (minimum !== null && maximum !== null) {
    amount = `${formatter.format(minimum)} - ${formatter.format(maximum)}`;
  } else if (minimum !== null) {
    amount = `From ${formatter.format(minimum)}`;
  } else if (maximum !== null) {
    amount = `Up to ${formatter.format(maximum)}`;
  }

  return job.salaryPeriod
    ? `${amount} / ${readableLabel(job.salaryPeriod).toLowerCase()}`
    : amount;
}

function formatDate(date: string) {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export default function PublicJobsBrowser({ initialSearch = "" }: { initialSearch?: string }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [employmentType, setEmploymentType] = useState("");
  const [arrangement, setArrangement] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalJobs, setTotalJobs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadJobs() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });

      if (appliedSearch.trim()) {
        params.set("search", appliedSearch.trim());
      }

      if (employmentType) {
        params.set("employmentType", employmentType);
      }

      if (arrangement) {
        params.set("workArrangement", arrangement);
      }

      try {
        const response = await fetch(
          `/api/public/jobs?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            `Unable to retrieve jobs. Server returned ${response.status}.`
          );
        }

        const result: JobsResponse = await response.json();

        setJobs(result.data || []);
        setTotalJobs(result.pagination?.total ?? 0);
        setTotalPages(result.pagination?.totalPages ?? 0);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading jobs."
        );
        setJobs([]);
        setTotalJobs(0);
        setTotalPages(0);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadJobs();

    return () => controller.abort();
  }, [page, appliedSearch, employmentType, arrangement, retryCount]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search);
  }

  function clearFilters() {
    setSearch("");
    setAppliedSearch("");
    setEmploymentType("");
    setArrangement("");
    setPage(1);
  }

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-bold tracking-tight">
            ZENTRIX<span className="text-[#FF7138]">.</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <Link href="/jobs" className="text-[#1F2421]">Find jobs</Link>
            <Link href="/hackathons" className="hover:text-[#1F2421]">Hackathons</Link>
            <Link href="/repositories" className="hover:text-[#1F2421]">Developer network</Link>
            <Link href="/companies" className="hover:text-[#1F2421]">For companies</Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link href="/login" className="hidden text-sm font-semibold sm:block">
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#35382F]"
            >
              Join Zentrix
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-[#1F2421] px-6 py-16 text-white md:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-[#BCE6B8]">
            Opportunities at Zentrix
          </p>

          <h1 className="max-w-3xl text-4xl font-semibold leading-tight md:text-5xl">
            Find work that moves your career forward.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">
            Discover technology opportunities from companies looking for
            talented people around the world.
          </p>

          <form
            onSubmit={handleSearch}
            className="mt-9 grid gap-3 rounded-xl bg-white p-3 md:grid-cols-[1fr_auto]"
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Job title, company, or skill"
              className="min-w-0 rounded-lg px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />

            <button
              type="submit"
              className="rounded-lg bg-[#14A800] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#3D669F]"
            >
              Search jobs
            </button>
          </form>
        </div>
      </section>

      <section id="job-results" className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#14A800]">
              EXPLORE OPPORTUNITIES
            </p>
            <h2 className="mt-2 text-3xl font-semibold">
              Technology jobs
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {loading
                ? "Loading opportunities..."
                : `${totalJobs} ${totalJobs === 1 ? "opportunity" : "opportunities"} available`}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={employmentType}
              onChange={(event) => {
                setEmploymentType(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none"
            >
              {employmentTypes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              value={arrangement}
              onChange={(event) => {
                setArrangement(event.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none"
            >
              {arrangements.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-600">
              Loading published opportunities...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-white px-6 py-16 text-center">
            <h3 className="text-xl font-semibold">
              We couldn&apos;t load the jobs
            </h3>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <button
              onClick={() => setRetryCount((current) => current + 1)}
              className="mt-5 rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white hover:bg-[#35382F]"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && jobs.length > 0 && (
          <div className="grid gap-5 lg:grid-cols-2">
            {jobs.map((job) => {
              const compensation = formatCompensation(job);
              const location = job.isRemote
                ? "Remote"
                : [job.city, job.countryCode, job.location]
                    .filter(Boolean)
                    .filter(
                      (value, index, array) => array.indexOf(value) === index
                    )
                    .join(", ") || "Location not specified";

              return (
                <article
                  key={job.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-slate-300 hover:shadow-md"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#E7F0EB] text-lg font-bold text-[#35382F]">
                      {job.organization.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-semibold">
                        {job.organization.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {job.publishedAt
                          ? `Published ${formatDate(job.publishedAt)}`
                          : `Posted ${formatDate(job.createdAt)}`}
                      </p>
                    </div>
                  </div>

                  <h3 className="mt-6 text-xl font-semibold">
                    {job.title}
                  </h3>

                  {job.summary && (
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">
                      {job.summary}
                    </p>
                  )}

                  <p className="mt-3 text-sm text-slate-500">
                    {location}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-md bg-[#EAF6E9] px-3 py-1.5 text-xs font-medium text-[#285B27]">
                      {readableLabel(job.employmentType)}
                    </span>
                    <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                      {readableLabel(job.workArrangement)}
                    </span>
                    {job.experienceLevel && (
                      <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                        {readableLabel(job.experienceLevel)}
                      </span>
                    )}
                  </div>

                  {job.requiredSkills?.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      {job.requiredSkills.map((skill, index) => (
                        <span
                          key={skill.id || `${skill.name}-${index}`}
                          className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
                        >
                          {skill.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                    <div>
                      <p className="text-xs text-slate-500">Compensation</p>
                      <p className="mt-1 font-semibold">
                        {compensation || "Not disclosed"}
                      </p>
                    </div>

                    <Link
                      href={`/jobs/${encodeURIComponent(job.id)}`}
                      className="rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#35382F]"
                    >
                      View opportunity
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && !error && jobs.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E7F0EB] text-[#35382F]">
              <span className="text-2xl" aria-hidden="true">⌕</span>
            </div>

            <h3 className="mt-5 text-xl font-semibold">
              {totalJobs === 0
                ? "No opportunities published yet"
                : "No matching jobs found"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {totalJobs === 0
                ? "We&apos;re preparing opportunities from verified companies. Please check back soon."
                : "Try adjusting your search or filters to find available opportunities."}
            </p>

            {(search || employmentType || arrangement) && (
              <button
                onClick={clearFilters}
                className="mt-5 text-sm font-semibold text-[#14A800] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-4">
            <button
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="text-sm text-slate-600">
              Page {page} of {totalPages}
            </span>

            <button
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </section>

      <footer className="border-t border-slate-200 bg-white px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 text-sm text-slate-500 sm:flex-row">
          <p>&copy; 2026 ZENTRIX. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/about" className="hover:text-[#1F2421]">About</Link>
            <Link href="/privacy" className="hover:text-[#1F2421]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#1F2421]">Terms</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
