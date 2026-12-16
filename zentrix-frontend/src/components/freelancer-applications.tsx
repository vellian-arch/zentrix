/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import WorkspaceHeader from "@/components/workspace-header";

import { useCallback, useEffect, useState } from "react";

type ApplicationStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN";

type Application = {
  id: string;
  coverLetter: string | null;
  proposedBudget: number | string | null;
  currency: string | null;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  withdrawnAt: string | null;
  job: {
    id: string;
    title: string;
    summary?: string | null;
    description?: string | null;
    responsibilities?: string | null;
    qualifications?: string | null;
    benefits?: string | null;
    organization?: {
      id: string;
      name: string;
      city?: string | null;
      countryCode?: string | null;
    } | null;
    individualClient?: {
      id: string;
      firstName: string;
      lastName: string;
    } | null;
    requiredSkills?: Array<{
      name?: string;
    }>;
  };
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const statuses: Array<"ALL" | ApplicationStatus> = [
  "ALL",
  "PENDING",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
];

const withdrawableStatuses: ApplicationStatus[] = [
  "PENDING",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW",
];

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  );
}

function statusStyle(status: string) {
  switch (status) {
    case "ACCEPTED":
      return "bg-emerald-50 text-emerald-700";
    case "REJECTED":
    case "WITHDRAWN":
      return "bg-red-50 text-red-700";
    case "SHORTLISTED":
    case "INTERVIEW":
      return "bg-[#EAF6E9] text-[#108A00]";
    case "UNDER_REVIEW":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function clientName(application: Application) {
  if (application.job.organization?.name) {
    return application.job.organization.name;
  }

  const individual = application.job.individualClient;

  if (individual) {
    return `${individual.firstName} ${individual.lastName}`.trim();
  }

  return "Client";
}

function clientType(application: Application) {
  return application.job.organization ? "Company" : "Individual client";
}

function formatDate(value: string) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatBudget(application: Application) {
  if (
    application.proposedBudget === null ||
    application.proposedBudget === undefined
  ) {
    return "Not specified";
  }

  const amount = Number(application.proposedBudget);

  if (!Number.isFinite(amount)) return "Not specified";

  return `${application.currency || "USD"} ${amount.toLocaleString()}`;
}

async function responseMessage(response: Response) {
  try {
    const data = await response.json();
    return data.message || data.error || "The request could not be completed.";
  } catch {
    return "The request could not be completed.";
  }
}

export default function FreelancerApplications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [status, setStatus] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const [selectedApplication, setSelectedApplication] =
    useState<Application | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (status !== "ALL") {
        params.set("status", status);
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const response = await fetch(
        `/api/freelancer/applications?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error(await responseMessage(response));
      }

      const data = await response.json();

      setApplications(Array.isArray(data.items) ? data.items : []);
      setPagination(
        data.pagination || {
          page,
          limit: 20,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your applications."
      );
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  async function openDetails(applicationId: string) {
    setDetailLoading(true);
    setSelectedApplication(null);
    setError("");

    try {
      const response = await fetch(
        `/api/freelancer/applications/${applicationId}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error(await responseMessage(response));
      }

      setSelectedApplication(await response.json());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load application details."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function withdrawApplication(application: Application) {
    if (!withdrawableStatuses.includes(application.status)) {
      return;
    }

    const confirmed = window.confirm(
      `Withdraw your application for "${application.job.title}"? This action may not be reversible.`
    );

    if (!confirmed) return;

    setWithdrawingId(application.id);
    setError("");

    try {
      const response = await fetch(
        `/api/freelancer/applications/${application.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error(await responseMessage(response));
      }

      if (selectedApplication?.id === application.id) {
        setSelectedApplication(null);
      }

      await loadApplications();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to withdraw this application."
      );
    } finally {
      setWithdrawingId(null);
    }
  }

  function applySearch() {
    setPage(1);
    setSearch(searchInput.trim());
  }

  function changeStatus(nextStatus: string) {
    setStatus(nextStatus);
    setPage(1);
  }

  return (
    <main className="min-h-screen bg-[#F7F8F7] text-[#1F2421]">
      <WorkspaceHeader workspace="Freelancer" links={[{ label: "Overview", href: "/dashboard" }, { label: "Find work", href: "/dashboard/jobs" }, { label: "Applications", href: "/dashboard/applications" }, { label: "Projects", href: "/dashboard/projects" }]} />
      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="mb-8">
          <p className="text-sm font-semibold tracking-wide text-[#14A800]">
            FREELANCER WORKSPACE
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            My applications
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68736C]">
            Track your project applications, follow client decisions and
            manage your submitted proposals.
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E4E8E5] bg-white p-5">
            <p className="text-sm text-[#68736C]">Total applications</p>
            <p className="mt-2 text-2xl font-bold">{pagination.total}</p>
          </div>
          <div className="rounded-xl border border-[#E4E8E5] bg-white p-5">
            <p className="text-sm text-[#68736C]">Current page</p>
            <p className="mt-2 text-2xl font-bold">
              {pagination.totalPages > 0 ? pagination.page : 0}
              <span className="text-base font-medium text-[#898A80]">
                {" "} / {pagination.totalPages}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-[#E4E8E5] bg-white p-5">
            <p className="text-sm text-[#68736C]">Selected status</p>
            <p className="mt-2 text-lg font-bold">
              {status === "ALL" ? "All applications" : statusLabel(status)}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-[#E4E8E5] bg-white p-5 sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex-1">
              <label
                htmlFor="application-search"
                className="mb-2 block text-sm font-semibold"
              >
                Search applications
              </label>
              <div className="flex gap-2">
                <input
                  id="application-search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") applySearch();
                  }}
                  placeholder="Search project or client..."
                  className="min-w-0 flex-1 rounded-lg border border-[#CFDCD5] px-4 py-3 text-sm outline-none transition focus:border-[#14A800]"
                />
                <button
                  type="button"
                  onClick={applySearch}
                  className="rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#203B6D]"
                >
                  Search
                </button>
              </div>
            </div>

            <div className="w-full lg:w-64">
              <label
                htmlFor="application-status"
                className="mb-2 block text-sm font-semibold"
              >
                Filter by status
              </label>
              <select
                id="application-status"
                value={status}
                onChange={(event) => changeStatus(event.target.value)}
                className="w-full rounded-lg border border-[#CFDCD5] bg-white px-4 py-3 text-sm outline-none focus:border-[#14A800]"
              >
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item === "ALL" ? "All statuses" : statusLabel(item)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-sm text-[#68736C]">
              Loading your applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="py-16 text-center">
              <h2 className="text-lg font-semibold">No applications found</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68736C]">
                Your submitted project applications will appear here. Try
                changing your filters or explore available projects.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {applications.map((application) => (
                <article
                  key={application.id}
                  className="rounded-xl border border-[#E2E8F0] p-5 transition hover:border-[#B7C8DF]"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-lg font-semibold text-[#1F2421]">
                          {application.job.title}
                        </h2>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(application.status)}`}
                        >
                          {statusLabel(application.status)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm font-medium text-[#334155]">
                        {clientName(application)}
                      </p>
                      <p className="mt-1 text-xs text-[#898A80]">
                        {clientType(application)}
                      </p>
                      {(application.job.summary || application.job.description) && (
                        <p className="mt-3 line-clamp-3 max-w-3xl text-sm leading-6 text-[#475569]">
                          {application.job.summary || application.job.description}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#68736C]">
                        <span>
                          Submitted: {formatDate(application.submittedAt)}
                        </span>
                        <span>
                          Proposed budget: {formatBudget(application)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openDetails(application.id)}
                        className="rounded-lg bg-[#FF7138] px-4 py-2.5 text-sm font-semibold text-[#1C2459] transition hover:bg-[#E85A22]"
                      >
                        View application & job
                      </button>

                      {withdrawableStatuses.includes(application.status) && (
                        <button
                          type="button"
                          disabled={withdrawingId === application.id}
                          onClick={() => withdrawApplication(application)}
                          className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          {withdrawingId === application.id
                            ? "Withdrawing..."
                            : "Withdraw"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 border-t border-[#E8EDF3] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#68736C]">
              {pagination.total} application(s) found
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="rounded-lg border border-[#CFDCD5] px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={
                  loading ||
                  pagination.totalPages === 0 ||
                  page >= pagination.totalPages
                }
                onClick={() =>
                  setPage((current) =>
                    Math.min(pagination.totalPages, current + 1)
                  )
                }
                className="rounded-lg border border-[#CFDCD5] px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {(detailLoading || selectedApplication) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1730]/60 p-4">
            <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
              {detailLoading ? (
                <p className="py-10 text-center text-sm text-[#68736C]">
                  Loading application details...
                </p>
              ) : selectedApplication ? (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-[#14A800]">
                        APPLICATION DETAILS
                      </p>
                      <h2 className="mt-2 text-2xl font-bold text-[#1F2421]">
                        {selectedApplication.job.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedApplication(null)}
                      className="rounded-lg border border-[#CFDCD5] px-3 py-2 text-sm font-semibold"
                    >
                      Close
                    </button>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg bg-[#F7F8F7] p-4">
                      <p className="text-xs text-[#68736C]">Client</p>
                      <p className="mt-1 font-semibold">
                        {clientName(selectedApplication)}
                      </p>
                      <p className="mt-1 text-xs text-[#68736C]">
                        {clientType(selectedApplication)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F7] p-4">
                      <p className="text-xs text-[#68736C]">Application status</p>
                      <p className="mt-1 font-semibold">
                        {statusLabel(selectedApplication.status)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F7] p-4">
                      <p className="text-xs text-[#68736C]">Submitted</p>
                      <p className="mt-1 font-semibold">
                        {formatDate(selectedApplication.submittedAt)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#F7F8F7] p-4">
                      <p className="text-xs text-[#68736C]">Proposed budget</p>
                      <p className="mt-1 font-semibold">
                        {formatBudget(selectedApplication)}
                      </p>
                    </div>
                  </div>

                  <section className="mt-6 rounded-xl border border-[#DCE4EF] bg-[#F7F8F7] p-5">
                    <h3 className="font-semibold text-[#1F2421]">Applied job details</h3>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#475569]">
                      {selectedApplication.job.description || selectedApplication.job.summary || "The client did not provide a job description."}
                    </p>
                    {selectedApplication.job.responsibilities && (
                      <div className="mt-4">
                        <h4 className="text-sm font-semibold text-[#1F2421]">Responsibilities</h4>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{selectedApplication.job.responsibilities}</p>
                      </div>
                    )}
                    {selectedApplication.job.qualifications && (
                      <div className="mt-4">
                        <h4 className="text-sm font-semibold text-[#1F2421]">Qualifications</h4>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{selectedApplication.job.qualifications}</p>
                      </div>
                    )}
                    {selectedApplication.job.benefits && (
                      <div className="mt-4">
                        <h4 className="text-sm font-semibold text-[#1F2421]">Benefits</h4>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{selectedApplication.job.benefits}</p>
                      </div>
                    )}
                  </section>

                  <div className="mt-6">
                    <h3 className="font-semibold">Cover letter</h3>
                    <p className="mt-2 whitespace-pre-wrap rounded-lg border border-[#E2E8F0] p-4 text-sm leading-6 text-[#475569]">
                      {selectedApplication.coverLetter || "No cover letter submitted."}
                    </p>
                  </div>

                  {selectedApplication.job.requiredSkills &&
                    selectedApplication.job.requiredSkills.length > 0 && (
                      <div className="mt-6">
                        <h3 className="font-semibold">Required skills</h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {selectedApplication.job.requiredSkills.map(
                            (skill, index) => (
                              <span
                                key={`${skill.name || "skill"}-${index}`}
                                className="rounded-full bg-[#EEF3F9] px-3 py-1.5 text-xs font-medium text-[#29466F]"
                              >
                                {skill.name || "Skill"}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}

                  {withdrawableStatuses.includes(selectedApplication.status) && (
                    <button
                      type="button"
                      disabled={withdrawingId === selectedApplication.id}
                      onClick={() =>
                        withdrawApplication(selectedApplication)
                      }
                      className="mt-7 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {withdrawingId === selectedApplication.id
                        ? "Withdrawing..."
                        : "Withdraw application"}
                    </button>
                  )}
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
