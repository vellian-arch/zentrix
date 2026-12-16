"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function StripePayoutReturnPage() {
  const [message, setMessage] = useState("Refreshing your Stripe payout account status…");
  useEffect(() => {
    void fetch("/api/payments/payout-accounts/stripe/sync", { method: "POST" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to refresh Stripe status.");
        setMessage("Stripe Connect returned successfully. Your payout status has been refreshed.");
      })
      .catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Unable to refresh Stripe status."));
  }, []);
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-4"><section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-bold text-[#1F2421]">Stripe onboarding update</h1><p className="mt-3 text-sm leading-6 text-slate-600" role="status">{message}</p><Link href="/settings/payouts" className="mt-6 inline-flex rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white">Back to payout settings</Link></section></main>;
}
