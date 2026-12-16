/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import WorkspaceHeader from "@/components/workspace-header";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import ProjectDeliveryPanel from "./project-delivery-panel";
type Project = {
  id: string;
  totalAmount: number | string;
  currency: string;
  status: string;
  agreedAt: string | null;
  platformCommissionPercentage: number | string;
  freelancerPercentage: number | string;
  platformCommissionAmount: number | string;
  freelancerGrossAmount: number | string;
  companyConfirmedAt: string | null;
  freelancerConfirmedAt: string | null;
  application: {
    job: {
      id: string;
      title: string;
      slug: string;
      summary: string | null;
      description: string;
      requiredSkills: Array<{
        id: string;
        name: string;
        requiredProficiency: string | null;
      }>;
      organization: {
        id: string;
        name: string;
        logoUrl: string | null;
        industry: string | null;
        website: string | null;
      } | null;
      individualClient: {
        id: string;
        firstName: string;
        lastName: string;
      } | null;
    };
  };
  projectDelivery: {
    id: string;
    status: string;
    agreedDeadline: string | null;
    startedAt: string | null;
    lastSubmittedAt: string | null;
    approvedAt: string | null;
    completedAt: string | null;
  } | null;
  installments: Array<{
    id: string;
    stage: string;
    amount: number | string;
    currency: string;
    status: string;
    dueAt: string | null;
    paidAt: string | null;
    releasedAt: string | null;
  }>;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

function label(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function money(value: number | string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${currency} ${value}`;

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function date(value: string | null) {
  if (!value) return "Not set";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not set"
    : parsed.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function clientName(project: Project) {
  const job = project.application.job;

  if (job.organization?.name) return job.organization.name;

  if (job.individualClient) {
    return `${job.individualClient.firstName} ${job.individualClient.lastName}`.trim();
  }

  return "Client";
}

function clientType(project: Project) {
  return project.application.job.organization ? "Company" : "Individual client";
}

function deliveryStyle(status: string) {
  if (status === "COMPLETED" || status === "APPROVED") {
    return "bg-emerald-50 text-emerald-700";
  }
  if (status === "DISPUTED" || status === "CANCELLED") {
    return "bg-red-50 text-red-700";
  }
  if (status === "SUBMITTED" || status === "REVISION_REQUESTED") {
    return "bg-amber-50 text-amber-700";
  }
  return "bg-[#EAF6E9] text-[#108A00]";
}

export default function FreelancerActiveProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });

      if (search) params.set("search", search);

      const response = await fetch(
        `/api/payments/freelancer/projects?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load active projects.");
      }

      setProjects(Array.isArray(result.data) ? result.data : []);
      setPagination(previous => ({
        ...previous,
        ...(result.pagination || {}),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load active projects.");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPagination(previous => ({ ...previous, page: 1 }));
    setSearch(searchInput.trim());
  }

  return (
    <main className="min-h-screen bg-[#F7F8F7] px-4 py-8 sm:px-8">
      <WorkspaceHeader workspace="Freelancer" links={[{ label: "Overview", href: "/dashboard" }, { label: "Find work", href: "/dashboard/jobs" }, { label: "Applications", href: "/dashboard/applications" }, { label: "Projects", href: "/dashboard/projects" }, { label: "Payouts", href: "/settings/payouts" }]} />
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#14A800]">
              FREELANCER WORKSPACE
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2421]">
              Projects and agreements
            </h1>
            <p className="mt-2 text-sm text-[#68736C]">
              Confirm new project agreements, manage delivery deadlines and track payments.
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE4EF] bg-white px-5 py-3">
            <p className="text-xs text-[#68736C]">Projects and agreements</p>
            <p className="mt-1 text-2xl font-bold text-[#1F2421]">
              {pagination.total}
            </p>
          </div>
        </div>

        <form onSubmit={submitSearch} className="mt-7 flex flex-col gap-3 sm:flex-row">
          <input
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            placeholder="Search by project or client..."
            className="min-w-0 flex-1 rounded-xl border border-[#CFDCD5] bg-white px-4 py-3 text-sm outline-none focus:border-[#14A800]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#1F2421] px-6 py-3 text-sm font-semibold text-white hover:bg-[#203B68]"
          >
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPagination(previous => ({ ...previous, page: 1 }));
              }}
              className="rounded-xl border border-[#CFDCD5] bg-white px-5 py-3 text-sm font-semibold text-[#475569]"
            >
              Clear
            </button>
          )}
        </form>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <button
              type="button"
              onClick={() => void loadProjects()}
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-8 rounded-2xl border border-[#E1E7EF] bg-white p-10 text-center text-sm text-[#68736C]">
            Loading your active projects...
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#E1E7EF] bg-white px-6 py-16 text-center">
            <h2 className="text-lg font-bold text-[#1F2421]">
              No active projects yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68736C]">
              Accepted projects and active work will appear here. Draft agreements
              are included so you can confirm deadlines and payment terms.
            </p>
            <Link
              href="/dashboard/jobs"
              className="mt-5 inline-flex rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white"
            >
              Explore opportunities
            </Link>
          </div>
        ) : (
          <div className="mt-7 space-y-5">
            {projects.map(project => {
              const job = project.application.job;
              const delivery = project.projectDelivery;
              const expanded = expandedId === project.id;

              return (
                <article
                  key={project.id}
                  className="overflow-hidden rounded-2xl border border-[#E1E7EF] bg-white shadow-sm"
                >
                  <div className="p-5 sm:p-7">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#EEF3F9] px-3 py-1 text-xs font-semibold text-[#29466F]">
                            {clientType(project)}
                          </span>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${deliveryStyle(delivery?.status || "WAITING_FOR_CONFIRMATION")}`}>
                            {label(delivery?.status || "WAITING_FOR_CONFIRMATION")}
                          </span>
                        </div>
                        <h2 className="mt-3 text-xl font-bold text-[#1F2421]">
                          {job.title}
                        </h2>
                        <p className="mt-1 text-sm text-[#68736C]">
                          Client: {clientName(project)}
                        </p>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-xs text-[#68736C]">Contract value</p>
                        <p className="mt-1 text-xl font-bold text-[#1F2421]">
                          {money(project.totalAmount, project.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-[#F7F8F7] p-4">
                        <p className="text-xs text-[#68736C]">Project deadline</p>
                        <p className="mt-1 font-semibold text-[#1F2421]">
                          {date(delivery?.agreedDeadline || null)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F7F8F7] p-4">
                        <p className="text-xs text-[#68736C]">Started</p>
                        <p className="mt-1 font-semibold text-[#1F2421]">
                          {date(delivery?.startedAt || null)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F7F8F7] p-4">
                        <p className="text-xs text-[#68736C]">Agreement confirmed</p>
                        <p className="mt-1 font-semibold text-[#1F2421]">
                          {date(project.agreedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-[#1F2421]">
                          Project payment schedule
                        </h3>
                        <span className="text-xs text-[#68736C]">
                          Separate from the 40% ZENTRIX commission
                        </span>
                      </div>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {["UPFRONT_40", "COMPLETION_60"].map(stage => {
                          const installment = project.installments.find(
                            item => item.stage === stage
                          );

                          return (
                            <div
                              key={stage}
                              className="rounded-xl border border-[#E1E7EF] p-4"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#68736C]">
                                  {stage === "UPFRONT_40" ? "Kickoff installment · 40%" : "Approved completion · 60%"}
                                </p>
                                <span className="text-xs font-semibold text-[#475569]">
                                  {installment ? label(installment.status) : "Not created"}
                                </span>
                              </div>
                              <p className="mt-2 text-lg font-bold text-[#1F2421]">
                                {installment
                                  ? money(installment.amount, installment.currency)
                                  : "—"}
                              </p>
                              <p className="mt-1 text-xs text-[#68736C]">
                                {installment?.releasedAt
                                  ? `Released ${date(installment.releasedAt)}`
                                  : installment?.paidAt
                                    ? `Paid ${date(installment.paidAt)}`
                                    : installment?.dueAt
                                      ? `Due ${date(installment.dueAt)}`
                                      : "Payment timing pending"}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[#DCE4EF] bg-[#F7F8F7] p-4">
                      <p className="text-sm font-semibold text-[#1F2421]">Project amount split</p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-[#68736C]">ZENTRIX commission ({project.platformCommissionPercentage}%)</p>
                          <p className="mt-1 font-semibold text-[#1F2421]">{money(project.platformCommissionAmount, project.currency)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-[#68736C]">Your gross share ({project.freelancerPercentage}%, before applicable deductions)</p>
                          <p className="mt-1 font-semibold text-[#1F2421]">{money(project.freelancerGrossAmount, project.currency)}</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EDF3] pt-5">
                      <p className="text-xs text-[#68736C]">
                        Last delivery submission: {date(delivery?.lastSubmittedAt || null)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : project.id)}
                        className="rounded-lg border border-[#CFDCD5] px-4 py-2.5 text-sm font-semibold text-[#29466F] hover:bg-[#F7F8F7]"
                      >
                        {expanded ? "Hide details" : "Project details"}
                      </button>
                    </div>

                    {expanded && (
                      <div className="mt-5 border-t border-[#E8EDF3] pt-5">
                        <h3 className="font-bold text-[#1F2421]">Project overview</h3>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#475569]">
                          {job.summary || job.description || "No project description provided."}
                        </p>

                        {job.requiredSkills.length > 0 && (
                          <div className="mt-5">
                            <h4 className="text-sm font-semibold text-[#1F2421]">
                              Required skills
                            </h4>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {job.requiredSkills.map(skill => (
                                <span
                                  key={skill.id}
                                  className="rounded-full bg-[#EEF3F9] px-3 py-1.5 text-xs font-medium text-[#29466F]"
                                >
                                  {skill.name}
                                  {skill.requiredProficiency
                                    ? ` · ${label(skill.requiredProficiency)}`
                                    : ""}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg bg-[#F7F8F7] p-4">
                            <p className="text-xs text-[#68736C]">Client type</p>
                            <p className="mt-1 text-sm font-semibold text-[#1F2421]">
                              {clientType(project)}
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#F7F8F7] p-4">
                            <p className="text-xs text-[#68736C]">Delivery status</p>
                            <p className="mt-1 text-sm font-semibold text-[#1F2421]">
                              {label(delivery?.status || "WAITING_FOR_CONFIRMATION")}
                            </p>
                          </div>
                        </div>

                        {delivery?.id && (
                          <p className="mt-4 text-xs text-[#68736C]">
                            Delivery record: {delivery.id}
                          </p>
                        )}
                        {delivery?.id && (
  <ProjectDeliveryPanel
    agreementId={project.id}
    initialDeadline={delivery.agreedDeadline}
    initialStatus={delivery.status}
    agreementStatus={project.status}
    companyConfirmedAt={project.companyConfirmedAt}
    freelancerConfirmedAt={project.freelancerConfirmedAt}
    onAgreementUpdated={() => void loadProjects()}
  />
)}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="mt-7 flex items-center justify-between gap-4">
            <p className="text-sm text-[#68736C]">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setPagination(previous => ({ ...previous, page: previous.page - 1 }))
                }
                className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPagination(previous => ({ ...previous, page: previous.page + 1 }))
                }
                className="rounded-lg border border-[#CFDCD5] bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
