/* eslint-disable react-hooks/set-state-in-effect -- effects trigger async data loads; state changes occur after their network responses. */
"use client";

import { useEffect, useState } from "react";
import CompanyApplicationActions from "@/components/company-application-actions";

type Organization = {
  id: string;
  name: string;
  role: string;
};

type Membership = {
  role: string;
  organization: Organization;
};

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

const hiringRoles = ["OWNER", "ADMIN", "MANAGER"];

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
    ACCEPTED: "bg-emerald-50 text-emerald-700",
    CLOSED: "bg-slate-100 text-slate-600",
    DRAFT: "bg-amber-50 text-amber-700",
    PENDING: "bg-amber-50 text-amber-700",
    UNDER_REVIEW: "bg-[#E5F2ED] text-[#108A00]",
    SHORTLISTED: "bg-[#E7F0EB] text-[#55584F]",
    INTERVIEW: "bg-[#E7F0EB] text-[#6C5636]",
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

export default function CompanyDashboard() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadingOrganizations, setLoadingOrganizations] = useState(true);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrganizations() {
      try {
        const response = await fetch("/api/organization/mine", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof result.message === "string"
              ? result.message
              : "Unable to load your organizations."
          );
        }

        const memberships: Membership[] = Array.isArray(result.organizations)
          ? result.organizations
          : [];

        const eligible = memberships
          .filter(
            (membership) =>
              hiringRoles.includes(membership.role) &&
              membership.organization?.id &&
              membership.organization?.name
          )
          .map((membership) => ({
            ...membership.organization,
            role: membership.role,
          }));

        if (active) {
          setOrganizations(eligible);

          if (eligible.length > 0) {
            setOrganizationId(eligible[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your organizations."
          );
        }
      } finally {
        if (active) setLoadingOrganizations(false);
      }
    }

    loadOrganizations();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!organizationId) {
      setData(null);
      return;
    }

    let active = true;

    async function loadDashboard() {
      setLoadingDashboard(true);
      setError("");
      setData(null);

      try {
        const response = await fetch(
          `/api/organization/${encodeURIComponent(organizationId)}/hiring-dashboard`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof result.message === "string"
              ? result.message
              : "Unable to load the company dashboard."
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
        if (active) setLoadingDashboard(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [organizationId]);

  const selectedOrganization = organizations.find(
    (organization) => organization.id === organizationId
  );

  if (loadingOrganizations) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="animate-pulse space-y-5">
          <div className="h-8 w-64 rounded bg-slate-200" />
          <div className="h-32 rounded-xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error && organizations.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-xl border border-red-200 bg-white p-8">
          <h2 className="text-lg font-semibold text-slate-900">
            Workspace unavailable
          </h2>
          <p className="mt-2 text-sm text-red-600">{error}</p>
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

  if (organizations.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-[#1F2421]">
            Your company workspace
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-500">
            You do not currently have an active organization where you have
            hiring permissions. Create an organization or ask an organization
            owner to grant you an appropriate role.
          </p>
        </div>
      </div>
    );
  }

  if (loadingDashboard) {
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
            Company workspace
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1F2421]">
            Hiring dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage projects, review applications and find the right talent.
          </p>
        </div>

        {organizations.length > 1 && (
          <div className="w-full sm:w-72">
            <label
              htmlFor="organization"
              className="mb-2 block text-sm font-medium text-slate-600"
            >
              Select organization
            </label>
            <select
              id="organization"
              value={organizationId}
              onChange={(event) => setOrganizationId(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-[#14A800]"
            >
              {organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedOrganization && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current organization
          </p>
          <p className="mt-1 text-lg font-semibold text-[#1F2421]">
            {selectedOrganization.name}
          </p>
        </div>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total projects"
          value={summary.totalJobs}
          description="Projects created by your organization"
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
          description="Projects your organization has closed"
        />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div>
            <h2 className="font-semibold text-[#1F2421]">
              Organization projects
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Recent project activity and applications.
            </p>
          </div>

          {data.jobStatistics.length === 0 ? (
            <div className="mt-8 rounded-lg bg-slate-50 px-5 py-10 text-center">
              <p className="font-medium text-slate-700">
                No projects have been posted yet.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Your organization&apos;s projects will appear here once created.
              </p>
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
                      Created {new Date(job.createdAt).toLocaleDateString()}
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
          <h2 className="font-semibold text-[#1F2421]">
            Application overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Your organization&apos;s hiring pipeline.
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
          <h2 className="font-semibold text-[#1F2421]">
            Recent applications
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            The latest freelancers applying to your organization&apos;s projects.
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
                        {new Date(application.submittedAt).toLocaleDateString()}
                      </p>
                      <CompanyApplicationActions
                        organizationId={organizationId}
                        jobId={application.job.id}
                        applicationId={application.id}
                        initialStatus={application.status}
                        canHire={selectedOrganization?.role === "OWNER" || selectedOrganization?.role === "ADMIN"}
                        canPay={selectedOrganization?.role === "OWNER" || selectedOrganization?.role === "ADMIN"}
                      />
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
