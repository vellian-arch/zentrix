
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<
    "loading" | "success" | "error"
  >("loading");

  const [message, setMessage] = useState(
    "Verifying your email address..."
  );

  useEffect(() => {
    let cancelled = false;

    async function verifyEmail() {
      if (!token) {
        setStatus("error");
        setMessage("The verification link is missing its token.");
        return;
      }

      try {
        const response = await fetch(
          `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
          { method: "GET", cache: "no-store" }
        );

        const result = await response.json();

        if (cancelled) return;

        if (!response.ok) {
          setStatus("error");
          setMessage(result.message ?? "Email verification failed.");
          return;
        }

        setStatus("success");
        setMessage(
          result.message ?? "Your email has been verified successfully."
        );
      } catch {
        if (cancelled) return;

        setStatus("error");
        setMessage("Unable to connect to the verification server. Please try again.");
      }
    }

    verifyEmail();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="min-h-screen bg-[#F7F8F7] px-6 py-16 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-[#E4E8E5] bg-white p-8 text-center shadow-sm">
        <div className="mb-8">
          <Link
            href="/"
            className="text-2xl font-bold tracking-[0.2em] text-[#1F2421]"
          >
            ZENTRIX
          </Link>
        </div>

        {status === "loading" && (
          <div className="mx-auto mb-6 h-10 w-10 animate-spin rounded-full border-4 border-[#E4E8E5] border-t-[#14A800]" />
        )}

        {status === "success" && (
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl font-bold text-green-700">
            ✓
          </div>
        )}

        {status === "error" && (
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl font-bold text-red-600">
            !
          </div>
        )}

        <h1 className="mb-3 text-2xl font-bold text-[#1F2421]">
          {status === "loading"
            ? "Verifying your email"
            : status === "success"
              ? "Email verified"
              : "Verification unsuccessful"}
        </h1>

        <p className="mb-8 text-sm leading-6 text-gray-600">
          {message}
        </p>

        {status !== "loading" && (
          <Link
            href="/login"
            className="inline-flex w-full justify-center rounded-lg bg-[#1F2421] px-6 py-3 font-semibold text-white transition hover:bg-[#203654]"
          >
            {status === "success" ? "Continue to login" : "Back to login"}
          </Link>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-[#F7F8F7]">
          <p className="text-[#1F2421]">Loading verification...</p>
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
