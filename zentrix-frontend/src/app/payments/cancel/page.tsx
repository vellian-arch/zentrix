import Link from "next/link";

export default function PaymentCancelPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F8F7] px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-bold tracking-[0.16em] text-slate-500">CHECKOUT NOT FINISHED</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#1F2421]">Payment was not completed</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">No successful payment is recorded from this checkout. You can return to the project and try again.</p>
        <Link href="/dashboard/projects" className="mt-6 inline-flex rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-[#1F2421] hover:bg-slate-50">
          Return to projects
        </Link>
      </section>
    </main>
  );
}
