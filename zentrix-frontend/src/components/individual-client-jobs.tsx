/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import { useCallback, useEffect, useState } from "react";

type Project = {
  id: string;
  title: string;
  summary?: string | null;
  description: string;
  status: string;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  minimumBudget?: number | null;
  maximumBudget?: number | null;
  currency?: string | null;
  createdAt: string;
  applicationDeadline?: string | null;
  requiredSkills?: {
    id?: string;
    name: string;
    requiredProficiency?: string | null;
  }[];
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const statuses = [
  "ALL",
  "DRAFT",
  "PUBLISHED",
  "PAUSED",
  "CLOSED",
  "ARCHIVED",
];

function DateLabel({ value }: { value?: string | null }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (!value) {
      setLabel("");
      return;
    }

    const date = new Date(value);
    setLabel(Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString());
  }, [value]);

  return <>{label}</>;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PUBLISHED: "bg-emerald-50 text-emerald-700",
    DRAFT: "bg-amber-50 text-amber-700",
    PAUSED: "bg-orange-50 text-orange-700",
    CLOSED: "bg-slate-100 text-slate-600",
    ARCHIVED: "bg-slate-100 text-slate-600",
  };

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status] ?? "bg-slate-100 text-slate-600"}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

function formatBudget(project: Project) {
  if (
    project.minimumBudget == null &&
    project.maximumBudget == null
  ) {
    return "Budget not specified";
  }

  const currency = project.currency || "USD";
  const formatter = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  });

  if (
    project.minimumBudget != null &&
    project.maximumBudget != null
  ) {
    return `${formatter.format(project.minimumBudget)} â€“ ${formatter.format(project.maximumBudget)}`;
  }

  const amount = project.minimumBudget ?? project.maximumBudget;
  return formatter.format(amount as number);
}

export default function IndividualClientJobs() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProjects = useCallback(async (page = 1, selectedStatus = status) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
      });

      if (selectedStatus !== "ALL") {
        params.set("status", selectedStatus);
      }

      const response = await fetch(
        `/api/individual-client/jobs?${params.toString()}`,
        { method: "GET", cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to load your projects."
        );
      }

      setProjects(Array.isArray(result.data) ? result.data : []);
      setPagination(
        result.pagination ?? {
          page,
          limit: 10,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [status, pagination.limit]);

  useEffect(() => {
    loadProjects(1, status);
  }, [status, loadProjects]);

  async function deleteProject(project: Project) {
    if (project.status !== "DRAFT") return;

    const confirmed = window.confirm(
      `Delete "${project.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(project.id);
    setError("");

    try {
      const response = await fetch(
        `/api/individual-client/jobs/${encodeURIComponent(project.id)}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to delete this project."
        );
      }

      await loadProjects(
        projects.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page,
        status
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete this project."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-[#14A800]">
            Individual client workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1F2421]">
            My projects
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage your project listings and keep track of their status.
          </p>
        </div>

        <a
          href="/individual-client/jobs/new"
          className="inline-flex items-center justify-center rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#108A00]"
        >
          + Post a project
        </a>
      </div>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-[#1F2421]">
              Project listings
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {pagination.total} project{pagination.total === 1 ? "" : "s"} found
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {statuses.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setStatus(item)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  status === item
                    ? "bg-[#1F2421] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item === "ALL" ? "All projects" : item.replaceAll("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-6 animate-pulse space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-32 rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-6 rounded-lg bg-slate-50 px-5 py-14 text-center">
            <h3 className="font-semibold text-slate-800">
              {status === "ALL"
                ? "You haven't posted any projects yet."
                : `No ${status.toLowerCase().replaceAll("_", " ")} projects found.`}
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Create a project to start connecting with talented freelancers.
            </p>
            <a
              href="/individual-client/jobs/new"
              className="mt-5 inline-flex rounded-lg bg-[#1F2421] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#108A00]"
            >
              Post your first project
            </a>
          </div>
        ) : (
          <div className="mt-5 divide-y divide-slate-100">
            {projects.map((project) => {
              const expanded = expandedId === project.id;

              return (
                <article key={project.id} className="py-5">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-semibold text-[#1F2421]">
                          {project.title}
                        </h3>
                        <StatusBadge status={project.status} />
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                        {project.summary || project.description}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                        <span>{project.employmentType.replaceAll("_", " ")}</span>
                        <span>{project.workArrangement.replaceAll("_", " ")}</span>
                        <span>{project.experienceLevel.replaceAll("_", " ")}</span>
                        <span>{formatBudget(project)}</span>
                      </div>

                      <p className="mt-2 text-xs text-slate-400">
                          Created <DateLabel value={project.createdAt} />
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {project.status === "PUBLISHED" && (
                        <a
                          href={`/individual-client/jobs/${encodeURIComponent(project.id)}/applications`}
                          className="rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#108A00]"
                        >
                          View applications
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expanded ? null : project.id)
                        }
                        className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {expanded ? "Hide details" : "View details"}
                      </button>

                      {project.status === "DRAFT" && (
                        <button
                          type="button"
                          disabled={deletingId === project.id}
                          onClick={() => deleteProject(project)}
                          className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === project.id ? "Deleting..." : "Delete"}
                        </button>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-5 rounded-lg bg-slate-50 p-5">
                      <h4 className="text-sm font-semibold text-[#1F2421]">
                        Project description
                      </h4>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                        {project.description}
                      </p>

                      {project.requiredSkills && project.requiredSkills.length > 0 && (
                        <div className="mt-5">
                          <h4 className="text-sm font-semibold text-[#1F2421]">
                            Required skills
                          </h4>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {project.requiredSkills.map((skill, index) => (
                              <span
                                key={skill.id ?? `${skill.name}-${index}`}
                                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                              >
                                {skill.name}
                                {skill.requiredProficiency
                                  ? ` Â· ${skill.requiredProficiency.toLowerCase()}`
                                  : ""}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {project.applicationDeadline && (
                        <p className="mt-5 text-sm text-slate-600">
                          <span className="font-semibold text-slate-800">
                            Application deadline:
                          </span>{" "}
                          <DateLabel value={project.applicationDeadline} />
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="mt-6 flex flex-col justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => loadProjects(pagination.page - 1, status)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadProjects(pagination.page + 1, status)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="mt-6">
        <a
          href="/individual-client"
          className="text-sm font-semibold text-[#108A00] hover:text-[#108A00]"
        >
          â† Back to dashboard
        </a>
      </div>
    </div>
  );
}
