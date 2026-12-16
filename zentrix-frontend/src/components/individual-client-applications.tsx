
"use client";

import { useCallback, useEffect, useState } from "react";

type Skill = {
  id: string;
  name: string;
  proficiency: string;
  yearsOfExperience?: number | null;
};

type PortfolioItem = {
  id: string;
  title: string;
  description?: string | null;
  role?: string | null;
  technologies?: string[] | null;
  projectUrl?: string | null;
  githubUrl?: string | null;
  coverImageUrl?: string | null;
  isFeatured?: boolean;
};

type FreelancerProfile = {
  headline?: string | null;
  professionalTitle?: string | null;
  bio?: string | null;
  country?: string | null;
  city?: string | null;
  profilePhotoUrl?: string | null;
  yearsOfExperience?: number | null;
  hourlyRate?: number | null;
  currency?: string | null;
  website?: string | null;
  linkedInUrl?: string | null;
  githubUrl?: string | null;
  skills?: Skill[];
  portfolioItems?: PortfolioItem[];
};

type PaymentAgreement = {
  id: string;
  status: string;
  totalAmount: number | string;
  upfrontAmount: number | string;
  completionAmount: number | string;
  platformCommissionPercentage: number | string;
  freelancerPercentage: number | string;
  platformCommissionAmount: number | string;
  freelancerGrossAmount: number | string;
  currency: string;
  companyConfirmedAt?: string | null;
  freelancerConfirmedAt?: string | null;
  agreedAt?: string | null;
  createdAt?: string;
};

type Delivery = {
  id: string;
  status: string;
  agreedDeadline?: string | null;
  companyDeadlineConfirmedAt?: string | null;
  freelancerDeadlineConfirmedAt?: string | null;
};

type Application = {
  id: string;
  status: string;
  submittedAt?: string;
  coverLetter?: string | null;
  user?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  freelancerProfile?: FreelancerProfile | null;
  paymentAgreement?: PaymentAgreement | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
};

type Job = {
  id: string;
  title: string;
  status: string;
};

const statuses = [
  "ALL",
  "PENDING",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
];

const transitions: Record<string, string[]> = {
  PENDING: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED"],
  SHORTLISTED: ["INTERVIEW", "ACCEPTED", "REJECTED"],
  INTERVIEW: ["ACCEPTED", "REJECTED"],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatDate(value?: string | null) {
  if (!value) return "Not confirmed";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function DateLabel({ value }: { value?: string | null }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    setLabel(formatDate(value));
  }, [value]);

  return <>{label}</>;
}

function formatMoney(value: number | string, currency: string) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return `${currency} ${value}`;

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(amount);
}

