"use client";

import { useEffect, useState } from "react";

type DashboardData = {
  summary: {
    totalJobs: number;
    publishedJobs: number;
    draftJobs: number;
    pausedJobs: number;
    closedJobs: number;
    archivedJobs: number;
    totalApplications: number;
    openApplications: number;
    acceptedApplications: number;
    rejectedApplications: number;
    withdrawnApplications: number;
  };
  jobsByStatus: unknown[];
  applicationsByStatus: unknown[];
  recentApplications: {
    id: string;
    status: string;
    submittedAt: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
    job: {
      id: string;
      title: string;
      status: string;
    };
  }[];
  jobStatistics: {
    id: string;
    title: string;
    status: string;
    createdAt: string;
    publishedAt: string | null;
    closedAt: string | null;
    totalApplications: number;
  }[];
  applicationTrend: {
    date: string;
    count: number;
  }[];
};

const numberFormat = new Intl.NumberFormat();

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

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-[#1F2421]">
        {numberFormat.format(value ?? 0)}
      </p>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PUBLISHED: "bg-emerald-50 text-emerald-700",
    ACTIVE: "bg-emerald-50 text-emerald-700",
    ACCEPTED: "bg-emerald-50 text-emerald-700",
    CLOSED: "bg-slate-100 text-slate-600",
    DRAFT: "bg-amber-50 text-amber-700",
    PENDING: "bg-amber-50 text-amber-700",
    UNDER_REVIEW: "bg-[#EAF6E9] text-[#108A00]",
    SHORTLISTED: "bg-[#F0F4EF] text-[#40633D]",
    INTERVIEW: "bg-[#F0F4EF] text-[#40633D]",
    REJECTED: "bg-red-50 text-red-700",
    WITHDRAWN: "bg-slate-100 text-slate-600",
    PAUSED: "bg-orange-50 text-orange-700",
    ARCHIVED: "bg-slate-100 text-slate-600",
  };

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status] ?? "bg-slate-100 text-slate-600"}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

export default function IndividualClientDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const response = await fetch("/api/individual-client/hiring-dashboard", {
          method: "GET",
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof result.message === "string"
              ? result.message
              : "Unable to load your dashboard."
          );
        }

        if (active) setData(result as DashboardData);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="animate-pulse space-y-5">
          <div className="h-8 w-64 rounded bg-slate-200" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-32 rounded-xl bg-slate-200" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-xl border border-red-200 bg-white p-8">
          <h2 className="text-lg font-semibold text-slate-900">
            Dashboard unavailable
          </h2>
          <p className="mt-2 text-sm text-red-600">
            {error || "No dashboard data was returned."}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#1F2421] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const summary = data.summary;
  const maxTrend = Math.max(
    1,
    ...data.applicationTrend.map((item) => item.count)
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-[#14A800]">
            Individual client workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1F2421]">
            Your hiring dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage your projects, track applications and find the right talent.
          </p>
        </div>

        <a
          href="/individual-client/jobs/new"
          className="inline-flex items-center justify-center rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#108A00]"
        >
          + Post a project
        </a>
      </div>

      <section className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total projects"
          value={summary.totalJobs}
          description="Projects you have created"
        />
        <StatCard
          label="Published projects"
          value={summary.publishedJobs}
          description="Visible to freelancers"
        />
        <StatCard
          label="Total applications"
          value={summary.totalApplications}
          description="Applications received"
        />
        <StatCard
          label="Open applications"
          value={summary.openApplications}
          description="Awaiting a hiring decision"
        />
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Drafts"
          value={summary.draftJobs}
          description="Projects not yet published"
        />
        <StatCard
          label="Accepted"
          value={summary.acceptedApplications}
          description="Applications accepted"
        />
        <StatCard
          label="Rejected"
          value={summary.rejectedApplications}
          description="Applications rejected"
        />
        <StatCard
          label="Closed projects"
          value={summary.closedJobs}
          description="Projects you have closed"
        />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#1F2421]">Your projects</h2>
              <p className="mt-1 text-sm text-slate-500">
                Recent project activity and applications.
              </p>
            </div>
            <a
              href="/individual-client/jobs"
              className="text-sm font-semibold text-[#108A00] hover:text-[#108A00]"
            >
              View all
            </a>
          </div>

          {data.jobStatistics.length === 0 ? (
            <div className="mt-8 rounded-lg bg-slate-50 px-5 py-10 text-center">
              <p className="font-medium text-slate-700">
                You have not posted any projects yet.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Publish your first project to start receiving applications.
              </p>
              <a
                href="/individual-client/jobs/new"
                className="mt-5 inline-flex rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Create your first project
              </a>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-slate-100">
              {data.jobStatistics.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <h3 className="truncate font-medium text-slate-800">
                      {job.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Created <DateLabel value={job.createdAt} />
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-600">
                      {job.totalApplications} applications
                    </span>
                    <StatusBadge status={job.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-[#1F2421]">Application overview</h2>
          <p className="mt-1 text-sm text-slate-500">
            Your hiring pipeline.
          </p>

          <div className="mt-6 space-y-5">
            {[
              { label: "Open", value: summary.openApplications },
              { label: "Accepted", value: summary.acceptedApplications },
              { label: "Rejected", value: summary.rejectedApplications },
              { label: "Withdrawn", value: summary.withdrawnApplications },
            ].map((item) => {
              const percentage =
                summary.totalApplications > 0
                  ? (item.value / summary.totalApplications) * 100
                  : 0;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-600">{item.label}</span>
                    <span className="font-semibold text-slate-800">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#14A800]"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-[#1F2421]">Recent applications</h2>
          <p className="mt-1 text-sm text-slate-500">
            The latest freelancers applying to your projects.
          </p>

          {data.recentApplications.length === 0 ? (
            <p className="mt-8 text-center text-sm text-slate-500">
              No applications received yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recentApplications.map((application) => (
                <div key={application.id} className="py-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-medium text-slate-800">
                        {application.user.firstName} {application.user.lastName}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {application.job.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        <DateLabel value={application.submittedAt} />
                      </p>
                    </div>
                    <StatusBadge status={application.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-[#1F2421]">
            Application activity
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Applications received over the last 30 days.
          </p>

          {data.applicationTrend.length === 0 ? (
            <p className="mt-8 text-center text-sm text-slate-500">
              Activity will appear here as applications arrive.
            </p>
          ) : (
            <div className="mt-6 flex h-48 items-end gap-1 border-b border-slate-200 pb-2">
              {data.applicationTrend.map((item) => (
                <div
                  key={item.date}
                  className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                  title={`${item.date}: ${item.count} applications`}
                >
                  <div
                    className="w-full rounded-t-sm bg-[#14A800] transition hover:bg-[#108A00]"
                    style={{
                      height: `${Math.max(3, (item.count / maxTrend) * 100)}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-400">
            Daily application counts
          </p>
        </section>
      </div>
    </div>
  );
}
