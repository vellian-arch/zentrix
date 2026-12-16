/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import { useCallback, useEffect, useState } from "react";

type Job = {
  id: string;
  title: string;
  summary: string | null;
  description: string;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  countryCode: string | null;
  city: string | null;
  isRemote: boolean;
  compensationType: string;
  minimumBudget: string | number | null;
  maximumBudget: string | number | null;
  currency: string | null;
  applicationDeadline: string | null;
  publishedAt: string | null;
  clientType: "COMPANY" | "INDIVIDUAL_CLIENT";
  clientName: string;
  requiredSkills: {
    name: string;
    requiredProficiency: string | null;
  }[];
  match: {
    score: number;
    matchedSkills: string[];
    missingSkills: string[];
    reasons: string[];
    breakdown: {
      skills: number;
      experience: number;
      preferences: number;
      location: number;
    };
  };
};

type DiscoveryResponse = {
  message?: string;
  data?: Job[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

const employmentTypes = [
  ["", "All employment types"],
  ["FULL_TIME", "Full-time"],
  ["PART_TIME", "Part-time"],
  ["CONTRACT", "Contract"],
  ["FREELANCE", "Freelance"],
  ["INTERNSHIP", "Internship"],
  ["VOLUNTEER", "Volunteer"],
];

const workArrangements = [
  ["", "All work arrangements"],
  ["REMOTE", "Remote"],
  ["HYBRID", "Hybrid"],
  ["ONSITE", "On-site"],
];

const experienceLevels = [
  ["", "All experience levels"],
  ["ENTRY_LEVEL", "Entry level"],
  ["JUNIOR", "Junior"],
  ["INTERMEDIATE", "Intermediate"],
  ["SENIOR", "Senior"],
  ["EXPERT", "Expert"],
];

const sortOptions = [
  ["best_match", "Best match"],
  ["newest", "Newest"],
  ["deadline", "Closing soon"],
];

function formatEnum(value: string) {
  const labels: Record<string, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACT: "Contract",
    FREELANCE: "Freelance",
    INTERNSHIP: "Internship",
    VOLUNTEER: "Volunteer",
    REMOTE: "Remote",
    HYBRID: "Hybrid",
    ONSITE: "On-site",
    ENTRY_LEVEL: "Entry level",
    JUNIOR: "Junior",
    INTERMEDIATE: "Intermediate",
    SENIOR: "Senior",
    EXPERT: "Expert",
    NEGOTIABLE: "Negotiable",
  };

  return labels[value] ??
    value.toLowerCase().replaceAll("_", " ");
}

function formatMoney(value: string | number | null, currency: string | null) {
  if (value === null) return null;

  const amount = Number(value);

  if (!Number.isFinite(amount)) return null;

  return `${currency ?? ""} ${amount.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`.trim();
}

function compensation(job: Job) {
  const minimum = formatMoney(job.minimumBudget, job.currency);
  const maximum = formatMoney(job.maximumBudget, job.currency);

  if (job.compensationType === "NEGOTIABLE") return "Negotiable";
  if (minimum && maximum && minimum !== maximum) {
    return `${minimum} – ${maximum}`;
  }
  if (minimum) return minimum;
  if (maximum) return maximum;

  return formatEnum(job.compensationType);
}

export default function FreelancerJobDiscovery() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [city, setCity] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [workArrangement, setWorkArrangement] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [skill, setSkill] = useState("");
  const [sortBy, setSortBy] = useState("best_match");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<DiscoveryResponse["pagination"]>();
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [proposedBudget, setProposedBudget] = useState("");
  const [applicationCurrency, setApplicationCurrency] = useState("USD");
  const [submittingApplication, setSubmittingApplication] = useState(false);
  const [applicationError, setApplicationError] = useState("");
  const [applicationSuccess, setApplicationSuccess] = useState("");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const requestedUrl = new URLSearchParams(window.location.search);
      const requestedJobId = requestedUrl.get("jobId");
      const searchFromRequestedJob = requestedUrl.get("search");
      const params = new URLSearchParams({
        page: String(page),
        limit: requestedJobId ? "100" : "12",
        sortBy,
      });

      if (search.trim() || searchFromRequestedJob) {
        params.set("search", search.trim() || searchFromRequestedJob || "");
      }
      if (countryCode.trim()) params.set("countryCode", countryCode.trim());
      if (city.trim()) params.set("city", city.trim());
      if (employmentType) params.set("employmentType", employmentType);
      if (workArrangement) params.set("workArrangement", workArrangement);
      if (experienceLevel) params.set("experienceLevel", experienceLevel);
      if (skill.trim()) params.set("skill", skill.trim());

      const response = await fetch(
        `/api/freelancer/jobs/discover?${params.toString()}`,
        { cache: "no-store" }
      );

      const result: DiscoveryResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to load projects."
        );
      }

      setJobs(Array.isArray(result.data) ? result.data : []);
      setPagination(result.pagination);

      const requestedJob = result.data?.find((job) => job.id === requestedJobId);
      if (requestedJob) {
        setSelectedJob(requestedJob);
        if (searchFromRequestedJob && !search.trim()) {
          setSearch(searchFromRequestedJob);
        }
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete("jobId");
        nextUrl.searchParams.delete("search");
        window.history.replaceState(null, "", nextUrl.toString());
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
      setJobs([]);
      setPagination(undefined);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sortBy,
    search,
    countryCode,
    city,
    employmentType,
    workArrangement,
    experienceLevel,
    skill,
  ]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  async function submitApplication() {
    if (!selectedJob || submittingApplication) return;

    setSubmittingApplication(true);
    setApplicationError("");
    setApplicationSuccess("");

    try {
      const payload: {
        coverLetter?: string;
        proposedBudget?: number;
        currency?: string;
      } = {};

      if (coverLetter.trim()) {
        payload.coverLetter = coverLetter.trim();
      }

      if (proposedBudget.trim()) {
        const amount = Number(proposedBudget);

        if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99) {
          throw new Error("Enter a valid proposed budget.");
        }

        if (!/^[A-Z]{3}$/.test(applicationCurrency)) {
          throw new Error("Enter a valid 3-letter uppercase currency code.");
        }

        payload.proposedBudget = amount;
        payload.currency = applicationCurrency;
      }

      const response = await fetch(
        `/api/freelancer/jobs/${encodeURIComponent(selectedJob.id)}/applications`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to submit your application."
        );
      }

      setApplicationSuccess(
        result.message || "Your application was submitted successfully."
      );
      setSelectedJob(null);
      setCoverLetter("");
      setProposedBudget("");
      setApplicationCurrency("USD");
    } catch (err) {
      setApplicationError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSubmittingApplication(false);
    }
  }

  function resetFilters() {
    setSearch("");
    setCountryCode("");
    setCity("");
    setEmploymentType("");
    setWorkArrangement("");
    setExperienceLevel("");
    setSkill("");
    setSortBy("best_match");
    setPage(1);
  }

  return (
    <div>
      <div className="rounded-xl border border-[#E4E8E5] bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search projects or clients"
            className="rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm outline-none focus:border-[#14A800]"
          />

          <input
            value={skill}
            onChange={(event) => {
              setSkill(event.target.value);
              setPage(1);
            }}
            placeholder="Filter by required skill"
            className="rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm outline-none focus:border-[#14A800]"
          />

          <select
            value={employmentType}
            onChange={(event) => {
              setEmploymentType(event.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-3 text-sm"
          >
            {employmentTypes.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <select
            value={workArrangement}
            onChange={(event) => {
              setWorkArrangement(event.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-3 text-sm"
          >
            {workArrangements.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <select
            value={experienceLevel}
            onChange={(event) => {
              setExperienceLevel(event.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-3 text-sm"
          >
            {experienceLevels.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(event) => {
              setSortBy(event.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-3 text-sm"
          >
            {sortOptions.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>

          <input
            value={countryCode}
            onChange={(event) => {
              setCountryCode(event.target.value.toUpperCase().slice(0, 2));
              setPage(1);
            }}
            placeholder="Country code (e.g. KE)"
            maxLength={2}
            className="rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm uppercase outline-none focus:border-[#14A800]"
          />

          <input
            value={city}
            onChange={(event) => {
              setCity(event.target.value);
              setPage(1);
            }}
            placeholder="City"
            className="rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm outline-none focus:border-[#14A800]"
          />

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm font-semibold text-[#40536D] transition hover:bg-[#F7F8F7]"
          >
            Clear filters
          </button>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Available projects</h2>
          <p className="mt-1 text-sm text-[#68736C]">
            {pagination
              ? `${pagination.total} opportunities found`
              : "Projects matched to your profile"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadJobs()}
          disabled={loading}
          className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#F7F8F7] disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="mt-6 rounded-xl border border-[#E4E8E5] bg-white p-10 text-center text-sm text-[#68736C]">
          Finding projects that match your profile...
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="mt-6 rounded-xl border border-[#E4E8E5] bg-white px-6 py-16 text-center">
          <h3 className="text-lg font-semibold">No projects found</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68736C]">
            There are no projects matching your current filters. Try adjusting
            your search or updating your professional profile and skills.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white hover:bg-[#203B69]"
          >
            Clear all filters
          </button>
        </div>
      )}

      {!loading && jobs.length > 0 && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {jobs.map((job) => (
            <article
              key={job.id}
              className="rounded-xl border border-[#E4E8E5] bg-white p-6 shadow-sm transition hover:border-[#B8C9DE] hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#14A800]">
                    {job.clientType === "COMPANY"
                      ? "Company project"
                      : "Individual client"}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[#1F2421]">
                    {job.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#68736C]">
                    {job.clientName}
                  </p>
                </div>

                <div className="shrink-0 rounded-lg bg-[#EDF3FB] px-3 py-2 text-center">
                  <p className="text-xl font-bold text-[#315D98]">
                    {job.match.score}%
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#68736C]">
                    Match
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-[#53657D]">
                {job.summary || job.description}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {[job.employmentType, job.workArrangement, job.experienceLevel].map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-[#F1F4F8] px-3 py-1 text-xs font-medium text-[#53657D]"
                  >
                    {formatEnum(item)}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-semibold text-[#1F2421]">
                  {compensation(job)}
                </span>
                <span className="text-[#68736C]">
                  {job.isRemote
                    ? "Remote"
                    : [job.city, job.countryCode].filter(Boolean).join(", ") || "Location not specified"}
                </span>
              </div>

              {job.requiredSkills.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#68736C]">
                    Required skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {job.requiredSkills.map((item) => (
                      <span
                        key={item.name}
                        className="rounded-md border border-[#E4E8E5] px-2.5 py-1 text-xs text-[#40536D]"
                      >
                        {item.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {job.match.matchedSkills.length > 0 && (
                <p className="mt-4 text-xs text-emerald-700">
                  Matched skills: {job.match.matchedSkills.join(", ")}
                </p>
              )}

              {job.match.missingSkills.length > 0 && (
                <p className="mt-1 text-xs text-[#9A6B28]">
                  Skills to strengthen: {job.match.missingSkills.join(", ")}
                </p>
              )}

              {job.match.reasons.length > 0 && (
                <ul className="mt-4 space-y-1 border-t border-[#EDF0F4] pt-3">
                  {job.match.reasons.slice(0, 3).map((reason) => (
                    <li key={reason} className="text-xs text-[#68736C]">
                      {reason}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#EDF0F4] pt-4">
                <span className="text-xs text-[#68736C]">
                  {job.applicationDeadline
                    ? `Deadline: ${new Date(job.applicationDeadline).toLocaleDateString()}`
                    : "No application deadline"}
                </span>
                <span className="text-xs font-semibold text-[#14A800]">
                  Project ID: {job.id.slice(0, 8)}
                </span>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJob(job);
                    setCoverLetter("");
                    setProposedBudget("");
                    setApplicationCurrency("USD");
                    setApplicationError("");
                    setApplicationSuccess("");
                  }}
                  className="rounded-lg bg-[#17365D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244B78]"
                >
                  Apply now
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && pagination && pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between gap-4 rounded-xl border border-[#E4E8E5] bg-white p-4">
          <p className="text-sm text-[#68736C]">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!pagination.hasPreviousPage}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg border border-[#CFDCD5] px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg bg-[#1F2421] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1730]/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                  Applying to
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#1F2421]">
                  {selectedJob.title}
                </h2>
                <p className="mt-1 text-sm text-[#68736C]">
                  {selectedJob.clientName} · {selectedJob.clientType === "COMPANY" ? "Company" : "Individual client"}
                </p>
              </div>
              <button
                type="button"
                disabled={submittingApplication}
                onClick={() => setSelectedJob(null)}
                className="rounded-lg border border-[#CFDCD5] px-3 py-2 text-sm font-semibold text-[#475569] disabled:opacity-50"
              >
                Close
              </button>
            </div>

            {applicationSuccess ? (
              <div className="rounded-xl border border-green-200 bg-green-50 p-5">
                <p className="font-semibold text-green-800">
                  Application submitted
                </p>
                <p className="mt-2 text-sm text-green-700">
                  {applicationSuccess}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="mt-4 rounded-lg bg-[#17365D] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                {applicationError && (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {applicationError}
                  </div>
                )}

                <div className="space-y-5">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#334155]">
                      Cover letter (optional)
                    </label>
                    <textarea
                      value={coverLetter}
                      onChange={(event) => setCoverLetter(event.target.value)}
                      maxLength={5000}
                      rows={6}
                      placeholder="Explain why you're a good fit for this project..."
                      className="w-full rounded-xl border border-[#CFDCD5] p-3 text-sm text-[#1F2421] outline-none focus:border-[#14A800]"
                    />
                    <p className="mt-1 text-right text-xs text-[#68736C]">
                      {coverLetter.length}/5000
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#334155]">
                        Proposed budget (optional)
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        max="9999999999.99"
                        step="0.01"
                        value={proposedBudget}
                        onChange={(event) => setProposedBudget(event.target.value)}
                        placeholder="e.g. 500"
                        className="w-full rounded-xl border border-[#CFDCD5] p-3 text-sm outline-none focus:border-[#14A800]"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#334155]">
                        Currency
                      </label>
                      <input
                        type="text"
                        maxLength={3}
                        value={applicationCurrency}
                        onChange={(event) =>
                          setApplicationCurrency(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))
                        }
                        placeholder="USD"
                        className="w-full rounded-xl border border-[#CFDCD5] p-3 text-sm uppercase outline-none focus:border-[#14A800]"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-[#68736C]">
                    You can leave the budget empty if you prefer to discuss compensation with the client.
                  </p>

                  <div className="flex justify-end border-t border-[#EDF0F4] pt-4">
                    <button
                      type="button"
                      onClick={() => void submitApplication()}
                      disabled={submittingApplication}
                      className="rounded-lg bg-[#17365D] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#244B78] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submittingApplication ? "Submitting..." : "Submit application"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}





