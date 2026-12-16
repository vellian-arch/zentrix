"use client";

import { useState } from "react";

type Props = {
  organizationId: string;
  jobId: string;
  applicationId: string;
  applicationStatus: string;
  canPay: boolean;
};

type Agreement = {
  id: string;
  status: string;
  upfrontAmount: number | string;
  platformCommissionPercentage: number | string;
  freelancerPercentage: number | string;
  platformCommissionAmount: number | string;
  freelancerGrossAmount: number | string;
  currency: string;
  installments?: Array<{
    stage: string;
    status: string;
    paidAt?: string | null;
  }>;
};

function money(amount: number | string, currency: string) {
  const value = Number(amount);
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value)
    : `${currency} ${amount}`;
}

export default function CompanyPaymentAction({
  organizationId,
  jobId,
  applicationId,
  applicationStatus,
  canPay,
}: Props) {
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [provider, setProvider] = useState<"STRIPE" | "PAYPAL">("STRIPE");
  const [loadingAgreement, setLoadingAgreement] = useState(false);
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [error, setError] = useState("");

  async function loadAgreement() {
    setError("");
    if (agreement) {
      setAgreement(null);
      return;
    }

    setLoadingAgreement(true);
    try {
      const response = await fetch(
        `/api/organization/${encodeURIComponent(organizationId)}/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load the project payment agreement.");
      const loadedAgreement = result.application?.paymentAgreement as Agreement | null | undefined;
      if (!loadedAgreement) throw new Error("No payment agreement is attached to this accepted project yet.");
      setAgreement(loadedAgreement);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the payment agreement.");
    } finally {
      setLoadingAgreement(false);
    }
  }

  async function payUpfront() {
    if (!agreement) return;
    setLoadingCheckout(true);
    setError("");
    try {
      const response = await fetch(
        `/api/payments/agreements/${encodeURIComponent(agreement.id)}/upfront`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, idempotencyKey: crypto.randomUUID() }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to start the upfront payment.");
      if (typeof result.checkoutUrl !== "string" || !result.checkoutUrl.startsWith("https://")) {
        throw new Error("The payment provider did not return a valid checkout link.");
      }
      window.location.assign(result.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start the upfront payment.");
      setLoadingCheckout(false);
    }
  }

  if (applicationStatus !== "ACCEPTED") return null;

  const upfrontInstallment = agreement?.installments?.find((item) => item.stage === "UPFRONT_40");

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void loadAgreement()}
        disabled={loadingAgreement}
        className="text-xs font-semibold text-[#108A00] hover:underline disabled:opacity-60"
      >
        {loadingAgreement ? "Loading payment…" : agreement ? "Hide payment details" : "Project payment"}
      </button>

      {agreement && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-800">Pay ZENTRIX before delivery</p>
          <p className="mt-1 text-xs text-slate-600">
            ZENTRIX receives a 40% commission from the project amount; the freelancer receives 60% gross. Separately, payment is scheduled as 40% at kickoff and 60% after delivery approval.
          </p>
          <p className="mt-2 text-xs font-medium text-slate-700">
            ZENTRIX commission: {money(agreement.platformCommissionAmount, agreement.currency)} ({agreement.platformCommissionPercentage}%). Freelancer gross share: {money(agreement.freelancerGrossAmount, agreement.currency)} ({agreement.freelancerPercentage}%).
          </p>
          <p className="mt-2 text-xs text-slate-600">Agreement: {agreement.status.replaceAll("_", " ")}</p>
          {upfrontInstallment?.paidAt ? (
            <p className="mt-3 text-sm font-medium text-emerald-700">Upfront installment paid</p>
          ) : !canPay ? (
            <p className="mt-3 text-xs text-amber-700">An organization owner or admin must start checkout.</p>
          ) : agreement.status !== "ACTIVE" ? (
            <p className="mt-3 text-xs text-amber-700">Both parties must confirm the payment agreement before checkout.</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">
                {money(agreement.upfrontAmount, agreement.currency)}
              </span>
              <select
                aria-label="Payment provider"
                value={provider}
                onChange={(event) => setProvider(event.target.value as "STRIPE" | "PAYPAL")}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="STRIPE">Stripe</option>
                <option value="PAYPAL">PayPal</option>
              </select>
              <button
                type="button"
                onClick={() => void payUpfront()}
                disabled={loadingCheckout || upfrontInstallment?.status !== "PENDING"}
                className="rounded-md bg-[#1F2421] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loadingCheckout ? "Opening checkout…" : "Pay upfront"}
              </button>
              {upfrontInstallment && upfrontInstallment.status !== "PENDING" && !upfrontInstallment.paidAt && (
                <span className="text-xs text-slate-500">Installment: {upfrontInstallment.status.toLowerCase()}</span>
              )}
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
    </div>
  );
}
