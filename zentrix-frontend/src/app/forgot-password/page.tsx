
"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message ?? "Unable to process your request.");
        return;
      }

      setMessage(
        result.message ??
          "If an account exists for this email, password reset instructions will be sent."
      );
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E8E5] bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-2xl font-bold tracking-[0.2em] text-[#1F2421]"
          >
            ZENTRIX
          </Link>

          <h1 className="mt-8 text-2xl font-bold text-[#1F2421]">
            Forgot your password?
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-600">
            Enter the email address associated with your account.
            If an account exists, we&apos;ll send instructions to reset
            your password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-[#1F2421]"
            >
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#E4E8E5] px-4 py-3 text-sm text-[#1F2421] outline-none transition focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/20"
            />
          </div>

          {message && (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
            >
              {message}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#1F2421] px-6 py-3 font-semibold text-white transition hover:bg-[#203654] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send reset instructions"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-sm font-medium text-[#14A800] hover:underline"
          >
            Back to login
          </Link>
        </div>
      </div>
    </main>
  );
}