function toLocalDateTime(value?: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-50 text-amber-700",
    UNDER_REVIEW: "bg-[#EAF6E9] text-[#108A00]",
    SHORTLISTED: "bg-[#F0F4EF] text-[#40633D]",
    INTERVIEW: "bg-purple-50 text-purple-700",
    ACCEPTED: "bg-emerald-50 text-emerald-700",
    REJECTED: "bg-red-50 text-red-700",
    WITHDRAWN: "bg-slate-100 text-slate-600",
    DRAFT: "bg-amber-50 text-amber-700",
    ACTIVE: "bg-emerald-50 text-emerald-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] ?? "bg-slate-100 text-slate-600"
      }`}
    >
      {formatStatus(status)}
    </span>
  );
}

export default function IndividualClientApplications({
  jobId,
}: {
  jobId: string;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedApplication, setSelectedApplication] =
    useState<Application | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [agreedAmount, setAgreedAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [updating, setUpdating] = useState(false);
  const [paymentProvider, setPaymentProvider] = useState<"STRIPE" | "PAYPAL">("STRIPE");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [deadline, setDeadline] = useState("");

  useEffect(() => {
    setCurrentTime(Date.now());
  }, []);

  const loadApplications = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (status !== "ALL") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(
        `/api/individual-client/jobs/${encodeURIComponent(jobId)}/applications?${params.toString()}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to load applications.",
        );
      }

      setJob(result.job ?? null);
      setApplications(Array.isArray(result.items) ? result.items : []);
      setPagination(
        result.pagination ?? {
          page,
          limit: 20,
          total: 0,
          totalPages: 0,
        },
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load applications.",
      );
    } finally {
      setLoading(false);
    }
  }, [jobId, status, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadApplications(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [loadApplications]);

  async function loadDelivery(agreementId: string) {
    setDeliveryLoading(true);

    try {
      const response = await fetch(
        `/api/payments/agreements/${encodeURIComponent(agreementId)}/delivery`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to load project delivery details.",
        );
      }

      const deliveryData = result.delivery ?? result;

      setDelivery(deliveryData);
      setDeadline(toLocalDateTime(deliveryData.agreedDeadline));
    } catch (err) {
      setDelivery(null);
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load project delivery details.",
      );
    } finally {
      setDeliveryLoading(false);
    }
  }

  async function refreshApplicationDetails(applicationId: string) {
    const response = await fetch(
      `/api/individual-client/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`,
      { cache: "no-store" },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof result.message === "string"
          ? result.message
          : "Unable to refresh application details.",
      );
    }

    const application = result.application as Application;

    setSelectedApplication(application);

    if (application.paymentAgreement?.id) {
      await loadDelivery(application.paymentAgreement.id);
    } else {
      setDelivery(null);
    }

    await loadApplications(pagination.page);
  }

  async function openApplication(application: Application) {
    setSelectedApplication(application);
    setActionError("");
    setNotice("");
    setDelivery(null);
    setDeadline("");
    setDetailLoading(true);

    try {
      const response = await fetch(
        `/api/individual-client/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(application.id)}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to retrieve applicant details.",
        );
      }

      const detailedApplication: Application =
        result.application ?? application;

      setSelectedApplication(detailedApplication);

      if (detailedApplication.paymentAgreement?.id) {
        await loadDelivery(detailedApplication.paymentAgreement.id);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to load applicant details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function updateStatus(
    application: Application,
    newStatus: string,
  ) {
    setActionError("");
    setNotice("");

    if (!transitions[application.status]?.includes(newStatus)) {
      setActionError("This status change is not permitted.");
      return;
    }

    let amount: number | undefined;

    if (newStatus === "ACCEPTED") {
      amount = Number(agreedAmount);

      if (!Number.isFinite(amount) || amount <= 0) {
        setActionError("Enter a valid agreed project amount.");
        return;
      }

      if (Math.round(amount * 100) !== amount * 100) {
        setActionError(
          "The agreed amount cannot have more than two decimal places.",
        );
        return;
      }

      if (amount > 9999999999.99) {
        setActionError("The agreed amount exceeds the permitted limit.");
        return;
      }

      if (!/^[A-Z]{3}$/.test(currency)) {
        setActionError(
          "Enter a valid three-letter uppercase currency code.",
        );
        return;
      }
    }

    setUpdating(true);

    try {
      const body: {
        status: string;
        agreedAmount?: number;
        currency?: string;
      } = { status: newStatus };

      if (newStatus === "ACCEPTED") {
        body.agreedAmount = amount;
        body.currency = currency;
      }

      const response = await fetch(
        `/api/individual-client/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(application.id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to update application status.",
        );
      }

      setNotice(
        typeof result.message === "string"
          ? result.message
          : "Application status updated successfully.",
      );

      setSelectedApplication((current) =>
        current ? { ...current, status: newStatus } : current,
      );

      setAgreedAmount("");

      await loadApplications(pagination.page);

      if (newStatus === "ACCEPTED") {
        await refreshApplicationDetails(application.id);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update application.",
      );
    } finally {
      setUpdating(false);
    }
  }

  async function confirmAgreement() {
    const agreementId = selectedApplication?.paymentAgreement?.id;

    if (!agreementId) {
      setActionError("No payment agreement was found for this application.");
      return;
    }

    if (!delivery?.agreedDeadline) {
      setActionError(
        "A project deadline must be agreed by both parties before confirming the payment agreement.",
      );
      return;
    }

    if (
      !delivery.companyDeadlineConfirmedAt ||
      !delivery.freelancerDeadlineConfirmedAt
    ) {
      setActionError(
        "Both the client and freelancer must confirm the project deadline first.",
      );
      return;
    }

    setUpdating(true);
    setActionError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/payments/agreements/${encodeURIComponent(agreementId)}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to confirm the payment agreement.",
        );
      }

      setNotice(
        typeof result.message === "string"
          ? result.message
          : "Payment agreement confirmation submitted.",
      );

      await refreshApplicationDetails(selectedApplication!.id);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to confirm the payment agreement.",
      );
    } finally {
      setUpdating(false);
    }
  }

  async function startInstallmentPayment(stage: "upfront" | "completion") {
    const agreementId = selectedApplication?.paymentAgreement?.id;
    if (!agreementId) {
      setActionError("No payment agreement was found.");
      return;
    }

    setPaymentLoading(true);
    setActionError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/payments/agreements/${encodeURIComponent(agreementId)}/${stage}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: paymentProvider,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.message === "string" ? result.message : "Unable to start checkout.");
      }
      if (paymentProvider === "PAYPAL" && result.transaction?.id) {
        sessionStorage.setItem("zentrix_paypal_transaction_id", result.transaction.id);
      }
      if (typeof result.checkoutUrl !== "string" || !result.checkoutUrl.startsWith("https://")) {
        throw new Error("The payment provider did not return a valid checkout link.");
      }
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to start checkout.");
      setPaymentLoading(false);
    }
  }

  async function submitDeadline() {
    const agreementId = selectedApplication?.paymentAgreement?.id;

    if (!agreementId) {
      setActionError("No payment agreement was found.");
      return;
    }

    if (!deadline) {
      setActionError("Select a proposed project deadline.");
      return;
    }

    const selectedDate = new Date(deadline);

    if (Number.isNaN(selectedDate.getTime())) {
      setActionError("Enter a valid project deadline.");
      return;
    }

    if (currentTime !== null && selectedDate.getTime() <= currentTime) {
      setActionError("The project deadline must be in the future.");
      return;
    }

    setUpdating(true);
    setActionError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/payments/agreements/${encodeURIComponent(agreementId)}/delivery/deadline`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agreedDeadline: selectedDate.toISOString(),
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to submit the project deadline.",
        );
      }

      setNotice(
        typeof result.message === "string"
          ? result.message
          : "Project deadline submitted. The freelancer must confirm it.",
      );

      await refreshApplicationDetails(selectedApplication!.id);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to submit the project deadline.",
      );
    } finally {
      setUpdating(false);
    }
  }

  const profile = selectedApplication?.freelancerProfile;

  const allowedActions = selectedApplication
    ? transitions[selectedApplication.status] ?? []
    : [];

  const agreement = selectedApplication?.paymentAgreement;

  const clientDeadlineConfirmed =
    Boolean(delivery?.companyDeadlineConfirmedAt);

  const freelancerDeadlineConfirmed =
    Boolean(delivery?.freelancerDeadlineConfirmedAt);

  const clientAgreementConfirmed =
    Boolean(agreement?.companyConfirmedAt);

  const freelancerAgreementConfirmed =
    Boolean(agreement?.freelancerConfirmedAt);

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-7">
        <a
          href="/individual-client/jobs"
          className="text-sm font-semibold text-[#108A00] hover:text-[#108A00]"
        >
          &larr; Back to projects
        </a>

        <p className="mt-6 text-sm font-semibold uppercase tracking-widest text-[#14A800]">
          Individual client workspace
        </p>

        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1F2421]">
          Applications
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Review applicants, explore their professional profiles and manage
          your hiring process.
        </p>

        {job && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Applications for
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#1F2421]">
              {job.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <StatusBadge status={job.status} />
              <span>
                {pagination.total} application
                {pagination.total === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-semibold text-[#1F2421]">Applicant list</h2>
            <p className="mt-1 text-sm text-slate-500">
              Search by applicant name, email or application content.
            </p>
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search applicants..."
            className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 lg:max-w-xs"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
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
              {item === "ALL" ? "All statuses" : formatStatus(item)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-6 animate-pulse space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-36 rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <div className="mt-6 rounded-lg bg-slate-50 px-5 py-14 text-center">
            <h3 className="font-semibold text-slate-800">
              No applications found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Applications submitted for this project will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-5 divide-y divide-slate-100">
            {applications.map((application) => {
              const applicant = application.user;
              const applicantProfile = application.freelancerProfile;

              const fullName = [
                applicant?.firstName,
                applicant?.lastName,
              ]
                .filter(Boolean)
                .join(" ") || "Freelancer";

              return (
                <article key={application.id} className="py-5">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-semibold text-[#1F2421]">
                          {fullName}
                        </h3>
                        <StatusBadge status={application.status} />
                      </div>

                      <p className="mt-1 text-sm text-slate-500">
                        {applicant?.email || "Email unavailable"}
                      </p>

                      <p className="mt-3 text-sm font-medium text-slate-700">
                        {applicantProfile?.professionalTitle ||
                          applicantProfile?.headline ||
                          "Professional profile not provided"}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                        {(applicantProfile?.city ||
                          applicantProfile?.country) && (
                          <span>
                            {[applicantProfile.city, applicantProfile.country]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        )}

                        {applicantProfile?.yearsOfExperience != null && (
                          <span>
                            {applicantProfile.yearsOfExperience} years
                            experience
                          </span>
                        )}

                        {applicantProfile?.hourlyRate != null && (
                          <span>
                            {applicantProfile.currency || "USD"}{" "}
                            {applicantProfile.hourlyRate}/hour
                          </span>
                        )}

                        <span>
                          Applied <DateLabel value={application.submittedAt} />
                        </span>
                      </div>

                      {applicantProfile?.skills &&
                        applicantProfile.skills.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {applicantProfile.skills.slice(0, 6).map((skill) => (
                              <span
                                key={skill.id}
                                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
                              >
                                {skill.name}
                              </span>
                            ))}
                          </div>
                        )}

                      {application.coverLetter && (
                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                          {application.coverLetter}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openApplication(application)}
                      className="shrink-0 rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#108A00]"
                    >
                      Review application
                    </button>
                  </div>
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
                onClick={() => loadApplications(pagination.page - 1)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadApplications(pagination.page + 1)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {selectedApplication && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-4 sm:p-8">
          <div className="mx-auto my-6 max-w-3xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#14A800]">
                  Applicant review
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[#1F2421]">
                  {selectedApplication.user?.firstName || "Freelancer"}{" "}
                  {selectedApplication.user?.lastName || ""}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedApplication.user?.email}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedApplication(null);
                  setDelivery(null);
                  setActionError("");
                  setNotice("");
                }}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-6">
              {detailLoading ? (
                <div className="animate-pulse space-y-4">
                  <div className="h-6 w-1/2 rounded bg-slate-100" />
                  <div className="h-24 rounded bg-slate-100" />
                  <div className="h-32 rounded bg-slate-100" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={selectedApplication.status} />
                    <span className="text-xs text-slate-500">
                      Submitted <DateLabel value={selectedApplication.submittedAt} />
                    </span>
                  </div>

                  <section className="mt-6">
                    <h3 className="font-semibold text-[#1F2421]">
                      Professional profile
                    </h3>

                    <p className="mt-2 text-sm font-medium text-slate-700">
                      {profile?.professionalTitle ||
                        profile?.headline ||
                        "No professional title"}
                    </p>

                    {profile?.bio && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                        {profile.bio}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-500">
                      {(profile?.city || profile?.country) && (
                        <span>
                          {[profile.city, profile.country]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      )}

                      {profile?.yearsOfExperience != null && (
                        <span>
                          {profile.yearsOfExperience} years experience
                        </span>
                      )}

                      {profile?.hourlyRate != null && (
                        <span>
                          {profile.currency || "USD"} {profile.hourlyRate}/hour
                        </span>
                      )}
                    </div>
                  </section>

                  {selectedApplication.coverLetter && (
                    <section className="mt-7">
                      <h3 className="font-semibold text-[#1F2421]">
                        Cover letter
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-700">
                        {selectedApplication.coverLetter}
                      </p>
                    </section>
                  )}

                  {profile?.skills && profile.skills.length > 0 && (
                    <section className="mt-7">
                      <h3 className="font-semibold text-[#1F2421]">
                        Skills and expertise
                      </h3>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {profile.skills.map((skill) => (
                          <span
                            key={skill.id}
                            className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                          >
                            {skill.name} - {formatStatus(skill.proficiency)}
                          </span>
                        ))}
                      </div>
                    </section>
                  )}

                  {profile?.portfolioItems &&
                    profile.portfolioItems.length > 0 && (
                      <section className="mt-7">
                        <h3 className="font-semibold text-[#1F2421]">
                          Portfolio
                        </h3>

                        <div className="mt-3 space-y-4">
                          {profile.portfolioItems.map((item) => (
                            <article
                              key={item.id}
                              className="rounded-lg border border-slate-200 p-4"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-semibold text-slate-800">
                                  {item.title}
                                </h4>
                                {item.isFeatured && (
                                  <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
                                    Featured
                                  </span>
                                )}
                              </div>

                              {item.role && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Role: {item.role}
                                </p>
                              )}

                              {item.description && (
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                                  {item.description}
                                </p>
                              )}

                              {item.technologies &&
                                item.technologies.length > 0 && (
                                  <p className="mt-2 text-xs text-slate-500">
                                    Technologies: {item.technologies.join(", ")}
                                  </p>
                                )}

                              <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
                                {item.projectUrl && (
                                  <a
                                    href={item.projectUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#108A00] hover:underline"
                                  >
                                    View project
                                  </a>
                                )}
                                {item.githubUrl && (
                                  <a
                                    href={item.githubUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#108A00] hover:underline"
                                  >
                                    GitHub repository
                                  </a>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                  <section className="mt-7">
                    <h3 className="font-semibold text-[#1F2421]">
                      Professional links
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
                      {profile?.website && (
                        <a
                          href={profile.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#108A00] hover:underline"
                        >
                          Website
                        </a>
                      )}
                      {profile?.linkedInUrl && (
                        <a
                          href={profile.linkedInUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#108A00] hover:underline"
                        >
                          LinkedIn
                        </a>
                      )}
                      {profile?.githubUrl && (
                        <a
                          href={profile.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#108A00] hover:underline"
                        >
                          GitHub
                        </a>
                      )}
                    </div>
                  </section>

                  {selectedApplication.status === "ACCEPTED" && (
                    <section className="mt-8 rounded-xl border border-slate-200 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="font-semibold text-[#1F2421]">
                          Payment agreement
                        </h3>
                        {agreement && (
                          <StatusBadge status={agreement.status} />
                        )}
                      </div>

                      {!agreement ? (
                        <p className="mt-3 text-sm text-amber-700">
                          No payment agreement is currently attached to this
                          application. Refresh the application details or check
                          the backend agreement record.
                        </p>
                      ) : (
                        <>
                          <div className="mt-4 grid gap-4 sm:grid-cols-3">
                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Total project amount
                              </p>
                              <p className="mt-1 font-semibold text-[#1F2421]">
                                {formatMoney(
                                  agreement.totalAmount,
                                  agreement.currency,
                                )}
                              </p>
                            </div>

                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Upfront installment (40%)
                              </p>
                              <p className="mt-1 font-semibold text-[#1F2421]">
                                {formatMoney(
                                  agreement.upfrontAmount,
                                  agreement.currency,
                                )}
                              </p>
                            </div>

                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs text-slate-500">
                                Completion installment (60%)
                              </p>
                              <p className="mt-1 font-semibold text-[#1F2421]">
                                {formatMoney(
                                  agreement.completionAmount,
                                  agreement.currency,
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 rounded-lg bg-[#EAF6E9] p-4">
                            <p className="text-sm font-semibold text-[#1F2421]">Project amount split</p>
                            <p className="mt-2 text-sm text-slate-700">
                              ZENTRIX commission ({agreement.platformCommissionPercentage}%): {formatMoney(agreement.platformCommissionAmount, agreement.currency)}. Freelancer gross share ({agreement.freelancerPercentage}%): {formatMoney(agreement.freelancerGrossAmount, agreement.currency)}.
                            </p>
                            <p className="mt-1 text-xs text-slate-600">This split is separate from the 40% kickoff and 60% approved completion payment schedule.</p>
                          </div>

                          <div className="mt-4 rounded-lg bg-[#EAF6E9] p-4">
                            <p className="text-sm font-semibold text-[#1F2421]">
                              Confirmation status
                            </p>

                            <div className="mt-3 space-y-2 text-sm">
                              <p className="flex items-center justify-between gap-3">
                                <span className="text-slate-600">
                                  Your confirmation
                                </span>
                                <span className={clientAgreementConfirmed ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                                  {clientAgreementConfirmed ? "Confirmed" : "Pending"}
                                </span>
                              </p>

                              <p className="flex items-center justify-between gap-3">
                                <span className="text-slate-600">
                                  Freelancer confirmation
                                </span>
                                <span className={freelancerAgreementConfirmed ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                                  {freelancerAgreementConfirmed ? "Confirmed" : "Pending"}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="mt-6 border-t border-slate-200 pt-5">
                            <h4 className="font-semibold text-[#1F2421]">
                              Project deadline
                            </h4>

                            {deliveryLoading ? (
                              <p className="mt-3 text-sm text-slate-500">
                                Loading delivery details...
                              </p>
                            ) : !delivery ? (
                              <p className="mt-3 text-sm text-amber-700">
                                Delivery details could not be loaded. Refresh
                                the application to try again.
                              </p>
                            ) : (
                              <>
                                <p className="mt-2 text-sm text-slate-600">
                                  Proposed or agreed deadline:{" "}
                                  <strong>
                                    {delivery.agreedDeadline
                                      ? <DateLabel value={delivery.agreedDeadline} />
                                      : "Not set"}
                                  </strong>
                                </p>

                                <div className="mt-3 space-y-2 text-sm">
                                  <p className="flex items-center justify-between gap-3">
                                    <span className="text-slate-600">
                                      Your deadline confirmation
                                    </span>
                                    <span className={clientDeadlineConfirmed ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                                      {clientDeadlineConfirmed ? "Confirmed" : "Pending"}
                                    </span>
                                  </p>

                                  <p className="flex items-center justify-between gap-3">
                                    <span className="text-slate-600">
                                      Freelancer deadline confirmation
                                    </span>
                                    <span className={freelancerDeadlineConfirmed ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                                      {freelancerDeadlineConfirmed ? "Confirmed" : "Pending"}
                                    </span>
                                  </p>
                                </div>

                                {!delivery.agreedDeadline && (
                                  <div className="mt-4">
                                    <label className="block text-sm font-medium text-slate-700">
                                      Propose project deadline
                                    </label>
                                    <input
                                      type="datetime-local"
                                      value={deadline}
                                      onChange={(event) =>
                                        setDeadline(event.target.value)
                                      }
                                      className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                    />
                                    <button
                                      type="button"
                                      disabled={updating || !deadline}
                                      onClick={submitDeadline}
                                      className="mt-3 rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#108A00] disabled:opacity-50"
                                    >
                                      {updating
                                        ? "Submitting..."
                                        : "Submit project deadline"}
                                    </button>
                                    <p className="mt-2 text-xs leading-5 text-slate-500">
                                      The freelancer must confirm this
                                      deadline before it becomes agreed.
                                    </p>
                                  </div>
                                )}

                                {delivery.agreedDeadline && (
                                  <p className="mt-3 text-xs leading-5 text-slate-500">
                                    The deadline has been recorded. Both parties
                                    must confirm it before the payment agreement
                                    can become active.
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          <div className="mt-6 border-t border-slate-200 pt-5">
                            <h4 className="font-semibold text-[#1F2421]">
                              Confirm payment agreement
                            </h4>
                            <p className="mt-2 text-sm leading-6 text-slate-600">
                              The agreement becomes active only after both
                              parties confirm the payment terms and the project
                              deadline. Payment installments remain subject to
                              the platform&apos;s completion and approval rules.
                            </p>

                            {agreement.status === "ACTIVE" ? (
                              <p className="mt-3 text-sm font-semibold text-emerald-700">
                                This payment agreement is active.
                              </p>
                            ) : clientAgreementConfirmed ? (
                              <p className="mt-3 text-sm font-semibold text-emerald-700">
                                You have confirmed this agreement. Waiting for
                                the freelancer&apos;s confirmation.
                              </p>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  updating ||
                                  deliveryLoading ||
                                  !delivery?.agreedDeadline ||
                                  !clientDeadlineConfirmed ||
                                  !freelancerDeadlineConfirmed
                                }
                                onClick={confirmAgreement}
                                className="mt-4 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {updating
                                  ? "Confirming..."
                                  : "Confirm payment agreement"}
                              </button>
                            )}

                            {(!delivery?.agreedDeadline ||
                              !clientDeadlineConfirmed ||
                              !freelancerDeadlineConfirmed) &&
                              agreement.status !== "ACTIVE" && (
                                <p className="mt-2 text-xs leading-5 text-amber-700">
                                  Agreement confirmation will become available
                                  after both parties confirm the project
                                  deadline.
                                </p>
                              )}
                          </div>

                          {agreement.status === "ACTIVE" && (
                            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                              <h4 className="font-semibold text-[#1F2421]">Project payments</h4>
                              <p className="mt-1 text-sm leading-6 text-slate-600">
                                ZENTRIX receives a 40% commission from the project amount and the freelancer receives 60% gross. Separately, pay 40% at kickoff and the remaining 60% after delivery approval; payment is recorded only after provider confirmation.
                              </p>
                              <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="payment-provider">Payment provider</label>
                              <select
                                id="payment-provider"
                                value={paymentProvider}
                                onChange={(event) => setPaymentProvider(event.target.value as "STRIPE" | "PAYPAL")}
                                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm sm:max-w-xs"
                              >
                                <option value="STRIPE">Stripe</option>
                                <option value="PAYPAL">PayPal</option>
                              </select>
                              <div className="mt-4 flex flex-wrap gap-3">
                                <button
                                  type="button"
                                  disabled={paymentLoading}
                                  onClick={() => void startInstallmentPayment("upfront")}
                                  className="rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#108A00] disabled:opacity-50"
                                >
                                  {paymentLoading ? "Opening checkout…" : `Pay upfront · ${formatMoney(agreement.upfrontAmount, agreement.currency)}`}
                                </button>
                                {delivery?.status === "APPROVED" && (
                                  <button
                                    type="button"
                                    disabled={paymentLoading}
                                    onClick={() => void startInstallmentPayment("completion")}
                                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-slate-50 disabled:opacity-50"
                                  >
                                    {paymentLoading ? "Opening checkout…" : `Pay completion · ${formatMoney(agreement.completionAmount, agreement.currency)}`}
                                  </button>
                                )}
                              </div>
                              {delivery?.status !== "APPROVED" && (
                                <p className="mt-3 text-xs leading-5 text-slate-500">The completion installment becomes available after the client approves delivery.</p>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}
                </>
              )}
            </div>

            <div className="border-t border-slate-200 p-6">
              {actionError && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              {notice && (
                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {notice}
                </div>
              )}

              {allowedActions.includes("ACCEPTED") && (
                <div className="mb-5 rounded-lg bg-slate-50 p-4">
                  <h3 className="text-sm font-semibold text-[#1F2421]">
                    Agreed project amount
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Enter the total amount agreed with the freelancer.
                    Accepting creates the project&apos;s payment agreement.
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={agreedAmount}
                      onChange={(event) =>
                        setAgreedAmount(event.target.value)
                      }
                      placeholder="Project amount"
                      className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      maxLength={3}
                      value={currency}
                      onChange={(event) =>
                        setCurrency(event.target.value.toUpperCase())
                      }
                      placeholder="Currency, e.g. USD"
                      className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              {allowedActions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {allowedActions.map((action) => (
                    <button
                      key={action}
                      type="button"
                      disabled={updating || detailLoading}
                      onClick={() =>
                        updateStatus(selectedApplication, action)
                      }
                      className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                        action === "REJECTED"
                          ? "border border-red-200 text-red-700 hover:bg-red-50"
                          : action === "ACCEPTED"
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-[#1F2421] text-white hover:bg-[#108A00]"
                      }`}
                    >
                      {updating
                        ? "Updating..."
                        : action === "UNDER_REVIEW"
                          ? "Move to review"
                          : action === "ACCEPTED"
                            ? "Accept applicant"
                            : action === "REJECTED"
                              ? "Reject applicant"
                              : action === "SHORTLISTED"
                                ? "Shortlist"
                                : action === "INTERVIEW"
                                  ? "Invite to interview"
                                  : formatStatus(action)}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No further status changes are available for this
                  application.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
