
"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(
          typeof result.message === "string"
            ? result.message
            : "Unable to sign in. Please check your details."
        );
        return;
      }

      const requestedDestination = new URLSearchParams(window.location.search).get("next");
      const safeDestination = requestedDestination?.startsWith("/") && !requestedDestination.startsWith("//")
        ? requestedDestination
        : null;

      if (result.user?.role === "COMPANY") {
        router.push(safeDestination?.startsWith("/company") ? safeDestination : "/company");
      } else if (result.user?.role === "FREELANCER") {
        router.push(safeDestination?.startsWith("/dashboard/jobs") ? safeDestination : "/dashboard");
      } else if (result.user?.role === "INDIVIDUAL_CLIENT") {
        router.push(safeDestination?.startsWith("/individual-client") ? safeDestination : "/individual-client");
      } else {
        router.push("/");
      }

      router.refresh();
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
            The technology marketplace
          </p>

          <h1 className="text-[48px] font-semibold leading-[1.15] tracking-[-2px]">
            Where technology talent meets opportunity.
          </h1>

          <p className="mt-7 max-w-[410px] text-[14px] leading-8 text-[#B8C5D8]">
            Connect with organisations, discover meaningful work and build
            what comes next with ZENTRIX.
          </p>

          <div className="mt-12 grid grid-cols-2 gap-8 border-t border-white/15 pt-8">
            <div>
              <p className="text-[20px] font-semibold">One platform</p>
              <p className="mt-2 text-[12px] text-[#AAB8CC]">
                Opportunities and talent
              </p>
            </div>
            <div>
              <p className="text-[20px] font-semibold">Global access</p>
              <p className="mt-2 text-[12px] text-[#AAB8CC]">
                Built for technology
              </p>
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
        <div className="w-full max-w-[420px]">
          <Link
            href="/"
            className="mb-12 inline-block text-[23px] font-bold tracking-[-1.3px] text-[#1F2421] lg:hidden"
          >
            ZENTRIX<span className="text-[#FF7138]">.</span>
          </Link>

          <div className="mb-10">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.17em] text-[#14A800]">
              Welcome back
            </p>

            <h2 className="text-[34px] font-semibold tracking-[-1.3px] text-[#1F2421]">
              Sign in to ZENTRIX
            </h2>

            <p className="mt-3 text-[13px] leading-6 text-[#68736C]">
              Enter your account details to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-[12px] font-semibold text-[#26364D]"
              >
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
                className="h-[50px] w-full rounded-md border border-[#E4E8E5] bg-white px-4 text-[13px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-[12px] font-semibold text-[#26364D]"
                >
                  Password
                </label>

                <Link
                  href="/forgot-password"
                  className="text-[11px] font-medium text-[#14A800] hover:text-[#1F2421]"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-[50px] w-full rounded-md border border-[#E4E8E5] bg-white px-4 pr-20 text-[13px] text-[#1F2421] outline-none transition placeholder:text-[#A6AFBC] focus:border-[#14A800] focus:ring-2 focus:ring-[#14A800]/10"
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

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[12px] leading-5 text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-[51px] w-full items-center justify-center rounded-md bg-[#1F2421] text-[13px] font-semibold text-white transition hover:bg-[#1B3152] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-[12px] text-[#68736C]">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#14A800] hover:text-[#1F2421]"
            >
              Create an account
            </Link>
          </p>

          <p className="mt-12 text-center text-[10px] text-[#A0AAB8]">
            By continuing, you agree to the ZENTRIX Terms of Service and Privacy Policy.
          </p>
        </div>
      </section>
    </main>
  );
}




