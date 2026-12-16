import Link from "next/link";

export default function StripePayoutRefreshPage() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-4"><section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-bold text-[#1F2421]">Continue Stripe onboarding</h1><p className="mt-3 text-sm leading-6 text-slate-600">Your Stripe onboarding link expired or was refreshed. Return to payout settings and continue the secure Stripe Connect flow.</p><Link href="/settings/payouts" className="mt-6 inline-flex rounded-lg bg-[#1F2421] px-4 py-2.5 text-sm font-semibold text-white">Open payout settings</Link></section></main>;
}
