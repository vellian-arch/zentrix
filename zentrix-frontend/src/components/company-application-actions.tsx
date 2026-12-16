"use client";

import { useState } from "react";
import CompanyPaymentAction from "@/components/company-payment-action";

type Status =
  | "PENDING"
  | "UNDER_REVIEW"
  | "SHORTLISTED"
  | "INTERVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN";

const transitions: Partial<Record<Status, Status[]>> = {
  PENDING: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["SHORTLISTED", "INTERVIEW", "ACCEPTED", "REJECTED"],
  SHORTLISTED: ["INTERVIEW", "ACCEPTED", "REJECTED"],
  INTERVIEW: ["ACCEPTED", "REJECTED"],
};

const labels: Partial<Record<Status, string>> = {
  UNDER_REVIEW: "Move to review",
  SHORTLISTED: "Shortlist",
  INTERVIEW: "Invite to interview",
  ACCEPTED: "Hire freelancer",
  REJECTED: "Reject application",
};

type Props = {
  organizationId: string;
  jobId: string;
  applicationId: string;
  initialStatus: string;
  canHire: boolean;
  canPay: boolean;
};

export default function CompanyApplicationActions({
  organizationId,
  jobId,
  applicationId,
  initialStatus,
  canHire,
  canPay,
}: Props) {
  const [status, setStatus] = useState<Status>(initialStatus as Status);
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function updateStatus(nextStatus: Status) {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/organization/${encodeURIComponent(organizationId)}/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            ...(nextStatus === "ACCEPTED"
              ? { agreedAmount: Number(amount), currency: currency.trim().toUpperCase() }
              : {}),
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to update this application.");
      setStatus(nextStatus);
      setNotice(result.message || "Application updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update this application.");
    } finally {
      setLoading(false);
    }
  }

  const availableTransitions = transitions[status] ?? [];

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        className="text-xs font-semibold text-[#108A00] hover:underline"
      >
        {expanded ? "Hide actions" : "Manage application"}
      </button>

      {expanded && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs text-slate-600">Application status: {status.replaceAll("_", " ")}</p>
          {availableTransitions.length > 0 && (
            <>
              {availableTransitions.includes("ACCEPTED") && canHire && (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_100px_auto]">
                  <label className="sr-only" htmlFor={`amount-${applicationId}`}>Agreed project amount</label>
                  <input
                    id={`amount-${applicationId}`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="Agreed project amount"
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <label className="sr-only" htmlFor={`currency-${applicationId}`}>Currency</label>
                  <input
                    id={`currency-${applicationId}`}
                    value={currency}
                    maxLength={3}
                    onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs uppercase"
                  />
                  <button
                    type="button"
                    disabled={loading || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !/^[A-Z]{3}$/.test(currency)}
                    onClick={() => void updateStatus("ACCEPTED")}
                    className="rounded-md bg-[#1F2421] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {loading ? "Saving…" : "Hire & create agreement"}
                  </button>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {availableTransitions.filter((next) => next !== "ACCEPTED" || !canHire).map((next) => (
                  <button
                    key={next}
                    type="button"
                    disabled={loading}
                    onClick={() => void updateStatus(next)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {labels[next] ?? next.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </>
          )}
          {status === "ACCEPTED" && (
            <CompanyPaymentAction
              organizationId={organizationId}
              jobId={jobId}
              applicationId={applicationId}
              applicationStatus={status}
              canPay={canPay}
            />
          )}
          {notice && <p className="mt-2 text-xs text-emerald-700" role="status">{notice}</p>}
          {error && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
