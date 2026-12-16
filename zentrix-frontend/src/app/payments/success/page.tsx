import Link from "next/link";

export default function PaymentSuccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-bold tracking-[0.16em] text-[#108A00]">PAYMENT UPDATE</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#1F2421]">Checkout completed</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          The payment provider is confirming the transaction. ZENTRIX updates the project after it receives and verifies the provider confirmation. You can safely return to your workspace.
        </p>
        <Link href="/dashboard/projects" className="mt-6 inline-flex rounded-lg bg-[#1F2421] px-5 py-3 text-sm font-semibold text-white hover:bg-[#108A00]">
          Return to projects
        </Link>
      </section>
    </main>
  );
}
