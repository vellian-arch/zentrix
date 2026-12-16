/* eslint-disable react-hooks/set-state-in-effect -- the initial account load is an async API synchronization effect. */
"use client";

import { useCallback, useEffect, useState } from "react";

type PayoutAccount = {
  id: string;
  provider: "STRIPE" | "PAYPAL";
  status: string;
  recipientEmail?: string | null;
  country?: string | null;
  currency?: string | null;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue?: unknown;
};

function providerLabel(provider: string) {
  return provider === "STRIPE" ? "Stripe Connect" : "PayPal";
}

export default function FreelancerPayoutSettings({ email }: { email: string }) {
  const [accounts, setAccounts] = useState<PayoutAccount[]>([]);
  const [country, setCountry] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/payments/payout-accounts", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to load payout destinations.");
      setAccounts(Array.isArray(result) ? result : result.data ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load payout destinations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  async function connectStripe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/payments/payout-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "STRIPE", country: country.toUpperCase(), currency: currency.toUpperCase() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to start Stripe Connect onboarding.");
      if (typeof result.onboardingUrl === "string") {
        window.location.assign(result.onboardingUrl);
        return;
      }
      setNotice(result.message || "Stripe payout account is connected.");
      await loadAccounts();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to start Stripe Connect onboarding.");
    } finally {
      setSaving(false);
    }
  }

  async function connectPayPal() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/payments/payout-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "PAYPAL", recipientEmail: email, currency: currency.toUpperCase() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to save your PayPal destination.");
      setNotice(result.message || "PayPal payout destination saved.");
      await loadAccounts();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save your PayPal destination.");
    } finally {
      setSaving(false);
    }
  }

  async function refreshStripe() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/payments/payout-accounts/stripe/sync", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to refresh Stripe status.");
      setNotice("Stripe payout status refreshed.");
      await loadAccounts();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to refresh Stripe status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-9 sm:px-8">
      <div>
        <p className="text-xs font-bold tracking-[0.16em] text-[#108A00]">FREELANCER ACCOUNT</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1F2421]">Payout destinations</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Connect an account where ZENTRIX can send your approved project earnings. Payouts are released after the project is completed, payment fees are reconciled, and no dispute or refund blocks release.</p>
      </div>

      {error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-lg font-semibold text-[#1F2421]">Connected payout destinations</h2><p className="mt-1 text-sm text-slate-600">Automated transfers follow the project&apos;s original payment provider.</p></div>
          <button type="button" onClick={() => void loadAccounts()} disabled={loading || saving} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Refresh</button>
        </div>
        {loading ? <p className="mt-5 text-sm text-slate-500">Loading payout accounts…</p> : accounts.length === 0 ? <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No payout destination is connected yet.</p> : (
          <div className="mt-4 divide-y divide-slate-100">
            {accounts.map((account) => (
              <div key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div><p className="font-medium text-[#1F2421]">{providerLabel(account.provider)}</p><p className="mt-1 text-xs text-slate-500">{account.provider === "PAYPAL" ? account.recipientEmail : [account.country, account.currency].filter(Boolean).join(" · ")}</p></div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${account.status === "ENABLED" && account.payoutsEnabled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{account.status === "ENABLED" && account.payoutsEnabled ? "Ready" : account.status.replaceAll("_", " ")}</span>
                  {account.provider === "STRIPE" && <button type="button" onClick={() => void refreshStripe()} disabled={saving} className="text-sm font-semibold text-[#108A00] hover:underline disabled:opacity-50">Sync status</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[#1F2421]">Stripe Connect</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Complete Stripe identity and bank onboarding. Stripe confirms when transfers and payouts are enabled.</p>
          <form onSubmit={connectStripe} className="mt-5 space-y-3">
            <label className="block text-sm font-medium text-slate-700">Country code<input required minLength={2} maxLength={2} pattern="[A-Za-z]{2}" value={country} onChange={(event) => setCountry(event.target.value.toUpperCase())} placeholder="US" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm uppercase sm:max-w-xs" /></label>
            <label className="block text-sm font-medium text-slate-700">Payout currency<input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm uppercase sm:max-w-xs" /></label>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#108A00] disabled:opacity-50">{saving ? "Connecting…" : "Continue with Stripe"}</button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[#1F2421]">PayPal</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Use the verified email on your ZENTRIX account so provider payout notices go to an address you control.</p>
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">{email}</p>
          <button type="button" onClick={() => void connectPayPal()} disabled={saving || !email} className="mt-4 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-slate-50 disabled:opacity-50">{saving ? "Saving…" : "Use verified email for PayPal"}</button>
        </section>
      </div>
    </div>
  );
}
