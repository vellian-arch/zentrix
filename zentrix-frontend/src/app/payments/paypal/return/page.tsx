/* eslint-disable react-hooks/set-state-in-effect -- this effect reads provider return parameters and session storage after hydration. */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function PayPalReturnPage() {
  const [message, setMessage] = useState("Confirming your PayPal payment…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const queryTransactionId = new URLSearchParams(window.location.search).get("transaction_id");
    const transactionId = queryTransactionId || sessionStorage.getItem("zentrix_paypal_transaction_id");
    if (!transactionId) {
      setMessage("We could not match this PayPal return to a project payment. Check the project payment status before trying again.");
      setFailed(true);
      return;
    }

    sessionStorage.removeItem("zentrix_paypal_transaction_id");
    void fetch(`/api/payments/paypal/transactions/${encodeURIComponent(transactionId)}/capture`, {
      method: "POST",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(typeof result.message === "string" ? result.message : "PayPal capture could not be confirmed.");
        }
        setMessage("PayPal confirmed the payment. ZENTRIX is updating your project status.");
      })
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : "PayPal capture could not be confirmed.");
        setFailed(true);
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className={`text-xs font-bold tracking-[0.16em] ${failed ? "text-amber-700" : "text-[#108A00]"}`}>PAYPAL PAYMENT</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#1F2421]">{failed ? "Payment needs attention" : "Confirming your payment"}</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600" role="status">{message}</p>
        <Link href="/dashboard/projects" className="mt-6 inline-flex rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white hover:bg-[#108A00]">Return to projects</Link>
      </section>
    </main>
  );
}
