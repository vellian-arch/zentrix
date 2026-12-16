
"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type AccountRole = "FREELANCER" | "COMPANY" | "INDIVIDUAL_CLIENT";

export default function RegisterPage() {
  const [role, setRole] = useState<AccountRole>("FREELANCER");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Your password must be between 8 and 128 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          password,
          role,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(
          typeof result.message === "string"
            ? result.message
            : "Registration failed. Please try again."
        );
        return;
      }

      setSuccess(
        result.message ??
          "Your account has been created. Please check your email to verify your account."
      );
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-[#F7F8F7]">
      <section className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#1F2421] p-14 text-white lg:flex">
        <Link href="/" className="text-[25px] font-bold tracking-[-1.3px]">
          ZENTRIX<span className="text-[#FF7138]">.</span>
        </Link>

        <div className="relative z-10 max-w-[480px]">
          <p className="mb-6 text-[11px] font-bold uppercase tracking-[0.2em] text-[#91B4E3]">
            Join the network
          </p>

          <h1 className="text-[48px] font-semibold leading-[1.15] tracking-[-2px]">
            Build connections. Create opportunities.
          </h1>

          <p className="mt-7 max-w-[410px] text-[14px] leading-8 text-[#B8C5D8]">
            Whether you are building your career or growing a team, ZENTRIX
            brings technology professionals and organisations together.
          </p>

          <div className="mt-12 space-y-6 border-t border-white/15 pt-8">
            <div className="flex gap-4">
              <span className="text-[12px] font-bold text-[#91B4E3]">01</span>
              <div>
                <p className="text-[14px] font-semibold">For professionals</p>
                <p className="mt-1 text-[12px] text-[#AAB8CC]">
                  Discover opportunities and showcase your work.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <span className="text-[12px] font-bold text-[#91B4E3]">02</span>
              <div>
                <p className="text-[14px] font-semibold">For organisations</p>
                <p className="mt-1 text-[12px] text-[#AAB8CC]">
                  Find skilled people and manage your hiring.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#8495AD]">
          © 2026 ZENTRIX. All rights reserved.
        </p>

        <div className="pointer-events-none absolute -right-40 top-1/4 h-[480px] w-[480px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -right-20 top-[30%] h-[320px] w-[320px] rounded-full border border-white/[0.08]" />
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[440px]">
          <Link
            href="/"
            className="mb-10 inline-block text-[23px] font-bold tracking-[-1.3px] text-[#1F2421] lg:hidden"
          >
            ZENTRIX<span className="text-[#FF7138]">.</span>
          </Link>

          <div className="mb-8">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.17em] text-[#14A800]">
              Get started
            </p>

            <h2 className="text-[34px] font-semibold tracking-[-1.3px] text-[#1F2421]">
              Create your account
            </h2>

            <p className="mt-3 text-[13px] leading-6 text-[#68736C]">
              Join ZENTRIX and get started today.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                I want to join as
              </label>

              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("FREELANCER")}
                  className={`rounded-md border px-3 py-3 text-[12px] font-semibold transition ${
                    role === "FREELANCER"
                      ? "border-[#14A800] bg-[#EAF1FA] text-[#1F2421]"
                      : "border-[#E4E8E5] bg-white text-[#718096] hover:border-[#AAB8CC]"
                  }`}
                >
                  Freelancer
                </button>

                <button
                  type="button"
                  onClick={() => setRole("COMPANY")}
                  className={`rounded-md border px-3 py-3 text-[12px] font-semibold transition ${
                    role === "COMPANY"
                      ? "border-[#14A800] bg-[#EAF1FA] text-[#1F2421]"
                      : "border-[#E4E8E5] bg-white text-[#718096] hover:border-[#AAB8CC]"
                  }`}
                >
                  Company
                </button>

                <button
                  type="button"
                  onClick={() => setRole("INDIVIDUAL_CLIENT")}
                  className={`rounded-md border px-2 py-3 text-[11px] font-semibold transition ${
                    role === "INDIVIDUAL_CLIENT"
                      ? "border-[#14A800] bg-[#EAF1FA] text-[#1F2421]"
                      : "border-[#E4E8E5] bg-white text-[#718096] hover:border-[#AAB8CC]"
                  }`}
                >
                  Individual client
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                  First name
                </label>
                <input
                  id="firstName"
                  type="text"
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  placeholder="First name"
                  className="h-[48px] w-full rounded-md border border-[#E4E8E5] bg-white px-3 text-[12px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                  Last name
                </label>
                <input
                  id="lastName"
                  type="text"
                  autoComplete="family-name"
                  required
                  maxLength={100}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  placeholder="Last name"
                  className="h-[48px] w-full rounded-md border border-[#E4E8E5] bg-white px-3 text-[12px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                maxLength={255}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="h-[48px] w-full rounded-md border border-[#E4E8E5] bg-white px-4 text-[12px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Create a password"
                  className="h-[48px] w-full rounded-md border border-[#E4E8E5] bg-white px-4 pr-16 text-[12px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#718096] hover:text-[#1F2421]"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-2 block text-[12px] font-semibold text-[#26364D]">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter your password again"
                className="h-[48px] w-full rounded-md border border-[#E4E8E5] bg-white px-4 text-[12px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[12px] leading-5 text-red-700">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-[12px] leading-5 text-green-800">
                {success}
                <div className="mt-3">
                  <Link href="/login" className="font-semibold text-[#108A00] hover:underline">
                    Continue to sign in
                  </Link>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || Boolean(success)}
              className="flex h-[50px] w-full items-center justify-center rounded-md bg-[#1F2421] text-[13px] font-semibold text-white transition hover:bg-[#1B3152] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-7 text-center text-[12px] text-[#68736C]">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#14A800] hover:text-[#1F2421]">
              Sign in
            </Link>
          </p>

          <p className="mt-8 text-center text-[10px] leading-5 text-[#A0AAB8]">
            By creating an account, you agree to the ZENTRIX Terms of Service
            and Privacy Policy.
          </p>
        </div>
      </section>
    </main>
  );
}


